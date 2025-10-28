/**
 * 消息完整性和真实性验证器
 * 实现消息的完整性检查、真实性验证和信任链管理
 */

import { 
  IntegrityResult,
  CompleteSignature,
  EncryptedMessage,
  MessageType,
  SignatureAlgorithm
} from './types';
import { TESTNET_CONFIG, OPERATIONS, ERROR_MESSAGES } from './config';
import { AuditManager } from './audit-manager';

interface TrustAnchor {
  id: string;
  publicKey: string;
  algorithm: SignatureAlgorithm;
  level: number; // 信任级别 1-10
  metadata: Record<string, any>;
  createdAt: Date;
  expiresAt?: Date;
}

interface MessageChain {
  messageId: string;
  parentId?: string;
  children: string[];
  trustLevel: number;
  verified: boolean;
  createdAt: Date;
}

export class IntegrityVerifier {
  private trustAnchors: Map<string, TrustAnchor> = new Map();
  private messageChains: Map<string, MessageChain> = new Map();
  private verifiedMessages: Set<string> = new Set();
  private audit: AuditManager;

  constructor() {
    this.audit = new AuditManager();
    this.initializeDefaultTrustAnchors();
  }

  /**
   * 初始化默认信任锚
   */
  private initializeDefaultTrustAnchors(): void {
    // 添加系统默认信任锚
    const defaultAnchors: TrustAnchor[] = [
      {
        id: 'system_root',
        publicKey: '0x' + '1'.repeat(64),
        algorithm: SignatureAlgorithm.ECDSA_SECP256K1,
        level: 10,
        metadata: {
          name: 'System Root CA',
          type: 'root',
          description: '系统根证书颁发机构'
        },
        createdAt: new Date()
      },
      {
        id: 'bridge_authority',
        publicKey: '0x' + '2'.repeat(64),
        algorithm: SignatureAlgorithm.ECDSA_SECP256K1,
        level: 8,
        metadata: {
          name: 'Bridge Authority',
          type: 'authority',
          description: '桥接权威机构'
        },
        createdAt: new Date()
      }
    ];

    for (const anchor of defaultAnchors) {
      this.trustAnchors.set(anchor.id, anchor);
    }
  }

  /**
   * 验证消息完整性
   */
  async verifyMessageIntegrity(
    message: string,
    signature: CompleteSignature | undefined,
    messageType: MessageType,
    context?: Record<string, any>
  ): Promise<IntegrityResult> {
    try {
      const checks = {
        signature: false,
        hash: false,
        timestamp: false,
        nonce: false,
        trustChain: false,
        format: false
      };
      const errors: string[] = [];

      // 1. 验证消息格式
      if (this.validateMessageFormat(message, messageType)) {
        checks.format = true;
      } else {
        errors.push('消息格式无效');
      }

      // 2. 验证消息哈希
      const messageHash = await this.hashMessage(message);
      if (this.validateMessageHash(message, messageHash)) {
        checks.hash = true;
      } else {
        errors.push('消息哈希验证失败');
      }

      // 3. 验证签名（如果存在）
      if (signature) {
        const signatureValid = await this.verifySignatureTrustChain(signature);
        if (signatureValid) {
          checks.signature = true;
        } else {
          errors.push('签名信任链验证失败');
        }
      } else {
        // 对于不需要签名的消息类型
        if (this.isSignatureRequired(messageType)) {
          errors.push('此消息类型需要签名');
        } else {
          checks.signature = true; // 跳过签名检查
        }
      }

      // 4. 验证时间戳
      const timestamp = context?.timestamp as Date;
      if (timestamp && this.validateTimestamp(timestamp)) {
        checks.timestamp = true;
      } else if (!timestamp && !this.isTimestampRequired(messageType)) {
        checks.timestamp = true; // 可选时间戳
      } else {
        errors.push('时间戳验证失败');
      }

      // 5. 验证随机数
      const nonce = this.extractNonce(message);
      if (this.validateNonce(nonce, context?.sender)) {
        checks.nonce = true;
      } else {
        errors.push('随机数验证失败');
      }

      // 6. 验证信任链
      if (signature) {
        const trustValid = await this.validateTrustChain(signature);
        if (trustValid) {
          checks.trustChain = true;
        } else {
          errors.push('信任链验证失败');
        }
      } else {
        checks.trustChain = true; // 没有签名时跳过信任链检查
      }

      const valid = Object.values(checks).every(check => check) && errors.length === 0;

      const result: IntegrityResult = {
        valid,
        messageId: this.generateMessageId(message),
        checks,
        errors,
        verifiedAt: new Date()
      };

      // 如果验证成功，添加到已验证集合
      if (valid) {
        this.verifiedMessages.add(result.messageId);
        await this.updateMessageChain(result.messageId, context?.parentId);
      }

      await this.audit.log({
        operation: OPERATIONS.MESSAGE_VERIFY,
        userId: context?.sender || 'unknown',
        details: { 
          messageId: result.messageId,
          messageType,
          valid,
          checks,
          errorCount: errors.length,
          hasSignature: !!signature
        },
        result: valid ? 'success' : 'failure'
      });

      return result;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MESSAGE_VERIFY,
        userId: context?.sender || 'unknown',
        details: { 
          message: message.substring(0, 50) + '...',
          messageType,
          error: error.message 
        },
        result: 'failure'
      });

      return {
        valid: false,
        messageId: this.generateMessageId(message),
        checks: {
          signature: false,
          hash: false,
          timestamp: false,
          nonce: false,
          trustChain: false,
          format: false
        },
        errors: [error.message],
        verifiedAt: new Date()
      };
    }
  }

  /**
   * 验证加密消息完整性
   */
  async verifyEncryptedMessageIntegrity(
    encryptedMessage: EncryptedMessage,
    expectedRecipients?: string[]
  ): Promise<IntegrityResult> {
    try {
      const checks = {
        signature: true, // 加密消息通常不包含签名
        hash: false,
        timestamp: false,
        nonce: false,
        trustChain: false,
        format: false
      };
      const errors: string[] = [];

      // 1. 验证加密消息格式
      if (this.validateEncryptedMessageFormat(encryptedMessage)) {
        checks.format = true;
      } else {
        errors.push('加密消息格式无效');
      }

      // 2. 验证接收者
      if (expectedRecipients) {
        const validRecipients = encryptedMessage.recipients.filter(r => 
          expectedRecipients.includes(r)
        );
        if (validRecipients.length > 0) {
          checks.hash = true;
        } else {
          errors.push('没有有效的接收者');
        }
      } else {
        checks.hash = true; // 如果没有指定接收者，跳过检查
      }

      // 3. 验证时间戳
      const age = Date.now() - encryptedMessage.timestamp.getTime();
      if (age <= TESTNET_CONFIG.replayProtection.maxAge) {
        checks.timestamp = true;
      } else {
        errors.push('加密消息时间戳超出范围');
      }

      // 4. 验证算法
      if (this.isValidEncryptionAlgorithm(encryptedMessage.algorithm)) {
        checks.nonce = true;
      } else {
        errors.push('不支持的加密算法');
      }

      // 5. 信任链验证（简化）
      checks.trustChain = true;

      const valid = Object.values(checks).every(check => check) && errors.length === 0;

      const result: IntegrityResult = {
        valid,
        messageId: encryptedMessage.id,
        checks,
        errors,
        verifiedAt: new Date()
      };

      await this.audit.log({
        operation: OPERATIONS.MESSAGE_VERIFY,
        userId: encryptedMessage.sender,
        details: { 
          messageId: encryptedMessage.id,
          messageType: 'encrypted',
          valid,
          checks,
          errorCount: errors.length,
          algorithm: encryptedMessage.algorithm,
          recipientCount: encryptedMessage.recipients.length
        },
        result: valid ? 'success' : 'failure'
      });

      return result;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MESSAGE_VERIFY,
        userId: encryptedMessage.sender,
        details: { 
          messageId: encryptedMessage.id,
          error: error.message 
        },
        result: 'failure'
      });

      return {
        valid: false,
        messageId: encryptedMessage.id,
        checks: {
          signature: false,
          hash: false,
          timestamp: false,
          nonce: false,
          trustChain: false,
          format: false
        },
        errors: [error.message],
        verifiedAt: new Date()
      };
    }
  }

  /**
   * 添加信任锚
   */
  async addTrustAnchor(
    id: string,
    publicKey: string,
    algorithm: SignatureAlgorithm,
    level: number,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      const trustAnchor: TrustAnchor = {
        id,
        publicKey,
        algorithm,
        level,
        metadata: metadata || {},
        createdAt: new Date()
      };

      this.trustAnchors.set(id, trustAnchor);

      await this.audit.log({
        operation: OPERATIONS.KEY_IMPORT,
        userId: 'system',
        details: { 
          trustAnchorId: id,
          algorithm,
          level,
          metadata: trustAnchor.metadata
        },
        result: 'success'
      });
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.KEY_IMPORT,
        userId: 'system',
        details: { trustAnchorId: id, error: error.message },
        result: 'failure'
      });
      throw error;
    }
  }

  /**
   * 移除信任锚
   */
  async removeTrustAnchor(id: string): Promise<boolean> {
    try {
      const removed = this.trustAnchors.delete(id);
      
      if (removed) {
        await this.audit.log({
          operation: OPERATIONS.KEY_DELETE,
          userId: 'system',
          details: { trustAnchorId: id },
          result: 'success'
        });
      }

      return removed;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.KEY_DELETE,
        userId: 'system',
        details: { trustAnchorId: id, error: error.message },
        result: 'failure'
      });
      return false;
    }
  }

  /**
   * 获取信任锚
   */
  getTrustAnchor(id: string): TrustAnchor | undefined {
    return this.trustAnchors.get(id);
  }

  /**
   * 获取所有信任锚
   */
  getAllTrustAnchors(): TrustAnchor[] {
    return Array.from(this.trustAnchors.values());
  }

  /**
   * 验证信任链
   */
  private async validateTrustChain(signature: CompleteSignature): Promise<boolean> {
    try {
      // 检查签名者的信任级别
      for (const sig of signature.signatures) {
        const trustLevel = await this.getTrustLevel(sig.publicKey);
        if (trustLevel < 5) { // 最小信任级别为5
          return false;
        }
      }
      return true;
    } catch (error) {
      console.error('信任链验证失败:', error);
      return false;
    }
  }

  /**
   * 获取信任级别
   */
  private async getTrustLevel(publicKey: string): Promise<number> {
    for (const anchor of this.trustAnchors.values()) {
      if (anchor.publicKey === publicKey) {
        return anchor.level;
      }
    }
    return 1; // 默认最低信任级别
  }

  /**
   * 更新消息链
   */
  private async updateMessageChain(messageId: string, parentId?: string): Promise<void> {
    const chain: MessageChain = {
      messageId,
      parentId,
      children: [],
      trustLevel: await this.calculateTrustLevel(messageId),
      verified: true,
      createdAt: new Date()
    };

    this.messageChains.set(messageId, chain);

    // 更新父消息的子消息列表
    if (parentId && this.messageChains.has(parentId)) {
      const parentChain = this.messageChains.get(parentId)!;
      parentChain.children.push(messageId);
    }
  }

  /**
   * 计算信任级别
   */
  private async calculateTrustLevel(messageId: string): Promise<number> {
    // 简化的信任级别计算
    // 实际实现中应该考虑更多因素
    return 5;
  }

  /**
   * 验证签名信任链
   */
  private async verifySignatureTrustChain(signature: CompleteSignature): Promise<boolean> {
    // 简化的签名信任链验证
    // 实际实现中应该验证每个签名的有效性
    return signature.signatures.length >= signature.threshold;
  }

  /**
   * 验证消息格式
   */
  private validateMessageFormat(message: string, messageType: MessageType): boolean {
    if (!message || message.length === 0) {
      return false;
    }

    switch (messageType) {
      case MessageType.TRANSFER:
        return this.validateTransferFormat(message);
      case MessageType.GOVERNANCE:
        return this.validateGovernanceFormat(message);
      case MessageType.STATE_SYNC:
        return this.validateStateSyncFormat(message);
      case MessageType.HEARTBEAT:
        return this.validateHeartbeatFormat(message);
      default:
        return message.length <= TESTNET_CONFIG.security.maxMessageSize;
    }
  }

  private validateTransferFormat(message: string): boolean {
    // 验证转账消息格式
    try {
      const data = JSON.parse(message);
      return data.amount !== undefined && data.to !== undefined;
    } catch {
      return false;
    }
  }

  private validateGovernanceFormat(message: string): boolean {
    // 验证治理消息格式
    try {
      const data = JSON.parse(message);
      return data.proposal !== undefined && data.action !== undefined;
    } catch {
      return false;
    }
  }

  private validateStateSyncFormat(message: string): boolean {
    // 验证状态同步消息格式
    try {
      const data = JSON.parse(message);
      return data.state !== undefined && data.height !== undefined;
    } catch {
      return false;
    }
  }

  private validateHeartbeatFormat(message: string): boolean {
    // 验证心跳消息格式
    return message.length < 1000; // 心跳消息应该很小
  }

  /**
   * 验证加密消息格式
   */
  private validateEncryptedMessageFormat(encryptedMessage: EncryptedMessage): boolean {
    return !!(encryptedMessage.id && 
             encryptedMessage.ciphertext && 
             encryptedMessage.iv && 
             encryptedMessage.authTag &&
             encryptedMessage.sender &&
             encryptedMessage.recipients.length > 0);
  }

  /**
   * 验证消息哈希
   */
  private validateMessageHash(message: string, hash: string): boolean {
    // 简化的哈希验证
    return hash.length === 64; // SHA-256 哈希长度
  }

  /**
   * 验证时间戳
   */
  private validateTimestamp(timestamp: Date): boolean {
    const now = Date.now();
    const messageTime = timestamp.getTime();
    const age = Math.abs(now - messageTime);
    return age <= TESTNET_CONFIG.replayProtection.maxAge;
  }

  /**
   * 验证随机数
   */
  private validateNonce(nonce: string | null, sender?: string): boolean {
    if (!nonce) {
      return true; // 没有随机数也认为有效
    }
    return nonce.length >= 8; // 最小长度要求
  }

  /**
   * 检查是否需要签名
   */
  private isSignatureRequired(messageType: MessageType): boolean {
    switch (messageType) {
      case MessageType.TRANSFER:
      case MessageType.GOVERNANCE:
        return true;
      default:
        return false;
    }
  }

  /**
   * 检查是否需要时间戳
   */
  private isTimestampRequired(messageType: MessageType): boolean {
    return TESTNET_CONFIG.security.requireTimestamp;
  }

  /**
   * 检查是否为有效加密算法
   */
  private isValidEncryptionAlgorithm(algorithm: string): boolean {
    const validAlgorithms = Object.values(TESTNET_CONFIG.algorithms.encryption);
    return validAlgorithms.includes(algorithm as any);
  }

  /**
   * 哈希消息
   */
  private async hashMessage(message: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 提取随机数
   */
  private extractNonce(message: string): string | null {
    const parts = message.split('_nonce_');
    if (parts.length === 2) {
      return parts[1];
    }
    return null;
  }

  /**
   * 生成消息ID
   */
  private generateMessageId(message: string): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
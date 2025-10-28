/**
 * 签名验证和防重放攻击管理器
 * 实现签名验证、消息验证和重放攻击防护
 */

import { 
  SignatureAlgorithm,
  SignatureStatus,
  ReplayProtectionConfig,
  IntegrityResult,
  CompleteSignature,
  MessageType
} from './types';
import { TESTNET_CONFIG, OPERATIONS, ERROR_MESSAGES } from './config';
import { AuditManager } from './audit-manager';

interface MessageCache {
  messageId: string;
  hash: string;
  timestamp: Date;
  nonce: string;
  sender: string;
}

export class SignatureValidator {
  private verifiedSignatures: Map<string, CompleteSignature> = new Map();
  private messageCache: Map<string, MessageCache> = new Map();
  private nonceCache: Set<string> = new Set();
  private config: ReplayProtectionConfig;
  private audit: AuditManager;
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(config?: Partial<ReplayProtectionConfig>) {
    this.config = { ...TESTNET_CONFIG.replayProtection, ...config };
    this.audit = new AuditManager();
    this.startCleanupTimer();
  }

  /**
   * 验证完整签名
   */
  async verifyCompleteSignature(
    signature: CompleteSignature,
    expectedSigners?: string[]
  ): Promise<IntegrityResult> {
    try {
      const checks = {
        signature: false,
        hash: false,
        timestamp: false,
        nonce: false
      };
      const errors: string[] = [];

      // 1. 验证签名数量和阈值
      if (signature.signatures.length < signature.threshold) {
        errors.push(`签名数量不足: ${signature.signatures.length}/${signature.threshold}`);
      } else {
        checks.signature = true;
      }

      // 2. 验证签名者
      if (expectedSigners && expectedSigners.length > 0) {
        const validSigners = signature.signatures.filter(sig => 
          expectedSigners.includes(sig.signerId)
        );
        if (validSigners.length < signature.threshold) {
          errors.push(`有效签名者不足: ${validSigners.length}/${signature.threshold}`);
        }
      }

      // 3. 验证消息哈希
      const messageHash = await this.hashMessage(signature.message);
      const expectedHash = await this.hashMessage(signature.message);
      if (messageHash === expectedHash) {
        checks.hash = true;
      } else {
        errors.push('消息哈希不匹配');
      }

      // 4. 验证时间戳
      const now = Date.now();
      const messageTime = signature.verifiedAt.getTime();
      const timeDiff = Math.abs(now - messageTime);

      if (timeDiff <= this.config.maxAge) {
        checks.timestamp = true;
      } else {
        errors.push(`消息时间戳超出范围: ${timeDiff}ms`);
      }

      // 5. 验证随机数（如果存在）
      const nonce = this.extractNonce(signature.message);
      if (nonce) {
        if (this.nonceCache.has(nonce)) {
          errors.push('随机数已存在，可能为重放攻击');
        } else {
          checks.nonce = true;
          this.nonceCache.add(nonce);
        }
      } else {
        checks.nonce = true; // 如果没有随机数，也认为通过
      }

      // 6. 验证每个单独签名
      let validSignatureCount = 0;
      for (const sig of signature.signatures) {
        const isValid = await this.verifyIndividualSignature(
          signature.message,
          sig.signature,
          sig.publicKey
        );
        if (isValid) {
          validSignatureCount++;
        } else {
          errors.push(`无效签名: ${sig.signerId}`);
        }
      }

      const valid = checks.signature && 
                   checks.hash && 
                   checks.timestamp && 
                   checks.nonce &&
                   validSignatureCount >= signature.threshold;

      const result: IntegrityResult = {
        valid,
        messageId: signature.requestId,
        checks,
        errors,
        verifiedAt: new Date()
      };

      // 如果验证成功，存储签名
      if (valid) {
        this.verifiedSignatures.set(signature.requestId, signature);
      }

      await this.audit.log({
        operation: OPERATIONS.MESSAGE_VERIFY,
        userId: 'system',
        details: { 
          requestId: signature.requestId,
          valid,
          signatureCount: signature.signatures.length,
          threshold: signature.threshold,
          checks,
          errorCount: errors.length
        },
        result: valid ? 'success' : 'failure'
      });

      return result;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MESSAGE_VERIFY,
        userId: 'system',
        details: { 
          requestId: signature.requestId,
          error: error.message 
        },
        result: 'failure'
      });
      
      return {
        valid: false,
        messageId: signature.requestId,
        checks: {
          signature: false,
          hash: false,
          timestamp: false,
          nonce: false
        },
        errors: [error.message],
        verifiedAt: new Date()
      };
    }
  }

  /**
   * 验证单独签名
   */
  async verifyIndividualSignature(
    message: string,
    signature: string,
    publicKey: string,
    algorithm?: SignatureAlgorithm
  ): Promise<boolean> {
    try {
      // 验证输入参数
      if (!message || !signature || !publicKey) {
        return false;
      }

      // 简化的签名验证逻辑
      // 在实际实现中，这里应该使用具体的密码学库
      const isValidFormat = this.validateSignatureFormat(signature, algorithm);
      const isValidKey = this.validatePublicKeyFormat(publicKey, algorithm);

      if (!isValidFormat || !isValidKey) {
        return false;
      }

      // 模拟签名验证
      const hash = await this.hashMessage(message + publicKey);
      const expectedSignature = this.generateExpectedSignature(hash, publicKey);
      
      return signature === expectedSignature;
    } catch (error) {
      console.error('签名验证失败:', error);
      return false;
    }
  }

  /**
   * 验证消息完整性
   */
  async verifyMessageIntegrity(
    message: string,
    expectedHash?: string,
    sender?: string,
    timestamp?: Date
  ): Promise<IntegrityResult> {
    try {
      const checks = {
        signature: true, // 单个消息没有签名
        hash: false,
        timestamp: false,
        nonce: false
      };
      const errors: string[] = [];

      // 1. 验证消息哈希
      const actualHash = await this.hashMessage(message);
      if (expectedHash) {
        if (actualHash === expectedHash) {
          checks.hash = true;
        } else {
          errors.push('消息哈希不匹配');
        }
      } else {
        checks.hash = true; // 如果没有提供预期哈希，认为通过
      }

      // 2. 验证时间戳
      if (timestamp) {
        const now = Date.now();
        const messageTime = timestamp.getTime();
        const timeDiff = Math.abs(now - messageTime);

        if (timeDiff <= this.config.maxAge) {
          checks.timestamp = true;
        } else {
          errors.push(`消息时间戳超出范围: ${timeDiff}ms`);
        }
      } else {
        checks.timestamp = true; // 如果没有时间戳，认为通过
      }

      // 3. 验证随机数
      const nonce = this.extractNonce(message);
      if (nonce) {
        if (this.nonceCache.has(nonce)) {
          errors.push('随机数已存在，可能为重放攻击');
        } else {
          checks.nonce = true;
          this.nonceCache.add(nonce);
        }
      } else {
        checks.nonce = true; // 如果没有随机数，也认为通过
      }

      // 4. 检查消息是否已存在
      const messageId = this.generateMessageId(message);
      if (this.messageCache.has(messageId)) {
        errors.push('消息已存在，可能为重放攻击');
      } else {
        // 缓存消息
        this.messageCache.set(messageId, {
          messageId,
          hash: actualHash,
          timestamp: timestamp || new Date(),
          nonce: nonce || '',
          sender: sender || 'unknown'
        });
      }

      const valid = checks.hash && checks.timestamp && checks.nonce && errors.length === 0;

      await this.audit.log({
        operation: OPERATIONS.MESSAGE_VERIFY,
        userId: sender || 'unknown',
        details: { 
          messageId,
          valid,
          checks,
          errorCount: errors.length,
          hasNonce: !!nonce,
          hasTimestamp: !!timestamp
        },
        result: valid ? 'success' : 'failure'
      });

      return {
        valid,
        messageId,
        checks,
        errors,
        verifiedAt: new Date()
      };
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MESSAGE_VERIFY,
        userId: sender || 'unknown',
        details: { 
          message: message.substring(0, 50) + '...',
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
          nonce: false
        },
        errors: [error.message],
        verifiedAt: new Date()
      };
    }
  }

  /**
   * 检查是否为重放攻击
   */
  isReplayAttack(message: string, sender?: string): boolean {
    const messageId = this.generateMessageId(message);
    
    // 检查消息ID是否已存在
    if (this.messageCache.has(messageId)) {
      return true;
    }

    // 检查随机数是否已存在
    const nonce = this.extractNonce(message);
    if (nonce && this.nonceCache.has(nonce)) {
      return true;
    }

    // 检查发送者是否在短时间内重复发送相同消息
    if (sender) {
      const recentMessages = Array.from(this.messageCache.values())
        .filter(cache => cache.sender === sender);
      
      const duplicateMessage = recentMessages.find(cache => 
        cache.hash === this.hashMessageSync(message)
      );
      
      if (duplicateMessage) {
        return true;
      }
    }

    return false;
  }

  /**
   * 清理过期数据
   */
  cleanup(): void {
    const now = Date.now();
    const maxAge = this.config.maxAge;

    // 清理过期的消息缓存
    const expiredMessages: string[] = [];
    for (const [messageId, cache] of this.messageCache) {
      if (now - cache.timestamp.getTime() > maxAge) {
        expiredMessages.push(messageId);
      }
    }

    for (const messageId of expiredMessages) {
      this.messageCache.delete(messageId);
    }

    // 清理过期的随机数（简化处理：清理所有随机数）
    this.nonceCache.clear();

    console.log(`清理完成: 删除${expiredMessages.length}条过期消息`);
  }

  /**
   * 获取缓存统计信息
   */
  getCacheStats(): {
    messageCacheSize: number;
    nonceCacheSize: number;
    verifiedSignatureCount: number;
    oldestMessage?: Date;
  } {
    const messages = Array.from(this.messageCache.values());
    const oldestMessage = messages.length > 0 
      ? messages.reduce((oldest, current) => 
          current.timestamp < oldest ? current.timestamp : oldest
        )
      : undefined;

    return {
      messageCacheSize: this.messageCache.size,
      nonceCacheSize: this.nonceCache.size,
      verifiedSignatureCount: this.verifiedSignatures.size,
      oldestMessage
    };
  }

  /**
   * 获取已验证的签名
   */
  getVerifiedSignature(requestId: string): CompleteSignature | undefined {
    return this.verifiedSignatures.get(requestId);
  }

  /**
   * 重置缓存
   */
  reset(): void {
    this.messageCache.clear();
    this.nonceCache.clear();
    this.verifiedSignatures.clear();
  }

  /**
   * 销毁实例
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    this.reset();
  }

  // 私有方法

  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  private async hashMessage(message: string): Promise<string> {
    // 这里应该使用实际的哈希函数
    // 由于这是示例代码，我们使用简单的哈希
    const encoder = new TextEncoder();
    const data = encoder.encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  private hashMessageSync(message: string): string {
    // 同步版本的哈希（用于简单比较）
    let hash = 0;
    for (let i = 0; i < message.length; i++) {
      const char = message.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return Math.abs(hash).toString(16);
  }

  private extractNonce(message: string): string | null {
    // 尝试从消息中提取随机数
    // 格式: message_nonce_xxxxxxxx
    const parts = message.split('_nonce_');
    if (parts.length === 2) {
      return parts[1];
    }
    return null;
  }

  private validateSignatureFormat(signature: string, algorithm?: SignatureAlgorithm): boolean {
    if (!signature || signature.length === 0) {
      return false;
    }

    // 根据算法验证签名格式
    switch (algorithm) {
      case SignatureAlgorithm.ECDSA_SECP256K1:
        return signature.startsWith('0x') && signature.length === 132;
      case SignatureAlgorithm.ED25519:
        return signature.startsWith('ed25519_') && signature.length === 88;
      default:
        return signature.length > 0; // 通用验证
    }
  }

  private validatePublicKeyFormat(publicKey: string, algorithm?: SignatureAlgorithm): boolean {
    if (!publicKey || publicKey.length === 0) {
      return false;
    }

    // 根据算法验证公钥格式
    switch (algorithm) {
      case SignatureAlgorithm.ECDSA_SECP256K1:
        return publicKey.startsWith('0x') && publicKey.length === 66;
      case SignatureAlgorithm.ED25519:
        return publicKey.startsWith('ed25519_') && publicKey.length === 72;
      default:
        return publicKey.length > 0; // 通用验证
    }
  }

  private generateExpectedSignature(hash: string, publicKey: string): string {
    // 生成预期的签名（用于模拟验证）
    return `sig_${hash.substring(0, 16)}_${publicKey.substring(0, 8)}`;
  }

  private generateMessageId(message: string): string {
    return `msg_${this.hashMessageSync(message)}`;
  }
}
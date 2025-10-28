/**
 * 消息签名和验证系统 - 主入口文件
 * 整合所有安全组件，提供统一的API接口
 */

import { 
  SystemConfig,
  SignatureAlgorithm,
  EncryptionAlgorithm,
  MessageType,
  CompleteSignature,
  EncryptedMessage,
  DecryptedMessage,
  Key,
  IntegrityResult,
  PerformanceMetrics
} from './types';
import { TESTNET_CONFIG, DEFAULT_CONFIG } from './config';
import { MultisigManager } from './multisig-manager';
import { CryptoManager } from './crypto-manager';
import { SignatureValidator } from './signature-validator';
import { IntegrityVerifier } from './integrity-verifier';
import { AuditManager } from './audit-manager';

export class MessageSecuritySystem {
  private config: SystemConfig;
  private multisig: MultisigManager;
  private crypto: CryptoManager;
  private validator: SignatureValidator;
  private verifier: IntegrityVerifier;
  private audit: AuditManager;
  private initialized: boolean = false;

  constructor(config?: Partial<SystemConfig>) {
    this.config = { ...TESTNET_CONFIG, ...config };
    this.audit = new AuditManager();
    this.initializeManagers();
  }

  /**
   * 初始化系统
   */
  async initialize(): Promise<void> {
    try {
      console.log('正在初始化消息签名和验证系统...');

      // 初始化各个管理器
      this.initializeManagers();

      // 生成系统密钥
      await this.generateSystemKeys();

      // 设置默认信任锚
      await this.setupDefaultTrustAnchors();

      this.initialized = true;
      console.log('系统初始化完成');
    } catch (error) {
      console.error('系统初始化失败:', error);
      throw error;
    }
  }

  /**
   * 生成密钥对
   */
  async generateKeyPair(
    algorithm: SignatureAlgorithm = this.config.algorithms.signature,
    metadata?: Record<string, any>
  ): Promise<{ publicKey: Key; privateKey: Key }> {
    this.ensureInitialized();
    return await this.multisig.generateKeyPair(algorithm, metadata);
  }

  /**
   * 导入密钥
   */
  async importKey(
    publicKey: string,
    privateKey: string | undefined,
    algorithm: SignatureAlgorithm,
    metadata?: Record<string, any>
  ): Promise<Key> {
    this.ensureInitialized();
    return await this.multisig.importKey(publicKey, privateKey, algorithm, metadata);
  }

  /**
   * 创建多签请求
   */
  async createMultisigRequest(
    message: string,
    messageType: MessageType,
    signerIds: string[],
    threshold?: number,
    timeout?: number,
    metadata?: Record<string, any>
  ): Promise<any> {
    this.ensureInitialized();
    return await this.multisig.createMultisigRequest(
      message, messageType, signerIds, threshold, timeout, metadata
    );
  }

  /**
   * 添加签名
   */
  async addSignature(
    requestId: string,
    signerId: string,
    signature: string
  ): Promise<any> {
    this.ensureInitialized();
    return await this.multisig.addSignature(requestId, signerId, signature);
  }

  /**
   * 完成多签
   */
  async completeMultisig(requestId: string): Promise<CompleteSignature | null> {
    this.ensureInitialized();
    return await this.multisig.completeMultisig(requestId);
  }

  /**
   * 生成加密密钥
   */
  async generateEncryptionKey(
    recipientId: string,
    algorithm?: EncryptionAlgorithm
  ): Promise<Key> {
    this.ensureInitialized();
    return await this.crypto.generateEncryptionKey(recipientId, algorithm);
  }

  /**
   * 导入加密密钥
   */
  async importEncryptionKey(
    publicKey: string,
    privateKey: string | undefined,
    recipientId: string,
    algorithm?: EncryptionAlgorithm
  ): Promise<Key> {
    this.ensureInitialized();
    return await this.crypto.importEncryptionKey(publicKey, privateKey, recipientId, algorithm);
  }

  /**
   * 加密消息
   */
  async encryptMessage(
    plaintext: string,
    senderId: string,
    recipientIds: string[],
    metadata?: Record<string, any>
  ): Promise<EncryptedMessage> {
    this.ensureInitialized();
    return await this.crypto.encryptMessage(plaintext, senderId, recipientIds, metadata);
  }

  /**
   * 解密消息
   */
  async decryptMessage(
    encryptedMessage: EncryptedMessage,
    recipientId: string
  ): Promise<DecryptedMessage> {
    this.ensureInitialized();
    return await this.crypto.decryptMessage(encryptedMessage, recipientId);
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
    this.ensureInitialized();
    return await this.verifier.verifyMessageIntegrity(message, signature, messageType, context);
  }

  /**
   * 验证加密消息完整性
   */
  async verifyEncryptedMessageIntegrity(
    encryptedMessage: EncryptedMessage,
    expectedRecipients?: string[]
  ): Promise<IntegrityResult> {
    this.ensureInitialized();
    return await this.verifier.verifyEncryptedMessageIntegrity(encryptedMessage, expectedRecipients);
  }

  /**
   * 验证完整签名
   */
  async verifyCompleteSignature(
    signature: CompleteSignature,
    expectedSigners?: string[]
  ): Promise<IntegrityResult> {
    this.ensureInitialized();
    return await this.validator.verifyCompleteSignature(signature, expectedSigners);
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
    this.ensureInitialized();
    return await this.validator.verifyIndividualSignature(message, signature, publicKey, algorithm);
  }

  /**
   * 检查重放攻击
   */
  isReplayAttack(message: string, sender?: string): boolean {
    this.ensureInitialized();
    return this.validator.isReplayAttack(message, sender);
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
    this.ensureInitialized();
    await this.verifier.addTrustAnchor(id, publicKey, algorithm, level, metadata);
  }

  /**
   * 获取系统状态
   */
  getSystemStatus(): {
    initialized: boolean;
    health: any;
    metrics: PerformanceMetrics;
    stats: any;
  } {
    this.ensureInitialized();
    
    return {
      initialized: this.initialized,
      health: this.audit.getSystemHealth(),
      metrics: this.audit.getPerformanceMetrics(),
      stats: {
        keys: this.multisig.getAllKeys().length,
        pendingRequests: this.multisig.getPendingRequests().length,
        verifiedMessages: this.validator.getCacheStats().verifiedSignatureCount,
        trustAnchors: this.verifier.getAllTrustAnchors().length
      }
    };
  }

  /**
   * 生成审计报告
   */
  async generateAuditReport(
    startDate?: Date,
    endDate?: Date
  ): Promise<any> {
    this.ensureInitialized();
    return await this.audit.generateReport(startDate, endDate);
  }

  /**
   * 导出审计日志
   */
  async exportAuditLogs(
    format: 'json' | 'csv' | 'txt' = 'json',
    filter?: any
  ): Promise<string> {
    this.ensureInitialized();
    return await this.audit.exportLogs(format, filter);
  }

  /**
   * 清理系统
   */
  cleanup(): void {
    this.multisig.cleanup();
    this.crypto.cleanup();
    this.validator.cleanup();
  }

  /**
   * 销毁系统
   */
  destroy(): void {
    this.cleanup();
    this.validator.destroy();
    this.initialized = false;
  }

  // 私有方法

  private initializeManagers(): void {
    this.multisig = new MultisigManager(this.config.multisig);
    this.crypto = new CryptoManager(this.config.algorithms.encryption);
    this.validator = new SignatureValidator(this.config.replayProtection);
    this.verifier = new IntegrityVerifier();
  }

  private async generateSystemKeys(): Promise<void> {
    // 生成系统主密钥
    const systemKeyPair = await this.multisig.generateKeyPair(
      this.config.algorithms.signature,
      { usage: 'system', name: 'System Master Key' }
    );

    // 生成系统加密密钥
    await this.crypto.generateEncryptionKey(
      'system',
      this.config.algorithms.encryption
    );

    console.log('系统密钥生成完成');
  }

  private async setupDefaultTrustAnchors(): Promise<void> {
    // 添加默认信任锚
    await this.verifier.addTrustAnchor(
      'system_root',
      '0x' + '1'.repeat(64),
      this.config.algorithms.signature,
      10,
      { name: 'System Root CA', type: 'root' }
    );

    await this.verifier.addTrustAnchor(
      'bridge_authority',
      '0x' + '2'.repeat(64),
      this.config.algorithms.signature,
      8,
      { name: 'Bridge Authority', type: 'authority' }
    );

    console.log('默认信任锚设置完成');
  }

  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('系统未初始化，请先调用 initialize() 方法');
    }
  }
}

// 导出默认实例
export const messageSecuritySystem = new MessageSecuritySystem();

// 导出工厂函数
export function createMessageSecuritySystem(config?: Partial<SystemConfig>): MessageSecuritySystem {
  return new MessageSecuritySystem(config);
}

// 导出便捷方法
export const SecurityUtils = {
  /**
   * 快速验证消息
   */
  async quickVerify(
    message: string,
    signature: string,
    publicKey: string,
    algorithm: SignatureAlgorithm = SignatureAlgorithm.ECDSA_SECP256K1
  ): Promise<boolean> {
    const system = new MessageSecuritySystem();
    await system.initialize();
    return await system.verifyIndividualSignature(message, signature, publicKey, algorithm);
  },

  /**
   * 快速加密消息
   */
  async quickEncrypt(
    plaintext: string,
    recipientPublicKey: string
  ): Promise<string> {
    const system = new MessageSecuritySystem();
    await system.initialize();
    const encrypted = await system.encryptMessage(plaintext, 'sender', ['recipient']);
    return encrypted.ciphertext;
  },

  /**
   * 快速生成密钥对
   */
  async quickGenerateKeyPair(
    algorithm: SignatureAlgorithm = SignatureAlgorithm.ECDSA_SECP256K1
  ): Promise<{ publicKey: string; privateKey: string }> {
    const system = new MessageSecuritySystem();
    await system.initialize();
    const keyPair = await system.generateKeyPair(algorithm);
    return {
      publicKey: keyPair.publicKey.publicKey,
      privateKey: keyPair.privateKey.privateKey || ''
    };
  }
};
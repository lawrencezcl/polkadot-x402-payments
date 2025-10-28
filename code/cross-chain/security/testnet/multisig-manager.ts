/**
 * 多签签名方案和密钥管理器
 * 实现密钥生成、存储、管理和多签签名逻辑
 */

import { 
  Key, 
  KeyType, 
  SignatureAlgorithm, 
  MultisigConfig, 
  SignatureRequest, 
  SignatureResponse, 
  CompleteSignature,
  SignatureStatus 
} from './types';
import { TESTNET_CONFIG, DEFAULT_KEY_METADATA, OPERATIONS, ERROR_MESSAGES } from './config';
import { AuditManager } from './audit-manager';

export class MultisigManager {
  private keys: Map<string, Key> = new Map();
  private pendingRequests: Map<string, SignatureRequest> = new Map();
  private partialSignatures: Map<string, SignatureResponse[]> = new Map();
  private config: MultisigConfig;
  private audit: AuditManager;

  constructor(config?: Partial<MultisigConfig>) {
    this.config = { ...TESTNET_CONFIG.multisig, ...config };
    this.audit = new AuditManager();
  }

  /**
   * 生成新的密钥对
   */
  async generateKeyPair(
    algorithm: SignatureAlgorithm = SignatureAlgorithm.ECDSA_SECP256K1,
    metadata?: Record<string, any>
  ): Promise<{ publicKey: Key; privateKey: Key }> {
    try {
      // 生成密钥对
      const keyPair = await this.generateKeyPairInternal(algorithm);
      
      const now = new Date();
      const publicKey: Key = {
        id: this.generateKeyId(),
        type: KeyType.PUBLIC,
        algorithm,
        publicKey: keyPair.publicKey,
        metadata: { ...DEFAULT_KEY_METADATA, ...metadata },
        createdAt: now
      };

      const privateKey: Key = {
        id: this.generateKeyId(),
        type: KeyType.PRIVATE,
        algorithm,
        publicKey: keyPair.publicKey,
        privateKey: keyPair.privateKey,
        metadata: { ...DEFAULT_KEY_METADATA, ...metadata },
        createdAt: now
      };

      // 存储密钥
      this.keys.set(publicKey.id, publicKey);
      this.keys.set(privateKey.id, privateKey);

      // 记录审计日志
      await this.audit.log({
        operation: OPERATIONS.KEY_GENERATE,
        userId: 'system',
        details: { 
          algorithm, 
          publicKeyId: publicKey.id,
          metadata: publicKey.metadata 
        },
        result: 'success'
      });

      return { publicKey, privateKey };
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.KEY_GENERATE,
        userId: 'system',
        details: { algorithm, error: error.message },
        result: 'failure'
      });
      throw new Error(`密钥生成失败: ${error.message}`);
    }
  }

  /**
   * 导入现有密钥
   */
  async importKey(
    publicKey: string,
    privateKey: string | undefined,
    algorithm: SignatureAlgorithm,
    metadata?: Record<string, any>
  ): Promise<Key> {
    try {
      // 验证密钥格式
      if (!this.validateKeyFormat(publicKey, algorithm)) {
        throw new Error(ERROR_MESSAGES.INVALID_KEY);
      }

      const key: Key = {
        id: this.generateKeyId(),
        type: privateKey ? KeyType.PRIVATE : KeyType.PUBLIC,
        algorithm,
        publicKey,
        privateKey,
        metadata: { ...DEFAULT_KEY_METADATA, ...metadata },
        createdAt: new Date()
      };

      this.keys.set(key.id, key);

      await this.audit.log({
        operation: OPERATIONS.KEY_IMPORT,
        userId: 'system',
        details: { 
          keyId: key.id, 
          algorithm, 
          hasPrivateKey: !!privateKey,
          metadata: key.metadata 
        },
        result: 'success'
      });

      return key;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.KEY_IMPORT,
        userId: 'system',
        details: { publicKey: publicKey.substring(0, 20) + '...', error: error.message },
        result: 'failure'
      });
      throw error;
    }
  }

  /**
   * 创建多签签名请求
   */
  async createMultisigRequest(
    message: string,
    messageType: any,
    signerIds: string[],
    threshold?: number,
    timeout?: number,
    metadata?: Record<string, any>
  ): Promise<SignatureRequest> {
    try {
      // 验证签名者
      const validSigners = await this.validateSigners(signerIds);
      if (validSigners.length < (threshold || this.config.threshold)) {
        throw new Error('签名者数量不足');
      }

      const request: SignatureRequest = {
        id: this.generateRequestId(),
        message,
        messageType,
        signers: validSigners,
        threshold: threshold || this.config.threshold,
        timeout: timeout || this.config.timeout,
        metadata: metadata || {},
        createdAt: new Date()
      };

      this.pendingRequests.set(request.id, request);
      this.partialSignatures.set(request.id, []);

      await this.audit.log({
        operation: OPERATIONS.MULTISIG_CREATE,
        userId: 'system',
        details: { 
          requestId: request.id,
          messageType,
          signers: validSigners.length,
          threshold: request.threshold,
          timeout: request.timeout
        },
        result: 'success'
      });

      return request;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MULTISIG_CREATE,
        userId: 'system',
        details: { message: message.substring(0, 50) + '...', error: error.message },
        result: 'failure'
      });
      throw error;
    }
  }

  /**
   * 为多签请求添加签名
   */
  async addSignature(
    requestId: string,
    signerId: string,
    signature: string
  ): Promise<SignatureResponse> {
    try {
      const request = this.pendingRequests.get(requestId);
      if (!request) {
        throw new Error('签名请求不存在');
      }

      // 检查请求是否超时
      if (Date.now() - request.createdAt.getTime() > request.timeout) {
        throw new Error('签名请求已超时');
      }

      // 检查签名者是否在请求列表中
      if (!request.signers.includes(signerId)) {
        throw new Error('签名者不在请求列表中');
      }

      // 获取签名者公钥
      const signerKey = this.keys.get(signerId);
      if (!signerKey) {
        throw new Error('签名者密钥不存在');
      }

      // 验证签名
      const isValid = await this.verifySignature(
        request.message,
        signature,
        signerKey.publicKey,
        signerKey.algorithm
      );

      if (!isValid) {
        throw new Error('签名验证失败');
      }

      const response: SignatureResponse = {
        requestId,
        signerId,
        signature,
        publicKey: signerKey.publicKey,
        timestamp: new Date(),
        status: SignatureStatus.PARTIAL
      };

      // 检查是否已存在该签名者的签名
      const existingSignatures = this.partialSignatures.get(requestId) || [];
      const existingIndex = existingSignatures.findIndex(s => s.signerId === signerId);

      if (existingIndex >= 0) {
        // 更新现有签名
        existingSignatures[existingIndex] = response;
      } else {
        // 添加新签名
        existingSignatures.push(response);
      }

      this.partialSignatures.set(requestId, existingSignatures);

      // 检查是否达到阈值
      if (existingSignatures.length >= request.threshold) {
        response.status = SignatureStatus.COMPLETE;
      }

      await this.audit.log({
        operation: OPERATIONS.MULTISIG_SIGN,
        userId: signerId,
        details: { 
          requestId,
          signatureCount: existingSignatures.length,
          threshold: request.threshold,
          status: response.status
        },
        result: 'success'
      });

      return response;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MULTISIG_SIGN,
        userId: signerId,
        details: { requestId, error: error.message },
        result: 'failure'
      });
      throw error;
    }
  }

  /**
   * 完成多签签名
   */
  async completeMultisig(requestId: string): Promise<CompleteSignature | null> {
    try {
      const request = this.pendingRequests.get(requestId);
      const signatures = this.partialSignatures.get(requestId) || [];

      if (!request) {
        throw new Error('签名请求不存在');
      }

      // 检查是否达到阈值
      if (signatures.length < request.threshold) {
        throw new Error('签名数量不足');
      }

      // 验证所有签名
      const validSignatures = [];
      for (const sig of signatures) {
        const isValid = await this.verifySignature(
          request.message,
          sig.signature,
          sig.publicKey,
          this.keys.get(sig.signerId)?.algorithm || SignatureAlgorithm.ECDSA_SECP256K1
        );

        if (isValid) {
          validSignatures.push(sig);
        }
      }

      if (validSignatures.length < request.threshold) {
        throw new Error('有效签名数量不足');
      }

      const completeSignature: CompleteSignature = {
        requestId,
        message: request.message,
        messageType: request.messageType,
        signatures: validSignatures,
        threshold: request.threshold,
        valid: true,
        verifiedAt: new Date()
      };

      // 清理临时数据
      this.pendingRequests.delete(requestId);
      this.partialSignatures.delete(requestId);

      await this.audit.log({
        operation: OPERATIONS.MULTISIG_COMPLETE,
        userId: 'system',
        details: { 
          requestId,
          signatureCount: validSignatures.length,
          threshold: request.threshold
        },
        result: 'success'
      });

      return completeSignature;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MULTISIG_COMPLETE,
        userId: 'system',
        details: { requestId, error: error.message },
        result: 'failure'
      });
      throw error;
    }
  }

  /**
   * 获取密钥
   */
  getKey(keyId: string): Key | undefined {
    return this.keys.get(keyId);
  }

  /**
   * 获取所有密钥
   */
  getAllKeys(): Key[] {
    return Array.from(this.keys.values());
  }

  /**
   * 获取待处理请求
   */
  getPendingRequests(): SignatureRequest[] {
    return Array.from(this.pendingRequests.values());
  }

  /**
   * 删除密钥
   */
  async deleteKey(keyId: string): Promise<boolean> {
    try {
      const key = this.keys.get(keyId);
      if (!key) {
        return false;
      }

      this.keys.delete(keyId);

      await this.audit.log({
        operation: OPERATIONS.KEY_DELETE,
        userId: 'system',
        details: { keyId, algorithm: key.algorithm },
        result: 'success'
      });

      return true;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.KEY_DELETE,
        userId: 'system',
        details: { keyId, error: error.message },
        result: 'failure'
      });
      return false;
    }
  }

  /**
   * 清理过期请求
   */
  cleanup(): void {
    const now = Date.now();
    const expiredRequests: string[] = [];

    for (const [requestId, request] of this.pendingRequests) {
      if (now - request.createdAt.getTime() > request.timeout) {
        expiredRequests.push(requestId);
      }
    }

    for (const requestId of expiredRequests) {
      this.pendingRequests.delete(requestId);
      this.partialSignatures.delete(requestId);
    }
  }

  // 私有方法

  private async generateKeyPairInternal(algorithm: SignatureAlgorithm): Promise<{ publicKey: string; privateKey: string }> {
    // 这里应该实现实际的密钥生成逻辑
    // 由于这是示例代码，我们使用模拟数据
    switch (algorithm) {
      case SignatureAlgorithm.ECDSA_SECP256K1:
        return {
          publicKey: '0x' + '1'.repeat(64),
          privateKey: '0x' + '2'.repeat(64)
        };
      case SignatureAlgorithm.ED25519:
        return {
          publicKey: 'ed25519_' + '1'.repeat(64),
          privateKey: 'ed25519_' + '2'.repeat(64)
        };
      default:
        throw new Error(`不支持的算法: ${algorithm}`);
    }
  }

  private validateKeyFormat(publicKey: string, algorithm: SignatureAlgorithm): boolean {
    // 简化的密钥格式验证
    switch (algorithm) {
      case SignatureAlgorithm.ECDSA_SECP256K1:
        return publicKey.startsWith('0x') && publicKey.length === 66;
      case SignatureAlgorithm.ED25519:
        return publicKey.startsWith('ed25519_') && publicKey.length === 72;
      default:
        return false;
    }
  }

  private async validateSigners(signerIds: string[]): Promise<string[]> {
    const validSigners: string[] = [];
    
    for (const signerId of signerIds) {
      const key = this.keys.get(signerId);
      if (key && key.type === KeyType.PUBLIC) {
        validSigners.push(signerId);
      }
    }
    
    return validSigners;
  }

  private async verifySignature(
    message: string,
    signature: string,
    publicKey: string,
    algorithm: SignatureAlgorithm
  ): Promise<boolean> {
    // 这里应该实现实际的签名验证逻辑
    // 由于这是示例代码，我们使用简单的验证
    return signature.length > 0 && publicKey.length > 0;
  }

  private generateKeyId(): string {
    return `key_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
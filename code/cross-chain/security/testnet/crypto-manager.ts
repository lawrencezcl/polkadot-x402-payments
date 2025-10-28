/**
 * 消息加密和解密管理器
 * 实现消息的加密、解密和密钥交换功能
 */

import { 
  EncryptionAlgorithm, 
  EncryptedMessage, 
  DecryptedMessage,
  Key 
} from './types';
import { TESTNET_CONFIG, OPERATIONS, ERROR_MESSAGES } from './config';
import { AuditManager } from './audit-manager';

export class CryptoManager {
  private encryptionKeys: Map<string, Key> = new Map();
  private sharedSecrets: Map<string, string> = new Map();
  private config: {
    algorithm: EncryptionAlgorithm;
    keyLength: number;
    ivLength: number;
    authTagLength: number;
  };
  private audit: AuditManager;

  constructor(algorithm?: EncryptionAlgorithm) {
    this.config = {
      algorithm: algorithm || TESTNET_CONFIG.algorithms.encryption,
      keyLength: this.getKeyLength(algorithm || TESTNET_CONFIG.algorithms.encryption),
      ivLength: this.getIVLength(algorithm || TESTNET_CONFIG.algorithms.encryption),
      authTagLength: this.getAuthTagLength(algorithm || TESTNET_CONFIG.algorithms.encryption)
    };
    this.audit = new AuditManager();
  }

  /**
   * 生成加密密钥
   */
  async generateEncryptionKey(
    recipientId: string,
    algorithm?: EncryptionAlgorithm
  ): Promise<Key> {
    try {
      const algo = algorithm || this.config.algorithm;
      const keyData = await this.generateKeyInternal(algo);

      const key: Key = {
        id: this.generateKeyId(),
        type: KeyType.PUBLIC,
        algorithm: algo as any,
        publicKey: keyData.publicKey,
        privateKey: keyData.privateKey,
        metadata: {
          usage: 'encryption',
          recipientId,
          createdBy: 'crypto-manager'
        },
        createdAt: new Date()
      };

      this.encryptionKeys.set(key.id, key);

      await this.audit.log({
        operation: OPERATIONS.KEY_GENERATE,
        userId: recipientId,
        details: { 
          keyId: key.id,
          algorithm: algo,
          recipientId,
          keyType: 'encryption'
        },
        result: 'success'
      });

      return key;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.KEY_GENERATE,
        userId: recipientId,
        details: { algorithm, error: error.message },
        result: 'failure'
      });
      throw new Error(`加密密钥生成失败: ${error.message}`);
    }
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
    try {
      const algo = algorithm || this.config.algorithm;
      
      if (!this.validateKeyFormat(publicKey, algo)) {
        throw new Error(ERROR_MESSAGES.INVALID_KEY);
      }

      const key: Key = {
        id: this.generateKeyId(),
        type: privateKey ? KeyType.PRIVATE : KeyType.PUBLIC,
        algorithm: algo as any,
        publicKey,
        privateKey,
        metadata: {
          usage: 'encryption',
          recipientId,
          imported: true
        },
        createdAt: new Date()
      };

      this.encryptionKeys.set(key.id, key);

      await this.audit.log({
        operation: OPERATIONS.KEY_IMPORT,
        userId: recipientId,
        details: { 
          keyId: key.id,
          algorithm: algo,
          hasPrivateKey: !!privateKey,
          recipientId
        },
        result: 'success'
      });

      return key;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.KEY_IMPORT,
        userId: recipientId,
        details: { publicKey: publicKey.substring(0, 20) + '...', error: error.message },
        result: 'failure'
      });
      throw error;
    }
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
    try {
      if (!plaintext || plaintext.length === 0) {
        throw new Error(ERROR_MESSAGES.INVALID_MESSAGE);
      }

      if (plaintext.length > TESTNET_CONFIG.security.maxMessageSize) {
        throw new Error('消息大小超过限制');
      }

      // 获取发送者密钥
      const senderKey = this.findKeyByRecipient(senderId);
      if (!senderKey) {
        throw new Error('发送者密钥不存在');
      }

      // 验证接收者密钥
      const validRecipients = [];
      for (const recipientId of recipientIds) {
        const recipientKey = this.findKeyByRecipient(recipientId);
        if (recipientKey) {
          validRecipients.push(recipientId);
        }
      }

      if (validRecipients.length === 0) {
        throw new Error('没有有效的接收者密钥');
      }

      // 执行加密
      const encryptionResult = await this.encryptInternal(
        plaintext,
        senderKey,
        validRecipients
      );

      const encryptedMessage: EncryptedMessage = {
        id: this.generateMessageId(),
        ciphertext: encryptionResult.ciphertext,
        iv: encryptionResult.iv,
        authTag: encryptionResult.authTag,
        algorithm: this.config.algorithm,
        recipients: validRecipients,
        sender: senderId,
        timestamp: new Date(),
        metadata: metadata || {}
      };

      await this.audit.log({
        operation: OPERATIONS.MESSAGE_ENCRYPT,
        userId: senderId,
        details: { 
          messageId: encryptedMessage.id,
          recipients: validRecipients.length,
          messageSize: plaintext.length,
          algorithm: this.config.algorithm
        },
        result: 'success'
      });

      return encryptedMessage;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MESSAGE_ENCRYPT,
        userId: senderId,
        details: { 
          messageSize: plaintext.length,
          recipients: recipientIds.length,
          error: error.message 
        },
        result: 'failure'
      });
      throw new Error(`消息加密失败: ${error.message}`);
    }
  }

  /**
   * 解密消息
   */
  async decryptMessage(
    encryptedMessage: EncryptedMessage,
    recipientId: string
  ): Promise<DecryptedMessage> {
    try {
      // 验证接收者是否在接收者列表中
      if (!encryptedMessage.recipients.includes(recipientId)) {
        throw new Error('接收者不在消息接收者列表中');
      }

      // 获取接收者密钥
      const recipientKey = this.findKeyByRecipient(recipientId);
      if (!recipientKey) {
        throw new Error('接收者密钥不存在');
      }

      // 执行解密
      const plaintext = await this.decryptInternal(
        encryptedMessage,
        recipientKey
      );

      const decryptedMessage: DecryptedMessage = {
        id: encryptedMessage.id,
        plaintext,
        sender: encryptedMessage.sender,
        timestamp: encryptedMessage.timestamp,
        metadata: encryptedMessage.metadata
      };

      await this.audit.log({
        operation: OPERATIONS.MESSAGE_DECRYPT,
        userId: recipientId,
        details: { 
          messageId: encryptedMessage.id,
          sender: encryptedMessage.sender,
          messageSize: plaintext.length,
          algorithm: encryptedMessage.algorithm
        },
        result: 'success'
      });

      return decryptedMessage;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.MESSAGE_DECRYPT,
        userId: recipientId,
        details: { 
          messageId: encryptedMessage.id,
          recipientId,
          error: error.message 
        },
        result: 'failure'
      });
      throw new Error(`消息解密失败: ${error.message}`);
    }
  }

  /**
   * 建立共享密钥
   */
  async establishSharedSecret(
    localKeyId: string,
    remotePublicKey: string,
    algorithm?: EncryptionAlgorithm
  ): Promise<string> {
    try {
      const localKey = this.encryptionKeys.get(localKeyId);
      if (!localKey || !localKey.privateKey) {
        throw new Error('本地私钥不存在');
      }

      const sharedSecret = await this.deriveSharedSecret(
        localKey.privateKey,
        remotePublicKey,
        algorithm || this.config.algorithm
      );

      const secretId = this.generateSecretId();
      this.sharedSecrets.set(secretId, sharedSecret);

      await this.audit.log({
        operation: OPERATIONS.KEY_GENERATE,
        userId: 'system',
        details: { 
          secretId,
          localKeyId,
          algorithm: algorithm || this.config.algorithm,
          remoteKeyPreview: remotePublicKey.substring(0, 20) + '...'
        },
        result: 'success'
      });

      return sharedSecret;
    } catch (error) {
      await this.audit.log({
        operation: OPERATIONS.KEY_GENERATE,
        userId: 'system',
        details: { 
          localKeyId,
          remoteKeyPreview: remotePublicKey.substring(0, 20) + '...',
          error: error.message 
        },
        result: 'failure'
      });
      throw new Error(`共享密钥建立失败: ${error.message}`);
    }
  }

  /**
   * 获取加密密钥
   */
  getEncryptionKey(keyId: string): Key | undefined {
    return this.encryptionKeys.get(keyId);
  }

  /**
   * 获取所有加密密钥
   */
  getAllEncryptionKeys(): Key[] {
    return Array.from(this.encryptionKeys.values());
  }

  /**
   * 删除加密密钥
   */
  async deleteEncryptionKey(keyId: string): Promise<boolean> {
    try {
      const key = this.encryptionKeys.get(keyId);
      if (!key) {
        return false;
      }

      this.encryptionKeys.delete(keyId);

      await this.audit.log({
        operation: OPERATIONS.KEY_DELETE,
        userId: 'system',
        details: { 
          keyId,
          algorithm: key.algorithm,
          recipientId: key.metadata.recipientId
        },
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
   * 清理过期数据
   */
  cleanup(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24小时

    // 清理过期的共享密钥
    const expiredSecrets: string[] = [];
    for (const [secretId] of this.sharedSecrets) {
      // 这里应该检查共享密钥的创建时间
      // 由于是示例代码，我们简单地清理所有密钥
      expiredSecrets.push(secretId);
    }

    for (const secretId of expiredSecrets) {
      this.sharedSecrets.delete(secretId);
    }
  }

  // 私有方法

  private async generateKeyInternal(algorithm: EncryptionAlgorithm): Promise<{ publicKey: string; privateKey: string }> {
    switch (algorithm) {
      case EncryptionAlgorithm.AES_256_GCM:
        return {
          publicKey: 'aes_' + this.generateRandomHex(64),
          privateKey: 'aes_' + this.generateRandomHex(64)
        };
      case EncryptionAlgorithm.CHACHA20_POLY1305:
        return {
          publicKey: 'chacha_' + this.generateRandomHex(64),
          privateKey: 'chacha_' + this.generateRandomHex(64)
        };
      case EncryptionAlgorithm.RSA_OAEP:
        return {
          publicKey: 'rsa_' + this.generateRandomHex(256),
          privateKey: 'rsa_' + this.generateRandomHex(256)
        };
      default:
        throw new Error(`不支持的加密算法: ${algorithm}`);
    }
  }

  private validateKeyFormat(publicKey: string, algorithm: EncryptionAlgorithm): boolean {
    switch (algorithm) {
      case EncryptionAlgorithm.AES_256_GCM:
        return publicKey.startsWith('aes_') && publicKey.length === 68;
      case EncryptionAlgorithm.CHACHA20_POLY1305:
        return publicKey.startsWith('chacha_') && publicKey.length === 74;
      case EncryptionAlgorithm.RSA_OAEP:
        return publicKey.startsWith('rsa_') && publicKey.length === 260;
      default:
        return false;
    }
  }

  private async encryptInternal(
    plaintext: string,
    senderKey: Key,
    recipients: string[]
  ): Promise<{ ciphertext: string; iv: string; authTag: string }> {
    // 这里应该实现实际的加密逻辑
    // 由于这是示例代码，我们使用模拟数据
    const iv = this.generateRandomHex(this.config.ivLength);
    const authTag = this.generateRandomHex(this.config.authTagLength);
    const ciphertext = `encrypted_${btoa(plaintext)}_${iv}_${authTag}`;

    return { ciphertext, iv, authTag };
  }

  private async decryptInternal(
    encryptedMessage: EncryptedMessage,
    recipientKey: Key
  ): Promise<string> {
    // 这里应该实现实际的解密逻辑
    // 由于这是示例代码，我们使用模拟解密
    if (!encryptedMessage.ciphertext.startsWith('encrypted_')) {
      throw new Error('无效的密文格式');
    }

    const parts = encryptedMessage.ciphertext.split('_');
    if (parts.length !== 3) {
      throw new Error('密文格式错误');
    }

    const encodedPlaintext = parts[1];
    return atob(encodedPlaintext);
  }

  private async deriveSharedSecret(
    localPrivateKey: string,
    remotePublicKey: string,
    algorithm: EncryptionAlgorithm
  ): Promise<string> {
    // 这里应该实现实际的密钥派生逻辑
    // 由于这是示例代码，我们使用模拟数据
    const secret = `shared_${localPrivateKey.substring(0, 20)}_${remotePublicKey.substring(0, 20)}`;
    return secret;
  }

  private findKeyByRecipient(recipientId: string): Key | undefined {
    for (const key of this.encryptionKeys.values()) {
      if (key.metadata.recipientId === recipientId) {
        return key;
      }
    }
    return undefined;
  }

  private getKeyLength(algorithm: EncryptionAlgorithm): number {
    switch (algorithm) {
      case EncryptionAlgorithm.AES_256_GCM:
        return 256;
      case EncryptionAlgorithm.CHACHA20_POLY1305:
        return 256;
      case EncryptionAlgorithm.RSA_OAEP:
        return 2048;
      default:
        return 256;
    }
  }

  private getIVLength(algorithm: EncryptionAlgorithm): number {
    switch (algorithm) {
      case EncryptionAlgorithm.AES_256_GCM:
        return 12;
      case EncryptionAlgorithm.CHACHA20_POLY1305:
        return 12;
      default:
        return 12;
    }
  }

  private getAuthTagLength(algorithm: EncryptionAlgorithm): number {
    switch (algorithm) {
      case EncryptionAlgorithm.AES_256_GCM:
        return 16;
      case EncryptionAlgorithm.CHACHA20_POLY1305:
        return 16;
      default:
        return 16;
    }
  }

  private generateRandomHex(length: number): string {
    const chars = '0123456789abcdef';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  private generateKeyId(): string {
    return `enc_key_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateSecretId(): string {
    return `secret_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
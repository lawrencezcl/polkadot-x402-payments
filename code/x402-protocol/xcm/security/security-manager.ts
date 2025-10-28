/**
 * XCM消息加密和签名模块
 * 提供跨链消息的安全保护功能
 */

import {
  XCMEncryptionConfig,
  XCMSignatureConfig,
  XCMKeyManagement,
  XCMMessage,
  XCMValidationResult
} from '../types';
import { Logger } from '../../utils/logger';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';
import { webcrypto } from 'crypto';

export class XCMSecurityManager {
  private logger: Logger;
  private encryptionConfig: XCMEncryptionConfig;
  private signatureConfig: XCMSignatureConfig;
  private keyStore: Map<string, XCMKeyManagement>;
  private keyRotationInterval: NodeJS.Timeout | null = null;

  constructor(
    encryptionConfig: XCMEncryptionConfig,
    signatureConfig: XCMSignatureConfig
  ) {
    this.logger = new Logger('XCMSecurityManager');
    this.encryptionConfig = encryptionConfig;
    this.signatureConfig = signatureConfig;
    this.keyStore = new Map();
    
    this.initializeKeyRotation();
  }

  /**
   * 加密消息
   */
  async encryptMessage(
    message: XCMMessage,
    recipientPublicKey: string,
    senderPrivateKey: string
  ): Promise<{ encryptedMessage: string; encryptionKey: string }> {
    try {
      // 生成会话密钥
      const sessionKey = await this.generateSessionKey();
      
      // 使用会话密钥加密消息
      const encryptedPayload = await this.encryptPayload(
        JSON.stringify(message.payload),
        sessionKey
      );

      // 使用接收者公钥加密会话密钥
      const encryptedSessionKey = await this.encryptSessionKey(
        sessionKey,
        recipientPublicKey
      );

      // 创建加密消息
      const encryptedMessage: XCMMessage = {
        ...message,
        payload: {
          encrypted: true,
          data: encryptedPayload,
          algorithm: this.encryptionConfig.algorithm,
          iv: encryptedPayload.iv,
          authTag: encryptedPayload.authTag
        }
      };

      this.logger.info('消息加密成功', {
        messageId: message.id,
        algorithm: this.encryptionConfig.algorithm
      });

      return {
        encryptedMessage: JSON.stringify(encryptedMessage),
        encryptionKey: encryptedSessionKey
      };
    } catch (error) {
      this.logger.error('消息加密失败', { error: error.message, messageId: message.id });
      throw new Error(`消息加密失败: ${error.message}`);
    }
  }

  /**
   * 解密消息
   */
  async decryptMessage(
    encryptedMessage: string,
    encryptedSessionKey: string,
    recipientPrivateKey: string
  ): Promise<XCMMessage> {
    try {
      // 解析加密消息
      const message: XCMMessage = JSON.parse(encryptedMessage);

      if (!message.payload.encrypted) {
        throw new Error('消息未加密');
      }

      // 解密会话密钥
      const sessionKey = await this.decryptSessionKey(
        encryptedSessionKey,
        recipientPrivateKey
      );

      // 解密消息载荷
      const decryptedPayload = await this.decryptPayload(
        {
          data: message.payload.data,
          iv: message.payload.iv,
          authTag: message.payload.authTag
        },
        sessionKey
      );

      // 重建原始消息
      const originalMessage: XCMMessage = {
        ...message,
        payload: JSON.parse(decryptedPayload)
      };

      this.logger.info('消息解密成功', {
        messageId: message.id,
        algorithm: this.encryptionConfig.algorithm
      });

      return originalMessage;
    } catch (error) {
      this.logger.error('消息解密失败', { error: error.message });
      throw new Error(`消息解密失败: ${error.message}`);
    }
  }

  /**
   * 签名消息
   */
  async signMessage(
    message: XCMMessage,
    privateKey: string,
    keyId: string
  ): Promise<{ signature: string; signedMessage: string }> {
    try {
      // 创建签名载荷
      const payload = this.createSignaturePayload(message);
      
      // 生成签名
      const signature = await this.generateSignature(payload, privateKey);
      
      // 创建签名消息
      const signedMessage: XCMMessage = {
        ...message,
        payload: {
          ...message.payload,
          signature,
          keyId,
          signatureAlgorithm: this.signatureConfig.algorithm,
          hashAlgorithm: this.signatureConfig.hash,
          timestamp: Date.now()
        }
      };

      this.logger.info('消息签名成功', {
        messageId: message.id,
        keyId,
        algorithm: this.signatureConfig.algorithm
      });

      return {
        signature,
        signedMessage: JSON.stringify(signedMessage)
      };
    } catch (error) {
      this.logger.error('消息签名失败', { error: error.message, messageId: message.id });
      throw new Error(`消息签名失败: ${error.message}`);
    }
  }

  /**
   * 验证消息签名
   */
  async verifyMessageSignature(
    signedMessage: string,
    publicKey: string
  ): Promise<XCMValidationResult> {
    try {
      const startTime = Date.now();
      
      // 解析签名消息
      const message: XCMMessage = JSON.parse(signedMessage);
      const signaturePayload = message.payload;

      if (!signaturePayload.signature) {
        return {
          valid: false,
          errors: ['消息缺少签名'],
          warnings: [],
          metrics: {
            verificationTime: Date.now() - startTime
          }
        };
      }

      // 重建签名载荷
      const payload = this.createSignaturePayload(message);
      
      // 验证签名
      const isValid = await this.verifySignature(
        payload,
        signaturePayload.signature,
        publicKey
      );

      const verificationTime = Date.now() - startTime;

      if (isValid) {
        this.logger.info('消息签名验证成功', {
          messageId: message.id,
          keyId: signaturePayload.keyId,
          verificationTime
        });

        return {
          valid: true,
          errors: [],
          warnings: [],
          metrics: {
            verificationTime,
            signatureValidationTime: verificationTime
          }
        };
      } else {
        this.logger.warn('消息签名验证失败', {
          messageId: message.id,
          keyId: signaturePayload.keyId
        });

        return {
          valid: false,
          errors: ['签名验证失败'],
          warnings: [],
          metrics: {
            verificationTime,
            signatureValidationTime: verificationTime
          }
        };
      }
    } catch (error) {
      this.logger.error('消息签名验证异常', { error: error.message });
      return {
        valid: false,
        errors: [`签名验证异常: ${error.message}`],
        warnings: [],
        metrics: {
          verificationTime: Date.now()
        }
      };
    }
  }

  /**
   * 生成密钥对
   */
  async generateKeyPair(): Promise<{ publicKey: string; privateKey: string; keyId: string }> {
    try {
      const keyId = this.generateKeyId();
      
      // 根据签名算法生成密钥对
      let publicKey: string, privateKey: string;

      switch (this.signatureConfig.algorithm) {
        case 'Ed25519':
          const ed25519KeyPair = await this.generateEd25519KeyPair();
          publicKey = ed25519KeyPair.publicKey;
          privateKey = ed25519KeyPair.privateKey;
          break;
        
        case 'ECDSA':
          const ecdsaKeyPair = await this.generateECDSAKeyPair();
          publicKey = ecdsaKeyPair.publicKey;
          privateKey = ecdsaKeyPair.privateKey;
          break;
        
        default:
          throw new Error(`不支持的签名算法: ${this.signatureConfig.algorithm}`);
      }

      // 存储密钥信息
      const keyInfo: XCMKeyManagement = {
        keyId,
        type: 'signature',
        publicKey,
        encryptedPrivateKey: await this.encryptPrivateKey(privateKey),
        version: 1,
        createdAt: Date.now(),
        status: 'active',
        usage: {
          lastUsed: 0,
          useCount: 0
        }
      };

      this.keyStore.set(keyId, keyInfo);

      this.logger.info('密钥对生成成功', {
        keyId,
        algorithm: this.signatureConfig.algorithm
      });

      return { publicKey, privateKey, keyId };
    } catch (error) {
      this.logger.error('密钥对生成失败', { error: error.message });
      throw new Error(`密钥对生成失败: ${error.message}`);
    }
  }

  /**
   * 导入密钥
   */
  async importKey(
    keyId: string,
    publicKey: string,
    encryptedPrivateKey: string,
    type: 'signature' | 'encryption' = 'signature'
  ): Promise<void> {
    const keyInfo: XCMKeyManagement = {
      keyId,
      type,
      publicKey,
      encryptedPrivateKey,
      version: 1,
      createdAt: Date.now(),
      status: 'active',
      usage: {
        lastUsed: 0,
        useCount: 0
      }
    };

    this.keyStore.set(keyId, keyInfo);

    this.logger.info('密钥导入成功', { keyId, type });
  }

  /**
   * 获取密钥信息
   */
  getKeyInfo(keyId: string): XCMKeyManagement | undefined {
    return this.keyStore.get(keyId);
  }

  /**
   * 撤销密钥
   */
  async revokeKey(keyId: string): Promise<void> {
    const keyInfo = this.keyStore.get(keyId);
    if (keyInfo) {
      keyInfo.status = 'revoked';
      this.keyStore.set(keyId, keyInfo);

      this.logger.info('密钥已撤销', { keyId });
    }
  }

  /**
   * 生成会话密钥
   */
  private async generateSessionKey(): Promise<Buffer> {
    return randomBytes(32); // 256位密钥
  }

  /**
   * 加密载荷
   */
  private async encryptPayload(payload: string, key: Buffer): Promise<any> {
    const iv = randomBytes(16);
    
    let cipher: any;
    if (this.encryptionConfig.algorithm === 'AES-256-GCM') {
      const crypto = await import('crypto');
      cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    } else {
      throw new Error(`不支持的加密算法: ${this.encryptionConfig.algorithm}`);
    }

    let encrypted = cipher.update(payload, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();

    return {
      data: encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex')
    };
  }

  /**
   * 解密载荷
   */
  private async decryptPayload(encryptedPayload: any, key: Buffer): Promise<string> {
    const { data, iv, authTag } = encryptedPayload;
    
    let decipher: any;
    if (this.encryptionConfig.algorithm === 'AES-256-GCM') {
      const crypto = await import('crypto');
      decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
      decipher.setAuthTag(Buffer.from(authTag, 'hex'));
    } else {
      throw new Error(`不支持的加密算法: ${this.encryptionConfig.algorithm}`);
    }

    let decrypted = decipher.update(data, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  /**
   * 加密会话密钥
   */
  private async encryptSessionKey(sessionKey: Buffer, publicKey: string): Promise<string> {
    try {
      // 使用RSA-OAEP加密会话密钥
      const { publicKey: rsaPublicKey } = await this.importPublicKey(publicKey);
      const encrypted = await crypto.webcrypto.subtle.encrypt(
        {
          name: 'RSA-OAEP'
        },
        rsaPublicKey,
        sessionKey
      );
      
      return Buffer.from(encrypted).toString('base64');
    } catch (error) {
      this.logger.error('会话密钥加密失败', { error: error.message });
      throw new Error(`会话密钥加密失败: ${error.message}`);
    }
  }

  /**
   * 解密会话密钥
   */
  private async decryptSessionKey(encryptedKey: string, privateKey: string): Promise<Buffer> {
    try {
      // 使用RSA-OAEP解密会话密钥
      const { privateKey: rsaPrivateKey } = await this.importPrivateKey(privateKey);
      const decrypted = await crypto.webcrypto.subtle.decrypt(
        {
          name: 'RSA-OAEP'
        },
        rsaPrivateKey,
        Buffer.from(encryptedKey, 'base64')
      );
      
      return Buffer.from(decrypted);
    } catch (error) {
      this.logger.error('会话密钥解密失败', { error: error.message });
      throw new Error(`会话密钥解密失败: ${error.message}`);
    }
  }

  /**
   * 导入公钥
   */
  private async importPublicKey(publicKeyPem: string): Promise<CryptoKeyPair> {
    const pemHeader = '-----BEGIN PUBLIC KEY-----';
    const pemFooter = '-----END PUBLIC KEY-----';
    const pemContents = publicKeyPem.replace(pemHeader, '').replace(pemFooter, '').replace(/\s/g, '');
    const binaryDer = Buffer.from(pemContents, 'base64');
    
    const cryptoKey = await crypto.webcrypto.subtle.importKey(
      'spki',
      binaryDer,
      {
        name: 'RSA-OAEP',
        hash: 'SHA-256'
      },
      true,
      ['encrypt']
    );
    
    return { publicKey: cryptoKey } as CryptoKeyPair;
  }

  /**
   * 导入私钥
   */
  private async importPrivateKey(privateKeyPem: string): Promise<CryptoKeyPair> {
    const pemHeader = '-----BEGIN PRIVATE KEY-----';
    const pemFooter = '-----END PRIVATE KEY-----';
    const pemContents = privateKeyPem.replace(pemHeader, '').replace(pemFooter, '').replace(/\s/g, '');
    const binaryDer = Buffer.from(pemContents, 'base64');
    
    const cryptoKey = await crypto.webcrypto.subtle.importKey(
      'pkcs8',
      binaryDer,
      {
        name: 'RSA-OAEP',
        hash: 'SHA-256'
      },
      true,
      ['decrypt']
    );
    
    return { privateKey: cryptoKey } as CryptoKeyPair;
  }

  /**
   * 创建签名载荷
   */
  private createSignaturePayload(message: XCMMessage): string {
    const { signature, ...payloadWithoutSignature } = message.payload as any;
    const payload = {
      version: message.version,
      id: message.id,
      source: message.source,
      destination: message.destination,
      type: message.type,
      payload: payloadWithoutSignature,
      timestamp: message.timestamp
    };

    return JSON.stringify(payload);
  }

  /**
   * 生成签名
   */
  private async generateSignature(payload: string, privateKey: string): Promise<string> {
    const crypto = await import('crypto');
    
    const sign = crypto.createSign(this.signatureConfig.hash);
    sign.update(payload);
    sign.end();

    return sign.sign(privateKey, 'hex');
  }

  /**
   * 验证签名
   */
  private async verifySignature(payload: string, signature: string, publicKey: string): Promise<boolean> {
    const crypto = await import('crypto');
    
    const verify = crypto.createVerify(this.signatureConfig.hash);
    verify.update(payload);
    verify.end();

    return verify.verify(publicKey, signature, 'hex');
  }

  /**
   * 生成Ed25519密钥对
   */
  private async generateEd25519KeyPair(): Promise<{ publicKey: string; privateKey: string }> {
    const crypto = await import('crypto');
    const keyPair = crypto.generateKeyPairSync('ed25519');
    
    return {
      publicKey: keyPair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      privateKey: keyPair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    };
  }

  /**
   * 生成ECDSA密钥对
   */
  private async generateECDSAKeyPair(): Promise<{ publicKey: string; privateKey: string }> {
    const crypto = await import('crypto');
    const curve = this.signatureConfig.curve || 'secp256k1';
    const keyPair = crypto.generateKeyPairSync('ec', {
      namedCurve: curve
    });
    
    return {
      publicKey: keyPair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      privateKey: keyPair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
    };
  }

  /**
   * 加密私钥
   */
  private async encryptPrivateKey(privateKey: string): Promise<string> {
    const password = process.env.XCM_KEY_PASSWORD || 'default-password';
    const salt = randomBytes(16);
    const key = scryptSync(password, salt, 32);
    
    const cipher = createCipheriv('aes-256-gcm', key, salt);
    let encrypted = cipher.update(privateKey, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();
    
    return JSON.stringify({
      data: encrypted,
      salt: salt.toString('hex'),
      authTag: authTag.toString('hex')
    });
  }

  /**
   * 生成密钥ID
   */
  private generateKeyId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 15);
    return `key_${timestamp}_${random}`;
  }

  /**
   * 初始化密钥轮换
   */
  private initializeKeyRotation(): void {
    const rotationInterval = 24 * 60 * 60 * 1000; // 24小时
    
    this.keyRotationInterval = setInterval(() => {
      this.rotateKeys().catch(error => {
        this.logger.error('密钥轮换失败', { error: error.message });
      });
    }, rotationInterval);

    this.logger.info('密钥轮换已初始化', { interval: '24h' });
  }

  /**
   * 轮换密钥
   */
  private async rotateKeys(): Promise<void> {
    this.logger.info('开始密钥轮换');

    // 标记旧密钥为非活跃状态
    for (const [keyId, keyInfo] of this.keyStore.entries()) {
      if (keyInfo.status === 'active') {
        keyInfo.status = 'inactive';
        this.keyStore.set(keyId, keyInfo);
      }
    }

    // 生成新密钥对
    await this.generateKeyPair();

    this.logger.info('密钥轮换完成');
  }

  /**
   * 清理资源
   */
  destroy(): void {
    if (this.keyRotationInterval) {
      clearInterval(this.keyRotationInterval);
    }
    
    this.keyStore.clear();
    this.logger.info('安全管理器已清理');
  }
}
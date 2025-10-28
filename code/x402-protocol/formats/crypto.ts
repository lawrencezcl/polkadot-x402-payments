/**
 * X402支付协议加密和签名机制
 * Encryption and Signature Mechanisms for X402 Protocol
 */

import crypto from 'crypto';
import { PaymentRequest, PaymentResponse } from './schemas';

export interface EncryptionOptions {
  algorithm?: 'aes-256-gcm' | 'aes-256-cbc';
  keyDerivation?: 'pbkdf2' | 'scrypt' | 'argon2';
  iterations?: number;
  keyLength?: number;
  saltLength?: number;
}

export interface SignatureOptions {
  algorithm: 'ecdsa' | 'rsa' | 'ed25519';
  hashAlgorithm: 'sha256' | 'sha3' | 'blake2b';
  privateKey: string;
  publicKey?: string;
}

export interface CryptoResult {
  success: boolean;
  data?: any;
  error?: string;
  metadata?: Record<string, any>;
}

/**
 * X402加密工具类
 */
export class X402Encryption {
  private defaultOptions: Required<EncryptionOptions>;

  constructor(options?: EncryptionOptions) {
    this.defaultOptions = {
      algorithm: 'aes-256-gcm',
      keyDerivation: 'pbkdf2',
      iterations: 100000,
      keyLength: 32,
      saltLength: 32,
      ...options
    };
  }

  /**
   * 生成加密密钥
   */
  generateKey(password: string, salt?: Buffer): CryptoResult {
    try {
      const saltBuffer = salt || crypto.randomBytes(this.defaultOptions.saltLength);
      
      let derivedKey: Buffer;
      
      switch (this.defaultOptions.keyDerivation) {
        case 'pbkdf2':
          derivedKey = crypto.pbkdf2Sync(
            password, 
            saltBuffer, 
            this.defaultOptions.iterations, 
            this.defaultOptions.keyLength, 
            'sha256'
          );
          break;
          
        case 'scrypt':
          derivedKey = crypto.scryptSync(
            password, 
            saltBuffer, 
            this.defaultOptions.keyLength,
            {
              N: 16384,
              r: 8,
              p: 1
            }
          );
          break;
          
        default:
          throw new Error(`Unsupported key derivation: ${this.defaultOptions.keyDerivation}`);
      }

      return {
        success: true,
        data: {
          key: derivedKey,
          salt: saltBuffer
        },
        metadata: {
          algorithm: this.defaultOptions.keyDerivation,
          iterations: this.defaultOptions.iterations,
          keyLength: this.defaultOptions.keyLength
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Key generation failed'
      };
    }
  }

  /**
   * 加密数据
   */
  encrypt(data: any, password: string): CryptoResult {
    try {
      // 生成密钥和盐
      const keyResult = this.generateKey(password);
      if (!keyResult.success) {
        return keyResult;
      }

      const { key, salt } = keyResult.data;

      // 序列化数据
      const dataBuffer = Buffer.from(JSON.stringify(data), 'utf8');

      if (this.defaultOptions.algorithm === 'aes-256-gcm') {
        return this.encryptGCM(dataBuffer, key, salt);
      } else {
        return this.encryptCBC(dataBuffer, key, salt);
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Encryption failed'
      };
    }
  }

  /**
   * 解密数据
   */
  decrypt(encryptedData: any, password: string): CryptoResult {
    try {
      const { key, salt } = this.generateKey(password, Buffer.from(encryptedData.salt, 'hex')).data;

      if (encryptedData.algorithm === 'aes-256-gcm') {
        return this.decryptGCM(encryptedData, key);
      } else {
        return this.decryptCBC(encryptedData, key);
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Decryption failed'
      };
    }
  }

  /**
   * AES-256-GCM加密
   */
  private encryptGCM(data: Buffer, key: Buffer, salt: Buffer): CryptoResult {
    try {
      const iv = crypto.randomBytes(12); // GCM标准IV长度
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      
      let encrypted = cipher.update(data);
      cipher.final();
      const authTag = cipher.getAuthTag();

      return {
        success: true,
        data: {
          encrypted: encrypted.toString('hex'),
          iv: iv.toString('hex'),
          authTag: authTag.toString('hex'),
          salt: salt.toString('hex'),
          algorithm: 'aes-256-gcm'
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'GCM encryption failed'
      };
    }
  }

  /**
   * AES-256-GCM解密
   */
  private decryptGCM(encryptedData: any, key: Buffer): CryptoResult {
    try {
      const iv = Buffer.from(encryptedData.iv, 'hex');
      const authTag = Buffer.from(encryptedData.authTag, 'hex');
      const encrypted = Buffer.from(encryptedData.encrypted, 'hex');

      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted);
      decipher.final();

      const jsonData = JSON.parse(decrypted.toString('utf8'));
      
      return {
        success: true,
        data: jsonData
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'GCM decryption failed'
      };
    }
  }

  /**
   * AES-256-CBC加密
   */
  private encryptCBC(data: Buffer, key: Buffer, salt: Buffer): CryptoResult {
    try {
      const iv = crypto.randomBytes(16); // CBC标准IV长度
      const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
      
      let encrypted = cipher.update(data);
      cipher.final();

      return {
        success: true,
        data: {
          encrypted: encrypted.toString('hex'),
          iv: iv.toString('hex'),
          salt: salt.toString('hex'),
          algorithm: 'aes-256-cbc'
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'CBC encryption failed'
      };
    }
  }

  /**
   * AES-256-CBC解密
   */
  private decryptCBC(encryptedData: any, key: Buffer): CryptoResult {
    try {
      const iv = Buffer.from(encryptedData.iv, 'hex');
      const encrypted = Buffer.from(encryptedData.encrypted, 'hex');

      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
      
      let decrypted = decipher.update(encrypted);
      decipher.final();

      const jsonData = JSON.parse(decrypted.toString('utf8'));
      
      return {
        success: true,
        data: jsonData
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'CBC decryption failed'
      };
    }
  }

  /**
   * 加密支付请求的敏感字段
   */
  encryptPaymentRequest(request: PaymentRequest, password: string): CryptoResult {
    const sensitiveFields = [
      'payer.walletAddress',
      'payer.publicKey',
      'payee.walletAddress',
      'transaction.metadata'
    ];

    const encryptedData = { ...request };
    const encryptedFields: string[] = [];

    // 加密各个敏感字段
    for (const field of sensitiveFields) {
      const value = this.getNestedValue(encryptedData, field);
      if (value) {
        const encryptResult = this.encrypt(value, password);
        if (encryptResult.success) {
          this.setNestedValue(encryptedData, field, encryptResult.data);
          encryptedFields.push(field);
        }
      }
    }

    // 添加加密元数据
    encryptedData.encryption = {
      encryptedFields,
      iv: this.generateRandomHex(16),
      algorithm: this.defaultOptions.algorithm
    };

    return {
      success: true,
      data: encryptedData
    };
  }

  /**
   * 解密支付请求的敏感字段
   */
  decryptPaymentRequest(encryptedRequest: any, password: string): CryptoResult {
    if (!encryptedRequest.encryption) {
      return {
        success: true,
        data: encryptedRequest
      };
    }

    const decryptedData = { ...encryptedRequest };
    const { encryptedFields, iv } = encryptedRequest.encryption;

    // 解密各个字段
    for (const field of encryptedFields) {
      const encryptedValue = this.getNestedValue(decryptedData, field);
      if (encryptedValue) {
        const decryptResult = this.decrypt({ ...encryptedValue, iv }, password);
        if (decryptResult.success) {
          this.setNestedValue(decryptedData, field, decryptResult.data);
        } else {
          return decryptResult;
        }
      }
    }

    // 移除加密元数据
    delete decryptedData.encryption;

    return {
      success: true,
      data: decryptedData
    };
  }

  /**
   * 生成随机十六进制字符串
   */
  private generateRandomHex(length: number): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * 获取嵌套对象值
   */
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  /**
   * 设置嵌套对象值
   */
  private setNestedValue(obj: any, path: string, value: any): void {
    const keys = path.split('.');
    const lastKey = keys.pop()!;
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    target[lastKey] = value;
  }
}

/**
 * X402签名工具类
 */
export class X402Signature {
  private defaultOptions: SignatureOptions;

  constructor(options: SignatureOptions) {
    this.defaultOptions = options;
  }

  /**
   * 生成签名
   */
  sign(data: any): CryptoResult {
    try {
      // 序列化数据（排除签名字段）
      const dataToSign = this.prepareDataForSigning(data);
      const serialized = JSON.stringify(dataToSign);

      // 计算哈希
      const hash = this.computeHash(serialized);

      // 生成签名
      let signature: string;
      
      switch (this.defaultOptions.algorithm) {
        case 'ecdsa':
          signature = this.signECDSA(hash);
          break;
        case 'rsa':
          signature = this.signRSA(hash);
          break;
        case 'ed25519':
          signature = this.signEd25519(hash);
          break;
        default:
          throw new Error(`Unsupported signature algorithm: ${this.defaultOptions.algorithm}`);
      }

      return {
        success: true,
        data: signature,
        metadata: {
          algorithm: this.defaultOptions.algorithm,
          hashAlgorithm: this.defaultOptions.hashAlgorithm,
          signatureLength: signature.length
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Signing failed'
      };
    }
  }

  /**
   * 验证签名
   */
  verify(data: any, signature: string): CryptoResult {
    try {
      // 重新计算签名
      const dataToSign = this.prepareDataForSigning(data);
      const serialized = JSON.stringify(dataToSign);
      const hash = this.computeHash(serialized);

      let isValid: boolean;
      
      switch (this.defaultOptions.algorithm) {
        case 'ecdsa':
          isValid = this.verifyECDSA(hash, signature);
          break;
        case 'rsa':
          isValid = this.verifyRSA(hash, signature);
          break;
        case 'ed25519':
          isValid = this.verifyEd25519(hash, signature);
          break;
        default:
          throw new Error(`Unsupported signature algorithm: ${this.defaultOptions.algorithm}`);
      }

      return {
        success: true,
        data: isValid,
        metadata: {
          algorithm: this.defaultOptions.algorithm,
          hashAlgorithm: this.defaultOptions.hashAlgorithm
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Verification failed'
      };
    }
  }

  /**
   * 准备签名数据
   */
  private prepareDataForSigning(data: any): any {
    const { security, ...dataWithoutSecurity } = data;
    return dataWithoutSecurity;
  }

  /**
   * 计算哈希
   */
  private computeHash(data: string): Buffer {
    switch (this.defaultOptions.hashAlgorithm) {
      case 'sha256':
        return crypto.createHash('sha256').update(data).digest();
      case 'sha3':
        return crypto.createHash('sha3-256').update(data).digest();
      case 'blake2b':
        return crypto.createHash('blake2b256').update(data).digest();
      default:
        throw new Error(`Unsupported hash algorithm: ${this.defaultOptions.hashAlgorithm}`);
    }
  }

  /**
   * ECDSA签名
   */
  private signECDSA(hash: Buffer): string {
    const sign = crypto.createSign('SHA256');
    sign.update(hash);
    sign.end();
    return sign.sign(this.defaultOptions.privateKey, 'hex');
  }

  /**
   * ECDSA验证
   */
  private verifyECDSA(hash: Buffer, signature: string): boolean {
    const verify = crypto.createVerify('SHA256');
    verify.update(hash);
    verify.end();
    return verify.verify(this.defaultOptions.publicKey!, signature, 'hex');
  }

  /**
   * RSA签名
   */
  private signRSA(hash: Buffer): string {
    const sign = crypto.createSign('RSA-SHA256');
    sign.update(hash);
    sign.end();
    return sign.sign(this.defaultOptions.privateKey, 'hex');
  }

  /**
   * RSA验证
   */
  private verifyRSA(hash: Buffer, signature: string): boolean {
    const verify = crypto.createVerify('RSA-SHA256');
    verify.update(hash);
    verify.end();
    return verify.verify(this.defaultOptions.publicKey!, signature, 'hex');
  }

  /**
   * Ed25519签名
   */
  private signEd25519(hash: Buffer): string {
    const sign = crypto.createSign('ed25519');
    sign.update(hash);
    sign.end();
    return sign.sign(this.defaultOptions.privateKey, 'hex');
  }

  /**
   * Ed25519验证
   */
  private verifyEd25519(hash: Buffer, signature: string): boolean {
    const verify = crypto.createVerify('ed25519');
    verify.update(hash);
    verify.end();
    return verify.verify(this.defaultOptions.publicKey!, signature, 'hex');
  }

  /**
   * 生成密钥对
   */
  static generateKeyPair(algorithm: 'ecdsa' | 'rsa' | 'ed25519'): CryptoResult {
    try {
      let keyPair: { publicKey: string; privateKey: string };

      switch (algorithm) {
        case 'ecdsa':
          const ecKeyPair = crypto.generateKeyPairSync('ec', {
            namedCurve: 'secp256k1',
            publicKeyEncoding: {
              type: 'spki',
              format: 'pem'
            },
            privateKeyEncoding: {
              type: 'pkcs8',
              format: 'pem'
            }
          });
          keyPair = {
            publicKey: ecKeyPair.publicKey,
            privateKey: ecKeyPair.privateKey
          };
          break;

        case 'rsa':
          const rsaKeyPair = crypto.generateKeyPairSync('rsa', {
            modulusLength: 2048,
            publicKeyEncoding: {
              type: 'spki',
              format: 'pem'
            },
            privateKeyEncoding: {
              type: 'pkcs8',
              format: 'pem'
            }
          });
          keyPair = {
            publicKey: rsaKeyPair.publicKey,
            privateKey: rsaKeyPair.privateKey
          };
          break;

        case 'ed25519':
          const ed25519KeyPair = crypto.generateKeyPairSync('ed25519');
          keyPair = {
            publicKey: ed25519KeyPair.publicKey.export({
              type: 'spki',
              format: 'pem'
            }) as string,
            privateKey: ed25519KeyPair.privateKey.export({
              type: 'pkcs8',
              format: 'pem'
            }) as string
          };
          break;

        default:
          throw new Error(`Unsupported algorithm: ${algorithm}`);
      }

      return {
        success: true,
        data: keyPair,
        metadata: { algorithm }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Key pair generation failed'
      };
    }
  }
}

/**
 * 支付请求签名和加密工具
 */
export class X402PaymentSecurity {
  private encryption: X402Encryption;
  private signature: X402Signature;

  constructor(encryptionOptions?: EncryptionOptions, signatureOptions?: SignatureOptions) {
    this.encryption = new X402Encryption(encryptionOptions);
    this.signature = new X402Signature(signatureOptions!);
  }

  /**
   * 签名支付请求
   */
  signPaymentRequest(request: PaymentRequest): CryptoResult {
    // 生成随机数和时间戳
    const nonce = crypto.randomBytes(16).toString('hex');
    const timestamp = Date.now();

    // 创建安全信息
    const security = {
      signature: '',
      signatureType: this.signature.defaultOptions.algorithm,
      hashAlgorithm: this.signature.defaultOptions.hashAlgorithm,
      nonce,
      timestamp
    };

    // 添加安全信息到请求
    const requestToSign = {
      ...request,
      security
    };

    // 生成签名
    const signResult = this.signature.sign(requestToSign);
    if (!signResult.success) {
      return signResult;
    }

    // 更新签名
    requestToSign.security.signature = signResult.data;

    return {
      success: true,
      data: requestToSign
    };
  }

  /**
   * 验证支付请求签名
   */
  verifyPaymentRequestSignature(request: PaymentRequest): CryptoResult {
    if (!request.security) {
      return {
        success: false,
        error: 'Missing security information'
      };
    }

    // 临时移除签名进行验证
    const { signature, ...securityWithoutSignature } = request.security;
    const requestToVerify = {
      ...request,
      security: securityWithoutSignature
    };

    return this.signature.verify(requestToVerify, signature);
  }

  /**
   * 加密支付请求
   */
  encryptPaymentRequest(request: PaymentRequest, password: string): CryptoResult {
    return this.encryption.encryptPaymentRequest(request, password);
  }

  /**
   * 解密支付请求
   */
  decryptPaymentRequest(encryptedRequest: any, password: string): CryptoResult {
    return this.encryption.decryptPaymentRequest(encryptedRequest, password);
  }

  /**
   * 完整的安全处理流程
   */
  securePaymentRequest(request: PaymentRequest, encryptionPassword?: string): CryptoResult {
    try {
      let processedRequest = { ...request };

      // 1. 加密敏感字段（如果提供了密码）
      if (encryptionPassword) {
        const encryptResult = this.encryptPaymentRequest(processedRequest, encryptionPassword);
        if (!encryptResult.success) {
          return encryptResult;
        }
        processedRequest = encryptResult.data;
      }

      // 2. 签名请求
      const signResult = this.signPaymentRequest(processedRequest);
      if (!signResult.success) {
        return signResult;
      }

      return {
        success: true,
        data: signResult.data
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Security processing failed'
      };
    }
  }
}

// 导出便捷函数
export const generateKeyPair = X402Signature.generateKeyPair;
export const createEncryption = (options?: EncryptionOptions) => new X402Encryption(options);
export const createSignature = (options: SignatureOptions) => new X402Signature(options);
export const createPaymentSecurity = (
  encryptionOptions?: EncryptionOptions, 
  signatureOptions?: SignatureOptions
) => new X402PaymentSecurity(encryptionOptions, signatureOptions);
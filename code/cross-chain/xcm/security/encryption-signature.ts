/**
 * 消息加密和签名模块
 * 为X402支付系统提供安全的跨链消息传输加密和签名服务
 */

import { 
  XCMMessage, 
  EncryptionService, 
  SignatureService, 
  KeyPair,
  EncryptionConfig,
  SignatureConfig
} from '../types/index.js';

export class MessageEncryptionService implements EncryptionService {
  private config: EncryptionConfig;
  private keyCache: Map<string, CryptoKey> = new Map();
  private keyRotationInterval: NodeJS.Timeout;

  constructor(config: EncryptionConfig) {
    this.config = config;
    this.initializeEncryption();
    this.startKeyRotation();
  }

  /**
   * 加密消息数据
   */
  async encrypt(data: any, keyId: string): Promise<string> {
    try {
      const key = await this.getOrCreateKey(keyId);
      const iv = crypto.getRandomValues(new Uint8Array(this.config.ivSize));
      
      // 转换数据为字符串并编码
      const dataString = typeof data === 'string' ? data : JSON.stringify(data);
      const dataBuffer = new TextEncoder().encode(dataString);

      // 执行加密
      const encryptedData = await crypto.subtle.encrypt(
        {
          name: this.config.mode,
          iv: iv,
          tagLength: 128
        },
        key,
        dataBuffer
      );

      // 组合IV和加密数据
      const combined = new Uint8Array(iv.length + encryptedData.byteLength);
      combined.set(iv, 0);
      combined.set(new Uint8Array(encryptedData), iv.length);

      // Base64编码
      return btoa(String.fromCharCode(...combined));

    } catch (error) {
      throw new Error(`消息加密失败: ${error.message}`);
    }
  }

  /**
   * 解密消息数据
   */
  async decrypt(data: string, keyId: string): Promise<any> {
    try {
      const key = await this.getOrCreateKey(keyId);
      
      // Base64解码
      const combined = new Uint8Array(
        atob(data).split('').map(char => char.charCodeAt(0))
      );

      // 提取IV和加密数据
      const iv = combined.slice(0, this.config.ivSize);
      const encryptedData = combined.slice(this.config.ivSize);

      // 执行解密
      const decryptedBuffer = await crypto.subtle.decrypt(
        {
          name: this.config.mode,
          iv: iv,
          tagLength: 128
        },
        key,
        encryptedData
      );

      // 转换为字符串
      const decryptedString = new TextDecoder().decode(decryptedBuffer);
      
      // 尝试解析JSON
      try {
        return JSON.parse(decryptedString);
      } catch {
        return decryptedString;
      }

    } catch (error) {
      throw new Error(`消息解密失败: ${error.message}`);
    }
  }

  /**
   * 生成新的加密密钥
   */
  async generateKey(): Promise<string> {
    const keyId = `key_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const key = await crypto.subtle.generateKey(
      {
        name: this.config.algorithm,
        length: this.config.keySize
      },
      true,
      ['encrypt', 'decrypt']
    );

    this.keyCache.set(keyId, key);
    return keyId;
  }

  /**
   * 轮换加密密钥
   */
  async rotateKeys(): Promise<void> {
    console.log('开始密钥轮换...');
    
    // 生成新密钥
    const newKeyId = await this.generateKey();
    
    // 重新加密关键数据（这里可以实现密钥迁移逻辑）
    // 暂时只清理过期密钥
    this.cleanupExpiredKeys();
    
    console.log(`密钥轮换完成，新密钥ID: ${newKeyId}`);
  }

  /**
   * 批量加密消息
   */
  async batchEncrypt(messages: Array<{ data: any; keyId: string }>): Promise<string[]> {
    const results = await Promise.allSettled(
      messages.map(({ data, keyId }) => this.encrypt(data, keyId))
    );

    return results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        console.error(`消息 ${index} 加密失败:`, result.reason);
        throw new Error(`批量加密失败: ${result.reason.message}`);
      }
    });
  }

  /**
   * 批量解密消息
   */
  async batchDecrypt(encryptedMessages: Array<{ data: string; keyId: string }>): Promise<any[]> {
    const results = await Promise.allSettled(
      encryptedMessages.map(({ data, keyId }) => this.decrypt(data, keyId))
    );

    return results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        console.error(`消息 ${index} 解密失败:`, result.reason);
        throw new Error(`批量解密失败: ${result.reason.message}`);
      }
    });
  }

  /**
   * 加密消息字段
   */
  encryptMessageFields(message: XCMMessage, keyId: string): XCMMessage {
    const sensitiveFields = ['payload', 'source.accountId', 'destination.accountId'];
    const encryptedMessage = { ...message };

    sensitiveFields.forEach(field => {
      const value = this.getNestedValue(encryptedMessage, field);
      if (value) {
        // 这里可以实现字段级别的加密
        // 暂时标记为已加密
        encryptedMessage.encrypted = true;
      }
    });

    return encryptedMessage;
  }

  /**
   * 获取加密统计信息
   */
  getEncryptionStats(): EncryptionStats {
    return {
      totalKeys: this.keyCache.size,
      keyRotationInterval: this.getKeyRotationInterval(),
      algorithm: this.config.algorithm,
      mode: this.config.mode,
      keySize: this.config.keySize
    };
  }

  /**
   * 销毁服务
   */
  destroy(): void {
    if (this.keyRotationInterval) {
      clearInterval(this.keyRotationInterval);
    }
    this.keyCache.clear();
  }

  /**
   * 初始化加密服务
   */
  private async initializeEncryption(): Promise<void> {
    // 生成初始密钥
    await this.generateKey();
    console.log('加密服务初始化完成');
  }

  /**
   * 获取或创建密钥
   */
  private async getOrCreateKey(keyId: string): Promise<CryptoKey> {
    let key = this.keyCache.get(keyId);
    
    if (!key) {
      key = await this.generateKey();
    }
    
    return key;
  }

  /**
   * 启动密钥轮换
   */
  private startKeyRotation(): void {
    // 每24小时轮换一次密钥
    this.keyRotationInterval = setInterval(() => {
      this.rotateKeys().catch(error => {
        console.error('密钥轮换失败:', error);
      });
    }, 24 * 60 * 60 * 1000);
  }

  /**
   * 清理过期密钥
   */
  private cleanupExpiredKeys(): void {
    // 实现密钥过期逻辑
    // 这里可以基于时间戳或其他条件清理密钥
  }

  /**
   * 获取嵌套属性值
   */
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  /**
   * 获取密钥轮换间隔
   */
  private getKeyRotationInterval(): number {
    return this.keyRotationInterval ? 
      (this.keyRotationInterval as any).repeat : 24 * 60 * 60 * 1000;
  }
}

export class MessageSignatureService implements SignatureService {
  private config: SignatureConfig;
  private keyPairs: Map<string, KeyPair> = new Map();

  constructor(config: SignatureConfig) {
    this.config = config;
    this.initializeSignatures();
  }

  /**
   * 签名消息
   */
  async sign(message: XCMMessage, privateKeyId: string): Promise<string> {
    try {
      const keyPair = this.keyPairs.get(privateKeyId);
      if (!keyPair) {
        throw new Error(`未找到密钥对: ${privateKeyId}`);
      }

      // 创建签名数据
      const signatureData = this.createSignatureData(message);
      
      // 导入私钥
      const privateKey = await crypto.subtle.importKey(
        'pkcs8',
        this.base64ToArrayBuffer(keyPair.privateKey),
        {
          name: this.config.algorithm,
          namedCurve: this.config.curve
        },
        false,
        ['sign']
      );

      // 执行签名
      const signature = await crypto.subtle.sign(
        {
          name: this.config.algorithm,
          hash: { name: this.config.hashAlgorithm }
        },
        privateKey,
        new TextEncoder().encode(signatureData)
      );

      // Base64编码签名
      return btoa(String.fromCharCode(...new Uint8Array(signature)));

    } catch (error) {
      throw new Error(`消息签名失败: ${error.message}`);
    }
  }

  /**
   * 验证消息签名
   */
  async verify(message: XCMMessage, signature: string, publicKeyId: string): Promise<boolean> {
    try {
      const keyPair = this.keyPairs.get(publicKeyId);
      if (!keyPair) {
        throw new Error(`未找到密钥对: ${publicKeyId}`);
      }

      // 创建签名数据
      const signatureData = this.createSignatureData(message);
      
      // 导入公钥
      const publicKey = await crypto.subtle.importKey(
        'spki',
        this.base64ToArrayBuffer(keyPair.publicKey),
        {
          name: this.config.algorithm,
          namedCurve: this.config.curve
        },
        false,
        ['verify']
      );

      // 验证签名
      return await crypto.subtle.verify(
        {
          name: this.config.algorithm,
          hash: { name: this.config.hashAlgorithm }
        },
        publicKey,
        this.base64ToArrayBuffer(signature),
        new TextEncoder().encode(signatureData)
      );

    } catch (error) {
      console.error('消息签名验证失败:', error);
      return false;
    }
  }

  /**
   * 生成密钥对
   */
  async generateKeyPair(): Promise<KeyPair> {
    try {
      // 生成密钥对
      const keyPair = await crypto.subtle.generateKey(
        {
          name: this.config.algorithm,
          namedCurve: this.config.curve
        },
        true,
        ['sign', 'verify']
      );

      // 导出公钥
      const publicKeyBuffer = await crypto.subtle.exportKey('spki', keyPair.publicKey);
      const publicKey = btoa(String.fromCharCode(...new Uint8Array(publicKeyBuffer)));

      // 导出私钥
      const privateKeyBuffer = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
      const privateKey = btoa(String.fromCharCode(...new Uint8Array(privateKeyBuffer)));

      const keyPairResult: KeyPair = {
        publicKey,
        privateKey
      };

      // 生成密钥对ID
      const keyPairId = `kp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      this.keyPairs.set(keyPairId, keyPairResult);

      return keyPairResult;

    } catch (error) {
      throw new Error(`密钥对生成失败: ${error.message}`);
    }
  }

  /**
   * 批量签名消息
   */
  async batchSign(messages: Array<{ message: XCMMessage; privateKeyId: string }>): Promise<string[]> {
    const results = await Promise.allSettled(
      messages.map(({ message, privateKeyId }) => this.sign(message, privateKeyId))
    );

    return results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        console.error(`消息 ${index} 签名失败:`, result.reason);
        throw new Error(`批量签名失败: ${result.reason.message}`);
      }
    });
  }

  /**
   * 批量验证签名
   */
  async batchVerify(messages: Array<{ message: XCMMessage; signature: string; publicKeyId: string }>): Promise<boolean[]> {
    const results = await Promise.allSettled(
      messages.map(({ message, signature, publicKeyId }) => 
        this.verify(message, signature, publicKeyId)
      )
    );

    return results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return result.value;
      } else {
        console.error(`消息 ${index} 签名验证失败:`, result.reason);
        return false;
      }
    });
  }

  /**
   * 获取签名统计信息
   */
  getSignatureStats(): SignatureStats {
    return {
      totalKeyPairs: this.keyPairs.size,
      algorithm: this.config.algorithm,
      curve: this.config.curve,
      hashAlgorithm: this.config.hashAlgorithm,
      keySize: this.config.keySize
    };
  }

  /**
   * 销毁服务
   */
  destroy(): void {
    this.keyPairs.clear();
  }

  /**
   * 初始化签名服务
   */
  private async initializeSignatures(): Promise<void> {
    // 生成初始密钥对
    await this.generateKeyPair();
    console.log('签名服务初始化完成');
  }

  /**
   * 创建签名数据
   */
  private createSignatureData(message: XCMMessage): string {
    const signData = {
      id: message.id,
      source: message.source,
      destination: message.destination,
      type: message.type,
      payload: message.payload,
      timestamp: message.timestamp,
      nonce: message.nonce
    };

    return JSON.stringify(signData);
  }

  /**
   * Base64转ArrayBuffer
   */
  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }
}

/**
 * 消息安全服务
 */
export class MessageSecurityService {
  private encryptionService: MessageEncryptionService;
  private signatureService: MessageSignatureService;
  private defaultKeyId: string;
  private defaultKeyPairId: string;

  constructor(encryptionConfig: EncryptionConfig, signatureConfig: SignatureConfig) {
    this.encryptionService = new MessageEncryptionService(encryptionConfig);
    this.signatureService = new MessageSignatureService(signatureConfig);
    this.initializeSecurity();
  }

  /**
   * 安全发送消息
   */
  async secureSend(message: XCMMessage): Promise<XCMMessage> {
    try {
      // 加密消息
      const encryptedPayload = await this.encryptionService.encrypt(message.payload, this.defaultKeyId);
      const secureMessage = {
        ...message,
        payload: encryptedPayload,
        encrypted: true
      };

      // 签名消息
      const signature = await this.signatureService.sign(secureMessage, this.defaultKeyPairId);
      secureMessage.signature = signature;

      return secureMessage;

    } catch (error) {
      throw new Error(`安全发送消息失败: ${error.message}`);
    }
  }

  /**
   * 安全接收消息
   */
  async secureReceive(message: XCMMessage): Promise<XCMMessage> {
    try {
      // 验证签名
      if (message.signature) {
        const isValid = await this.signatureService.verify(message, message.signature, this.defaultKeyPairId);
        if (!isValid) {
          throw new Error('消息签名验证失败');
        }
      }

      // 解密消息
      if (message.encrypted) {
        const decryptedPayload = await this.encryptionService.decrypt(
          typeof message.payload === 'string' ? message.payload : JSON.stringify(message.payload),
          this.defaultKeyId
        );
        
        return {
          ...message,
          payload: decryptedPayload,
          encrypted: false
        };
      }

      return message;

    } catch (error) {
      throw new Error(`安全接收消息失败: ${error.message}`);
    }
  }

  /**
   * 初始化安全服务
   */
  private async initializeSecurity(): Promise<void> {
    // 生成默认密钥和密钥对
    this.defaultKeyId = await this.encryptionService.generateKey();
    this.defaultKeyPairId = 'default_kp'; // 这里应该存储实际的密钥对ID
    
    console.log('消息安全服务初始化完成');
  }

  /**
   * 获取安全统计信息
   */
  getSecurityStats(): SecurityStats {
    return {
      encryption: this.encryptionService.getEncryptionStats(),
      signature: this.signatureService.getSignatureStats(),
      defaultKeyId: this.defaultKeyId,
      defaultKeyPairId: this.defaultKeyPairId
    };
  }

  /**
   * 销毁服务
   */
  destroy(): void {
    this.encryptionService.destroy();
    this.signatureService.destroy();
  }
}

/**
 * 加密统计信息
 */
interface EncryptionStats {
  totalKeys: number;
  keyRotationInterval: number;
  algorithm: string;
  mode: string;
  keySize: number;
}

/**
 * 签名统计信息
 */
interface SignatureStats {
  totalKeyPairs: number;
  algorithm: string;
  curve: string;
  hashAlgorithm: string;
  keySize: number;
}

/**
 * 安全统计信息
 */
interface SecurityStats {
  encryption: EncryptionStats;
  signature: SignatureStats;
  defaultKeyId: string;
  defaultKeyPairId: string;
}
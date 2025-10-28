/**
 * XCM消息处理器
 * 处理跨链消息的创建、解析和验证
 */

import {
  XCMMessage,
  XCMMessageType,
  XCMVersion,
  ChainType,
  XCMValidationResult,
  XCMError
} from '../types';
import { Logger } from '../../utils/logger';

export class XCMMessageHandler {
  private logger: Logger;
  private messageCache: Map<string, XCMMessage>;
  private nonceCache: Set<string>;

  constructor() {
    this.logger = new Logger('XCMMessageHandler');
    this.messageCache = new Map();
    this.nonceCache = new Set();
  }

  /**
   * 创建XCM消息
   */
  async createMessage(
    type: XCMMessageType,
    source: XCMMessage['source'],
    destination: XCMMessage['destination'],
    payload: any,
    options?: XCMMessage['options']
  ): Promise<XCMMessage> {
    const message: XCMMessage = {
      version: XCMVersion.V3,
      id: this.generateMessageId(),
      source,
      destination,
      type,
      payload,
      timestamp: Date.now(),
      priority: this.calculatePriority(type),
      ...(options && { options })
    };

    // 添加过期时间
    if (!message.expiresAt) {
      message.expiresAt = message.timestamp + this.getDefaultTimeout(type);
    }

    this.logger.info('XCM消息已创建', {
      messageId: message.id,
      type: message.type,
      source: message.source.chainId,
      destination: message.destination.chainId
    });

    return message;
  }

  /**
   * 解析XCM消息
   */
  async parseMessage(messageData: string | Buffer): Promise<XCMMessage> {
    try {
      let parsed: any;

      if (typeof messageData === 'string') {
        parsed = JSON.parse(messageData);
      } else {
        parsed = JSON.parse(messageData.toString());
      }

      // 验证消息格式
      const validation = await this.validateMessageStructure(parsed);
      if (!validation.valid) {
        throw new Error(`消息格式验证失败: ${validation.errors.join(', ')}`);
      }

      // 重建XCM消息对象
      const message: XCMMessage = {
        version: parsed.version,
        id: parsed.id,
        source: parsed.source,
        destination: parsed.destination,
        type: parsed.type,
        payload: parsed.payload,
        timestamp: parsed.timestamp,
        expiresAt: parsed.expiresAt,
        priority: parsed.priority,
        options: parsed.options
      };

      // 缓存消息
      this.messageCache.set(message.id, message);

      this.logger.info('XCM消息解析成功', {
        messageId: message.id,
        type: message.type
      });

      return message;
    } catch (error) {
      this.logger.error('XCM消息解析失败', { error: error.message });
      throw new Error(`消息解析失败: ${error.message}`);
    }
  }

  /**
   * 验证消息结构
   */
  async validateMessageStructure(message: any): Promise<XCMValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 检查必需字段
    const requiredFields = [
      'version', 'id', 'source', 'destination', 'type', 'payload', 'timestamp', 'priority'
    ];

    for (const field of requiredFields) {
      if (!(field in message)) {
        errors.push(`缺少必需字段: ${field}`);
      }
    }

    // 验证版本
    if (message.version && !Object.values(XCMVersion).includes(message.version)) {
      errors.push(`不支持的XCM版本: ${message.version}`);
    }

    // 验证消息类型
    if (message.type && !Object.values(XCMMessageType).includes(message.type)) {
      errors.push(`不支持的消息类型: ${message.type}`);
    }

    // 验证源和目标链信息
    if (message.source) {
      const sourceValidation = this.validateChainInfo(message.source);
      if (!sourceValidation.valid) {
        errors.push(...sourceValidation.errors);
      }
    }

    if (message.destination) {
      const destValidation = this.validateChainInfo(message.destination);
      if (!destValidation.valid) {
        errors.push(...destValidation.errors);
      }
    }

    // 验证时间戳
    if (message.timestamp && typeof message.timestamp !== 'number') {
      errors.push('时间戳必须是数字');
    }

    // 检查消息是否过期
    if (message.expiresAt && Date.now() > message.expiresAt) {
      warnings.push('消息已过期');
    }

    // 检查nonce重复
    if (message.payload?.nonce && this.nonceCache.has(message.payload.nonce)) {
      errors.push('检测到重复的nonce');
    } else if (message.payload?.nonce) {
      this.nonceCache.add(message.payload.nonce);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      details: {
        version: message.version,
        type: message.type,
        timestamp: message.timestamp,
        expiresAt: message.expiresAt
      }
    };
  }

  /**
   * 验证链信息
   */
  private validateChainInfo(chainInfo: any): XCMValidationResult {
    const errors: string[] = [];
    const requiredFields = ['chainId', 'chainType', 'endpoint', 'accountId'];

    for (const field of requiredFields) {
      if (!(field in chainInfo)) {
        errors.push(`链信息缺少字段: ${field}`);
      }
    }

    // 验证链类型
    if (chainInfo.chainType && !Object.values(ChainType).includes(chainInfo.chainType)) {
      errors.push(`不支持的链类型: ${chainInfo.chainType}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: []
    };
  }

  /**
   * 序列化消息
   */
  async serializeMessage(message: XCMMessage): Promise<string> {
    try {
      const serialized = JSON.stringify(message, null, 2);
      this.logger.debug('XCM消息序列化成功', {
        messageId: message.id,
        size: serialized.length
      });
      return serialized;
    } catch (error) {
      this.logger.error('XCM消息序列化失败', { error: error.message });
      throw new Error(`消息序列化失败: ${error.message}`);
    }
  }

  /**
   * 反序列化消息
   */
  async deserializeMessage(data: string): Promise<XCMMessage> {
    return this.parseMessage(data);
  }

  /**
   * 压缩消息
   */
  async compressMessage(message: XCMMessage): Promise<Buffer> {
    try {
      const serialized = await this.serializeMessage(message);
      const { gzip } = await import('zlib');
      
      return new Promise((resolve, reject) => {
        gzip(serialized, (err, compressed) => {
          if (err) {
            reject(err);
          } else {
            resolve(compressed);
          }
        });
      });
    } catch (error) {
      this.logger.error('消息压缩失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 解压缩消息
   */
  async decompressMessage(compressedData: Buffer): Promise<XCMMessage> {
    try {
      const { gunzip } = await import('zlib');
      
      return new Promise((resolve, reject) => {
        gunzip(compressedData, (err, decompressed) => {
          if (err) {
            reject(err);
          } else {
            resolve(this.parseMessage(decompressed.toString()));
          }
        });
      });
    } catch (error) {
      this.logger.error('消息解压缩失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 获取消息缓存
   */
  getMessageCache(): Map<string, XCMMessage> {
    return this.messageCache;
  }

  /**
   * 清理过期缓存
   */
  cleanupCache(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24小时

    for (const [id, message] of this.messageCache.entries()) {
      if (now - message.timestamp > maxAge) {
        this.messageCache.delete(id);
      }
    }

    // 清理nonce缓存
    if (this.nonceCache.size > 10000) {
      this.nonceCache.clear();
    }

    this.logger.debug('缓存清理完成', {
      remainingMessages: this.messageCache.size,
      remainingNonces: this.nonceCache.size
    });
  }

  /**
   * 生成消息ID
   */
  private generateMessageId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 15);
    return `xcm_${timestamp}_${random}`;
  }

  /**
   * 计算消息优先级
   */
  private calculatePriority(type: XCMMessageType): number {
    const priorityMap: Record<XCMMessageType, number> = {
      [XCMMessageType.PAYMENT_REQUEST]: 200,
      [XCMMessageType.PAYMENT_RESPONSE]: 200,
      [XCMMessageType.PAYMENT_SETTLEMENT]: 180,
      [XCMMessageType.PAYMENT_CONFIRMATION]: 180,
      [XCMMessageType.ERROR_NOTIFICATION]: 150,
      [XCMMessageType.HEARTBEAT]: 100
    };

    return priorityMap[type] || 100;
  }

  /**
   * 获取默认超时时间
   */
  private getDefaultTimeout(type: XCMMessageType): number {
    const timeoutMap: Record<XCMMessageType, number> = {
      [XCMMessageType.PAYMENT_REQUEST]: 5 * 60 * 1000, // 5分钟
      [XCMMessageType.PAYMENT_RESPONSE]: 5 * 60 * 1000,
      [XCMMessageType.PAYMENT_SETTLEMENT]: 10 * 60 * 1000, // 10分钟
      [XCMMessageType.PAYMENT_CONFIRMATION]: 10 * 60 * 1000,
      [XCMMessageType.ERROR_NOTIFICATION]: 2 * 60 * 1000, // 2分钟
      [XCMMessageType.HEARTBEAT]: 60 * 1000 // 1分钟
    };

    return timeoutMap[type] || 5 * 60 * 1000;
  }
}
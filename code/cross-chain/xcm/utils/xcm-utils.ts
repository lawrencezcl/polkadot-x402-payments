/**
 * XCM跨链消息传输工具函数
 * 为X402支付系统提供常用的工具函数和辅助方法
 */

import { 
  XCMMessage, 
  ChainLocation, 
  MessageType, 
  MessagePriority,
  MultiLocation,
  Interior,
  X1,
  X2,
  X3
} from '../types/index.js';

export class XCMUtils {
  /**
   * 创建标准链位置
   */
  static createChainLocation(
    parachainId?: number,
    accountId?: string,
    relayChain?: string
  ): ChainLocation {
    const location: ChainLocation = {
      accountId: accountId || '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
    };

    if (parachainId) {
      location.parachainId = parachainId;
    }

    if (relayChain) {
      location.relayChain = relayChain;
    }

    return location;
  }

  /**
   * 创建多位置
   */
  static createMultiLocation(
    parents: number,
    interior: Interior
  ): MultiLocation {
    return {
      parents,
      interior
    };
  }

  /**
   * 创建X1内部位置
   */
  static createX1Location(options: Partial<X1>): X1 {
    return {
      parachain: options.parachain,
      accountId32: options.accountId32,
      accountIndex64: options.accountIndex64,
      accountKey20: options.accountKey20,
      palletInstance: options.palletInstance,
      generalIndex: options.generalIndex,
      generalKey: options.generalKey
    };
  }

  /**
   * 创建X2内部位置
   */
  static createX2Location(first: X1, second: X1): X2 {
    return { first, second };
  }

  /**
   * 创建X3内部位置
   */
  static createX3Location(first: X1, second: X1, third: X1): X3 {
    return { first, second, third };
  }

  /**
   * 验证链位置格式
   */
  static validateChainLocation(location: ChainLocation): boolean {
    if (!location.accountId || typeof location.accountId !== 'string') {
      return false;
    }

    if (location.parachainId !== undefined && 
        (typeof location.parachainId !== 'number' || location.parachainId < 0)) {
      return false;
    }

    if (location.relayChain !== undefined && 
        typeof location.relayChain !== 'string') {
      return false;
    }

    return true;
  }

  /**
   * 验证消息格式
   */
  static validateMessage(message: XCMMessage): ValidationResult {
    const errors: string[] = [];

    // 验证必需字段
    if (!message.id) errors.push('消息ID不能为空');
    if (!message.source) errors.push('源链位置不能为空');
    if (!message.destination) errors.push('目标链位置不能为空');
    if (!message.type) errors.push('消息类型不能为空');
    if (!message.payload) errors.push('消息负载不能为空');

    // 验证链位置
    if (message.source && !this.validateChainLocation(message.source)) {
      errors.push('源链位置格式无效');
    }

    if (message.destination && !this.validateChainLocation(message.destination)) {
      errors.push('目标链位置格式无效');
    }

    // 验证时间戳
    if (!message.timestamp || typeof message.timestamp !== 'number') {
      errors.push('时间戳格式无效');
    } else {
      const now = Date.now();
      if (Math.abs(now - message.timestamp) > 3600000) { // 1小时容差
        errors.push('时间戳超出允许范围');
      }
    }

    // 验证nonce
    if (typeof message.nonce !== 'number' || message.nonce < 0) {
      errors.push('Nonce格式无效');
    }

    // 验证优先级
    if (message.priority < 1 || message.priority > 4) {
      errors.push('优先级必须在1-4范围内');
    }

    // 验证超时时间
    if (message.timeout < 1000 || message.timeout > 3600000) {
      errors.push('超时时间必须在1秒到1小时之间');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 计算消息哈希
   */
  static async calculateMessageHash(message: XCMMessage): Promise<string> {
    const messageData = {
      id: message.id,
      source: message.source,
      destination: message.destination,
      type: message.type,
      payload: message.payload,
      timestamp: message.timestamp,
      nonce: message.nonce
    };

    const dataString = JSON.stringify(messageData);
    const encoder = new TextEncoder();
    const data = encoder.encode(dataString);

    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 生成唯一的消息ID
   */
  static generateUniqueMessageId(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    const counter = Math.floor(Math.random() * 1000);
    return `xcm_${timestamp}_${random}_${counter}`;
  }

  /**
   * 格式化消息大小
   */
  static formatMessageSize(message: XCMMessage): string {
    const messageString = JSON.stringify(message);
    const sizeInBytes = new Blob([messageString]).size;

    if (sizeInBytes < 1024) {
      return `${sizeInBytes} B`;
    } else if (sizeInBytes < 1024 * 1024) {
      return `${(sizeInBytes / 1024).toFixed(2)} KB`;
    } else {
      return `${(sizeInBytes / (1024 * 1024)).toFixed(2)} MB`;
    }
  }

  /**
   * 估算消息传输时间
   */
  static estimateTransmissionTime(message: XCMMessage, chainDistance: number = 1): number {
    // 基础延迟（毫秒）
    const baseLatency = 1000;
    
    // 基于消息大小的额外延迟
    const messageSize = new Blob([JSON.stringify(message)]).size;
    const sizeLatency = (messageSize / 1024) * 10; // 每KB增加10ms
    
    // 基于优先级的调整
    const priorityMultiplier = {
      [MessagePriority.LOW]: 1.5,
      [MessagePriority.NORMAL]: 1.0,
      [MessagePriority.HIGH]: 0.8,
      [MessagePriority.CRITICAL]: 0.6
    };

    // 基于链距离的调整
    const distanceMultiplier = 1 + (chainDistance - 1) * 0.3;

    const estimatedTime = (baseLatency + sizeLatency) * 
                         priorityMultiplier[message.priority] * 
                         distanceMultiplier;

    return Math.round(estimatedTime);
  }

  /**
   * 检查消息是否过期
   */
  static isMessageExpired(message: XCMMessage): boolean {
    const now = Date.now();
    return now > (message.timestamp + message.timeout);
  }

  /**
   * 计算消息剩余生存时间
   */
  static getMessageTTL(message: XCMMessage): number {
    const now = Date.now();
    const expiryTime = message.timestamp + message.timeout;
    return Math.max(0, expiryTime - now);
  }

  /**
   * 格式化时间间隔
   */
  static formatDuration(milliseconds: number): string {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}天${hours % 24}小时`;
    } else if (hours > 0) {
      return `${hours}小时${minutes % 60}分钟`;
    } else if (minutes > 0) {
      return `${minutes}分钟${seconds % 60}秒`;
    } else {
      return `${seconds}秒`;
    }
  }

  /**
   * 解析链标识符
   */
  static parseChainIdentifier(identifier: string): { type: 'relay' | 'parachain'; id?: number; name: string } {
    if (identifier.startsWith('para_')) {
      const id = parseInt(identifier.substring(5));
      return { type: 'parachain', id, name: `Parachain ${id}` };
    } else if (identifier.startsWith('relay_')) {
      const name = identifier.substring(6);
      return { type: 'relay', name: name.charAt(0).toUpperCase() + name.slice(1) };
    } else {
      // 默认为中继链
      return { type: 'relay', name: identifier };
    }
  }

  /**
   * 创建链标识符
   */
  static createChainIdentifier(type: 'relay' | 'parachain', id?: number, name?: string): string {
    if (type === 'parachain' && id !== undefined) {
      return `para_${id}`;
    } else {
      return `relay_${name || 'unknown'}`;
    }
  }

  /**
   * 计算链间距离
   */
  static calculateChainDistance(source: ChainLocation, destination: ChainLocation): number {
    let distance = 0;

    // 如果都是平行链且在同一个中继链上
    if (source.parachainId && destination.parachainId) {
      if (source.relayChain === destination.relayChain) {
        distance = 1; // 同一条中继链上的平行链间通信
      } else {
        distance = 2; // 跨中继链通信
      }
    } else if (source.parachainId || destination.parachainId) {
      distance = 1; // 平行链与中继链间通信
    } else {
      distance = 0; // 中继链间直接通信
    }

    return distance;
  }

  /**
   * 消息序列化
   */
  static serializeMessage(message: XCMMessage): string {
    return JSON.stringify(message);
  }

  /**
   * 消息反序列化
   */
  static deserializeMessage(data: string): XCMMessage {
    try {
      return JSON.parse(data);
    } catch (error) {
      throw new Error(`消息反序列化失败: ${error.message}`);
    }
  }

  /**
   * 深度克隆消息
   */
  static cloneMessage(message: XCMMessage): XCMMessage {
    return JSON.parse(JSON.stringify(message));
  }

  /**
   * 比较消息
   */
  static compareMessages(msg1: XCMMessage, msg2: XCMMessage): number {
    // 按时间戳排序
    return msg2.timestamp - msg1.timestamp;
  }

  /**
   * 过滤消息
   */
  static filterMessages(
    messages: XCMMessage[], 
    filters: MessageFilters
  ): XCMMessage[] {
    return messages.filter(message => {
      if (filters.types && !filters.types.includes(message.type)) {
        return false;
      }

      if (filters.priorities && !filters.priorities.includes(message.priority)) {
        return false;
      }

      if (filters.sourceAccountId && message.source.accountId !== filters.sourceAccountId) {
        return false;
      }

      if (filters.destinationAccountId && message.destination.accountId !== filters.destinationAccountId) {
        return false;
      }

      if (filters.timeRange) {
        if (message.timestamp < filters.timeRange.start || message.timestamp > filters.timeRange.end) {
          return false;
        }
      }

      if (filters.minSize && this.getMessageSize(message) < filters.minSize) {
        return false;
      }

      if (filters.maxSize && this.getMessageSize(message) > filters.maxSize) {
        return false;
      }

      return true;
    });
  }

  /**
   * 获取消息大小
   */
  static getMessageSize(message: XCMMessage): number {
    const messageString = JSON.stringify(message);
    return new Blob([messageString]).size;
  }

  /**
   * 排序消息
   */
  static sortMessages(
    messages: XCMMessage[], 
    sortBy: 'timestamp' | 'priority' | 'size' = 'timestamp',
    order: 'asc' | 'desc' = 'desc'
  ): XCMMessage[] {
    const sorted = [...messages].sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'timestamp':
          comparison = a.timestamp - b.timestamp;
          break;
        case 'priority':
          comparison = a.priority - b.priority;
          break;
        case 'size':
          comparison = this.getMessageSize(a) - this.getMessageSize(b);
          break;
      }

      return order === 'asc' ? comparison : -comparison;
    });

    return sorted;
  }

  /**
   * 批量处理消息
   */
  static async batchProcess<T>(
    messages: XCMMessage[],
    processor: (message: XCMMessage) => Promise<T>,
    batchSize: number = 10
  ): Promise<T[]> {
    const results: T[] = [];

    for (let i = 0; i < messages.length; i += batchSize) {
      const batch = messages.slice(i, i + batchSize);
      const batchResults = await Promise.allSettled(
        batch.map(processor)
      );

      batchResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          console.error(`批量处理失败 (消息 ${i + index}):`, result.reason);
        }
      });
    }

    return results;
  }
}

/**
 * 验证结果
 */
interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * 消息过滤器
 */
interface MessageFilters {
  types?: MessageType[];
  priorities?: MessagePriority[];
  sourceAccountId?: string;
  destinationAccountId?: string;
  timeRange?: {
    start: number;
    end: number;
  };
  minSize?: number;
  maxSize?: number;
}
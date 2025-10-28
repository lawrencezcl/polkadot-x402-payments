/**
 * XCM工具函数
 * 提供常用的工具方法
 */

import {
  XCMMessage,
  XCMRouteConfig,
  XCMMessageTracking,
  XCMPaymentSession,
  ChainType,
  XCMMessageType
} from '../types';
import { Logger } from '../../utils/logger';

export class XCMUtils {
  private static logger = new Logger('XCMUtils');

  /**
   * 验证XCM消息格式
   */
  static validateXCMMessage(message: any): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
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
    if (message.version && ![2, 3].includes(message.version)) {
      errors.push(`不支持的XCM版本: ${message.version}`);
    }

    // 验证消息类型
    if (message.type && !Object.values(XCMMessageType).includes(message.type)) {
      errors.push(`不支持的消息类型: ${message.type}`);
    }

    // 验证源和目标链信息
    if (message.source) {
      const sourceValidation = this.validateChainInfo(message.source);
      errors.push(...sourceValidation.errors);
      warnings.push(...sourceValidation.warnings);
    }

    if (message.destination) {
      const destValidation = this.validateChainInfo(message.destination);
      errors.push(...destValidation.errors);
      warnings.push(...destValidation.warnings);
    }

    // 验证时间戳
    if (message.timestamp && typeof message.timestamp !== 'number') {
      errors.push('时间戳必须是数字');
    }

    // 检查消息是否过期
    if (message.expiresAt && Date.now() > message.expiresAt) {
      warnings.push('消息已过期');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 验证链信息
   */
  static validateChainInfo(chainInfo: any): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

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

    // 验证端点格式
    if (chainInfo.endpoint && !this.isValidEndpoint(chainInfo.endpoint)) {
      warnings.push('端点格式可能不正确');
    }

    // 验证账户ID格式
    if (chainInfo.accountId && !this.isValidAccountId(chainInfo.accountId)) {
      warnings.push('账户ID格式可能不正确');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 验证端点格式
   */
  static isValidEndpoint(endpoint: string): boolean {
    // 简单的URL格式验证
    try {
      new URL(endpoint);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 验证账户ID格式
   */
  static isValidAccountId(accountId: string): boolean {
    // 验证各种链的账户ID格式
    if (accountId.startsWith('0x')) {
      // EVM格式
      return /^0x[a-fA-F0-9]{40}$/.test(accountId);
    } else if (accountId.startsWith('1') || accountId.startsWith('5')) {
      // Substrate格式
      return /^[1-9A-HJ-NP-Za-km-z]{48}$/.test(accountId);
    } else if (accountId.startsWith('cosmos')) {
      // Cosmos格式
      return /^cosmos[a-z0-9]{39}$/.test(accountId);
    }
    
    return true; // 未知格式，不报错
  }

  /**
   * 计算消息大小
   */
  static calculateMessageSize(message: XCMMessage): number {
    return JSON.stringify(message).length;
  }

  /**
   * 估算消息传输时间
   */
  static estimateTransmissionTime(
    message: XCMMessage,
    route: XCMRouteConfig
  ): number {
    const baseTime = route.latencyThreshold;
    const size = this.calculateMessageSize(message);
    const sizeFactor = Math.ceil(size / 1024); // 每KB增加时间
    
    // 根据消息类型调整时间
    const typeMultiplier = this.getMessageTypeMultiplier(message.type);
    
    return Math.ceil(baseTime * typeMultiplier * (1 + sizeFactor * 0.1));
  }

  /**
   * 获取消息类型时间乘数
   */
  private static getMessageTypeMultiplier(type: XCMMessageType): number {
    const multipliers = {
      [XCMMessageType.PAYMENT_REQUEST]: 1.0,
      [XCMMessageType.PAYMENT_RESPONSE]: 1.0,
      [XCMMessageType.PAYMENT_SETTLEMENT]: 1.2,
      [XCMMessageType.PAYMENT_CONFIRMATION]: 0.8,
      [XCMMessageType.ERROR_NOTIFICATION]: 0.5,
      [XCMMessageType.HEARTBEAT]: 0.3
    };

    return multipliers[type] || 1.0;
  }

  /**
   * 生成消息ID
   */
  static generateMessageId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 15);
    return `xcm_${timestamp}_${random}`;
  }

  /**
   * 生成路由ID
   */
  static generateRouteId(sourceChainId: string, destinationChainId: string): string {
    const timestamp = Date.now().toString(36);
    return `route_${sourceChainId}_${destinationChainId}_${timestamp}`;
  }

  /**
   * 格式化时间戳
   */
  static formatTimestamp(timestamp: number): string {
    return new Date(timestamp).toISOString();
  }

  /**
   * 解析时间戳
   */
  static parseTimestamp(timestamp: string | number): number {
    if (typeof timestamp === 'number') {
      return timestamp;
    }
    return new Date(timestamp).getTime();
  }

  /**
   * 格式化持续时间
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
   * 计算成功率
   */
  static calculateSuccessRate(total: number, successful: number): number {
    if (total === 0) return 0;
    return Math.round((successful / total) * 10000) / 100; // 保留两位小数
  }

  /**
   * 计算平均延迟
   */
  static calculateAverageLatency(latencies: number[]): number {
    if (latencies.length === 0) return 0;
    const sum = latencies.reduce((acc, lat) => acc + lat, 0);
    return Math.round(sum / latencies.length);
  }

  /**
   * 计算吞吐量
   */
  static calculateThroughput(
    count: number,
    startTime: number,
    endTime: number
  ): number {
    const timeRange = endTime - startTime;
    if (timeRange === 0) return 0;
    return Math.round((count / (timeRange / 1000)) * 100) / 100; // 每秒处理数
  }

  /**
   * 压缩消息数据
   */
  static compressMessageData(message: XCMMessage): Buffer {
    const jsonString = JSON.stringify(message);
    return Buffer.from(jsonString, 'utf8');
  }

  /**
   * 解压消息数据
   */
  static decompressMessageData(data: Buffer): XCMMessage {
    const jsonString = data.toString('utf8');
    return JSON.parse(jsonString);
  }

  /**
   * 创建链标识符
   */
  static createChainIdentifier(chainType: ChainType, chainId: string): string {
    return `${chainType}:${chainId}`;
  }

  /**
   * 解析链标识符
   */
  static parseChainIdentifier(identifier: string): {
    chainType: ChainType;
    chainId: string;
  } {
    const [chainType, chainId] = identifier.split(':');
    return {
      chainType: chainType as ChainType,
      chainId
    };
  }

  /**
   * 检查消息是否需要重试
   */
  static shouldRetryMessage(
    message: XCMMessage,
    maxRetries: number = 3
  ): boolean {
    // 检查消息是否已过期
    if (message.expiresAt && Date.now() > message.expiresAt) {
      return false;
    }

    // 检查消息优先级（高优先级消息不重试）
    if (message.priority >= 200) {
      return false;
    }

    // 检查消息类型（心跳和错误通知不重试）
    if ([XCMMessageType.HEARTBEAT, XCMMessageType.ERROR_NOTIFICATION].includes(message.type)) {
      return false;
    }

    return true;
  }

  /**
   * 计算重试延迟
   */
  static calculateRetryDelay(attempt: number, baseDelay: number = 1000): number {
    // 指数退避算法
    const delay = baseDelay * Math.pow(2, attempt - 1);
    // 添加随机抖动，避免雪崩效应
    const jitter = Math.random() * 0.1 * delay;
    return Math.min(delay + jitter, 30000); // 最大30秒
  }

  /**
   * 验证路由配置
   */
  static validateRouteConfig(config: XCMRouteConfig): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 检查必需字段
    if (!config.routeId) {
      errors.push('路由ID不能为空');
    }

    if (!config.sourceChainId || !config.destinationChainId) {
      errors.push('源链ID和目标链ID不能为空');
    }

    // 验证权重
    if (config.weight < 0 || config.weight > 100) {
      errors.push('路由权重必须在0-100之间');
    }

    // 验证延迟阈值
    if (config.latencyThreshold < 0) {
      errors.push('延迟阈值不能为负数');
    }

    // 验证成功率阈值
    if (config.successRateThreshold < 0 || config.successRateThreshold > 100) {
      errors.push('成功率阈值必须在0-100之间');
    }

    // 检查费用配置
    if (!config.fees || !config.fees.baseFee || !config.fees.token) {
      errors.push('费用配置不完整');
    }

    // 检查验证器端点
    if (!config.validatorEndpoints || config.validatorEndpoints.length === 0) {
      warnings.push('没有配置验证器端点');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 排序消息队列
   */
  static sortMessageQueue(messages: XCMMessage[]): XCMMessage[] {
    return messages.sort((a, b) => {
      // 首先按优先级排序（高优先级在前）
      if (a.priority !== b.priority) {
        return b.priority - a.priority;
      }

      // 然后按时间戳排序（早的在前）
      return a.timestamp - b.timestamp;
    });
  }

  /**
   * 分批处理消息
   */
  static batchProcessMessages<T>(
    items: T[],
    batchSize: number,
    processor: (batch: T[]) => Promise<void>
  ): Promise<void> {
    return new Promise(async (resolve, reject) => {
      try {
        for (let i = 0; i < items.length; i += batchSize) {
          const batch = items.slice(i, i + batchSize);
          await processor(batch);
          
          // 添加小延迟，避免过载
          if (i + batchSize < items.length) {
            await new Promise(resolve => setTimeout(resolve, 10));
          }
        }
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 创建健康检查报告
   */
  static createHealthCheckReport(
    sessions: XCMPaymentSession[],
    tracking: XCMMessageTracking[]
  ): {
    status: 'healthy' | 'warning' | 'critical';
    metrics: {
      activeSessions: number;
      totalMessages: number;
      failedMessages: number;
      averageLatency: number;
      successRate: number;
    };
    alerts: string[];
  } {
    const activeSessions = sessions.filter(s => 
      ['pending', 'processing'].includes(s.status)
    ).length;

    const totalMessages = tracking.length;
    const failedMessages = tracking.filter(t => t.status === 'failed').length;
    const completedMessages = tracking.filter(t => t.status === 'completed').length;
    
    const averageLatency = this.calculateAverageLatency(
      tracking
        .filter(t => t.metrics.latency > 0)
        .map(t => t.metrics.latency)
    );

    const successRate = this.calculateSuccessRate(totalMessages, completedMessages);

    const alerts: string[] = [];

    // 检查警告条件
    if (activeSessions > 100) {
      alerts.push('活跃会话数过多');
    }

    if (failedMessages > totalMessages * 0.1) {
      alerts.push('消息失败率过高');
    }

    if (averageLatency > 30000) {
      alerts.push('平均延迟过高');
    }

    if (successRate < 90) {
      alerts.push('成功率过低');
    }

    // 确定健康状态
    let status: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (alerts.length >= 3 || failedMessages > totalMessages * 0.2) {
      status = 'critical';
    } else if (alerts.length > 0) {
      status = 'warning';
    }

    return {
      status,
      metrics: {
        activeSessions,
        totalMessages,
        failedMessages,
        averageLatency,
        successRate
      },
      alerts
    };
  }

  /**
   * 记录性能指标
   */
  static recordPerformanceMetric(
    metric: string,
    value: number,
    tags?: Record<string, string>
  ): void {
    // 这里可以集成到监控系统，如Prometheus、DataDog等
    this.logger.debug('性能指标记录', {
      metric,
      value,
      tags,
      timestamp: Date.now()
    });
  }
}
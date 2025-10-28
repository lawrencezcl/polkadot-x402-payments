/**
 * 消息跟踪和状态管理模块
 * 为X402支付系统提供完整的跨链消息生命周期跟踪
 */

import { 
  XCMMessage, 
  MessageTracking, 
  TrackingEvent, 
  MessageStatus,
  TrackingService,
  TrackingFilters,
  TimeRange
} from '../types/index.js';

export class MessageTrackingService implements TrackingService {
  private trackingStore: Map<string, MessageTracking> = new Map();
  private eventStore: Map<string, TrackingEvent[]> = new Map();
  private statusHistory: Map<string, MessageStatus[]> = new Map();
  private metrics: TrackingMetrics;
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    this.metrics = new TrackingMetrics();
    this.startCleanupTask();
  }

  /**
   * 开始跟踪消息
   */
  async track(message: XCMMessage): Promise<void> {
    const tracking: MessageTracking = {
      messageId: message.id,
      status: MessageStatus.PENDING,
      timestamp: Date.now(),
      events: [],
      retries: 0
    };

    this.trackingStore.set(message.id, tracking);
    this.eventStore.set(message.id, []);
    this.statusHistory.set(message.id, [MessageStatus.PENDING]);

    // 记录初始事件
    await this.recordEvent(message.id, 'message_created', {
      messageType: message.type,
      source: message.source,
      destination: message.destination,
      priority: message.priority
    });

    console.log(`开始跟踪消息: ${message.id}`);
  }

  /**
   * 更新消息状态
   */
  async updateStatus(messageId: string, status: MessageStatus, data?: any): Promise<void> {
    const tracking = this.trackingStore.get(messageId);
    if (!tracking) {
      throw new Error(`未找到消息跟踪: ${messageId}`);
    }

    const previousStatus = tracking.status;
    tracking.status = status;
    tracking.timestamp = Date.now();

    // 更新状态历史
    const history = this.statusHistory.get(messageId) || [];
    history.push(status);
    this.statusHistory.set(messageId, history);

    // 记录状态变更事件
    await this.recordEvent(messageId, 'status_changed', {
      previousStatus,
      newStatus: status,
      data,
      timestamp: Date.now()
    });

    // 更新指标
    this.metrics.recordStatusChange(messageId, previousStatus, status);

    console.log(`消息状态更新: ${messageId} - ${previousStatus} -> ${status}`);
  }

  /**
   * 获取消息跟踪信息
   */
  async getTracking(messageId: string): Promise<MessageTracking> {
    const tracking = this.trackingStore.get(messageId);
    if (!tracking) {
      throw new Error(`未找到消息跟踪: ${messageId}`);
    }

    return { ...tracking };
  }

  /**
   * 获取跟踪历史
   */
  async getTrackingHistory(filters?: TrackingFilters): Promise<MessageTracking[]> {
    let results = Array.from(this.trackingStore.values());

    if (filters) {
      results = this.applyFilters(results, filters);
    }

    return results.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * 记录消息事件
   */
  async recordEvent(messageId: string, eventType: string, eventData: any): Promise<void> {
    const event: TrackingEvent = {
      id: `${messageId}_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      type: eventType,
      timestamp: Date.now(),
      data: eventData
    };

    const events = this.eventStore.get(messageId) || [];
    events.push(event);
    this.eventStore.set(messageId, events);

    // 限制事件数量（保留最近1000个事件）
    if (events.length > 1000) {
      events.shift();
    }
  }

  /**
   * 获取消息事件历史
   */
  async getMessageEvents(messageId: string): Promise<TrackingEvent[]> {
    return this.eventStore.get(messageId) || [];
  }

  /**
   * 重试消息
   */
  async retryMessage(messageId: string, reason?: string): Promise<void> {
    const tracking = this.trackingStore.get(messageId);
    if (!tracking) {
      throw new Error(`未找到消息跟踪: ${messageId}`);
    }

    tracking.retryCount++;
    await this.updateStatus(messageId, MessageStatus.PENDING, { retryReason: reason });

    await this.recordEvent(messageId, 'message_retry', {
      retryCount: tracking.retryCount,
      reason: reason || '未指定原因'
    });
  }

  /**
   * 取消消息
   */
  async cancelMessage(messageId: string, reason?: string): Promise<void> {
    await this.updateStatus(messageId, MessageStatus.CANCELLED, { cancelReason: reason });
    
    await this.recordEvent(messageId, 'message_cancelled', {
      reason: reason || '未指定原因',
      timestamp: Date.now()
    });
  }

  /**
   * 标记消息为超时
   */
  async markAsTimeout(messageId: string): Promise<void> {
    await this.updateStatus(messageId, MessageStatus.TIMEOUT);
    
    await this.recordEvent(messageId, 'message_timeout', {
      timestamp: Date.now()
    });
  }

  /**
   * 标记消息为失败
   */
  async markAsFailed(messageId: string, error: string): Promise<void> {
    await this.updateStatus(messageId, MessageStatus.FAILED, { error });
    
    await this.recordEvent(messageId, 'message_failed', {
      error,
      timestamp: Date.now()
    });
  }

  /**
   * 标记消息为已确认
   */
  async markAsConfirmed(messageId: string, confirmationData?: any): Promise<void> {
    await this.updateStatus(messageId, MessageStatus.CONFIRMED, confirmationData);
    
    await this.recordEvent(messageId, 'message_confirmed', {
      confirmationData,
      timestamp: Date.now()
    });
  }

  /**
   * 获取消息统计信息
   */
  getStatistics(): TrackingStatistics {
    const stats = {
      totalMessages: this.trackingStore.size,
      statusCounts: new Map<MessageStatus, number>(),
      averageProcessingTime: 0,
      successRate: 0,
      retryRate: 0,
      timeoutRate: 0,
      activeMessages: 0,
      completedMessages: 0
    };

    let totalProcessingTime = 0;
    let completedCount = 0;
    let totalRetries = 0;

    this.trackingStore.forEach(tracking => {
      // 统计状态分布
      const count = stats.statusCounts.get(tracking.status) || 0;
      stats.statusCounts.set(tracking.status, count + 1);

      // 计算处理时间
      if ([MessageStatus.CONFIRMED, MessageStatus.FAILED, MessageStatus.CANCELLED].includes(tracking.status)) {
        const processingTime = Date.now() - tracking.timestamp;
        totalProcessingTime += processingTime;
        completedCount++;
      }

      // 统计重试次数
      totalRetries += tracking.retryCount;

      // 活跃消息
      if ([MessageStatus.PENDING, MessageStatus.SENT, MessageStatus.DELIVERED].includes(tracking.status)) {
        stats.activeMessages++;
      }

      // 完成消息
      if ([MessageStatus.CONFIRMED, MessageStatus.FAILED, MessageStatus.CANCELLED].includes(tracking.status)) {
        stats.completedMessages++;
      }
    });

    // 计算平均值
    if (completedCount > 0) {
      stats.averageProcessingTime = totalProcessingTime / completedCount;
    }

    if (stats.totalMessages > 0) {
      const confirmedCount = stats.statusCounts.get(MessageStatus.CONFIRMED) || 0;
      const timeoutCount = stats.statusCounts.get(MessageStatus.TIMEOUT) || 0;
      
      stats.successRate = (confirmedCount / stats.totalMessages) * 100;
      stats.timeoutRate = (timeoutCount / stats.totalMessages) * 100;
      stats.retryRate = (totalRetries / stats.totalMessages) * 100;
    }

    return stats;
  }

  /**
   * 获取实时指标
   */
  getRealtimeMetrics(): RealtimeMetrics {
    return this.metrics.getCurrentMetrics();
  }

  /**
   * 清理过期数据
   */
  private startCleanupTask(): void {
    // 每小时清理一次过期数据
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredData();
    }, 60 * 60 * 1000);
  }

  /**
   * 清理过期数据
   */
  private cleanupExpiredData(): void {
    const now = Date.now();
    const maxAge = 7 * 24 * 60 * 60 * 1000; // 7天

    this.trackingStore.forEach((tracking, messageId) => {
      if (now - tracking.timestamp > maxAge) {
        this.trackingStore.delete(messageId);
        this.eventStore.delete(messageId);
        this.statusHistory.delete(messageId);
      }
    });

    console.log('过期跟踪数据清理完成');
  }

  /**
   * 应用过滤器
   */
  private applyFilters(results: MessageTracking[], filters: TrackingFilters): MessageTracking[] {
    if (filters.status) {
      results = results.filter(tracking => filters.status!.includes(tracking.status));
    }

    if (filters.messageType) {
      results = results.filter(tracking => {
        // 这里需要访问原始消息来获取类型
        // 暂时跳过类型过滤
        return true;
      });
    }

    if (filters.timeRange) {
      results = results.filter(tracking => 
        tracking.timestamp >= filters.timeRange!.start && 
        tracking.timestamp <= filters.timeRange!.end
      );
    }

    return results;
  }

  /**
   * 销毁服务
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.trackingStore.clear();
    this.eventStore.clear();
    this.statusHistory.clear();
  }
}

/**
 * 状态管理器
 */
export class MessageStateManager {
  private stateTransitions: Map<MessageStatus, MessageStatus[]> = new Map();
  private stateHandlers: Map<string, (message: XCMMessage, data?: any) => Promise<void>> = new Map();

  constructor() {
    this.initializeStateTransitions();
    this.initializeStateHandlers();
  }

  /**
   * 验证状态转换
   */
  validateTransition(fromStatus: MessageStatus, toStatus: MessageStatus): boolean {
    const allowedTransitions = this.stateTransitions.get(fromStatus) || [];
    return allowedTransitions.includes(toStatus);
  }

  /**
   * 执行状态转换
   */
  async executeTransition(
    message: XCMMessage,
    fromStatus: MessageStatus,
    toStatus: MessageStatus,
    data?: any
  ): Promise<boolean> {
    if (!this.validateTransition(fromStatus, toStatus)) {
      throw new Error(`无效的状态转换: ${fromStatus} -> ${toStatus}`);
    }

    const handlerKey = `${fromStatus}_to_${toStatus}`;
    const handler = this.stateHandlers.get(handlerKey);

    if (handler) {
      await handler(message, data);
    }

    return true;
  }

  /**
   * 注册状态处理器
   */
  registerStateHandler(
    fromStatus: MessageStatus,
    toStatus: MessageStatus,
    handler: (message: XCMMessage, data?: any) => Promise<void>
  ): void {
    const handlerKey = `${fromStatus}_to_${toStatus}`;
    this.stateHandlers.set(handlerKey, handler);
  }

  /**
   * 初始化状态转换规则
   */
  private initializeStateTransitions(): void {
    // 定义允许的状态转换
    this.stateTransitions.set(MessageStatus.PENDING, [
      MessageStatus.SENT,
      MessageStatus.CANCELLED
    ]);

    this.stateTransitions.set(MessageStatus.SENT, [
      MessageStatus.DELIVERED,
      MessageStatus.FAILED,
      MessageStatus.TIMEOUT,
      MessageStatus.CANCELLED
    ]);

    this.stateTransitions.set(MessageStatus.DELIVERED, [
      MessageStatus.CONFIRMED,
      MessageStatus.FAILED,
      MessageStatus.TIMEOUT
    ]);

    this.stateTransitions.set(MessageStatus.CONFIRMED, []);
    this.stateTransitions.set(MessageStatus.FAILED, [
      MessageStatus.PENDING // 允许重试
    ]);
    this.stateTransitions.set(MessageStatus.TIMEOUT, [
      MessageStatus.PENDING // 允许重试
    ]);
    this.stateTransitions.set(MessageStatus.CANCELLED, []);
  }

  /**
   * 初始化状态处理器
   */
  private initializeStateHandlers(): void {
    // 注册默认的状态处理器
    this.registerStateHandler(MessageStatus.PENDING, MessageStatus.SENT, async (message, data) => {
      console.log(`消息已发送: ${message.id}`);
    });

    this.registerStateHandler(MessageStatus.SENT, MessageStatus.DELIVERED, async (message, data) => {
      console.log(`消息已送达: ${message.id}`);
    });

    this.registerStateHandler(MessageStatus.DELIVERED, MessageStatus.CONFIRMED, async (message, data) => {
      console.log(`消息已确认: ${message.id}`);
    });

    this.registerStateHandler(MessageStatus.SENT, MessageStatus.FAILED, async (message, data) => {
      console.log(`消息发送失败: ${message.id}, 错误: ${data?.error}`);
    });

    this.registerStateHandler(MessageStatus.SENT, MessageStatus.TIMEOUT, async (message, data) => {
      console.log(`消息发送超时: ${message.id}`);
    });
  }
}

/**
 * 跟踪指标
 */
class TrackingMetrics {
  private metrics: RealtimeMetrics;

  constructor() {
    this.metrics = {
      totalMessages: 0,
      activeMessages: 0,
      messagesPerSecond: 0,
      averageLatency: 0,
      successRate: 0,
      errorRate: 0,
      retryRate: 0,
      statusDistribution: new Map<MessageStatus, number>(),
      timestamp: Date.now()
    };
  }

  recordStatusChange(messageId: string, fromStatus: MessageStatus, toStatus: MessageStatus): void {
    this.metrics.totalMessages++;
    
    // 更新状态分布
    const fromCount = this.metrics.statusDistribution.get(fromStatus) || 0;
    const toCount = this.metrics.statusDistribution.get(toStatus) || 0;
    
    this.metrics.statusDistribution.set(fromStatus, Math.max(0, fromCount - 1));
    this.metrics.statusDistribution.set(toStatus, toCount + 1);

    // 更新活跃消息数
    if ([MessageStatus.PENDING, MessageStatus.SENT, MessageStatus.DELIVERED].includes(toStatus)) {
      this.metrics.activeMessages++;
    }

    if ([MessageStatus.CONFIRMED, MessageStatus.FAILED, MessageStatus.CANCELLED].includes(toStatus)) {
      this.metrics.activeMessages = Math.max(0, this.metrics.activeMessages - 1);
    }

    this.metrics.timestamp = Date.now();
  }

  getCurrentMetrics(): RealtimeMetrics {
    return { ...this.metrics };
  }
}

/**
 * 跟踪统计信息
 */
interface TrackingStatistics {
  totalMessages: number;
  statusCounts: Map<MessageStatus, number>;
  averageProcessingTime: number;
  successRate: number;
  retryRate: number;
  timeoutRate: number;
  activeMessages: number;
  completedMessages: number;
}

/**
 * 实时指标
 */
interface RealtimeMetrics {
  totalMessages: number;
  activeMessages: number;
  messagesPerSecond: number;
  averageLatency: number;
  successRate: number;
  errorRate: number;
  retryRate: number;
  statusDistribution: Map<MessageStatus, number>;
  timestamp: number;
}
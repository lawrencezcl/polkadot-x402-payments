/**
 * XCM消息跟踪和状态管理器
 * 负责跨链消息的全程跟踪和状态管理
 */

import {
  XCMMessageTracking,
  XCMTimelineEvent,
  XCMMessage,
  XCMMessageType,
  XCMStatistics,
  XCMRouteConfig
} from '../types';
import { Logger } from '../../utils/logger';
import { EventEmitter } from 'events';

export class XCMTrackingManager extends EventEmitter {
  private logger: Logger;
  private trackingStore: Map<string, XCMMessageTracking>;
  private messageQueue: Map<string, XCMMessage>;
  private statistics: XCMStatistics;
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.logger = new Logger('XCMTrackingManager');
    this.trackingStore = new Map();
    this.messageQueue = new Map();
    this.statistics = this.initializeStatistics();
    
    this.initializeCleanup();
  }

  /**
   * 开始跟踪消息
   */
  async startTracking(
    message: XCMMessage,
    route: XCMRouteConfig
  ): Promise<XCMMessageTracking> {
    const trackingId = this.generateTrackingId(message.id);
    
    const tracking: XCMMessageTracking = {
      messageId: message.id,
      status: 'created',
      route: {
        routeId: route.routeId,
        hops: [] // 将在路由器中填充
      },
      timeline: [
        {
          type: 'created',
          timestamp: Date.now(),
          location: message.source.chainId,
          description: '消息跟踪已开始',
          data: {
            messageType: message.type,
            sourceChain: message.source.chainId,
            destinationChain: message.destination.chainId,
            priority: message.priority
          }
        }
      ],
      currentState: {
        location: message.source.chainId,
        timestamp: Date.now(),
        description: '消息已创建，等待路由'
      },
      metrics: {
        latency: 0,
        deliveryTime: 0,
        executionTime: 0
      }
    };

    this.trackingStore.set(trackingId, tracking);
    this.messageQueue.set(message.id, message);

    // 更新统计信息
    this.updateStatistics('trackingStarted', {
      messageType: message.type,
      sourceChain: message.source.chainId,
      destinationChain: message.destination.chainId
    });

    this.logger.info('消息跟踪已开始', {
      messageId: message.id,
      trackingId,
      routeId: route.routeId
    });

    this.emit('trackingStarted', tracking);
    return tracking;
  }

  /**
   * 更新跟踪状态
   */
  async updateTrackingStatus(
    messageId: string,
    status: XCMMessageTracking['status'],
    description?: string,
    location?: string,
    data?: Record<string, any>
  ): Promise<void> {
    const trackingId = this.generateTrackingId(messageId);
    const tracking = this.trackingStore.get(trackingId);

    if (!tracking) {
      this.logger.warn('未找到跟踪记录', { messageId });
      return;
    }

    const oldStatus = tracking.status;
    tracking.status = status;
    tracking.updatedAt = Date.now();

    // 创建时间线事件
    const event: XCMTimelineEvent = {
      type: status,
      timestamp: Date.now(),
      location: location || tracking.currentState.location,
      description: description || this.getStatusDescription(status),
      data
    };

    tracking.timeline.push(event);

    // 更新当前状态
    tracking.currentState = {
      location: event.location,
      timestamp: event.timestamp,
      description: event.description
    };

    // 更新指标
    this.updateMetrics(tracking, status, event.timestamp);

    // 存储更新后的跟踪记录
    this.trackingStore.set(trackingId, tracking);

    // 更新统计信息
    this.updateStatistics('statusUpdated', {
      oldStatus,
      newStatus: status,
      messageId
    });

    this.logger.debug('跟踪状态已更新', {
      messageId,
      oldStatus,
      newStatus: status,
      location: event.location
    });

    this.emit('trackingUpdated', tracking);

    // 如果消息完成或失败，从队列中移除
    if (['completed', 'failed', 'expired'].includes(status)) {
      this.messageQueue.delete(messageId);
      this.emit('trackingCompleted', tracking);
    }
  }

  /**
   * 添加时间线事件
   */
  async addTimelineEvent(
    messageId: string,
    event: Omit<XCMTimelineEvent, 'timestamp'>
  ): Promise<void> {
    const trackingId = this.generateTrackingId(messageId);
    const tracking = this.trackingStore.get(trackingId);

    if (!tracking) {
      this.logger.warn('未找到跟踪记录，无法添加时间线事件', { messageId });
      return;
    }

    const fullEvent: XCMTimelineEvent = {
      ...event,
      timestamp: Date.now()
    };

    tracking.timeline.push(fullEvent);

    this.logger.debug('时间线事件已添加', {
      messageId,
      eventType: event.type,
      location: event.location
    });

    this.emit('timelineEventAdded', { messageId, event: fullEvent });
  }

  /**
   * 获取跟踪信息
   */
  getTracking(messageId: string): XCMMessageTracking | undefined {
    const trackingId = this.generateTrackingId(messageId);
    return this.trackingStore.get(trackingId);
  }

  /**
   * 获取所有跟踪记录
   */
  getAllTracking(): XCMMessageTracking[] {
    return Array.from(this.trackingStore.values());
  }

  /**
   * 根据状态获取跟踪记录
   */
  getTrackingByStatus(status: XCMMessageTracking['status']): XCMMessageTracking[] {
    return Array.from(this.trackingStore.values()).filter(
      tracking => tracking.status === status
    );
  }

  /**
   * 根据链ID获取跟踪记录
   */
  getTrackingByChain(chainId: string): XCMMessageTracking[] {
    return Array.from(this.trackingStore.values()).filter(
      tracking => 
        tracking.route.hops.some(hop => hop.chainId === chainId) ||
        tracking.timeline.some(event => event.location === chainId)
    );
  }

  /**
   * 获取消息队列状态
   */
  getQueueStatus(): {
    totalMessages: number;
    pendingMessages: number;
    processingMessages: number;
    averageLatency: number;
    oldestMessage: number | null;
  } {
    const messages = Array.from(this.messageQueue.values());
    const pendingCount = messages.filter(m => !this.isProcessing(m.id)).length;
    const processingCount = messages.length - pendingCount;
    
    const latencies = messages.map(m => Date.now() - m.timestamp);
    const averageLatency = latencies.length > 0 
      ? latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length 
      : 0;

    const oldestMessage = messages.length > 0 
      ? Math.min(...messages.map(m => m.timestamp))
      : null;

    return {
      totalMessages: messages.length,
      pendingMessages: pendingCount,
      processingMessages: processingCount,
      averageLatency,
      oldestMessage
    };
  }

  /**
   * 获取统计信息
   */
  getStatistics(): XCMStatistics {
    return { ...this.statistics };
  }

  /**
   * 生成报告
   */
  async generateReport(
    startTime: number,
    endTime: number,
    filters?: {
      messageTypes?: XCMMessageType[];
      sourceChains?: string[];
      destinationChains?: string[];
      statuses?: XCMMessageTracking['status'][];
    }
  ): Promise<{
    summary: XCMStatistics;
    details: XCMMessageTracking[];
    performance: {
      averageLatency: number;
      successRate: number;
      throughput: number;
      errorBreakdown: Record<string, number>;
    };
  }> {
    const filteredTracking = this.filterTracking(startTime, endTime, filters);
    
    const summary = this.calculateSummaryStatistics(filteredTracking);
    const performance = this.calculatePerformanceMetrics(filteredTracking);

    this.logger.info('报告已生成', {
      startTime,
      endTime,
      filteredCount: filteredTracking.length,
      totalCount: this.trackingStore.size
    });

    return {
      summary,
      details: filteredTracking,
      performance
    };
  }

  /**
   * 导出跟踪数据
   */
  async exportTrackingData(
    format: 'json' | 'csv' = 'json',
    filters?: {
      startTime?: number;
      endTime?: number;
      messageIds?: string[];
      statuses?: XCMMessageTracking['status'][];
    }
  ): Promise<string> {
    const tracking = this.getFilteredTracking(filters);
    
    if (format === 'json') {
      return JSON.stringify(tracking, null, 2);
    } else if (format === 'csv') {
      return this.convertToCSV(tracking);
    }
    
    throw new Error(`不支持的导出格式: ${format}`);
  }

  /**
   * 导入跟踪数据
   */
  async importTrackingData(data: string, format: 'json' | 'csv' = 'json'): Promise<number> {
    let tracking: XCMMessageTracking[];
    
    if (format === 'json') {
      tracking = JSON.parse(data);
    } else if (format === 'csv') {
      tracking = this.parseFromCSV(data);
    } else {
      throw new Error(`不支持的导入格式: ${format}`);
    }

    let imported = 0;
    for (const item of tracking) {
      const trackingId = this.generateTrackingId(item.messageId);
      this.trackingStore.set(trackingId, item);
      imported++;
    }

    this.logger.info('跟踪数据导入完成', {
      imported,
      format
    });

    return imported;
  }

  /**
   * 清理过期数据
   */
  async cleanupExpiredData(maxAge: number = 7 * 24 * 60 * 60 * 1000): Promise<number> {
    const now = Date.now();
    let cleaned = 0;

    for (const [trackingId, tracking] of this.trackingStore.entries()) {
      const messageTime = tracking.timeline[0]?.timestamp || 0;
      
      if (now - messageTime > maxAge) {
        this.trackingStore.delete(trackingId);
        this.messageQueue.delete(tracking.messageId);
        cleaned++;
      }
    }

    this.logger.info('过期数据清理完成', {
      cleaned,
      remaining: this.trackingStore.size
    });

    return cleaned;
  }

  /**
   * 检查消息是否正在处理
   */
  private isProcessing(messageId: string): boolean {
    const trackingId = this.generateTrackingId(messageId);
    const tracking = this.trackingStore.get(trackingId);
    return tracking ? ['routed', 'delivered'].includes(tracking.status) : false;
  }

  /**
   * 更新指标
   */
  private updateMetrics(
    tracking: XCMMessageTracking,
    status: XCMMessageTracking['status'],
    timestamp: number
  ): void {
    const startTime = tracking.timeline[0]?.timestamp || timestamp;

    switch (status) {
      case 'delivered':
        tracking.metrics.deliveryTime = timestamp - startTime;
        break;
      case 'executed':
        tracking.metrics.executionTime = timestamp - startTime;
        tracking.metrics.latency = tracking.metrics.executionTime;
        break;
      case 'failed':
      case 'expired':
        tracking.metrics.latency = timestamp - startTime;
        break;
    }
  }

  /**
   * 更新统计信息
   */
  private updateStatistics(type: string, data: any): void {
    switch (type) {
      case 'trackingStarted':
        this.statistics.messages.totalSent++;
        break;
      case 'statusUpdated':
        if (data.newStatus === 'completed') {
          this.statistics.messages.totalReceived++;
        } else if (data.newStatus === 'failed') {
          this.statistics.messages.totalFailed++;
        }
        break;
    }

    // 计算成功率
    const total = this.statistics.messages.totalSent;
    const success = this.statistics.messages.totalReceived;
    this.statistics.messages.successRate = total > 0 ? (success / total) * 100 : 0;

    // 计算平均延迟
    const completedTracking = Array.from(this.trackingStore.values())
      .filter(t => t.metrics.latency > 0);
    
    if (completedTracking.length > 0) {
      const totalLatency = completedTracking.reduce((sum, t) => sum + t.metrics.latency, 0);
      this.statistics.messages.averageLatency = totalLatency / completedTracking.length;
    }
  }

  /**
   * 初始化统计信息
   */
  private initializeStatistics(): XCMStatistics {
    return {
      messages: {
        totalSent: 0,
        totalReceived: 0,
        totalFailed: 0,
        averageLatency: 0,
        successRate: 0
      },
      routes: {
        activeRoutes: 0,
        totalRoutes: 0,
        averageLatency: 0,
        successRate: 0
      },
      chains: {
        supportedChains: 0,
        activeChains: 0,
        totalTransactions: 0
      },
      timeRange: {
        start: Date.now(),
        end: Date.now()
      }
    };
  }

  /**
   * 获取状态描述
   */
  private getStatusDescription(status: XCMMessageTracking['status']): string {
    const descriptions = {
      created: '消息已创建',
      routed: '消息已路由',
      delivered: '消息已送达',
      executed: '消息已执行',
      failed: '消息处理失败',
      expired: '消息已过期'
    };

    return descriptions[status] || '未知状态';
  }

  /**
   * 生成跟踪ID
   */
  private generateTrackingId(messageId: string): string {
    return `tracking_${messageId}`;
  }

  /**
   * 过滤跟踪记录
   */
  private filterTracking(
    startTime: number,
    endTime: number,
    filters?: {
      messageTypes?: XCMMessageType[];
      sourceChains?: string[];
      destinationChains?: string[];
      statuses?: XCMMessageTracking['status'][];
    }
  ): XCMMessageTracking[] {
    return Array.from(this.trackingStore.values()).filter(tracking => {
      const messageTime = tracking.timeline[0]?.timestamp || 0;
      
      if (messageTime < startTime || messageTime > endTime) {
        return false;
      }

      if (filters?.messageTypes && !filters.messageTypes.includes(tracking.route.hops[0]?.chainId as any)) {
        return false;
      }

      if (filters?.statuses && !filters.statuses.includes(tracking.status)) {
        return false;
      }

      return true;
    });
  }

  /**
   * 计算摘要统计
   */
  private calculateSummaryStatistics(tracking: XCMMessageTracking[]): XCMStatistics {
    return {
      messages: {
        totalSent: tracking.filter(t => t.timeline.some(e => e.type === 'created')).length,
        totalReceived: tracking.filter(t => t.status === 'completed').length,
        totalFailed: tracking.filter(t => t.status === 'failed').length,
        averageLatency: this.calculateAverageLatency(tracking),
        successRate: this.calculateSuccessRate(tracking)
      },
      routes: {
        activeRoutes: new Set(tracking.map(t => t.route.routeId)).size,
        totalRoutes: new Set(tracking.map(t => t.route.routeId)).size,
        averageLatency: this.calculateAverageLatency(tracking),
        successRate: this.calculateSuccessRate(tracking)
      },
      chains: {
        supportedChains: new Set(tracking.flatMap(t => t.route.hops.map(h => h.chainId))).size,
        activeChains: new Set(tracking.filter(t => ['delivered', 'executed'].includes(t.status))
          .flatMap(t => t.route.hops.map(h => h.chainId))).size,
        totalTransactions: tracking.length
      },
      timeRange: {
        start: Math.min(...tracking.map(t => t.timeline[0]?.timestamp || Date.now())),
        end: Math.max(...tracking.map(t => t.timeline[t.timeline.length - 1]?.timestamp || Date.now()))
      }
    };
  }

  /**
   * 计算性能指标
   */
  private calculatePerformanceMetrics(tracking: XCMMessageTracking[]) {
    return {
      averageLatency: this.calculateAverageLatency(tracking),
      successRate: this.calculateSuccessRate(tracking),
      throughput: this.calculateThroughput(tracking),
      errorBreakdown: this.calculateErrorBreakdown(tracking)
    };
  }

  /**
   * 计算平均延迟
   */
  private calculateAverageLatency(tracking: XCMMessageTracking[]): number {
    const latencies = tracking
      .filter(t => t.metrics.latency > 0)
      .map(t => t.metrics.latency);
    
    return latencies.length > 0 
      ? latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length 
      : 0;
  }

  /**
   * 计算成功率
   */
  private calculateSuccessRate(tracking: XCMMessageTracking[]): number {
    const completed = tracking.filter(t => t.status === 'completed').length;
    const total = tracking.length;
    return total > 0 ? (completed / total) * 100 : 0;
  }

  /**
   * 计算吞吐量
   */
  private calculateThroughput(tracking: XCMMessageTracking[]): number {
    const timeRange = this.calculateTimeRange(tracking);
    const hours = (timeRange.end - timeRange.start) / (1000 * 60 * 60);
    return hours > 0 ? tracking.length / hours : 0;
  }

  /**
   * 计算错误分布
   */
  private calculateErrorBreakdown(tracking: XCMMessageTracking[]): Record<string, number> {
    const breakdown: Record<string, number> = {};
    
    tracking
      .filter(t => t.error)
      .forEach(t => {
        const code = t.error!.code;
        breakdown[code] = (breakdown[code] || 0) + 1;
      });

    return breakdown;
  }

  /**
   * 计算时间范围
   */
  private calculateTimeRange(tracking: XCMMessageTracking[]) {
    const timestamps = tracking.flatMap(t => t.timeline.map(e => e.timestamp));
    return {
      start: Math.min(...timestamps),
      end: Math.max(...timestamps)
    };
  }

  /**
   * 获取过滤后的跟踪记录
   */
  private getFilteredTracking(filters?: {
    startTime?: number;
    endTime?: number;
    messageIds?: string[];
    statuses?: XCMMessageTracking['status'][];
  }): XCMMessageTracking[] {
    return Array.from(this.trackingStore.values()).filter(tracking => {
      if (filters?.startTime && tracking.timeline[0]?.timestamp < filters.startTime) {
        return false;
      }
      
      if (filters?.endTime && tracking.timeline[0]?.timestamp > filters.endTime) {
        return false;
      }
      
      if (filters?.messageIds && !filters.messageIds.includes(tracking.messageId)) {
        return false;
      }
      
      if (filters?.statuses && !filters.statuses.includes(tracking.status)) {
        return false;
      }
      
      return true;
    });
  }

  /**
   * 转换为CSV格式
   */
  private convertToCSV(tracking: XCMMessageTracking[]): string {
    const headers = [
      'messageId',
      'status',
      'routeId',
      'createdAt',
      'updatedAt',
      'latency',
      'deliveryTime',
      'executionTime',
      'errorCode',
      'errorMessage'
    ];

    const rows = tracking.map(t => [
      t.messageId,
      t.status,
      t.route.routeId,
      t.timeline[0]?.timestamp || '',
      t.updatedAt,
      t.metrics.latency,
      t.metrics.deliveryTime,
      t.metrics.executionTime,
      t.error?.code || '',
      t.error?.message || ''
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }

  /**
   * 从CSV解析
   */
  private parseFromCSV(data: string): XCMMessageTracking[] {
    const lines = data.split('\n').filter(line => line.trim());
    const headers = lines[0].split(',');
    
    return lines.slice(1).map(line => {
      const values = line.split(',');
      const tracking: any = {};
      
      headers.forEach((header, index) => {
        tracking[header] = values[index];
      });

      return tracking as XCMMessageTracking;
    });
  }

  /**
   * 初始化清理任务
   */
  private initializeCleanup(): void {
    // 每小时清理一次过期数据
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredData().catch(error => {
        this.logger.error('自动清理失败', { error: error.message });
      });
    }, 60 * 60 * 1000);
  }

  /**
   * 销毁管理器
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    
    this.trackingStore.clear();
    this.messageQueue.clear();
    this.logger.info('跟踪管理器已销毁');
  }
}
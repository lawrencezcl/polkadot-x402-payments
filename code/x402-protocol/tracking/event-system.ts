/**
 * X402状态变更事件系统
 * 处理状态变更事件的分发和管理
 */

import { EventEmitter } from 'events';
import { StatusChangeEvent, EventType, PaymentStatus, EventEmitterConfig } from './types.js';

export class StatusEventSystem extends EventEmitter {
  private config: EventEmitterConfig;
  private eventStore: Map<string, StatusChangeEvent>;
  private eventListeners: Map<string, Set<string>>;

  constructor(config: EventEmitterConfig = {}) {
    super();
    
    this.config = {
      maxListeners: 100,
      timeout: 30000,
      retryAttempts: 3,
      ...config
    };

    this.eventStore = new Map();
    this.eventListeners = new Map();
    
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.setMaxListeners(this.config.maxListeners!);
  }

  /**
   * 触发状态变更事件
   */
  public emitStatusChange(
    paymentId: string,
    fromStatus: PaymentStatus | undefined,
    toStatus: PaymentStatus,
    data?: Record<string, any>
  ): StatusChangeEvent {
    const event: StatusChangeEvent = {
      id: this.generateEventId(),
      type: EventType.STATUS_CHANGED,
      paymentId,
      timestamp: new Date(),
      fromStatus,
      toStatus,
      data,
      metadata: {
        source: 'state_machine',
        version: '1.0'
      }
    };

    // 存储事件
    this.storeEvent(event);

    // 分发事件
    this.emit('statusChanged', event);
    this.emit(`payment:${paymentId}:statusChanged`, event);
    this.emit(`status:${toStatus}`, event);

    return event;
  }

  /**
   * 触发交易检测事件
   */
  public emitTransactionDetected(
    paymentId: string,
    transactionHash: string,
    blockNumber: number,
    data?: Record<string, any>
  ): StatusChangeEvent {
    const event: StatusChangeEvent = {
      id: this.generateEventId(),
      type: EventType.TRANSACTION_DETECTED,
      paymentId,
      timestamp: new Date(),
      toStatus: undefined as any, // 不适用
      data: {
        transactionHash,
        blockNumber,
        ...data
      },
      metadata: {
        source: 'blockchain_listener',
        version: '1.0'
      }
    };

    this.storeEvent(event);
    this.emit('transactionDetected', event);
    this.emit(`payment:${paymentId}:transactionDetected`, event);

    return event;
  }

  /**
   * 触发确认接收事件
   */
  public emitConfirmationReceived(
    paymentId: string,
    confirmations: number,
    requiredConfirmations: number,
    data?: Record<string, any>
  ): StatusChangeEvent {
    const event: StatusChangeEvent = {
      id: this.generateEventId(),
      type: EventType.CONFIRMATION_RECEIVED,
      paymentId,
      timestamp: new Date(),
      toStatus: undefined as any,
      data: {
        confirmations,
        requiredConfirmations,
        ...data
      },
      metadata: {
        source: 'confirmation_listener',
        version: '1.0'
      }
    };

    this.storeEvent(event);
    this.emit('confirmationReceived', event);
    this.emit(`payment:${paymentId}:confirmationReceived`, event);

    return event;
  }

  /**
   * 触发错误事件
   */
  public emitError(
    paymentId: string,
    error: string,
    data?: Record<string, any>
  ): StatusChangeEvent {
    const event: StatusChangeEvent = {
      id: this.generateEventId(),
      type: EventType.ERROR_OCCURRED,
      paymentId,
      timestamp: new Date(),
      toStatus: undefined as any,
      data: {
        error,
        ...data
      },
      metadata: {
        source: 'error_handler',
        version: '1.0'
      }
    };

    this.storeEvent(event);
    this.emit('error', event);
    this.emit(`payment:${paymentId}:error`, event);

    return event;
  }

  /**
   * 触发超时事件
   */
  public emitTimeout(
    paymentId: string,
    timeoutDuration: number,
    data?: Record<string, any>
  ): StatusChangeEvent {
    const event: StatusChangeEvent = {
      id: this.generateEventId(),
      type: EventType.TIMEOUT_OCCURRED,
      paymentId,
      timestamp: new Date(),
      toStatus: undefined as any,
      data: {
        timeoutDuration,
        ...data
      },
      metadata: {
        source: 'timeout_handler',
        version: '1.0'
      }
    };

    this.storeEvent(event);
    this.emit('timeout', event);
    this.emit(`payment:${paymentId}:timeout`, event);

    return event;
  }

  /**
   * 触发退款处理事件
   */
  public emitRefundProcessed(
    paymentId: string,
    refundTransactionHash: string,
    data?: Record<string, any>
  ): StatusChangeEvent {
    const event: StatusChangeEvent = {
      id: this.generateEventId(),
      type: EventType.REFUND_PROCESSED,
      paymentId,
      timestamp: new Date(),
      toStatus: undefined as any,
      data: {
        refundTransactionHash,
        ...data
      },
      metadata: {
        source: 'refund_handler',
        version: '1.0'
      }
    };

    this.storeEvent(event);
    this.emit('refundProcessed', event);
    this.emit(`payment:${paymentId}:refundProcessed`, event);

    return event;
  }

  /**
   * 订阅特定支付的状态变更
   */
  public subscribeToPayment(
    paymentId: string,
    callback: (event: StatusChangeEvent) => void
  ): () => void {
    const eventName = `payment:${paymentId}:statusChanged`;
    this.on(eventName, callback);

    // 记录订阅者
    if (!this.eventListeners.has(paymentId)) {
      this.eventListeners.set(paymentId, new Set());
    }
    this.eventListeners.get(paymentId)!.add(eventName);

    // 返回取消订阅函数
    return () => {
      this.off(eventName, callback);
      this.eventListeners.get(paymentId)?.delete(eventName);
    };
  }

  /**
   * 订阅特定状态的事件
   */
  public subscribeToStatus(
    status: PaymentStatus,
    callback: (event: StatusChangeEvent) => void
  ): () => void {
    const eventName = `status:${status}`;
    this.on(eventName, callback);
    return () => this.off(eventName, callback);
  }

  /**
   * 订阅所有状态变更
   */
  public subscribeToAll(
    callback: (event: StatusChangeEvent) => void
  ): () => void {
    this.on('statusChanged', callback);
    return () => this.off('statusChanged', callback);
  }

  /**
   * 获取支付的事件历史
   */
  public getPaymentEvents(paymentId: string): StatusChangeEvent[] {
    const events: StatusChangeEvent[] = [];
    
    for (const event of this.eventStore.values()) {
      if (event.paymentId === paymentId) {
        events.push(event);
      }
    }

    return events.sort((a, b) => 
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }

  /**
   * 获取事件统计
   */
  public getEventStatistics(): Record<EventType, number> {
    const stats: Record<EventType, number> = {} as Record<EventType, number>;
    
    Object.values(EventType).forEach(type => {
      stats[type] = 0;
    });

    for (const event of this.eventStore.values()) {
      stats[event.type]++;
    }

    return stats;
  }

  /**
   * 清理过期事件
   */
  public cleanupEvents(olderThanDays: number = 7): number {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    let cleanedCount = 0;
    
    for (const [eventId, event] of this.eventStore.entries()) {
      if (new Date(event.timestamp) < cutoffDate) {
        this.eventStore.delete(eventId);
        cleanedCount++;
      }
    }

    return cleanedCount;
  }

  private storeEvent(event: StatusChangeEvent): void {
    this.eventStore.set(event.id, event);
  }

  private generateEventId(): string {
    return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 获取活跃订阅者数量
   */
  public getActiveSubscriptions(): number {
    return this.eventListeners.size;
  }

  /**
   * 获取事件总数
   */
  public getTotalEvents(): number {
    return this.eventStore.size;
  }

  /**
   * 清除所有事件（谨慎使用）
   */
  public clearAllEvents(): void {
    this.eventStore.clear();
    this.eventListeners.clear();
  }
}
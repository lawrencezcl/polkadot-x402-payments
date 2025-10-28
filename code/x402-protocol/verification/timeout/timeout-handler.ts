/**
 * 超时处理逻辑
 * 负责管理各种超时情况，包括交易超时、确认超时、签名超时等
 */

import { TimeoutConfig, PaymentRequest, Transaction, EventEmitter } from '../types';
import { Logger } from '../utils/logger';

export interface TimeoutEvent {
  type: 'transaction' | 'confirmation' | 'signature' | 'payment';
  paymentId: string;
  timeoutType: 'hard' | 'soft';
  scheduledAt: number;
  triggeredAt?: number;
  reason: string;
  metadata?: Record<string, any>;
}

export interface TimeoutHandlerConfig {
  transactionTimeout: number; // 交易确认超时
  confirmationTimeout: number; // 支付确认超时
  signatureTimeout: number; // 多签名超时
  paymentTimeout: number; // 整个支付流程超时
  retryConfig: {
    maxRetries: number;
    retryInterval: number;
    backoffMultiplier: number;
  };
  cleanupInterval: number; // 清理过期定时器的间隔
}

export interface TimeoutTask {
  id: string;
  type: TimeoutEvent['type'];
  paymentId: string;
  timeoutType: 'hard' | 'soft';
  scheduledAt: number;
  expiresAt: number;
  callback: () => Promise<void> | void;
  retries: number;
  maxRetries: number;
  metadata?: Record<string, any>;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
}

export class TimeoutHandler {
  private logger: Logger;
  private config: TimeoutHandlerConfig;
  private tasks: Map<string, TimeoutTask> = new Map();
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private eventEmitter: EventEmitter;
  private cleanupTimer?: NodeJS.Timeout;

  constructor(
    config: Partial<TimeoutHandlerConfig> = {},
    eventEmitter?: EventEmitter
  ) {
    this.logger = new Logger('TimeoutHandler');
    this.eventEmitter = eventEmitter || this.createSimpleEventEmitter();
    
    this.config = {
      transactionTimeout: 300000, // 5分钟
      confirmationTimeout: 600000, // 10分钟
      signatureTimeout: 900000, // 15分钟
      paymentTimeout: 1800000, // 30分钟
      retryConfig: {
        maxRetries: 3,
        retryInterval: 30000, // 30秒
        backoffMultiplier: 2
      },
      cleanupInterval: 60000, // 1分钟
      ...config
    };

    this.startCleanupTimer();
  }

  /**
   * 设置交易超时
   */
  setTransactionTimeout(
    paymentId: string,
    transactionHash: string,
    options: {
      timeout?: number;
      timeoutType?: 'hard' | 'soft';
      callback?: () => Promise<void> | void;
    } = {}
  ): string {
    try {
      this.logger.info(`设置交易超时: ${paymentId}, ${transactionHash}`);
      
      const {
        timeout = this.config.transactionTimeout,
        timeoutType = 'hard',
        callback
      } = options;

      const taskId = this.generateTaskId('transaction', paymentId);
      const scheduledAt = Date.now();
      const expiresAt = scheduledAt + timeout;

      const task: TimeoutTask = {
        id: taskId,
        type: 'transaction',
        paymentId,
        timeoutType,
        scheduledAt,
        expiresAt,
        callback: callback || (() => this.handleTransactionTimeout(paymentId, transactionHash)),
        retries: 0,
        maxRetries: this.config.retryConfig.maxRetries,
        metadata: { transactionHash },
        status: 'pending'
      };

      this.scheduleTask(task);
      
      this.logger.debug(`交易超时已设置: ${taskId}, 将在 ${timeout}ms 后触发`);
      return taskId;
    } catch (error) {
      this.logger.error(`设置交易超时失败: ${paymentId}`, error);
      throw error;
    }
  }

  /**
   * 设置确认超时
   */
  setConfirmationTimeout(
    paymentId: string,
    options: {
      timeout?: number;
      timeoutType?: 'hard' | 'soft';
      callback?: () => Promise<void> | void;
    } = {}
  ): string {
    try {
      this.logger.info(`设置确认超时: ${paymentId}`);
      
      const {
        timeout = this.config.confirmationTimeout,
        timeoutType = 'hard',
        callback
      } = options;

      const taskId = this.generateTaskId('confirmation', paymentId);
      const scheduledAt = Date.now();
      const expiresAt = scheduledAt + timeout;

      const task: TimeoutTask = {
        id: taskId,
        type: 'confirmation',
        paymentId,
        timeoutType,
        scheduledAt,
        expiresAt,
        callback: callback || (() => this.handleConfirmationTimeout(paymentId)),
        retries: 0,
        maxRetries: this.config.retryConfig.maxRetries,
        status: 'pending'
      };

      this.scheduleTask(task);
      
      this.logger.debug(`确认超时已设置: ${taskId}, 将在 ${timeout}ms 后触发`);
      return taskId;
    } catch (error) {
      this.logger.error(`设置确认超时失败: ${paymentId}`, error);
      throw error;
    }
  }

  /**
   * 设置签名超时
   */
  setSignatureTimeout(
    paymentId: string,
    options: {
      timeout?: number;
      timeoutType?: 'hard' | 'soft';
      callback?: () => Promise<void> | void;
    } = {}
  ): string {
    try {
      this.logger.info(`设置签名超时: ${paymentId}`);
      
      const {
        timeout = this.config.signatureTimeout,
        timeoutType = 'hard',
        callback
      } = options;

      const taskId = this.generateTaskId('signature', paymentId);
      const scheduledAt = Date.now();
      const expiresAt = scheduledAt + timeout;

      const task: TimeoutTask = {
        id: taskId,
        type: 'signature',
        paymentId,
        timeoutType,
        scheduledAt,
        expiresAt,
        callback: callback || (() => this.handleSignatureTimeout(paymentId)),
        retries: 0,
        maxRetries: this.config.retryConfig.maxRetries,
        status: 'pending'
      };

      this.scheduleTask(task);
      
      this.logger.debug(`签名超时已设置: ${taskId}, 将在 ${timeout}ms 后触发`);
      return taskId;
    } catch (error) {
      this.logger.error(`设置签名超时失败: ${paymentId}`, error);
      throw error;
    }
  }

  /**
   * 设置支付超时
   */
  setPaymentTimeout(
    paymentId: string,
    options: {
      timeout?: number;
      timeoutType?: 'hard' | 'soft';
      callback?: () => Promise<void> | void;
    } = {}
  ): string {
    try {
      this.logger.info(`设置支付超时: ${paymentId}`);
      
      const {
        timeout = this.config.paymentTimeout,
        timeoutType = 'hard',
        callback
      } = options;

      const taskId = this.generateTaskId('payment', paymentId);
      const scheduledAt = Date.now();
      const expiresAt = scheduledAt + timeout;

      const task: TimeoutTask = {
        id: taskId,
        type: 'payment',
        paymentId,
        timeoutType,
        scheduledAt,
        expiresAt,
        callback: callback || (() => this.handlePaymentTimeout(paymentId)),
        retries: 0,
        maxRetries: this.config.retryConfig.maxRetries,
        status: 'pending'
      };

      this.scheduleTask(task);
      
      this.logger.debug(`支付超时已设置: ${taskId}, 将在 ${timeout}ms 后触发`);
      return taskId;
    } catch (error) {
      this.logger.error(`设置支付超时失败: ${paymentId}`, error);
      throw error;
    }
  }

  /**
   * 取消超时任务
   */
  cancelTimeout(taskId: string): boolean {
    try {
      this.logger.info(`取消超时任务: ${taskId}`);
      
      const task = this.tasks.get(taskId);
      if (!task) {
        this.logger.warn(`超时任务不存在: ${taskId}`);
        return false;
      }

      // 清除定时器
      const timer = this.timers.get(taskId);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(taskId);
      }

      // 更新任务状态
      task.status = 'cancelled';
      
      // 触发取消事件
      this.emitTimeoutEvent({
        type: task.type,
        paymentId: task.paymentId,
        timeoutType: task.timeoutType,
        scheduledAt: task.scheduledAt,
        triggeredAt: Date.now(),
        reason: '任务已取消'
      });

      this.logger.debug(`超时任务已取消: ${taskId}`);
      return true;
    } catch (error) {
      this.logger.error(`取消超时任务失败: ${taskId}`, error);
      return false;
    }
  }

  /**
   * 延长超时时间
   */
  extendTimeout(
    taskId: string,
    additionalTime: number
  ): boolean {
    try {
      this.logger.info(`延长超时时间: ${taskId}, 增加 ${additionalTime}ms`);
      
      const task = this.tasks.get(taskId);
      if (!task) {
        this.logger.warn(`超时任务不存在: ${taskId}`);
        return false;
      }

      // 清除现有定时器
      const existingTimer = this.timers.get(taskId);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      // 更新过期时间
      const now = Date.now();
      const remainingTime = task.expiresAt - now;
      const newTimeout = Math.max(remainingTime + additionalTime, 1000); // 至少1秒

      task.expiresAt = now + newTimeout;

      // 重新设置定时器
      const newTimer = setTimeout(() => {
        this.executeTask(task);
      }, newTimeout);

      this.timers.set(taskId, newTimer);
      
      this.logger.debug(`超时时间已延长: ${taskId}, 新的过期时间: ${new Date(task.expiresAt).toISOString()}`);
      return true;
    } catch (error) {
      this.logger.error(`延长超时时间失败: ${taskId}`, error);
      return false;
    }
  }

  /**
   * 获取超时任务状态
   */
  getTimeoutTask(taskId: string): TimeoutTask | undefined {
    return this.tasks.get(taskId);
  }

  /**
   * 获取所有超时任务
   */
  getAllTimeoutTasks(): TimeoutTask[] {
    return Array.from(this.tasks.values());
  }

  /**
   * 获取支付相关的超时任务
   */
  getPaymentTimeoutTasks(paymentId: string): TimeoutTask[] {
    return Array.from(this.tasks.values()).filter(task => task.paymentId === paymentId);
  }

  /**
   * 清理过期的超时任务
   */
  cleanupExpiredTasks(): number {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [taskId, task] of this.tasks) {
      if (task.status === 'pending' && task.expiresAt < now) {
        this.logger.debug(`清理过期任务: ${taskId}`);
        
        // 清除定时器
        const timer = this.timers.get(taskId);
        if (timer) {
          clearTimeout(timer);
          this.timers.delete(taskId);
        }

        // 更新任务状态
        task.status = 'failed';
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      this.logger.info(`清理了 ${cleanedCount} 个过期任务`);
    }

    return cleanedCount;
  }

  /**
   * 调度任务
   */
  private scheduleTask(task: TimeoutTask): void {
    const now = Date.now();
    const timeout = Math.max(task.expiresAt - now, 1000); // 至少1秒

    const timer = setTimeout(() => {
      this.executeTask(task);
    }, timeout);

    this.tasks.set(task.id, task);
    this.timers.set(task.id, timer);

    this.logger.debug(`任务已调度: ${task.id}, 将在 ${timeout}ms 后执行`);
  }

  /**
   * 执行任务
   */
  private async executeTask(task: TimeoutTask): void {
    try {
      this.logger.info(`执行超时任务: ${task.id}`);
      
      task.status = 'running';
      
      // 移除定时器
      this.timers.delete(task.id);

      // 执行回调
      await task.callback();

      task.status = 'completed';
      
      // 触发超时事件
      this.emitTimeoutEvent({
        type: task.type,
        paymentId: task.paymentId,
        timeoutType: task.timeoutType,
        scheduledAt: task.scheduledAt,
        triggeredAt: Date.now(),
        reason: '任务执行完成',
        metadata: task.metadata
      });

      this.logger.info(`超时任务执行完成: ${task.id}`);
    } catch (error) {
      this.logger.error(`执行超时任务失败: ${task.id}`, error);
      
      task.retries++;
      
      if (task.retries <= task.maxRetries) {
        // 重试
        const retryDelay = this.config.retryConfig.retryInterval * 
                          Math.pow(this.config.retryConfig.backoffMultiplier, task.retries - 1);
        
        this.logger.info(`任务将在 ${retryDelay}ms 后重试 (${task.retries}/${task.maxRetries})`);
        
        const retryTimer = setTimeout(() => {
          this.executeTask(task);
        }, retryDelay);
        
        this.timers.set(task.id, retryTimer);
        task.status = 'pending';
      } else {
        // 重试次数用完
        task.status = 'failed';
        
        this.emitTimeoutEvent({
          type: task.type,
          paymentId: task.paymentId,
          timeoutType: task.timeoutType,
          scheduledAt: task.scheduledAt,
          triggeredAt: Date.now(),
          reason: `任务执行失败，已重试 ${task.retries} 次`,
          metadata: { error: error.message, ...task.metadata }
        });
      }
    }
  }

  /**
   * 处理交易超时
   */
  private async handleTransactionTimeout(paymentId: string, transactionHash: string): Promise<void> {
    this.logger.warn(`交易确认超时: ${paymentId}, ${transactionHash}`);
    
    // 触发交易超时事件
    this.eventEmitter.emit('transaction:timeout', {
      paymentId,
      transactionHash,
      timestamp: Date.now()
    });
  }

  /**
   * 处理确认超时
   */
  private async handleConfirmationTimeout(paymentId: string): Promise<void> {
    this.logger.warn(`支付确认超时: ${paymentId}`);
    
    // 触发确认超时事件
    this.eventEmitter.emit('confirmation:timeout', {
      paymentId,
      timestamp: Date.now()
    });
  }

  /**
   * 处理签名超时
   */
  private async handleSignatureTimeout(paymentId: string): Promise<void> {
    this.logger.warn(`多签名超时: ${paymentId}`);
    
    // 触发签名超时事件
    this.eventEmitter.emit('signature:timeout', {
      paymentId,
      timestamp: Date.now()
    });
  }

  /**
   * 处理支付超时
   */
  private async handlePaymentTimeout(paymentId: string): Promise<void> {
    this.logger.warn(`支付流程超时: ${paymentId}`);
    
    // 触发支付超时事件
    this.eventEmitter.emit('payment:timeout', {
      paymentId,
      timestamp: Date.now()
    });
  }

  /**
   * 触发超时事件
   */
  private emitTimeoutEvent(event: TimeoutEvent): void {
    this.eventEmitter.emit('timeout:triggered', event);
    
    // 触发具体类型的超时事件
    this.eventEmitter.emit(`timeout:${event.type}`, event);
  }

  /**
   * 生成任务ID
   */
  private generateTaskId(type: string, paymentId: string): string {
    return `${type}_${paymentId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 启动清理定时器
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      try {
        this.cleanupExpiredTasks();
      } catch (error) {
        this.logger.error('清理过期任务时发生错误', error);
      }
    }, this.config.cleanupInterval);

    this.logger.debug(`清理定时器已启动，间隔: ${this.config.cleanupInterval}ms`);
  }

  /**
   * 创建简单事件发射器
   */
  private createSimpleEventEmitter(): EventEmitter {
    const events: Map<string, Function[]> = new Map();

    return {
      on: (event: string, callback: Function) => {
        const callbacks = events.get(event) || [];
        callbacks.push(callback);
        events.set(event, callbacks);
      },
      off: (event: string, callback: Function) => {
        const callbacks = events.get(event) || [];
        const index = callbacks.indexOf(callback);
        if (index > -1) {
          callbacks.splice(index, 1);
          events.set(event, callbacks);
        }
      },
      emit: (event: string, data?: any) => {
        const callbacks = events.get(event) || [];
        callbacks.forEach(callback => {
          try {
            callback(data);
          } catch (error) {
            this.logger.error(`事件处理失败: ${event}`, error);
          }
        });
      }
    };
  }

  /**
   * 销毁超时处理器
   */
  destroy(): void {
    this.logger.info('销毁超时处理器');
    
    // 清除所有定时器
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    
    // 清除清理定时器
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    
    // 清除所有任务
    this.tasks.clear();
  }
}
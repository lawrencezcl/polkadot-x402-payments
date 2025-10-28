/**
 * 交易超时和重试机制管理器
 */

import { EventEmitter } from 'events';
import {
  TransactionStatus,
  TransactionState,
  TimeoutConfig,
  RetryConfig,
  RetryPolicy
} from './types.js';

export class TimeoutRetryManager extends EventEmitter {
  private config: {
    timeout: TimeoutConfig;
    retry: RetryConfig;
  };
  private retryPolicies: Map<string, RetryPolicy> = new Map();
  private timeoutTimers: Map<string, NodeJS.Timeout> = new Map();
  private retryTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(timeoutConfig: TimeoutConfig, retryConfig: RetryConfig) {
    super();
    this.config = { timeout: timeoutConfig, retry: retryConfig };
    this.initializeDefaultPolicies();
  }

  /**
   * 初始化默认重试策略
   */
  private initializeDefaultPolicies(): void {
    // 网络错误重试策略
    this.retryPolicies.set('network_error', {
      shouldRetry: (transaction, error) => {
        const errorMessage = error.message.toLowerCase();
        return errorMessage.includes('network') || 
               errorMessage.includes('timeout') ||
               errorMessage.includes('connection');
      },
      getDelay: (retryCount) => {
        return Math.min(
          this.config.retry.baseDelay * Math.pow(this.config.retry.backoffMultiplier, retryCount),
          this.config.retry.maxDelay
        );
      },
      maxRetries: this.config.retry.maxRetries
    });

    // 确认超时重试策略
    this.retryPolicies.set('confirmation_timeout', {
      shouldRetry: (transaction, error) => {
        return error.message.includes('confirmation') && 
               transaction.retryCount < this.config.retry.maxRetries;
      },
      getDelay: (retryCount) => {
        return Math.min(
          this.config.retry.baseDelay * Math.pow(1.5, retryCount),
          this.config.retry.maxDelay
        );
      },
      maxRetries: this.config.retry.maxRetries
    });

    // 区块重组重试策略
    this.retryPolicies.set('block_reorg', {
      shouldRetry: (transaction, error) => {
        return error.message.includes('reorg') || 
               error.message.includes('reverted') &&
               transaction.retryCount < 3; // 区块重组最多重试3次
      },
      getDelay: (retryCount) => {
        return this.config.retry.baseDelay * (retryCount + 1);
      },
      maxRetries: 3
    });
  }

  /**
   * 添加交易到超时监控
   */
  addTransaction(transaction: TransactionStatus): void {
    this.setupTimeout(transaction);
    
    if (this.config.retry.retryableStates.includes(transaction.status)) {
      this.setupRetryMonitoring(transaction);
    }
  }

  /**
   * 更新交易状态
   */
  updateTransaction(transaction: TransactionStatus): void {
    // 清除旧的重试定时器
    this.clearRetryTimer(transaction.id);

    // 如果状态变为最终状态，清除所有定时器
    if ([TransactionState.COMPLETED, TransactionState.FAILED, TransactionState.TIMEOUT].includes(transaction.status)) {
      this.clearTimeoutTimer(transaction.id);
      return;
    }

    // 重新设置超时
    this.setupTimeout(transaction);

    // 如果状态变为可重试状态，设置重试监控
    if (this.config.retry.retryableStates.includes(transaction.status)) {
      this.setupRetryMonitoring(transaction);
    }
  }

  /**
   * 移除交易
   */
  removeTransaction(transactionId: string): void {
    this.clearTimeoutTimer(transactionId);
    this.clearRetryTimer(transactionId);
  }

  /**
   * 设置超时监控
   */
  private setupTimeout(transaction: TransactionStatus): void {
    this.clearTimeoutTimer(transaction.id);

    let timeoutDuration: number;

    switch (transaction.status) {
      case TransactionState.PENDING:
        timeoutDuration = this.config.timeout.transactionTimeout;
        break;
      case TransactionState.CONFIRMING:
        timeoutDuration = this.config.timeout.confirmationTimeout;
        break;
      default:
        return; // 不需要设置超时
    }

    const timeout = setTimeout(() => {
      this.handleTimeout(transaction.id);
    }, timeoutDuration);

    this.timeoutTimers.set(transaction.id, timeout);
  }

  /**
   * 设置重试监控
   */
  private setupRetryMonitoring(transaction: TransactionStatus): void {
    // 检查是否需要立即重试
    if (transaction.retryCount > 0 && transaction.lastRetryTime) {
      const timeSinceLastRetry = Date.now() - transaction.lastRetryTime;
      const delay = this.calculateRetryDelay(transaction.retryCount);

      if (timeSinceLastRetry < delay) {
        // 设置延迟重试
        const retryTimer = setTimeout(() => {
          this.handleRetry(transaction.id);
        }, delay - timeSinceLastRetry);

        this.retryTimers.set(transaction.id, retryTimer);
      } else {
        // 立即重试
        this.handleRetry(transaction.id);
      }
    }
  }

  /**
   * 处理超时
   */
  private handleTimeout(transactionId: string): void {
    const transaction = this.getTransaction(transactionId);
    if (!transaction) return;

    const timeoutTransaction: TransactionStatus = {
      ...transaction,
      status: TransactionState.TIMEOUT,
      error: 'Transaction timeout',
      timeout: Date.now()
    };

    this.emit('transactionTimeout', timeoutTransaction);
    this.clearTimeoutTimer(transactionId);
    this.clearRetryTimer(transactionId);
  }

  /**
   * 处理重试
   */
  private handleRetry(transactionId: string): void {
    const transaction = this.getTransaction(transactionId);
    if (!transaction) return;

    if (transaction.retryCount >= this.config.retry.maxRetries) {
      this.emit('maxRetriesReached', transaction);
      this.clearRetryTimer(transactionId);
      return;
    }

    this.emit('shouldRetry', transaction);
  }

  /**
   * 执行重试
   */
  async retryTransaction(transaction: TransactionStatus, error: Error): Promise<boolean> {
    // 检查是否应该重试
    const shouldRetry = this.shouldRetry(transaction, error);
    if (!shouldRetry) {
      return false;
    }

    // 检查是否超过最大重试次数
    if (transaction.retryCount >= this.config.retry.maxRetries) {
      const failedTransaction: TransactionStatus = {
        ...transaction,
        status: TransactionState.FAILED,
        error: `Max retries reached: ${error.message}`
      };

      this.emit('transactionFailed', failedTransaction);
      return false;
    }

    // 计算延迟并执行重试
    const delay = this.calculateRetryDelay(transaction.retryCount);
    
    const retryTransaction: TransactionStatus = {
      ...transaction,
      retryCount: transaction.retryCount + 1,
      lastRetryTime: Date.now()
    };

    this.emit('transactionRetry', retryTransaction, delay);

    // 设置重试定时器
    const retryTimer = setTimeout(async () => {
      try {
        await this.executeRetry(retryTransaction);
      } catch (error) {
        console.error(`重试执行失败 ${transaction.id}:`, error);
      }
    }, delay);

    this.retryTimers.set(transaction.id, retryTimer);

    return true;
  }

  /**
   * 执行重试逻辑
   */
  private async executeRetry(transaction: TransactionStatus): Promise<void> {
    try {
      this.emit('executeRetry', transaction);
      
      // 这里应该调用实际的重试逻辑
      // 例如重新提交交易、重新确认等
      await new Promise(resolve => setTimeout(resolve, 1000)); // 模拟重试延迟
      
      this.emit('retryExecuted', transaction);
    } catch (error) {
      console.error(`重试执行错误 ${transaction.id}:`, error);
      
      // 如果重试失败，可能需要再次重试或标记为失败
      if (error instanceof Error) {
        await this.retryTransaction(transaction, error);
      }
    }
  }

  /**
   * 检查是否应该重试
   */
  private shouldRetry(transaction: TransactionStatus, error: Error): boolean {
    // 检查状态是否允许重试
    if (!this.config.retry.retryableStates.includes(transaction.status)) {
      return false;
    }

    // 检查是否超过最大重试次数
    if (transaction.retryCount >= this.config.retry.maxRetries) {
      return false;
    }

    // 检查错误类型是否可重试
    for (const [policyName, policy] of this.retryPolicies) {
      if (policy.shouldRetry(transaction, error)) {
        return true;
      }
    }

    return false;
  }

  /**
   * 计算重试延迟
   */
  private calculateRetryDelay(retryCount: number): number {
    // 使用所有策略中最大的延迟
    let maxDelay = this.config.retry.baseDelay;

    for (const policy of this.retryPolicies.values()) {
      const delay = policy.getDelay(retryCount);
      maxDelay = Math.max(maxDelay, delay);
    }

    return Math.min(maxDelay, this.config.retry.maxDelay);
  }

  /**
   * 添加自定义重试策略
   */
  addRetryPolicy(name: string, policy: RetryPolicy): void {
    this.retryPolicies.set(name, policy);
  }

  /**
   * 移除重试策略
   */
  removeRetryPolicy(name: string): void {
    this.retryPolicies.delete(name);
  }

  /**
   * 获取重试策略
   */
  getRetryPolicy(name: string): RetryPolicy | undefined {
    return this.retryPolicies.get(name);
  }

  /**
   * 获取所有重试策略
   */
  getAllRetryPolicies(): Map<string, RetryPolicy> {
    return new Map(this.retryPolicies);
  }

  /**
   * 清除超时定时器
   */
  private clearTimeoutTimer(transactionId: string): void {
    const timer = this.timeoutTimers.get(transactionId);
    if (timer) {
      clearTimeout(timer);
      this.timeoutTimers.delete(transactionId);
    }
  }

  /**
   * 清除重试定时器
   */
  private clearRetryTimer(transactionId: string): void {
    const timer = this.retryTimers.get(transactionId);
    if (timer) {
      clearTimeout(timer);
      this.retryTimers.delete(transactionId);
    }
  }

  /**
   * 获取交易（这里应该从外部传入或通过事件获取）
   */
  private getTransaction(transactionId: string): TransactionStatus | null {
    // 这里应该从交易存储中获取
    // 简化实现，返回null
    return null;
  }

  /**
   * 获取超时统计
   */
  getTimeoutStats(): {
    activeTimeouts: number;
    activeRetries: number;
    totalPolicies: number;
  } {
    return {
      activeTimeouts: this.timeoutTimers.size,
      activeRetries: this.retryTimers.size,
      totalPolicies: this.retryPolicies.size
    };
  }

  /**
   * 清理所有定时器
   */
  cleanup(): void {
    // 清除所有超时定时器
    for (const timer of this.timeoutTimers.values()) {
      clearTimeout(timer);
    }
    this.timeoutTimers.clear();

    // 清除所有重试定时器
    for (const timer of this.retryTimers.values()) {
      clearTimeout(timer);
    }
    this.retryTimers.clear();

    // 清除重试策略
    this.retryPolicies.clear();

    console.log('超时重试管理器已清理');
  }

  /**
   * 获取配置信息
   */
  getConfig(): { timeout: TimeoutConfig; retry: RetryConfig } {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(timeoutConfig?: Partial<TimeoutConfig>, retryConfig?: Partial<RetryConfig>): void {
    if (timeoutConfig) {
      this.config.timeout = { ...this.config.timeout, ...timeoutConfig };
    }
    
    if (retryConfig) {
      this.config.retry = { ...this.config.retry, ...retryConfig };
    }

    this.emit('configUpdated', this.config);
  }
}

/**
 * 指数退避重试策略
 */
export class ExponentialBackoffRetryPolicy implements RetryPolicy {
  constructor(
    private baseDelay: number,
    private maxDelay: number,
    private maxRetries: number,
    private jitter: boolean = true
  ) {}

  shouldRetry(transaction: TransactionStatus, error: Error): boolean {
    return transaction.retryCount < this.maxRetries;
  }

  getDelay(retryCount: number): number {
    const delay = Math.min(
      this.baseDelay * Math.pow(2, retryCount),
      this.maxDelay
    );

    if (this.jitter) {
      // 添加随机抖动，避免雷群效应
      const jitterRange = delay * 0.1;
      return delay + (Math.random() - 0.5) * 2 * jitterRange;
    }

    return delay;
  }

  get maxRetries(): number {
    return this.maxRetries;
  }
}

/**
 * 线性退避重试策略
 */
export class LinearBackoffRetryPolicy implements RetryPolicy {
  constructor(
    private baseDelay: number,
    private increment: number,
    private maxDelay: number,
    private maxRetries: number,
    private jitter: boolean = true
  ) {}

  shouldRetry(transaction: TransactionStatus, error: Error): boolean {
    return transaction.retryCount < this.maxRetries;
  }

  getDelay(retryCount: number): number {
    const delay = Math.min(
      this.baseDelay + (this.increment * retryCount),
      this.maxDelay
    );

    if (this.jitter) {
      const jitterRange = delay * 0.1;
      return delay + (Math.random() - 0.5) * 2 * jitterRange;
    }

    return delay;
  }

  get maxRetries(): number {
    return this.maxRetries;
  }
}

/**
 * 固定延迟重试策略
 */
export class FixedDelayRetryPolicy implements RetryPolicy {
  constructor(
    private delay: number,
    private maxRetries: number,
    private jitter: boolean = false
  ) {}

  shouldRetry(transaction: TransactionStatus, error: Error): boolean {
    return transaction.retryCount < this.maxRetries;
  }

  getDelay(retryCount: number): number {
    if (this.jitter) {
      const jitterRange = this.delay * 0.1;
      return this.delay + (Math.random() - 0.5) * 2 * jitterRange;
    }

    return this.delay;
  }

  get maxRetries(): number {
    return this.maxRetries;
  }
}
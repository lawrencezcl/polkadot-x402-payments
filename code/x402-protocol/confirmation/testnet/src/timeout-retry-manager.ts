/**
 * 确认超时和重试策略管理器
 * 处理支付确认的超时、重试和失败恢复机制
 */

import { ConfigManager } from '../config/confirmation-config';
import { Logger } from '../utils/logger';

export interface TimeoutConfig {
  initialDelay: number;
  maxDelay: number;
  maxRetries: number;
  backoffMultiplier: number;
  jitter: boolean;
  timeout: number;
}

export interface RetryStrategy {
  type: 'fixed' | 'exponential' | 'linear' | 'custom';
  params?: Record<string, any>;
}

export interface TimeoutTask {
  id: string;
  type: 'confirmation' | 'verification' | 'notification';
  paymentId: string;
  transactionHash: string;
  network: string;
  scheduledAt: number;
  timeoutAt: number;
  retryCount: number;
  maxRetries: number;
  strategy: RetryStrategy;
  callback: (task: TimeoutTask) => Promise<void>;
  context?: any;
}

export interface TimeoutResult {
  taskId: string;
  success: boolean;
  retryCount: number;
  finalDelay: number;
  error?: string;
  timestamp: number;
}

export class TimeoutRetryManager {
  private config: ConfigManager;
  private logger: Logger;
  private tasks: Map<string, TimeoutTask> = new Map();
  private timeouts: Map<string, NodeJS.Timeout> = new Map();
  private retryStats: Map<string, {
    attempts: number;
    successes: number;
    failures: number;
    totalDelay: number;
  }> = new Map();

  constructor(config: ConfigManager) {
    this.config = config;
    this.logger = new Logger('TimeoutRetryManager');
    this.startCleanupScheduler();
  }

  /**
   * 安排超时任务
   */
  public scheduleTimeoutTask(task: Omit<TimeoutTask, 'scheduledAt' | 'timeoutAt' | 'retryCount'>): string {
    const timeoutConfig = this.config.getConfig().timeout;
    const now = Date.now();
    
    const fullTask: TimeoutTask = {
      ...task,
      scheduledAt: now,
      timeoutAt: now + timeoutConfig.initialDelay,
      retryCount: 0
    };

    this.tasks.set(task.id, fullTask);
    this.scheduleTaskTimeout(task.id);

    this.logger.debug(`Scheduled timeout task ${task.id} for payment ${task.paymentId}`);
    return task.id;
  }

  /**
   * 安排任务超时
   */
  private scheduleTaskTimeout(taskId: string): void {
    const task = this.tasks.get(taskId);
    if (!task) return;

    const delay = task.timeoutAt - Date.now();
    
    if (delay <= 0) {
      // 立即执行
      this.executeTask(task);
      return;
    }

    const timeout = setTimeout(() => {
      this.executeTask(task);
    }, delay);

    this.timeouts.set(taskId, timeout);
  }

  /**
   * 执行任务
   */
  private async executeTask(task: TimeoutTask): void {
    try {
      this.logger.debug(`Executing timeout task ${task.id} (attempt ${task.retryCount + 1})`);
      
      // 清理超时定时器
      const timeout = this.timeouts.get(task.id);
      if (timeout) {
        clearTimeout(timeout);
        this.timeouts.delete(task.id);
      }

      // 执行任务回调
      await task.callback(task);

      // 任务成功，更新统计
      this.updateRetryStats(task.id, true, 0);

      this.logger.info(`Timeout task ${task.id} completed successfully`);
      
      // 清理任务
      this.tasks.delete(task.id);
      
    } catch (error) {
      this.logger.error(`Timeout task ${task.id} failed:`, error);
      
      // 更新统计
      const finalDelay = this.calculateNextDelay(task);
      this.updateRetryStats(task.id, false, finalDelay);

      // 检查是否需要重试
      if (task.retryCount < task.maxRetries) {
        task.retryCount++;
        task.timeoutAt = Date.now() + finalDelay;
        
        this.logger.info(`Retrying task ${task.id} in ${finalDelay}ms (attempt ${task.retryCount + 1})`);
        this.scheduleTaskTimeout(task.id);
      } else {
        this.logger.error(`Task ${task.id} exceeded max retries, giving up`);
        this.tasks.delete(task.id);
      }
    }
  }

  /**
   * 计算下次重试延迟
   */
  private calculateNextDelay(task: TimeoutTask): number {
    const config = this.config.getConfig().timeout;
    const { type, strategy } = task;

    switch (strategy.type) {
      case 'fixed':
        return strategy.params?.delay || config.initialDelay;
      
      case 'exponential':
        const baseDelay = config.initialDelay;
        const multiplier = config.backoffMultiplier;
        const exponentialDelay = baseDelay * Math.pow(multiplier, task.retryCount);
        return Math.min(exponentialDelay, config.maxDelay);
      
      case 'linear':
        const linearDelay = config.initialDelay + (strategy.params?.increment || 1000) * task.retryCount;
        return Math.min(linearDelay, config.maxDelay);
      
      case 'custom':
        return strategy.params?.delay || config.initialDelay;
      
      default:
        return config.initialDelay;
    }
  }

  /**
   * 更新重试统计
   */
  private updateRetryStats(taskId: string, success: boolean, delay: number): void {
    const stats = this.retryStats.get(taskId) || {
      attempts: 0,
      successes: 0,
      failures: 0,
      totalDelay: 0
    };

    stats.attempts++;
    if (success) {
      stats.successes++;
    } else {
      stats.failures++;
    }
    stats.totalDelay += delay;

    this.retryStats.set(taskId, stats);
  }

  /**
   * 取消超时任务
   */
  public cancelTimeoutTask(taskId: string): boolean {
    const task = this.tasks.get(taskId);
    if (!task) return false;

    // 清理超时定时器
    const timeout = this.timeouts.get(taskId);
    if (timeout) {
      clearTimeout(timeout);
      this.timeouts.delete(taskId);
    }

    this.tasks.delete(taskId);
    this.logger.info(`Cancelled timeout task ${taskId}`);
    return true;
  }

  /**
   * 获取任务状态
   */
  public getTaskStatus(taskId: string): TimeoutTask | null {
    return this.tasks.get(taskId) || null;
  }

  /**
   * 获取所有任务
   */
  public getAllTasks(): TimeoutTask[] {
    return Array.from(this.tasks.values());
  }

  /**
   * 获取重试统计
   */
  public getRetryStats(taskId: string): {
    attempts: number;
    successes: number;
    failures: number;
    successRate: number;
    averageDelay: number;
  } | null {
    const stats = this.retryStats.get(taskId);
    if (!stats) return null;

    return {
      attempts: stats.attempts,
      successes: stats.successes,
      failures: stats.failures,
      successRate: stats.attempts > 0 ? stats.successes / stats.attempts : 0,
      averageDelay: stats.attempts > 0 ? stats.totalDelay / stats.attempts : 0
    };
  }

  /**
   * 获取所有重试统计
   */
  public getAllRetryStats(): Record<string, ReturnType<TimeoutRetryManager['getRetryStats']>> {
    const allStats: Record<string, ReturnType<TimeoutRetryManager['getRetryStats']>> = {};
    
    for (const taskId of this.retryStats.keys()) {
      allStats[taskId] = this.getRetryStats(taskId);
    }
    
    return allStats;
  }

  /**
   * 清理过期任务
   */
  public cleanupExpiredTasks(maxAge: number = 3600000): void { // 默认1小时
    const now = Date.now();
    const expiredTasks: string[] = [];

    for (const [id, task] of this.tasks) {
      if (now - task.scheduledAt > maxAge) {
        expiredTasks.push(id);
      }
    }

    for (const id of expiredTasks) {
      this.cancelTimeoutTask(id);
      this.logger.info(`Cleaned up expired task ${id}`);
    }
  }

  /**
   * 启动清理调度器
   */
  private startCleanupScheduler(): void {
    // 每5分钟清理一次过期任务
    setInterval(() => {
      this.cleanupExpiredTasks();
    }, 300000);
  }

  /**
   * 获取性能指标
   */
  public getPerformanceMetrics(): {
    activeTasks: number;
    totalAttempts: number;
    totalSuccesses: number;
    totalFailures: number;
    overallSuccessRate: number;
    averageDelay: number;
  } {
    const activeTasks = this.tasks.size;
    let totalAttempts = 0;
    let totalSuccesses = 0;
    let totalFailures = 0;
    let totalDelay = 0;

    for (const stats of this.retryStats.values()) {
      totalAttempts += stats.attempts;
      totalSuccesses += stats.successes;
      totalFailures += stats.failures;
      totalDelay += stats.totalDelay;
    }

    return {
      activeTasks,
      totalAttempts,
      totalSuccesses,
      totalFailures,
      overallSuccessRate: totalAttempts > 0 ? totalSuccesses / totalAttempts : 0,
      averageDelay: totalAttempts > 0 ? totalDelay / totalAttempts : 0
    };
  }

  /**
   * 重置统计
   */
  public resetStats(): void {
    this.retryStats.clear();
    this.logger.info('Retry statistics reset');
  }

  /**
   * 批量取消任务
   */
  public cancelTasksByPaymentId(paymentId: string): number {
    let cancelledCount = 0;
    const tasksToCancel: string[] = [];

    for (const [id, task] of this.tasks) {
      if (task.paymentId === paymentId) {
        tasksToCancel.push(id);
      }
    }

    for (const id of tasksToCancel) {
      if (this.cancelTimeoutTask(id)) {
        cancelledCount++;
      }
    }

    this.logger.info(`Cancelled ${cancelledCount} tasks for payment ${paymentId}`);
    return cancelledCount;
  }

  /**
   * 清理所有资源
   */
  public cleanup(): void {
    // 清理所有超时定时器
    for (const timeout of this.timeouts.values()) {
      clearTimeout(timeout);
    }
    this.timeouts.clear();

    // 清理所有任务
    this.tasks.clear();

    // 重置统计
    this.retryStats.clear();

    this.logger.info('TimeoutRetryManager cleanup completed');
  }
}
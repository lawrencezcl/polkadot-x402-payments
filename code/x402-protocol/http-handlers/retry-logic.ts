/**
 * 支付重试逻辑
 * 处理支付失败后的重试机制
 */

import { RetryConfig } from './types.js';

interface RetryState {
  attempts: number;
  lastAttempt: number;
  backoffDelay: number;
  totalDelay: number;
}

export class PaymentRetryLogic {
  private config: RetryConfig;
  private retryStates: Map<string, RetryState> = new Map();
  private readonly MAX_STATE_AGE = 24 * 60 * 60 * 1000; // 24小时

  constructor(config: RetryConfig) {
    this.config = config;
  }

  /**
   * 检查是否应该重试
   */
  shouldRetry(request: any, reason?: string): boolean {
    const requestId = this.getRequestId(request);
    const state = this.getRetryState(requestId);
    
    // 检查重试条件
    if (!this.config.retryCondition) {
      return this.shouldRetryBasedOnAttempts(state);
    }
    
    // 自定义重试条件
    const customCondition = this.config.retryCondition(new Error(reason || 'Unknown error'));
    return customCondition && this.shouldRetryBasedOnAttempts(state);
  }

  /**
   * 获取重试延迟时间（秒）
   */
  getRetryDelay(request: any): number {
    const requestId = this.getRequestId(request);
    const state = this.getRetryState(requestId);
    
    // 更新重试状态
    state.attempts++;
    state.lastAttempt = Date.now();
    state.backoffDelay = this.calculateBackoffDelay(state.attempts);
    state.totalDelay += state.backoffDelay;
    
    // 保存状态
    this.retryStates.set(requestId, state);
    
    return Math.ceil(state.backoffDelay / 1000);
  }

  /**
   * 计算退避延迟
   */
  private calculateBackoffDelay(attempts: number): number {
    const exponentialDelay = this.config.initialDelay * 
      Math.pow(this.config.backoffMultiplier, attempts - 1);
    
    const jitter = this.generateJitter(exponentialDelay);
    const delay = Math.min(exponentialDelay + jitter, this.config.maxDelay);
    
    return delay;
  }

  /**
   * 生成抖动值
   */
  private generateJitter(baseDelay: number): number {
    // 全抖动算法
    return Math.random() * baseDelay;
  }

  /**
   * 检查是否应该基于尝试次数重试
   */
  private shouldRetryBasedOnAttempts(state: RetryState): boolean {
    return state.attempts < this.config.maxRetries;
  }

  /**
   * 获取请求ID
   */
  private getRequestId(request: any): string {
    // 使用多个属性组合生成唯一ID
    const components = [
      request.ip || request.connection?.remoteAddress || 'unknown',
      request.headers['user-agent'] || 'unknown',
      request.url || 'unknown',
      request.method || 'unknown'
    ];
    
    return Buffer.from(components.join('|')).toString('base64');
  }

  /**
   * 获取重试状态
   */
  private getRetryState(requestId: string): RetryState {
    const existing = this.retryStates.get(requestId);
    
    if (existing) {
      // 检查状态是否过期
      if (Date.now() - existing.lastAttempt > this.MAX_STATE_AGE) {
        this.retryStates.delete(requestId);
        return this.createInitialState();
      }
      return existing;
    }
    
    return this.createInitialState();
  }

  /**
   * 创建初始状态
   */
  private createInitialState(): RetryState {
    return {
      attempts: 0,
      lastAttempt: 0,
      backoffDelay: 0,
      totalDelay: 0
    };
  }

  /**
   * 重置重试状态
   */
  resetRetryState(request: any): void {
    const requestId = this.getRequestId(request);
    this.retryStates.delete(requestId);
  }

  /**
   * 获取特定请求的重试信息
   */
  getRetryInfo(request: any): {
    attempts: number;
    nextRetryDelay: number;
    canRetry: boolean;
    totalDelay: number;
  } {
    const requestId = this.getRequestId(request);
    const state = this.getRetryState(requestId);
    
    return {
      attempts: state.attempts,
      nextRetryDelay: state.attempts > 0 ? 
        Math.ceil(this.calculateBackoffDelay(state.attempts + 1) / 1000) : 0,
      canRetry: this.shouldRetryBasedOnAttempts(state),
      totalDelay: Math.ceil(state.totalDelay / 1000)
    };
  }

  /**
   * 批量清理过期的重试状态
   */
  cleanup(): void {
    const now = Date.now();
    for (const [requestId, state] of this.retryStates.entries()) {
      if (now - state.lastAttempt > this.MAX_STATE_AGE) {
        this.retryStates.delete(requestId);
      }
    }
  }

  /**
   * 获取统计信息
   */
  getStats(): {
    totalStates: number;
    activeStates: number;
    config: RetryConfig;
  } {
    const now = Date.now();
    let activeStates = 0;
    
    for (const state of this.retryStates.values()) {
      if (now - state.lastAttempt <= this.MAX_STATE_AGE) {
        activeStates++;
      }
    }
    
    return {
      totalStates: this.retryStates.size,
      activeStates,
      config: this.config
    };
  }

  /**
   * 更新重试配置
   */
  updateConfig(newConfig: Partial<RetryConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * 模拟重试延迟（用于测试）
   */
  async simulateRetryDelay(request: any): Promise<void> {
    const delay = this.getRetryDelay(request);
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  /**
   * 检查是否应该使用指数退避
   */
  shouldUseExponentialBackoff(attempts: number): boolean {
    return attempts > 1;
  }

  /**
   * 计算总的最大重试时间
   */
  getMaxTotalRetryTime(): number {
    let totalTime = 0;
    for (let i = 1; i <= this.config.maxRetries; i++) {
      totalTime += this.config.initialDelay * Math.pow(this.config.backoffMultiplier, i - 1);
    }
    return Math.min(totalTime, this.config.maxRetries * this.config.maxDelay);
  }

  /**
   * 检查重试是否会导致超时
   */
  wouldExceedTimeout(request: any, timeoutMs: number): boolean {
    const retryInfo = this.getRetryInfo(request);
    const maxTotalTime = this.getMaxTotalRetryTime();
    
    return maxTotalTime > timeoutMs;
  }

  /**
   * 获取建议的超时时间
   */
  getSuggestedTimeout(): number {
    const maxRetryTime = this.getMaxTotalRetryTime();
    const additionalBuffer = 5000; // 5秒缓冲
    
    return Math.ceil(maxRetryTime + additionalBuffer);
  }
}

export default PaymentRetryLogic;
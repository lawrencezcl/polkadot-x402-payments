/**
 * 跨链性能优化器 - 负责性能优化和容错处理
 * 提供批量处理、缓存、重试机制等功能
 */

import { EventEmitter } from 'events';

export interface PerformanceConfig {
  batchSize: number;
  retryAttempts: number;
  timeoutMs: number;
  cacheSize: number;
  concurrencyLimit: number;
  circuitBreaker: {
    enabled: boolean;
    failureThreshold: number;
    resetTimeout: number;
  };
  rateLimit: {
    enabled: boolean;
    maxRequests: number;
    windowMs: number;
  };
}

export interface PerformanceMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  throughput: number;
  cacheHitRate: number;
  errorRate: number;
  lastUpdated: number;
}

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
  accessCount: number;
}

export interface BatchRequest<T> {
  id: string;
  data: T;
  timestamp: number;
  retries: number;
  priority: 'low' | 'medium' | 'high';
}

export interface CircuitBreakerState {
  state: 'closed' | 'open' | 'half-open';
  failureCount: number;
  lastFailureTime: number;
  nextAttempt: number;
}

export class PerformanceOptimizer extends EventEmitter {
  private config: PerformanceConfig;
  private metrics: PerformanceMetrics;
  private cache: Map<string, CacheEntry<any>> = new Map();
  private batchQueue: BatchRequest<any>[] = [];
  private processingBatches: boolean = false;
  private circuitBreaker: CircuitBreakerState;
  private rateLimiter: RateLimiter;
  private requestStats: Map<string, { count: number; totalTime: number; lastRequest: number }> = new Map();

  constructor(config: PerformanceConfig) {
    super();
    this.config = config;
    this.metrics = this.initializeMetrics();
    this.circuitBreaker = this.initializeCircuitBreaker();
    this.rateLimiter = new RateLimiter(config.rateLimit);
    
    // 启动批处理
    this.startBatchProcessing();
    
    // 启动缓存清理
    this.startCacheCleanup();
    
    // 启动指标更新
    this.startMetricsUpdate();
  }

  private initializeMetrics(): PerformanceMetrics {
    return {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      throughput: 0,
      cacheHitRate: 0,
      errorRate: 0,
      lastUpdated: Date.now()
    };
  }

  private initializeCircuitBreaker(): CircuitBreakerState {
    return {
      state: 'closed',
      failureCount: 0,
      lastFailureTime: 0,
      nextAttempt: 0
    };
  }

  /**
   * 执行优化的请求
   */
  async executeOptimized<T, R>(
    key: string,
    operation: () => Promise<R>,
    options?: {
      cache?: boolean;
      cacheTtl?: number;
      batch?: boolean;
      priority?: 'low' | 'medium' | 'high';
      timeout?: number;
    }
  ): Promise<R> {
    const startTime = Date.now();
    const requestId = this.generateRequestId();

    try {
      // 检查熔断器状态
      if (this.config.circuitBreaker.enabled && !this.checkCircuitBreaker()) {
        throw new Error('熔断器开启，操作被拒绝');
      }

      // 检查速率限制
      if (this.config.rateLimit.enabled && !this.rateLimiter.checkLimit(requestId)) {
        throw new Error('超出速率限制');
      }

      // 检查缓存
      if (options?.cache !== false) {
        const cached = this.getFromCache(key);
        if (cached) {
          this.updateMetrics('cache_hit', Date.now() - startTime);
          return cached;
        }
      }

      // 批处理选项
      if (options?.batch) {
        return await this.addToBatch(key, operation, options);
      }

      // 执行操作
      const result = await this.executeWithRetry(operation, options?.timeout || this.config.timeoutMs);

      // 缓存结果
      if (options?.cache !== false) {
        this.setCache(key, result, options?.cacheTtl || 300000); // 默认5分钟
      }

      // 更新指标
      this.updateMetrics('success', Date.now() - startTime);

      // 重置熔断器
      this.resetCircuitBreaker();

      return result;
    } catch (error) {
      // 更新熔断器
      this.updateCircuitBreaker();
      
      // 更新指标
      this.updateMetrics('failure', Date.now() - startTime);
      
      // 触发错误事件
      this.emit('error', { requestId, error, key });
      
      throw error;
    }
  }

  /**
   * 批量处理
   */
  private async addToBatch<T, R>(key: string, operation: () => Promise<R>, options: any): Promise<R> {
    return new Promise((resolve, reject) => {
      const batchRequest: BatchRequest<() => Promise<R>> = {
        id: key,
        data: operation,
        timestamp: Date.now(),
        retries: 0,
        priority: options.priority || 'medium'
      };

      this.batchQueue.push(batchRequest);

      // 等待批处理完成
      this.once(`batch_complete_${key}`, (result) => {
        resolve(result);
      });

      this.once(`batch_error_${key}`, (error) => {
        reject(error);
      });
    });
  }

  /**
   * 启动批处理
   */
  private startBatchProcessing(): void {
    setInterval(async () => {
      if (this.processingBatches || this.batchQueue.length === 0) {
        return;
      }

      this.processingBatches = true;

      try {
        // 按优先级排序
        this.batchQueue.sort((a, b) => {
          const priorityOrder = { high: 3, medium: 2, low: 1 };
          return priorityOrder[b.priority] - priorityOrder[a.priority];
        });

        // 处理批次
        const batch = this.batchQueue.splice(0, this.config.batchSize);
        await this.processBatch(batch);
      } catch (error) {
        console.error('批处理失败:', error);
      } finally {
        this.processingBatches = false;
      }
    }, 100); // 每100ms检查一次批次
  }

  /**
   * 处理批次
   */
  private async processBatch(batch: BatchRequest<any>[]): Promise<void> {
    const results: Map<string, any> = new Map();
    const errors: Map<string, Error> = new Map();

    // 并行处理批次中的请求
    const promises = batch.map(async (request) => {
      try {
        const result = await request.data();
        results.set(request.id, result);
        
        // 触发成功事件
        this.emit(`batch_complete_${request.id}`, result);
      } catch (error) {
        errors.set(request.id, error);
        
        // 触发错误事件
        this.emit(`batch_error_${request.id}`, error);
      }
    });

    await Promise.allSettled(promises);
  }

  /**
   * 带重试的执行
   */
  private async executeWithRetry<T>(operation: () => Promise<T>, timeout: number): Promise<T> {
    let lastError: Error;

    for (let attempt = 0; attempt <= this.config.retryAttempts; attempt++) {
      try {
        // 设置超时
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('操作超时')), timeout);
        });

        const result = await Promise.race([operation(), timeoutPromise]);
        return result;
      } catch (error) {
        lastError = error as Error;
        
        if (attempt < this.config.retryAttempts) {
          // 指数退避
          const delay = Math.min(1000 * Math.pow(2, attempt), 10000);
          await this.sleep(delay);
        }
      }
    }

    throw lastError!;
  }

  /**
   * 缓存管理
   */
  private getFromCache<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    // 检查TTL
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return null;
    }

    // 更新访问统计
    entry.accessCount++;
    return entry.data;
  }

  private setCache<T>(key: string, data: T, ttl: number): void {
    // 检查缓存大小限制
    if (this.cache.size >= this.config.cacheSize) {
      this.evictCache();
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
      accessCount: 1
    });
  }

  private evictCache(): void {
    // LRU策略：删除最少访问的条目
    let oldestKey = '';
    let oldestAccess = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.accessCount < oldestAccess) {
        oldestKey = key;
        oldestAccess = entry.accessCount;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  /**
   * 启动缓存清理
   */
  private startCacheCleanup(): void {
    setInterval(() => {
      const now = Date.now();
      for (const [key, entry] of this.cache.entries()) {
        if (now - entry.timestamp > entry.ttl) {
          this.cache.delete(key);
        }
      }
    }, 60000); // 每分钟清理一次
  }

  /**
   * 熔断器检查
   */
  private checkCircuitBreaker(): boolean {
    const now = Date.now();

    switch (this.circuitBreaker.state) {
      case 'closed':
        return true;
      
      case 'open':
        if (now >= this.circuitBreaker.nextAttempt) {
          this.circuitBreaker.state = 'half-open';
          return true;
        }
        return false;
      
      case 'half-open':
        return true;
      
      default:
        return false;
    }
  }

  /**
   * 更新熔断器
   */
  private updateCircuitBreaker(): void {
    this.circuitBreaker.failureCount++;
    this.circuitBreaker.lastFailureTime = Date.now();

    if (this.circuitBreaker.failureCount >= this.config.circuitBreaker.failureThreshold) {
      this.circuitBreaker.state = 'open';
      this.circuitBreaker.nextAttempt = Date.now() + this.config.circuitBreaker.resetTimeout;
    }
  }

  /**
   * 重置熔断器
   */
  private resetCircuitBreaker(): void {
    this.circuitBreaker.failureCount = 0;
    this.circuitBreaker.state = 'closed';
  }

  /**
   * 更新指标
   */
  private updateMetrics(type: 'success' | 'failure' | 'cache_hit', responseTime: number): void {
    this.metrics.totalRequests++;
    
    if (type === 'success') {
      this.metrics.successfulRequests++;
    } else if (type === 'failure') {
      this.metrics.failedRequests++;
    }

    // 更新平均响应时间
    const currentAvg = this.metrics.averageResponseTime;
    const newAvg = (currentAvg * (this.metrics.totalRequests - 1) + responseTime) / this.metrics.totalRequests;
    this.metrics.averageResponseTime = Math.round(newAvg);

    // 更新错误率
    this.metrics.errorRate = this.metrics.failedRequests / this.metrics.totalRequests;

    // 更新缓存命中率
    const cacheHits = this.getCacheHitCount();
    this.metrics.cacheHitRate = cacheHits / this.metrics.totalRequests;

    // 更新吞吐量（每分钟请求数）
    this.updateThroughput();

    this.metrics.lastUpdated = Date.now();
  }

  private getCacheHitCount(): number {
    let totalAccess = 0;
    for (const entry of this.cache.values()) {
      totalAccess += entry.accessCount;
    }
    return totalAccess;
  }

  private updateThroughput(): void {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    
    let recentRequests = 0;
    for (const [key, stats] of this.requestStats.entries()) {
      if (stats.lastRequest > oneMinuteAgo) {
        recentRequests += stats.count;
      }
    }
    
    this.metrics.throughput = recentRequests;
  }

  /**
   * 启动指标更新
   */
  private startMetricsUpdate(): void {
    setInterval(() => {
      this.updateThroughput();
    }, 10000); // 每10秒更新一次吞吐量
  }

  /**
   * 获取性能指标
   */
  getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  /**
   * 获取详细指标
   */
  getDetailedMetrics(): any {
    return {
      ...this.metrics,
      cache: {
        size: this.cache.size,
        maxSize: this.config.cacheSize,
        hitRate: this.metrics.cacheHitRate
      },
      batch: {
        queueSize: this.batchQueue.length,
        processing: this.processingBatches
      },
      circuitBreaker: { ...this.circuitBreaker },
      rateLimiter: this.rateLimiter.getStatus()
    };
  }

  /**
   * 重置指标
   */
  resetMetrics(): void {
    this.metrics = this.initializeMetrics();
    this.requestStats.clear();
    console.log('性能指标已重置');
  }

  /**
   * 预热缓存
   */
  async warmupCache(keys: string[], loader: (key: string) => Promise<any>): Promise<void> {
    console.log(`开始预热缓存，${keys.length} 个键`);
    
    const loadPromises = keys.map(async (key) => {
      try {
        const data = await loader(key);
        this.setCache(key, data, 600000); // 10分钟TTL
      } catch (error) {
        console.error(`预热缓存键 ${key} 失败:`, error);
      }
    });

    await Promise.allSettled(loadPromises);
    console.log('缓存预热完成');
  }

  /**
   * 清理所有缓存
   */
  clearCache(): void {
    this.cache.clear();
    console.log('缓存已清理');
  }

  /**
   * 获取缓存统计
   */
  getCacheStats(): any {
    const stats = {
      size: this.cache.size,
      maxSize: this.config.cacheSize,
      hitRate: this.metrics.cacheHitRate,
      entries: [] as any[]
    };

    for (const [key, entry] of this.cache.entries()) {
      stats.entries.push({
        key,
        age: Date.now() - entry.timestamp,
        ttl: entry.ttl,
        accessCount: entry.accessCount
      });
    }

    return stats;
  }

  /**
   * 优化配置
   */
  updateConfig(newConfig: Partial<PerformanceConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('性能配置已更新');
  }

  /**
   * 工具方法
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.stopBatchProcessing();
    this.clearCache();
    this.resetMetrics();
    this.removeAllListeners();
    console.log('性能优化器已清理');
  }

  private stopBatchProcessing(): void {
    this.batchQueue = [];
    this.processingBatches = false;
  }
}

/**
 * 速率限制器
 */
class RateLimiter {
  private config: PerformanceConfig['rateLimit'];
  private requests: Map<string, number[]> = new Map();

  constructor(config: PerformanceConfig['rateLimit']) {
    this.config = config;
  }

  checkLimit(key: string): boolean {
    if (!this.config.enabled) return true;

    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    if (!this.requests.has(key)) {
      this.requests.set(key, []);
    }

    const requestTimes = this.requests.get(key)!;

    // 清理过期的请求记录
    const validRequests = requestTimes.filter(time => time > windowStart);
    this.requests.set(key, validRequests);

    // 检查是否超出限制
    if (validRequests.length >= this.config.maxRequests) {
      return false;
    }

    // 记录当前请求
    validRequests.push(now);
    return true;
  }

  getStatus(): any {
    return {
      enabled: this.config.enabled,
      maxRequests: this.config.maxRequests,
      windowMs: this.config.windowMs,
      activeKeys: this.requests.size
    };
  }
}
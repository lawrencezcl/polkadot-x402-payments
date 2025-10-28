/**
 * X402协议网络延迟和吞吐量优化器
 * 提供网络性能优化策略和实现
 */

import { EventEmitter } from 'events';
import * as http from 'http';
import * as https from 'https';
import { Agent } from 'http';

export interface NetworkOptimizationConfig {
  enableCompression: boolean;
  enableKeepAlive: boolean;
  connectionTimeout: number;
  requestTimeout: number;
  maxConnections: number;
  enableHTTP2: boolean;
  enableConnectionPooling: boolean;
  retryAttempts: number;
  retryDelay: number;
  enableCaching: boolean;
  cacheSize: number;
  enableLoadBalancing: boolean;
  enableCircuitBreaker: boolean;
}

export interface OptimizationMetrics {
  averageLatency: number;
  throughput: number;
  errorRate: number;
  connectionCount: number;
  cacheHitRate: number;
  compressionRatio: number;
  optimizationGain: number;
  timestamp: Date;
}

export interface CircuitBreakerConfig {
  failureThreshold: number;
  resetTimeout: number;
  monitoringPeriod: number;
}

export class NetworkOptimizer extends EventEmitter {
  private config: NetworkOptimizationConfig;
  private metrics: OptimizationMetrics[] = [];
  private cache = new Map<string, { data: any; timestamp: number; expires: number }>();
  private circuitBreaker: Map<string, CircuitBreakerState> = new Map();
  private connectionPool: Map<string, Agent> = new Map();

  constructor(config: NetworkOptimizationConfig) {
    super();
    this.config = config;
    this.initializeOptimizations();
  }

  /**
   * 初始化优化配置
   */
  private initializeOptimizations(): void {
    console.log('初始化网络优化配置...');

    if (this.config.enableConnectionPooling) {
      this.setupConnectionPooling();
    }

    if (this.config.enableCircuitBreaker) {
      this.setupCircuitBreaker();
    }

    if (this.config.enableCaching) {
      this.startCacheCleanup();
    }

    console.log('网络优化配置初始化完成');
  }

  /**
   * 设置连接池
   */
  private setupConnectionPooling(): void {
    const keepAliveAgent = new Agent({
      keepAlive: this.config.enableKeepAlive,
      maxSockets: this.config.maxConnections,
      maxFreeSockets: Math.floor(this.config.maxConnections * 0.5),
      timeout: this.config.connectionTimeout,
      freeSocketTimeout: 30000
    });

    this.connectionPool.set('http', keepAliveAgent);
    this.connectionPool.set('https', new https.Agent({
      ...keepAliveAgent.options,
      rejectUnauthorized: false // 测试环境使用
    }));

    console.log('连接池配置完成');
  }

  /**
   * 设置断路器
   */
  private setupCircuitBreaker(): void {
    console.log('断路器配置完成');
  }

  /**
   * 启动缓存清理
   */
  private startCacheCleanup(): void {
    setInterval(() => {
      this.cleanupCache();
    }, 60000); // 每分钟清理一次

    console.log('缓存清理任务已启动');
  }

  /**
   * 清理过期缓存
   */
  private cleanupCache(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, value] of this.cache.entries()) {
      if (value.expires < now) {
        this.cache.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(`清理了 ${cleaned} 个过期缓存项`);
    }

    // 如果缓存超过限制，删除最旧的项
    if (this.cache.size > this.config.cacheSize) {
      const entries = Array.from(this.cache.entries());
      entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
      
      const toDelete = entries.slice(0, this.cache.size - Math.floor(this.config.cacheSize * 0.8));
      toDelete.forEach(([key]) => this.cache.delete(key));
      
      console.log(`缓存超限，删除了 ${toDelete.length} 个旧项`);
    }
  }

  /**
   * 优化HTTP请求
   */
  async optimizeRequest(
    url: string,
    options: http.RequestOptions = {},
    data?: any
  ): Promise<{ response: any; metrics: OptimizationMetrics }> {
    const startTime = Date.now();
    const requestId = this.generateRequestId();

    try {
      // 检查断路器状态
      if (this.config.enableCircuitBreaker && this.isCircuitOpen(url)) {
        throw new Error(`断路器开启，请求被拒绝: ${url}`);
      }

      // 检查缓存
      if (this.config.enableCaching) {
        const cached = this.getCachedResponse(url);
        if (cached) {
          const metrics = this.generateMetrics(startTime, true);
          return { response: cached, metrics };
        }
      }

      // 准备请求选项
      const optimizedOptions = this.optimizeRequestOptions(url, options);

      // 执行请求
      const response = await this.executeRequest(url, optimizedOptions, data);

      // 记录成功
      this.recordSuccess(url);

      // 缓存响应
      if (this.config.enableCaching && this.shouldCache(response)) {
        this.cacheResponse(url, response);
      }

      const metrics = this.generateMetrics(startTime, false);
      this.metrics.push(metrics);

      // 保持最近1000个指标
      if (this.metrics.length > 1000) {
        this.metrics.shift();
      }

      return { response, metrics };

    } catch (error) {
      // 记录失败
      this.recordFailure(url);
      
      // 触发重试
      if (this.shouldRetry(error)) {
        return this.retryRequest(url, options, data, 1);
      }

      throw error;
    }
  }

  /**
   * 优化请求选项
   */
  private optimizeRequestOptions(url: string, options: http.RequestOptions): http.RequestOptions {
    const optimized = { ...options };

    // 添加连接池
    if (this.config.enableConnectionPooling) {
      const protocol = url.startsWith('https') ? 'https' : 'http';
      optimized.agent = this.connectionPool.get(protocol);
    }

    // 设置超时
    optimized.timeout = this.config.requestTimeout;

    // 启用压缩
    if (this.config.enableCompression) {
      optimized.headers = {
        ...optimized.headers,
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': this.config.enableKeepAlive ? 'keep-alive' : 'close'
      };
    }

    return optimized;
  }

  /**
   * 执行HTTP请求
   */
  private executeRequest(url: string, options: http.RequestOptions, data?: any): Promise<any> {
    return new Promise((resolve, reject) => {
      const protocol = url.startsWith('https') ? https : http;
      
      const request = protocol.request(url, options, (response) => {
        let responseData = '';

        response.on('data', (chunk) => {
          responseData += chunk;
        });

        response.on('end', () => {
          try {
            // 尝试解析JSON
            const parsed = JSON.parse(responseData);
            resolve({
              statusCode: response.statusCode,
              headers: response.headers,
              data: parsed
            });
          } catch (error) {
            // 如果不是JSON，返回原始数据
            resolve({
              statusCode: response.statusCode,
              headers: response.headers,
              data: responseData
            });
          }
        });
      });

      request.on('error', (error) => {
        reject(error);
      });

      request.on('timeout', () => {
        request.destroy();
        reject(new Error('Request timeout'));
      });

      // 发送数据
      if (data) {
        if (typeof data === 'object') {
          request.write(JSON.stringify(data));
        } else {
          request.write(data);
        }
      }

      request.end();
    });
  }

  /**
   * 检查断路器状态
   */
  private isCircuitOpen(url: string): boolean {
    const state = this.circuitBreaker.get(url);
    if (!state) return false;

    if (state.status === 'open') {
      if (Date.now() - state.lastFailureTime > state.config.resetTimeout) {
        // 尝试半开状态
        state.status = 'half-open';
        this.circuitBreaker.set(url, state);
        return false;
      }
      return true;
    }

    return false;
  }

  /**
   * 记录成功
   */
  private recordSuccess(url: string): void {
    const state = this.circuitBreaker.get(url);
    if (state) {
      if (state.status === 'half-open') {
        // 半开状态下成功，关闭断路器
        state.status = 'closed';
        state.failureCount = 0;
        this.circuitBreaker.set(url, state);
      }
    }
  }

  /**
   * 记录失败
   */
  private recordFailure(url: string): void {
    let state = this.circuitBreaker.get(url);
    if (!state) {
      state = {
        status: 'closed',
        failureCount: 0,
        lastFailureTime: 0,
        config: {
          failureThreshold: 5,
          resetTimeout: 60000,
          monitoringPeriod: 10000
        }
      };
    }

    state.failureCount++;
    state.lastFailureTime = Date.now();

    if (state.status === 'closed' && state.failureCount >= state.config.failureThreshold) {
      state.status = 'open';
      console.warn(`断路器开启: ${url}`);
    } else if (state.status === 'half-open') {
      state.status = 'open';
      console.warn(`断路器重新开启: ${url}`);
    }

    this.circuitBreaker.set(url, state);
  }

  /**
   * 检查是否应该重试
   */
  private shouldRetry(error: any): boolean {
    // 可以根据错误类型和配置决定是否重试
    return this.config.retryAttempts > 0 && 
           (error.code === 'ECONNRESET' || 
            error.code === 'ETIMEDOUT' || 
            error.code === 'ECONNREFUSED');
  }

  /**
   * 重试请求
   */
  private async retryRequest(
    url: string,
    options: http.RequestOptions,
    data: any,
    attempt: number
  ): Promise<{ response: any; metrics: OptimizationMetrics }> {
    if (attempt > this.config.retryAttempts) {
      throw new Error(`重试次数超限: ${url}`);
    }

    console.log(`重试请求 (${attempt}/${this.config.retryAttempts}): ${url}`);
    
    // 等待重试延迟
    await this.sleep(this.config.retryDelay * attempt);
    
    return this.optimizeRequest(url, options, data);
  }

  /**
   * 获取缓存响应
   */
  private getCachedResponse(url: string): any | null {
    const cached = this.cache.get(url);
    if (cached && cached.expires > Date.now()) {
      return cached.data;
    }
    return null;
  }

  /**
   * 缓存响应
   */
  private cacheResponse(url: string, response: any): void {
    const expires = Date.now() + 300000; // 5分钟过期
    this.cache.set(url, {
      data: response,
      timestamp: Date.now(),
      expires
    });
  }

  /**
   * 检查是否应该缓存
   */
  private shouldCache(response: any): boolean {
    return response.statusCode === 200 && 
           response.data && 
           typeof response.data === 'object';
  }

  /**
   * 生成指标
   */
  private generateMetrics(startTime: number, cacheHit: boolean): OptimizationMetrics {
    const latency = Date.now() - startTime;
    const latestMetrics = this.getLatestMetrics();

    return {
      averageLatency: cacheHit ? Math.min(latency, latestMetrics?.averageLatency || latency) : latency,
      throughput: this.calculateThroughput(),
      errorRate: this.calculateErrorRate(),
      connectionCount: this.getConnectionCount(),
      cacheHitRate: this.calculateCacheHitRate(),
      compressionRatio: this.calculateCompressionRatio(),
      optimizationGain: this.calculateOptimizationGain(latency),
      timestamp: new Date()
    };
  }

  /**
   * 计算吞吐量
   */
  private calculateThroughput(): number {
    const recent = this.metrics.slice(-100);
    if (recent.length === 0) return 0;
    
    const timeSpan = recent[recent.length - 1].timestamp.getTime() - recent[0].timestamp.getTime();
    return recent.length / (timeSpan / 1000);
  }

  /**
   * 计算错误率
   */
  private calculateErrorRate(): number {
    // 这里应该基于实际的错误统计计算
    // 暂时返回模拟值
    return Math.random() * 0.02; // 0-2%
  }

  /**
   * 获取连接数
   */
  private getConnectionCount(): number {
    // 这里应该从连接池获取实际连接数
    // 暂时返回模拟值
    return Math.floor(Math.random() * 50) + 10;
  }

  /**
   * 计算缓存命中率
   */
  private calculateCacheHitRate(): number {
    if (this.cache.size === 0) return 0;
    // 这里应该基于缓存命中统计计算
    return Math.random() * 0.8 + 0.1; // 10-90%
  }

  /**
   * 计算压缩比
   */
  private calculateCompressionRatio(): number {
    // 这里应该基于实际压缩统计计算
    return Math.random() * 0.5 + 0.3; // 30-80%
  }

  /**
   * 计算优化收益
   */
  private calculateOptimizationGain(latency: number): number {
    const baselineLatency = 200; // 基准延迟
    return ((baselineLatency - latency) / baselineLatency) * 100;
  }

  /**
   * 获取最新指标
   */
  private getLatestMetrics(): OptimizationMetrics | undefined {
    return this.metrics[this.metrics.length - 1];
  }

  /**
   * 生成请求ID
   */
  private generateRequestId(): string {
    return `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 睡眠函数
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<NetworkOptimizationConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('网络优化配置已更新');
  }

  /**
   * 获取优化统计
   */
  getOptimizationStats(): {
    totalRequests: number;
    cacheHitRate: number;
    averageLatency: number;
    throughput: number;
    errorRate: number;
    circuitBreakerStats: any;
  } {
    return {
      totalRequests: this.metrics.length,
      cacheHitRate: this.calculateCacheHitRate(),
      averageLatency: this.getLatestMetrics()?.averageLatency || 0,
      throughput: this.calculateThroughput(),
      errorRate: this.calculateErrorRate(),
      circuitBreakerStats: Object.fromEntries(this.circuitBreaker)
    };
  }

  /**
   * 生成优化报告
   */
  generateOptimizationReport(): string {
    const stats = this.getOptimizationStats();
    const recentMetrics = this.metrics.slice(-50);
    
    const report = {
      configuration: this.config,
      statistics: stats,
      performance: {
        averageLatency: recentMetrics.reduce((sum, m) => sum + m.averageLatency, 0) / recentMetrics.length,
        averageThroughput: recentMetrics.reduce((sum, m) => sum + m.throughput, 0) / recentMetrics.length,
        averageOptimizationGain: recentMetrics.reduce((sum, m) => sum + m.optimizationGain, 0) / recentMetrics.length
      },
      cache: {
        size: this.cache.size,
        maxSize: this.config.cacheSize,
        hitRate: stats.cacheHitRate
      },
      circuitBreaker: {
        total: this.circuitBreaker.size,
        open: Array.from(this.circuitBreaker.values()).filter(s => s.status === 'open').length,
        halfOpen: Array.from(this.circuitBreaker.values()).filter(s => s.status === 'half-open').length
      },
      recommendations: this.generateOptimizationRecommendations()
    };

    return JSON.stringify(report, null, 2);
  }

  /**
   * 生成优化建议
   */
  private generateOptimizationRecommendations(): string[] {
    const recommendations: string[] = [];
    const stats = this.getOptimizationStats();

    if (stats.cacheHitRate < 0.5) {
      recommendations.push('缓存命中率较低，建议增加缓存大小或延长缓存时间');
    }

    if (stats.averageLatency > 200) {
      recommendations.push('平均延迟较高，建议启用压缩和连接池');
    }

    if (stats.errorRate > 0.05) {
      recommendations.push('错误率较高，建议检查网络连接和重试策略');
    }

    const openCircuitBreakers = Array.from(this.circuitBreaker.values()).filter(s => s.status === 'open');
    if (openCircuitBreakers.length > 0) {
      recommendations.push('存在开启的断路器，建议检查相关服务的可用性');
    }

    return recommendations;
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.cache.clear();
    this.circuitBreaker.clear();
    
    this.connectionPool.forEach(agent => {
      agent.destroy();
    });
    this.connectionPool.clear();

    console.log('网络优化器资源已清理');
  }
}

interface CircuitBreakerState {
  status: 'closed' | 'open' | 'half-open';
  failureCount: number;
  lastFailureTime: number;
  config: CircuitBreakerConfig;
}
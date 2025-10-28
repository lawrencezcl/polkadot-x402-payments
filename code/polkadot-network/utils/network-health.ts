/**
 * 网络健康检查工具
 * 提供全面的网络连接稳定性监控和管理功能
 */

import { SubstrateClient } from '../src/client/substrate-client';
import { NetworkConfig, NetworkStatus, NetworkHealthCheck, ConnectionOptions } from '../src/types';

export interface HealthMetrics {
  connectivity: number; // 连接成功率 (0-1)
  latency: number; // 平均延迟 (ms)
  availability: number; // 可用性 (0-1)
  stability: number; // 稳定性评分 (0-1)
  errorRate: number; // 错误率 (0-1)
  lastCheck: number; // 最后检查时间
  totalChecks: number; // 总检查次数
  successfulChecks: number; // 成功检查次数
}

export interface ConnectionQuality {
  overall: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
  score: number; // 0-100
  metrics: HealthMetrics;
  recommendations: string[];
}

export interface ReconnectConfig {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  jitterFactor: number;
}

export interface ConcurrentConnectionTest {
  endpoint: string;
  successCount: number;
  failureCount: number;
  averageLatency: number;
  errors: string[];
}

export interface NetworkHealthReport {
  timestamp: number;
  endpoint: string;
  quality: ConnectionQuality;
  testResults: {
    connectivity: boolean;
    latency: number;
    reconnection: boolean;
    concurrentConnections: ConcurrentConnectionTest;
  };
  recommendations: string[];
  metadata: {
    testDuration: number;
    totalTests: number;
    passedTests: number;
  };
}

/**
 * 网络健康检查器
 */
export class NetworkHealthChecker {
  private client: SubstrateClient;
  private healthHistory: Map<string, HealthMetrics[]> = new Map();
  private monitoringInterval: NodeJS.Timeout | null = null;
  private readonly maxHistorySize = 100;

  constructor(client?: SubstrateClient) {
    this.client = client || new SubstrateClient();
  }

  /**
   * 执行连接健康检查
   */
  async performHealthCheck(
    config: NetworkConfig,
    options: ConnectionOptions = {}
  ): Promise<NetworkHealthCheck> {
    const startTime = Date.now();
    const healthCheck: NetworkHealthCheck = {
      endpoint: config.wsEndpoint,
      isHealthy: false,
      responseTime: 0,
      lastCheck: startTime
    };

    try {
      // 设置连接选项
      const connectionOptions = {
        timeout: 5000,
        retryAttempts: 1,
        ...options
      };

      // 尝试连接
      await this.client.connect(config, {}, connectionOptions);
      
      healthCheck.responseTime = Date.now() - startTime;
      healthCheck.isHealthy = true;

      // 验证基本API功能
      await this.client.getLatestBlockNumber();
      
      // 更新健康历史记录
      this.updateHealthHistory(config.wsEndpoint, {
        connectivity: 1,
        latency: healthCheck.responseTime,
        availability: 1,
        stability: 1,
        errorRate: 0,
        lastCheck: startTime,
        totalChecks: 1,
        successfulChecks: 1
      });

    } catch (error) {
      healthCheck.error = error instanceof Error ? error.message : 'Unknown error';
      healthCheck.responseTime = Date.now() - startTime;

      // 更新健康历史记录（失败）
      this.updateHealthHistory(config.wsEndpoint, {
        connectivity: 0,
        latency: healthCheck.responseTime,
        availability: 0,
        stability: 0,
        errorRate: 1,
        lastCheck: startTime,
        totalChecks: 1,
        successfulChecks: 0
      });
    } finally {
      if (this.client.isConnected()) {
        await this.client.disconnect();
      }
    }

    return healthCheck;
  }

  /**
   * 监控网络延迟
   */
  async monitorLatency(
    config: NetworkConfig,
    durationMs: number = 30000,
    intervalMs: number = 5000
  ): Promise<number[]> {
    const latencies: number[] = [];
    const startTime = Date.now();

    console.log(`开始监控延迟: ${config.name}, 持续时间: ${durationMs}ms`);

    while (Date.now() - startTime < durationMs) {
      try {
        const pingStart = Date.now();
        
        await this.client.connect(config, {}, {
          timeout: 3000,
          retryAttempts: 0
        });
        
        await this.client.getLatestBlockNumber();
        const latency = Date.now() - pingStart;
        latencies.push(latency);
        
        console.log(`延迟测试: ${latency}ms`);
        
        await this.client.disconnect();
      } catch (error) {
        console.error(`延迟监控失败:`, error);
        latencies.push(-1); // 标记失败
      }

      await this.sleep(intervalMs);
    }

    return latencies;
  }

  /**
   * 测试断线重连机制
   */
  async testReconnection(
    config: NetworkConfig,
    reconnectConfig: ReconnectConfig = {
      maxAttempts: 5,
      baseDelay: 1000,
      maxDelay: 10000,
      backoffMultiplier: 2,
      jitterFactor: 0.1
    }
  ): Promise<{
    success: boolean;
    attempts: number;
    totalTime: number;
    errors: string[];
  }> {
    const result = {
      success: false,
      attempts: 0,
      totalTime: 0,
      errors: [] as string[]
    };

    console.log(`开始重连测试: ${config.name}`);

    try {
      // 初始连接
      await this.client.connect(config, {}, {
        timeout: 10000,
        retryAttempts: 0
      });

      // 模拟断线
      await this.client.disconnect();
      console.log('模拟断线完成');

      // 尝试重连
      const reconnectStart = Date.now();
      
      for (let attempt = 1; attempt <= reconnectConfig.maxAttempts; attempt++) {
        result.attempts = attempt;
        
        try {
          console.log(`重连尝试 ${attempt}/${reconnectConfig.maxAttempts}`);
          
          const delay = this.calculateReconnectDelay(
            attempt - 1,
            reconnectConfig
          );
          
          await this.sleep(delay);
          
          await this.client.connect(config, {}, {
            timeout: 10000,
            retryAttempts: 0
          });

          // 验证连接
          await this.client.getLatestBlockNumber();
          
          result.success = true;
          result.totalTime = Date.now() - reconnectStart;
          
          console.log(`重连成功: 尝试 ${attempt}, 耗时 ${result.totalTime}ms`);
          break;
          
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          result.errors.push(`尝试 ${attempt}: ${errorMsg}`);
          console.error(`重连尝试 ${attempt} 失败:`, errorMsg);
        }
      }

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      result.errors.push(`初始连接失败: ${errorMsg}`);
      console.error('重连测试失败:', errorMsg);
    } finally {
      if (this.client.isConnected()) {
        await this.client.disconnect();
      }
    }

    return result;
  }

  /**
   * 验证多网络并发连接
   */
  async testConcurrentConnections(
    configs: NetworkConfig[],
    maxConcurrent: number = 5
  ): Promise<ConcurrentConnectionTest[]> {
    const results: ConcurrentConnectionTest[] = [];
    
    console.log(`开始并发连接测试: ${configs.length} 个端点, 最大并发: ${maxConcurrent}`);

    // 分批处理连接
    for (let i = 0; i < configs.length; i += maxConcurrent) {
      const batch = configs.slice(i, i + maxConcurrent);
      const batchPromises = batch.map(config => this.testSingleConnection(config));
      
      try {
        const batchResults = await Promise.allSettled(batchPromises);
        
        batchResults.forEach((result, index) => {
          const config = batch[index];
          
          if (result.status === 'fulfilled') {
            results.push(result.value);
          } else {
            results.push({
              endpoint: config.wsEndpoint,
              successCount: 0,
              failureCount: 1,
              averageLatency: -1,
              errors: [result.reason?.message || 'Unknown error']
            });
          }
        });
      } catch (error) {
        console.error('批次处理失败:', error);
      }
    }

    return results;
  }

  /**
   * 生成连接质量报告
   */
  generateQualityReport(endpoint: string): NetworkHealthReport {
    const history = this.healthHistory.get(endpoint) || [];
    
    if (history.length === 0) {
      return {
        timestamp: Date.now(),
        endpoint,
        quality: {
          overall: 'critical',
          score: 0,
          metrics: this.getEmptyMetrics(),
          recommendations: ['没有健康检查历史数据']
        },
        testResults: {
          connectivity: false,
          latency: -1,
          reconnection: false,
          concurrentConnections: {
            endpoint,
            successCount: 0,
            failureCount: 0,
            averageLatency: -1,
            errors: []
          }
        },
        recommendations: ['执行健康检查以获取数据'],
        metadata: {
          testDuration: 0,
          totalTests: 0,
          passedTests: 0
        }
      };
    }

    const latestMetrics = history[history.length - 1];
    const quality = this.calculateConnectionQuality(latestMetrics);
    const recommendations = this.generateRecommendations(quality);

    return {
      timestamp: Date.now(),
      endpoint,
      quality,
      testResults: {
        connectivity: latestMetrics.connectivity > 0.8,
        latency: latestMetrics.latency,
        reconnection: latestMetrics.stability > 0.7,
        concurrentConnections: {
          endpoint,
          successCount: Math.floor(latestMetrics.successfulChecks),
          failureCount: latestMetrics.totalChecks - latestMetrics.successfulChecks,
          averageLatency: latestMetrics.latency,
          errors: []
        }
      },
      recommendations,
      metadata: {
        testDuration: Date.now() - latestMetrics.lastCheck,
        totalTests: latestMetrics.totalChecks,
        passedTests: latestMetrics.successfulChecks
      }
    };
  }

  /**
   * 开始持续监控
   */
  startMonitoring(
    configs: NetworkConfig[],
    intervalMs: number = 60000
  ): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }

    console.log(`开始持续监控: ${configs.length} 个端点, 间隔: ${intervalMs}ms`);

    this.monitoringInterval = setInterval(async () => {
      for (const config of configs) {
        try {
          await this.performHealthCheck(config);
          console.log(`健康检查完成: ${config.name}`);
        } catch (error) {
          console.error(`健康检查失败: ${config.name}`, error);
        }
      }
    }, intervalMs);
  }

  /**
   * 停止监控
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
      console.log('网络健康监控已停止');
    }
  }

  /**
   * 获取健康历史
   */
  getHealthHistory(endpoint: string): HealthMetrics[] {
    return this.healthHistory.get(endpoint) || [];
  }

  /**
   * 清理历史数据
   */
  clearHistory(): void {
    this.healthHistory.clear();
    console.log('健康历史数据已清理');
  }

  // 私有方法

  private async testSingleConnection(config: NetworkConfig): Promise<ConcurrentConnectionTest> {
    const startTime = Date.now();
    const result: ConcurrentConnectionTest = {
      endpoint: config.wsEndpoint,
      successCount: 0,
      failureCount: 0,
      averageLatency: 0,
      errors: []
    };

    try {
      const connectStart = Date.now();
      
      await this.client.connect(config, {}, {
        timeout: 10000,
        retryAttempts: 0
      });

      const latency = Date.now() - connectStart;
      result.successCount = 1;
      result.averageLatency = latency;

      // 验证连接
      await this.client.getLatestBlockNumber();

    } catch (error) {
      result.failureCount = 1;
      result.errors.push(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      if (this.client.isConnected()) {
        await this.client.disconnect();
      }
    }

    return result;
  }

  private updateHealthHistory(endpoint: string, metrics: HealthMetrics): void {
    const history = this.healthHistory.get(endpoint) || [];
    
    history.push(metrics);
    
    // 保持历史大小限制
    if (history.length > this.maxHistorySize) {
      history.shift();
    }
    
    this.healthHistory.set(endpoint, history);
  }

  private calculateConnectionQuality(metrics: HealthMetrics): ConnectionQuality {
    const {
      connectivity,
      latency,
      availability,
      stability,
      errorRate
    } = metrics;

    // 计算各项得分
    const latencyScore = latency > 0 ? Math.max(0, 1 - (latency - 100) / 1000) : 0;
    const overallScore = (
      connectivity * 0.3 +
      latencyScore * 0.2 +
      availability * 0.2 +
      stability * 0.2 +
      (1 - errorRate) * 0.1
    ) * 100;

    let overall: ConnectionQuality['overall'];
    if (overallScore >= 90) overall = 'excellent';
    else if (overallScore >= 75) overall = 'good';
    else if (overallScore >= 60) overall = 'fair';
    else if (overallScore >= 40) overall = 'poor';
    else overall = 'critical';

    return {
      overall,
      score: Math.round(overallScore),
      metrics,
      recommendations: this.generateRecommendations({ overall, score: overallScore, metrics, recommendations: [] })
    };
  }

  private generateRecommendations(quality: ConnectionQuality): string[] {
    const recommendations: string[] = [];
    const { metrics, score } = quality;

    if (metrics.connectivity < 0.8) {
      recommendations.push('连接成功率较低，建议检查网络配置和端点可用性');
    }

    if (metrics.latency > 500) {
      recommendations.push('网络延迟较高，建议使用更近的端点或优化网络连接');
    }

    if (metrics.errorRate > 0.1) {
      recommendations.push('错误率较高，建议增加重试机制和错误处理');
    }

    if (metrics.stability < 0.7) {
      recommendations.push('连接稳定性较差，建议实现更健壮的重连机制');
    }

    if (score >= 90) {
      recommendations.push('网络连接质量优秀');
    } else if (score >= 75) {
      recommendations.push('网络连接质量良好');
    } else if (score >= 60) {
      recommendations.push('网络连接质量一般，建议优化');
    } else {
      recommendations.push('网络连接质量较差，需要立即处理');
    }

    return recommendations;
  }

  private calculateReconnectDelay(
    attempt: number,
    config: ReconnectConfig
  ): number {
    const exponentialDelay = config.baseDelay * Math.pow(config.backoffMultiplier, attempt);
    const maxDelay = Math.min(exponentialDelay, config.maxDelay);
    
    // 添加抖动以避免雷群效应
    const jitter = maxDelay * config.jitterFactor * Math.random();
    
    return Math.floor(maxDelay + jitter);
  }

  private getEmptyMetrics(): HealthMetrics {
    return {
      connectivity: 0,
      latency: 0,
      availability: 0,
      stability: 0,
      errorRate: 0,
      lastCheck: Date.now(),
      totalChecks: 0,
      successfulChecks: 0
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * 网络稳定性测试套件
 */
export class NetworkStabilityTester {
  private healthChecker: NetworkHealthChecker;

  constructor(client?: SubstrateClient) {
    this.healthChecker = new NetworkHealthChecker(client);
  }

  /**
   * 运行完整的稳定性测试套件
   */
  async runFullTestSuite(
    configs: NetworkConfig[]
  ): Promise<NetworkHealthReport[]> {
    console.log('开始运行完整的网络稳定性测试套件...');
    const reports: NetworkHealthReport[] = [];

    for (const config of configs) {
      console.log(`\n测试网络: ${config.name}`);
      
      try {
        // 1. 健康检查
        console.log('执行健康检查...');
        await this.healthChecker.performHealthCheck(config);

        // 2. 延迟监控
        console.log('监控网络延迟...');
        await this.healthChecker.monitorLatency(config, 10000, 2000);

        // 3. 重连测试
        console.log('测试重连机制...');
        await this.healthChecker.testReconnection(config);

        // 4. 生成报告
        const report = this.healthChecker.generateQualityReport(config.wsEndpoint);
        reports.push(report);

        console.log(`测试完成: ${config.name}, 质量评分: ${report.quality.score}`);

      } catch (error) {
        console.error(`测试失败: ${config.name}`, error);
        
        // 即使失败也生成报告
        const report = this.healthChecker.generateQualityReport(config.wsEndpoint);
        reports.push(report);
      }
    }

    return reports;
  }

  /**
   * 运行快速稳定性测试
   */
  async runQuickTest(config: NetworkConfig): Promise<NetworkHealthReport> {
    console.log(`快速测试: ${config.name}`);
    
    // 执行基本健康检查
    await this.healthChecker.performHealthCheck(config);
    
    // 生成报告
    return this.healthChecker.generateQualityReport(config.wsEndpoint);
  }
}
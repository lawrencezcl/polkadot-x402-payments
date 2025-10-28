import { SubstrateClient } from '../client/substrate-client';
import { NetworkStatus, NetworkHealthCheck, PerformanceMetrics, EventData } from '../types';
import { 
  NETWORK_HEALTH_CHECK_INTERVAL, 
  CONNECTION_TIMEOUT, 
  PERFORMANCE_THRESHOLDS 
} from '../config/networks';
import EventEmitter from 'eventemitter3';

export class NetworkMonitor extends EventEmitter {
  private client: SubstrateClient;
  private status: NetworkStatus;
  private healthChecks: Map<string, NetworkHealthCheck> = new Map();
  private performanceMetrics: PerformanceMetrics;
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private isMonitoring = false;

  constructor(client: SubstrateClient) {
    super();
    this.client = client;
    this.status = {
      isConnected: false,
      isConnecting: false,
      healthScore: 0
    };
    this.performanceMetrics = {
      responseTime: 0,
      throughput: 0,
      errorRate: 0,
      successRate: 0,
      lastUpdate: Date.now()
    };
  }

  /**
   * 开始监控
   */
  startMonitoring(): void {
    if (this.isMonitoring) {
      return;
    }

    this.isMonitoring = true;
    this.scheduleHealthCheck();
    console.log('Network monitoring started');
  }

  /**
   * 停止监控
   */
  stopMonitoring(): void {
    if (!this.isMonitoring) {
      return;
    }

    this.isMonitoring = false;
    
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }

    console.log('Network monitoring stopped');
  }

  /**
   * 安排健康检查
   */
  private scheduleHealthCheck(): void {
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck();
    }, NETWORK_HEALTH_CHECK_INTERVAL);

    // 立即执行一次
    this.performHealthCheck();
  }

  /**
   * 执行健康检查
   */
  private async performHealthCheck(): Promise<void> {
    if (!this.client.isConnected()) {
      this.updateStatus({
        isConnected: false,
        isConnecting: this.client.getApi() !== null,
        healthScore: 0,
        error: 'Not connected'
      });
      return;
    }

    const startTime = Date.now();
    
    try {
      // 检查网络健康状态
      const health = await this.client.getHealthStatus();
      const responseTime = Date.now() - startTime;

      // 获取最新区块信息
      const latestBlock = await this.client.getLatestBlockNumber();
      
      // 获取网络信息
      const networkInfo = await this.client.getNetworkInfo();

      // 更新状态
      this.updateStatus({
        isConnected: true,
        isConnecting: false,
        lastBlockNumber: latestBlock,
        networkVersion: networkInfo.version,
        healthScore: this.calculateHealthScore(health, responseTime),
        latency: responseTime
      });

      // 更新性能指标
      this.updatePerformanceMetrics(responseTime, true);

      // 触发事件
      this.emit('healthCheck', {
        type: 'healthCheck',
        data: {
          health,
          latestBlock,
          networkInfo,
          responseTime
        },
        timestamp: Date.now()
      });

    } catch (error) {
      console.error('Health check failed:', error);
      
      this.updateStatus({
        isConnected: false,
        isConnecting: false,
        healthScore: 0,
        error: error.message
      });

      this.updatePerformanceMetrics(0, false);
    }
  }

  /**
   * 计算健康分数
   */
  private calculateHealthScore(health: any, responseTime: number): number {
    let score = 1.0;

    // 响应时间影响
    if (responseTime > PERFORMANCE_THRESHOLDS.responseTime) {
      score -= 0.3;
    }

    // 节点连接数影响
    if (health.peers === 0) {
      score -= 0.5;
    } else if (health.peers < 3) {
      score -= 0.2;
    }

    // 错误影响
    if (this.performanceMetrics.errorRate > PERFORMANCE_THRESHOLDS.errorRate) {
      score -= 0.3;
    }

    return Math.max(0, Math.min(1, score));
  }

  /**
   * 更新网络状态
   */
  private updateStatus(newStatus: Partial<NetworkStatus>): void {
    const oldStatus = { ...this.status };
    this.status = { ...this.status, ...newStatus };

    // 检查状态变化
    if (oldStatus.isConnected !== newStatus.isConnected) {
      this.emit('connectionChange', {
        type: 'connectionChange',
        data: {
          isConnected: newStatus.isConnected,
          previous: oldStatus.isConnected,
          current: newStatus.isConnected
        },
        timestamp: Date.now()
      });
    }

    // 检查健康分数变化
    if (oldStatus.healthScore !== newStatus.healthScore) {
      this.emit('healthScoreChange', {
        type: 'healthScoreChange',
        data: {
          healthScore: newStatus.healthScore,
          previous: oldStatus.healthScore,
          current: newStatus.healthScore
        },
        timestamp: Date.now()
      });
    }
  }

  /**
   * 更新性能指标
   */
  private updatePerformanceMetrics(responseTime: number, success: boolean): void {
    const now = Date.now();
    const timeDiff = now - this.performanceMetrics.lastUpdate;

    // 更新响应时间
    this.performanceMetrics.responseTime = responseTime;

    // 更新成功率
    if (success) {
      this.performanceMetrics.successRate = Math.min(1, this.performanceMetrics.successRate + 0.01);
      this.performanceMetrics.errorRate = Math.max(0, this.performanceMetrics.errorRate - 0.01);
    } else {
      this.performanceMetrics.successRate = Math.max(0, this.performanceMetrics.successRate - 0.01);
      this.performanceMetrics.errorRate = Math.min(1, this.performanceMetrics.errorRate + 0.01);
    }

    // 更新吞吐量（简化计算）
    if (success) {
      this.performanceMetrics.throughput = Math.min(100, this.performanceMetrics.throughput + 1);
    } else {
      this.performanceMetrics.throughput = Math.max(0, this.performanceMetrics.throughput - 1);
    }

    this.performanceMetrics.lastUpdate = now;
  }

  /**
   * 检查端点健康状态
   */
  async checkEndpointHealth(endpoint: string): Promise<NetworkHealthCheck> {
    const startTime = Date.now();
    
    try {
      const response = await fetch(endpoint, {
        method: 'HEAD',
        timeout: CONNECTION_TIMEOUT
      } as any);

      const responseTime = Date.now() - startTime;
      const isHealthy = response.ok;

      const healthCheck: NetworkHealthCheck = {
        endpoint,
        isHealthy,
        responseTime,
        lastCheck: Date.now()
      };

      this.healthChecks.set(endpoint, healthCheck);
      return healthCheck;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      const healthCheck: NetworkHealthCheck = {
        endpoint,
        isHealthy: false,
        responseTime,
        lastCheck: Date.now(),
        error: error.message
      };

      this.healthChecks.set(endpoint, healthCheck);
      return healthCheck;
    }
  }

  /**
   * 获取网络状态
   */
  getStatus(): NetworkStatus {
    return { ...this.status };
  }

  /**
   * 获取性能指标
   */
  getPerformanceMetrics(): PerformanceMetrics {
    return { ...this.performanceMetrics };
  }

  /**
   * 获取所有端点的健康状态
   */
  getAllEndpointHealth(): NetworkHealthCheck[] {
    return Array.from(this.healthChecks.values());
  }

  /**
   * 获取最佳端点
   */
  async getBestEndpoint(endpoints: string[]): Promise<string | null> {
    const healthChecks = await Promise.all(
      endpoints.map(endpoint => this.checkEndpointHealth(endpoint))
    );

    const healthyEndpoints = healthChecks
      .filter(check => check.isHealthy)
      .sort((a, b) => a.responseTime - b.responseTime);

    return healthyEndpoints.length > 0 ? healthyEndpoints[0].endpoint : null;
  }

  /**
   * 重置性能指标
   */
  resetMetrics(): void {
    this.performanceMetrics = {
      responseTime: 0,
      throughput: 0,
      errorRate: 0,
      successRate: 0,
      lastUpdate: Date.now()
    };
  }

  /**
   * 获取监控统计信息
   */
  getMonitoringStats(): any {
    return {
      isMonitoring: this.isMonitoring,
      status: this.status,
      performanceMetrics: this.performanceMetrics,
      healthChecksCount: this.healthChecks.size,
      uptime: this.isMonitoring ? Date.now() - (this.performanceMetrics.lastUpdate || Date.now()) : 0
    };
  }

  /**
   * 订阅网络事件
   */
  subscribe(eventType: string, callback: (event: EventData) => void): void {
    this.on(eventType, callback);
  }

  /**
   * 取消订阅
   */
  unsubscribe(eventType: string, callback?: (event: EventData) => void): void {
    if (callback) {
      this.off(eventType, callback);
    } else {
      this.removeAllListeners(eventType);
    }
  }
}
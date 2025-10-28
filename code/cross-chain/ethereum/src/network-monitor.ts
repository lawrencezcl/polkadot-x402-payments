import { Web3Integration } from './web3-integration';
import { NetworkStatus, BridgeMetrics } from './types';
import { MONITORING_CONFIG, LOG_CONFIG } from './config';
import winston from 'winston';

export class NetworkMonitor {
  private web3Integration: Web3Integration;
  private logger: winston.Logger;
  private healthCheckInterval?: NodeJS.Timeout;
  private metricsInterval?: NodeJS.Timeout;
  private statusHistory: NetworkStatus[] = [];
  private metricsHistory: BridgeMetrics[] = [];
  private isMonitoring: boolean = false;
  private lastBlockNumber: number = 0;
  private blockTimeHistory: number[] = [];

  constructor(web3Integration: Web3Integration) {
    this.web3Integration = web3Integration;
    this.logger = winston.createLogger({
      level: LOG_CONFIG.level,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'logs/network-monitor.log' })
      ]
    });
  }

  /**
   * 开始监控
   */
  startMonitoring(): void {
    if (this.isMonitoring) {
      this.logger.warn('Network monitoring is already running');
      return;
    }

    this.isMonitoring = true;
    this.logger.info('Starting network monitoring');

    // 开始健康检查
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck();
    }, MONITORING_CONFIG.healthCheckInterval);

    // 开始指标收集
    this.metricsInterval = setInterval(() => {
      this.collectMetrics();
    }, MONITORING_CONFIG.metricsInterval);

    // 订阅新区块事件
    this.subscribeToNewBlocks();
  }

  /**
   * 停止监控
   */
  stopMonitoring(): void {
    if (!this.isMonitoring) {
      this.logger.warn('Network monitoring is not running');
      return;
    }

    this.isMonitoring = false;
    this.logger.info('Stopping network monitoring');

    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = undefined;
    }

    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
      this.metricsInterval = undefined;
    }

    // 清理新区块订阅
    this.web3Integration.unsubscribeAll();
  }

  /**
   * 执行健康检查
   */
  private async performHealthCheck(): Promise<void> {
    try {
      const status = await this.web3Integration.getNetworkStatus();
      this.statusHistory.push(status);

      // 保持历史记录在合理范围内
      if (this.statusHistory.length > 100) {
        this.statusHistory = this.statusHistory.slice(-100);
      }

      // 检查连接状态
      if (!status.isConnected) {
        this.logger.error('Network connection lost');
        this.triggerAlert('connection_lost', 'Network connection lost');
      }

      // 检查Gas价格
      const gasPrice = parseInt(status.gasPrice);
      if (gasPrice > MONITORING_CONFIG.alertThresholds.gasPrice) {
        this.logger.warn(`High gas price detected: ${gasPrice}`);
        this.triggerAlert('high_gas_price', `Gas price: ${gasPrice}`);
      }

      // 检查网络延迟
      if (status.latency && status.latency > MONITORING_CONFIG.alertThresholds.networkLatency) {
        this.logger.warn(`High network latency: ${status.latency}ms`);
        this.triggerAlert('high_latency', `Network latency: ${status.latency}ms`);
      }

      // 检查区块时间
      if (this.lastBlockNumber > 0 && status.blockNumber > this.lastBlockNumber) {
        const blockTime = Date.now() - (this.statusHistory[this.statusHistory.length - 2]?.lastUpdate || Date.now());
        this.blockTimeHistory.push(blockTime);

        // 保持区块时间历史在合理范围内
        if (this.blockTimeHistory.length > 20) {
          this.blockTimeHistory = this.blockTimeHistory.slice(-20);
        }

        const avgBlockTime = this.blockTimeHistory.reduce((sum, time) => sum + time, 0) / this.blockTimeHistory.length;
        
        if (avgBlockTime > MONITORING_CONFIG.alertThresholds.blockTime) {
          this.logger.warn(`Slow block time detected: ${avgBlockTime}ms`);
          this.triggerAlert('slow_blocks', `Average block time: ${avgBlockTime}ms`);
        }
      }

      this.lastBlockNumber = status.blockNumber;

      this.logger.debug('Health check completed', {
        blockNumber: status.blockNumber,
        gasPrice: status.gasPrice,
        latency: status.latency,
        isConnected: status.isConnected
      });
    } catch (error) {
      this.logger.error('Health check failed:', error);
      this.triggerAlert('health_check_failed', `Health check failed: ${error.message}`);
    }
  }

  /**
   * 收集指标
   */
  private async collectMetrics(): Promise<void> {
    try {
      const metrics = await this.calculateMetrics();
      this.metricsHistory.push(metrics);

      // 保持指标历史在合理范围内
      if (this.metricsHistory.length > 1000) {
        this.metricsHistory = this.metricsHistory.slice(-1000);
      }

      this.logger.debug('Metrics collected', metrics);
    } catch (error) {
      this.logger.error('Metrics collection failed:', error);
    }
  }

  /**
   * 计算指标
   */
  private async calculateMetrics(): Promise<BridgeMetrics> {
    // 这里应该从实际数据源获取指标
    // 暂时返回模拟数据
    return {
      totalTransactions: 0,
      successfulTransactions: 0,
      failedTransactions: 0,
      totalVolume: '0',
      averageGasUsed: '0',
      averageConfirmationTime: 0,
      uptime: Date.now() // 简化实现
    };
  }

  /**
   * 订阅新区块事件
   */
  private subscribeToNewBlocks(): void {
    this.web3Integration.subscribeToNewBlocks((blockNumber) => {
      this.logger.debug(`New block received: ${blockNumber}`);
      
      // 记录新区块
      this.onNewBlock(blockNumber);
    });
  }

  /**
   * 处理新区块
   */
  private onNewBlock(blockNumber: number): void {
    // 这里可以添加新区块处理逻辑
    // 比如检查特定交易、触发事件等
  }

  /**
   * 触发告警
   */
  private triggerAlert(type: string, message: string): void {
    const alert = {
      type,
      message,
      timestamp: Date.now(),
      severity: this.getAlertSeverity(type)
    };

    this.logger.warn('Alert triggered:', alert);
    
    // 这里可以添加实际的告警逻辑
    // 比如发送邮件、Slack消息等
  }

  /**
   * 获取告警严重程度
   */
  private getAlertSeverity(type: string): 'low' | 'medium' | 'high' | 'critical' {
    const severityMap: { [key: string]: 'low' | 'medium' | 'high' | 'critical' } = {
      connection_lost: 'critical',
      health_check_failed: 'high',
      high_gas_price: 'medium',
      high_latency: 'medium',
      slow_blocks: 'medium'
    };

    return severityMap[type] || 'low';
  }

  /**
   * 获取当前网络状态
   */
  getCurrentStatus(): NetworkStatus | null {
    return this.statusHistory.length > 0 ? this.statusHistory[this.statusHistory.length - 1] : null;
  }

  /**
   * 获取网络状态历史
   */
  getStatusHistory(limit: number = 50): NetworkStatus[] {
    return this.statusHistory.slice(-limit);
  }

  /**
   * 获取指标历史
   */
  getMetricsHistory(limit: number = 100): BridgeMetrics[] {
    return this.metricsHistory.slice(-limit);
  }

  /**
   * 获取网络统计信息
   */
  getNetworkStats(): {
    uptime: number;
    averageBlockTime: number;
    averageLatency: number;
    connectionStability: number;
    totalBlocksProcessed: number;
  } {
    if (this.statusHistory.length === 0) {
      return {
        uptime: 0,
        averageBlockTime: 0,
        averageLatency: 0,
        connectionStability: 0,
        totalBlocksProcessed: 0
      };
    }

    const totalUptime = this.statusHistory.length * MONITORING_CONFIG.healthCheckInterval;
    const connectedPeriods = this.statusHistory.filter(status => status.isConnected).length;
    const connectionStability = (connectedPeriods / this.statusHistory.length) * 100;

    const validLatencies = this.statusHistory
      .filter(status => status.latency && status.latency > 0)
      .map(status => status.latency!);
    const averageLatency = validLatencies.length > 0 
      ? validLatencies.reduce((sum, latency) => sum + latency, 0) / validLatencies.length
      : 0;

    const averageBlockTime = this.blockTimeHistory.length > 0
      ? this.blockTimeHistory.reduce((sum, time) => sum + time, 0) / this.blockTimeHistory.length
      : 0;

    return {
      uptime: totalUptime,
      averageBlockTime,
      averageLatency,
      connectionStability,
      totalBlocksProcessed: this.lastBlockNumber
    };
  }

  /**
   * 获取性能指标
   */
  getPerformanceMetrics(): {
    transactionsPerSecond: number;
    averageConfirmationTime: number;
    gasPriceTrend: number[];
    networkLoad: number;
  } {
    // 这里应该计算实际的性能指标
    // 暂时返回模拟数据
    return {
      transactionsPerSecond: 0,
      averageConfirmationTime: 0,
      gasPriceTrend: [],
      networkLoad: 0
    };
  }

  /**
   * 检查网络健康状态
   */
  checkNetworkHealth(): {
    isHealthy: boolean;
    score: number;
    issues: string[];
    recommendations: string[];
  } {
    const currentStatus = this.getCurrentStatus();
    if (!currentStatus) {
      return {
        isHealthy: false,
        score: 0,
        issues: ['No network status data available'],
        recommendations: ['Check network connection']
      };
    }

    const issues: string[] = [];
    const recommendations: string[] = [];
    let score = 100;

    // 检查连接状态
    if (!currentStatus.isConnected) {
      issues.push('Network connection lost');
      recommendations.push('Check network connectivity');
      score -= 50;
    }

    // 检查Gas价格
    const gasPrice = parseInt(currentStatus.gasPrice);
    if (gasPrice > MONITORING_CONFIG.alertThresholds.gasPrice) {
      issues.push(`High gas price: ${gasPrice}`);
      recommendations.push('Consider using lower gas price or wait for network congestion to reduce');
      score -= 20;
    }

    // 检查网络延迟
    if (currentStatus.latency && currentStatus.latency > MONITORING_CONFIG.alertThresholds.networkLatency) {
      issues.push(`High network latency: ${currentStatus.latency}ms`);
      recommendations.push('Check network connection quality');
      score -= 15;
    }

    // 检查区块时间
    const avgBlockTime = this.blockTimeHistory.length > 0
      ? this.blockTimeHistory.reduce((sum, time) => sum + time, 0) / this.blockTimeHistory.length
      : 0;

    if (avgBlockTime > MONITORING_CONFIG.alertThresholds.blockTime) {
      issues.push(`Slow block time: ${avgBlockTime}ms`);
      recommendations.push('Network may be congested, consider waiting');
      score -= 15;
    }

    return {
      isHealthy: score >= 70,
      score: Math.max(0, score),
      issues,
      recommendations
    };
  }

  /**
   * 生成监控报告
   */
  generateReport(): {
    timestamp: number;
    networkStats: any;
    performanceMetrics: any;
    healthCheck: any;
    recentStatus: NetworkStatus[];
  } {
    return {
      timestamp: Date.now(),
      networkStats: this.getNetworkStats(),
      performanceMetrics: this.getPerformanceMetrics(),
      healthCheck: this.checkNetworkHealth(),
      recentStatus: this.getStatusHistory(10)
    };
  }

  /**
   * 导出监控数据
   */
  exportMonitoringData(): {
    statusHistory: NetworkStatus[];
    metricsHistory: BridgeMetrics[];
    report: any;
  } {
    return {
      statusHistory: this.statusHistory,
      metricsHistory: this.metricsHistory,
      report: this.generateReport()
    };
  }

  /**
   * 清理历史数据
   */
  cleanupHistory(): void {
    const maxHistorySize = 1000;
    
    if (this.statusHistory.length > maxHistorySize) {
      this.statusHistory = this.statusHistory.slice(-maxHistorySize);
    }
    
    if (this.metricsHistory.length > maxHistorySize) {
      this.metricsHistory = this.metricsHistory.slice(-maxHistorySize);
    }
    
    if (this.blockTimeHistory.length > 100) {
      this.blockTimeHistory = this.blockTimeHistory.slice(-100);
    }

    this.logger.info('Monitoring history cleaned up');
  }

  /**
   * 检查监控状态
   */
  isRunning(): boolean {
    return this.isMonitoring;
  }

  /**
   * 重置监控数据
   */
  reset(): void {
    this.statusHistory = [];
    this.metricsHistory = [];
    this.blockTimeHistory = [];
    this.lastBlockNumber = 0;
    this.clearCache();
    this.logger.info('Monitoring data reset');
  }

  /**
   * 清理缓存
   */
  private clearCache(): void {
    // 清理Web3集成的缓存
    this.web3Integration.unsubscribeAll();
  }
}
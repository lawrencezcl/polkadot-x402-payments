/**
 * 监控工具 - 监控X402协议运行状态
 */

import cron from 'node-cron';
import { NetworkAdapter } from '../adapters/network.adapter';
import { TransactionManager } from '../managers/transaction.manager';
import { Logger } from '../utils/logger';
import { X402Metrics, X402HealthStatus } from '../types/x402.types';

export interface MonitoringConfig {
  healthCheckInterval: number;
  metricsInterval: number;
  alertThresholds: {
    blockTime: number;
    failedTransactions: number;
    latency: number;
    errorRate: number;
  };
  alertChannels: {
    email?: string[];
    webhook?: string;
    slack?: string;
  };
}

export class MonitoringSystem {
  private config: MonitoringConfig;
  private networkAdapter: NetworkAdapter;
  private transactionManager: TransactionManager;
  private logger: Logger;
  private metrics: X402Metrics;
  private healthStatus: X402HealthStatus;
  private cronJobs: Map<string, cron.ScheduledTask> = new Map();
  private alertCallbacks: Array<(alert: Alert) => void> = [];

  constructor(
    config: MonitoringConfig,
    networkAdapter: NetworkAdapter,
    transactionManager: TransactionManager
  ) {
    this.config = config;
    this.networkAdapter = networkAdapter;
    this.transactionManager = transactionManager;
    this.logger = new Logger('MonitoringSystem');

    // 初始化指标
    this.metrics = {
      totalRequests: 0,
      successfulPayments: 0,
      failedPayments: 0,
      averageConfirmationTime: 0,
      activeConnections: 0,
      networkLatency: 0,
      lastBlockNumber: 0,
      timestamp: Date.now(),
    };

    // 初始化健康状态
    this.healthStatus = {
      network: 'unknown',
      status: 'unhealthy',
      lastBlockNumber: 0,
      lastBlockTime: 0,
      latency: -1,
      activeTransactions: 0,
      errorRate: 1.0,
      uptime: 0,
      timestamp: Date.now(),
    };
  }

  /**
   * 启动监控系统
   */
  public async start(): Promise<void> {
    try {
      this.logger.info('Starting monitoring system');

      // 健康检查任务
      const healthCheckJob = cron.schedule('*/30 * * * * *', async () => {
        await this.performHealthCheck();
      }, {
        scheduled: false,
      });

      // 指标收集任务
      const metricsJob = cron.schedule('*/60 * * * * *', async () => {
        await this.collectMetrics();
      }, {
        scheduled: false,
      });

      // 清理任务
      const cleanupJob = cron.schedule('0 */5 * * * *', async () => {
        await this.performCleanup();
      }, {
        scheduled: false,
      });

      // 警报检查任务
      const alertJob = cron.schedule('*/15 * * * * *', async () => {
        await this.checkAlerts();
      }, {
        scheduled: false,
      });

      // 存储任务引用
      this.cronJobs.set('healthCheck', healthCheckJob);
      this.cronJobs.set('metrics', metricsJob);
      this.cronJobs.set('cleanup', cleanupJob);
      this.cronJobs.set('alertCheck', alertJob);

      // 启动所有任务
      for (const [name, job] of this.cronJobs.entries()) {
        job.start();
        this.logger.info(`Started monitoring job: ${name}`);
      }

      // 执行初始检查
      await this.performHealthCheck();
      await this.collectMetrics();

      this.logger.info('Monitoring system started successfully');

    } catch (error) {
      this.logger.error('Failed to start monitoring system', error);
      throw error;
    }
  }

  /**
   * 停止监控系统
   */
  public async stop(): Promise<void> {
    try {
      this.logger.info('Stopping monitoring system');

      // 停止所有定时任务
      for (const [name, job] of this.cronJobs.entries()) {
        job.stop();
        this.logger.info(`Stopped monitoring job: ${name}`);
      }

      this.cronJobs.clear();
      this.logger.info('Monitoring system stopped');

    } catch (error) {
      this.logger.error('Error stopping monitoring system', error);
    }
  }

  /**
   * 执行健康检查
   */
  private async performHealthCheck(): Promise<void> {
    try {
      const startTime = Date.now();
      
      // 获取网络健康状态
      const networkHealth = await this.networkAdapter.getHealthStatus();
      
      // 更新健康状态
      this.healthStatus = {
        ...networkHealth,
        uptime: process.uptime(),
        timestamp: Date.now(),
      };

      // 计算错误率
      const stats = this.transactionManager.getTransactionStats();
      const totalTransactions = stats.total;
      const failedTransactions = stats.failed + stats.timeout;
      this.healthStatus.errorRate = totalTransactions > 0 ? failedTransactions / totalTransactions : 0;

      // 检查活跃交易数
      this.healthStatus.activeTransactions = stats.active;

      // 记录健康状态
      this.logger.debug('Health check completed', {
        status: this.healthStatus.status,
        latency: this.healthStatus.latency,
        errorRate: this.healthStatus.errorRate,
      });

    } catch (error) {
      this.logger.error('Health check failed', error);
      
      this.healthStatus = {
        ...this.healthStatus,
        status: 'unhealthy',
        timestamp: Date.now(),
      };
    }
  }

  /**
   * 收集指标
   */
  private async collectMetrics(): Promise<void> {
    try {
      // 获取交易统计
      const stats = this.transactionManager.getTransactionStats();
      
      // 计算平均确认时间
      const confirmedTransactions = this.transactionManager.getTransactionsByStatus('confirmed');
      const averageConfirmationTime = confirmedTransactions.length > 0
        ? confirmedTransactions.reduce((sum, tx) => {
            if (tx.confirmedAt) {
              return sum + (tx.confirmedAt - tx.createdAt);
            }
            return sum;
          }, 0) / confirmedTransactions.length
        : 0;

      // 更新指标
      this.metrics = {
        totalRequests: stats.total,
        successfulPayments: stats.confirmed,
        failedPayments: stats.failed + stats.timeout,
        averageConfirmationTime,
        activeConnections: this.healthStatus.activeTransactions,
        networkLatency: this.healthStatus.latency,
        lastBlockNumber: this.healthStatus.lastBlockNumber,
        timestamp: Date.now(),
      };

      // 记录指标
      this.logger.debug('Metrics collected', {
        totalRequests: this.metrics.totalRequests,
        successRate: stats.total > 0 ? stats.confirmed / stats.total : 0,
        averageConfirmationTime: this.metrics.averageConfirmationTime,
      });

    } catch (error) {
      this.logger.error('Metrics collection failed', error);
    }
  }

  /**
   * 执行清理任务
   */
  private async performCleanup(): Promise<void> {
    try {
      // 清理过期交易
      const cleanedCount = this.transactionManager.cleanupExpiredTransactions();
      
      if (cleanedCount > 0) {
        this.logger.info('Cleanup completed', { cleanedTransactions: cleanedCount });
      }

    } catch (error) {
      this.logger.error('Cleanup failed', error);
    }
  }

  /**
   * 检查警报条件
   */
  private async checkAlerts(): Promise<void> {
    try {
      const alerts: Alert[] = [];

      // 检查区块时间
      if (this.healthStatus.latency > this.config.alertThresholds.blockTime) {
        alerts.push({
          type: 'high_latency',
          severity: 'warning',
          message: `Network latency is high: ${this.healthStatus.latency}ms`,
          timestamp: Date.now(),
          data: { latency: this.healthStatus.latency },
        });
      }

      // 检查错误率
      if (this.healthStatus.errorRate > this.config.alertThresholds.errorRate) {
        alerts.push({
          type: 'high_error_rate',
          severity: 'critical',
          message: `Error rate is too high: ${(this.healthStatus.errorRate * 100).toFixed(2)}%`,
          timestamp: Date.now(),
          data: { errorRate: this.healthStatus.errorRate },
        });
      }

      // 检查失败交易数
      const stats = this.transactionManager.getTransactionStats();
      if (stats.failed > this.config.alertThresholds.failedTransactions) {
        alerts.push({
          type: 'high_failed_transactions',
          severity: 'warning',
          message: `Too many failed transactions: ${stats.failed}`,
          timestamp: Date.now(),
          data: { failedTransactions: stats.failed },
        });
      }

      // 检查网络状态
      if (this.healthStatus.status === 'unhealthy') {
        alerts.push({
          type: 'network_unhealthy',
          severity: 'critical',
          message: 'Network connection is unhealthy',
          timestamp: Date.now(),
          data: { networkStatus: this.healthStatus.status },
        });
      }

      // 发送警报
      for (const alert of alerts) {
        await this.sendAlert(alert);
      }

      if (alerts.length > 0) {
        this.logger.warn('Alerts generated', { count: alerts.length, types: alerts.map(a => a.type) });
      }

    } catch (error) {
      this.logger.error('Alert check failed', error);
    }
  }

  /**
   * 发送警报
   */
  private async sendAlert(alert: Alert): Promise<void> {
    try {
      // 调用注册的回调函数
      for (const callback of this.alertCallbacks) {
        try {
          await callback(alert);
        } catch (error) {
          this.logger.error('Alert callback failed', error);
        }
      }

      this.logger.warn('Alert sent', {
        type: alert.type,
        severity: alert.severity,
        message: alert.message,
      });

    } catch (error) {
      this.logger.error('Failed to send alert', error);
    }
  }

  /**
   * 注册警报回调
   */
  public addAlertCallback(callback: (alert: Alert) => void): void {
    this.alertCallbacks.push(callback);
  }

  /**
   * 移除警报回调
   */
  public removeAlertCallback(callback: (alert: Alert) => void): void {
    const index = this.alertCallbacks.indexOf(callback);
    if (index > -1) {
      this.alertCallbacks.splice(index, 1);
    }
  }

  /**
   * 获取当前指标
   */
  public getMetrics(): X402Metrics {
    return { ...this.metrics };
  }

  /**
   * 获取健康状态
   */
  public getHealthStatus(): X402HealthStatus {
    return { ...this.healthStatus };
  }

  /**
   * 获取监控统计
   */
  public getMonitoringStats(): any {
    return {
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      activeJobs: this.cronJobs.size,
      alertCallbacks: this.alertCallbacks.length,
      lastHealthCheck: this.healthStatus.timestamp,
      lastMetricsCollection: this.metrics.timestamp,
    };
  }

  /**
   * 手动触发健康检查
   */
  public async manualHealthCheck(): Promise<X402HealthStatus> {
    await this.performHealthCheck();
    return this.getHealthStatus();
  }

  /**
   * 手动收集指标
   */
  public async manualMetricsCollection(): Promise<X402Metrics> {
    await this.collectMetrics();
    return this.getMetrics();
  }
}

interface Alert {
  type: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  timestamp: number;
  data?: any;
}
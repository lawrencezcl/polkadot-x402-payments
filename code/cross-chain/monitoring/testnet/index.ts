/**
 * 跨链交易状态监控系统主入口
 */

import { EventEmitter } from 'events';
import {
  MonitoringConfig,
  TransactionStatus,
  MonitoringMetrics,
  HealthCheck
} from './types.js';
import { TransactionMonitor } from './transaction-monitor.js';
import { TimeoutRetryManager } from './timeout-retry-manager.js';
import { FailureAlertManager } from './failure-alert-manager.js';
import { TransactionAnalytics } from './transaction-analytics.js';
import { MonitoringDashboard } from './monitoring-dashboard.js';
import { MonitoringAPI } from './monitoring-api.js';
import { getConfig, validateConfig, printConfig } from './config.js';

export class CrossChainMonitoringSystem extends EventEmitter {
  private config: MonitoringConfig;
  private transactionMonitor: TransactionMonitor;
  private timeoutRetryManager: TimeoutRetryManager;
  private alertManager: FailureAlertManager;
  private analytics: TransactionAnalytics;
  private dashboard: MonitoringDashboard;
  private api: MonitoringAPI;
  private isRunning = false;

  constructor(config?: MonitoringConfig) {
    super();
    this.config = config || getConfig();
    
    // 验证配置
    const validation = validateConfig(this.config);
    if (!validation.valid) {
      throw new Error(`配置验证失败: ${validation.errors.join(', ')}`);
    }

    this.initializeComponents();
    this.setupEventHandlers();
  }

  /**
   * 初始化组件
   */
  private initializeComponents(): void {
    try {
      // 初始化交易监控器
      this.transactionMonitor = new TransactionMonitor(this.config.chains);

      // 初始化超时重试管理器
      this.timeoutRetryManager = new TimeoutRetryManager(
        this.config.timeout,
        this.config.retry
      );

      // 初始化告警管理器
      this.alertManager = new FailureAlertManager(this.config.alert);

      // 初始化分析器
      this.analytics = new TransactionAnalytics(this.config.database.retentionDays);

      // 初始化仪表板
      this.dashboard = new MonitoringDashboard(
        this.config.dashboard.port,
        this.config.dashboard.host,
        this.config.dashboard.refreshInterval
      );

      // 初始化API服务器
      this.api = new MonitoringAPI();

      console.log('所有组件初始化完成');
    } catch (error) {
      console.error('组件初始化失败:', error);
      throw error;
    }
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    // 交易监控器事件
    this.transactionMonitor.on('transactionUpdate', (transaction: TransactionStatus) => {
      this.handleTransactionUpdate(transaction);
    });

    this.transactionMonitor.on('transactionAdded', (transaction: TransactionStatus) => {
      this.handleTransactionAdded(transaction);
    });

    this.transactionMonitor.on('transactionRemoved', (transaction: TransactionStatus) => {
      this.handleTransactionRemoved(transaction);
    });

    this.transactionMonitor.on('chainUpdate', (stats) => {
      this.emit('chainUpdate', stats);
    });

    this.transactionMonitor.on('chainUnhealthy', (data) => {
      this.handleChainUnhealthy(data);
    });

    // 超时重试管理器事件
    this.timeoutRetryManager.on('transactionTimeout', (transaction: TransactionStatus) => {
      this.handleTransactionTimeout(transaction);
    });

    this.timeoutRetryManager.on('shouldRetry', (transaction: TransactionStatus) => {
      this.handleShouldRetry(transaction);
    });

    this.timeoutRetryManager.on('maxRetriesReached', (transaction: TransactionStatus) => {
      this.handleMaxRetriesReached(transaction);
    });

    this.timeoutRetryManager.on('transactionRetry', (transaction: TransactionStatus, delay: number) => {
      this.emit('transactionRetry', transaction, delay);
    });

    // 告警管理器事件
    this.alertManager.on('alertSent', (alert) => {
      this.emit('alertSent', alert);
    });

    this.alertManager.on('alertResolved', (alert) => {
      this.emit('alertResolved', alert);
    });

    this.alertManager.on('transactionFailed', (transaction: TransactionStatus, alert) => {
      this.emit('transactionFailed', transaction, alert);
    });

    this.alertManager.on('transactionTimeout', (transaction: TransactionStatus, alert) => {
      this.emit('transactionTimeout', transaction, alert);
    });

    this.alertManager.on('chainDisconnected', (chainName: string, alert) => {
      this.emit('chainDisconnected', chainName, alert);
    });

    this.alertManager.on('highErrorRate', (errorRate: number, threshold: number, alert) => {
      this.emit('highErrorRate', errorRate, threshold, alert);
    });

    // 仪表板事件
    this.dashboard.on('started', () => {
      console.log('仪表板已启动');
    });

    this.dashboard.on('stopped', () => {
      console.log('仪表板已停止');
    });

    // API事件
    this.api.on('started', () => {
      console.log('API服务器已启动');
    });

    this.api.on('stopped', () => {
      console.log('API服务器已停止');
    });
  }

  /**
   * 启动监控系统
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      throw new Error('监控系统已在运行');
    }

    try {
      printConfig(this.config);

      // 启动各个组件
      await this.transactionMonitor.start();
      console.log('✓ 交易监控器已启动');

      // 启动仪表板
      if (this.config.dashboard.enabled) {
        await this.dashboard.start();
        console.log('✓ 监控仪表板已启动');
      }

      // 启动API服务器
      await this.api.start(this.config.api.port, this.config.api.host);
      console.log('✓ API服务器已启动');

      this.isRunning = true;
      this.emit('started');

      console.log('🎉 跨链交易监控系统已完全启动');
      console.log(`📊 仪表板: http://${this.config.dashboard.host}:${this.config.dashboard.port}`);
      console.log(`🔌 API: http://${this.config.api.host}:${this.config.api.port}`);

    } catch (error) {
      console.error('启动监控系统失败:', error);
      await this.stop();
      throw error;
    }
  }

  /**
   * 停止监控系统
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    try {
      console.log('正在停止监控系统...');

      // 停止各个组件
      await this.transactionMonitor.stop();
      console.log('✓ 交易监控器已停止');

      await this.timeoutRetryManager.stop?.();
      console.log('✓ 超时重试管理器已停止');

      await this.dashboard.stop();
      console.log('✓ 监控仪表板已停止');

      await this.api.stop();
      console.log('✓ API服务器已停止');

      this.alertManager.cleanupExpiredAlerts();
      console.log('✓ 告警管理器已清理');

      this.isRunning = false;
      this.emit('stopped');

      console.log('跨链交易监控系统已停止');
    } catch (error) {
      console.error('停止监控系统时发生错误:', error);
    }
  }

  /**
   * 添加交易到监控
   */
  addTransaction(transaction: TransactionStatus): void {
    if (!this.isRunning) {
      throw new Error('监控系统未运行');
    }

    this.transactionMonitor.addTransaction(transaction);
    this.timeoutRetryManager.addTransaction(transaction);
  }

  /**
   * 更新交易状态
   */
  updateTransaction(transaction: TransactionStatus): void {
    if (!this.isRunning) {
      throw new Error('监控系统未运行');
    }

    this.transactionMonitor.updateTransaction(transaction);
    this.timeoutRetryManager.updateTransaction(transaction);
    this.analytics.updateTransaction(transaction);
  }

  /**
   * 获取系统状态
   */
  getSystemStatus(): {
    isRunning: boolean;
    uptime: number;
    components: {
      transactionMonitor: boolean;
      timeoutRetryManager: boolean;
      alertManager: boolean;
      analytics: boolean;
      dashboard: boolean;
      api: boolean;
    };
    statistics: any;
  } {
    return {
      isRunning: this.isRunning,
      uptime: process.uptime(),
      components: {
        transactionMonitor: true,
        timeoutRetryManager: true,
        alertManager: true,
        analytics: true,
        dashboard: this.config.dashboard.enabled,
        api: true
      },
      statistics: {
        transactions: this.analytics.getAggregatedStats(),
        alerts: this.alertManager.getStatistics(),
        timeoutRetry: this.timeoutRetryManager.getTimeoutStats()
      }
    };
  }

  /**
   * 获取监控指标
   */
  getMetrics(): MonitoringMetrics {
    return this.transactionMonitor.getMetrics();
  }

  /**
   * 获取仪表板数据
   */
  getDashboardData() {
    return this.analytics.getDashboardData();
  }

  /**
   * 获取配置
   */
  getConfig(): MonitoringConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<MonitoringConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    const validation = validateConfig(this.config);
    if (!validation.valid) {
      throw new Error(`配置验证失败: ${validation.errors.join(', ')}`);
    }

    this.emit('configUpdated', this.config);
  }

  /**
   * 处理交易状态更新
   */
  private handleTransactionUpdate(transaction: TransactionStatus): void {
    // 更新分析器
    this.analytics.updateTransaction(transaction);

    // 更新仪表板数据
    if (this.dashboard) {
      this.dashboard.updateDashboardData(this.analytics.getDashboardData());
    }

    // 检查是否需要告警
    if ([TransactionState.FAILED, TransactionState.TIMEOUT].includes(transaction.status)) {
      this.alertManager.handleTransactionFailure(transaction);
    }

    this.emit('transactionUpdate', transaction);
  }

  /**
   * 处理交易添加
   */
  private handleTransactionAdded(transaction: TransactionStatus): void {
    this.analytics.addTransaction(transaction);
    this.emit('transactionAdded', transaction);
  }

  /**
   * 处理交易移除
   */
  private handleTransactionRemoved(transaction: TransactionStatus): void {
    this.emit('transactionRemoved', transaction);
  }

  /**
   * 处理链不健康
   */
  private handleChainUnhealthy(data: { chain: string; timestamp: number }): void {
    this.alertManager.handleChainDisconnection(data.chain);
    this.emit('chainUnhealthy', data);
  }

  /**
   * 处理交易超时
   */
  private handleTransactionTimeout(transaction: TransactionStatus): void {
    this.alertManager.handleTransactionTimeout(transaction);
    this.analytics.updateTransaction({
      ...transaction,
      status: 'timeout' as any
    });
  }

  /**
   * 处理应该重试
   */
  private handleShouldRetry(transaction: TransactionStatus): void {
    // 这里应该实现实际的重试逻辑
    // 例如重新提交交易、重新确认等
    this.emit('shouldRetry', transaction);
  }

  /**
   * 处理达到最大重试次数
   */
  private handleMaxRetriesReached(transaction: TransactionStatus): void {
    const failedTransaction = {
      ...transaction,
      status: 'failed' as any,
      error: 'Max retries reached'
    };

    this.handleTransactionUpdate(failedTransaction);
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.removeAllListeners();
    
    if (this.transactionMonitor) {
      this.transactionMonitor.removeAllListeners();
    }
    
    if (this.timeoutRetryManager) {
      this.timeoutRetryManager.removeAllListeners();
      this.timeoutRetryManager.cleanup();
    }
    
    if (this.alertManager) {
      this.alertManager.removeAllListeners();
    }
    
    if (this.analytics) {
      this.analytics.removeAllListeners();
    }

    console.log('监控系统资源已清理');
  }
}

/**
 * 启动函数
 */
export async function startMonitoringSystem(config?: MonitoringConfig): Promise<CrossChainMonitoringSystem> {
  const system = new CrossChainMonitoringSystem(config);
  await system.start();
  return system;
}

/**
 * 停止函数
 */
export async function stopMonitoringSystem(system: CrossChainMonitoringSystem): Promise<void> {
  if (system) {
    await system.stop();
    system.cleanup();
  }
}

/**
 * 主函数
 */
async function main(): Promise<void> {
  const config = getConfig();
  const system = new CrossChainMonitoringSystem(config);

  // 处理进程退出
  process.on('SIGINT', async () => {
    console.log('收到 SIGINT 信号，正在关闭监控系统...');
    await system.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('收到 SIGTERM 信号，正在关闭监控系统...');
    await system.stop();
    process.exit(0);
  });

  try {
    await system.start();
    
    // 保持进程运行
    console.log('按 Ctrl+C 停止监控系统');
    
  } catch (error) {
    console.error('启动监控系统失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件，则启动监控系统
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}
/**
 * 确认机制监控仪表板
 * 提供实时监控和可视化界面
 */

import { ConfigManager } from '../config/confirmation-config';
import { Logger } from '../utils/logger';
import { BlockchainVerifier } from '../blockchain-verifier';
import { MultiChainCoordinator } from '../multi-chain-coordinator';
import { TimeoutRetryManager } from '../timeout-retry-manager';
import { NotificationSystem } from '../notification-system';

export interface MetricsData {
  timestamp: number;
  confirmations: {
    total: number;
    successful: number;
    failed: number;
    pending: number;
    successRate: number;
    averageConfirmationTime: number;
  };
  networks: {
    [network: string]: {
      status: 'online' | 'offline' | 'degraded';
      blockHeight: number;
      lastBlockTime: number;
      transactionCount: number;
      averageConfirmationTime: number;
    };
  };
  queue: {
    pendingTasks: number;
    processingTasks: number;
    failedTasks: number;
    averageWaitTime: number;
  };
  notifications: {
    sent: number;
    failed: number;
    channels: {
      [channel: string]: {
        sent: number;
        failed: number;
        lastActivity?: number;
      };
    };
  };
  performance: {
    cpuUsage: number;
    memoryUsage: number;
    uptime: number;
    requestsPerSecond: number;
  };
}

export interface AlertConfig {
  id: string;
  name: string;
  condition: string;
  threshold: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  channels: string[];
  cooldown: number; // 毫秒
  lastTriggered?: number;
}

export class MonitoringDashboard {
  private config: ConfigManager;
  private logger: Logger;
  private verifier: BlockchainVerifier;
  private coordinator: MultiChainCoordinator;
  private timeoutManager: TimeoutRetryManager;
  private notificationSystem: NotificationSystem;
  
  private metricsHistory: MetricsData[] = [];
  private alerts: Map<string, AlertConfig> = new Map();
  private alertCallbacks: Map<string, (alert: AlertConfig, data: MetricsData) => void> = new Map();
  
  private startTime: number;
  private isCollecting: boolean = false;
  private collectionInterval?: NodeJS.Timeout;

  constructor(
    config: ConfigManager,
    verifier: BlockchainVerifier,
    coordinator: MultiChainCoordinator,
    timeoutManager: TimeoutRetryManager,
    notificationSystem: NotificationSystem
  ) {
    this.config = config;
    this.logger = new Logger('MonitoringDashboard');
    this.verifier = verifier;
    this.coordinator = coordinator;
    this.timeoutManager = timeoutManager;
    this.notificationSystem = notificationSystem;
    this.startTime = Date.now();
    
    this.initializeAlerts();
  }

  /**
   * 启动监控数据收集
   */
  public startMonitoring(): void {
    if (this.isCollecting) {
      this.logger.warn('Monitoring already started');
      return;
    }

    const interval = this.config.getConfig().monitoring.metricsInterval * 1000;
    
    this.collectionInterval = setInterval(async () => {
      try {
        await this.collectMetrics();
      } catch (error) {
        this.logger.error('Error collecting metrics:', error);
      }
    }, interval);

    this.isCollecting = true;
    this.logger.info(`Monitoring started with ${interval}ms interval`);
  }

  /**
   * 停止监控数据收集
   */
  public stopMonitoring(): void {
    if (!this.isCollecting) {
      this.logger.warn('Monitoring not started');
      return;
    }

    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
      this.collectionInterval = undefined;
    }

    this.isCollecting = false;
    this.logger.info('Monitoring stopped');
  }

  /**
   * 收集指标数据
   */
  private async collectMetrics(): Promise<void> {
    const metrics = await this.generateMetrics();
    this.metricsHistory.push(metrics);
    
    // 保持历史记录在合理范围内
    this.trimMetricsHistory();
    
    // 检查告警
    await this.checkAlerts(metrics);
  }

  /**
   * 生成指标数据
   */
  private async generateMetrics(): Promise<MetricsData> {
    const timestamp = Date.now();

    // 获取确认统计
    const payments = this.coordinator.getAllPayments();
    const totalConfirmations = payments.length;
    const successfulConfirmations = payments.filter(p => p.status === 'confirmed').length;
    const failedConfirmations = payments.filter(p => p.status === 'failed').length;
    const pendingConfirmations = payments.filter(p => p.status === 'pending').length;

    // 获取网络状态
    const networks: MetricsData['networks'] = {};
    const networkStatuses = this.verifier.getConnectionStatus();
    
    for (const [network, status] of networkStatuses) {
      const blockInfo = await this.verifier.getCurrentBlockInfo(network);
      networks[network] = {
        status: status ? 'online' : 'offline',
        blockHeight: blockInfo?.number || 0,
        lastBlockTime: blockInfo?.timestamp || 0,
        transactionCount: 0, // 需要从其他地方获取
        averageConfirmationTime: 0 // 需要从历史数据计算
      };
    }

    // 获取队列状态
    const queueStatus = this.coordinator.getQueueStatus();

    // 获取通知统计
    const notificationStats = this.notificationSystem.getChannelStats();

    // 获取性能指标
    const performance = this.getPerformanceMetrics();

    return {
      timestamp,
      confirmations: {
        total: totalConfirmations,
        successful: successfulConfirmations,
        failed: failedConfirmations,
        pending: pendingConfirmations,
        successRate: totalConfirmations > 0 ? successfulConfirmations / totalConfirmations : 0,
        averageConfirmationTime: 0 // 需要从历史数据计算
      },
      networks,
      queue: {
        pendingTasks: queueStatus.queueLength,
        processingTasks: queueStatus.processing ? 1 : 0,
        failedTasks: 0, // 需要从timeout manager获取
        averageWaitTime: 0 // 需要计算
      },
      notifications: {
        sent: Object.values(notificationStats).reduce((sum, stat) => sum + (stat?.sent || 0), 0),
        failed: Object.values(notificationStats).reduce((sum, stat) => sum + (stat?.failed || 0), 0),
        channels: notificationStats
      },
      performance
    };
  }

  /**
   * 获取性能指标
   */
  private getPerformanceMetrics(): MetricsData['performance'] {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    return {
      cpuUsage: (cpuUsage.user + cpuUsage.system) / 1000000, // 转换为百分比
      memoryUsage: memUsage.heapUsed / memUsage.heapTotal * 100,
      uptime: Date.now() - this.startTime,
      requestsPerSecond: 0 // 需要从请求统计计算
    };
  }

  /**
   * 初始化告警配置
   */
  private initializeAlerts(): void {
    const alertConfigs: Omit<AlertConfig, 'id'>[] = [
      {
        name: 'High Failure Rate',
        condition: 'confirmations.successRate < 0.95',
        threshold: 0.95,
        severity: 'high',
        enabled: true,
        channels: ['email', 'webhook'],
        cooldown: 300000 // 5分钟
      },
      {
        name: 'Network Offline',
        condition: 'networks.*.status == "offline"',
        threshold: 1,
        severity: 'critical',
        enabled: true,
        channels: ['email', 'webhook', 'websocket'],
        cooldown: 60000 // 1分钟
      },
      {
        name: 'High Queue Depth',
        condition: 'queue.pendingTasks > 100',
        threshold: 100,
        severity: 'medium',
        enabled: true,
        channels: ['webhook'],
        cooldown: 120000 // 2分钟
      },
      {
        name: 'High Memory Usage',
        condition: 'performance.memoryUsage > 80',
        threshold: 80,
        severity: 'medium',
        enabled: true,
        channels: ['webhook'],
        cooldown: 300000 // 5分钟
      }
    ];

    for (const config of alertConfigs) {
      const id = this.generateAlertId(config.name);
      this.alerts.set(id, { id, ...config });
    }
  }

  /**
   * 生成告警ID
   */
  private generateAlertId(name: string): string {
    return name.toLowerCase().replace(/\s+/g, '_');
  }

  /**
   * 检查告警条件
   */
  private async checkAlerts(metrics: MetricsData): Promise<void> {
    for (const alert of this.alerts.values()) {
      if (!alert.enabled) continue;

      try {
        const triggered = this.evaluateAlertCondition(alert.condition, metrics);
        
        if (triggered && this.shouldTriggerAlert(alert)) {
          await this.triggerAlert(alert, metrics);
          alert.lastTriggered = Date.now();
        }
      } catch (error) {
        this.logger.error(`Error checking alert ${alert.name}:`, error);
      }
    }
  }

  /**
   * 评估告警条件
   */
  private evaluateAlertCondition(condition: string, metrics: MetricsData): boolean {
    try {
      // 简单的条件评估器 - 在实际应用中可能需要更复杂的解析器
      if (condition.includes('confirmations.successRate')) {
        return metrics.confirmations.successRate < 0.95;
      }
      
      if (condition.includes('networks.*.status')) {
        return Object.values(metrics.networks).some(net => net.status === 'offline');
      }
      
      if (condition.includes('queue.pendingTasks')) {
        return metrics.queue.pendingTasks > 100;
      }
      
      if (condition.includes('performance.memoryUsage')) {
        return metrics.performance.memoryUsage > 80;
      }

      return false;
    } catch (error) {
      this.logger.error(`Error evaluating condition "${condition}":`, error);
      return false;
    }
  }

  /**
   * 检查是否应该触发告警
   */
  private shouldTriggerAlert(alert: AlertConfig): boolean {
    if (!alert.lastTriggered) return true;
    
    return Date.now() - alert.lastTriggered > alert.cooldown;
  }

  /**
   * 触发告警
   */
  private async triggerAlert(alert: AlertConfig, metrics: MetricsData): Promise<void> {
    this.logger.warn(`Alert triggered: ${alert.name}`, { severity: alert.severity, condition: alert.condition });
    
    // 调用注册的回调函数
    const callback = this.alertCallbacks.get(alert.id);
    if (callback) {
      try {
        callback(alert, metrics);
      } catch (error) {
        this.logger.error(`Error in alert callback for ${alert.name}:`, error);
      }
    }
  }

  /**
   * 注册告警回调
   */
  public registerAlertCallback(alertId: string, callback: (alert: AlertConfig, data: MetricsData) => void): void {
    this.alertCallbacks.set(alertId, callback);
  }

  /**
   * 添加自定义告警
   */
  public addAlert(config: Omit<AlertConfig, 'id'>): string {
    const id = this.generateAlertId(config.name);
    const alert: AlertConfig = { id, ...config };
    this.alerts.set(id, alert);
    return id;
  }

  /**
   * 删除告警
   */
  public removeAlert(alertId: string): boolean {
    const deleted = this.alerts.delete(alertId);
    if (deleted) {
      this.alertCallbacks.delete(alertId);
    }
    return deleted;
  }

  /**
   * 获取当前指标
   */
  public getCurrentMetrics(): MetricsData | null {
    return this.metricsHistory.length > 0 ? this.metricsHistory[this.metricsHistory.length - 1] : null;
  }

  /**
   * 获取指标历史
   */
  public getMetricsHistory(limit?: number): MetricsData[] {
    if (limit) {
      return this.metricsHistory.slice(-limit);
    }
    return [...this.metricsHistory];
  }

  /**
   * 获取告警配置
   */
  public getAlerts(): AlertConfig[] {
    return Array.from(this.alerts.values());
  }

  /**
   * 获取告警统计
   */
  public getAlertStats(): {
    total: number;
    enabled: number;
    disabled: number;
    bySeverity: Record<string, number>;
  } {
    const alerts = Array.from(this.alerts.values());
    const bySeverity: Record<string, number> = {};

    for (const alert of alerts) {
      bySeverity[alert.severity] = (bySeverity[alert.severity] || 0) + 1;
    }

    return {
      total: alerts.length,
      enabled: alerts.filter(a => a.enabled).length,
      disabled: alerts.filter(a => !a.enabled).length,
      bySeverity
    };
  }

  /**
   * 修剪指标历史
   */
  private trimMetricsHistory(): void {
    const maxHistory = 1000; // 保留最近1000条记录
    
    if (this.metricsHistory.length > maxHistory) {
      this.metricsHistory = this.metricsHistory.slice(-maxHistory);
    }
  }

  /**
   * 导出监控数据
   */
  public exportData(): {
    metrics: MetricsData[];
    alerts: AlertConfig[];
    summary: {
      startTime: number;
      endTime: number;
      totalCollections: number;
    };
  } {
    return {
      metrics: [...this.metricsHistory],
      alerts: this.getAlerts(),
      summary: {
        startTime: this.startTime,
        endTime: Date.now(),
        totalCollections: this.metricsHistory.length
      }
    };
  }

  /**
   * 清理资源
   */
  public cleanup(): void {
    this.stopMonitoring();
    this.metricsHistory = [];
    this.alerts.clear();
    this.alertCallbacks.clear();
    this.logger.info('Monitoring dashboard cleanup completed');
  }
}
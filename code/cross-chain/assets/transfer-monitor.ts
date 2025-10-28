/**
 * 资产转移监控模块
 */

import { EventEmitter } from 'events';
import { CrossChainTransfer, TransferMetrics, TransferStatus } from './types';
import { Logger, TimeUtils } from './utils';
import { MONITORING_CONFIG } from './config';

export interface MonitoringAlert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  transferId?: string;
  timestamp: number;
  resolved: boolean;
  metadata?: Record<string, any>;
}

export enum AlertType {
  HIGH_FAILURE_RATE = 'high_failure_rate',
  LONG_TRANSFER_TIME = 'long_transfer_time',
  MANY_PENDING_TRANSFERS = 'many_pending_transfers',
  NETWORK_ISSUE = 'network_issue',
  BRIDGE_ERROR = 'bridge_error',
  SUSPICIOUS_ACTIVITY = 'suspicious_activity',
  SYSTEM_OVERLOAD = 'system_overload'
}

export enum AlertSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  uptime: number;
  lastCheck: number;
  metrics: {
    cpuUsage: number;
    memoryUsage: number;
    activeConnections: number;
    queueSize: number;
  };
  alerts: MonitoringAlert[];
}

export interface ChainHealth {
  chainId: number;
  status: 'healthy' | 'degraded' | 'unhealthy';
  blockNumber: number;
  blockTime: number;
  pendingTransactions: number;
  gasPrice: number;
  lastUpdate: number;
}

export class TransferMonitor extends EventEmitter {
  private metrics: TransferMetrics;
  private alerts: Map<string, MonitoringAlert> = new Map();
  private systemHealth: SystemHealth;
  private chainHealth: Map<number, ChainHealth> = new Map();
  private monitoringInterval?: NodeJS.Timeout;
  private alertCallbacks: Map<AlertType, (alert: MonitoringAlert) => Promise<void>> = new Map();

  constructor() {
    super();
    this.metrics = this.initializeMetrics();
    this.systemHealth = this.initializeSystemHealth();
    this.initializeAlertCallbacks();
  }

  /**
   * 初始化指标
   */
  private initializeMetrics(): TransferMetrics {
    return {
      totalTransfers: 0,
      successfulTransfers: 0,
      failedTransfers: 0,
      pendingTransfers: 0,
      averageTime: 0,
      volume24h: '0',
      fees24h: '0',
      activeTransfers: 0
    };
  }

  /**
   * 初始化系统健康状态
   */
  private initializeSystemHealth(): SystemHealth {
    return {
      status: 'healthy',
      uptime: Date.now(),
      lastCheck: Date.now(),
      metrics: {
        cpuUsage: 0,
        memoryUsage: 0,
        activeConnections: 0,
        queueSize: 0
      },
      alerts: []
    };
  }

  /**
   * 初始化告警回调
   */
  private initializeAlertCallbacks(): void {
    this.alertCallbacks.set(AlertType.HIGH_FAILURE_RATE, this.handleHighFailureRate.bind(this));
    this.alertCallbacks.set(AlertType.LONG_TRANSFER_TIME, this.handleLongTransferTime.bind(this));
    this.alertCallbacks.set(AlertType.MANY_PENDING_TRANSFERS, this.handleManyPendingTransfers.bind(this));
    this.alertCallbacks.set(AlertType.NETWORK_ISSUE, this.handleNetworkIssue.bind(this));
    this.alertCallbacks.set(AlertType.BRIDGE_ERROR, this.handleBridgeError.bind(this));
    this.alertCallbacks.set(AlertType.SUSPICIOUS_ACTIVITY, this.handleSuspiciousActivity.bind(this));
    this.alertCallbacks.set(AlertType.SYSTEM_OVERLOAD, this.handleSystemOverload.bind(this));
  }

  /**
   * 开始监控
   */
  startMonitoring(): void {
    if (this.monitoringInterval) {
      Logger.warn('监控已在运行中');
      return;
    }

    Logger.info('开始资产转移监控');

    // 设置监控间隔
    this.monitoringInterval = setInterval(() => {
      this.performMonitoringCycle();
    }, MONITORING_CONFIG.MONITORING_INTERVAL);

    // 触发开始事件
    this.emit('monitoringStarted');
  }

  /**
   * 停止监控
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = undefined;
      Logger.info('已停止资产转移监控');
    }

    this.emit('monitoringStopped');
  }

  /**
   * 执行监控周期
   */
  private async performMonitoringCycle(): Promise<void> {
    try {
      await Promise.all([
        this.updateMetrics(),
        this.checkSystemHealth(),
        this.checkChainHealth(),
        this.checkAlerts(),
        this.cleanupOldAlerts()
      ]);

      this.emit('monitoringCycleCompleted', {
        timestamp: Date.now(),
        metrics: this.metrics,
        systemHealth: this.systemHealth
      });

    } catch (error) {
      Logger.error('监控周期执行失败', error);
      this.emit('monitoringError', error);
    }
  }

  /**
   * 更新指标
   */
  private async updateMetrics(): Promise<void> {
    try {
      // 这里应该从实际数据源获取指标
      // 示例实现
      
      this.emit('metricsUpdated', this.metrics);

    } catch (error) {
      Logger.error('更新指标失败', error);
    }
  }

  /**
   * 检查系统健康状态
   */
  private async checkSystemHealth(): Promise<void> {
    try {
      // 检查CPU使用率
      const cpuUsage = await this.getCpuUsage();
      
      // 检查内存使用率
      const memoryUsage = await this.getMemoryUsage();
      
      // 检查活跃连接数
      const activeConnections = await this.getActiveConnections();
      
      // 检查队列大小
      const queueSize = await this.getQueueSize();

      this.systemHealth.metrics = {
        cpuUsage,
        memoryUsage,
        activeConnections,
        queueSize
      };

      // 评估系统状态
      this.evaluateSystemStatus();

      this.systemHealth.lastCheck = Date.now();

      this.emit('systemHealthChecked', this.systemHealth);

    } catch (error) {
      Logger.error('检查系统健康状态失败', error);
    }
  }

  /**
   * 检查链健康状态
   */
  private async checkChainHealth(): Promise<void> {
    try {
      // 这里应该检查各个链的健康状态
      // 示例实现
      
      const chainIds = [1, 137, 42161]; // 示例链ID
      
      for (const chainId of chainIds) {
        const health: ChainHealth = {
          chainId,
          status: 'healthy',
          blockNumber: 0,
          blockTime: 0,
          pendingTransactions: 0,
          gasPrice: 0,
          lastUpdate: Date.now()
        };

        // 模拟健康检查
        if (Math.random() < 0.1) {
          health.status = 'degraded';
        }

        this.chainHealth.set(chainId, health);
      }

      this.emit('chainHealthChecked', Array.from(this.chainHealth.values()));

    } catch (error) {
      Logger.error('检查链健康状态失败', error);
    }
  }

  /**
   * 检查告警条件
   */
  private async checkAlerts(): Promise<void> {
    try {
      // 检查失败率
      await this.checkFailureRate();
      
      // 检查转移时间
      await this.checkTransferTime();
      
      // 检查待处理转移
      await this.checkPendingTransfers();
      
      // 检查网络问题
      await this.checkNetworkIssues();
      
      // 检查桥接错误
      await this.checkBridgeErrors();
      
      // 检查可疑活动
      await this.checkSuspiciousActivity();
      
      // 检查系统过载
      await this.checkSystemOverload();

    } catch (error) {
      Logger.error('检查告警条件失败', error);
    }
  }

  /**
   * 检查失败率
   */
  private async checkFailureRate(): Promise<void> {
    const failureRate = this.metrics.totalTransfers > 0 
      ? this.metrics.failedTransfers / this.metrics.totalTransfers 
      : 0;

    if (failureRate > MONITORING_CONFIG.ALERT_THRESHOLDS.FAILED_TRANSFER_RATE) {
      await this.createAlert({
        type: AlertType.HIGH_FAILURE_RATE,
        severity: failureRate > 0.1 ? AlertSeverity.CRITICAL : AlertSeverity.HIGH,
        title: '高失败率告警',
        message: `转移失败率 ${(failureRate * 100).toFixed(2)}% 超过阈值 ${(MONITORING_CONFIG.ALERT_THRESHOLDS.FAILED_TRANSFER_RATE * 100).toFixed(2)}%`,
        metadata: { failureRate, threshold: MONITORING_CONFIG.ALERT_THRESHOLDS.FAILED_TRANSFER_RATE }
      });
    }
  }

  /**
   * 检查转移时间
   */
  private async checkTransferTime(): Promise<void> {
    if (this.metrics.averageTime > MONITORING_CONFIG.ALERT_THRESHOLDS.AVERAGE_TRANSFER_TIME) {
      await this.createAlert({
        type: AlertType.LONG_TRANSFER_TIME,
        severity: AlertSeverity.MEDIUM,
        title: '转移时间过长告警',
        message: `平均转移时间 ${TimeUtils.formatTime(this.metrics.averageTime)} 超过阈值 ${TimeUtils.formatTime(MONITORING_CONFIG.ALERT_THRESHOLDS.AVERAGE_TRANSFER_TIME)}`,
        metadata: { 
          averageTime: this.metrics.averageTime, 
          threshold: MONITORING_CONFIG.ALERT_THRESHOLDS.AVERAGE_TRANSFER_TIME 
        }
      });
    }
  }

  /**
   * 检查待处理转移
   */
  private async checkPendingTransfers(): Promise<void> {
    if (this.metrics.pendingTransfers > MONITORING_CONFIG.ALERT_THRESHOLDS.PENDING_TRANSFER_COUNT) {
      await this.createAlert({
        type: AlertType.MANY_PENDING_TRANSFERS,
        severity: AlertSeverity.MEDIUM,
        title: '待处理转移过多告警',
        message: `待处理转移数量 ${this.metrics.pendingTransfers} 超过阈值 ${MONITORING_CONFIG.ALERT_THRESHOLDS.PENDING_TRANSFER_COUNT}`,
        metadata: { 
          pendingCount: this.metrics.pendingTransfers, 
          threshold: MONITORING_CONFIG.ALERT_THRESHOLDS.PENDING_TRANSFER_COUNT 
        }
      });
    }
  }

  /**
   * 检查网络问题
   */
  private async checkNetworkIssues(): Promise<void> {
    const unhealthyChains = Array.from(this.chainHealth.values())
      .filter(chain => chain.status === 'unhealthy');

    if (unhealthyChains.length > 0) {
      await this.createAlert({
        type: AlertType.NETWORK_ISSUE,
        severity: AlertSeverity.HIGH,
        title: '网络问题告警',
        message: `${unhealthyChains.length} 条链出现网络问题`,
        metadata: { unhealthyChains: unhealthyChains.map(c => c.chainId) }
      });
    }
  }

  /**
   * 检查桥接错误
   */
  private async checkBridgeErrors(): Promise<void> {
    // 这里应该检查桥接相关的错误
    // 示例实现
    
  }

  /**
   * 检查可疑活动
   */
  private async checkSuspiciousActivity(): Promise<void> {
    // 这里应该检查可疑活动
    // 例如：大额转移、频繁转移等
    // 示例实现
    
  }

  /**
   * 检查系统过载
   */
  private async checkSystemOverload(): Promise<void> {
    const { cpuUsage, memoryUsage, queueSize } = this.systemHealth.metrics;

    if (cpuUsage > 90 || memoryUsage > 90 || queueSize > 1000) {
      await this.createAlert({
        type: AlertType.SYSTEM_OVERLOAD,
        severity: AlertSeverity.CRITICAL,
        title: '系统过载告警',
        message: `系统资源使用率过高: CPU ${cpuUsage.toFixed(1)}%, 内存 ${memoryUsage.toFixed(1)}%, 队列 ${queueSize}`,
        metadata: { cpuUsage, memoryUsage, queueSize }
      });
    }
  }

  /**
   * 创建告警
   */
  async createAlert(alertData: {
    type: AlertType;
    severity: AlertSeverity;
    title: string;
    message: string;
    transferId?: string;
    metadata?: Record<string, any>;
  }): Promise<void> {
    try {
      const alert: MonitoringAlert = {
        id: this.generateAlertId(),
        ...alertData,
        timestamp: Date.now(),
        resolved: false
      };

      this.alerts.set(alert.id, alert);
      this.systemHealth.alerts.push(alert);

      // 触发告警事件
      this.emit('alertCreated', alert);

      // 调用告警回调
      const callback = this.alertCallbacks.get(alert.type);
      if (callback) {
        await callback(alert);
      }

      Logger.warn(`告警已创建: ${alert.title} - ${alert.message}`);

    } catch (error) {
      Logger.error('创建告警失败', error);
    }
  }

  /**
   * 解决告警
   */
  async resolveAlert(alertId: string): Promise<void> {
    try {
      const alert = this.alerts.get(alertId);
      if (!alert) {
        throw new Error(`告警未找到: ${alertId}`);
      }

      alert.resolved = true;
      this.emit('alertResolved', alert);

      Logger.info(`告警已解决: ${alert.title}`);

    } catch (error) {
      Logger.error('解决告警失败', error);
      throw error;
    }
  }

  /**
   * 获取告警
   */
  getAlert(alertId: string): MonitoringAlert | null {
    return this.alerts.get(alertId) || null;
  }

  /**
   * 获取所有告警
   */
  getAllAlerts(): MonitoringAlert[] {
    return Array.from(this.alerts.values());
  }

  /**
   * 获取未解决的告警
   */
  getUnresolvedAlerts(): MonitoringAlert[] {
    return Array.from(this.alerts.values()).filter(alert => !alert.resolved);
  }

  /**
   * 获取系统健康状态
   */
  getSystemHealth(): SystemHealth {
    return { ...this.systemHealth };
  }

  /**
   * 获取链健康状态
   */
  getChainHealth(chainId?: number): ChainHealth | ChainHealth[] {
    if (chainId) {
      return this.chainHealth.get(chainId) || {
        chainId,
        status: 'unhealthy',
        blockNumber: 0,
        blockTime: 0,
        pendingTransactions: 0,
        gasPrice: 0,
        lastUpdate: Date.now()
      };
    }
    return Array.from(this.chainHealth.values());
  }

  /**
   * 获取指标
   */
  getMetrics(): TransferMetrics {
    return { ...this.metrics };
  }

  /**
   * 评估系统状态
   */
  private evaluateSystemStatus(): void {
    const { cpuUsage, memoryUsage, queueSize } = this.systemHealth.metrics;
    const alertCount = this.getUnresolvedAlerts().length;

    if (cpuUsage > 95 || memoryUsage > 95 || queueSize > 2000 || alertCount > 10) {
      this.systemHealth.status = 'unhealthy';
    } else if (cpuUsage > 80 || memoryUsage > 80 || queueSize > 1000 || alertCount > 5) {
      this.systemHealth.status = 'degraded';
    } else {
      this.systemHealth.status = 'healthy';
    }
  }

  /**
   * 获取CPU使用率
   */
  private async getCpuUsage(): Promise<number> {
    // 这里应该实现获取CPU使用率的逻辑
    // 示例实现
    return Math.random() * 100;
  }

  /**
   * 获取内存使用率
   */
  private async getMemoryUsage(): Promise<number> {
    // 这里应该实现获取内存使用率的逻辑
    // 示例实现
    return Math.random() * 100;
  }

  /**
   * 获取活跃连接数
   */
  private async getActiveConnections(): Promise<number> {
    // 这里应该实现获取活跃连接数的逻辑
    // 示例实现
    return Math.floor(Math.random() * 100);
  }

  /**
   * 获取队列大小
   */
  private async getQueueSize(): Promise<number> {
    // 这里应该实现获取队列大小的逻辑
    // 示例实现
    return Math.floor(Math.random() * 500);
  }

  /**
   * 清理过期告警
   */
  private async cleanupOldAlerts(): Promise<void> {
    const now = Date.now();
    const maxAge = MONITORING_CONFIG.METRICS_RETENTION;
    
    const expiredAlerts: string[] = [];
    
    for (const [alertId, alert] of this.alerts.entries()) {
      if (now - alert.timestamp > maxAge) {
        expiredAlerts.push(alertId);
      }
    }

    for (const alertId of expiredAlerts) {
      this.alerts.delete(alertId);
      // 从系统健康状态中移除
      const index = this.systemHealth.alerts.findIndex(a => a.id === alertId);
      if (index >= 0) {
        this.systemHealth.alerts.splice(index, 1);
      }
    }

    if (expiredAlerts.length > 0) {
      Logger.info(`清理了 ${expiredAlerts.length} 个过期告警`);
    }
  }

  /**
   * 生成告警ID
   */
  private generateAlertId(): string {
    return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 告警处理方法
   */
  private async handleHighFailureRate(alert: MonitoringAlert): Promise<void> {
    Logger.error('高失败率告警处理', alert);
    // 这里应该实现高失败率的具体处理逻辑
  }

  private async handleLongTransferTime(alert: MonitoringAlert): Promise<void> {
    Logger.warn('转移时间过长告警处理', alert);
    // 这里应该实现转移时间过长的处理逻辑
  }

  private async handleManyPendingTransfers(alert: MonitoringAlert): Promise<void> {
    Logger.warn('待处理转移过多告警处理', alert);
    // 这里应该实现待处理转移过多的处理逻辑
  }

  private async handleNetworkIssue(alert: MonitoringAlert): Promise<void> {
    Logger.error('网络问题告警处理', alert);
    // 这里应该实现网络问题的处理逻辑
  }

  private async handleBridgeError(alert: MonitoringAlert): Promise<void> {
    Logger.error('桥接错误告警处理', alert);
    // 这里应该实现桥接错误的处理逻辑
  }

  private async handleSuspiciousActivity(alert: MonitoringAlert): Promise<void> {
    Logger.warn('可疑活动告警处理', alert);
    // 这里应该实现可疑活动的处理逻辑
  }

  private async handleSystemOverload(alert: MonitoringAlert): Promise<void> {
    Logger.error('系统过载告警处理', alert);
    // 这里应该实现系统过载的处理逻辑
  }

  /**
   * 导出监控数据
   */
  exportData(): {
    metrics: TransferMetrics;
    alerts: MonitoringAlert[];
    systemHealth: SystemHealth;
    chainHealth: ChainHealth[];
  } {
    return {
      metrics: this.metrics,
      alerts: this.getAllAlerts(),
      systemHealth: this.systemHealth,
      chainHealth: Array.from(this.chainHealth.values())
    };
  }

  /**
   * 获取监控统计
   */
  getStatistics(): {
    uptime: number;
    totalMonitoringCycles: number;
    totalAlerts: number;
    unresolvedAlerts: number;
    averageSystemLoad: number;
    chainAvailability: Record<number, number>;
  } {
    const uptime = Date.now() - this.systemHealth.uptime;
    const alerts = this.getAllAlerts();
    const unresolvedAlerts = this.getUnresolvedAlerts();
    
    const chainAvailability: Record<number, number> = {};
    for (const [chainId, health] of this.chainHealth.entries()) {
      chainAvailability[chainId] = health.status === 'healthy' ? 100 : 0;
    }

    return {
      uptime,
      totalMonitoringCycles: 0, // 这里应该实现计数
      totalAlerts: alerts.length,
      unresolvedAlerts: unresolvedAlerts.length,
      averageSystemLoad: (this.systemHealth.metrics.cpuUsage + this.systemHealth.metrics.memoryUsage) / 2,
      chainAvailability
    };
  }
}
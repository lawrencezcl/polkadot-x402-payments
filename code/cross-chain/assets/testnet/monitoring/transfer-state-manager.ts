/**
 * 跨链资产转移监控和状态跟踪系统
 */

import { 
  TESTNET_NETWORKS, 
  TESTNET_MONITORING,
  TESTNET_TIMEOUTS 
} from '../config/networks';
import { 
  CrossChainTransfer, 
  TransferStatus, 
  TransferMetrics,
  ChainConfig 
} from '../../types';
import { EventEmitter } from 'events';

export interface TransferState {
  transferId: string;
  currentStatus: TransferStatus;
  statusHistory: StatusChange[];
  lastUpdate: number;
  progress: number; // 0-100
  estimatedCompletion?: number;
  errors: string[];
  warnings: string[];
}

export interface StatusChange {
  status: TransferStatus;
  timestamp: number;
  blockNumber?: number;
  txHash?: string;
  message?: string;
}

export interface MonitoringAlert {
  id: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: number;
  transferId?: string;
  metadata?: Record<string, any>;
  acknowledged: boolean;
  resolved: boolean;
}

export enum AlertType {
  TRANSFER_FAILED = 'transfer_failed',
  TRANSFER_TIMEOUT = 'transfer_timeout',
  NETWORK_ERROR = 'network_error',
  GAS_PRICE_SPIKE = 'gas_price_spike',
  UNUSUAL_VOLUME = 'unusual_volume',
  SYSTEM_ERROR = 'system_error',
  SECURITY_ALERT = 'security_alert'
}

export enum AlertSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export class TransferStateManager {
  private states: Map<string, TransferState> = new Map();
  private eventEmitter: EventEmitter;
  private alertHistory: MonitoringAlert[] = [];
  private metrics: TransferMetrics;
  private monitoringInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.eventEmitter = new EventEmitter();
    this.metrics = this.initializeMetrics();
    this.startMonitoring();
  }

  /**
   * 创建新的转移状态跟踪
   */
  createTransferState(transfer: CrossChainTransfer): void {
    const state: TransferState = {
      transferId: transfer.id,
      currentStatus: transfer.status,
      statusHistory: [{
        status: transfer.status,
        timestamp: transfer.timestamp,
        txHash: transfer.txHash,
        message: '转移创建'
      }],
      lastUpdate: Date.now(),
      progress: this.calculateProgress(transfer.status),
      errors: [],
      warnings: []
    };

    this.states.set(transfer.id, state);
    this.eventEmitter.emit('stateCreated', state);
    this.updateMetrics();
  }

  /**
   * 更新转移状态
   */
  updateTransferStatus(
    transferId: string, 
    status: TransferStatus, 
    metadata?: {
      blockNumber?: number;
      txHash?: string;
      message?: string;
      error?: string;
    }
  ): void {
    const state = this.states.get(transferId);
    if (!state) {
      throw new Error(`Transfer state not found: ${transferId}`);
    }

    const previousStatus = state.currentStatus;
    state.currentStatus = status;
    state.lastUpdate = Date.now();
    state.progress = this.calculateProgress(status);

    const statusChange: StatusChange = {
      status,
      timestamp: Date.now(),
      blockNumber: metadata?.blockNumber,
      txHash: metadata?.txHash,
      message: metadata?.message
    };

    state.statusHistory.push(statusChange);

    // 处理错误和警告
    if (metadata?.error) {
      state.errors.push(metadata.error);
      this.createAlert({
        type: AlertType.TRANSFER_FAILED,
        severity: AlertSeverity.HIGH,
        title: '转移失败',
        message: metadata.error,
        transferId,
        metadata
      });
    }

    // 检查超时
    if (this.isTransferTimeout(state)) {
      this.handleTransferTimeout(transferId);
    }

    // 检查状态变更
    this.checkStatusTransition(transferId, previousStatus, status);

    this.eventEmitter.emit('statusUpdated', { transferId, state, metadata });
    this.updateMetrics();
  }

  /**
   * 获取转移状态
   */
  getTransferState(transferId: string): TransferState | null {
    return this.states.get(transferId) || null;
  }

  /**
   * 获取所有活跃转移
   */
  getActiveTransfers(): TransferState[] {
    const activeStatuses = [
      TransferStatus.PENDING,
      TransferStatus.LOCKED,
      TransferStatus.VERIFIED,
      TransferStatus.BRIDGING,
      TransferStatus.UNLOCKED
    ];

    return Array.from(this.states.values()).filter(state => 
      activeStatuses.includes(state.currentStatus)
    );
  }

  /**
   * 获取转移指标
   */
  getMetrics(): TransferMetrics {
    return { ...this.metrics };
  }

  /**
   * 获取监控告警
   */
  getAlerts(includeResolved: boolean = false): MonitoringAlert[] {
    return this.alertHistory.filter(alert => 
      includeResolved || !alert.resolved
    );
  }

  /**
   * 确认告警
   */
  acknowledgeAlert(alertId: string): void {
    const alert = this.alertHistory.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      this.eventEmitter.emit('alertAcknowledged', alert);
    }
  }

  /**
   * 解决告警
   */
  resolveAlert(alertId: string): void {
    const alert = this.alertHistory.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
      this.eventEmitter.emit('alertResolved', alert);
    }
  }

  /**
   * 订阅状态更新事件
   */
  onStatusUpdate(callback: (data: any) => void): void {
    this.eventEmitter.on('statusUpdated', callback);
  }

  /**
   * 订阅告警事件
   */
  onAlert(callback: (alert: MonitoringAlert) => void): void {
    this.eventEmitter.on('alertCreated', callback);
  }

  /**
   * 停止监控
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }

  // 私有方法
  private calculateProgress(status: TransferStatus): number {
    const progressMap: Record<TransferStatus, number> = {
      [TransferStatus.PENDING]: 10,
      [TransferStatus.LOCKED]: 25,
      [TransferStatus.VERIFIED]: 40,
      [TransferStatus.BRIDGING]: 70,
      [TransferStatus.UNLOCKED]: 90,
      [TransferStatus.COMPLETED]: 100,
      [TransferStatus.FAILED]: 0,
      [TransferStatus.CANCELLED]: 0,
      [TransferStatus.TIMEOUT]: 0
    };

    return progressMap[status] || 0;
  }

  private isTransferTimeout(state: TransferState): boolean {
    const timeSinceCreation = Date.now() - state.statusHistory[0].timestamp;
    const timeoutThreshold = this.getTimeoutForStatus(state.currentStatus);
    
    return timeSinceCreation > timeoutThreshold;
  }

  private getTimeoutForStatus(status: TransferStatus): number {
    const timeoutMap: Record<TransferStatus, number> = {
      [TransferStatus.PENDING]: TESTNET_TIMEOUTS.transferLockTimeout,
      [TransferStatus.LOCKED]: TESTNET_TIMEOUTS.verificationTimeout,
      [TransferStatus.VERIFIED]: TESTNET_TIMEOUTS.bridgeTimeout,
      [TransferStatus.BRIDGING]: TESTNET_TIMEOUTS.transferUnlockTimeout,
      [TransferStatus.UNLOCKED]: TESTNET_TIMEOUTS.transferCompletionTimeout,
      [TransferStatus.COMPLETED]: 0,
      [TransferStatus.FAILED]: 0,
      [TransferStatus.CANCELLED]: 0,
      [TransferStatus.TIMEOUT]: 0
    };

    return timeoutMap[status] || TESTNET_TIMEOUTS.transferCompletionTimeout;
  }

  private handleTransferTimeout(transferId: string): void {
    const state = this.states.get(transferId);
    if (!state) return;

    this.updateTransferStatus(transferId, TransferStatus.TIMEOUT, {
      message: '转移超时'
    });

    this.createAlert({
      type: AlertType.TRANSFER_TIMEOUT,
      severity: AlertSeverity.HIGH,
      title: '转移超时',
      message: `转移 ${transferId} 已超时`,
      transferId
    });
  }

  private checkStatusTransition(transferId: string, fromStatus: TransferStatus, toStatus: TransferStatus): void {
    // 检查异常状态转换
    if (this.isInvalidTransition(fromStatus, toStatus)) {
      this.createAlert({
        type: AlertType.SYSTEM_ERROR,
        severity: AlertSeverity.MEDIUM,
        title: '异常状态转换',
        message: `转移 ${transferId} 从 ${fromStatus} 转换到 ${toStatus}`,
        transferId
      });
    }

    // 检查长时间停留状态
    if (this.isLongRunningState(transferId, toStatus)) {
      this.createAlert({
        type: AlertType.TRANSFER_TIMEOUT,
        severity: AlertSeverity.MEDIUM,
        title: '长时间运行状态',
        message: `转移 ${transferId} 在 ${toStatus} 状态停留时间过长`,
        transferId
      });
    }
  }

  private isInvalidTransition(fromStatus: TransferStatus, toStatus: TransferStatus): boolean {
    const validTransitions: Record<TransferStatus, TransferStatus[]> = {
      [TransferStatus.PENDING]: [TransferStatus.LOCKED, TransferStatus.FAILED, TransferStatus.CANCELLED],
      [TransferStatus.LOCKED]: [TransferStatus.VERIFIED, TransferStatus.FAILED, TransferStatus.TIMEOUT],
      [TransferStatus.VERIFIED]: [TransferStatus.BRIDGING, TransferStatus.FAILED],
      [TransferStatus.BRIDGING]: [TransferStatus.UNLOCKED, TransferStatus.FAILED],
      [TransferStatus.UNLOCKED]: [TransferStatus.COMPLETED, TransferStatus.FAILED],
      [TransferStatus.COMPLETED]: [],
      [TransferStatus.FAILED]: [],
      [TransferStatus.CANCELLED]: [],
      [TransferStatus.TIMEOUT]: []
    };

    return !validTransitions[fromStatus]?.includes(toStatus);
  }

  private isLongRunningState(transferId: string, status: TransferStatus): boolean {
    const state = this.states.get(transferId);
    if (!state) return false;

    const lastStatusChange = state.statusHistory[state.statusHistory.length - 1];
    const timeInCurrentState = Date.now() - lastStatusChange.timestamp;
    
    const longRunningThresholds: Record<TransferStatus, number> = {
      [TransferStatus.PENDING]: 5 * 60 * 1000, // 5分钟
      [TransferStatus.LOCKED]: 10 * 60 * 1000, // 10分钟
      [TransferStatus.VERIFIED]: 15 * 60 * 1000, // 15分钟
      [TransferStatus.BRIDGING]: 30 * 60 * 1000, // 30分钟
      [TransferStatus.UNLOCKED]: 10 * 60 * 1000, // 10分钟
      [TransferStatus.COMPLETED]: 0,
      [TransferStatus.FAILED]: 0,
      [TransferStatus.CANCELLED]: 0,
      [TransferStatus.TIMEOUT]: 0
    };

    return timeInCurrentState > (longRunningThresholds[status] || 0);
  }

  private createAlert(alertData: Omit<MonitoringAlert, 'id' | 'timestamp' | 'acknowledged' | 'resolved'>): void {
    const alert: MonitoringAlert = {
      id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
      acknowledged: false,
      resolved: false,
      ...alertData
    };

    this.alertHistory.push(alert);
    this.eventEmitter.emit('alertCreated', alert);

    // 限制告警历史大小
    if (this.alertHistory.length > 1000) {
      this.alertHistory = this.alertHistory.slice(-500);
    }
  }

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

  private updateMetrics(): void {
    const transfers = Array.from(this.states.values());
    const now = Date.now();
    const dayAgo = now - 24 * 60 * 60 * 1000;

    const completedTransfers = transfers.filter(t => t.currentStatus === TransferStatus.COMPLETED);
    const failedTransfers = transfers.filter(t => 
      [TransferStatus.FAILED, TransferStatus.TIMEOUT, TransferStatus.CANCELLED].includes(t.currentStatus)
    );
    const activeTransfers = transfers.filter(t => 
      [
        TransferStatus.PENDING,
        TransferStatus.LOCKED,
        TransferStatus.VERIFIED,
        TransferStatus.BRIDGING,
        TransferStatus.UNLOCKED
      ].includes(t.currentStatus)
    );

    const recentTransfers = completedTransfers.filter(t => 
      t.statusHistory[t.statusHistory.length - 1].timestamp > dayAgo
    );

    // 计算平均转移时间
    const totalTime = recentTransfers.reduce((sum, transfer) => {
      const start = transfer.statusHistory[0].timestamp;
      const end = transfer.statusHistory[transfer.statusHistory.length - 1].timestamp;
      return sum + (end - start);
    }, 0);

    this.metrics = {
      totalTransfers: transfers.length,
      successfulTransfers: completedTransfers.length,
      failedTransfers: failedTransfers.length,
      pendingTransfers: activeTransfers.length,
      averageTime: recentTransfers.length > 0 ? totalTime / recentTransfers.length : 0,
      volume24h: this.calculateVolume24h(recentTransfers),
      fees24h: this.calculateFees24h(recentTransfers),
      activeTransfers: activeTransfers.length
    };
  }

  private calculateVolume24h(transfers: TransferState[]): string {
    // 简化计算，实际应该从转移数据中获取
    return (transfers.length * 1000).toString();
  }

  private calculateFees24h(transfers: TransferState[]): string {
    // 简化计算，实际应该从转移数据中获取
    return (transfers.length * 10).toString();
  }

  private startMonitoring(): void {
    this.monitoringInterval = setInterval(() => {
      this.performHealthChecks();
      this.cleanupOldData();
    }, TESTNET_MONITORING.healthCheckInterval);
  }

  private performHealthChecks(): void {
    // 检查网络延迟
    this.checkNetworkHealth();
    
    // 检查异常转移
    this.checkAbnormalTransfers();
    
    // 检查系统负载
    this.checkSystemLoad();
  }

  private async checkNetworkHealth(): Promise<void> {
    for (const [networkName, config] of Object.entries(TESTNET_NETWORKS)) {
      try {
        // 模拟网络健康检查
        const latency = Math.random() * 1000; // 模拟延迟
        const isHealthy = latency < 5000; // 5秒阈值

        if (!isHealthy) {
          this.createAlert({
            type: AlertType.NETWORK_ERROR,
            severity: AlertSeverity.MEDIUM,
            title: '网络延迟过高',
            message: `${networkName} 网络延迟: ${latency.toFixed(2)}ms`,
            metadata: { network: networkName, latency }
          });
        }
      } catch (error) {
        this.createAlert({
          type: AlertType.NETWORK_ERROR,
          severity: AlertSeverity.HIGH,
          title: '网络连接失败',
          message: `无法连接到 ${networkName} 网络`,
          metadata: { network: networkName, error: error.message }
        });
      }
    }
  }

  private checkAbnormalTransfers(): void {
    const activeTransfers = this.getActiveTransfers();
    const now = Date.now();

    for (const transfer of activeTransfers) {
      const timeInCurrentState = now - transfer.statusHistory[transfer.statusHistory.length - 1].timestamp;
      
      // 检查长时间未更新的转移
      if (timeInCurrentState > 30 * 60 * 1000) { // 30分钟
        this.createAlert({
          type: AlertType.TRANSFER_TIMEOUT,
          severity: AlertSeverity.MEDIUM,
          title: '转移长时间未更新',
          message: `转移 ${transfer.transferId} 长时间未更新状态`,
          transferId: transfer.transferId,
          metadata: { timeInCurrentState }
        });
      }
    }
  }

  private checkSystemLoad(): void {
    // 检查内存使用
    const memoryUsage = process.memoryUsage();
    const memoryUsagePercent = (memoryUsage.heapUsed / memoryUsage.heapTotal) * 100;

    if (memoryUsagePercent > 80) {
      this.createAlert({
        type: AlertType.SYSTEM_ERROR,
        severity: AlertSeverity.HIGH,
        title: '内存使用率过高',
        message: `系统内存使用率: ${memoryUsagePercent.toFixed(2)}%`,
        metadata: { memoryUsagePercent, heapUsed: memoryUsage.heapUsed }
      });
    }

    // 检查转移数量
    if (this.states.size > 10000) {
      this.createAlert({
        type: AlertType.SYSTEM_ERROR,
        severity: AlertSeverity.MEDIUM,
        title: '活跃转移数量过多',
        message: `当前活跃转移数量: ${this.states.size}`,
        metadata: { activeTransfers: this.states.size }
      });
    }
  }

  private cleanupOldData(): void {
    const now = Date.now();
    const retentionPeriod = TESTNET_MONITORING.metricsRetention;

    // 清理旧的转移状态
    for (const [transferId, state] of this.states.entries()) {
      if (now - state.lastUpdate > retentionPeriod && 
          [TransferStatus.COMPLETED, TransferStatus.FAILED, TransferStatus.CANCELLED].includes(state.currentStatus)) {
        this.states.delete(transferId);
      }
    }

    // 清理旧的告警
    this.alertHistory = this.alertHistory.filter(alert => 
      now - alert.timestamp < retentionPeriod
    );
  }
}
/**
 * 转移状态跟踪模块
 */

import { EventEmitter } from 'events';
import { CrossChainTransfer, TransferStatus, TransferMetrics } from './types';
import { Logger, TimeUtils } from './utils';
import { TRANSFER_CONFIG } from './config';

export interface StateUpdate {
  transferId: string;
  fromStatus: TransferStatus;
  toStatus: TransferStatus;
  timestamp: number;
  metadata?: Record<string, any>;
  txHash?: string;
}

export interface TrackingOptions {
  autoCleanup: boolean;
  cleanupInterval: number;
  maxRetries: number;
  retryDelay: number;
  enableMetrics: boolean;
}

export class TransferTracker extends EventEmitter {
  private transfers: Map<string, CrossChainTransfer> = new Map();
  private statusHistory: Map<string, StateUpdate[]> = new Map();
  private metrics: TransferMetrics;
  private trackingIntervals: Map<string, NodeJS.Timeout> = new Map();
  private options: TrackingOptions;

  constructor(options?: Partial<TrackingOptions>) {
    super();
    
    this.options = {
      autoCleanup: true,
      cleanupInterval: 60 * 60 * 1000, // 1小时
      maxRetries: 3,
      retryDelay: 5000, // 5秒
      enableMetrics: true,
      ...options
    };

    this.metrics = this.initializeMetrics();
    
    if (this.options.autoCleanup) {
      this.startCleanupTimer();
    }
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
   * 开始跟踪转移
   */
  async startTracking(transfer: CrossChainTransfer): Promise<void> {
    try {
      Logger.info(`开始跟踪转移: ${transfer.id}`);

      // 检查是否已经在跟踪
      if (this.transfers.has(transfer.id)) {
        Logger.warn(`转移已在跟踪中: ${transfer.id}`);
        return;
      }

      // 存储转移信息
      this.transfers.set(transfer.id, { ...transfer });
      this.statusHistory.set(transfer.id, []);

      // 更新指标
      this.updateMetrics(transfer, 'added');

      // 开始状态监控
      this.startStatusMonitoring(transfer.id);

      // 触发事件
      this.emit('trackingStarted', transfer);

      Logger.info(`转移跟踪已开始: ${transfer.id}`);

    } catch (error) {
      Logger.error(`开始跟踪转移失败: ${transfer.id}`, error);
      throw error;
    }
  }

  /**
   * 停止跟踪转移
   */
  async stopTracking(transferId: string): Promise<void> {
    try {
      Logger.info(`停止跟踪转移: ${transferId}`);

      const transfer = this.transfers.get(transferId);
      if (!transfer) {
        Logger.warn(`转移未找到: ${transferId}`);
        return;
      }

      // 停止监控
      this.stopStatusMonitoring(transferId);

      // 清理数据
      if (this.options.autoCleanup) {
        this.transfers.delete(transferId);
        this.statusHistory.delete(transferId);
      }

      // 更新指标
      this.updateMetrics(transfer, 'removed');

      // 触发事件
      this.emit('trackingStopped', transfer);

      Logger.info(`转移跟踪已停止: ${transferId}`);

    } catch (error) {
      Logger.error(`停止跟踪转移失败: ${transferId}`, error);
      throw error;
    }
  }

  /**
   * 更新转移状态
   */
  async updateStatus(
    transferId: string,
    newStatus: TransferStatus,
    metadata?: Record<string, any>,
    txHash?: string
  ): Promise<void> {
    try {
      const transfer = this.transfers.get(transferId);
      if (!transfer) {
        throw new Error(`转移未找到: ${transferId}`);
      }

      const oldStatus = transfer.status;
      
      // 更新状态
      transfer.status = newStatus;
      transfer.metadata = { ...transfer.metadata, ...metadata };

      if (txHash) {
        if (newStatus === TransferStatus.LOCKED) {
          transfer.lockTxHash = txHash;
        } else if (newStatus === TransferStatus.UNLOCKED) {
          transfer.unlockTxHash = txHash;
        } else {
          transfer.txHash = txHash;
        }
      }

      // 记录状态历史
      const stateUpdate: StateUpdate = {
        transferId,
        fromStatus: oldStatus,
        toStatus: newStatus,
        timestamp: Date.now(),
        metadata,
        txHash
      };

      const history = this.statusHistory.get(transferId) || [];
      history.push(stateUpdate);
      this.statusHistory.set(transferId, history);

      // 更新指标
      this.updateMetrics(transfer, 'statusChanged', { oldStatus, newStatus });

      // 触发事件
      this.emit('statusUpdated', stateUpdate);

      // 检查是否完成
      if (this.isCompletedStatus(newStatus)) {
        await this.handleCompletion(transferId, newStatus);
      }

      Logger.info(`转移状态已更新: ${transferId} ${oldStatus} -> ${newStatus}`);

    } catch (error) {
      Logger.error(`更新转移状态失败: ${transferId}`, error);
      throw error;
    }
  }

  /**
   * 获取转移信息
   */
  getTransfer(transferId: string): CrossChainTransfer | null {
    return this.transfers.get(transferId) || null;
  }

  /**
   * 获取所有转移
   */
  getAllTransfers(): CrossChainTransfer[] {
    return Array.from(this.transfers.values());
  }

  /**
   * 根据状态获取转移
   */
  getTransfersByStatus(status: TransferStatus): CrossChainTransfer[] {
    return Array.from(this.transfers.values()).filter(
      transfer => transfer.status === status
    );
  }

  /**
   * 获取转移历史
   */
  getTransferHistory(transferId: string): StateUpdate[] {
    return this.statusHistory.get(transferId) || [];
  }

  /**
   * 获取指标
   */
  getMetrics(): TransferMetrics {
    return { ...this.metrics };
  }

  /**
   * 搜索转移
   */
  searchTransfers(criteria: {
    sender?: string;
    recipient?: string;
    asset?: string;
    status?: TransferStatus;
    fromChain?: number;
    toChain?: number;
    startTime?: number;
    endTime?: number;
  }): CrossChainTransfer[] {
    return Array.from(this.transfers.values()).filter(transfer => {
      if (criteria.sender && transfer.sender !== criteria.sender) {
        return false;
      }
      if (criteria.recipient && transfer.recipient !== criteria.recipient) {
        return false;
      }
      if (criteria.asset && transfer.asset.symbol !== criteria.asset) {
        return false;
      }
      if (criteria.status && transfer.status !== criteria.status) {
        return false;
      }
      if (criteria.fromChain && transfer.fromChain !== criteria.fromChain) {
        return false;
      }
      if (criteria.toChain && transfer.toChain !== criteria.toChain) {
        return false;
      }
      if (criteria.startTime && transfer.timestamp < criteria.startTime) {
        return false;
      }
      if (criteria.endTime && transfer.timestamp > criteria.endTime) {
        return false;
      }
      return true;
    });
  }

  /**
   * 开始状态监控
   */
  private startStatusMonitoring(transferId: string): void {
    const interval = setInterval(async () => {
      try {
        await this.checkTransferStatus(transferId);
      } catch (error) {
        Logger.error(`检查转移状态失败: ${transferId}`, error);
      }
    }, TRANSFER_CONFIG.STATUS_CHECK_INTERVAL);

    this.trackingIntervals.set(transferId, interval);
  }

  /**
   * 停止状态监控
   */
  private stopStatusMonitoring(transferId: string): void {
    const interval = this.trackingIntervals.get(transferId);
    if (interval) {
      clearInterval(interval);
      this.trackingIntervals.delete(transferId);
    }
  }

  /**
   * 检查转移状态
   */
  private async checkTransferStatus(transferId: string): Promise<void> {
    try {
      const transfer = this.transfers.get(transferId);
      if (!transfer) {
        return;
      }

      // 检查超时
      if (this.isTimeout(transfer)) {
        await this.updateStatus(transferId, TransferStatus.TIMEOUT, {
          reason: '转移超时'
        });
        return;
      }

      // 这里应该检查区块链上的实际状态
      // 示例实现
      
    } catch (error) {
      Logger.error(`检查转移状态失败: ${transferId}`, error);
    }
  }

  /**
   * 检查是否超时
   */
  private isTimeout(transfer: CrossChainTransfer): boolean {
    const elapsed = Date.now() - transfer.timestamp;
    return elapsed > TRANSFER_CONFIG.TRANSFER_TIMEOUT;
  }

  /**
   * 检查是否完成状态
   */
  private isCompletedStatus(status: TransferStatus): boolean {
    return [
      TransferStatus.COMPLETED,
      TransferStatus.FAILED,
      TransferStatus.CANCELLED,
      TransferStatus.TIMEOUT
    ].includes(status);
  }

  /**
   * 处理完成状态
   */
  private async handleCompletion(transferId: string, status: TransferStatus): Promise<void> {
    try {
      const transfer = this.transfers.get(transferId);
      if (!transfer) {
        return;
      }

      // 停止监控
      this.stopStatusMonitoring(transferId);

      // 计算转移时间
      const transferTime = Date.now() - transfer.timestamp;
      
      // 触发完成事件
      this.emit('transferCompleted', {
        transferId,
        status,
        transferTime,
        transfer
      });

      Logger.info(`转移已完成: ${transferId}, 状态: ${status}, 耗时: ${transferTime}ms`);

    } catch (error) {
      Logger.error(`处理转移完成失败: ${transferId}`, error);
    }
  }

  /**
   * 更新指标
   */
  private updateMetrics(
    transfer: CrossChainTransfer,
    action: 'added' | 'removed' | 'statusChanged',
    data?: any
  ): void {
    if (!this.options.enableMetrics) {
      return;
    }

    switch (action) {
      case 'added':
        this.metrics.totalTransfers++;
        this.metrics.pendingTransfers++;
        this.metrics.activeTransfers++;
        break;

      case 'removed':
        if (transfer.status === TransferStatus.COMPLETED) {
          this.metrics.successfulTransfers++;
        } else if ([TransferStatus.FAILED, TransferStatus.TIMEOUT].includes(transfer.status)) {
          this.metrics.failedTransfers++;
        }
        this.metrics.pendingTransfers = Math.max(0, this.metrics.pendingTransfers - 1);
        this.metrics.activeTransfers = Math.max(0, this.metrics.activeTransfers - 1);
        break;

      case 'statusChanged':
        const { oldStatus, newStatus } = data;
        if (oldStatus === TransferStatus.PENDING && newStatus !== TransferStatus.PENDING) {
          this.metrics.pendingTransfers = Math.max(0, this.metrics.pendingTransfers - 1);
        }
        if (newStatus === TransferStatus.COMPLETED) {
          this.metrics.successfulTransfers++;
        } else if ([TransferStatus.FAILED, TransferStatus.TIMEOUT].includes(newStatus)) {
          this.metrics.failedTransfers++;
        }
        break;
    }

    // 触发指标更新事件
    this.emit('metricsUpdated', this.metrics);
  }

  /**
   * 开始清理定时器
   */
  private startCleanupTimer(): void {
    setInterval(() => {
      this.cleanup();
    }, this.options.cleanupInterval);
  }

  /**
   * 清理过期数据
   */
  private cleanup(): void {
    try {
      const now = Date.now();
      const expiredTransfers: string[] = [];

      for (const [transferId, transfer] of this.transfers.entries()) {
        // 清理已完成的转移
        if (this.isCompletedStatus(transfer.status)) {
          const age = now - transfer.timestamp;
          if (age > TRANSFER_CONFIG.CACHE_TTL) {
            expiredTransfers.push(transferId);
          }
        }
      }

      // 移除过期转移
      for (const transferId of expiredTransfers) {
        this.transfers.delete(transferId);
        this.statusHistory.delete(transferId);
        this.stopStatusMonitoring(transferId);
      }

      if (expiredTransfers.length > 0) {
        Logger.info(`清理了 ${expiredTransfers.length} 个过期转移`);
      }

    } catch (error) {
      Logger.error('清理过期数据失败', error);
    }
  }

  /**
   * 导出数据
   */
  exportData(): {
    transfers: CrossChainTransfer[];
    history: Record<string, StateUpdate[]>;
    metrics: TransferMetrics;
  } {
    return {
      transfers: this.getAllTransfers(),
      history: Object.fromEntries(this.statusHistory),
      metrics: this.metrics
    };
  }

  /**
   * 导入数据
   */
  importData(data: {
    transfers: CrossChainTransfer[];
    history: Record<string, StateUpdate[]>;
    metrics?: TransferMetrics;
  }): void {
    try {
      // 清空现有数据
      this.transfers.clear();
      this.statusHistory.clear();

      // 导入转移数据
      for (const transfer of data.transfers) {
        this.transfers.set(transfer.id, transfer);
      }

      // 导入历史数据
      for (const [transferId, history] of Object.entries(data.history)) {
        this.statusHistory.set(transferId, history);
      }

      // 导入指标
      if (data.metrics) {
        this.metrics = data.metrics;
      }

      Logger.info(`导入了 ${data.transfers.length} 个转移记录`);

    } catch (error) {
      Logger.error('导入数据失败', error);
      throw error;
    }
  }

  /**
   * 获取统计信息
   */
  getStatistics(): {
    totalTransfers: number;
    activeTransfers: number;
    completedTransfers: number;
    failedTransfers: number;
    averageTransferTime: number;
    statusDistribution: Record<TransferStatus, number>;
    chainDistribution: Record<string, number>;
    assetDistribution: Record<string, number>;
  } {
    const transfers = Array.from(this.transfers.values());
    const completed = transfers.filter(t => this.isCompletedStatus(t.status));
    const failed = transfers.filter(t => [TransferStatus.FAILED, TransferStatus.TIMEOUT].includes(t.status));
    
    const statusDistribution: Record<TransferStatus, number> = {} as any;
    const chainDistribution: Record<string, number> = {};
    const assetDistribution: Record<string, number> = {};

    // 状态分布
    for (const status of Object.values(TransferStatus)) {
      statusDistribution[status] = transfers.filter(t => t.status === status).length;
    }

    // 链分布
    for (const transfer of transfers) {
      const chainKey = `${transfer.fromChain}->${transfer.toChain}`;
      chainDistribution[chainKey] = (chainDistribution[chainKey] || 0) + 1;
    }

    // 资产分布
    for (const transfer of transfers) {
      assetDistribution[transfer.asset.symbol] = (assetDistribution[transfer.asset.symbol] || 0) + 1;
    }

    // 平均转移时间
    const totalTime = completed.reduce((sum, transfer) => {
      return sum + (Date.now() - transfer.timestamp);
    }, 0);
    const averageTransferTime = completed.length > 0 ? totalTime / completed.length : 0;

    return {
      totalTransfers: transfers.length,
      activeTransfers: this.metrics.activeTransfers,
      completedTransfers: completed.length,
      failedTransfers: failed.length,
      averageTransferTime,
      statusDistribution,
      chainDistribution,
      assetDistribution
    };
  }
}
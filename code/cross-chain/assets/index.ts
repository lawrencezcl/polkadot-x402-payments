/**
 * 跨链资产转移主入口
 */

import { Provider, Signer } from 'ethers';
import { AssetLocker } from './asset-locker';
import { TransferValidator } from './transfer-validator';
import { TransferTracker } from './transfer-tracker';
import { FailureRecoveryManager } from './failure-recovery';
import { TransferMonitor } from './transfer-monitor';
import {
  CrossChainTransfer,
  AssetInfo,
  TransferStatus,
  LockRequest,
  UnlockRequest,
  TransferValidation,
  FailureType,
  X402Payment
} from './types';
import { CryptoUtils, Logger } from './utils';
import { TRANSFER_CONFIG } from './config';

export interface CrossChainAssetsConfig {
  provider: Provider;
  signer: Signer;
  options?: {
    autoRecovery?: boolean;
    monitoringEnabled?: boolean;
    validationStrict?: boolean;
  };
}

export interface TransferResult {
  success: boolean;
  transferId?: string;
  txHash?: string;
  error?: string;
  estimatedTime?: number;
  validation?: TransferValidation;
}

export class CrossChainAssetsManager {
  private assetLocker: AssetLocker;
  private transferValidator: TransferValidator;
  private transferTracker: TransferTracker;
  private failureRecovery: FailureRecoveryManager;
  private transferMonitor: TransferMonitor;
  private config: CrossChainAssetsConfig;

  constructor(config: CrossChainAssetsConfig) {
    this.config = config;
    
    // 初始化各个模块
    this.assetLocker = new AssetLocker(config.provider, config.signer);
    this.transferValidator = new TransferValidator(config.provider);
    this.transferTracker = new TransferTracker();
    this.failureRecovery = new FailureRecoveryManager();
    this.transferMonitor = new TransferMonitor();

    // 设置模块间的事件监听
    this.setupEventListeners();

    // 根据配置启动相应服务
    if (config.options?.monitoringEnabled !== false) {
      this.transferMonitor.startMonitoring();
    }
  }

  /**
   * 设置事件监听
   */
  private setupEventListeners(): void {
    // 转移状态变化监听
    this.transferTracker.on('statusUpdated', (update) => {
      Logger.info(`转移状态更新: ${update.transferId} ${update.fromStatus} -> ${update.toStatus}`);
      
      // 检查是否需要恢复
      if (this.isFailureStatus(update.toStatus)) {
        this.handleTransferFailure(update.transferId, update.toStatus);
      }
    });

    // 转移完成监听
    this.transferTracker.on('transferCompleted', (data) => {
      Logger.info(`转移完成: ${data.transferId}, 状态: ${data.status}`);
      
      // 触发监控事件
      this.transferMonitor.emit('transferCompleted', data.transfer);
    });

    // 恢复事件监听
    this.failureRecovery.on('recoveryCreated', (recovery) => {
      Logger.info(`恢复任务已创建: ${recovery.transferId}`);
      this.transferMonitor.emit('recoveryCreated', recovery);
    });

    this.failureRecovery.on('recoverySuccess', (recovery) => {
      Logger.info(`恢复成功: ${recovery.transferId}`);
      this.transferMonitor.emit('recoverySuccess', recovery);
    });

    this.failureRecovery.on('recoveryFailed', (recovery) => {
      Logger.error(`恢复失败: ${recovery.transferId}`);
      this.transferMonitor.emit('recoveryFailed', recovery);
    });

    // 监控事件监听
    this.transferMonitor.on('alertCreated', (alert) => {
      Logger.warn(`告警创建: ${alert.title} - ${alert.message}`);
    });

    this.transferMonitor.on('systemHealthChecked', (health) => {
      if (health.status !== 'healthy') {
        Logger.warn(`系统健康状态: ${health.status}`);
      }
    });
  }

  /**
   * 执行跨链资产转移
   */
  async initiateTransfer(request: {
    fromChain: number;
    toChain: number;
    asset: AssetInfo;
    amount: string;
    sender: string;
    recipient: string;
    privateKey?: string;
    x402Payment?: X402Payment;
  }): Promise<TransferResult> {
    try {
      Logger.info(`开始跨链资产转移: ${request.sender}`);

      // 1. 验证转移请求
      const validation = await this.transferValidator.validateTransfer(request);
      if (!validation.isValid) {
        return {
          success: false,
          error: validation.errors.join(', '),
          validation
        };
      }

      // 2. 生成转移ID和nonce
      const transferId = CryptoUtils.generateId();
      const nonce = CryptoUtils.generateNonce();

      // 3. 签名转移数据
      let signature: string;
      if (request.privateKey) {
        const transferData = {
          fromChain: request.fromChain,
          toChain: request.toChain,
          asset: request.asset,
          amount: request.amount,
          sender: request.sender,
          recipient: request.recipient,
          nonce
        };
        signature = await CryptoUtils.signTransfer(transferData, request.privateKey);
      } else {
        // 如果没有提供私钥，需要从外部获取签名
        throw new Error('需要提供私钥进行签名');
      }

      // 4. 创建转移记录
      const transfer: CrossChainTransfer = {
        id: transferId,
        fromChain: request.fromChain,
        toChain: request.toChain,
        asset: request.asset,
        amount: request.amount,
        sender: request.sender,
        recipient: request.recipient,
        timestamp: Date.now(),
        status: TransferStatus.PENDING,
        metadata: {
          nonce,
          signature,
          x402Payment: request.x402Payment
        }
      };

      // 5. 开始跟踪转移
      await this.transferTracker.startTracking(transfer);

      // 6. 执行锁定
      const lockRequest: LockRequest = {
        transferId,
        asset: request.asset,
        amount: request.amount,
        sender: request.sender,
        recipient: request.recipient,
        toChain: request.toChain,
        nonce,
        signature
      };

      const lockResult = await this.assetLocker.lockAsset(lockRequest);
      if (!lockResult.success) {
        await this.transferTracker.updateStatus(transferId, TransferStatus.FAILED, {
          error: lockResult.error
        });
        return {
          success: false,
          transferId,
          error: lockResult.error,
          validation
        };
      }

      // 7. 更新状态为已锁定
      await this.transferTracker.updateStatus(transferId, TransferStatus.LOCKED, {}, lockResult.txHash);

      // 8. 验证锁定状态
      const isLocked = await this.assetLocker.checkLockCompletion(transferId, request.fromChain);
      if (isLocked) {
        await this.transferTracker.updateStatus(transferId, TransferStatus.VERIFIED);
      }

      Logger.info(`跨链资产转移已启动: ${transferId}`);

      return {
        success: true,
        transferId,
        txHash: lockResult.txHash,
        estimatedTime: lockResult.estimatedTime,
        validation
      };

    } catch (error) {
      Logger.error('启动跨链资产转移失败', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 完成跨链资产转移（解锁）
   */
  async completeTransfer(request: {
    transferId: string;
    amount: string;
    recipient: string;
    proof: string[];
    signature: string;
  }): Promise<TransferResult> {
    try {
      Logger.info(`完成跨链资产转移: ${request.transferId}`);

      // 1. 获取转移信息
      const transfer = this.transferTracker.getTransfer(request.transferId);
      if (!transfer) {
        return {
          success: false,
          error: '转移未找到'
        };
      }

      // 2. 验证解锁请求
      const validation = await this.transferValidator.validateUnlockRequest({
        transferId: request.transferId,
        amount: request.amount,
        recipient: request.recipient,
        proof: request.proof,
        signature: request.signature
      });

      if (!validation.isValid) {
        return {
          success: false,
          error: validation.errors.join(', '),
          validation
        };
      }

      // 3. 执行解锁（这里应该调用实际的解锁合约）
      // 模拟解锁过程
      await new Promise(resolve => setTimeout(resolve, 2000));

      // 4. 更新状态
      await this.transferTracker.updateStatus(
        request.transferId,
        TransferStatus.UNLOCKED,
        { unlockSignature: request.signature }
      );

      await this.transferTracker.updateStatus(
        request.transferId,
        TransferStatus.COMPLETED
      );

      Logger.info(`跨链资产转移已完成: ${request.transferId}`);

      return {
        success: true,
        transferId: request.transferId,
        validation
      };

    } catch (error) {
      Logger.error('完成跨链资产转移失败', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 获取转移状态
   */
  getTransferStatus(transferId: string): CrossChainTransfer | null {
    return this.transferTracker.getTransfer(transferId);
  }

  /**
   * 获取转移历史
   */
  getTransferHistory(transferId: string) {
    return this.transferTracker.getTransferHistory(transferId);
  }

  /**
   * 搜索转移
   */
  searchTransfers(criteria: any) {
    return this.transferTracker.searchTransfers(criteria);
  }

  /**
   * 获取系统指标
   */
  getMetrics() {
    return {
      tracker: this.transferTracker.getMetrics(),
      monitor: this.transferMonitor.getMetrics(),
      recovery: this.failureRecovery.getStatistics(),
      system: this.transferMonitor.getSystemHealth()
    };
  }

  /**
   * 获取告警
   */
  getAlerts() {
    return this.transferMonitor.getUnresolvedAlerts();
  }

  /**
   * 解决告警
   */
  async resolveAlert(alertId: string): Promise<void> {
    await this.transferMonitor.resolveAlert(alertId);
  }

  /**
   * 手动触发恢复
   */
  async triggerRecovery(transferId: string): Promise<void> {
    await this.failureRecovery.triggerRecovery(transferId);
  }

  /**
   * 取消恢复
   */
  async cancelRecovery(transferId: string): Promise<void> {
    await this.failureRecovery.cancelRecovery(transferId);
  }

  /**
   * 获取恢复任务
   */
  getRecovery(transferId: string) {
    return this.failureRecovery.getRecovery(transferId);
  }

  /**
   * 检查是否为失败状态
   */
  private isFailureStatus(status: TransferStatus): boolean {
    return [
      TransferStatus.FAILED,
      TransferStatus.TIMEOUT,
      TransferStatus.CANCELLED
    ].includes(status);
  }

  /**
   * 处理转移失败
   */
  private async handleTransferFailure(transferId: string, status: TransferStatus): Promise<void> {
    try {
      let failureType: FailureType;

      switch (status) {
        case TransferStatus.FAILED:
          failureType = FailureType.BRIDGE_ERROR;
          break;
        case TransferStatus.TIMEOUT:
          failureType = FailureType.TIMEOUT;
          break;
        case TransferStatus.CANCELLED:
          failureType = FailureType.UNKNOWN;
          break;
        default:
          failureType = FailureType.UNKNOWN;
      }

      // 创建恢复任务
      await this.failureRecovery.createRecovery(transferId, failureType);

    } catch (error) {
      Logger.error(`处理转移失败失败: ${transferId}`, error);
    }
  }

  /**
   * 停止所有服务
   */
  async shutdown(): Promise<void> {
    try {
      Logger.info('正在停止跨链资产转移服务');

      // 停止监控
      this.transferMonitor.stopMonitoring();

      // 清理资源
      this.transferTracker.removeAllListeners();
      this.failureRecovery.removeAllListeners();
      this.transferMonitor.removeAllListeners();

      Logger.info('跨链资产转移服务已停止');

    } catch (error) {
      Logger.error('停止服务时出错', error);
      throw error;
    }
  }

  /**
   * 获取配置信息
   */
  getConfig() {
    return {
      provider: this.config.provider,
      signer: this.config.signer,
      options: this.config.options
    };
  }

  /**
   * 导出数据
   */
  exportData() {
    return {
      transfers: this.transferTracker.exportData(),
      alerts: this.transferMonitor.exportData(),
      recoveries: this.failureRecovery.getAllRecoveries()
    };
  }

  /**
   * 导入数据
   */
  importData(data: any) {
    try {
      if (data.transfers) {
        this.transferTracker.importData(data.transfers);
      }
      
      Logger.info('数据导入完成');

    } catch (error) {
      Logger.error('数据导入失败', error);
      throw error;
    }
  }
}

// 导出主类和工具函数
export { AssetLocker, TransferValidator, TransferTracker, FailureRecoveryManager, TransferMonitor };
export { CryptoUtils, AmountUtils, ChainUtils, TimeUtils, ValidationUtils, Logger };
export * from './types';
export * from './config';
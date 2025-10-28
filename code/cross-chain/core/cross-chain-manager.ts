/**
 * 跨链支付管理器 - 核心组件
 * 负责协调和管理所有跨链操作
 */

import { XCMMessageHandler } from '../protocol/xcm-message-handler';
import { CrossChainBridge } from '../bridge/bridge-manager';
import { SecurityManager } from '../security/security-manager';
import { StateSyncManager } from '../protocol/state-sync';
import { PerformanceOptimizer } from '../optimization/performance-optimizer';

export interface CrossChainConfig {
  polkadot: {
    endpoint: string;
    chainId: string;
    parachainId: string;
  };
  ethereum: {
    endpoint: string;
    chainId: string;
    bridgeAddress: string;
  };
  security: {
    maxTransferAmount: string;
    minConfirmations: number;
    emergencyStopEnabled: boolean;
  };
  performance: {
    batchSize: number;
    retryAttempts: number;
    timeoutMs: number;
  };
}

export interface TransferRequest {
  fromChain: string;
  toChain: string;
  asset: string;
  amount: string;
  recipient: string;
  memo?: string;
  priority?: 'low' | 'medium' | 'high';
}

export interface TransferStatus {
  transactionHash: string;
  status: 'pending' | 'confirmed' | 'failed' | 'completed';
  confirmations: number;
  requiredConfirmations: number;
  timestamp: number;
  details?: any;
}

export class CrossChainManager {
  private config: CrossChainConfig;
  private xcmHandler: XCMMessageHandler;
  private bridge: CrossChainBridge;
  private securityManager: SecurityManager;
  private stateSync: StateSyncManager;
  private performanceOptimizer: PerformanceOptimizer;
  private activeTransfers: Map<string, TransferStatus> = new Map();

  constructor(config: CrossChainConfig) {
    this.config = config;
    this.initializeComponents();
  }

  private async initializeComponents(): Promise<void> {
    try {
      // 初始化XCM消息处理器
      this.xcmHandler = new XCMMessageHandler({
        endpoint: this.config.polkadot.endpoint,
        chainId: this.config.polkadot.chainId,
        parachainId: this.config.polkadot.parachainId
      });

      // 初始化跨链桥
      this.bridge = new CrossChainBridge({
        polkadot: this.config.polkadot,
        ethereum: this.config.ethereum
      });

      // 初始化安全管理器
      this.securityManager = new SecurityManager(this.config.security);

      // 初始化状态同步管理器
      this.stateSync = new StateSyncManager();

      // 初始化性能优化器
      this.performanceOptimizer = new PerformanceOptimizer(this.config.performance);

      console.log('跨链支付管理器初始化完成');
    } catch (error) {
      console.error('跨链支付管理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 执行跨链资产转移
   */
  async transferAssets(request: TransferRequest): Promise<string> {
    try {
      // 1. 安全验证
      const isValid = await this.securityManager.validateTransfer(request);
      if (!isValid) {
        throw new Error('安全验证失败');
      }

      // 2. 创建跨链转移
      const transferId = await this.generateTransferId();
      
      // 3. 初始化转移状态
      const status: TransferStatus = {
        transactionHash: transferId,
        status: 'pending',
        confirmations: 0,
        requiredConfirmations: this.config.security.minConfirmations,
        timestamp: Date.now()
      };
      
      this.activeTransfers.set(transferId, status);

      // 4. 执行转移逻辑
      await this.executeTransfer(request, transferId);

      return transferId;
    } catch (error) {
      console.error('跨链资产转移失败:', error);
      throw error;
    }
  }

  /**
   * 执行转移逻辑
   */
  private async executeTransfer(request: TransferRequest, transferId: string): Promise<void> {
    try {
      // 根据源链和目标链选择合适的转移路径
      if (request.fromChain === 'polkadot' && request.toChain === 'ethereum') {
        await this.transferPolkadotToEthereum(request, transferId);
      } else if (request.fromChain === 'ethereum' && request.toChain === 'polkadot') {
        await this.transferEthereumToPolkadot(request, transferId);
      } else {
        throw new Error('不支持的跨链路径');
      }
    } catch (error) {
      // 更新转移状态为失败
      const status = this.activeTransfers.get(transferId);
      if (status) {
        status.status = 'failed';
        status.details = { error: error.message };
        this.activeTransfers.set(transferId, status);
      }
      throw error;
    }
  }

  /**
   * 波卡到以太坊的转移
   */
  private async transferPolkadotToEthereum(request: TransferRequest, transferId: string): Promise<void> {
    // 1. 在波卡上锁定资产
    const lockResult = await this.xcmHandler.lockAssets({
      asset: request.asset,
      amount: request.amount,
      recipient: request.recipient,
      transferId
    });

    // 2. 发送XCM消息到以太坊
    const xcmMessage = await this.xcmHandler.createTransferMessage({
      recipient: request.recipient,
      amount: request.amount,
      asset: request.asset,
      sourceChain: 'polkadot',
      transferId
    });

    // 3. 通过桥接合约在以太坊上铸造资产
    const bridgeResult = await this.bridge.mintOnEthereum({
      recipient: request.recipient,
      amount: request.amount,
      asset: request.asset,
      proof: lockResult.proof,
      transferId
    });

    // 4. 更新状态
    this.updateTransferStatus(transferId, 'confirmed', bridgeResult.transactionHash);
  }

  /**
   * 以太坊到波卡的转移
   */
  private async transferEthereumToPolkadot(request: TransferRequest, transferId: string): Promise<void> {
    // 1. 在以太坊上锁定资产
    const lockResult = await this.bridge.lockOnEthereum({
      recipient: request.recipient,
      amount: request.amount,
      asset: request.asset,
      transferId
    });

    // 2. 发送XCM消息到波卡
    const xcmMessage = await this.xcmHandler.createTransferMessage({
      recipient: request.recipient,
      amount: request.amount,
      asset: request.asset,
      sourceChain: 'ethereum',
      transferId
    });

    // 3. 在波卡上解锁并转移资产
    const unlockResult = await this.xcmHandler.unlockAssets({
      asset: request.asset,
      amount: request.amount,
      recipient: request.recipient,
      proof: lockResult.proof,
      transferId
    });

    // 4. 更新状态
    this.updateTransferStatus(transferId, 'confirmed', unlockResult.transactionHash);
  }

  /**
   * 更新转移状态
   */
  private updateTransferStatus(transferId: string, status: TransferStatus['status'], txHash: string): void {
    const currentStatus = this.activeTransfers.get(transferId);
    if (currentStatus) {
      currentStatus.status = status;
      currentStatus.transactionHash = txHash;
      if (status === 'confirmed') {
        currentStatus.confirmations = 1;
      }
      this.activeTransfers.set(transferId, currentStatus);
    }
  }

  /**
   * 生成转移ID
   */
  private generateTransferId(): string {
    return `transfer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 获取转移状态
   */
  getTransferStatus(transferId: string): TransferStatus | null {
    return this.activeTransfers.get(transferId) || null;
  }

  /**
   * 获取所有活跃转移
   */
  getActiveTransfers(): TransferStatus[] {
    return Array.from(this.activeTransfers.values());
  }

  /**
   * 确认转移完成
   */
  async confirmTransfer(transferId: string): Promise<void> {
    const status = this.activeTransfers.get(transferId);
    if (status) {
      status.confirmations++;
      if (status.confirmations >= status.requiredConfirmations) {
        status.status = 'completed';
      }
      this.activeTransfers.set(transferId, status);
    }
  }

  /**
   * 紧急停止所有转移
   */
  async emergencyStop(): Promise<void> {
    if (!this.config.security.emergencyStopEnabled) {
      throw new Error('紧急停止功能未启用');
    }

    // 停止所有待处理的转移
    for (const [transferId, status] of this.activeTransfers) {
      if (status.status === 'pending' || status.status === 'confirmed') {
        status.status = 'failed';
        status.details = { reason: 'emergency_stop' };
        this.activeTransfers.set(transferId, status);
      }
    }

    console.log('紧急停止已执行');
  }

  /**
   * 获取系统状态
   */
  getSystemStatus(): any {
    return {
      activeTransfers: this.activeTransfers.size,
      config: this.config,
      uptime: Date.now(),
      performance: this.performanceOptimizer.getMetrics()
    };
  }

  /**
   * 清理资源
   */
  async cleanup(): Promise<void> {
    try {
      await this.xcmHandler.cleanup();
      await this.bridge.cleanup();
      await this.stateSync.cleanup();
      this.activeTransfers.clear();
      console.log('跨链支付管理器已清理');
    } catch (error) {
      console.error('清理资源时发生错误:', error);
    }
  }
}
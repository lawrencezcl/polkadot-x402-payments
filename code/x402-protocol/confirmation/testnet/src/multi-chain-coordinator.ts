/**
 * 多链支付确认协调器
 * 协调多个区块链网络的支付确认状态
 */

import { BlockchainVerifier, TransactionData, ConfirmationResult } from './blockchain-verifier';
import { ConfigManager } from '../config/confirmation-config';
import { Logger } from '../utils/logger';

export interface MultiChainPayment {
  id: string;
  transactions: TransactionData[];
  status: 'pending' | 'confirmed' | 'failed' | 'partial';
  requiredConfirmations: number;
  confirmedTransactions: string[];
  createdAt: number;
  updatedAt: number;
}

export interface CoordinationResult {
  paymentId: string;
  overallStatus: 'pending' | 'confirmed' | 'failed' | 'partial';
  confirmedTransactions: number;
  totalTransactions: number;
  confirmationProgress: number; // 0-1
  results: ConfirmationResult[];
  timestamp: number;
}

export interface CoordinationStrategy {
  type: 'all' | 'majority' | 'threshold' | 'sequential';
  threshold?: number; // 用于threshold策略
  sequentialOrder?: string[]; // 用于sequential策略
}

export class MultiChainCoordinator {
  private verifier: BlockchainVerifier;
  private config: ConfigManager;
  private logger: Logger;
  private payments: Map<string, MultiChainPayment> = new Map();
  private verificationQueue: Array<{
    paymentId: string;
    transactionHash: string;
    network: string;
    retryCount: number;
    scheduledAt: number;
  }> = [];
  private isProcessing: boolean = false;

  constructor(verifier: BlockchainVerifier, config: ConfigManager) {
    this.verifier = verifier;
    this.config = config;
    this.logger = new Logger('MultiChainCoordinator');
    this.startVerificationProcessor();
  }

  /**
   * 注册多链支付
   */
  public async registerPayment(payment: Omit<MultiChainPayment, 'status' | 'confirmedTransactions' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const fullPayment: MultiChainPayment = {
      ...payment,
      status: 'pending',
      confirmedTransactions: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    this.payments.set(payment.id, fullPayment);
    
    // 将所有交易加入验证队列
    for (const tx of payment.transactions) {
      this.addToVerificationQueue(payment.id, tx.hash, tx.network);
    }

    this.logger.info(`Registered multi-chain payment ${payment.id} with ${payment.transactions.length} transactions`);
    return payment.id;
  }

  /**
   * 协调确认状态
   */
  public async coordinateConfirmations(paymentId: string, strategy?: CoordinationStrategy): Promise<CoordinationResult> {
    const payment = this.payments.get(paymentId);
    if (!payment) {
      throw new Error(`Payment ${paymentId} not found`);
    }

    const results: ConfirmationResult[] = [];
    
    // 验证所有交易
    for (const tx of payment.transactions) {
      try {
        const result = await this.verifier.verifyConfirmation(tx);
        results.push(result);
        
        // 更新支付状态
        if (result.confirmed && !payment.confirmedTransactions.includes(tx.hash)) {
          payment.confirmedTransactions.push(tx.hash);
        }
      } catch (error) {
        this.logger.error(`Failed to verify transaction ${tx.hash} on ${tx.network}:`, error);
        results.push({
          transactionHash: tx.hash,
          network: tx.network,
          confirmed: false,
          confirmations: 0,
          requiredConfirmations: 0,
          status: 'failed',
          timestamp: Date.now(),
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    // 根据策略确定整体状态
    const overallStatus = this.determineOverallStatus(results, strategy);
    
    // 更新支付状态
    payment.status = overallStatus;
    payment.updatedAt = Date.now();

    const coordinationResult: CoordinationResult = {
      paymentId,
      overallStatus,
      confirmedTransactions: payment.confirmedTransactions.length,
      totalTransactions: payment.transactions.length,
      confirmationProgress: payment.confirmedTransactions.length / payment.transactions.length,
      results,
      timestamp: Date.now()
    };

    this.logger.info(`Coordinated payment ${paymentId}: ${overallStatus} (${payment.confirmedTransactions.length}/${payment.transactions.length})`);
    return coordinationResult;
  }

  /**
   * 确定整体确认状态
   */
  private determineOverallStatus(results: ConfirmationResult[], strategy?: CoordinationStrategy): 'pending' | 'confirmed' | 'failed' | 'partial' {
    const confirmedCount = results.filter(r => r.confirmed).length;
    const failedCount = results.filter(r => r.status === 'failed').length;
    const totalCount = results.length;
    const config = this.config.getConfig();

    // 检查是否有失败的交易
    if (failedCount > 0) {
      // 如果策略允许部分失败，则返回partial，否则返回failed
      return strategy?.type === 'all' ? 'failed' : 'partial';
    }

    // 根据策略确定状态
    switch (strategy?.type) {
      case 'all':
        return confirmedCount === totalCount ? 'confirmed' : 'pending';
      
      case 'majority':
        return confirmedCount > totalCount / 2 ? 'confirmed' : 'pending';
      
      case 'threshold':
        const threshold = strategy.threshold || config.confirmation.confirmationThreshold;
        const thresholdCount = Math.ceil(totalCount * threshold);
        return confirmedCount >= thresholdCount ? 'confirmed' : 'pending';
      
      case 'sequential':
        return this.evaluateSequentialStatus(results, strategy.sequentialOrder || []);
      
      default:
        // 使用默认的阈值策略
        const defaultThreshold = config.confirmation.confirmationThreshold;
        const defaultThresholdCount = Math.ceil(totalCount * defaultThreshold);
        return confirmedCount >= defaultThresholdCount ? 'confirmed' : 'pending';
    }
  }

  /**
   * 评估顺序确认状态
   */
  private evaluateSequentialStatus(results: ConfirmationResult[], order: string[]): 'pending' | 'confirmed' | 'partial' {
    if (order.length === 0) {
      return results.every(r => r.confirmed) ? 'confirmed' : 'pending';
    }

    // 按顺序检查确认状态
    for (const network of order) {
      const result = results.find(r => r.network === network);
      if (!result || !result.confirmed) {
        return 'pending';
      }
    }

    return 'confirmed';
  }

  /**
   * 添加到验证队列
   */
  private addToVerificationQueue(paymentId: string, transactionHash: string, network: string): void {
    this.verificationQueue.push({
      paymentId,
      transactionHash,
      network,
      retryCount: 0,
      scheduledAt: Date.now()
    });
  }

  /**
   * 启动验证处理器
   */
  private startVerificationProcessor(): void {
    setInterval(async () => {
      if (this.isProcessing || this.verificationQueue.length === 0) {
        return;
      }

      this.isProcessing = true;
      
      try {
        const item = this.verificationQueue.shift();
        if (!item) return;

        // 检查是否需要重试
        if (item.retryCount >= this.config.getConfig().timeout.maxRetries) {
          this.logger.warn(`Max retries reached for transaction ${item.transactionHash}`);
          return;
        }

        // 验证交易
        const txData: TransactionData = {
          hash: item.transactionHash,
          network: item.network as any
        };

        const result = await this.verifier.verifyConfirmation(txData);
        
        if (result.confirmed) {
          this.logger.info(`Transaction ${item.transactionHash} confirmed on ${item.network}`);
        } else if (result.status === 'failed') {
          this.logger.error(`Transaction ${item.transactionHash} failed on ${item.network}`);
        } else {
          // 重新加入队列进行重试
          item.retryCount++;
          item.scheduledAt = Date.now() + this.calculateRetryDelay(item.retryCount);
          this.verificationQueue.push(item);
        }
      } catch (error) {
        this.logger.error('Error processing verification queue:', error);
      } finally {
        this.isProcessing = false;
      }
    }, 1000); // 每秒处理一次
  }

  /**
   * 计算重试延迟
   */
  private calculateRetryDelay(retryCount: number): number {
    const config = this.config.getConfig().timeout;
    let delay = config.initialDelay * Math.pow(config.backoffMultiplier, retryCount - 1);
    
    if (config.jitter) {
      delay *= (0.5 + Math.random() * 0.5); // 添加50%的随机性
    }
    
    return Math.min(delay, config.maxDelay);
  }

  /**
   * 获取支付状态
   */
  public getPaymentStatus(paymentId: string): MultiChainPayment | null {
    return this.payments.get(paymentId) || null;
  }

  /**
   * 获取所有支付
   */
  public getAllPayments(): MultiChainPayment[] {
    return Array.from(this.payments.values());
  }

  /**
   * 清理过期的支付
   */
  public cleanupExpiredPayments(maxAge: number = 3600000): void { // 默认1小时
    const now = Date.now();
    const expiredPayments: string[] = [];

    for (const [id, payment] of this.payments) {
      if (now - payment.createdAt > maxAge) {
        expiredPayments.push(id);
      }
    }

    for (const id of expiredPayments) {
      this.payments.delete(id);
      this.logger.info(`Cleaned up expired payment ${id}`);
    }
  }

  /**
   * 获取队列状态
   */
  public getQueueStatus(): {
    queueLength: number;
    processing: boolean;
    retryCounts: Record<string, number>;
  } {
    const retryCounts: Record<string, number> = {};
    
    for (const item of this.verificationQueue) {
      retryCounts[item.transactionHash] = (retryCounts[item.transactionHash] || 0) + 1;
    }

    return {
      queueLength: this.verificationQueue.length,
      processing: this.isProcessing,
      retryCounts
    };
  }
}
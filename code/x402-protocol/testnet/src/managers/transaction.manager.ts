/**
 * 交易管理器 - 管理X402支付交易的生命周期
 */

import { v4 as uuidv4 } from 'uuid';
import { X402Transaction, X402PaymentRequest } from '../types/x402.types';
import { Logger } from '../utils/logger';

export class TransactionManager {
  private logger: Logger;
  private transactions: Map<string, X402Transaction> = new Map();
  private paymentRequests: Map<string, X402PaymentRequest> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.logger = new Logger('TransactionManager');
    this.startCleanupTask();
  }

  /**
   * 创建新的支付请求
   */
  public createPaymentRequest(request: X402PaymentRequest): X402PaymentRequest {
    this.paymentRequests.set(request.id, request);
    this.logger.info('Payment request created', { paymentId: request.id });
    return request;
  }

  /**
   * 获取支付请求
   */
  public getPaymentRequest(paymentId: string): X402PaymentRequest | null {
    return this.paymentRequests.get(paymentId) || null;
  }

  /**
   * 创建新交易
   */
  public createTransaction(params: {
    paymentRequestId: string;
    from: string;
    to: string;
    amount: string;
    currency: string;
    requiredConfirmations: number;
  }): X402Transaction {
    const transaction: X402Transaction = {
      id: uuidv4(),
      paymentRequestId: params.paymentRequestId,
      from: params.from,
      to: params.to,
      amount: params.amount,
      currency: params.currency,
      status: 'pending',
      confirmations: 0,
      requiredConfirmations: params.requiredConfirmations,
      createdAt: Date.now(),
      timeoutAt: Date.now() + (30 * 60 * 1000), // 30分钟超时
    };

    this.transactions.set(transaction.id, transaction);
    this.logger.info('Transaction created', { 
      transactionId: transaction.id,
      paymentRequestId: params.paymentRequestId 
    });

    return transaction;
  }

  /**
   * 获取交易
   */
  public getTransaction(transactionId: string): X402Transaction | null {
    return this.transactions.get(transactionId) || null;
  }

  /**
   * 通过支付请求ID获取交易
   */
  public getTransactionByPaymentId(paymentId: string): X402Transaction | null {
    for (const transaction of this.transactions.values()) {
      if (transaction.paymentRequestId === paymentId) {
        return transaction;
      }
    }
    return null;
  }

  /**
   * 更新交易哈希
   */
  public updateTransactionHash(transactionId: string, txHash: string): boolean {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) {
      this.logger.warn('Transaction not found for hash update', { transactionId });
      return false;
    }

    transaction.transactionHash = txHash;
    this.transactions.set(transactionId, transaction);
    
    this.logger.info('Transaction hash updated', { transactionId, txHash });
    return true;
  }

  /**
   * 确认交易
   */
  public async confirmTransaction(paymentId: string, txHash: string, blockNumber: number): Promise<boolean> {
    const transaction = this.getTransactionByPaymentId(paymentId);
    if (!transaction) {
      this.logger.warn('Transaction not found for confirmation', { paymentId });
      return false;
    }

    // 更新交易信息
    transaction.transactionHash = txHash;
    transaction.blockNumber = blockNumber;
    transaction.status = 'confirmed';
    transaction.confirmedAt = Date.now();
    transaction.confirmations = 1;

    this.transactions.set(transaction.id, transaction);
    
    this.logger.info('Transaction confirmed', { 
      paymentId, 
      txHash, 
      blockNumber 
    });

    // 触发回调（如果需要）
    await this.triggerCallback(transaction);

    return true;
  }

  /**
   * 更新交易确认数
   */
  public updateConfirmations(transactionId: string, confirmations: number): boolean {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) {
      return false;
    }

    transaction.confirmations = confirmations;
    
    // 如果达到所需确认数，标记为已确认
    if (confirmations >= transaction.requiredConfirmations && transaction.status === 'pending') {
      transaction.status = 'confirmed';
      transaction.confirmedAt = Date.now();
    }

    this.transactions.set(transactionId, transaction);
    
    this.logger.debug('Transaction confirmations updated', { 
      transactionId, 
      confirmations 
    });

    return true;
  }

  /**
   * 标记交易失败
   */
  public markTransactionFailed(transactionId: string, reason?: string): boolean {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) {
      return false;
    }

    transaction.status = 'failed';
    this.transactions.set(transactionId, transaction);
    
    this.logger.warn('Transaction marked as failed', { 
      transactionId, 
      reason 
    });

    return true;
  }

  /**
   * 取消交易
   */
  public cancelTransaction(paymentId: string): boolean {
    const transaction = this.getTransactionByPaymentId(paymentId);
    if (!transaction) {
      return false;
    }

    transaction.status = 'failed';
    this.transactions.set(transaction.id, transaction);
    
    this.logger.info('Transaction cancelled', { paymentId });
    return true;
  }

  /**
   * 标记交易超时
   */
  public markTransactionTimeout(transactionId: string): boolean {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) {
      return false;
    }

    transaction.status = 'timeout';
    this.transactions.set(transactionId, transaction);
    
    this.logger.warn('Transaction marked as timeout', { transactionId });
    return true;
  }

  /**
   * 获取交易状态
   */
  public getTransactionStatus(transactionId: string): string | null {
    const transaction = this.transactions.get(transactionId);
    return transaction ? transaction.status : null;
  }

  /**
   * 获取所有交易
   */
  public getAllTransactions(): X402Transaction[] {
    return Array.from(this.transactions.values());
  }

  /**
   * 获取指定状态的交易
   */
  public getTransactionsByStatus(status: X402Transaction['status']): X402Transaction[] {
    return this.getAllTransactions().filter(tx => tx.status === status);
  }

  /**
   * 获取活跃交易（未完成）
   */
  public getActiveTransactions(): X402Transaction[] {
    return this.getAllTransactions().filter(tx => 
      tx.status === 'pending' || tx.status === 'confirmed'
    );
  }

  /**
   * 获取超时的交易
   */
  public getTimeoutTransactions(): X402Transaction[] {
    const now = Date.now();
    return this.getAllTransactions().filter(tx => 
      tx.status === 'pending' && tx.timeoutAt < now
    );
  }

  /**
   * 清理过期交易
   */
  public cleanupExpiredTransactions(): number {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [id, transaction] of this.transactions.entries()) {
      // 清理超时的待处理交易
      if (transaction.status === 'pending' && transaction.timeoutAt < now) {
        transaction.status = 'timeout';
        this.transactions.set(id, transaction);
        cleanedCount++;
      }
      
      // 清理过旧的已确认交易（24小时前）
      if (transaction.status === 'confirmed' && transaction.confirmedAt) {
        if (now - transaction.confirmedAt > 24 * 60 * 60 * 1000) {
          this.transactions.delete(id);
          cleanedCount++;
        }
      }
      
      // 清理过旧的失败交易（12小时前）
      if (transaction.status === 'failed') {
        if (now - transaction.createdAt > 12 * 60 * 60 * 1000) {
          this.transactions.delete(id);
          cleanedCount++;
        }
      }
    }

    if (cleanedCount > 0) {
      this.logger.info('Cleaned up expired transactions', { count: cleanedCount });
    }

    return cleanedCount;
  }

  /**
   * 获取交易统计
   */
  public getTransactionStats(): {
    total: number;
    pending: number;
    confirmed: number;
    failed: number;
    timeout: number;
    active: number;
  } {
    const allTransactions = this.getAllTransactions();
    
    return {
      total: allTransactions.length,
      pending: allTransactions.filter(tx => tx.status === 'pending').length,
      confirmed: allTransactions.filter(tx => tx.status === 'confirmed').length,
      failed: allTransactions.filter(tx => tx.status === 'failed').length,
      timeout: allTransactions.filter(tx => tx.status === 'timeout').length,
      active: allTransactions.filter(tx => 
        tx.status === 'pending' || tx.status === 'confirmed'
      ).length,
    };
  }

  /**
   * 触发支付回调
   */
  private async triggerCallback(transaction: X402Transaction): Promise<void> {
    try {
      const paymentRequest = this.getPaymentRequest(transaction.paymentRequestId);
      if (!paymentRequest || !paymentRequest.callbackUrl) {
        return;
      }

      // 发送回调通知
      const callbackData = {
        paymentId: transaction.paymentRequestId,
        transactionId: transaction.id,
        status: transaction.status,
        transactionHash: transaction.transactionHash,
        blockNumber: transaction.blockNumber,
        amount: transaction.amount,
        currency: transaction.currency,
        confirmedAt: transaction.confirmedAt,
      };

      // 这里应该发送HTTP请求到回调URL
      // 为了简化，我们只记录日志
      this.logger.info('Triggering payment callback', {
        callbackUrl: paymentRequest.callbackUrl,
        data: callbackData,
      });

    } catch (error) {
      this.logger.error('Failed to trigger callback', error);
    }
  }

  /**
   * 启动清理任务
   */
  private startCleanupTask(): void {
    // 每5分钟清理一次过期交易
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredTransactions();
    }, 5 * 60 * 1000);

    this.logger.info('Cleanup task started');
  }

  /**
   * 停止清理任务
   */
  public stopCleanupTask(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
      this.logger.info('Cleanup task stopped');
    }
  }

  /**
   * 导出交易数据
   */
  public exportTransactions(): string {
    const data = {
      transactions: this.getAllTransactions(),
      paymentRequests: Array.from(this.paymentRequests.values()),
      exportedAt: Date.now(),
    };

    return JSON.stringify(data, null, 2);
  }

  /**
   * 导入交易数据
   */
  public importTransactions(data: string): boolean {
    try {
      const parsed = JSON.parse(data);
      
      if (parsed.transactions) {
        for (const tx of parsed.transactions) {
          this.transactions.set(tx.id, tx);
        }
      }

      if (parsed.paymentRequests) {
        for (const request of parsed.paymentRequests) {
          this.paymentRequests.set(request.id, request);
        }
      }

      this.logger.info('Transactions imported successfully');
      return true;

    } catch (error) {
      this.logger.error('Failed to import transactions', error);
      return false;
    }
  }
}
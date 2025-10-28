/**
 * 支付确认机制
 * 负责管理支付的确认状态、流程和通知
 */

import { PaymentRequest, Transaction, VerificationResult, EventEmitter } from '../types';
import { Logger } from '../utils/logger';
import { TransactionVerifier } from '../blockchain/transaction-verifier';

export interface ConfirmationStatus {
  paymentId: string;
  status: 'pending' | 'confirmed' | 'failed' | 'expired';
  transactionHash?: string;
  confirmations: number;
  requiredConfirmations: number;
  timestamp: number;
  lastChecked: number;
  errors?: string[];
  metadata?: Record<string, any>;
}

export interface ConfirmationListener {
  onConfirmed: (status: ConfirmationStatus) => void;
  onFailed: (status: ConfirmationStatus) => void;
  onExpired: (status: ConfirmationStatus) => void;
  onProgress: (status: ConfirmationStatus) => void;
}

export class PaymentConfirmer {
  private logger: Logger;
  private verifier: TransactionVerifier;
  private confirmations: Map<string, ConfirmationStatus> = new Map();
  private listeners: Map<string, ConfirmationListener[]> = new Map();
  private checkInterval: number = 30000; // 30秒
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private eventEmitter: EventEmitter;

  constructor(
    verifier: TransactionVerifier,
    eventEmitter?: EventEmitter,
    checkInterval: number = 30000
  ) {
    this.logger = new Logger('PaymentConfirmer');
    this.verifier = verifier;
    this.eventEmitter = eventEmitter || this.createSimpleEventEmitter();
    this.checkInterval = checkInterval;
  }

  /**
   * 开始确认支付
   */
  async confirmPayment(
    paymentRequest: PaymentRequest,
    options: {
      requiredConfirmations?: number;
      timeout?: number;
      checkInterval?: number;
    } = {}
  ): Promise<ConfirmationStatus> {
    try {
      this.logger.info(`开始确认支付: ${paymentRequest.id}`);
      
      const {
        requiredConfirmations = 12,
        timeout = 300000, // 5分钟
        checkInterval = this.checkInterval
      } = options;

      const status: ConfirmationStatus = {
        paymentId: paymentRequest.id,
        status: 'pending',
        confirmations: 0,
        requiredConfirmations,
        timestamp: Date.now(),
        lastChecked: Date.now(),
        metadata: {
          amount: paymentRequest.amount,
          currency: paymentRequest.currency,
          from: paymentRequest.from,
          to: paymentRequest.to,
          expiresAt: paymentRequest.expiresAt
        }
      };

      this.confirmations.set(paymentRequest.id, status);
      
      // 设置超时处理
      this.setupTimeout(paymentRequest.id, timeout);
      
      // 开始定期检查
      this.startPeriodicCheck(paymentRequest.id, checkInterval);
      
      // 立即执行一次检查
      await this.checkPaymentStatus(paymentRequest.id);
      
      this.logger.info(`支付确认已启动: ${paymentRequest.id}`);
      return status;
    } catch (error) {
      this.logger.error(`启动支付确认失败: ${paymentRequest.id}`, error);
      throw error;
    }
  }

  /**
   * 检查支付状态
   */
  async checkPaymentStatus(paymentId: string): Promise<ConfirmationStatus> {
    try {
      const status = this.confirmations.get(paymentId);
      if (!status) {
        throw new Error(`支付记录不存在: ${paymentId}`);
      }

      this.logger.debug(`检查支付状态: ${paymentId}`);
      
      status.lastChecked = Date.now();

      // 检查是否已过期
      if (this.isExpired(status)) {
        status.status = 'expired';
        this.notifyListeners('expired', status);
        this.cleanup(paymentId);
        return status;
      }

      // 如果没有交易哈希，尝试从支付请求中获取
      if (!status.transactionHash && status.metadata) {
        // 在实际实现中，这里会查询区块链或数据库
        // 模拟获取交易哈希
        status.transactionHash = await this.mockGetTransactionHash(paymentId);
      }

      if (!status.transactionHash) {
        this.notifyListeners('progress', status);
        return status;
      }

      // 验证交易
      const transaction = await this.verifier.getTransaction(status.transactionHash);
      if (!transaction) {
        status.errors = status.errors || [];
        if (!status.errors.includes('交易未找到')) {
          status.errors.push('交易未找到');
        }
        this.notifyListeners('progress', status);
        return status;
      }

      // 验证交易与支付请求的匹配性
      const paymentRequest: PaymentRequest = {
        id: paymentId,
        amount: status.metadata.amount,
        currency: status.metadata.currency,
        from: status.metadata.from,
        to: status.metadata.to,
        timestamp: status.timestamp
      };

      const verificationResult = await this.verifier.validateTransaction(transaction, paymentRequest);
      
      // 更新状态
      status.transactionHash = transaction.hash;
      status.confirmations = verificationResult.confirmations;
      
      if (verificationResult.errors && verificationResult.errors.length > 0) {
        status.errors = verificationResult.errors;
        status.status = 'failed';
        this.notifyListeners('failed', status);
        this.cleanup(paymentId);
      } else if (verificationResult.confirmations >= status.requiredConfirmations) {
        status.status = 'confirmed';
        this.notifyListeners('confirmed', status);
        this.cleanup(paymentId);
      } else {
        this.notifyListeners('progress', status);
      }

      return status;
    } catch (error) {
      this.logger.error(`检查支付状态失败: ${paymentId}`, error);
      
      const status = this.confirmations.get(paymentId);
      if (status) {
        status.errors = status.errors || [];
        status.errors.push(`检查失败: ${error.message}`);
        this.notifyListeners('failed', status);
      }
      
      throw error;
    }
  }

  /**
   * 添加确认监听器
   */
  addListener(paymentId: string, listener: ConfirmationListener): void {
    const listeners = this.listeners.get(paymentId) || [];
    listeners.push(listener);
    this.listeners.set(paymentId, listeners);
    this.logger.debug(`添加确认监听器: ${paymentId}`);
  }

  /**
   * 移除确认监听器
   */
  removeListener(paymentId: string, listener: ConfirmationListener): void {
    const listeners = this.listeners.get(paymentId) || [];
    const index = listeners.indexOf(listener);
    if (index > -1) {
      listeners.splice(index, 1);
      this.listeners.set(paymentId, listeners);
      this.logger.debug(`移除确认监听器: ${paymentId}`);
    }
  }

  /**
   * 获取确认状态
   */
  getConfirmationStatus(paymentId: string): ConfirmationStatus | undefined {
    return this.confirmations.get(paymentId);
  }

  /**
   * 获取所有确认状态
   */
  getAllConfirmationStatuses(): ConfirmationStatus[] {
    return Array.from(this.confirmations.values());
  }

  /**
   * 取消确认
   */
  cancelConfirmation(paymentId: string): boolean {
    try {
      this.logger.info(`取消确认: ${paymentId}`);
      
      this.cleanup(paymentId);
      
      const status = this.confirmations.get(paymentId);
      if (status) {
        status.status = 'failed';
        this.notifyListeners('failed', status);
      }
      
      return true;
    } catch (error) {
      this.logger.error(`取消确认失败: ${paymentId}`, error);
      return false;
    }
  }

  /**
   * 批量确认
   */
  async batchConfirmPayments(
    paymentRequests: PaymentRequest[],
    options: {
      requiredConfirmations?: number;
      timeout?: number;
      checkInterval?: number;
    } = {}
  ): Promise<ConfirmationStatus[]> {
    this.logger.info(`批量确认 ${paymentRequests.length} 个支付`);
    
    const statuses: ConfirmationStatus[] = [];
    
    // 并行启动所有确认
    const promises = paymentRequests.map(async (paymentRequest) => {
      try {
        return await this.confirmPayment(paymentRequest, options);
      } catch (error) {
        this.logger.error(`批量确认支付失败: ${paymentRequest.id}`, error);
        return {
          paymentId: paymentRequest.id,
          status: 'failed' as const,
          confirmations: 0,
          requiredConfirmations: options.requiredConfirmations || 12,
          timestamp: Date.now(),
          lastChecked: Date.now(),
          errors: [error.message]
        };
      }
    });

    const results = await Promise.all(promises);
    return results;
  }

  /**
   * 设置超时处理
   */
  private setupTimeout(paymentId: string, timeout: number): void {
    setTimeout(() => {
      const status = this.confirmations.get(paymentId);
      if (status && status.status === 'pending') {
        this.logger.warn(`支付确认超时: ${paymentId}`);
        status.status = 'expired';
        this.notifyListeners('expired', status);
        this.cleanup(paymentId);
      }
    }, timeout);
  }

  /**
   * 开始定期检查
   */
  private startPeriodicCheck(paymentId: string, interval: number): void {
    const intervalId = setInterval(async () => {
      try {
        const status = this.confirmations.get(paymentId);
        if (!status || status.status !== 'pending') {
          clearInterval(intervalId);
          this.intervals.delete(paymentId);
          return;
        }

        await this.checkPaymentStatus(paymentId);
      } catch (error) {
        this.logger.error(`定期检查失败: ${paymentId}`, error);
      }
    }, interval);

    this.intervals.set(paymentId, intervalId);
  }

  /**
   * 检查是否过期
   */
  private isExpired(status: ConfirmationStatus): boolean {
    if (status.metadata?.expiresAt) {
      return Date.now() > status.metadata.expiresAt;
    }
    return false;
  }

  /**
   * 通知监听器
   */
  private notifyListeners(event: 'confirmed' | 'failed' | 'expired' | 'progress', status: ConfirmationStatus): void {
    const listeners = this.listeners.get(status.paymentId) || [];
    
    listeners.forEach(listener => {
      try {
        switch (event) {
          case 'confirmed':
            listener.onConfirmed(status);
            break;
          case 'failed':
            listener.onFailed(status);
            break;
          case 'expired':
            listener.onExpired(status);
            break;
          case 'progress':
            listener.onProgress(status);
            break;
        }
      } catch (error) {
        this.logger.error(`通知监听器失败: ${status.paymentId}`, error);
      }
    });

    // 触发事件
    this.eventEmitter.emit(`confirmation:${event}`, status);
  }

  /**
   * 清理资源
   */
  private cleanup(paymentId: string): void {
    // 清除定期检查
    const interval = this.intervals.get(paymentId);
    if (interval) {
      clearInterval(interval);
      this.intervals.delete(paymentId);
    }

    // 清除监听器
    this.listeners.delete(paymentId);
  }

  /**
   * 模拟获取交易哈希
   */
  private async mockGetTransactionHash(paymentId: string): Promise<string> {
    // 模拟延迟
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 模拟 90% 的概率找到交易
    if (Math.random() > 0.1) {
      return `0x${Math.random().toString(16).substr(2, 64).padStart(64, '0')}`;
    }
    
    return '';
  }

  /**
   * 创建简单事件发射器
   */
  private createSimpleEventEmitter(): EventEmitter {
    const events: Map<string, Function[]> = new Map();

    return {
      on: (event: string, callback: Function) => {
        const callbacks = events.get(event) || [];
        callbacks.push(callback);
        events.set(event, callbacks);
      },
      off: (event: string, callback: Function) => {
        const callbacks = events.get(event) || [];
        const index = callbacks.indexOf(callback);
        if (index > -1) {
          callbacks.splice(index, 1);
          events.set(event, callbacks);
        }
      },
      emit: (event: string, data?: any) => {
        const callbacks = events.get(event) || [];
        callbacks.forEach(callback => {
          try {
            callback(data);
          } catch (error) {
            this.logger.error(`事件处理失败: ${event}`, error);
          }
        });
      }
    };
  }

  /**
   * 销毁确认器
   */
  destroy(): void {
    this.logger.info('销毁支付确认器');
    
    // 清除所有定时器
    this.intervals.forEach((interval) => clearInterval(interval));
    this.intervals.clear();
    
    // 清除所有监听器
    this.listeners.clear();
    
    // 清除确认状态
    this.confirmations.clear();
  }
}
/**
 * X402 支付验证和确认系统
 * 主入口文件，整合所有验证模块
 */

import { Logger } from '../utils/logger';
import { TransactionVerifier } from './blockchain/transaction-verifier';
import { PaymentConfirmer } from './confirmations/payment-confirmer';
import { MultiSigValidator } from './multisig/multi-sig-validator';
import { TimeoutHandler } from './timeout/timeout-handler';
import { PaymentDeduplicator } from './deduplication/payment-deduplicator';

import {
  PaymentRequest,
  Transaction,
  VerificationResult,
  MultiSigConfig,
  TimeoutConfig,
  DeduplicationConfig,
  VerificationContext,
  EventEmitter
} from './types';

export interface VerificationSystemConfig {
  network: {
    requiredConfirmations: number;
    timeout: number;
    rpcUrl?: string;
  };
  verification: {
    enableMultiSig: boolean;
    enableTimeoutHandling: boolean;
    enableDeduplication: boolean;
  };
  multisig?: MultiSigConfig;
  timeout?: Partial<TimeoutConfig>;
  deduplication?: Partial<DeduplicationConfig>;
}

export interface VerificationSystemResult {
  isValid: boolean;
  paymentId: string;
  transactionHash?: string;
  confirmations?: number;
  errors?: string[];
  warnings?: string[];
  metadata?: Record<string, any>;
}

export class X402VerificationSystem {
  private logger: Logger;
  private config: VerificationSystemConfig;
  private eventEmitter: EventEmitter;
  
  // 核心组件
  private transactionVerifier: TransactionVerifier;
  private paymentConfirmer: PaymentConfirmer;
  private multiSigValidator: MultiSigValidator;
  private timeoutHandler: TimeoutHandler;
  private paymentDeduplicator: PaymentDeduplicator;

  constructor(
    config: VerificationSystemConfig,
    eventEmitter?: EventEmitter
  ) {
    this.logger = new Logger('X402VerificationSystem');
    this.config = config;
    this.eventEmitter = eventEmitter || this.createSimpleEventEmitter();

    // 初始化核心组件
    this.initializeComponents();
  }

  /**
   * 初始化所有组件
   */
  private initializeComponents(): void {
    try {
      this.logger.info('初始化X402验证系统');

      // 初始化区块链交易验证器
      this.transactionVerifier = new TransactionVerifier({
        requiredConfirmations: this.config.network.requiredConfirmations,
        maxTransactionAge: this.config.network.timeout
      });

      // 初始化支付确认器
      this.paymentConfirmer = new PaymentConfirmer(
        this.transactionVerifier,
        this.eventEmitter
      );

      // 初始化多签名验证器
      this.multiSigValidator = new MultiSigValidator();
      if (this.config.multisig) {
        this.multiSigValidator.registerConfig('default', this.config.multisig);
      }

      // 初始化超时处理器
      this.timeoutHandler = new TimeoutHandler(
        {
          transactionTimeout: this.config.network.timeout,
          confirmationTimeout: this.config.network.timeout * 2,
          signatureTimeout: this.config.network.timeout * 3,
          paymentTimeout: this.config.network.timeout * 6,
          ...this.config.timeout
        },
        this.eventEmitter
      );

      // 初始化防重复支付器
      this.paymentDeduplicator = new PaymentDeduplicator(this.config.deduplication);

      this.logger.info('X402验证系统初始化完成');
    } catch (error) {
      this.logger.error('初始化X402验证系统失败', error);
      throw error;
    }
  }

  /**
   * 验证支付请求
   */
  async verifyPayment(
    paymentRequest: PaymentRequest,
    options: {
      transactionHash?: string;
      signatures?: string[];
      timeout?: number;
      requiredConfirmations?: number;
    } = {}
  ): Promise<VerificationSystemResult> {
    try {
      this.logger.info(`开始验证支付: ${paymentRequest.id}`);
      
      const {
        transactionHash,
        signatures = [],
        timeout = this.config.network.timeout,
        requiredConfirmations = this.config.network.requiredConfirmations
      } = options;

      const result: VerificationSystemResult = {
        isValid: false,
        paymentId: paymentRequest.id,
        errors: [],
        warnings: [],
        metadata: {}
      };

      // 1. 防重复支付检查
      if (this.config.verification.enableDeduplication) {
        const duplicateCheck = this.paymentDeduplicator.checkDuplicate(paymentRequest);
        if (duplicateCheck.isDuplicate) {
          result.errors?.push(`检测到重复支付: ${duplicateCheck.reason}`);
          result.metadata!.duplicateCheck = duplicateCheck;
          return result;
        }
      }

      // 2. 记录支付（用于防重复）
      this.paymentDeduplicator.recordPayment(paymentRequest);

      // 3. 设置超时处理
      if (this.config.verification.enableTimeoutHandling) {
        this.timeoutHandler.setPaymentTimeout(paymentRequest.id, {
          timeout,
          callback: () => {
            this.logger.warn(`支付验证超时: ${paymentRequest.id}`);
            this.eventEmitter.emit('verification:timeout', { paymentId: paymentRequest.id });
          }
        });
      }

      // 4. 多签名验证
      if (this.config.verification.enableMultiSig && signatures.length > 0) {
        const multiSigResult = await this.validateMultiSig(paymentRequest, signatures);
        if (!multiSigResult.isValid) {
          result.errors?.push(...(multiSigResult.errors || []));
          result.warnings?.push(...(multiSigResult.warnings || []));
          return result;
        }
        result.metadata!.multiSigValidation = multiSigResult;
      }

      // 5. 区块链交易验证
      if (transactionHash) {
        const verificationResult = await this.validateTransaction(paymentRequest, transactionHash, requiredConfirmations);
        if (!verificationResult.isValid) {
          result.errors?.push(...(verificationResult.errors || []));
          result.warnings?.push(...(verificationResult.warnings || []));
          result.confirmations = verificationResult.confirmations;
          return result;
        }
        
        result.transactionHash = transactionHash;
        result.confirmations = verificationResult.confirmations;
        result.metadata!.transactionValidation = verificationResult;
      }

      // 6. 启动支付确认流程
      const confirmationStatus = await this.paymentConfirmer.confirmPayment(paymentRequest, {
        requiredConfirmations,
        timeout
      });

      result.metadata!.confirmation = confirmationStatus;

      // 7. 最终验证结果
      if (confirmationStatus.status === 'confirmed') {
        result.isValid = true;
        this.logger.info(`支付验证成功: ${paymentRequest.id}`);
      } else if (confirmationStatus.status === 'failed') {
        result.errors?.push('支付确认失败');
      } else {
        result.warnings?.push('支付仍在确认中');
      }

      return result;
    } catch (error) {
      this.logger.error(`支付验证失败: ${paymentRequest.id}`, error);
      return {
        isValid: false,
        paymentId: paymentRequest.id,
        errors: [`验证过程发生错误: ${error.message}`]
      };
    }
  }

  /**
   * 验证交易
   */
  private async validateTransaction(
    paymentRequest: PaymentRequest,
    transactionHash: string,
    requiredConfirmations: number
  ): Promise<VerificationResult> {
    try {
      this.logger.debug(`验证交易: ${transactionHash}`);
      
      const transaction = await this.transactionVerifier.getTransaction(transactionHash);
      if (!transaction) {
        return {
          isValid: false,
          confirmations: 0,
          requiredConfirmations,
          errors: ['交易不存在']
        };
      }

      const verificationResult = await this.transactionVerifier.validateTransaction(transaction, paymentRequest);
      
      // 更新防重复支付记录
      this.paymentDeduplicator.updatePaymentStatus(
        paymentRequest.id,
        transaction.status === 'confirmed' ? 'confirmed' : 'pending',
        transaction
      );

      return verificationResult;
    } catch (error) {
      this.logger.error(`验证交易失败: ${transactionHash}`, error);
      return {
        isValid: false,
        confirmations: 0,
        requiredConfirmations,
        errors: [`交易验证失败: ${error.message}`]
      };
    }
  }

  /**
   * 验证多签名
   */
  private async validateMultiSig(
    paymentRequest: PaymentRequest,
    signatures: string[]
  ): Promise<any> {
    try {
      this.logger.debug(`验证多签名: ${signatures.length} 个签名`);
      
      if (!this.config.multisig) {
        return { isValid: true, warnings: ['未配置多签名'] };
      }

      // 创建多签名交易
      const transactionId = this.multiSigValidator.createMultiSigTransaction(paymentRequest, 'default');
      
      // 添加签名
      for (const signature of signatures) {
        const signatureObj = {
          signer: '0x0000000000000000000000000000000000000000', // 模拟签名者
          signature,
          timestamp: Date.now(),
          message: `Payment ${paymentRequest.id}`
        };
        
        this.multiSigValidator.addSignature(transactionId, signatureObj);
      }

      // 验证签名
      const validationResult = this.multiSigValidator.validateSignatures(transactionId);
      
      return validationResult;
    } catch (error) {
      this.logger.error('验证多签名失败', error);
      return {
        isValid: false,
        errors: [`多签名验证失败: ${error.message}`]
      };
    }
  }

  /**
   * 批量验证支付
   */
  async batchVerifyPayments(
    paymentRequests: PaymentRequest[],
    options: {
      transactionHashes?: string[];
      signatures?: string[][];
      timeout?: number;
      requiredConfirmations?: number;
    } = {}
  ): Promise<VerificationSystemResult[]> {
    try {
      this.logger.info(`批量验证 ${paymentRequests.length} 个支付`);
      
      const results: VerificationSystemResult[] = [];
      
      // 并行验证所有支付
      const promises = paymentRequests.map(async (paymentRequest, index) => {
        const transactionHash = options.transactionHashes?.[index];
        const signatures = options.signatures?.[index] || [];
        
        return this.verifyPayment(paymentRequest, {
          transactionHash,
          signatures,
          timeout: options.timeout,
          requiredConfirmations: options.requiredConfirmations
        });
      });

      const batchResults = await Promise.all(promises);
      return batchResults;
    } catch (error) {
      this.logger.error('批量验证支付失败', error);
      throw error;
    }
  }

  /**
   * 获取验证状态
   */
  getVerificationStatus(paymentId: string): {
    payment?: PaymentRequest;
    confirmation?: any;
    timeoutTasks?: any[];
    duplicateRecord?: any;
  } {
    return {
      payment: undefined, // 需要从外部存储获取
      confirmation: this.paymentConfirmer.getConfirmationStatus(paymentId),
      timeoutTasks: this.timeoutHandler.getPaymentTimeoutTasks(paymentId),
      duplicateRecord: this.paymentDeduplicator.getPaymentRecord(paymentId)
    };
  }

  /**
   * 获取系统统计信息
   */
  getSystemStats(): {
    confirmations: {
      pending: number;
      confirmed: number;
      failed: number;
    };
    timeouts: {
      total: number;
      active: number;
    };
    duplicates: {
      total: number;
      cacheSize: number;
    };
    multisig: {
      transactions: number;
      configs: number;
    };
  } {
    const confirmationStatuses = this.paymentConfirmer.getAllConfirmationStatuses();
    const timeoutTasks = this.timeoutHandler.getAllTimeoutTasks();
    const duplicateStats = this.paymentDeduplicator.getDuplicateStats();
    const multiSigTransactions = this.multiSigValidator.getAllTransactions();

    return {
      confirmations: {
        pending: confirmationStatuses.filter(s => s.status === 'pending').length,
        confirmed: confirmationStatuses.filter(s => s.status === 'confirmed').length,
        failed: confirmationStatuses.filter(s => s.status === 'failed').length
      },
      timeouts: {
        total: timeoutTasks.length,
        active: timeoutTasks.filter(t => t.status === 'pending').length
      },
      duplicates: {
        total: duplicateStats.total,
        cacheSize: duplicateStats.cacheSize
      },
      multisig: {
        transactions: multiSigTransactions.length,
        configs: 1 // 简化实现
      }
    };
  }

  /**
   * 清理过期数据
   */
  cleanup(): number {
    let cleanedCount = 0;
    
    try {
      // 清理超时任务
      cleanedCount += this.timeoutHandler.cleanupExpiredTasks();
      
      // 清理重复支付记录
      cleanedCount += this.paymentDeduplicator.cleanupExpiredRecords();
      
      // 清理多签名交易
      cleanedCount += this.multiSigValidator.cleanupExpiredTransactions();
      
      this.logger.info(`清理完成，共清理 ${cleanedCount} 个过期项目`);
    } catch (error) {
      this.logger.error('清理过期数据时发生错误', error);
    }
    
    return cleanedCount;
  }

  /**
   * 销毁验证系统
   */
  destroy(): void {
    this.logger.info('销毁X402验证系统');
    
    try {
      // 销毁所有组件
      this.paymentConfirmer.destroy();
      this.timeoutHandler.destroy();
      this.paymentDeduplicator.destroy();
      this.multiSigValidator.destroy();
      
      this.logger.info('X402验证系统已销毁');
    } catch (error) {
      this.logger.error('销毁验证系统时发生错误', error);
    }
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
}
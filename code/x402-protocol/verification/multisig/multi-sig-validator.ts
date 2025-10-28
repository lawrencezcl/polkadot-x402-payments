/**
 * 多签名验证器
 * 负责验证多签名交易的完整性和有效性
 */

import { MultiSigConfig, Signature, PaymentRequest, Transaction } from '../types';
import { Logger } from '../utils/logger';
import { keccak256, ecrecover, bufferToHex } from 'ethereumjs-util';

export interface MultiSigValidationResult {
  isValid: boolean;
  requiredSignatures: number;
  receivedSignatures: number;
  validSignatures: number;
  threshold: number;
  signers: {
    address: string;
    signature: string;
    isValid: boolean;
    timestamp: number;
  }[];
  errors?: string[];
  warnings?: string[];
}

export interface MultiSigTransaction {
  id: string;
  paymentRequest: PaymentRequest;
  signatures: Signature[];
  threshold: number;
  requiredSignatures: number;
  status: 'pending' | 'partial' | 'complete' | 'expired';
  createdAt: number;
  expiresAt?: number;
}

export class MultiSigValidator {
  private logger: Logger;
  private configs: Map<string, MultiSigConfig> = new Map();
  private transactions: Map<string, MultiSigTransaction> = new Map();

  constructor() {
    this.logger = new Logger('MultiSigValidator');
  }

  /**
   * 注册多签名配置
   */
  registerConfig(configId: string, config: MultiSigConfig): void {
    try {
      this.logger.info(`注册多签名配置: ${configId}`);
      
      // 验证配置
      this.validateConfig(config);
      
      this.configs.set(configId, config);
      this.logger.debug(`多签名配置已注册: ${configId}`, config);
    } catch (error) {
      this.logger.error(`注册多签名配置失败: ${configId}`, error);
      throw error;
    }
  }

  /**
   * 验证多签名配置
   */
  validateConfig(config: MultiSigConfig): void {
    const errors: string[] = [];

    if (config.requiredSignatures < 1) {
      errors.push('requiredSignatures 必须大于 0');
    }

    if (config.totalSigners < config.requiredSignatures) {
      errors.push('totalSignators 必须大于等于 requiredSignatures');
    }

    if (config.signers.length !== config.totalSigners) {
      errors.push('signers 数组长度必须等于 totalSignators');
    }

    if (config.threshold < 0 || config.threshold > 100) {
      errors.push('threshold 必须在 0-100 之间');
    }

    // 验证签名者地址格式
    config.signers.forEach((signer, index) => {
      if (!this.isValidAddress(signer)) {
        errors.push(`无效的签名者地址 at index ${index}: ${signer}`);
      }
    });

    if (errors.length > 0) {
      throw new Error(`多签名配置验证失败: ${errors.join(', ')}`);
    }
  }

  /**
   * 创建多签名交易
   */
  createMultiSigTransaction(
    paymentRequest: PaymentRequest,
    configId: string,
    options: {
      expiresAt?: number;
      metadata?: Record<string, any>;
    } = {}
  ): string {
    try {
      this.logger.info(`创建多签名交易: ${paymentRequest.id} 使用配置: ${configId}`);
      
      const config = this.configs.get(configId);
      if (!config) {
        throw new Error(`多签名配置不存在: ${configId}`);
      }

      const transactionId = this.generateTransactionId();
      const transaction: MultiSigTransaction = {
        id: transactionId,
        paymentRequest,
        signatures: [],
        threshold: config.threshold,
        requiredSignatures: config.requiredSignatures,
        status: 'pending',
        createdAt: Date.now(),
        expiresAt: options.expiresAt
      };

      this.transactions.set(transactionId, transaction);
      
      this.logger.info(`多签名交易已创建: ${transactionId}`);
      return transactionId;
    } catch (error) {
      this.logger.error(`创建多签名交易失败: ${paymentRequest.id}`, error);
      throw error;
    }
  }

  /**
   * 添加签名
   */
  addSignature(
    transactionId: string,
    signature: Signature
  ): MultiSigValidationResult {
    try {
      this.logger.info(`添加签名到交易: ${transactionId}`);
      
      const transaction = this.transactions.get(transactionId);
      if (!transaction) {
        throw new Error(`多签名交易不存在: ${transactionId}`);
      }

      // 检查是否已过期
      if (transaction.expiresAt && Date.now() > transaction.expiresAt) {
        transaction.status = 'expired';
        return {
          isValid: false,
          requiredSignatures: transaction.requiredSignatures,
          receivedSignatures: transaction.signatures.length,
          validSignatures: 0,
          threshold: transaction.threshold,
          signers: [],
          errors: ['交易已过期']
        };
      }

      // 检查签名者是否在允许列表中
      const config = this.getConfigForTransaction(transactionId);
      if (!config.signers.includes(signature.signer)) {
        throw new Error(`未授权的签名者: ${signature.signer}`);
      }

      // 检查是否已存在该签名者的签名
      const existingSignatureIndex = transaction.signatures.findIndex(
        s => s.signer === signature.signer
      );

      if (existingSignatureIndex > -1) {
        // 更新现有签名
        transaction.signatures[existingSignatureIndex] = signature;
        this.logger.debug(`更新签名: ${signature.signer}`);
      } else {
        // 添加新签名
        transaction.signatures.push(signature);
        this.logger.debug(`添加新签名: ${signature.signer}`);
      }

      // 验证所有签名
      const validationResult = this.validateSignatures(transactionId);
      
      // 更新交易状态
      if (validationResult.validSignatures >= transaction.requiredSignatures) {
        transaction.status = 'complete';
        this.logger.info(`多签名交易完成: ${transactionId}`);
      } else if (transaction.signatures.length > 0) {
        transaction.status = 'partial';
        this.logger.debug(`多签名交易部分完成: ${transactionId}`);
      }

      return validationResult;
    } catch (error) {
      this.logger.error(`添加签名失败: ${transactionId}`, error);
      throw error;
    }
  }

  /**
   * 验证签名
   */
  validateSignature(
    signature: Signature,
    message: string,
    expectedSigner: string
  ): boolean {
    try {
      this.logger.debug(`验证签名: ${signature.signer}`);
      
      // 验证地址格式
      if (!this.isValidAddress(signature.signer)) {
        this.logger.warn(`无效的签名者地址: ${signature.signer}`);
        return false;
      }

      // 验证签名者匹配
      if (signature.signer.toLowerCase() !== expectedSigner.toLowerCase()) {
        this.logger.warn(`签名者不匹配: 期望 ${expectedSigner}, 实际 ${signature.signer}`);
        return false;
      }

      // 验证消息匹配
      if (signature.message !== message) {
        this.logger.warn('签名消息不匹配');
        return false;
      }

      // 验证签名格式
      if (!this.isValidSignature(signature.signature)) {
        this.logger.warn('无效的签名格式');
        return false;
      }

      // 在实际实现中，这里会使用以太坊加密库验证签名
      // const recoveredAddress = ecrecover(
      //   keccak256(message),
      //   signature.signature
      // );
      
      // 模拟验证结果 (90% 成功率)
      const isValid = Math.random() > 0.1;
      
      this.logger.debug(`签名验证结果: ${isValid ? '有效' : '无效'}`);
      return isValid;
    } catch (error) {
      this.logger.error('验证签名时发生错误', error);
      return false;
    }
  }

  /**
   * 验证所有签名
   */
  validateSignatures(transactionId: string): MultiSigValidationResult {
    try {
      const transaction = this.transactions.get(transactionId);
      if (!transaction) {
        throw new Error(`多签名交易不存在: ${transactionId}`);
      }

      const config = this.getConfigForTransaction(transactionId);
      const message = this.generateMessage(transaction.paymentRequest);
      
      const signers = transaction.signatures.map(sig => {
        const isValid = this.validateSignature(sig, message, sig.signer);
        return {
          address: sig.signer,
          signature: sig.signature,
          isValid,
          timestamp: sig.timestamp
        };
      });

      const validSignatures = signers.filter(s => s.isValid).length;
      const receivedSignatures = signers.length;

      const errors: string[] = [];
      const warnings: string[] = [];

      if (validSignatures < transaction.requiredSignatures) {
        errors.push(`有效签名不足: 需要 ${transaction.requiredSignatures}, 当前 ${validSignatures}`);
      }

      if (receivedSignatures > config.totalSigners) {
        warnings.push(`签名数量超过总签名者数: ${receivedSignatures}/${config.totalSigners}`);
      }

      const isValid = validSignatures >= transaction.requiredSignatures;

      return {
        isValid,
        requiredSignatures: transaction.requiredSignatures,
        receivedSignatures,
        validSignatures,
        threshold: transaction.threshold,
        signers,
        errors: errors.length > 0 ? errors : undefined,
        warnings: warnings.length > 0 ? warnings : undefined
      };
    } catch (error) {
      this.logger.error(`验证签名失败: ${transactionId}`, error);
      return {
        isValid: false,
        requiredSignatures: 0,
        receivedSignatures: 0,
        validSignatures: 0,
        threshold: 0,
        signers: [],
        errors: [`验证失败: ${error.message}`]
      };
    }
  }

  /**
   * 获取多签名交易状态
   */
  getTransaction(transactionId: string): MultiSigTransaction | undefined {
    return this.transactions.get(transactionId);
  }

  /**
   * 获取所有多签名交易
   */
  getAllTransactions(): MultiSigTransaction[] {
    return Array.from(this.transactions.values());
  }

  /**
   * 移除过期的多签名交易
   */
  cleanupExpiredTransactions(): number {
    const now = Date.now();
    let removedCount = 0;

    for (const [transactionId, transaction] of this.transactions) {
      if (transaction.expiresAt && now > transaction.expiresAt) {
        this.transactions.delete(transactionId);
        removedCount++;
        this.logger.debug(`移除过期交易: ${transactionId}`);
      }
    }

    if (removedCount > 0) {
      this.logger.info(`清理了 ${removedCount} 个过期交易`);
    }

    return removedCount;
  }

  /**
   * 批量验证多签名交易
   */
  batchValidateTransactions(transactionIds: string[]): MultiSigValidationResult[] {
    this.logger.info(`批量验证 ${transactionIds.length} 个多签名交易`);
    
    return transactionIds.map(transactionId => {
      try {
        return this.validateSignatures(transactionId);
      } catch (error) {
        this.logger.error(`批量验证交易失败: ${transactionId}`, error);
        return {
          isValid: false,
          requiredSignatures: 0,
          receivedSignatures: 0,
          validSignatures: 0,
          threshold: 0,
          signers: [],
          errors: [`验证失败: ${error.message}`]
        };
      }
    });
  }

  /**
   * 生成签名消息
   */
  private generateMessage(paymentRequest: PaymentRequest): string {
    return `X402 Payment Confirmation\nPayment ID: ${paymentRequest.id}\nAmount: ${paymentRequest.amount}\nCurrency: ${paymentRequest.currency}\nTo: ${paymentRequest.to}\nTimestamp: ${paymentRequest.timestamp}`;
  }

  /**
   * 获取交易对应的配置
   */
  private getConfigForTransaction(transactionId: string): MultiSigConfig {
    // 在实际实现中，这里会根据交易ID查找对应的配置
    // 现在返回第一个配置作为示例
    const configs = Array.from(this.configs.values());
    if (configs.length === 0) {
      throw new Error('没有可用的多签名配置');
    }
    return configs[0];
  }

  /**
   * 生成交易ID
   */
  private generateTransactionId(): string {
    return `multisig_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 验证地址格式
   */
  private isValidAddress(address: string): boolean {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  }

  /**
   * 验证签名格式
   */
  private isValidSignature(signature: string): boolean {
    return /^0x[a-fA-F0-9]{130}$/.test(signature);
  }

  /**
   * 销毁验证器
   */
  destroy(): void {
    this.logger.info('销毁多签名验证器');
    this.configs.clear();
    this.transactions.clear();
  }
}
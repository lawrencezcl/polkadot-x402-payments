/**
 * 区块链交易验证器
 * 负责验证区块链交易的真实性、完整性和有效性
 */

import { Transaction, PaymentRequest, VerificationResult, BlockchainAdapter } from '../types';
import { Logger } from '../utils/logger';

export class TransactionVerifier implements BlockchainAdapter {
  private logger: Logger;
  private networkConfig: Record<string, any>;

  constructor(networkConfig: Record<string, any> = {}) {
    this.logger = new Logger('TransactionVerifier');
    this.networkConfig = {
      requiredConfirmations: 12,
      gasLimitMultiplier: 1.2,
      maxTransactionAge: 3600000, // 1小时
      ...networkConfig
    };
  }

  /**
   * 获取交易信息
   */
  async getTransaction(hash: string): Promise<Transaction | null> {
    try {
      this.logger.info(`获取交易: ${hash}`);
      
      // 模拟区块链API调用
      // 在实际实现中，这里会调用真实的区块链节点API
      const mockTransaction = await this.mockGetTransaction(hash);
      
      if (!mockTransaction) {
        this.logger.warn(`交易未找到: ${hash}`);
        return null;
      }

      return this.validateTransactionStructure(mockTransaction);
    } catch (error) {
      this.logger.error(`获取交易失败: ${hash}`, error);
      throw new Error(`获取交易失败: ${error.message}`);
    }
  }

  /**
   * 获取交易回执
   */
  async getTransactionReceipt(hash: string): Promise<any> {
    try {
      this.logger.debug(`获取交易回执: ${hash}`);
      
      // 模拟获取交易回执
      const receipt = await this.mockGetTransactionReceipt(hash);
      
      return receipt;
    } catch (error) {
      this.logger.error(`获取交易回执失败: ${hash}`, error);
      throw error;
    }
  }

  /**
   * 获取当前区块高度
   */
  async getBlockNumber(): Promise<number> {
    try {
      // 模拟获取当前区块高度
      return Math.floor(Date.now() / 1000) + 15000000; // 模拟以太坊当前区块
    } catch (error) {
      this.logger.error('获取区块高度失败', error);
      throw error;
    }
  }

  /**
   * 获取交易确认数
   */
  async getConfirmations(transactionHash: string): Promise<number> {
    try {
      const transaction = await this.getTransaction(transactionHash);
      if (!transaction) {
        return 0;
      }

      const currentBlock = await this.getBlockNumber();
      const confirmations = currentBlock - transaction.blockNumber;
      
      this.logger.debug(`交易 ${transactionHash} 确认数: ${confirmations}`);
      return Math.max(0, confirmations);
    } catch (error) {
      this.logger.error(`获取确认数失败: ${transactionHash}`, error);
      return 0;
    }
  }

  /**
   * 验证交易与支付请求的匹配性
   */
  async validateTransaction(
    transaction: Transaction, 
    paymentRequest: PaymentRequest
  ): Promise<VerificationResult> {
    try {
      this.logger.info(`验证交易: ${transaction.hash} 对应支付请求: ${paymentRequest.id}`);
      
      const errors: string[] = [];
      const warnings: string[] = [];

      // 1. 验证交易状态
      if (transaction.status === 'failed') {
        errors.push('交易状态为失败');
      }

      // 2. 验证交易时间
      const transactionAge = Date.now() - transaction.timestamp;
      if (transactionAge > this.networkConfig.maxTransactionAge) {
        warnings.push('交易时间超过最大允许时间');
      }

      // 3. 验证接收地址
      if (transaction.to.toLowerCase() !== paymentRequest.to.toLowerCase()) {
        errors.push(`接收地址不匹配: 期望 ${paymentRequest.to}, 实际 ${transaction.to}`);
      }

      // 4. 验证发送地址
      if (transaction.from.toLowerCase() !== paymentRequest.from.toLowerCase()) {
        warnings.push(`发送地址与预期不符: 期望 ${paymentRequest.from}, 实际 ${transaction.from}`);
      }

      // 5. 验证金额
      const expectedAmount = paymentRequest.amount;
      const actualAmount = transaction.value;
      if (actualAmount !== expectedAmount) {
        errors.push(`金额不匹配: 期望 ${expectedAmount}, 实际 ${actualAmount}`);
      }

      // 6. 获取确认数
      const confirmations = await this.getConfirmations(transaction.hash);
      const requiredConfirmations = this.networkConfig.requiredConfirmations;

      // 7. 验证确认数
      if (confirmations < requiredConfirmations) {
        warnings.push(`确认数不足: 需要 ${requiredConfirmations}, 当前 ${confirmations}`);
      }

      const isValid = errors.length === 0;
      
      const result: VerificationResult = {
        isValid,
        transaction,
        confirmations,
        requiredConfirmations,
        errors: errors.length > 0 ? errors : undefined,
        warnings: warnings.length > 0 ? warnings : undefined
      };

      this.logger.info(`交易验证完成: ${isValid ? '有效' : '无效'}`, result);
      return result;
    } catch (error) {
      this.logger.error('验证交易时发生错误', error);
      return {
        isValid: false,
        confirmations: 0,
        requiredConfirmations: this.networkConfig.requiredConfirmations,
        errors: [`验证错误: ${error.message}`]
      };
    }
  }

  /**
   * 验证交易结构
   */
  private validateTransactionStructure(transaction: any): Transaction {
    const requiredFields = ['hash', 'from', 'to', 'value', 'blockNumber', 'status'];
    
    for (const field of requiredFields) {
      if (!transaction[field]) {
        throw new Error(`交易缺少必要字段: ${field}`);
      }
    }

    return {
      id: transaction.hash,
      hash: transaction.hash,
      from: transaction.from,
      to: transaction.to,
      value: transaction.value,
      gasUsed: transaction.gasUsed || '0',
      gasPrice: transaction.gasPrice || '0',
      blockNumber: transaction.blockNumber,
      confirmations: transaction.confirmations || 0,
      status: transaction.status,
      timestamp: transaction.timestamp || Date.now(),
      data: transaction.data
    };
  }

  /**
   * 模拟获取交易
   */
  private async mockGetTransaction(hash: string): Promise<any> {
    // 模拟网络延迟
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 模拟交易不存在的情况
    if (hash === '0x0000000000000000000000000000000000000000000000000000000000000000') {
      return null;
    }

    // 返回模拟交易数据
    return {
      hash,
      from: '0x1234567890123456789012345678901234567890',
      to: '0x0987654321098765432109876543210987654321',
      value: '1000000000000000000', // 1 ETH
      gasUsed: '21000',
      gasPrice: '20000000000',
      blockNumber: 15000000,
      confirmations: 15,
      status: 'confirmed',
      timestamp: Date.now() - 300000, // 5分钟前
      data: '0x'
    };
  }

  /**
   * 模拟获取交易回执
   */
  private async mockGetTransactionReceipt(hash: string): Promise<any> {
    await new Promise(resolve => setTimeout(resolve, 50));
    
    return {
      transactionHash: hash,
      blockNumber: 15000000,
      gasUsed: '21000',
      status: '0x1', // 成功
      logs: []
    };
  }

  /**
   * 批量验证交易
   */
  async batchValidateTransactions(
    transactions: Transaction[],
    paymentRequests: PaymentRequest[]
  ): Promise<VerificationResult[]> {
    this.logger.info(`批量验证 ${transactions.length} 个交易`);
    
    const results: VerificationResult[] = [];
    
    for (let i = 0; i < transactions.length; i++) {
      const transaction = transactions[i];
      const paymentRequest = paymentRequests[i];
      
      if (!paymentRequest) {
        results.push({
          isValid: false,
          confirmations: 0,
          requiredConfirmations: this.networkConfig.requiredConfirmations,
          errors: [`缺少对应的支付请求`]
        });
        continue;
      }

      const result = await this.validateTransaction(transaction, paymentRequest);
      results.push(result);
    }

    return results;
  }

  /**
   * 验证交易哈希格式
   */
  static isValidTransactionHash(hash: string): boolean {
    return /^0x[a-fA-F0-9]{64}$/.test(hash);
  }

  /**
   * 验证地址格式
   */
  static isValidAddress(address: string): boolean {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  }
}
/**
 * X402支付验证器
 * 验证支付请求的有效性
 */

import { PaymentRequest, PaymentValidationResult, NetworkConfig } from './types.js';

export class X402PaymentValidator {
  private networkConfig: NetworkConfig;

  constructor(networkConfig: NetworkConfig) {
    this.networkConfig = networkConfig;
  }

  /**
   * 验证支付请求
   */
  async validatePaymentRequest(paymentRequest: PaymentRequest): Promise<PaymentValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 验证基本字段
    this.validateBasicFields(paymentRequest, errors);
    
    // 验证网络配置
    this.validateNetwork(paymentRequest, errors);
    
    // 验证金额
    this.validateAmount(paymentRequest, errors, warnings);
    
    // 验证时间戳
    this.validateTimestamp(paymentRequest, errors);
    
    // 验证支付ID
    this.validatePaymentId(paymentRequest, errors);

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      paymentRequest: errors.length === 0 ? paymentRequest : undefined
    };
  }

  /**
   * 验证基本字段
   */
  private validateBasicFields(paymentRequest: PaymentRequest, errors: string[]): void {
    if (!paymentRequest.amount || paymentRequest.amount.trim() === '') {
      errors.push('Amount is required');
    }

    if (!paymentRequest.currency || paymentRequest.currency.trim() === '') {
      errors.push('Currency is required');
    }

    if (!paymentRequest.recipient || paymentRequest.recipient.trim() === '') {
      errors.push('Recipient address is required');
    }

    if (!paymentRequest.network || paymentRequest.network.trim() === '') {
      errors.push('Network is required');
    }
  }

  /**
   * 验证网络配置
   */
  private validateNetwork(paymentRequest: PaymentRequest, errors: string[]): void {
    // 检查网络是否在允许列表中
    const allowedNetworks = this.getAllowedNetworks();
    if (!allowedNetworks.includes(paymentRequest.network)) {
      errors.push(`Network '${paymentRequest.network}' is not supported`);
    }

    // 验证接收者地址格式
    if (!this.isValidAddress(paymentRequest.recipient)) {
      errors.push('Invalid recipient address format');
    }
  }

  /**
   * 验证金额
   */
  private validateAmount(paymentRequest: PaymentRequest, errors: string[], warnings: string[]): void {
    const amount = parseFloat(paymentRequest.amount);
    
    if (isNaN(amount) || amount <= 0) {
      errors.push('Amount must be a positive number');
      return;
    }

    // 检查最大金额限制
    const maxAmount = this.networkConfig.maxAmount;
    if (maxAmount && amount > parseFloat(maxAmount)) {
      errors.push(`Amount exceeds maximum limit of ${maxAmount}`);
    }

    // 检查最小金额
    const minAmount = 0.000001; // 1 micro-ether
    if (amount < minAmount) {
      warnings.push(`Amount is very small (${minAmount} minimum recommended)`);
    }
  }

  /**
   * 验证时间戳
   */
  private validateTimestamp(paymentRequest: PaymentRequest, errors: string[]): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24小时

    if (!paymentRequest.timestamp) {
      errors.push('Timestamp is required');
      return;
    }

    if (paymentRequest.timestamp > now + 60000) { // 允许1分钟时钟偏差
      errors.push('Timestamp is in the future');
    }

    if (now - paymentRequest.timestamp > maxAge) {
      errors.push('Payment request has expired');
    }
  }

  /**
   * 验证支付ID
   */
  private validatePaymentId(paymentRequest: PaymentRequest, errors: string[]): void {
    if (paymentRequest.paymentId) {
      // 检查支付ID格式
      if (paymentRequest.paymentId.length > 100) {
        errors.push('Payment ID is too long');
      }

      // 检查支付ID是否只包含允许的字符
      if (!/^[a-zA-Z0-9_-]+$/.test(paymentRequest.paymentId)) {
        errors.push('Payment ID contains invalid characters');
      }
    }
  }

  /**
   * 验证以太坊地址格式
   */
  private isValidAddress(address: string): boolean {
    // 简单的以太坊地址验证
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  }

  /**
   * 获取允许的网络列表
   */
  private getAllowedNetworks(): string[] {
    return ['ethereum', 'polygon', 'bsc', 'arbitrum', 'optimism'];
  }

  /**
   * 验证支付签名
   */
  async validatePaymentSignature(
    paymentRequest: PaymentRequest,
    signature: string,
    signerAddress: string
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      // 这里应该实现实际的签名验证逻辑
      // 目前只是简单的格式检查
      if (!signature || !signature.startsWith('0x')) {
        return { isValid: false, error: 'Invalid signature format' };
      }

      if (signature.length !== 132) { // 0x + 130 hex chars
        return { isValid: false, error: 'Invalid signature length' };
      }

      // 验证签名者地址
      if (!this.isValidAddress(signerAddress)) {
        return { isValid: false, error: 'Invalid signer address' };
      }

      return { isValid: true };
    } catch (error) {
      return { isValid: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * 验证支付状态
   */
  async validatePaymentStatus(paymentId: string): Promise<{
    isValid: boolean;
    status: 'pending' | 'completed' | 'failed' | 'expired';
    transactionHash?: string;
    error?: string;
  }> {
    try {
      // 这里应该查询区块链或数据库来验证支付状态
      // 目前返回模拟数据
      return {
        isValid: true,
        status: 'pending'
      };
    } catch (error) {
      return {
        isValid: false,
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 创建标准化的支付请求
   */
  normalizePaymentRequest(input: any): PaymentRequest | null {
    try {
      return {
        amount: String(input.amount),
        currency: String(input.currency).toUpperCase(),
        recipient: String(input.recipient).toLowerCase(),
        network: String(input.network).toLowerCase(),
        paymentId: input.paymentId ? String(input.paymentId) : undefined,
        metadata: input.metadata || {},
        timestamp: input.timestamp || Date.now()
      };
    } catch {
      return null;
    }
  }
}

export default X402PaymentValidator;
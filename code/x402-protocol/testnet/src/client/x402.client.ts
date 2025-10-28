/**
 * X402协议客户端实现
 */

import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { X402PaymentRequest, X402PaymentResponse, X402Transaction } from '../types/x402.types';
import { Logger } from '../utils/logger';
import { TransactionManager } from '../managers/transaction.manager';
import { NetworkAdapter } from '../adapters/network.adapter';

export interface X402ClientConfig {
  serverUrl: string;
  merchantId: string;
  merchantPrivateKey: string;
  timeout: number;
  retries: number;
  retryDelay: number;
}

export class X402Client {
  private config: X402ClientConfig;
  private httpClient: AxiosInstance;
  private logger: Logger;
  private transactionManager: TransactionManager;
  private networkAdapter: NetworkAdapter;

  constructor(config: X402ClientConfig) {
    this.config = config;
    this.logger = new Logger('X402Client');
    this.transactionManager = new TransactionManager();
    this.networkAdapter = new NetworkAdapter({}); // 将在连接时配置

    this.httpClient = axios.create({
      baseURL: config.serverUrl,
      timeout: config.timeout,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'X402-Client/1.0.0',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // 请求拦截器
    this.httpClient.interceptors.request.use(
      (config) => {
        config.headers['X-Request-ID'] = uuidv4();
        this.logger.debug('Making request', {
          method: config.method?.toUpperCase(),
          url: config.url,
          requestId: config.headers['X-Request-ID'],
        });
        return config;
      },
      (error) => {
        this.logger.error('Request interceptor error', error);
        return Promise.reject(error);
      }
    );

    // 响应拦截器
    this.httpClient.interceptors.response.use(
      (response) => {
        this.logger.debug('Received response', {
          status: response.status,
          url: response.config.url,
          requestId: response.config.headers['X-Request-ID'],
        });
        return response;
      },
      (error) => {
        this.logger.error('Response interceptor error', error);
        return Promise.reject(error);
      }
    );
  }

  /**
   * 创建支付请求
   */
  public async createPaymentRequest(params: {
    amount: string;
    currency: string;
    description: string;
    callbackUrl?: string;
    metadata?: Record<string, any>;
  }): Promise<X402PaymentResponse> {
    try {
      const paymentRequest: X402PaymentRequest = {
        id: uuidv4(),
        merchantId: this.config.merchantId,
        amount: params.amount,
        currency: params.currency,
        description: params.description,
        callbackUrl: params.callbackUrl || '',
        metadata: params.metadata || {},
        expiresAt: Date.now() + (30 * 60 * 1000), // 30分钟过期
        createdAt: Date.now(),
      };

      const response: AxiosResponse<X402PaymentResponse> = await this.httpClient.post(
        '/api/x402/payment-request',
        paymentRequest,
        { headers: { 'X-Request-ID': uuidv4() } }
      );

      if (response.status !== 402) {
        throw new Error(`Expected status 402, got ${response.status}`);
      }

      if (!response.data.success) {
        throw new Error(`Payment request failed: ${response.data.error}`);
      }

      this.logger.info('Payment request created', {
        paymentId: response.data.paymentId,
        amount: params.amount,
        currency: params.currency,
      });

      return response.data;

    } catch (error) {
      this.logger.error('Create payment request error', error);
      throw error;
    }
  }

  /**
   * 查询支付状态
   */
  public async getPaymentStatus(paymentId: string): Promise<X402Transaction> {
    try {
      const response = await this.httpClient.get(`/api/x402/payment/${paymentId}`);

      if (!response.data.success) {
        throw new Error(`Failed to get payment status: ${response.data.error}`);
      }

      return {
        id: paymentId,
        paymentRequestId: paymentId,
        from: '', // 将在确认时填充
        to: response.data.facilitatorAddress || '',
        amount: response.data.amount,
        currency: response.data.currency,
        status: response.data.status,
        transactionHash: response.data.transactionHash,
        blockNumber: response.data.blockNumber,
        confirmations: response.data.confirmations,
        requiredConfirmations: response.data.requiredConfirmations,
        createdAt: response.data.createdAt,
        confirmedAt: response.data.confirmedAt,
        timeoutAt: Date.now() + (30 * 60 * 1000), // 30分钟超时
      };

    } catch (error) {
      this.logger.error('Get payment status error', error);
      throw error;
    }
  }

  /**
   * 确认支付
   */
  public async confirmPayment(paymentId: string, transactionHash: string): Promise<boolean> {
    try {
      const response = await this.httpClient.post(`/api/x402/payment/${paymentId}/confirm`, {
        transactionHash,
      });

      if (!response.data.success) {
        throw new Error(`Payment confirmation failed: ${response.data.error}`);
      }

      this.logger.info('Payment confirmed', {
        paymentId,
        transactionHash,
      });

      return true;

    } catch (error) {
      this.logger.error('Confirm payment error', error);
      throw error;
    }
  }

  /**
   * 取消支付
   */
  public async cancelPayment(paymentId: string): Promise<boolean> {
    try {
      const response = await this.httpClient.post(`/api/x402/payment/${paymentId}/cancel`);

      if (!response.data.success) {
        throw new Error(`Payment cancellation failed: ${response.data.error}`);
      }

      this.logger.info('Payment cancelled', { paymentId });
      return true;

    } catch (error) {
      this.logger.error('Cancel payment error', error);
      throw error;
    }
  }

  /**
   * 获取协议信息
   */
  public async getProtocolInfo(): Promise<any> {
    try {
      const response = await this.httpClient.get('/api/x402/info');

      if (!response.data.success) {
        throw new Error(`Failed to get protocol info: ${response.data.error}`);
      }

      return response.data.protocol;

    } catch (error) {
      this.logger.error('Get protocol info error', error);
      throw error;
    }
  }

  /**
   * 获取网络状态
   */
  public async getNetworkStatus(): Promise<any> {
    try {
      const response = await this.httpClient.get('/api/x402/network-status');

      if (!response.data.success) {
        throw new Error(`Failed to get network status: ${response.data.error}`);
      }

      return response.data.network;

    } catch (error) {
      this.logger.error('Get network status error', error);
      throw error;
    }
  }

  /**
   * 完整的支付流程
   */
  public async processPayment(params: {
    amount: string;
    currency: string;
    description: string;
    callbackUrl?: string;
    metadata?: Record<string, any>;
  }): Promise<{
    paymentRequest: X402PaymentResponse;
    transaction: X402Transaction;
    confirmation: boolean;
  }> {
    try {
      // 1. 创建支付请求
      const paymentRequest = await this.createPaymentRequest(params);

      if (!paymentRequest.paymentId) {
        throw new Error('No payment ID received');
      }

      // 2. 等待用户支付（这里需要实际的区块链交易）
      // 在实际实现中，这里应该引导用户进行区块链交易
      this.logger.info('Waiting for user payment', {
        paymentId: paymentRequest.paymentId,
        facilitatorAddress: paymentRequest.facilitatorAddress,
        totalAmount: paymentRequest.totalAmount,
      });

      // 3. 模拟支付确认（实际应用中需要真实的交易哈希）
      const mockTransactionHash = `0x${uuidv4().replace(/-/g, '')}`;
      
      // 4. 确认支付
      const confirmation = await this.confirmPayment(paymentRequest.paymentId, mockTransactionHash);

      // 5. 获取最终状态
      const transaction = await this.getPaymentStatus(paymentRequest.paymentId);

      return {
        paymentRequest,
        transaction,
        confirmation,
      };

    } catch (error) {
      this.logger.error('Process payment error', error);
      throw error;
    }
  }

  /**
   * 批量处理支付
   */
  public async processBatchPayments(payments: Array<{
    amount: string;
    currency: string;
    description: string;
    callbackUrl?: string;
    metadata?: Record<string, any>;
  }>): Promise<Array<{
    paymentRequest: X402PaymentResponse;
    transaction: X402Transaction;
    confirmation: boolean;
    error?: string;
  }>> {
    const results = [];

    for (const payment of payments) {
      try {
        const result = await this.processPayment(payment);
        results.push(result);
      } catch (error) {
        this.logger.error('Batch payment error', error);
        results.push({
          paymentRequest: {} as X402PaymentResponse,
          transaction: {} as X402Transaction,
          confirmation: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }

      // 添加延迟避免过载
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    return results;
  }

  /**
   * 健康检查
   */
  public async healthCheck(): Promise<boolean> {
    try {
      const response = await this.httpClient.get('/health', { timeout: 5000 });
      return response.status === 200 && response.data.status === 'healthy';
    } catch (error) {
      this.logger.error('Health check failed', error);
      return false;
    }
  }

  /**
   * 获取客户端统计信息
   */
  public getStats(): any {
    return {
      config: {
        serverUrl: this.config.serverUrl,
        merchantId: this.config.merchantId,
        timeout: this.config.timeout,
        retries: this.config.retries,
      },
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    };
  }
}
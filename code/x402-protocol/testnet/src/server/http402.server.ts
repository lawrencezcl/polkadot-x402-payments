/**
 * HTTP 402状态码服务器实现
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { v4 as uuidv4 } from 'uuid';
import { X402PaymentRequest, X402PaymentResponse, X402Transaction } from '../types/x402.types';
import { getTestnetConfig } from '../config/testnet.config';
import { Logger } from '../utils/logger';
import { PaymentValidator } from '../validation/payment.validator';
import { TransactionManager } from '../managers/transaction.manager';
import { NetworkAdapter } from '../adapters/network.adapter';

export class HTTP402Server {
  private app: express.Application;
  private config: any;
  private logger: Logger;
  private transactionManager: TransactionManager;
  private networkAdapter: NetworkAdapter;
  private paymentValidator: PaymentValidator;

  constructor() {
    this.config = getTestnetConfig(process.env.TESTNET_NETWORK);
    this.logger = new Logger('HTTP402Server');
    this.app = express();
    this.transactionManager = new TransactionManager();
    this.networkAdapter = new NetworkAdapter(this.config);
    this.paymentValidator = new PaymentValidator();
    
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    // 安全中间件
    this.app.use(helmet());
    
    // CORS配置
    this.app.use(cors({
      origin: this.config.http402.corsOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
    }));

    // 请求解析
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // 速率限制
    const limiter = rateLimit({
      windowMs: this.config.http402.rateLimit.windowMs,
      max: this.config.http402.rateLimit.max,
      message: {
        error: 'Too many requests',
        message: '请求过于频繁，请稍后再试',
        retryAfter: Math.ceil(this.config.http402.rateLimit.windowMs / 1000),
      },
      standardHeaders: true,
      legacyHeaders: false,
    });
    this.app.use('/api/', limiter);

    // 请求ID中间件
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      req.headers['x-request-id'] = req.headers['x-request-id'] || uuidv4();
      res.setHeader('X-Request-ID', req.headers['x-request-id'] as string);
      next();
    });

    // 日志中间件
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      this.logger.info(`${req.method} ${req.path}`, {
        requestId: req.headers['x-request-id'],
        ip: req.ip,
        userAgent: req.get('User-Agent'),
      });
      next();
    });
  }

  private setupRoutes(): void {
    // 健康检查
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({
        status: 'healthy',
        network: this.config.network,
        timestamp: Date.now(),
        uptime: process.uptime(),
      });
    });

    // X402支付请求端点
    this.app.post('/api/x402/payment-request', this.handlePaymentRequest.bind(this));

    // X402支付状态查询
    this.app.get('/api/x402/payment/:paymentId', this.handlePaymentStatus.bind(this));

    // X402支付确认
    this.app.post('/api/x402/payment/:paymentId/confirm', this.handlePaymentConfirmation.bind(this));

    // X402支付取消
    this.app.post('/api/x402/payment/:paymentId/cancel', this.handlePaymentCancellation.bind(this));

    // X402协议信息
    this.app.get('/api/x402/info', this.handleProtocolInfo.bind(this));

    // X402网络状态
    this.app.get('/api/x402/network-status', this.handleNetworkStatus.bind(this));

    // 404处理
    this.app.use('*', (req: Request, res: Response) => {
      res.status(404).json({
        success: false,
        error: 'Endpoint not found',
        message: '端点未找到',
        path: req.originalUrl,
      });
    });

    // 错误处理
    this.app.use(this.errorHandler.bind(this));
  }

  private async handlePaymentRequest(req: Request, res: Response): Promise<void> {
    try {
      const paymentRequest: Partial<X402PaymentRequest> = req.body;

      // 验证支付请求
      const validation = this.paymentValidator.validatePaymentRequest(paymentRequest);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          error: 'Invalid payment request',
          message: '无效的支付请求',
          details: validation.errors,
        });
        return;
      }

      // 创建支付请求
      const fullPaymentRequest: X402PaymentRequest = {
        id: uuidv4(),
        merchantId: paymentRequest.merchantId!,
        amount: paymentRequest.amount!,
        currency: paymentRequest.currency!,
        description: paymentRequest.description!,
        callbackUrl: paymentRequest.callbackUrl!,
        metadata: paymentRequest.metadata || {},
        expiresAt: Date.now() + (30 * 60 * 1000), // 30分钟过期
        createdAt: Date.now(),
      };

      // 计算总金额（包含协议费用）
      const protocolFee = this.config.x402.protocolFee;
      const totalAmount = (BigInt(paymentRequest.amount!) + BigInt(protocolFee)).toString();

      // 生成HTTP 402响应
      const response: X402PaymentResponse = {
        success: true,
        paymentId: fullPaymentRequest.id,
        facilitatorAddress: this.config.x402.facilitatorAddress,
        protocolFee: protocolFee,
        totalAmount: totalAmount,
        expiresAt: fullPaymentRequest.expiresAt,
      };

      // 设置HTTP 402状态码
      res.status(402).json(response);

      this.logger.info('Payment request created', {
        paymentId: fullPaymentRequest.id,
        amount: paymentRequest.amount,
        currency: paymentRequest.currency,
      });

    } catch (error) {
      this.logger.error('Payment request error', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: '服务器内部错误',
      });
    }
  }

  private async handlePaymentStatus(req: Request, res: Response): Promise<void> {
    try {
      const { paymentId } = req.params;

      // 获取支付状态
      const transaction = await this.transactionManager.getTransaction(paymentId);
      
      if (!transaction) {
        res.status(404).json({
          success: false,
          error: 'Payment not found',
          message: '支付记录未找到',
        });
        return;
      }

      res.json({
        success: true,
        paymentId: paymentId,
        status: transaction.status,
        transactionHash: transaction.transactionHash,
        confirmations: transaction.confirmations,
        requiredConfirmations: transaction.requiredConfirmations,
        amount: transaction.amount,
        currency: transaction.currency,
        createdAt: transaction.createdAt,
        confirmedAt: transaction.confirmedAt,
      });

    } catch (error) {
      this.logger.error('Payment status error', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: '服务器内部错误',
      });
    }
  }

  private async handlePaymentConfirmation(req: Request, res: Response): Promise<void> {
    try {
      const { paymentId } = req.params;
      const { transactionHash } = req.body;

      if (!transactionHash) {
        res.status(400).json({
          success: false,
          error: 'Transaction hash required',
          message: '需要交易哈希',
        });
        return;
      }

      // 验证交易
      const isValid = await this.networkAdapter.getTransactionStatus(transactionHash);
      
      if (isValid.status === 'confirmed') {
        await this.transactionManager.confirmTransaction(paymentId, transactionHash, isValid.blockNumber!);
        
        res.json({
          success: true,
          message: 'Payment confirmed',
          message_zh: '支付已确认',
          transactionHash: transactionHash,
          blockNumber: isValid.blockNumber,
        });
      } else {
        res.status(400).json({
          success: false,
          error: 'Transaction not confirmed',
          message: '交易未确认',
        });
      }

    } catch (error) {
      this.logger.error('Payment confirmation error', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: '服务器内部错误',
      });
    }
  }

  private async handlePaymentCancellation(req: Request, res: Response): Promise<void> {
    try {
      const { paymentId } = req.params;

      await this.transactionManager.cancelTransaction(paymentId);

      res.json({
        success: true,
        message: 'Payment cancelled',
        message_zh: '支付已取消',
      });

    } catch (error) {
      this.logger.error('Payment cancellation error', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: '服务器内部错误',
      });
    }
  }

  private async handleProtocolInfo(req: Request, res: Response): Promise<void> {
    try {
      res.json({
        success: true,
        protocol: {
          name: 'X402 Payment Protocol',
          version: '1.0.0',
          network: this.config.network,
          facilitatorAddress: this.config.x402.facilitatorAddress,
          protocolFee: this.config.x402.protocolFee,
          minAmount: this.config.x402.minAmount,
          maxAmount: this.config.x402.maxAmount,
          timeoutBlocks: this.config.x402.timeoutBlocks,
          confirmations: this.config.x402.confirmations,
          supportedCurrencies: [this.config.tokenSymbol],
          blockTime: this.config.blockTime,
        },
      });

    } catch (error) {
      this.logger.error('Protocol info error', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: '服务器内部错误',
      });
    }
  }

  private async handleNetworkStatus(req: Request, res: Response): Promise<void> {
    try {
      const healthStatus = await this.networkAdapter.getHealthStatus();
      
      res.json({
        success: true,
        network: {
          name: this.config.name,
          status: healthStatus.status,
          lastBlockNumber: healthStatus.lastBlockNumber,
          lastBlockTime: healthStatus.lastBlockTime,
          latency: healthStatus.latency,
          uptime: healthStatus.uptime,
        },
      });

    } catch (error) {
      this.logger.error('Network status error', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: '服务器内部错误',
      });
    }
  }

  private errorHandler(error: Error, req: Request, res: Response, next: NextFunction): void {
    this.logger.error('Unhandled error', error);

    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: '服务器内部错误',
      requestId: req.headers['x-request-id'],
    });
  }

  public async start(): Promise<void> {
    try {
      // 连接网络
      await this.networkAdapter.connect();
      
      // 启动HTTP服务器
      const port = this.config.http402.port;
      this.app.listen(port, () => {
        this.logger.info(`HTTP 402 Server started on port ${port}`, {
          network: this.config.network,
          testnet: true,
        });
      });

    } catch (error) {
      this.logger.error('Failed to start server', error);
      throw error;
    }
  }

  public async stop(): Promise<void> {
    try {
      await this.networkAdapter.disconnect();
      this.logger.info('HTTP 402 Server stopped');
    } catch (error) {
      this.logger.error('Error stopping server', error);
    }
  }
}
/**
 * X402状态查询和报告API服务器
 * 提供RESTful API接口
 */

import express, { Request, Response, NextFunction } from 'express';
import { PaymentState, QueryFilter, PaymentMetrics, PaymentStatus, PaginationOptions } from './types.js';
import { StorageManager } from './storage-manager.js';
import { StatusEventSystem } from './event-system.js';

export interface APIServerConfig {
  port: number;
  host?: string;
  cors?: boolean;
  rateLimit?: {
    windowMs: number;
    max: number;
  };
  auth?: {
    enabled: boolean;
    apiKey?: string;
  };
}

export class StatusAPIServer {
  private app: express.Application;
  private config: APIServerConfig;
  private storage: StorageManager;
  private eventSystem: StatusEventSystem;

  constructor(config: APIServerConfig, storage: StorageManager, eventSystem: StatusEventSystem) {
    this.config = {
      port: 3000,
      host: 'localhost',
      cors: true,
      rateLimit: {
        windowMs: 15 * 60 * 1000, // 15分钟
        max: 100 // 限制每个IP 15分钟内最多100个请求
      },
      auth: {
        enabled: false
      },
      ...config
    };

    this.storage = storage;
    this.eventSystem = eventSystem;
    this.app = express();

    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    // JSON解析
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // CORS
    if (this.config.cors) {
      this.app.use((req, res, next) => {
        res.header('Access-Control-Allow-Origin', '*');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
        
        if (req.method === 'OPTIONS') {
          res.sendStatus(200);
        } else {
          next();
        }
      });
    }

    // 请求日志
    this.app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
      next();
    });

    // 速率限制
    if (this.config.rateLimit) {
      this.setupRateLimit();
    }

    // 认证
    if (this.config.auth?.enabled) {
      this.setupAuth();
    }
  }

  private setupRateLimit(): void {
    const rateLimit = require('express-rate-limit');
    
    const limiter = rateLimit({
      windowMs: this.config.rateLimit!.windowMs,
      max: this.config.rateLimit!.max,
      message: {
        error: '请求过于频繁，请稍后再试',
        retryAfter: Math.ceil(this.config.rateLimit!.windowMs / 1000)
      },
      standardHeaders: true,
      legacyHeaders: false
    });

    this.app.use('/api/', limiter);
  }

  private setupAuth(): void {
    this.app.use((req, res, next) => {
      const apiKey = req.headers['x-api-key'] || req.query.apiKey;
      
      if (!apiKey || apiKey !== this.config.auth!.apiKey) {
        return res.status(401).json({
          error: '未授权的访问',
          code: 'UNAUTHORIZED'
        });
      }
      
      next();
    });
  }

  private setupRoutes(): void {
    // 健康检查
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date(),
        version: '1.0.0'
      });
    });

    // API版本信息
    this.app.get('/api/version', (req, res) => {
      res.json({
        version: '1.0.0',
        name: 'X402 Payment Tracking API',
        description: 'X402支付状态追踪系统API'
      });
    });

    // 获取单个支付状态
    this.app.get('/api/payments/:paymentId', this.asyncHandler(async (req, res) => {
      const { paymentId } = req.params;
      const payment = await this.storage.getPayment(paymentId);
      
      if (!payment) {
        return res.status(404).json({
          error: '支付记录未找到',
          code: 'PAYMENT_NOT_FOUND'
        });
      }

      res.json({
        success: true,
        data: payment
      });
    }));

    // 查询支付列表
    this.app.get('/api/payments', this.asyncHandler(async (req, res) => {
      const filter: QueryFilter = {};
      const pagination: PaginationOptions = {
        page: parseInt(req.query.page as string) || 1,
        limit: parseInt(req.query.limit as string) || 10,
        sortBy: req.query.sortBy as string || 'createdAt',
        sortOrder: (req.query.sortOrder as 'asc' | 'desc') || 'desc'
      };

      // 构建过滤条件
      if (req.query.status) {
        const statuses = Array.isArray(req.query.status) 
          ? req.query.status as string[]
          : [req.query.status as string];
        filter.status = statuses as PaymentStatus[];
      }

      if (req.query.dateFrom) {
        filter.dateFrom = new Date(req.query.dateFrom as string);
      }

      if (req.query.dateTo) {
        filter.dateTo = new Date(req.query.dateTo as string);
      }

      if (req.query.amountMin) {
        filter.amountMin = req.query.amountMin as string;
      }

      if (req.query.amountMax) {
        filter.amountMax = req.query.amountMax as string;
      }

      if (req.query.recipient) {
        filter.recipient = req.query.recipient as string;
      }

      if (req.query.sender) {
        filter.sender = req.query.sender as string;
      }

      const result = await this.storage.queryPayments(filter, pagination);

      res.json({
        success: true,
        data: result.data,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages
        },
        filters: filter
      });
    }));

    // 创建新支付记录
    this.app.post('/api/payments', this.asyncHandler(async (req, res) => {
      const paymentData = req.body;
      
      // 验证必填字段
      const requiredFields = ['paymentId', 'amount', 'currency', 'recipient'];
      for (const field of requiredFields) {
        if (!paymentData[field]) {
          return res.status(400).json({
            error: `缺少必填字段: ${field}`,
            code: 'MISSING_REQUIRED_FIELD'
          });
        }
      }

      const paymentState: PaymentState = {
        paymentId: paymentData.paymentId,
        status: paymentData.status || 'PENDING',
        amount: paymentData.amount,
        currency: paymentData.currency,
        recipient: paymentData.recipient,
        sender: paymentData.sender,
        confirmations: 0,
        requiredConfirmations: paymentData.requiredConfirmations || 12,
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: paymentData.metadata || {}
      };

      await this.storage.savePayment(paymentState);

      res.status(201).json({
        success: true,
        data: paymentState,
        message: '支付记录创建成功'
      });
    }));

    // 更新支付状态
    this.app.put('/api/payments/:paymentId', this.asyncHandler(async (req, res) => {
      const { paymentId } = req.params;
      const updates = req.body;

      const existingPayment = await this.storage.getPayment(paymentId);
      if (!existingPayment) {
        return res.status(404).json({
          error: '支付记录未找到',
          code: 'PAYMENT_NOT_FOUND'
        });
      }

      await this.storage.updatePayment(paymentId, updates);

      res.json({
        success: true,
        message: '支付记录更新成功'
      });
    }));

    // 删除支付记录
    this.app.delete('/api/payments/:paymentId', this.asyncHandler(async (req, res) => {
      const { paymentId } = req.params;

      const existingPayment = await this.storage.getPayment(paymentId);
      if (!existingPayment) {
        return res.status(404).json({
          error: '支付记录未找到',
          code: 'PAYMENT_NOT_FOUND'
        });
      }

      await this.storage.deletePayment(paymentId);

      res.json({
        success: true,
        message: '支付记录删除成功'
      });
    }));

    // 获取支付事件历史
    this.app.get('/api/payments/:paymentId/events', this.asyncHandler(async (req, res) => {
      const { paymentId } = req.params;
      const events = this.eventSystem.getPaymentEvents(paymentId);

      res.json({
        success: true,
        data: events
      });
    }));

    // 获取系统指标
    this.app.get('/api/metrics', this.asyncHandler(async (req, res) => {
      const payments = await this.storage.getAllPayments();
      const metrics = this.calculateMetrics(payments);

      res.json({
        success: true,
        data: metrics
      });
    }));

    // 获取状态分布统计
    this.app.get('/api/statistics/status-distribution', this.asyncHandler(async (req, res) => {
      const payments = await this.storage.getAllPayments();
      const distribution = this.calculateStatusDistribution(payments);

      res.json({
        success: true,
        data: distribution
      });
    }));

    // 获取时间范围统计
    this.app.get('/api/statistics/time-range', this.asyncHandler(async (req, res) => {
      const { from, to } = req.query;
      
      if (!from || !to) {
        return res.status(400).json({
          error: '请提供from和to参数',
          code: 'MISSING_PARAMETERS'
        });
      }

      const dateFrom = new Date(from as string);
      const dateTo = new Date(to as string);
      
      const filter: QueryFilter = {
        dateFrom,
        dateTo
      };

      const result = await this.storage.queryPayments(filter);
      const metrics = this.calculateMetrics(result.data);

      res.json({
        success: true,
        data: {
          period: { from: dateFrom, to: dateTo },
          metrics
        }
      });
    }));

    // 批量操作
    this.app.post('/api/payments/batch', this.asyncHandler(async (req, res) => {
      const { operation, paymentIds, data } = req.body;

      if (!operation || !paymentIds || !Array.isArray(paymentIds)) {
        return res.status(400).json({
          error: '缺少必要参数',
          code: 'MISSING_PARAMETERS'
        });
      }

      const results = [];
      
      for (const paymentId of paymentIds) {
        try {
          switch (operation) {
            case 'update':
              await this.storage.updatePayment(paymentId, data);
              results.push({ paymentId, success: true });
              break;
            case 'delete':
              await this.storage.deletePayment(paymentId);
              results.push({ paymentId, success: true });
              break;
            default:
              results.push({ paymentId, success: false, error: '不支持的操作' });
          }
        } catch (error) {
          results.push({ paymentId, success: false, error: error.message });
        }
      }

      res.json({
        success: true,
        data: results
      });
    }));
  }

  private setupErrorHandling(): void {
    // 404处理
    this.app.use((req, res) => {
      res.status(404).json({
        error: '接口不存在',
        code: 'NOT_FOUND',
        path: req.path
      });
    });

    // 全局错误处理
    this.app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
      console.error('API错误:', error);
      
      res.status(500).json({
        error: '内部服务器错误',
        code: 'INTERNAL_SERVER_ERROR',
        message: process.env.NODE_ENV === 'development' ? error.message : '请稍后重试'
      });
    });
  }

  private calculateMetrics(payments: PaymentState[]): PaymentMetrics {
    const totalPayments = payments.length;
    const successfulPayments = payments.filter(p => p.status === PaymentStatus.COMPLETED).length;
    const failedPayments = payments.filter(p => p.status === PaymentStatus.FAILED).length;
    const pendingPayments = payments.filter(p => 
      [PaymentStatus.PENDING, PaymentStatus.INITIATED, PaymentStatus.PROCESSING, PaymentStatus.CONFIRMED].includes(p.status)
    ).length;

    // 计算平均确认时间
    const completedPayments = payments.filter(p => p.status === PaymentStatus.COMPLETED);
    const averageConfirmationTime = completedPayments.length > 0
      ? completedPayments.reduce((sum, p) => {
          const duration = new Date(p.updatedAt).getTime() - new Date(p.createdAt).getTime();
          return sum + duration;
        }, 0) / completedPayments.length
      : 0;

    // 状态分布
    const statusDistribution = this.calculateStatusDistribution(payments);

    // 最近活动（最近10个事件）
    const recentActivity = this.eventSystem.getPaymentEvents('')
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);

    return {
      totalPayments,
      successfulPayments,
      failedPayments,
      pendingPayments,
      averageConfirmationTime,
      statusDistribution,
      recentActivity
    };
  }

  private calculateStatusDistribution(payments: PaymentState[]): Record<PaymentStatus, number> {
    const distribution = {} as Record<PaymentStatus, number>;
    
    Object.values(PaymentStatus).forEach(status => {
      distribution[status] = 0;
    });

    payments.forEach(payment => {
      distribution[payment.status]++;
    });

    return distribution;
  }

  private asyncHandler(fn: Function) {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  public async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.app.listen(this.config.port, this.config.host, () => {
          console.log(`API服务器启动在 http://${this.config.host}:${this.config.port}`);
          resolve();
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  public async stop(): Promise<void> {
    console.log('API服务器已停止');
  }

  public getApp(): express.Application {
    return this.app;
  }
}
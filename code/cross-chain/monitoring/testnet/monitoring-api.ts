/**
 * 监控API接口服务器
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import {
  ApiResponse,
  TransactionQuery,
  TransactionStatus,
  Alert,
  ChainStats,
  MonitoringMetrics,
  TransactionState
} from './types.js';

export class MonitoringAPI extends express.Application {
  private rateLimiter: any;
  private isRunning = false;

  constructor() {
    super();
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * 设置中间件
   */
  private setupMiddleware(): void {
    // CORS
    this.use(cors({
      origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
      credentials: true
    }));

    // JSON解析
    this.use(express.json({ limit: '10mb' }));
    this.use(express.urlencoded({ extended: true }));

    // 请求日志
    this.use((req: Request, res: Response, next: NextFunction) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
      next();
    });

    // 速率限制
    this.setupRateLimit();
  }

  /**
   * 设置速率限制
   */
  private setupRateLimit(): void {
    const limiter = rateLimit({
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '60000'), // 1分钟
      max: parseInt(process.env.RATE_LIMIT_MAX || '100'), // 最多100个请求
      message: {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: '请求过于频繁，请稍后再试'
        },
        timestamp: Date.now()
      },
      standardHeaders: true,
      legacyHeaders: false
    });

    this.rateLimiter = limiter;
    this.use('/api', limiter);
  }

  /**
   * 设置路由
   */
  private setupRoutes(): void {
    // 健康检查
    this.get('/health', (req: Request, res: Response) => {
      res.json({
        success: true,
        data: {
          status: 'healthy',
          timestamp: Date.now(),
          uptime: process.uptime()
        },
        timestamp: Date.now()
      });
    });

    // API版本信息
    this.get('/api/version', (req: Request, res: Response) => {
      res.json({
        success: true,
        data: {
          version: '1.0.0',
          name: 'CrossChain Monitoring API',
          timestamp: Date.now()
        },
        timestamp: Date.now()
      });
    });

    // 交易相关API
    this.setupTransactionRoutes();

    // 告警相关API
    this.setupAlertRoutes();

    // 链状态相关API
    this.setupChainRoutes();

    // 监控指标相关API
    this.setupMetricsRoutes();

    // 统计分析相关API
    this.setupAnalyticsRoutes();

    // 系统管理相关API
    this.setupSystemRoutes();
  }

  /**
   * 设置交易路由
   */
  private setupTransactionRoutes(): void {
    const router = express.Router();

    // 获取交易列表
    router.get('/transactions', (req: Request, res: Response) => {
      this.handleGetTransactions(req, res);
    });

    // 获取单个交易
    router.get('/transactions/:id', (req: Request, res: Response) => {
      this.handleGetTransaction(req, res);
    });

    // 获取交易统计
    router.get('/transactions/stats', (req: Request, res: Response) => {
      this.handleGetTransactionStats(req, res);
    });

    // 获取交易图表数据
    router.get('/transactions/charts', (req: Request, res: Response) => {
      this.handleGetTransactionCharts(req, res);
    });

    this.use('/api', router);
  }

  /**
   * 设置告警路由
   */
  private setupAlertRoutes(): void {
    const router = express.Router();

    // 获取告警列表
    router.get('/alerts', (req: Request, res: Response) => {
      this.handleGetAlerts(req, res);
    });

    // 获取单个告警
    router.get('/alerts/:id', (req: Request, res: Response) => {
      this.handleGetAlert(req, res);
    });

    // 解决告警
    router.post('/alerts/:id/resolve', (req: Request, res: Response) => {
      this.handleResolveAlert(req, res);
    });

    // 获取告警统计
    router.get('/alerts/stats', (req: Request, res: Response) => {
      this.handleGetAlertStats(req, res);
    });

    this.use('/api', router);
  }

  /**
   * 设置链状态路由
   */
  private setupChainRoutes(): void {
    const router = express.Router();

    // 获取所有链状态
    router.get('/chains', (req: Request, res: Response) => {
      this.handleGetChains(req, res);
    });

    // 获取单个链状态
    router.get('/chains/:name', (req: Request, res: Response) => {
      this.handleGetChain(req, res);
    });

    // 获取链健康状态
    router.get('/chains/health', (req: Request, res: Response) => {
      this.handleGetChainHealth(req, res);
    });

    this.use('/api', router);
  }

  /**
   * 设置监控指标路由
   */
  private setupMetricsRoutes(): void {
    const router = express.Router();

    // 获取监控指标
    router.get('/metrics', (req: Request, res: Response) => {
      this.handleGetMetrics(req, res);
    });

    // 获取系统指标
    router.get('/metrics/system', (req: Request, res: Response) => {
      this.handleGetSystemMetrics(req, res);
    });

    // 获取性能指标
    router.get('/metrics/performance', (req: Request, res: Response) => {
      this.handleGetPerformanceMetrics(req, res);
    });

    this.use('/api', router);
  }

  /**
   * 设置统计分析路由
   */
  private setupAnalyticsRoutes(): void {
    const router = express.Router();

    // 获取总体统计
    router.get('/analytics/overview', (req: Request, res: Response) => {
      this.handleGetAnalyticsOverview(req, res);
    });

    // 获取趋势数据
    router.get('/analytics/trends', (req: Request, res: Response) => {
      this.handleGetTrends(req, res);
    });

    // 导出数据
    router.get('/analytics/export', (req: Request, res: Response) => {
      this.handleExportData(req, res);
    });

    this.use('/api', router);
  }

  /**
   * 设置系统管理路由
   */
  private setupSystemRoutes(): void {
    const router = express.Router();

    // 获取系统状态
    router.get('/system/status', (req: Request, res: Response) => {
      this.handleGetSystemStatus(req, res);
    });

    // 获取配置信息
    router.get('/system/config', (req: Request, res: Response) => {
      this.handleGetSystemConfig(req, res);
    });

    // 更新配置
    router.put('/system/config', (req: Request, res: Response) => {
      this.handleUpdateSystemConfig(req, res);
    });

    // 重启服务
    router.post('/system/restart', (req: Request, res: Response) => {
      this.handleRestart(req, res);
    });

    this.use('/api', router);
  }

  /**
   * 处理获取交易列表
   */
  private handleGetTransactions(req: Request, res: Response): void {
    const query: TransactionQuery = {
      page: parseInt(req.query.page as string) || 1,
      limit: Math.min(parseInt(req.query.limit as string) || 50, 100),
      status: req.query.status as TransactionState,
      fromChain: req.query.fromChain as string,
      toChain: req.query.toChain as string,
      address: req.query.address as string,
      startDate: req.query.startDate ? parseInt(req.query.startDate as string) : undefined,
      endDate: req.query.endDate ? parseInt(req.query.endDate as string) : undefined,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as 'asc' | 'desc'
    };

    // 这里应该从analytics获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        transactions: [],
        total: 0,
        page: query.page,
        limit: query.limit
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取单个交易
   */
  private handleGetTransaction(req: Request, res: Response): void {
    const transactionId = req.params.id;

    // 这里应该从数据库获取实际数据
    const response: ApiResponse<TransactionStatus | null> = {
      success: true,
      data: null,
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取交易统计
   */
  private handleGetTransactionStats(req: Request, res: Response): void {
    const period = req.query.period as '1h' | '24h' | '7d' | '30d' || '24h';

    // 这里应该从analytics获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        period,
        total: 0,
        pending: 0,
        completed: 0,
        failed: 0,
        timeout: 0,
        averageConfirmationTime: 0,
        successRate: 0,
        volume: '0'
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取交易图表数据
   */
  private handleGetTransactionCharts(req: Request, res: Response): void {
    const type = req.query.type as 'volume' | 'successRate' | 'confirmationTime' || 'volume';
    const period = req.query.period as '1h' | '24h' | '7d' || '24h';

    // 这里应该从analytics获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        type,
        period,
        data: []
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取告警列表
   */
  private handleGetAlerts(req: Request, res: Response): void {
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
    const unresolvedOnly = req.query.unresolvedOnly === 'true';

    // 这里应该从alert manager获取实际数据
    const response: ApiResponse<Alert[]> = {
      success: true,
      data: [],
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取单个告警
   */
  private handleGetAlert(req: Request, res: Response): void {
    const alertId = req.params.id;

    // 这里应该从alert manager获取实际数据
    const response: ApiResponse<Alert | null> = {
      success: true,
      data: null,
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理解决告警
   */
  private handleResolveAlert(req: Request, res: Response): void {
    const alertId = req.params.id;
    const { resolvedBy } = req.body;

    // 这里应该调用alert manager的实际方法
    const response: ApiResponse = {
      success: true,
      data: {
        alertId,
        resolvedBy,
        resolvedAt: Date.now()
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取告警统计
   */
  private handleGetAlertStats(req: Request, res: Response): void {
    // 这里应该从alert manager获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        totalAlerts: 0,
        activeAlerts: 0,
        resolvedAlerts: 0,
        totalFailures: 0,
        timeouts: 0,
        reverts: 0,
        gasErrors: 0,
        otherErrors: 0,
        lastAlertTime: 0,
        lastFailureTime: 0
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取所有链状态
   */
  private handleGetChains(req: Request, res: Response): void {
    // 这里应该从monitor获取实际数据
    const response: ApiResponse<ChainStats[]> = {
      success: true,
      data: [],
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取单个链状态
   */
  private handleGetChain(req: Request, res: Response): void {
    const chainName = req.params.name;

    // 这里应该从monitor获取实际数据
    const response: ApiResponse<ChainStats | null> = {
      success: true,
      data: null,
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取链健康状态
   */
  private handleGetChainHealth(req: Request, res: Response): void {
    // 这里应该从monitor获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        overall: 'healthy',
        chains: {}
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取监控指标
   */
  private handleGetMetrics(req: Request, res: Response): void {
    // 这里应该从monitor获取实际数据
    const response: ApiResponse<MonitoringMetrics> = {
      success: true,
      data: {
        timestamp: Date.now(),
        transactions: {
          total: 0,
          pending: 0,
          completed: 0,
          failed: 0,
          timeout: 0,
          averageConfirmationTime: 0,
          successRate: 0,
          volume: '0'
        },
        chains: [],
        system: {
          cpuUsage: 0,
          memoryUsage: 0,
          uptime: 0
        },
        alerts: {
          active: 0,
          resolved: 0
        }
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取系统指标
   */
  private handleGetSystemMetrics(req: Request, res: Response): void {
    const memUsage = process.memoryUsage();

    const response: ApiResponse = {
      success: true,
      data: {
        cpu: {
          usage: process.cpuUsage().user / 1000000,
          loadAverage: process.platform !== 'win32' ? require('os').loadavg() : [0, 0, 0]
        },
        memory: {
          used: memUsage.heapUsed,
          total: memUsage.heapTotal,
          usage: memUsage.heapUsed / memUsage.heapTotal,
          external: memUsage.external,
          rss: memUsage.rss
        },
        uptime: process.uptime(),
        timestamp: Date.now()
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取性能指标
   */
  private handleGetPerformanceMetrics(req: Request, res: Response): void {
    // 这里应该从monitor获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        totalRequests: 0,
        successfulRequests: 0,
        failedRequests: 0,
        averageResponseTime: 0,
        throughput: 0,
        errorRate: 0
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取分析概览
   */
  private handleGetAnalyticsOverview(req: Request, res: Response): void {
    // 这里应该从analytics获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        totalTransactions: 0,
        completedTransactions: 0,
        failedTransactions: 0,
        totalVolume: 0,
        averageConfirmationTime: 0,
        successRate: 0,
        lastTransactionTime: 0
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取趋势数据
   */
  private handleGetTrends(req: Request, res: Response): void {
    const type = req.query.type as string;
    const period = req.query.period as string || '24h';

    // 这里应该从analytics获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        type,
        period,
        data: []
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理导出数据
   */
  private handleExportData(req: Request, res: Response): void {
    const format = req.query.format as 'json' | 'csv' || 'json';
    const startDate = req.query.startDate ? parseInt(req.query.startDate as string) : undefined;
    const endDate = req.query.endDate ? parseInt(req.query.endDate as string) : undefined;

    // 这里应该从analytics获取实际数据并导出
    const data = format === 'json' ? '{}' : 'ID,Hash,Status,Amount,Timestamp';

    res.setHeader('Content-Type', format === 'json' ? 'application/json' : 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="export-${Date.now()}.${format}"`);
    res.send(data);
  }

  /**
   * 处理获取系统状态
   */
  private handleGetSystemStatus(req: Request, res: Response): void {
    const response: ApiResponse = {
      success: true,
      data: {
        status: 'running',
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: '1.0.0',
        timestamp: Date.now()
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理获取系统配置
   */
  private handleGetSystemConfig(req: Request, res: Response): void {
    // 这里应该返回实际配置
    const response: ApiResponse = {
      success: true,
      data: {
        monitoring: {},
        timeout: {},
        retry: {},
        alert: {},
        api: {}
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理更新系统配置
   */
  private handleUpdateSystemConfig(req: Request, res: Response): void {
    const config = req.body;

    // 这里应该更新实际配置
    const response: ApiResponse = {
      success: true,
      data: {
        message: '配置已更新',
        config,
        timestamp: Date.now()
      },
      timestamp: Date.now()
    };

    res.json(response);
  }

  /**
   * 处理重启服务
   */
  private handleRestart(req: Request, res: Response): void {
    const response: ApiResponse = {
      success: true,
      data: {
        message: '服务重启中...',
        timestamp: Date.now()
      },
      timestamp: Date.now()
    };

    res.json(response);

    // 实际重启逻辑应该在这里实现
    setTimeout(() => {
      process.exit(0);
    }, 1000);
  }

  /**
   * 设置错误处理
   */
  private setupErrorHandling(): void {
    // 404处理
    this.use((req: Request, res: Response) => {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `路径 ${req.path} 不存在`
        },
        timestamp: Date.now()
      };
      res.status(404).json(response);
    });

    // 全局错误处理
    this.use((err: Error, req: Request, res: Response, next: NextFunction) => {
      console.error('API错误:', err);
      
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: '内部服务器错误',
          details: process.env.NODE_ENV === 'development' ? err.message : undefined
        },
        timestamp: Date.now()
      };
      
      res.status(500).json(response);
    });
  }

  /**
   * 启动API服务器
   */
  async start(port?: number, host?: string): Promise<void> {
    if (this.isRunning) {
      throw new Error('API服务器已在运行');
    }

    const serverPort = port || parseInt(process.env.API_PORT || '3001');
    const serverHost = host || process.env.API_HOST || 'localhost';

    return new Promise((resolve, reject) => {
      this.listen(serverPort, serverHost, (err?: Error) => {
        if (err) {
          reject(err);
        } else {
          this.isRunning = true;
          console.log(`监控API服务器已启动: http://${serverHost}:${serverPort}`);
          this.emit('started');
          resolve();
        }
      });
    });
  }

  /**
   * 停止API服务器
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    this.emit('stopped');
    console.log('监控API服务器已停止');
  }

  /**
   * 获取运行状态
   */
  getStatus(): { isRunning: boolean } {
    return {
      isRunning: this.isRunning
    };
  }
}
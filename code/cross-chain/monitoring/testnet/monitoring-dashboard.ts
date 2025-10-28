/**
 * 监控仪表板 - 提供实时监控界面
 */

import { EventEmitter } from 'events';
import express, { Request, Response } from 'express';
import cors from 'cors';
import {
  DashboardData,
  TransactionStatus,
  Alert,
  ChainStats,
  MonitoringMetrics,
  ApiResponse
} from './types.js';

export class MonitoringDashboard extends EventEmitter {
  private app: express.Application;
  private port: number;
  private host: string;
  private refreshInterval: number;
  private dashboardData: DashboardData | null = null;
  private isRunning = false;

  constructor(
    port: number = 3000,
    host: string = 'localhost',
    refreshInterval: number = 5000
  ) {
    super();
    this.port = port;
    this.host = host;
    this.refreshInterval = refreshInterval;
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
  }

  /**
   * 设置中间件
   */
  private setupMiddleware(): void {
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(express.static('public'));
    this.app.use('/css', express.static('public/css'));
    this.app.use('/js', express.static('public/js'));
    this.app.use('/images', express.static('public/images'));
  }

  /**
   * 设置路由
   */
  private setupRoutes(): void {
    // 主页面
    this.app.get('/', (req: Request, res: Response) => {
      res.send(this.generateDashboardHTML());
    });

    // API路由
    this.app.get('/api/dashboard', (req: Request, res: Response) => {
      this.handleGetDashboard(req, res);
    });

    this.app.get('/api/transactions', (req: Request, res: Response) => {
      this.handleGetTransactions(req, res);
    });

    this.app.get('/api/transactions/:id', (req: Request, res: Response) => {
      this.handleGetTransaction(req, res);
    });

    this.app.get('/api/alerts', (req: Request, res: Response) => {
      this.handleGetAlerts(req, res);
    });

    this.app.get('/api/chains', (req: Request, res: Response) => {
      this.handleGetChains(req, res);
    });

    this.app.get('/api/metrics', (req: Request, res: Response) => {
      this.handleGetMetrics(req, res);
    });

    this.app.get('/api/stats', (req: Request, res: Response) => {
      this.handleGetStats(req, res);
    });

    // WebSocket连接（用于实时更新）
    this.app.get('/ws', (req: Request, res: Response) => {
      this.handleWebSocketConnection(req, res);
    });
  }

  /**
   * 启动仪表板
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      throw new Error('仪表板已在运行');
    }

    return new Promise((resolve, reject) => {
      this.app.listen(this.port, this.host, (err?: Error) => {
        if (err) {
          reject(err);
        } else {
          this.isRunning = true;
          console.log(`监控仪表板已启动: http://${this.host}:${this.port}`);
          this.emit('started');
          resolve();
        }
      });
    });
  }

  /**
   * 停止仪表板
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    this.emit('stopped');
    console.log('监控仪表板已停止');
  }

  /**
   * 更新仪表板数据
   */
  updateDashboardData(data: DashboardData): void {
    this.dashboardData = data;
    this.emit('dashboardUpdated', data);
  }

  /**
   * 生成仪表板HTML
   */
  private generateDashboardHTML(): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>跨链交易监控系统</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.7.2/font/bootstrap-icons.css" rel="stylesheet">
    <link href="/css/dashboard.css" rel="stylesheet">
</head>
<body>
    <nav class="navbar navbar-dark bg-dark">
        <div class="container-fluid">
            <span class="navbar-brand mb-0 h1">
                <i class="bi bi-activity"></i> 跨链交易监控系统
            </span>
            <div class="d-flex">
                <span class="navbar-text me-3">
                    <i class="bi bi-circle-fill text-success" id="connectionStatus"></i>
                    <span id="statusText">已连接</span>
                </span>
                <span class="navbar-text" id="lastUpdate">
                    最后更新: ${new Date().toLocaleString()}
                </span>
            </div>
        </div>
    </nav>

    <div class="container-fluid mt-3">
        <!-- 概览卡片 -->
        <div class="row mb-4">
            <div class="col-md-3">
                <div class="card bg-primary text-white">
                    <div class="card-body">
                        <div class="d-flex justify-content-between">
                            <div>
                                <h5 class="card-title">总交易数</h5>
                                <h2 id="totalTransactions">-</h2>
                            </div>
                            <div class="align-self-center">
                                <i class="bi bi-arrow-left-right" style="font-size: 2rem;"></i>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card bg-warning text-white">
                    <div class="card-body">
                        <div class="d-flex justify-content-between">
                            <div>
                                <h5 class="card-title">活跃交易</h5>
                                <h2 id="activeTransactions">-</h2>
                            </div>
                            <div class="align-self-center">
                                <i class="bi bi-clock" style="font-size: 2rem;"></i>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card bg-success text-white">
                    <div class="card-body">
                        <div class="d-flex justify-content-between">
                            <div>
                                <h5 class="card-title">成功率</h5>
                                <h2 id="successRate">-</h2>
                            </div>
                            <div class="align-self-center">
                                <i class="bi bi-check-circle" style="font-size: 2rem;"></i>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card bg-info text-white">
                    <div class="card-body">
                        <div class="d-flex justify-content-between">
                            <div>
                                <h5 class="card-title">平均时间</h5>
                                <h2 id="averageTime">-</h2>
                            </div>
                            <div class="align-self-center">
                                <i class="bi bi-speedometer2" style="font-size: 2rem;"></i>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- 图表区域 -->
        <div class="row mb-4">
            <div class="col-md-8">
                <div class="card">
                    <div class="card-header">
                        <h5 class="card-title mb-0">
                            <i class="bi bi-graph-up"></i> 交易量趋势
                        </h5>
                    </div>
                    <div class="card-body">
                        <canvas id="volumeChart" width="400" height="200"></canvas>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card">
                    <div class="card-header">
                        <h5 class="card-title mb-0">
                            <i class="bi bi-pie-chart"></i> 链状态
                        </h5>
                    </div>
                    <div class="card-body">
                        <canvas id="chainChart" width="200" height="200"></canvas>
                    </div>
                </div>
            </div>
        </div>

        <!-- 表格区域 -->
        <div class="row">
            <div class="col-md-8">
                <div class="card">
                    <div class="card-header d-flex justify-content-between align-items-center">
                        <h5 class="card-title mb-0">
                            <i class="bi bi-list-ul"></i> 最近交易
                        </h5>
                        <button class="btn btn-sm btn-outline-primary" onclick="refreshTransactions()">
                            <i class="bi bi-arrow-clockwise"></i> 刷新
                        </button>
                    </div>
                    <div class="card-body">
                        <div class="table-responsive">
                            <table class="table table-striped table-hover">
                                <thead>
                                    <tr>
                                        <th>交易ID</th>
                                        <th>源链</th>
                                        <th>目标链</th>
                                        <th>状态</th>
                                        <th>金额</th>
                                        <th>时间</th>
                                    </tr>
                                </thead>
                                <tbody id="transactionsTable">
                                    <tr>
                                        <td colspan="6" class="text-center">加载中...</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card">
                    <div class="card-header">
                        <h5 class="card-title mb-0">
                            <i class="bi bi-exclamation-triangle"></i> 活动告警
                        </h5>
                    </div>
                    <div class="card-body">
                        <div id="alertsList">
                            <div class="text-center text-muted">暂无告警</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="/js/dashboard.js"></script>
</body>
</html>`;
  }

  /**
   * 处理获取仪表板数据请求
   */
  private handleGetDashboard(req: Request, res: Response): void {
    const response: ApiResponse<DashboardData> = {
      success: true,
      data: this.dashboardData,
      timestamp: Date.now()
    };
    res.json(response);
  }

  /**
   * 处理获取交易请求
   */
  private handleGetTransactions(req: Request, res: Response): void {
    // 这里应该从analytics获取实际数据
    const response: ApiResponse = {
      success: true,
      data: {
        transactions: [],
        total: 0,
        page: 1,
        limit: 50
      },
      timestamp: Date.now()
    };
    res.json(response);
  }

  /**
   * 处理获取单个交易请求
   */
  private handleGetTransaction(req: Request, res: Response): void {
    const transactionId = req.params.id;
    
    const response: ApiResponse<TransactionStatus> = {
      success: true,
      data: null, // 这里应该从数据库获取实际数据
      timestamp: Date.now()
    };
    res.json(response);
  }

  /**
   * 处理获取告警请求
   */
  private handleGetAlerts(req: Request, res: Response): void {
    const response: ApiResponse<Alert[]> = {
      success: true,
      data: [], // 这里应该从alert manager获取实际数据
      timestamp: Date.now()
    };
    res.json(response);
  }

  /**
   * 处理获取链状态请求
   */
  private handleGetChains(req: Request, res: Response): void {
    const response: ApiResponse<ChainStats[]> = {
      success: true,
      data: [], // 这里应该从monitor获取实际数据
      timestamp: Date.now()
    };
    res.json(response);
  }

  /**
   * 处理获取指标请求
   */
  private handleGetMetrics(req: Request, res: Response): void {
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
   * 处理获取统计请求
   */
  private handleGetStats(req: Request, res: Response): void {
    const response: ApiResponse = {
      success: true,
      data: {
        totalTransactions: 0,
        completedTransactions: 0,
        failedTransactions: 0,
        totalVolume: 0,
        averageConfirmationTime: 0,
        successRate: 0
      },
      timestamp: Date.now()
    };
    res.json(response);
  }

  /**
   * 处理WebSocket连接
   */
  private handleWebSocketConnection(req: Request, res: Response): void {
    // 这里应该实现WebSocket服务器
    // 简化实现，返回一个简单的响应
    res.send('WebSocket连接已建立');
  }

  /**
   * 获取运行状态
   */
  getStatus(): { isRunning: boolean; port: number; host: string } {
    return {
      isRunning: this.isRunning,
      port: this.port,
      host: this.host
    };
  }
}
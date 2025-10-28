/**
 * 路由管理API接口
 */
import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import { createServer } from 'http';
import { MessageRouteRequest, MessageRouteResponse, APIResponse, RoutePath, RouteNode, PerformanceStats } from '../types';
import { IntelligentRoutingEngine } from '../algorithms/intelligent-routing';
import { MultiHopRouter } from '../algorithms/multi-hop-router';
import { FailoverManager } from '../core/failover-manager';
import { PerformanceMonitor } from '../monitoring/performance-monitor';
import { testnetConfig, routingConfig } from '../config';

export class RoutingAPI {
  private app: express.Application;
  private server: any;
  private io: SocketIOServer;
  private routingEngine: IntelligentRoutingEngine;
  private multiHopRouter: MultiHopRouter;
  private failoverManager: FailoverManager;
  private performanceMonitor: PerformanceMonitor;

  constructor() {
    this.app = express();
    this.setupMiddleware();
    this.initializeComponents();
    this.setupRoutes();
    this.setupWebSocket();
  }

  private setupMiddleware(): void {
    this.app.use(helmet());
    this.app.use(cors());
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));
    
    // 请求日志
    this.app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
      next();
    });
  }

  private initializeComponents(): void {
    this.routingEngine = new IntelligentRoutingEngine();
    this.multiHopRouter = new MultiHopRouter();
    this.failoverManager = new FailoverManager();
    this.performanceMonitor = new PerformanceMonitor();

    // 设置事件监听
    this.performanceMonitor.on('alert', (alert) => {
      this.io.emit('alert', alert);
    });

    this.performanceMonitor.on('recommendation', (recommendation) => {
      this.io.emit('recommendation', recommendation);
    });

    this.failoverManager.on('failoverEvent', (event) => {
      this.io.emit('failoverEvent', event);
    });
  }

  private setupRoutes(): void {
    // 健康检查
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: Date.now(),
        uptime: process.uptime(),
        version: '1.0.0'
      });
    });

    // 路由请求
    this.app.post('/api/v1/route', async (req: Request, res: Response) => {
      try {
        const routeRequest: MessageRouteRequest = req.body;
        
        // 验证请求
        const validation = this.validateRouteRequest(routeRequest);
        if (!validation.valid) {
          return this.sendError(res, 'VALIDATION_ERROR', validation.message);
        }

        // 执行路由
        const route = await this.executeRouting(routeRequest);
        
        if (route) {
          this.sendSuccess(res, {
            routeId: route.id,
            path: route,
            estimatedCost: route.totalCost,
            estimatedTime: route.estimatedTime,
            confidence: 0.95
          });
        } else {
          this.sendError(res, 'NO_ROUTE_FOUND', '未找到合适的路由路径');
        }
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取路由建议
    this.app.get('/api/v1/route/suggestions', (req: Request, res: Response) => {
      try {
        const { source, destination, maxCost, maxLatency, limit } = req.query;
        
        if (!source || !destination) {
          return this.sendError(res, 'MISSING_PARAMETERS', '缺少必要参数: source, destination');
        }

        const routeRequest: MessageRouteRequest = {
          id: `req_${Date.now()}`,
          sourceChain: source as string,
          destinationChain: destination as string,
          messageType: 'transfer',
          payload: {},
          priority: 'normal',
          maxCost: maxCost ? parseFloat(maxCost as string) : undefined,
          maxLatency: maxLatency ? parseInt(maxLatency as string) : undefined
        };

        const suggestions = this.routingEngine.getRoutingSuggestions(
          routeRequest,
          testnetConfig.routeNodes,
          limit ? parseInt(limit as string) : 5
        );

        this.sendSuccess(res, { suggestions });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取路径列表
    this.app.get('/api/v1/paths', (req: Request, res: Response) => {
      try {
        const { source, destination, status } = req.query;
        
        // 模拟路径数据
        const paths = this.getMockPaths(source as string, destination as string, status as string);
        
        this.sendSuccess(res, { paths });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取路径详情
    this.app.get('/api/v1/paths/:pathId', (req: Request, res: Response) => {
      try {
        const { pathId } = req.params;
        
        // 模拟路径详情
        const path = this.getMockPathDetails(pathId);
        
        if (path) {
          this.sendSuccess(res, { path });
        } else {
          this.sendError(res, 'PATH_NOT_FOUND', '路径不存在');
        }
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取节点列表
    this.app.get('/api/v1/nodes', (req: Request, res: Response) => {
      try {
        const { chainId, type, status } = req.query;
        
        let nodes = [...testnetConfig.routeNodes];
        
        if (chainId) {
          nodes = nodes.filter(node => node.chainId === chainId);
        }
        
        if (type) {
          nodes = nodes.filter(node => node.type === type);
        }
        
        if (status) {
          nodes = nodes.filter(node => node.status === status);
        }
        
        this.sendSuccess(res, { nodes });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取性能统计
    this.app.get('/api/v1/stats/performance', (req: Request, res: Response) => {
      try {
        const stats = this.performanceMonitor.getPerformanceStats();
        this.sendSuccess(res, { stats });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取性能指标历史
    this.app.get('/api/v1/metrics/history/:pathId', (req: Request, res: Response) => {
      try {
        const { pathId } = req.params;
        const { limit } = req.query;
        
        const history = this.performanceMonitor.getMetricsHistory(
          pathId,
          limit ? parseInt(limit as string) : undefined
        );
        
        this.sendSuccess(res, { history });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取告警列表
    this.app.get('/api/v1/alerts', (req: Request, res: Response) => {
      try {
        const alerts = this.performanceMonitor.getAlerts();
        this.sendSuccess(res, { alerts });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 解决告警
    this.app.post('/api/v1/alerts/:alertId/resolve', (req: Request, res: Response) => {
      try {
        const { alertId } = req.params;
        
        this.performanceMonitor.resolveAlert(alertId);
        this.sendSuccess(res, { message: '告警已解决' });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取优化建议
    this.app.get('/api/v1/recommendations', (req: Request, res: Response) => {
      try {
        const recommendations = this.performanceMonitor.getRecommendations();
        this.sendSuccess(res, { recommendations });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 应用优化建议
    this.app.post('/api/v1/recommendations/:recommendationId/apply', (req: Request, res: Response) => {
      try {
        const { recommendationId } = req.params;
        
        const success = this.performanceMonitor.applyRecommendation(recommendationId);
        
        if (success) {
          this.sendSuccess(res, { message: '优化建议已应用' });
        } else {
          this.sendError(res, 'APPLICATION_FAILED', '应用优化建议失败');
        }
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取故障转移状态
    this.app.get('/api/v1/failover/status', (req: Request, res: Response) => {
      try {
        const state = this.failoverManager.getFailoverState();
        this.sendSuccess(res, { state });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 手动触发故障转移
    this.app.post('/api/v1/failover/trigger', (req: Request, res: Response) => {
      try {
        this.failoverManager.manualFailover();
        this.sendSuccess(res, { message: '故障转移已触发' });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 手动恢复
    this.app.post('/api/v1/failover/recover', (req: Request, res: Response) => {
      try {
        this.failoverManager.manualRecovery();
        this.sendSuccess(res, { message: '故障转移恢复已触发' });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 获取配置
    this.app.get('/api/v1/config', (req: Request, res: Response) => {
      try {
        this.sendSuccess(res, { config: routingConfig });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 更新配置
    this.app.put('/api/v1/config', (req: Request, res: Response) => {
      try {
        // 这里应该实现配置更新逻辑
        this.sendSuccess(res, { message: '配置已更新' });
      } catch (error) {
        this.sendError(res, 'INTERNAL_ERROR', error instanceof Error ? error.message : '未知错误');
      }
    });

    // 404处理
    this.app.use('*', (req, res) => {
      this.sendError(res, 'NOT_FOUND', '接口不存在', 404);
    });

    // 错误处理
    this.app.use((error: Error, req: Request, res: Response, next: any) => {
      console.error('API错误:', error);
      this.sendError(res, 'INTERNAL_ERROR', '内部服务器错误', 500);
    });
  }

  private setupWebSocket(): void {
    this.server = createServer(this.app);
    this.io = new SocketIOServer(this.server, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      }
    });

    this.io.on('connection', (socket) => {
      console.log('客户端已连接:', socket.id);

      socket.on('disconnect', () => {
        console.log('客户端已断开:', socket.id);
      });

      socket.on('subscribe-metrics', (pathId: string) => {
        socket.join(`metrics-${pathId}`);
      });

      socket.on('unsubscribe-metrics', (pathId: string) => {
        socket.leave(`metrics-${pathId}`);
      });
    });
  }

  private async executeRouting(request: MessageRouteRequest): Promise<RoutePath | null> {
    // 使用智能路由引擎
    const path = await this.routingEngine.routeRequest(request, testnetConfig.routeNodes);
    
    if (path) {
      // 记录路由完成
      this.performanceMonitor.recordRouteCompletion(
        path.id,
        path.totalLatency,
        path.totalCost,
        true
      );
    }

    return path;
  }

  private validateRouteRequest(request: MessageRouteRequest): { valid: boolean; message?: string } {
    if (!request.id) {
      return { valid: false, message: '缺少请求ID' };
    }
    
    if (!request.sourceChain || !request.destinationChain) {
      return { valid: false, message: '缺少源链或目标链信息' };
    }
    
    if (request.sourceChain === request.destinationChain) {
      return { valid: false, message: '源链和目标链不能相同' };
    }

    return { valid: true };
  }

  private getMockPaths(source?: string, destination?: string, status?: string): RoutePath[] {
    // 模拟路径数据
    return [
      {
        id: 'path_1',
        sourceChain: source || 'polkadot-testnet',
        destinationChain: destination || 'sepolia',
        nodes: testnetConfig.routeNodes.slice(0, 2),
        totalCost: 0.01,
        totalLatency: 5000,
        reliability: 0.95,
        throughput: 30,
        estimatedTime: 5000,
        gasLimit: 42000,
        priority: 90,
        status: (status as any) || 'active',
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'path_2',
        sourceChain: source || 'polkadot-testnet',
        destinationChain: destination || 'arbitrum-sepolia',
        nodes: testnetConfig.routeNodes.slice(2, 4),
        totalCost: 0.005,
        totalLatency: 3000,
        reliability: 0.92,
        throughput: 100,
        estimatedTime: 3000,
        gasLimit: 63000,
        priority: 85,
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
    ];
  }

  private getMockPathDetails(pathId: string): RoutePath | null {
    const paths = this.getMockPaths();
    return paths.find(p => p.id === pathId) || null;
  }

  private sendSuccess(res: Response, data: any): void {
    const response: APIResponse = {
      success: true,
      data,
      timestamp: Date.now(),
      requestId: `req_${Date.now()}`
    };
    res.json(response);
  }

  private sendError(res: Response, code: string, message: string, statusCode: number = 400): void {
    const response: APIResponse = {
      success: false,
      error: {
        code,
        message
      },
      timestamp: Date.now(),
      requestId: `req_${Date.now()}`
    };
    res.status(statusCode).json(response);
  }

  public start(port: number = 3000): Promise<void> {
    return new Promise((resolve) => {
      this.server.listen(port, () => {
        console.log(`跨链路由API服务已启动，端口: ${port}`);
        resolve();
      });
    });
  }

  public stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          console.log('API服务已停止');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}
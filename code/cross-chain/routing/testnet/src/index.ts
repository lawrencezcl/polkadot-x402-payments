/**
 * 跨链路由系统主入口文件
 */
import { RoutingAPI } from './api/routing-api';
import { RoutingDashboard } from './dashboard/routing-dashboard';
import { IntelligentRoutingEngine } from './algorithms/intelligent-routing';
import { MultiHopRouter } from './algorithms/multi-hop-router';
import { FailoverManager } from './core/failover-manager';
import { PerformanceMonitor } from './monitoring/performance-monitor';
import { testnetConfig, envConfig } from './config';
import winston from 'winston';

// 配置日志
const logger = winston.createLogger({
  level: envConfig.LOG_LEVEL,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'cross-chain-routing' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

export class CrossChainRoutingSystem {
  private api: RoutingAPI;
  private dashboard: RoutingDashboard;
  private routingEngine: IntelligentRoutingEngine;
  private multiHopRouter: MultiHopRouter;
  private failoverManager: FailoverManager;
  private performanceMonitor: PerformanceMonitor;
  private isRunning: boolean = false;

  constructor() {
    this.initializeComponents();
    this.setupEventHandlers();
  }

  private initializeComponents(): void {
    logger.info('初始化跨链路由系统组件...');

    this.routingEngine = new IntelligentRoutingEngine();
    this.multiHopRouter = new MultiHopRouter();
    this.failoverManager = new FailoverManager();
    this.performanceMonitor = new PerformanceMonitor();
    this.api = new RoutingAPI();
    this.dashboard = new RoutingDashboard();

    logger.info('组件初始化完成');
  }

  private setupEventHandlers(): void {
    // 性能监控事件
    this.performanceMonitor.on('alert', (alert) => {
      logger.warn(`性能告警: ${alert.message}`, { alert });
    });

    this.performanceMonitor.on('recommendation', (recommendation) => {
      logger.info(`优化建议: ${recommendation.description}`, { recommendation });
    });

    this.performanceMonitor.on('routeCompleted', (data) => {
      logger.debug(`路由完成: ${data.pathId}`, { data });
    });

    // 故障转移事件
    this.failoverManager.on('failoverInitiated', (data) => {
      logger.warn(`故障转移启动: ${data.backupPath}`, { data });
    });

    this.failoverManager.on('failoverRecovered', (data) => {
      logger.info(`故障转移恢复: ${data.primaryPath}`, { data });
    });

    this.failoverManager.on('failoverFailed', (data) => {
      logger.error(`故障转移失败: ${data.reason}`, { data });
    });

    this.failoverManager.on('nodeStatusChanged', (data) => {
      logger.info(`节点状态变更: ${data.nodeId} -> ${data.status}`, { data });
    });

    // 优雅关闭处理
    process.on('SIGTERM', this.gracefulShutdown.bind(this));
    process.on('SIGINT', this.gracefulShutdown.bind(this));

    // 未捕获异常处理
    process.on('uncaughtException', (error) => {
      logger.error('未捕获异常', { error: error.message, stack: error.stack });
      this.gracefulShutdown();
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('未处理的Promise拒绝', { reason, promise });
    });
  }

  /**
   * 启动路由系统
   */
  public async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('路由系统已在运行中');
      return;
    }

    try {
      logger.info('启动跨链路由系统...');

      // 验证配置
      this.validateConfiguration();

      // 初始化测试网配置
      await this.initializeTestnetConfig();

      // 启动API服务
      await this.api.start(parseInt(envConfig.PORT));
      logger.info(`API服务已启动，端口: ${envConfig.PORT}`);

      // 启动管理界面
      await this.dashboard.start(parseInt(envConfig.PORT) + 1);
      logger.info(`管理界面已启动，端口: ${parseInt(envConfig.PORT) + 1}`);

      // 启动性能监控
      this.performanceMonitor.startMonitoring();

      this.isRunning = true;
      logger.info('跨链路由系统启动完成');

      // 显示启动信息
      this.displayStartupInfo();

    } catch (error) {
      logger.error('启动失败', { error: error instanceof Error ? error.message : error });
      throw error;
    }
  }

  /**
   * 停止路由系统
   */
  public async stop(): Promise<void> {
    if (!this.isRunning) {
      logger.warn('路由系统未运行');
      return;
    }

    try {
      logger.info('停止跨链路由系统...');

      // 停止API服务
      await this.api.stop();
      logger.info('API服务已停止');

      // 停止管理界面
      await this.dashboard.stop();
      logger.info('管理界面已停止');

      // 停止性能监控
      this.performanceMonitor.stop();
      logger.info('性能监控已停止');

      // 停止故障转移管理
      this.failoverManager.stop();
      logger.info('故障转移管理已停止');

      this.isRunning = false;
      logger.info('跨链路由系统已停止');

    } catch (error) {
      logger.error('停止失败', { error: error instanceof Error ? error.message : error });
      throw error;
    }
  }

  /**
   * 验证配置
   */
  private validateConfiguration(): void {
    logger.info('验证系统配置...');

    // 验证路由配置
    if (!testnetConfig.chains || Object.keys(testnetConfig.chains).length === 0) {
      throw new Error('缺少链配置');
    }

    if (!testnetConfig.routeNodes || testnetConfig.routeNodes.length === 0) {
      throw new Error('缺少路由节点配置');
    }

    // 验证环境变量
    if (!envConfig.PORT || isNaN(parseInt(envConfig.PORT))) {
      throw new Error('无效的端口配置');
    }

    logger.info('配置验证通过');
  }

  /**
   * 初始化测试网配置
   */
  private async initializeTestnetConfig(): Promise<void> {
    logger.info('初始化测试网配置...');

    // 添加路径到故障转移管理
    for (const node of testnetConfig.routeNodes) {
      // 模拟创建一些路径
      const mockPath = {
        id: `path_${node.id}`,
        sourceChain: 'polkadot-testnet',
        destinationChain: 'sepolia',
        nodes: [node],
        totalCost: node.cost,
        totalLatency: node.latency,
        reliability: node.reliability,
        throughput: node.throughput,
        estimatedTime: node.latency,
        gasLimit: 21000,
        priority: Math.round((1 - node.load) * 100),
        status: 'active' as const,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      this.failoverManager.addPath(mockPath);
    }

    logger.info('测试网配置初始化完成');
  }

  /**
   * 优雅关闭
   */
  private async gracefulShutdown(): Promise<void> {
    logger.info('接收到关闭信号，开始优雅关闭...');

    try {
      await this.stop();
      process.exit(0);
    } catch (error) {
      logger.error('优雅关闭失败', { error: error instanceof Error ? error.message : error });
      process.exit(1);
    }
  }

  /**
   * 显示启动信息
   */
  private displayStartupInfo(): void {
    console.log('\n' + '='.repeat(60));
    console.log('🚀 跨链路由管理系统已启动');
    console.log('='.repeat(60));
    console.log(`📡 API服务: http://localhost:${envConfig.PORT}`);
    console.log(`🌐 管理界面: http://localhost:${parseInt(envConfig.PORT) + 1}`);
    console.log(`📊 监控面板: http://localhost:${parseInt(envConfig.PORT) + 1}/monitoring`);
    console.log(`⚙️  配置页面: http://localhost:${parseInt(envConfig.PORT) + 1}/config`);
    console.log('='.repeat(60));
    console.log('🔗 支持的测试网:');
    console.log('  • Polkadot Testnet');
    console.log('  • Ethereum Sepolia');
    console.log('  • Arbitrum Sepolia');
    console.log('  • Optimism Sepolia');
    console.log('='.repeat(60));
    console.log('📖 API文档:');
    console.log(`  • 健康检查: GET http://localhost:${envConfig.PORT}/health`);
    console.log(`  • 路由请求: POST http://localhost:${envConfig.PORT}/api/v1/route`);
    console.log(`  • 路由建议: GET http://localhost:${envConfig.PORT}/api/v1/route/suggestions`);
    console.log(`  • 性能统计: GET http://localhost:${envConfig.PORT}/api/v1/stats/performance`);
    console.log('='.repeat(60));
    console.log('💡 使用说明:');
    console.log('  1. 访问管理界面查看实时监控');
    console.log('  2. 使用API接口进行路由请求');
    console.log('  3. 查看性能分析和优化建议');
    console.log('  4. 配置故障转移和负载均衡');
    console.log('='.repeat(60) + '\n');
  }

  /**
   * 获取系统状态
   */
  public getStatus(): {
    isRunning: boolean;
    uptime: number;
    version: string;
    components: string[];
  } {
    return {
      isRunning: this.isRunning,
      uptime: process.uptime(),
      version: '1.0.0',
      components: [
        'intelligent-routing',
        'multi-hop-router',
        'failover-manager',
        'performance-monitor',
        'routing-api',
        'routing-dashboard'
      ]
    };
  }

  /**
   * 执行路由请求
   */
  public async routeMessage(
    sourceChain: string,
    destinationChain: string,
    messageType: 'transfer' | 'contract-call' | 'state-sync' | 'custom' = 'transfer',
    payload: any = {},
    options: {
      priority?: 'low' | 'normal' | 'high' | 'urgent';
      maxCost?: number;
      maxLatency?: number;
      deadline?: number;
    } = {}
  ): Promise<any> {
    try {
      const routeRequest = {
        id: `route_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        sourceChain,
        destinationChain,
        messageType,
        payload,
        priority: options.priority || 'normal',
        maxCost: options.maxCost,
        maxLatency: options.maxLatency,
        deadline: options.deadline,
        metadata: {
          timestamp: Date.now(),
          version: '1.0.0'
        }
      };

      const route = await this.routingEngine.routeRequest(routeRequest, testnetConfig.routeNodes);
      
      if (route) {
        logger.info(`路由请求成功: ${route.id}`, { route });
        return {
          success: true,
          route,
          estimatedCost: route.totalCost,
          estimatedTime: route.estimatedTime,
          confidence: 0.95
        };
      } else {
        logger.warn('未找到合适的路由路径', { sourceChain, destinationChain });
        return {
          success: false,
          error: 'NO_ROUTE_FOUND',
          message: '未找到合适的路由路径'
        };
      }
    } catch (error) {
      logger.error('路由请求失败', { error: error instanceof Error ? error.message : error });
      return {
        success: false,
        error: 'ROUTING_ERROR',
        message: error instanceof Error ? error.message : '路由请求失败'
      };
    }
  }
}

// 如果直接运行此文件，则启动系统
if (require.main === module) {
  const routingSystem = new CrossChainRoutingSystem();
  
  routingSystem.start().catch((error) => {
    console.error('系统启动失败:', error);
    process.exit(1);
  });

  // 处理进程退出
  process.on('SIGTERM', async () => {
    console.log('接收到SIGTERM信号，正在关闭系统...');
    await routingSystem.stop();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    console.log('接收到SIGINT信号，正在关闭系统...');
    await routingSystem.stop();
    process.exit(0);
  });
}

export default CrossChainRoutingSystem;
/**
 * 多链支付路由系统主入口
 * 整合所有路由系统组件的统一接口
 */

import {
  MultiChainRoutingEngine
} from './algorithms/multi-chain-routing.js';
import {
  CrossChainPathOptimizer
} from './optimization/path-optimizer.js';
import {
  DynamicRoutingManager,
  PerformanceMonitor,
  StrategyEngine
} from './dynamic/routing-manager.js';
import {
  RoutingPerformanceMonitor
} from './monitoring/performance-monitor.js';
import {
  RoutingConfigManager
} from './config/config-manager.js';
import {
  RouteValidator,
  RouteAnalyzer,
  RouteOptimizer,
  RouteCache,
  RouteGenerator
} from './utils/route-utils.js';
import {
  ChainConfig,
  RouteNode,
  PaymentRequest,
  RoutePath,
  RoutingConfig,
  OptimizationParams,
  DynamicRoutingStrategy,
  MonitoringConfig,
  RoutingDecision,
  PerformanceMetrics,
  MonitoringDashboard,
  ChainType,
  RouteStatus
} from './types/index.js';

export interface RoutingSystemOptions {
  config?: Partial<RoutingConfig>;
  optimizationParams?: Partial<OptimizationParams>;
  monitoringConfig?: Partial<MonitoringConfig>;
  enableCache?: boolean;
  enableMonitoring?: boolean;
  enableDynamicRouting?: boolean;
}

export interface RoutingResult {
  success: boolean;
  primaryRoute?: RoutePath;
  alternativeRoutes?: RoutePath[];
  decision?: RoutingDecision;
  error?: string;
  processingTime: number;
}

/**
 * 多链支付路由系统主类
 * 提供统一的路由服务接口
 */
export class MultiChainPaymentRoutingSystem {
  private routingEngine: MultiChainRoutingEngine;
  private pathOptimizer: CrossChainPathOptimizer;
  private dynamicManager?: DynamicRoutingManager;
  private performanceMonitor?: RoutingPerformanceMonitor;
  private configManager: RoutingConfigManager;
  private routeCache: RouteCache;
  private isInitialized: boolean = false;

  constructor(options: RoutingSystemOptions = {}) {
    // 初始化配置
    const optimizationParams: OptimizationParams = {
      maxHops: options.optimizationParams?.maxHops || 5,
      maxCost: options.optimizationParams?.maxCost || 100,
      maxTime: options.optimizationParams?.maxTime || 30000,
      minSuccessRate: options.optimizationParams?.minSuccessRate || 0.9,
      riskTolerance: options.optimizationParams?.riskTolerance || 0.1,
      liquidityThreshold: options.optimizationParams?.liquidityThreshold || 1000
    };

    const monitoringConfig: MonitoringConfig = {
      enabled: options.enableMonitoring !== false,
      interval: options.monitoringConfig?.interval || 5000,
      alerts: options.monitoringConfig?.alerts !== false,
      retentionDays: options.monitoringConfig?.retentionDays || 30
    };

    // 初始化组件
    this.routingEngine = new MultiChainRoutingEngine(optimizationParams);
    this.pathOptimizer = new CrossChainPathOptimizer([], [], optimizationParams);
    this.configManager = new RoutingConfigManager({
      algorithms: [],
      optimization: optimizationParams,
      strategies: [],
      chains: {},
      nodes: {},
      monitoring: monitoringConfig,
      fallback: {
        enabled: true,
        maxRetries: 3,
        retryDelay: 5000
      }
    });

    // 初始化可选组件
    if (options.enableDynamicRouting !== false) {
      const performanceMonitor = new PerformanceMonitor();
      const strategyEngine = new StrategyEngine();
      this.dynamicManager = new DynamicRoutingManager(performanceMonitor, strategyEngine);
    }

    if (options.enableMonitoring !== false) {
      this.performanceMonitor = new RoutingPerformanceMonitor(monitoringConfig);
    }

    if (options.enableCache !== false) {
      this.routeCache = new RouteCache(1000, 300000); // 1000条目，5分钟TTL
    }
  }

  /**
   * 初始化路由系统
   */
  async initialize(config: RoutingConfig): Promise<void> {
    const startTime = Date.now();

    try {
      // 验证配置
      const validation = await this.configManager.validateConfig(config);
      if (!validation.valid) {
        throw new Error(`配置验证失败: ${validation.errors.map(e => e.message).join(', ')}`);
      }

      // 添加区块链网络
      for (const [chainId, chainConfig] of Object.entries(config.chains)) {
        this.routingEngine.addChain(chainConfig);
        this.pathOptimizer = new CrossChainPathOptimizer(
          Object.values(config.chains),
          Object.values(config.nodes),
          config.optimization
        );
      }

      // 添加路由节点
      for (const [nodeId, nodeConfig] of Object.entries(config.nodes)) {
        this.routingEngine.addNode(nodeConfig);
      }

      // 注册算法
      for (const algorithm of config.algorithms) {
        this.routingEngine.registerAlgorithm(algorithm);
      }

      // 注册策略
      if (this.dynamicManager) {
        for (const strategy of config.strategies) {
          this.dynamicManager.registerStrategy(strategy);
        }
      }

      this.isInitialized = true;
      const initTime = Date.now() - startTime;
      console.log(`路由系统初始化完成，耗时: ${initTime}ms`);

    } catch (error) {
      console.error('路由系统初始化失败:', error);
      throw error;
    }
  }

  /**
   * 处理支付请求并返回最优路由
   */
  async processPaymentRequest(
    request: PaymentRequest,
    options: {
      algorithm?: string;
      optimization?: 'cost' | 'time' | 'reliability' | 'balanced';
      maxRoutes?: number;
      enableDynamicSwitch?: boolean;
    } = {}
  ): Promise<RoutingResult> {
    const startTime = Date.now();

    if (!this.isInitialized) {
      return {
        success: false,
        error: '路由系统未初始化',
        processingTime: Date.now() - startTime
      };
    }

    try {
      // 验证支付请求
      const requestValidation = RouteValidator.validatePaymentRequest(request);
      if (!requestValidation.valid) {
        return {
          success: false,
          error: `支付请求验证失败: ${requestValidation.errors.join(', ')}`,
          processingTime: Date.now() - startTime
        };
      }

      // 生成缓存键
      const cacheKey = this.generateCacheKey(request, options);
      
      // 尝试从缓存获取
      if (this.routeCache) {
        const cachedRoute = this.routeCache.get(cacheKey);
        if (cachedRoute) {
          console.log('从缓存获取路由');
          return {
            success: true,
            primaryRoute: cachedRoute,
            processingTime: Date.now() - startTime
          };
        }
      }

      // 计算最优路由
      const algorithm = options.algorithm || 'dijkstra';
      let routes = await this.routingEngine.calculateOptimalRoute(request, algorithm);

      if (routes.length === 0) {
        return {
          success: false,
          error: '未找到可用的路由路径',
          processingTime: Date.now() - startTime
        };
      }

      // 限制路由数量
      const maxRoutes = options.maxRoutes || 5;
      routes = routes.slice(0, maxRoutes);

      // 优化路由
      if (options.optimization) {
        routes = await Promise.all(
          routes.map(route => this.pathOptimizer.optimizePath(route, options.optimization!))
              .then(results => results.map(result => result.optimizedPath))
        );
      }

      // 验证路由
      const validRoutes = routes.filter(route => {
        const validation = RouteValidator.validateRoutePath(route);
        return validation.valid;
      });

      if (validRoutes.length === 0) {
        return {
          success: false,
          error: '没有找到有效的路由路径',
          processingTime: Date.now() - startTime
        };
      }

      // 创建路由决策
      const decision: RoutingDecision = {
        requestId: request.id,
        selectedPath: validRoutes[0],
        alternativePaths: validRoutes.slice(1),
        decisionTime: Date.now() - startTime,
        algorithm,
        confidence: this.calculateConfidence(validRoutes[0]),
        reasoning: this.generateReasoning(validRoutes[0])
      };

      // 初始化动态路由（如果启用）
      if (this.dynamicManager && options.enableDynamicSwitch !== false) {
        this.dynamicManager.initializeRoutingState(
          request.id,
          validRoutes[0],
          validRoutes.slice(1),
          'balanced'
        );
      }

      // 开始性能监控（如果启用）
      if (this.performanceMonitor) {
        await this.performanceMonitor.startMonitoring(validRoutes[0]);
      }

      // 缓存路由
      if (this.routeCache) {
        this.routeCache.set(cacheKey, validRoutes[0]);
      }

      const processingTime = Date.now() - startTime;
      console.log(`路由计算完成，处理时间: ${processingTime}ms`);

      return {
        success: true,
        primaryRoute: validRoutes[0],
        alternativeRoutes: validRoutes.slice(1),
        decision,
        processingTime
      };

    } catch (error) {
      console.error('处理支付请求失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误',
        processingTime: Date.now() - startTime
      };
    }
  }

  /**
   * 监控路由性能并可能切换路由
   */
  async monitorAndOptimizeRoute(requestId: string): Promise<RoutePath | null> {
    if (!this.dynamicManager) {
      return null;
    }

    try {
      return await this.dynamicManager.monitorAndSwitch(requestId);
    } catch (error) {
      console.error('动态路由切换失败:', error);
      return null;
    }
  }

  /**
   * 更新路由性能指标
   */
  async updateRouteMetrics(
    routeId: string,
    transactionData: {
      success: boolean;
      latency: number;
      fee: number;
      confirmationTime: number;
    }
  ): Promise<void> {
    if (this.performanceMonitor) {
      await this.performanceMonitor.updateMetrics(routeId, {
        routeId,
        timestamp: new Date(),
        latency: transactionData.latency,
        throughput: 0, // 将在监控器中计算
        successRate: transactionData.success ? 1 : 0,
        errorRate: transactionData.success ? 0 : 1,
        averageFee: transactionData.fee,
        totalTransactions: 1,
        failedTransactions: transactionData.success ? 0 : 1,
        averageConfirmationTime: transactionData.confirmationTime
      });
    }
  }

  /**
   * 获取监控仪表板
   */
  async getMonitoringDashboard(): Promise<MonitoringDashboard | null> {
    if (!this.performanceMonitor) {
      return null;
    }

    try {
      return await this.performanceMonitor.getDashboard();
    } catch (error) {
      console.error('获取监控仪表板失败:', error);
      return null;
    }
  }

  /**
   * 获取路由统计信息
   */
  getRoutingStatistics(): {
    cacheStats?: any;
    configVersion?: string;
    initialized: boolean;
  } {
    const stats: any = {
      initialized: this.isInitialized
    };

    if (this.routeCache) {
      stats.cacheStats = this.routeCache.getStats();
    }

    if (this.configManager) {
      const history = this.configManager.getConfigHistory(1);
      if (history.length > 0) {
        stats.configVersion = history[0].version;
      }
    }

    return stats;
  }

  /**
   * 清理路由状态
   */
  cleanupRoutingState(requestId: string): void {
    if (this.dynamicManager) {
      this.dynamicManager.cleanupRoutingState(requestId);
    }

    if (this.performanceMonitor) {
      this.performanceMonitor.stopMonitoring(requestId);
    }
  }

  /**
   * 更新配置
   */
  async updateConfiguration(
    updates: Partial<RoutingConfig>,
    author: string = 'system',
    comment: string = ''
  ): Promise<boolean> {
    try {
      const validation = await this.configManager.updateConfig(updates, author, comment);
      return validation.valid;
    } catch (error) {
      console.error('更新配置失败:', error);
      return false;
    }
  }

  /**
   * 获取配置
   */
  getConfiguration(): RoutingConfig {
    return this.configManager.getConfig();
  }

  /**
   * 导出配置
   */
  exportConfiguration(format: 'json' | 'yaml' = 'json'): string {
    return this.configManager.exportConfig(format);
  }

  /**
   * 导入配置
   */
  async importConfiguration(
    configData: string,
    format: 'json' | 'yaml' = 'json',
    author: string = 'import'
  ): Promise<boolean> {
    try {
      const validation = await this.configManager.importConfig(configData, format, author);
      return validation.valid;
    } catch (error) {
      console.error('导入配置失败:', error);
      return false;
    }
  }

  /**
   * 生成缓存键
   */
  private generateCacheKey(request: PaymentRequest, options: any): string {
    const keyData = {
      source: request.sourceChain,
      destination: request.destinationChain,
      amount: request.amount,
      currency: request.currency,
      algorithm: options.algorithm || 'default',
      optimization: options.optimization || 'none'
    };
    return `route_${Buffer.from(JSON.stringify(keyData)).toString('base64')}`;
  }

  /**
   * 计算路由置信度
   */
  private calculateConfidence(route: RoutePath): number {
    // 基于多个因素计算置信度
    const reliabilityWeight = 0.4;
    const costWeight = 0.3;
    const timeWeight = 0.2;
    const successRateWeight = 0.1;

    const reliabilityScore = 1 - route.riskScore;
    const costScore = 1 / Math.max(route.totalCost, 0.01);
    const timeScore = 1 / Math.max(route.estimatedTime, 1);
    const successRateScore = route.successProbability;

    const confidence = 
      reliabilityScore * reliabilityWeight +
      costScore * costWeight +
      timeScore * timeWeight +
      successRateScore * successRateWeight;

    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * 生成决策推理
   */
  private generateReasoning(route: RoutePath): string[] {
    const reasoning: string[] = [];

    if (route.successProbability > 0.95) {
      reasoning.push('高成功率路由');
    }

    if (route.totalCost < 0.01) {
      reasoning.push('低成本路由');
    }

    if (route.estimatedTime < 500) {
      reasoning.push('快速确认路由');
    }

    if (route.nodes.length <= 2) {
      reasoning.push('简单直连路径');
    }

    if (route.riskScore < 0.05) {
      reasoning.push('低风险路径');
    }

    return reasoning.length > 0 ? reasoning : ['默认最优路径'];
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks: {
      initialization: boolean;
      configuration: boolean;
      algorithms: boolean;
      monitoring: boolean;
    };
    details: any;
  }> {
    const checks = {
      initialization: this.isInitialized,
      configuration: true,
      algorithms: true,
      monitoring: this.performanceMonitor !== null
    };

    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    
    if (!checks.initialization) {
      status = 'unhealthy';
    } else if (!checks.configuration || !checks.algorithms) {
      status = 'degraded';
    }

    const details = {
      routingEngine: !!this.routingEngine,
      pathOptimizer: !!this.pathOptimizer,
      dynamicManager: !!this.dynamicManager,
      performanceMonitor: !!this.performanceMonitor,
      configManager: !!this.configManager,
      routeCache: !!this.routeCache,
      cacheStats: this.routeCache?.getStats()
    };

    return {
      status,
      checks,
      details
    };
  }
}

// 导出所有主要组件
export {
  MultiChainRoutingEngine,
  CrossChainPathOptimizer,
  DynamicRoutingManager,
  PerformanceMonitor,
  StrategyEngine,
  RoutingPerformanceMonitor,
  RoutingConfigManager,
  RouteValidator,
  RouteAnalyzer,
  RouteOptimizer,
  RouteCache,
  RouteGenerator
};

// 导出类型
export type {
  ChainConfig,
  RouteNode,
  PaymentRequest,
  RoutePath,
  RoutingConfig,
  OptimizationParams,
  DynamicRoutingStrategy,
  MonitoringConfig,
  RoutingDecision,
  PerformanceMetrics,
  MonitoringDashboard
};
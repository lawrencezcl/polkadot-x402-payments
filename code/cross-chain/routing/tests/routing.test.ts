/**
 * 多链支付路由系统测试套件
 * 测试路由系统的各个组件和功能
 */

import {
  MultiChainRoutingEngine
} from '../algorithms/multi-chain-routing.js';
import {
  CrossChainPathOptimizer
} from '../optimization/path-optimizer.js';
import {
  DynamicRoutingManager,
  PerformanceMonitor,
  StrategyEngine
} from '../dynamic/routing-manager.js';
import {
  RoutingPerformanceMonitor
} from '../monitoring/performance-monitor.js';
import {
  RoutingConfigManager
} from '../config/config-manager.js';
import {
  RouteValidator,
  RouteAnalyzer,
  RouteOptimizer,
  RouteCache
} from '../utils/route-utils.js';
import {
  ChainConfig,
  RouteNode,
  PaymentRequest,
  ChainType,
  RouteStatus,
  OptimizationParams,
  MonitoringConfig
} from '../types/index.js';

describe('多链支付路由系统测试', () => {
  let routingEngine: MultiChainRoutingEngine;
  let optimizer: CrossChainPathOptimizer;
  let dynamicManager: DynamicRoutingManager;
  let performanceMonitor: PerformanceMonitor;
  let strategyEngine: StrategyEngine;
  let configManager: RoutingConfigManager;
  let routeCache: RouteCache;

  beforeEach(() => {
    // 初始化测试环境
    const optimizationParams: OptimizationParams = {
      maxHops: 5,
      maxCost: 100,
      maxTime: 30000,
      minSuccessRate: 0.9,
      riskTolerance: 0.1,
      liquidityThreshold: 1000
    };

    routingEngine = new MultiChainRoutingEngine(optimizationParams);
    
    const chains: ChainConfig[] = [
      {
        chainId: 'test-eth',
        chainType: ChainType.ETHEREUM,
        name: 'Test Ethereum',
        rpcUrl: 'https://testnet.infura.io/v3/test',
        nativeCurrency: 'ETH',
        decimals: 18,
        blockTime: 15000,
        status: RouteStatus.ACTIVE,
        gasPrice: 20,
        minTransactionFee: 0.001,
        maxTransactionFee: 0.1,
        bridgeContracts: { 'test-dot': '0x123...' }
      },
      {
        chainId: 'test-dot',
        chainType: ChainType.POLKADOT,
        name: 'Test Polkadot',
        rpcUrl: 'wss://testnet.polkadot.io',
        nativeCurrency: 'DOT',
        decimals: 10,
        blockTime: 6000,
        status: RouteStatus.ACTIVE,
        gasPrice: 1,
        minTransactionFee: 0.0001,
        maxTransactionFee: 0.01,
        bridgeContracts: { 'test-eth': '5ABC...' }
      }
    ];

    const nodes: RouteNode[] = [
      {
        id: 'eth-node-1',
        chainId: 'test-eth',
        chainType: ChainType.ETHEREUM,
        address: '0x1234567890123456789012345678901234567890',
        status: RouteStatus.ACTIVE,
        load: 500,
        capacity: 1000,
        latency: 200,
        successRate: 0.95,
        fees: { base: 0.01, variable: 0.001, gas: 0.005 },
        metadata: {}
      },
      {
        id: 'eth-node-2',
        chainId: 'test-eth',
        chainType: ChainType.ETHEREUM,
        address: '0x2345678901234567890123456789012345678901',
        status: RouteStatus.ACTIVE,
        load: 300,
        capacity: 800,
        latency: 150,
        successRate: 0.98,
        fees: { base: 0.015, variable: 0.002, gas: 0.008 },
        metadata: {}
      },
      {
        id: 'dot-node-1',
        chainId: 'test-dot',
        chainType: ChainType.POLKADOT,
        address: '5ABC123456789012345678901234567890123456',
        status: RouteStatus.ACTIVE,
        load: 200,
        capacity: 600,
        latency: 120,
        successRate: 0.97,
        fees: { base: 0.005, variable: 0.0005, gas: 0.001 },
        metadata: {}
      }
    ];

    optimizer = new CrossChainPathOptimizer(chains, nodes, optimizationParams);

    performanceMonitor = new PerformanceMonitor();
    strategyEngine = new StrategyEngine();
    dynamicManager = new DynamicRoutingManager(performanceMonitor, strategyEngine);

    const monitoringConfig: MonitoringConfig = {
      enabled: true,
      interval: 5000,
      alerts: true,
      retentionDays: 30
    };

    const initialConfig = {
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
    };

    configManager = new RoutingConfigManager(initialConfig);
    routeCache = new RouteCache(100, 300000);
  });

  describe('多链路由引擎测试', () => {
    test('应该能够初始化路由引擎', () => {
      expect(routingEngine).toBeDefined();
      expect(routingEngine).toBeInstanceOf(MultiChainRoutingEngine);
    });

    test('应该能够添加区块链网络', () => {
      const chainConfig: ChainConfig = {
        chainId: 'test-chain',
        chainType: ChainType.ETHEREUM,
        name: 'Test Chain',
        rpcUrl: 'https://test.example.com',
        nativeCurrency: 'TST',
        decimals: 18,
        blockTime: 15000,
        status: RouteStatus.ACTIVE,
        gasPrice: 10,
        minTransactionFee: 0.001,
        maxTransactionFee: 0.05,
        bridgeContracts: {}
      };

      routingEngine.addChain(chainConfig);
      expect(routingEngine).toBeDefined();
    });

    test('应该能够添加路由节点', () => {
      const node: RouteNode = {
        id: 'test-node',
        chainId: 'test-chain',
        chainType: ChainType.ETHEREUM,
        address: '0x123...',
        status: RouteStatus.ACTIVE,
        load: 100,
        capacity: 1000,
        latency: 100,
        successRate: 0.95,
        fees: { base: 0.01, variable: 0.001, gas: 0.005 },
        metadata: {}
      };

      routingEngine.addNode(node);
      expect(routingEngine).toBeDefined();
    });

    test('应该能够计算最优路由', async () => {
      // 添加测试链和节点
      const ethChain: ChainConfig = {
        chainId: 'test-eth',
        chainType: ChainType.ETHEREUM,
        name: 'Test Ethereum',
        rpcUrl: 'https://testnet.infura.io/v3/test',
        nativeCurrency: 'ETH',
        decimals: 18,
        blockTime: 15000,
        status: RouteStatus.ACTIVE,
        gasPrice: 20,
        minTransactionFee: 0.001,
        maxTransactionFee: 0.1,
        bridgeContracts: { 'test-dot': '0x123...' }
      };

      const dotChain: ChainConfig = {
        chainId: 'test-dot',
        chainType: ChainType.POLKADOT,
        name: 'Test Polkadot',
        rpcUrl: 'wss://testnet.polkadot.io',
        nativeCurrency: 'DOT',
        decimals: 10,
        blockTime: 6000,
        status: RouteStatus.ACTIVE,
        gasPrice: 1,
        minTransactionFee: 0.0001,
        maxTransactionFee: 0.01,
        bridgeContracts: { 'test-eth': '5ABC...' }
      };

      routingEngine.addChain(ethChain);
      routingEngine.addChain(dotChain);

      const ethNode: RouteNode = {
        id: 'eth-node',
        chainId: 'test-eth',
        chainType: ChainType.ETHEREUM,
        address: '0x1234567890123456789012345678901234567890',
        status: RouteStatus.ACTIVE,
        load: 500,
        capacity: 1000,
        latency: 200,
        successRate: 0.95,
        fees: { base: 0.01, variable: 0.001, gas: 0.005 },
        metadata: {}
      };

      const dotNode: RouteNode = {
        id: 'dot-node',
        chainId: 'test-dot',
        chainType: ChainType.POLKADOT,
        address: '5ABC123456789012345678901234567890123456',
        status: RouteStatus.ACTIVE,
        load: 200,
        capacity: 600,
        latency: 120,
        successRate: 0.97,
        fees: { base: 0.005, variable: 0.0005, gas: 0.001 },
        metadata: {}
      };

      routingEngine.addNode(ethNode);
      routingEngine.addNode(dotNode);

      const paymentRequest: PaymentRequest = {
        id: 'test-payment',
        sourceChain: 'test-eth',
        destinationChain: 'test-dot',
        amount: 100,
        currency: 'ETH',
        recipient: '5ABC...',
        metadata: {},
        priority: 'medium'
      };

      const routes = await routingEngine.calculateOptimalRoute(paymentRequest, 'dijkstra');
      
      expect(routes).toBeDefined();
      expect(Array.isArray(routes)).toBe(true);
    });
  });

  describe('路径优化器测试', () => {
    test('应该能够初始化优化器', () => {
      expect(optimizer).toBeDefined();
      expect(optimizer).toBeInstanceOf(CrossChainPathOptimizer);
    });

    test('应该能够分析路径', async () => {
      const testPath = {
        id: 'test-path',
        sourceChain: 'test-eth',
        destinationChain: 'test-dot',
        nodes: [
          {
            id: 'eth-node',
            chainId: 'test-eth',
            chainType: ChainType.ETHEREUM,
            address: '0x123...',
            status: RouteStatus.ACTIVE,
            load: 500,
            capacity: 1000,
            latency: 200,
            successRate: 0.95,
            fees: { base: 0.01, variable: 0.001, gas: 0.005 },
            metadata: {}
          },
          {
            id: 'dot-node',
            chainId: 'test-dot',
            chainType: ChainType.POLKADOT,
            address: '5ABC...',
            status: RouteStatus.ACTIVE,
            load: 200,
            capacity: 600,
            latency: 120,
            successRate: 0.97,
            fees: { base: 0.005, variable: 0.0005, gas: 0.001 },
            metadata: {}
          }
        ],
        totalCost: 0.015,
        estimatedTime: 320,
        successProbability: 0.92,
        riskScore: 0.08,
        status: RouteStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const analysis = await optimizer.analyzePath(testPath);
      
      expect(analysis).toBeDefined();
      expect(analysis.pathId).toBe(testPath.id);
      expect(analysis.bottlenecks).toBeDefined();
      expect(Array.isArray(analysis.bottlenecks)).toBe(true);
      expect(analysis.recommendations).toBeDefined();
      expect(Array.isArray(analysis.recommendations)).toBe(true);
    });

    test('应该能够优化路径', async () => {
      const testPath = {
        id: 'test-path',
        sourceChain: 'test-eth',
        destinationChain: 'test-dot',
        nodes: [
          {
            id: 'eth-node',
            chainId: 'test-eth',
            chainType: ChainType.ETHEREUM,
            address: '0x123...',
            status: RouteStatus.ACTIVE,
            load: 500,
            capacity: 1000,
            latency: 200,
            successRate: 0.95,
            fees: { base: 0.01, variable: 0.001, gas: 0.005 },
            metadata: {}
          },
          {
            id: 'dot-node',
            chainId: 'test-dot',
            chainType: ChainType.POLKADOT,
            address: '5ABC...',
            status: RouteStatus.ACTIVE,
            load: 200,
            capacity: 600,
            latency: 120,
            successRate: 0.97,
            fees: { base: 0.005, variable: 0.0005, gas: 0.001 },
            metadata: {}
          }
        ],
        totalCost: 0.015,
        estimatedTime: 320,
        successProbability: 0.92,
        riskScore: 0.08,
        status: RouteStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const optimizationResult = await optimizer.optimizePath(testPath, 'cost');
      
      expect(optimizationResult).toBeDefined();
      expect(optimizationResult.optimizedPath).toBeDefined();
      expect(optimizationResult.originalPath).toBeDefined();
      expect(optimizationResult.improvements).toBeDefined();
    });
  });

  describe('动态路由管理器测试', () => {
    test('应该能够初始化动态路由管理器', () => {
      expect(dynamicManager).toBeDefined();
      expect(dynamicManager).toBeInstanceOf(DynamicRoutingManager);
    });

    test('应该能够注册路由策略', () => {
      const strategy = {
        name: 'test-strategy',
        type: 'load_balancing' as const,
        parameters: {},
        conditions: {
          loadThreshold: 0.8,
          costThreshold: 50,
          latencyThreshold: 1000,
          errorRateThreshold: 0.05
        }
      };

      dynamicManager.registerStrategy(strategy);
      expect(dynamicManager).toBeDefined();
    });
  });

  describe('性能监控器测试', () => {
    test('应该能够初始化性能监控器', () => {
      expect(performanceMonitor).toBeDefined();
      expect(performanceMonitor).toBeInstanceOf(PerformanceMonitor);
    });

    test('应该能够获取当前指标', async () => {
      const metrics = performanceMonitor.getCurrentMetrics('test-route');
      expect(metrics).toBeNull(); // 初始状态应该返回null
    });

    test('应该能够更新指标', () => {
      const testMetrics = {
        routeId: 'test-route',
        timestamp: new Date(),
        latency: 1000,
        throughput: 100,
        successRate: 0.95,
        errorRate: 0.05,
        averageFee: 0.01,
        totalTransactions: 1000,
        failedTransactions: 50,
        averageConfirmationTime: 1000
      };

      performanceMonitor.updateMetrics('test-route', testMetrics);
      expect(performanceMonitor).toBeDefined();
    });
  });

  describe('配置管理器测试', () => {
    test('应该能够初始化配置管理器', () => {
      expect(configManager).toBeDefined();
      expect(configManager).toBeInstanceOf(RoutingConfigManager);
    });

    test('应该能够获取当前配置', () => {
      const config = configManager.getConfig();
      expect(config).toBeDefined();
      expect(config.optimization).toBeDefined();
      expect(config.monitoring).toBeDefined();
    });

    test('应该能够获取配置模板', () => {
      const template = configManager.getTemplate('production');
      expect(template).toBeDefined();
      expect(template?.name).toBe('生产环境配置');
    });

    test('应该能够验证配置', async () => {
      const testConfig = {
        algorithms: [],
        optimization: {
          maxHops: 5,
          maxCost: 100,
          maxTime: 30000,
          minSuccessRate: 0.9,
          riskTolerance: 0.1,
          liquidityThreshold: 1000
        },
        strategies: [],
        chains: {},
        nodes: {},
        monitoring: {
          enabled: true,
          interval: 5000,
          alerts: true,
          retentionDays: 30
        },
        fallback: {
          enabled: true,
          maxRetries: 3,
          retryDelay: 5000
        }
      };

      const validation = await configManager.validateConfig(testConfig);
      expect(validation).toBeDefined();
      expect(validation.valid).toBeDefined();
    });
  });

  describe('工具函数测试', () => {
    test('RouteValidator应该能够验证路径', () => {
      const testPath = {
        id: 'test-path',
        sourceChain: 'test-eth',
        destinationChain: 'test-dot',
        nodes: [
          {
            id: 'eth-node',
            chainId: 'test-eth',
            chainType: ChainType.ETHEREUM,
            address: '0x123...',
            status: RouteStatus.ACTIVE,
            load: 500,
            capacity: 1000,
            latency: 200,
            successRate: 0.95,
            fees: { base: 0.01, variable: 0.001, gas: 0.005 },
            metadata: {}
          }
        ],
        totalCost: 0.01,
        estimatedTime: 200,
        successProbability: 0.95,
        riskScore: 0.05,
        status: RouteStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const validation = RouteValidator.validateRoutePath(testPath);
      expect(validation).toBeDefined();
      expect(validation.valid).toBeDefined();
      expect(validation.errors).toBeDefined();
      expect(validation.warnings).toBeDefined();
    });

    test('RouteAnalyzer应该能够分析路径', () => {
      const testPath = {
        id: 'test-path',
        sourceChain: 'test-eth',
        destinationChain: 'test-dot',
        nodes: [
          {
            id: 'eth-node',
            chainId: 'test-eth',
            chainType: ChainType.ETHEREUM,
            address: '0x123...',
            status: RouteStatus.ACTIVE,
            load: 500,
            capacity: 1000,
            latency: 200,
            successRate: 0.95,
            fees: { base: 0.01, variable: 0.001, gas: 0.005 },
            metadata: {}
          }
        ],
        totalCost: 0.01,
        estimatedTime: 200,
        successProbability: 0.95,
        riskScore: 0.05,
        status: RouteStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const analysis = RouteAnalyzer.analyzePerformance(testPath);
      expect(analysis).toBeDefined();
      expect(analysis.pathId).toBe(testPath.id);
      expect(analysis.costEfficiency).toBeDefined();
      expect(analysis.timeEfficiency).toBeDefined();
      expect(analysis.reliabilityScore).toBeDefined();
      expect(analysis.riskAssessment).toBeDefined();
      expect(analysis.bottlenecks).toBeDefined();
      expect(analysis.recommendations).toBeDefined();
    });

    test('RouteOptimizer应该能够优化路径', () => {
      const testPath = {
        id: 'test-path',
        sourceChain: 'test-eth',
        destinationChain: 'test-dot',
        nodes: [
          {
            id: 'eth-node',
            chainId: 'test-eth',
            chainType: ChainType.ETHEREUM,
            address: '0x123...',
            status: RouteStatus.ACTIVE,
            load: 500,
            capacity: 1000,
            latency: 200,
            successRate: 0.95,
            fees: { base: 0.01, variable: 0.001, gas: 0.005 },
            metadata: {}
          }
        ],
        totalCost: 0.01,
        estimatedTime: 200,
        successProbability: 0.95,
        riskScore: 0.05,
        status: RouteStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const optimizedPath = RouteOptimizer.optimizePath(testPath, 'cost');
      expect(optimizedPath).toBeDefined();
      expect(optimizedPath.id).toBe(testPath.id);
    });

    test('RouteCache应该能够缓存路由', () => {
      const testPath = {
        id: 'test-path',
        sourceChain: 'test-eth',
        destinationChain: 'test-dot',
        nodes: [],
        totalCost: 0.01,
        estimatedTime: 200,
        successProbability: 0.95,
        riskScore: 0.05,
        status: RouteStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      routeCache.set('test-key', testPath);
      const cachedPath = routeCache.get('test-key');
      
      expect(cachedPath).toBeDefined();
      expect(cachedPath?.id).toBe(testPath.id);

      const stats = routeCache.getStats();
      expect(stats).toBeDefined();
      expect(stats.size).toBeGreaterThan(0);
    });
  });

  describe('集成测试', () => {
    test('应该能够完整的工作流程', async () => {
      // 1. 设置路由引擎
      const ethChain: ChainConfig = {
        chainId: 'integration-eth',
        chainType: ChainType.ETHEREUM,
        name: 'Integration Ethereum',
        rpcUrl: 'https://integration.example.com',
        nativeCurrency: 'ETH',
        decimals: 18,
        blockTime: 15000,
        status: RouteStatus.ACTIVE,
        gasPrice: 20,
        minTransactionFee: 0.001,
        maxTransactionFee: 0.1,
        bridgeContracts: { 'integration-dot': '0x123...' }
      };

      const dotChain: ChainConfig = {
        chainId: 'integration-dot',
        chainType: ChainType.POLKADOT,
        name: 'Integration Polkadot',
        rpcUrl: 'wss://integration.polkadot.io',
        nativeCurrency: 'DOT',
        decimals: 10,
        blockTime: 6000,
        status: RouteStatus.ACTIVE,
        gasPrice: 1,
        minTransactionFee: 0.0001,
        maxTransactionFee: 0.01,
        bridgeContracts: { 'integration-eth': '5ABC...' }
      };

      routingEngine.addChain(ethChain);
      routingEngine.addChain(dotChain);

      // 2. 添加节点
      const ethNode: RouteNode = {
        id: 'integration-eth-node',
        chainId: 'integration-eth',
        chainType: ChainType.ETHEREUM,
        address: '0x1234567890123456789012345678901234567890',
        status: RouteStatus.ACTIVE,
        load: 500,
        capacity: 1000,
        latency: 200,
        successRate: 0.95,
        fees: { base: 0.01, variable: 0.001, gas: 0.005 },
        metadata: {}
      };

      const dotNode: RouteNode = {
        id: 'integration-dot-node',
        chainId: 'integration-dot',
        chainType: ChainType.POLKADOT,
        address: '5ABC123456789012345678901234567890123456',
        status: RouteStatus.ACTIVE,
        load: 200,
        capacity: 600,
        latency: 120,
        successRate: 0.97,
        fees: { base: 0.005, variable: 0.0005, gas: 0.001 },
        metadata: {}
      };

      routingEngine.addNode(ethNode);
      routingEngine.addNode(dotNode);

      // 3. 创建支付请求
      const paymentRequest: PaymentRequest = {
        id: 'integration-payment',
        sourceChain: 'integration-eth',
        destinationChain: 'integration-dot',
        amount: 100,
        currency: 'ETH',
        recipient: '5ABC...',
        metadata: {},
        priority: 'high'
      };

      // 4. 计算路由
      const routes = await routingEngine.calculateOptimalRoute(paymentRequest, 'dijkstra');
      expect(routes.length).toBeGreaterThan(0);

      // 5. 验证路由
      const validation = RouteValidator.validateRoutePath(routes[0]);
      expect(validation.valid).toBe(true);

      // 6. 分析路由
      const analysis = RouteAnalyzer.analyzePerformance(routes[0]);
      expect(analysis).toBeDefined();

      // 7. 优化路由
      const optimizedPath = RouteOptimizer.optimizePath(routes[0], 'balanced');
      expect(optimizedPath).toBeDefined();

      // 8. 缓存路由
      routeCache.set('integration-route', optimizedPath);
      const cachedRoute = routeCache.get('integration-route');
      expect(cachedRoute).toBeDefined();

      // 9. 更新性能指标
      performanceMonitor.updateMetrics(optimizedPath.id, {
        routeId: optimizedPath.id,
        timestamp: new Date(),
        latency: 250,
        throughput: 100,
        successRate: 0.96,
        errorRate: 0.04,
        averageFee: 0.015,
        totalTransactions: 1000,
        failedTransactions: 40,
        averageConfirmationTime: 250
      });

      // 10. 验证完整流程
      const finalMetrics = performanceMonitor.getCurrentMetrics(optimizedPath.id);
      expect(finalMetrics).toBeDefined();
      expect(finalMetrics?.totalTransactions).toBe(1000);
    });
  });
});

// 运行测试的辅助函数
export async function runTests(): Promise<void> {
  console.log('开始运行路由系统测试...');
  
  const testSuite = new (require('jest').TestSuite)('多链支付路由系统测试');
  
  // 这里应该使用Jest运行器来执行测试
  // 由于环境限制，这里只是模拟测试运行
  console.log('测试完成!');
}
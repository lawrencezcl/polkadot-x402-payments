/**
 * 多链支付路由系统示例
 * 展示如何使用路由系统的各个组件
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
  RouteTester,
  RouteGenerator
} from '../utils/route-utils.js';
import {
  ChainConfig,
  RouteNode,
  PaymentRequest,
  ChainType,
  RouteStatus,
  OptimizationParams,
  DynamicRoutingStrategy,
  MonitoringConfig
} from '../types/index.js';

/**
 * 示例1: 基本路由系统使用
 */
export async function basicRoutingExample(): Promise<void> {
  console.log('=== 基本路由系统示例 ===');

  // 1. 创建优化参数
  const optimizationParams: OptimizationParams = {
    maxHops: 5,
    maxCost: 100,
    maxTime: 30000,
    minSuccessRate: 0.9,
    riskTolerance: 0.1,
    liquidityThreshold: 1000
  };

  // 2. 初始化路由引擎
  const routingEngine = new MultiChainRoutingEngine(optimizationParams);

  // 3. 添加区块链网络
  const ethereumConfig: ChainConfig = {
    chainId: 'ethereum-mainnet',
    chainType: ChainType.ETHEREUM,
    name: 'Ethereum Mainnet',
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_API_KEY',
    nativeCurrency: 'ETH',
    decimals: 18,
    blockTime: 15000,
    status: RouteStatus.ACTIVE,
    gasPrice: 20,
    minTransactionFee: 0.001,
    maxTransactionFee: 0.1,
    bridgeContracts: {
      'polkadot-mainnet': '0x1234567890123456789012345678901234567890'
    }
  };

  const polkadotConfig: ChainConfig = {
    chainId: 'polkadot-mainnet',
    chainType: ChainType.POLKADOT,
    name: 'Polkadot Mainnet',
    rpcUrl: 'wss://rpc.polkadot.io',
    nativeCurrency: 'DOT',
    decimals: 10,
    blockTime: 6000,
    status: RouteStatus.ACTIVE,
    gasPrice: 1,
    minTransactionFee: 0.0001,
    maxTransactionFee: 0.01,
    bridgeContracts: {
      'ethereum-mainnet': '5ABC123...'
    }
  };

  routingEngine.addChain(ethereumConfig);
  routingEngine.addChain(polkadotConfig);

  // 4. 添加路由节点
  const ethNode1: RouteNode = {
    id: 'eth-node-1',
    chainId: 'ethereum-mainnet',
    chainType: ChainType.ETHEREUM,
    address: '0x1234567890123456789012345678901234567890',
    status: RouteStatus.ACTIVE,
    load: 500,
    capacity: 1000,
    latency: 200,
    successRate: 0.95,
    fees: {
      base: 0.01,
      variable: 0.001,
      gas: 0.005
    },
    metadata: {}
  };

  const dotNode1: RouteNode = {
    id: 'dot-node-1',
    chainId: 'polkadot-mainnet',
    chainType: ChainType.POLKADOT,
    address: '5ABC123...',
    status: RouteStatus.ACTIVE,
    load: 300,
    capacity: 800,
    latency: 150,
    successRate: 0.98,
    fees: {
      base: 0.005,
      variable: 0.0005,
      gas: 0.001
    },
    metadata: {}
  };

  routingEngine.addNode(ethNode1);
  routingEngine.addNode(dotNode1);

  // 5. 创建支付请求
  const paymentRequest: PaymentRequest = {
    id: 'payment-001',
    sourceChain: 'ethereum-mainnet',
    destinationChain: 'polkadot-mainnet',
    amount: 100,
    currency: 'ETH',
    recipient: '5XYZ789...',
    metadata: {
      priority: 'high',
      memo: 'Cross-chain payment example'
    },
    priority: 'high',
    maxFee: 0.05,
    deadline: new Date(Date.now() + 3600000) // 1小时后
  };

  // 6. 计算最优路由
  try {
    const optimalRoutes = await routingEngine.calculateOptimalRoute(paymentRequest, 'dijkstra');
    
    console.log(`找到 ${optimalRoutes.length} 条最优路由:`);
    optimalRoutes.forEach((route, index) => {
      console.log(`路由 ${index + 1}:`);
      console.log(`  总成本: ${route.totalCost.toFixed(4)}`);
      console.log(`  预计时间: ${route.estimatedTime}ms`);
      console.log(`  成功率: ${(route.successProbability * 100).toFixed(2)}%`);
      console.log(`  风险评分: ${route.riskScore.toFixed(3)}`);
      console.log(`  路径: ${route.nodes.map(n => n.id).join(' -> ')}`);
    });

    // 7. 验证路由
    if (optimalRoutes.length > 0) {
      const validation = RouteValidator.validateRoutePath(optimalRoutes[0]);
      console.log(`路由验证结果: ${validation.valid ? '通过' : '失败'}`);
      if (!validation.valid) {
        console.log('验证错误:', validation.errors);
      }
      if (validation.warnings.length > 0) {
        console.log('验证警告:', validation.warnings);
      }
    }

  } catch (error) {
    console.error('路由计算失败:', error);
  }
}

/**
 * 示例2: 路径优化示例
 */
export async function pathOptimizationExample(): Promise<void> {
  console.log('\n=== 路径优化示例 ===');

  // 1. 创建链和节点配置
  const chains: ChainConfig[] = [
    {
      chainId: 'ethereum-mainnet',
      chainType: ChainType.ETHEREUM,
      name: 'Ethereum',
      rpcUrl: 'https://mainnet.infura.io/v3/YOUR_API_KEY',
      nativeCurrency: 'ETH',
      decimals: 18,
      blockTime: 15000,
      status: RouteStatus.ACTIVE,
      gasPrice: 20,
      minTransactionFee: 0.001,
      maxTransactionFee: 0.1,
      bridgeContracts: {}
    },
    {
      chainId: 'bsc-mainnet',
      chainType: ChainType.BSC,
      name: 'Binance Smart Chain',
      rpcUrl: 'https://bsc-dataseed.binance.org',
      nativeCurrency: 'BNB',
      decimals: 18,
      blockTime: 3000,
      status: RouteStatus.ACTIVE,
      gasPrice: 5,
      minTransactionFee: 0.0001,
      maxTransactionFee: 0.01,
      bridgeContracts: {}
    }
  ];

  const nodes: RouteNode[] = [
    {
      id: 'eth-fast',
      chainId: 'ethereum-mainnet',
      chainType: ChainType.ETHEREUM,
      address: '0x123...',
      status: RouteStatus.ACTIVE,
      load: 200,
      capacity: 1000,
      latency: 100,
      successRate: 0.98,
      fees: { base: 0.02, variable: 0.002, gas: 0.01 },
      metadata: {}
    },
    {
      id: 'eth-cheap',
      chainId: 'ethereum-mainnet',
      chainType: ChainType.ETHEREUM,
      address: '0x456...',
      status: RouteStatus.ACTIVE,
      load: 800,
      capacity: 1000,
      latency: 300,
      successRate: 0.92,
      fees: { base: 0.005, variable: 0.001, gas: 0.003 },
      metadata: {}
    },
    {
      id: 'bsc-fast',
      chainId: 'bsc-mainnet',
      chainType: ChainType.BSC,
      address: '0x789...',
      status: RouteStatus.ACTIVE,
      load: 150,
      capacity: 800,
      latency: 80,
      successRate: 0.99,
      fees: { base: 0.001, variable: 0.0001, gas: 0.0005 },
      metadata: {}
    }
  ];

  // 2. 创建优化器
  const optimizationParams: OptimizationParams = {
    maxHops: 5,
    maxCost: 50,
    maxTime: 20000,
    minSuccessRate: 0.9,
    riskTolerance: 0.15,
    liquidityThreshold: 500
  };

  const optimizer = new CrossChainPathOptimizer(chains, nodes, optimizationParams);

  // 3. 创建测试路径
  const testPath = {
    id: 'test-path',
    sourceChain: 'ethereum-mainnet',
    destinationChain: 'bsc-mainnet',
    nodes: [nodes[0], nodes[2]], // 高成本快路径
    totalCost: 0.023,
    estimatedTime: 180,
    successProbability: 0.97,
    riskScore: 0.03,
    status: RouteStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  // 4. 分析当前路径
  console.log('分析原始路径...');
  const analysis = await optimizer.analyzePath(testPath);
  console.log(`成本效率: ${analysis.bottlenecks.length}`);
  console.log(`瓶颈数量: ${analysis.bottlenecks.length}`);
  console.log(`建议数量: ${analysis.recommendations.length}`);

  // 5. 获取优化建议
  console.log('\n获取优化建议...');
  const suggestions = await optimizer.suggestOptimizations(testPath);
  console.log(`找到 ${suggestions.length} 个优化建议:`);
  
  suggestions.slice(0, 3).forEach((suggestion, index) => {
    console.log(`建议 ${index + 1}: ${suggestion.description}`);
    console.log(`  预期改进: ${(suggestion.expectedImprovement * 100).toFixed(2)}%`);
    console.log(`  风险等级: ${suggestion.risk}`);
  });

  // 6. 执行优化
  console.log('\n执行路径优化...');
  const optimizationResult = await optimizer.optimizePath(testPath, 'cost');
  
  console.log('优化结果:');
  console.log(`  原始成本: ${testPath.totalCost.toFixed(4)}`);
  console.log(`  优化成本: ${optimizationResult.optimizedPath.totalCost.toFixed(4)}`);
  console.log(`  成本减少: ${(optimizationResult.improvements.costReduction * 100).toFixed(2)}%`);
  console.log(`  时间减少: ${(optimizationResult.improvements.timeReduction * 100).toFixed(2)}%`);
  console.log(`  可靠性提升: ${(optimizationResult.improvements.reliabilityImprovement * 100).toFixed(2)}%`);
}

/**
 * 示例3: 动态路由切换示例
 */
export async function dynamicRoutingExample(): Promise<void> {
  console.log('\n=== 动态路由切换示例 ===');

  // 1. 创建性能监控器
  const performanceMonitor = new PerformanceMonitor();
  
  // 2. 创建策略引擎
  const strategyEngine = new StrategyEngine();
  
  // 3. 创建动态路由管理器
  const dynamicManager = new DynamicRoutingManager(performanceMonitor, strategyEngine);

  // 4. 注册路由策略
  const loadBalancingStrategy: DynamicRoutingStrategy = {
    name: 'load_balancing',
    type: 'load_balancing',
    parameters: {
      weights: {
        cost: 0.3,
        time: 0.3,
        reliability: 0.4
      }
    },
    conditions: {
      loadThreshold: 0.8,
      costThreshold: 50,
      latencyThreshold: 1000,
      errorRateThreshold: 0.05
    }
  };

  const costOptimizationStrategy: DynamicRoutingStrategy = {
    name: 'cost_optimization',
    type: 'cost_optimization',
    parameters: {
      weights: {
        cost: 0.6,
        time: 0.2,
        reliability: 0.2
      }
    },
    conditions: {
      loadThreshold: 0.9,
      costThreshold: 30,
      latencyThreshold: 2000,
      errorRateThreshold: 0.1
    }
  };

  dynamicManager.registerStrategy(loadBalancingStrategy);
  dynamicManager.registerStrategy(costOptimizationStrategy);

  // 5. 创建测试路径
  const primaryPath = {
    id: 'primary-path',
    sourceChain: 'ethereum-mainnet',
    destinationChain: 'polkadot-mainnet',
    nodes: [
      {
        id: 'eth-primary',
        chainId: 'ethereum-mainnet',
        chainType: ChainType.ETHEREUM,
        address: '0x123...',
        status: RouteStatus.ACTIVE,
        load: 600,
        capacity: 1000,
        latency: 200,
        successRate: 0.95,
        fees: { base: 0.015, variable: 0.002, gas: 0.008 },
        metadata: {}
      }
    ],
    totalCost: 0.025,
    estimatedTime: 200,
    successProbability: 0.95,
    riskScore: 0.05,
    status: RouteStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const alternativePath = {
    id: 'alternative-path',
    sourceChain: 'ethereum-mainnet',
    destinationChain: 'polkadot-mainnet',
    nodes: [
      {
        id: 'eth-alternative',
        chainId: 'ethereum-mainnet',
        chainType: ChainType.ETHEREUM,
        address: '0x456...',
        status: RouteStatus.ACTIVE,
        load: 300,
        capacity: 1000,
        latency: 350,
        successRate: 0.92,
        fees: { base: 0.008, variable: 0.001, gas: 0.004 },
        metadata: {}
      }
    ],
    totalCost: 0.013,
    estimatedTime: 350,
    successProbability: 0.92,
    riskScore: 0.08,
    status: RouteStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  // 6. 初始化路由状态
  const requestId = 'dynamic-request-001';
  dynamicManager.initializeRoutingState(
    requestId,
    primaryPath,
    [alternativePath],
    'load_balancing'
  );

  console.log('动态路由管理器已初始化');
  console.log(`当前路径: ${primaryPath.id}`);
  console.log(`替代路径: ${alternativePath.id}`);

  // 7. 模拟性能监控和路由切换
  console.log('\n模拟性能监控...');
  
  // 模拟高负载情况
  performanceMonitor.updateMetrics(primaryPath.id, {
    routeId: primaryPath.id,
    timestamp: new Date(),
    latency: 2500, // 高延迟
    throughput: 50,
    successRate: 0.88,
    errorRate: 0.12, // 高错误率
    averageFee: 0.025,
    totalTransactions: 100,
    failedTransactions: 12,
    averageConfirmationTime: 2500
  });

  // 8. 检查是否需要切换
  const switchedPath = await dynamicManager.monitorAndSwitch(requestId);
  
  if (switchedPath) {
    console.log(`路由已切换到: ${switchedPath.id}`);
  } else {
    console.log('无需切换路由');
  }

  // 9. 获取切换统计
  const switchStats = dynamicManager.getSwitchStatistics(requestId);
  if (switchStats) {
    console.log('\n切换统计:');
    console.log(`  切换次数: ${switchStats.switchCount}`);
    console.log(`  最后切换: ${new Date(switchStats.lastSwitchTime).toLocaleString()}`);
    console.log(`  平均间隔: ${(switchStats.averageSwitchInterval / 1000).toFixed(1)}秒`);
  }
}

/**
 * 示例4: 性能监控示例
 */
export async function performanceMonitoringExample(): Promise<void> {
  console.log('\n=== 性能监控示例 ===');

  // 1. 创建监控配置
  const monitoringConfig: MonitoringConfig = {
    enabled: true,
    interval: 5000,
    alerts: true,
    retentionDays: 30
  };

  // 2. 创建性能监控器
  const monitor = new RoutingPerformanceMonitor(monitoringConfig);

  // 3. 创建测试路径
  const testPath = {
    id: 'monitoring-test-path',
    sourceChain: 'ethereum-mainnet',
    destinationChain: 'bsc-mainnet',
    nodes: [
      {
        id: 'eth-monitor',
        chainId: 'ethereum-mainnet',
        chainType: ChainType.ETHEREUM,
        address: '0x123...',
        status: RouteStatus.ACTIVE,
        load: 400,
        capacity: 1000,
        latency: 180,
        successRate: 0.96,
        fees: { base: 0.012, variable: 0.001, gas: 0.006 },
        metadata: {}
      },
      {
        id: 'bsc-monitor',
        chainId: 'bsc-mainnet',
        chainType: ChainType.BSC,
        address: '0x456...',
        status: RouteStatus.ACTIVE,
        load: 250,
        capacity: 800,
        latency: 120,
        successRate: 0.98,
        fees: { base: 0.002, variable: 0.0002, gas: 0.001 },
        metadata: {}
      }
    ],
    totalCost: 0.014,
    estimatedTime: 300,
    successProbability: 0.94,
    riskScore: 0.06,
    status: RouteStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  // 4. 开始监控
  await monitor.startMonitoring(testPath);
  console.log('开始监控路径:', testPath.id);

  // 5. 模拟交易数据
  console.log('\n模拟交易数据...');
  for (let i = 0; i < 10; i++) {
    await new Promise(resolve => setTimeout(resolve, 1000)); // 等待1秒
    
    const success = Math.random() > 0.1; // 90% 成功率
    const transactionData = {
      success,
      latency: 200 + Math.random() * 100,
      fee: 0.014 + Math.random() * 0.002,
      confirmationTime: 300 + Math.random() * 50,
      timestamp: new Date()
    };

    await monitor.updateMetrics(testPath.id, transactionData);
    
    console.log(`交易 ${i + 1}: ${success ? '成功' : '失败'}, 延迟: ${transactionData.latency.toFixed(0)}ms`);
  }

  // 6. 获取实时指标
  const realTimeMetrics = monitor.getRealTimeMetrics(testPath.id);
  if (realTimeMetrics) {
    console.log('\n实时指标:');
    console.log(`  延迟: ${realTimeMetrics.latency.toFixed(0)}ms`);
    console.log(`  成功率: ${(realTimeMetrics.successRate * 100).toFixed(2)}%`);
    console.log(`  错误率: ${(realTimeMetrics.errorRate * 100).toFixed(2)}%`);
    console.log(`  平均费用: ${realTimeMetrics.averageFee.toFixed(4)}`);
    console.log(`  总交易数: ${realTimeMetrics.totalTransactions}`);
  }

  // 7. 获取监控仪表板
  const dashboard = await monitor.getDashboard();
  console.log('\n监控仪表板概览:');
  console.log(`  总路由数: ${dashboard.overview.totalRoutes}`);
  console.log(`  活跃路由数: ${dashboard.overview.activeRoutes}`);
  console.log(`  平均延迟: ${dashboard.overview.averageLatency.toFixed(0)}ms`);
  console.log(`  总体成功率: ${(dashboard.overview.overallSuccessRate * 100).toFixed(2)}%`);
  console.log(`  系统健康状态: ${dashboard.overview.systemHealth}`);

  // 8. 获取性能趋势
  const latencyTrend = await monitor.getPerformanceTrends('latency', '1h');
  console.log('\n延迟趋势:');
  console.log(`  趋势方向: ${latencyTrend.trend}`);
  console.log(`  变化百分比: ${latencyTrend.changePercentage.toFixed(2)}%`);
  console.log(`  数据点数量: ${latencyTrend.data.length}`);

  // 9. 停止监控
  await monitor.stopMonitoring(testPath.id);
  console.log('\n已停止监控');
}

/**
 * 示例5: 配置管理示例
 */
export async function configurationManagementExample(): Promise<void> {
  console.log('\n=== 配置管理示例 ===');

  // 1. 创建初始配置
  const initialConfig = {
    algorithms: [
      {
        name: 'dijkstra',
        version: '1.0.0',
        parameters: { weightType: 'cost' },
        weightFactors: {
          cost: 1.0,
          time: 0.3,
          reliability: 0.5,
          liquidity: 0.2
        }
      }
    ],
    optimization: {
      maxHops: 5,
      maxCost: 100,
      maxTime: 30000,
      minSuccessRate: 0.9,
      riskTolerance: 0.1,
      liquidityThreshold: 1000
    },
    strategies: [
      {
        name: 'balanced',
        type: 'load_balancing',
        parameters: {},
        conditions: {
          loadThreshold: 0.8,
          costThreshold: 50,
          latencyThreshold: 1000,
          errorRateThreshold: 0.05
        }
      }
    ],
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

  // 2. 创建配置管理器
  const configManager = new RoutingConfigManager(initialConfig);

  // 3. 获取所有模板
  console.log('可用的配置模板:');
  const templates = configManager.getAllTemplates();
  templates.forEach(template => {
    console.log(`  ${template.name}: ${template.description}`);
    console.log(`    标签: ${template.tags.join(', ')}`);
  });

  // 4. 基于模板创建配置
  console.log('\n基于模板创建配置...');
  const prodConfig = await configManager.createConfigFromTemplate('production');
  console.log('生产环境配置已创建');
  console.log(`  最大跳数: ${prodConfig.optimization.maxHops}`);
  console.log(`  监控间隔: ${prodConfig.monitoring.interval}ms`);
  console.log(`  告警启用: ${prodConfig.monitoring.alerts}`);

  // 5. 更新配置
  console.log('\n更新配置...');
  const updates = {
    optimization: {
      ...prodConfig.optimization,
      maxCost: 80,
      minSuccessRate: 0.95
    }
  };

  const validation = await configManager.updateConfig(
    updates,
    'admin@example.com',
    '优化成本和成功率要求'
  );

  console.log(`配置更新结果: ${validation.valid ? '成功' : '失败'}`);
  if (!validation.valid) {
    console.log('错误:', validation.errors);
  }
  if (validation.warnings.length > 0) {
    console.log('警告:', validation.warnings);
  }

  // 6. 获取配置历史
  const history = configManager.getConfigHistory(5);
  console.log('\n配置历史:');
  history.forEach(entry => {
    console.log(`  版本 ${entry.version} (${entry.timestamp.toLocaleString()})`);
    console.log(`    作者: ${entry.author}`);
    console.log(`    注释: ${entry.comment}`);
    console.log(`    变更数量: ${entry.changes.length}`);
  });

  // 7. 导出配置
  console.log('\n导出配置...');
  const exportedJson = configManager.exportConfig('json');
  console.log('JSON配置已导出 (长度:', exportedJson.length, '字符)');

  // 8. 获取当前配置
  const currentConfig = configManager.getConfig();
  console.log('\n当前配置概览:');
  console.log(`  算法数量: ${currentConfig.algorithms.length}`);
  console.log(`  策略数量: ${currentConfig.strategies.length}`);
  console.log(`  监控启用: ${currentConfig.monitoring.enabled}`);
  console.log(`  回退启用: ${currentConfig.fallback.enabled}`);
}

/**
 * 示例6: 工具函数使用示例
 */
export async function utilityFunctionsExample(): Promise<void> {
  console.log('\n=== 工具函数示例 ===');

  // 1. 创建测试路径
  const testPath = {
    id: 'utility-test-path',
    sourceChain: 'ethereum-mainnet',
    destinationChain: 'polkadot-mainnet',
    nodes: [
      {
        id: 'eth-utility-1',
        chainId: 'ethereum-mainnet',
        chainType: ChainType.ETHEREUM,
        address: '0x123...',
        status: RouteStatus.ACTIVE,
        load: 500,
        capacity: 1000,
        latency: 200,
        successRate: 0.95,
        fees: { base: 0.015, variable: 0.002, gas: 0.008 },
        metadata: {}
      },
      {
        id: 'bridge-utility',
        chainId: 'bridge-chain',
        chainType: ChainType.X402,
        address: '0x456...',
        status: RouteStatus.ACTIVE,
        load: 300,
        capacity: 800,
        latency: 150,
        successRate: 0.98,
        fees: { base: 0.005, variable: 0.001, gas: 0.002 },
        metadata: {}
      },
      {
        id: 'dot-utility-1',
        chainId: 'polkadot-mainnet',
        chainType: ChainType.POLKADOT,
        address: '5ABC...',
        status: RouteStatus.ACTIVE,
        load: 200,
        capacity: 600,
        latency: 120,
        successRate: 0.97,
        fees: { base: 0.003, variable: 0.0005, gas: 0.001 },
        metadata: {}
      }
    ],
    totalCost: 0.023,
    estimatedTime: 470,
    successProbability: 0.90,
    riskScore: 0.10,
    status: RouteStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  // 2. 验证路径
  console.log('验证路径...');
  const validation = RouteValidator.validateRoutePath(testPath);
  console.log(`验证结果: ${validation.valid ? '通过' : '失败'}`);
  if (validation.errors.length > 0) {
    console.log('错误:', validation.errors);
  }
  if (validation.warnings.length > 0) {
    console.log('警告:', validation.warnings);
  }

  // 3. 分析性能
  console.log('\n分析路径性能...');
  const analysis = RouteAnalyzer.analyzePerformance(testPath);
  console.log(`成本效率: ${analysis.costEfficiency.toFixed(3)}`);
  console.log(`时间效率: ${analysis.timeEfficiency.toFixed(3)}`);
  console.log(`可靠性评分: ${analysis.reliabilityScore.toFixed(3)}`);
  console.log(`风险等级: ${analysis.riskAssessment.level}`);
  console.log(`瓶颈数量: ${analysis.bottlenecks.length}`);

  analysis.bottlenecks.forEach(bottleneck => {
    console.log(`  ${bottleneck.type}: ${bottleneck.description} (严重程度: ${bottleneck.severity})`);
  });

  console.log('优化建议:');
  analysis.recommendations.forEach((rec, index) => {
    console.log(`  ${index + 1}. ${rec}`);
  });

  // 4. 优化路径
  console.log('\n优化路径...');
  const costOptimized = RouteOptimizer.optimizePath(testPath, 'cost');
  const timeOptimized = RouteOptimizer.optimizePath(testPath, 'time');
  const reliabilityOptimized = RouteOptimizer.optimizePath(testPath, 'reliability');
  const balancedOptimized = RouteOptimizer.optimizePath(testPath, 'balanced');

  console.log('优化结果:');
  console.log(`  原始 - 成本: ${testPath.totalCost.toFixed(4)}, 时间: ${testPath.estimatedTime}ms`);
  console.log(`  成本优化 - 成本: ${costOptimized.totalCost.toFixed(4)}, 时间: ${costOptimized.estimatedTime}ms`);
  console.log(`  时间优化 - 成本: ${timeOptimized.totalCost.toFixed(4)}, 时间: ${timeOptimized.estimatedTime}ms`);
  console.log(`  可靠性优化 - 成本: ${reliabilityOptimized.totalCost.toFixed(4)}, 时间: ${reliabilityOptimized.estimatedTime}ms`);
  console.log(`  平衡优化 - 成本: ${balancedOptimized.totalCost.toFixed(4)}, 时间: ${balancedOptimized.estimatedTime}ms`);

  // 5. 测试路径
  console.log('\n测试路径...');
  const testResult = await RouteTester.testRoute(testPath);
  console.log(`测试结果: ${testResult.success ? '成功' : '失败'}`);
  console.log(`实际延迟: ${testResult.latency.toFixed(0)}ms`);
  console.log(`实际成本: ${testResult.cost.toFixed(4)}`);
  console.log(`实际可靠性: ${testResult.reliability.toFixed(3)}`);

  if (testResult.errors.length > 0) {
    console.log('测试错误:', testResult.errors);
  }
  if (testResult.warnings.length > 0) {
    console.log('测试警告:', testResult.warnings);
  }

  // 6. 生成随机路由
  console.log('\n生成随机路由...');
  const availableNodes = [
    {
      id: 'eth-gen-1',
      chainId: 'ethereum-mainnet',
      chainType: ChainType.ETHEREUM,
      address: '0x111...',
      status: RouteStatus.ACTIVE,
      load: 300,
      capacity: 1000,
      latency: 180,
      successRate: 0.96,
      fees: { base: 0.01, variable: 0.001, gas: 0.005 },
      metadata: {}
    },
    {
      id: 'eth-gen-2',
      chainId: 'ethereum-mainnet',
      chainType: ChainType.ETHEREUM,
      address: '0x222...',
      status: RouteStatus.ACTIVE,
      load: 700,
      capacity: 1000,
      latency: 250,
      successRate: 0.93,
      fees: { base: 0.008, variable: 0.001, gas: 0.004 },
      metadata: {}
    },
    {
      id: 'dot-gen-1',
      chainId: 'polkadot-mainnet',
      chainType: ChainType.POLKADOT,
      address: '5DEF...',
      status: RouteStatus.ACTIVE,
      load: 200,
      capacity: 600,
      latency: 130,
      successRate: 0.98,
      fees: { base: 0.003, variable: 0.0005, gas: 0.001 },
      metadata: {}
    }
  ];

  const generatedRoutes = RouteGenerator.generateMultipleRoutes(
    'ethereum-mainnet',
    'polkadot-mainnet',
    availableNodes,
    3,
    3
  );

  console.log(`生成了 ${generatedRoutes.length} 条路由:`);
  generatedRoutes.forEach((route, index) => {
    console.log(`  路由 ${index + 1}: ${route.nodes.map(n => n.id).join(' -> ')}`);
    console.log(`    成本: ${route.totalCost.toFixed(4)}, 时间: ${route.estimatedTime}ms`);
  });
}

/**
 * 运行所有示例
 */
export async function runAllExamples(): Promise<void> {
  console.log('开始运行多链支付路由系统示例...\n');

  try {
    await basicRoutingExample();
    await pathOptimizationExample();
    await dynamicRoutingExample();
    await performanceMonitoringExample();
    await configurationManagementExample();
    await utilityFunctionsExample();

    console.log('\n所有示例运行完成!');
  } catch (error) {
    console.error('示例运行失败:', error);
  }
}

// 如果直接运行此文件，执行所有示例
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllExamples().catch(console.error);
}
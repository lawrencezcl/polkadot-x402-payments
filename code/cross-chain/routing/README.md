# 多链支付路由系统

一个支持X402跨链支付的高级路由系统，提供多链路由算法、路径优化、动态路由切换、性能监控和配置管理功能。

## 功能特性

### 🚀 核心功能
- **多链路由算法**: 支持Dijkstra、A*、遗传算法和强化学习算法
- **链间支付路径优化**: 智能优化成本、时间和可靠性
- **动态路由切换**: 基于实时条件自动切换最优路径
- **路由性能监控**: 实时监控和分析路由性能指标
- **路由配置管理**: 灵活的配置文件管理和模板系统

### 🛡️ 安全特性
- **风险评估**: 全面的路径风险分析和评估
- **故障恢复**: 自动故障检测和恢复机制
- **性能告警**: 实时性能监控和告警系统

### 📊 监控与分析
- **实时仪表板**: 完整的路由系统监控面板
- **性能趋势**: 历史数据分析和发展趋势
- **瓶颈识别**: 自动识别和报告性能瓶颈

## 快速开始

### 安装依赖

```bash
npm install
# 或
yarn install
```

### 基本使用

```typescript
import { 
  MultiChainPaymentRoutingSystem,
  ChainType,
  RouteStatus 
} from './routing/index.js';

// 1. 创建路由系统实例
const routingSystem = new MultiChainPaymentRoutingSystem({
  enableCache: true,
  enableMonitoring: true,
  enableDynamicRouting: true
});

// 2. 配置区块链网络
const ethereumConfig = {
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

// 3. 配置路由节点
const ethNode = {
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

// 4. 初始化系统
await routingSystem.initialize({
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
  chains: {
    'ethereum-mainnet': ethereumConfig
  },
  nodes: {
    'eth-node-1': ethNode
  },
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
});

// 5. 处理支付请求
const paymentRequest = {
  id: 'payment-001',
  sourceChain: 'ethereum-mainnet',
  destinationChain: 'polkadot-mainnet',
  amount: 100,
  currency: 'ETH',
  recipient: '5XYZ789...',
  metadata: {
    priority: 'high',
    memo: 'Cross-chain payment'
  },
  priority: 'high',
  maxFee: 0.05,
  deadline: new Date(Date.now() + 3600000)
};

const result = await routingSystem.processPaymentRequest(paymentRequest, {
  algorithm: 'dijkstra',
  optimization: 'balanced',
  maxRoutes: 5,
  enableDynamicSwitch: true
});

if (result.success) {
  console.log('最优路由:', result.primaryRoute);
  console.log('处理时间:', result.processingTime, 'ms');
} else {
  console.error('路由失败:', result.error);
}
```

## 核心组件

### 1. 多链路由引擎 (MultiChainRoutingEngine)

负责计算最优的跨链支付路径。

```typescript
const routingEngine = new MultiChainRoutingEngine(optimizationParams);

// 添加区块链网络
routingEngine.addChain(chainConfig);

// 添加路由节点
routingEngine.addNode(nodeConfig);

// 计算最优路由
const routes = await routingEngine.calculateOptimalRoute(paymentRequest, 'dijkstra');
```

**支持的算法:**
- `dijkstra`: 最短路径算法
- `astar`: A*搜索算法
- `genetic`: 遗传算法
- `reinforcement`: 强化学习算法

### 2. 路径优化器 (CrossChainPathOptimizer)

优化现有路由路径的成本、时间和可靠性。

```typescript
const optimizer = new CrossChainPathOptimizer(chains, nodes, optimizationParams);

// 分析路径
const analysis = await optimizer.analyzePath(routePath);

// 获取优化建议
const suggestions = await optimizer.suggestOptimizations(routePath);

// 执行优化
const optimizationResult = await optimizer.optimizePath(routePath, 'cost');
```

### 3. 动态路由管理器 (DynamicRoutingManager)

基于实时条件自动切换路由路径。

```typescript
const dynamicManager = new DynamicRoutingManager(performanceMonitor, strategyEngine);

// 注册策略
dynamicManager.registerStrategy(strategy);

// 监控并切换路由
const switchedPath = await dynamicManager.monitorAndSwitch(requestId);
```

**支持的策略:**
- `load_balancing`: 负载均衡
- `cost_optimization`: 成本优化
- `speed_optimization`: 速度优化
- `reliability_focus`: 可靠性优先

### 4. 性能监控器 (RoutingPerformanceMonitor)

实时监控路由系统性能。

```typescript
const monitor = new RoutingPerformanceMonitor(monitoringConfig);

// 开始监控
await monitor.startMonitoring(routePath);

// 更新指标
await monitor.updateMetrics(routeId, transactionData);

// 获取仪表板
const dashboard = await monitor.getDashboard();
```

### 5. 配置管理器 (RoutingConfigManager)

管理系统配置和模板。

```typescript
const configManager = new RoutingConfigManager(initialConfig);

// 获取模板
const template = configManager.getTemplate('production');

// 更新配置
const validation = await configManager.updateConfig(updates, 'admin', '优化配置');

// 导出配置
const exportedConfig = configManager.exportConfig('json');
```

## 配置模板

系统提供了多种预配置的模板：

### 生产环境模板
```typescript
{
  name: 'production',
  optimization: {
    maxHops: 5,
    maxCost: 100,
    maxTime: 30000,
    minSuccessRate: 0.95,
    riskTolerance: 0.1,
    liquidityThreshold: 1000
  },
  monitoring: {
    enabled: true,
    interval: 5000,
    alerts: true,
    retentionDays: 30
  }
}
```

### 成本优化模板
```typescript
{
  name: 'cost-optimized',
  optimization: {
    maxHops: 7,
    maxCost: 20,
    maxTime: 120000,
    minSuccessRate: 0.85,
    riskTolerance: 0.3,
    liquidityThreshold: 100
  }
}
```

### 高性能模板
```typescript
{
  name: 'high-performance',
  optimization: {
    maxHops: 3,
    maxCost: 200,
    maxTime: 10000,
    minSuccessRate: 0.99,
    riskTolerance: 0.05,
    liquidityThreshold: 5000
  }
}
```

## 监控指标

系统监控以下关键指标：

### 性能指标
- **延迟 (Latency)**: 路由确认时间
- **吞吐量 (Throughput)**: 每秒处理的事务数
- **成功率 (Success Rate)**: 成功完成的事务比例
- **错误率 (Error Rate)**: 失败事务的比例
- **平均费用 (Average Fee)**: 交易的平均费用

### 系统指标
- **可用性 (Availability)**: 系统可用时间比例
- **负载 (Load)**: 当前系统负载
- **容量 (Capacity)**: 系统最大处理能力
- **流动性 (Liquidity)**: 可用流动性

## 告警规则

系统支持多种告警规则：

### 性能告警
- 高延迟告警 (>2000ms)
- 低成功率告警 (<90%)
- 高错误率告警 (>5%)

### 系统告警
- 节点离线告警
- 容量不足告警
- 费用异常告警

## 最佳实践

### 1. 路由配置
- 根据业务需求选择合适的优化策略
- 设置合理的最大跳数和超时时间
- 启用监控和告警功能

### 2. 性能优化
- 使用缓存提高响应速度
- 定期清理过期的监控数据
- 监控瓶颈并及时优化

### 3. 安全管理
- 定期更新配置和算法参数
- 监控异常路由和潜在风险
- 实施故障恢复机制

### 4. 成本控制
- 使用成本优化策略
- 监控费用变化趋势
- 设置合理的费用上限

## API 参考

### 主要方法

#### `processPaymentRequest(request, options)`
处理支付请求并返回最优路由。

**参数:**
- `request`: 支付请求对象
- `options`: 处理选项

**返回:**
- `RoutingResult`: 包含路由结果的对象

#### `monitorAndOptimizeRoute(requestId)`
监控并优化路由。

**参数:**
- `requestId`: 请求ID

**返回:**
- `RoutePath | null`: 优化后的路由或null

#### `updateRouteMetrics(routeId, transactionData)`
更新路由性能指标。

**参数:**
- `routeId`: 路由ID
- `transactionData`: 交易数据

#### `getMonitoringDashboard()`
获取监控仪表板数据。

**返回:**
- `MonitoringDashboard | null`: 监控数据或null

#### `healthCheck()`
执行系统健康检查。

**返回:**
- 健康检查结果对象

## 示例代码

完整的示例代码请参考 `examples/routing-examples.ts` 文件。

## 测试

运行测试套件：

```bash
npm test
```

运行特定测试：

```bash
npm test -- --testNamePattern="多链路由引擎测试"
```

## 贡献

欢迎提交Issue和Pull Request来改进这个项目。

## 许可证

MIT License

## 支持

如有问题，请创建Issue或联系开发团队。
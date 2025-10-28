# 跨链支付系统

基于波卡XCM协议的跨链支付解决方案，支持以太坊和波卡之间的双向资产转移。

## 功能特性

### 🔗 跨链桥接
- 支持波卡XCM跨链消息协议
- 以太坊和波卡之间的双向资产转移
- 智能合约桥接机制
- 跨链状态同步和验证

### 🛡️ 安全机制
- 多层安全验证
- 黑名单/白名单管理
- 速率限制和风控
- 交易签名验证
- 紧急停止机制

### 📊 监控告警
- 实时性能监控
- 系统健康检查
- 智能告警机制
- 日志记录和分析

### ⚡ 性能优化
- 批量处理机制
- 缓存优化
- 重试和容错处理
- 熔断器模式
- 速率限制

### 🔧 易于集成
- TypeScript/Node.js实现
- 模块化架构设计
- 丰富的配置选项
- 详细的文档和示例

## 快速开始

### 安装依赖

```bash
npm install @polkadot/api ethers
npm install -D @types/node typescript jest
```

### 基础使用

```typescript
import { CrossChainPaymentSystem } from './cross-chain';

// 创建系统实例
const crossChain = new CrossChainPaymentSystem();

// 启动系统
await crossChain.start();

// 执行跨链转移
const transferRequest = {
  fromChain: 'polkadot',
  toChain: 'ethereum',
  asset: 'DOT',
  amount: '10.5',
  recipient: '0x1234567890123456789012345678901234567890',
  memo: '跨链转移'
};

const transferId = await crossChain.transferAssets(transferRequest);
console.log('转移已提交:', transferId);

// 检查转移状态
const status = crossChain.getTransferStatus(transferId);
console.log('转移状态:', status);

// 获取系统状态
const systemStatus = crossChain.getSystemStatus();
console.log('系统状态:', systemStatus);

// 清理资源
await crossChain.cleanup();
```

### 配置自定义

```typescript
import { CrossChainPaymentSystem } from './cross-chain';

const customConfig = {
  system: {
    name: 'My Cross-Chain System',
    version: '2.0.0',
    environment: 'production',
    debug: false
  },
  security: {
    maxTransferAmount: '500000',
    minConfirmations: 5,
    emergencyStopEnabled: true,
    rateLimiting: {
      enabled: true,
      maxTransfersPerHour: 50,
      maxAmountPerHour: '50000'
    }
  },
  performance: {
    batchSize: 20,
    retryAttempts: 5,
    timeoutMs: 45000
  }
};

const crossChain = new CrossChainPaymentSystem(customConfig);
await crossChain.start();
```

## 系统架构

### 核心组件

```
┌─────────────────────────────────────────────────────────────┐
│                    跨链支付系统                              │
├─────────────────────────────────────────────────────────────┤
│  跨链管理器 (CrossChainManager)                            │
│  ├─ XCM消息处理器 (XCMMessageHandler)                      │
│  ├─ 跨链桥 (CrossChainBridge)                              │
│  ├─ 安全管理器 (SecurityManager)                           │
│  ├─ 状态同步管理器 (StateSyncManager)                      │
│  └─ 性能优化器 (PerformanceOptimizer)                      │
├─────────────────────────────────────────────────────────────┤
│  监控组件 (SystemMonitor)                                  │
│  ├─ 性能指标收集                                           │
│  ├─ 健康状态检查                                           │
│  └─ 告警机制                                               │
├─────────────────────────────────────────────────────────────┤
│  工具层 (Utils)                                            │
│  ├─ 地址验证                                               │
│  ├─ 金额处理                                               │
│  ├─ 加密工具                                               │
│  └─ 配置验证                                               │
└─────────────────────────────────────────────────────────────┘
```

### 数据流

```
用户请求 → 安全管理 → 性能优化 → 跨链桥接 → 状态同步 → 监控告警
    ↓
  响应结果
```

## API 文档

### CrossChainPaymentSystem

#### 方法

##### `transferAssets(request: TransferRequest): Promise<string>`

执行跨链资产转移

**参数:**
- `request.fromChain` - 源链 ('polkadot' | 'ethereum')
- `request.toChain` - 目标链 ('polkadot' | 'ethereum')
- `request.asset` - 资产标识
- `request.amount` - 转移金额
- `request.recipient` - 接收者地址
- `request.sender` - 发送者地址（可选）
- `request.memo` - 备注信息（可选）
- `request.priority` - 优先级 ('low' | 'medium' | 'high')

**返回:** 转移ID

##### `getTransferStatus(transferId: string): TransferStatus`

获取转移状态

**参数:**
- `transferId` - 转移ID

**返回:** 转移状态对象

##### `getSystemStatus(): SystemStatus`

获取系统状态

**返回:** 系统状态对象

##### `emergencyStop(): Promise<void>`

紧急停止所有跨链操作

##### `getHealthCheck(): Promise<HealthCheck>`

获取系统健康检查结果

##### `getMetrics(): Metrics`

获取性能指标

##### `getAlerts(): Alert[]`

获取活跃告警列表

## 配置说明

### 环境变量

```bash
# 波卡配置
POLKADOT_ENDPOINT=ws://localhost:9944
POLKADOT_CHAIN_ID=polkadot
POLKADOT_PARACHAIN_ID=0

# 以太坊配置
ETHEREUM_ENDPOINT=http://localhost:8545
ETHEREUM_CHAIN_ID=1
ETHEREUM_BRIDGE_ADDRESS=0x...

# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_NAME=crosschain
DB_USER=postgres
DB_PASSWORD=password

# API配置
API_PORT=3000
API_HOST=localhost

# 告警配置
ALERT_WEBHOOK_URL=https://hooks.slack.com/...
```

### 配置结构

```typescript
interface CrossChainSystemConfig {
  system: {
    name: string;
    version: string;
    environment: 'development' | 'staging' | 'production';
    debug: boolean;
  };
  
  polkadot: {
    endpoint: string;
    chainId: string;
    parachainId: number;
    confirmationDepth: number;
    timeoutMs: number;
  };
  
  ethereum: {
    endpoint: string;
    chainId: number;
    bridgeAddress: string;
    confirmationDepth: number;
    gasPrice: string;
    gasLimit: number;
    timeoutMs: number;
  };
  
  security: {
    maxTransferAmount: string;
    minConfirmations: number;
    emergencyStopEnabled: boolean;
    whitelistEnabled: boolean;
    blacklistEnabled: boolean;
    rateLimiting: RateLimitingConfig;
    validationRules: ValidationRulesConfig;
  };
  
  performance: PerformanceConfig;
  monitoring: MonitoringConfig;
  // ... 更多配置选项
}
```

## 安全考虑

### 安全机制

1. **多层验证**
   - 地址格式验证
   - 金额范围检查
   - 权限验证
   - 签名验证

2. **风控系统**
   - 黑名单/白名单
   - 速率限制
   - 异常检测
   - 声誉评分

3. **紧急机制**
   - 紧急停止
   - 交易回滚
   - 状态隔离

### 最佳实践

1. **私钥管理**
   - 使用硬件安全模块
   - 定期轮换密钥
   - 最小权限原则

2. **监控告警**
   - 设置合理的阈值
   - 多渠道告警
   - 定期审查日志

3. **测试验证**
   - 充分的单元测试
   - 集成测试
   - 性能测试
   - 安全测试

## 性能优化

### 优化策略

1. **批处理**
   - 批量执行操作
   - 减少网络往返
   - 提高吞吐量

2. **缓存机制**
   - 智能缓存策略
   - TTL管理
   - 缓存预热

3. **并发控制**
   - 连接池管理
   - 限流控制
   - 熔断器模式

### 性能指标

- **吞吐量**: 每秒处理请求数
- **延迟**: 平均响应时间
- **错误率**: 失败请求比例
- **资源使用**: CPU/内存使用率

## 监控告警

### 监控指标

1. **系统指标**
   - CPU使用率
   - 内存使用率
   - 网络连接数
   - 磁盘使用率

2. **业务指标**
   - 转移成功率
   - 平均转移金额
   - 活跃用户数
   - 转移频率

3. **链指标**
   - 区块高度
   - 交易确认时间
   - 网络延迟
   - 错误率

### 告警规则

```typescript
const alertRules = {
  errorRate: 0.05,        // 错误率超过5%
  responseTime: 5000,     // 响应时间超过5秒
  memoryUsage: 0.8,       // 内存使用率超过80%
  cpuUsage: 0.8,          // CPU使用率超过80%
  throughput: 10          // 吞吐量低于10 QPS
};
```

## 故障排除

### 常见问题

1. **连接问题**
   - 检查网络连接
   - 验证端点地址
   - 确认防火墙设置

2. **配置问题**
   - 验证配置文件
   - 检查环境变量
   - 确认权限设置

3. **性能问题**
   - 监控资源使用
   - 调整批处理大小
   - 优化缓存策略

### 调试模式

```typescript
const crossChain = new CrossChainPaymentSystem({
  system: {
    debug: true  // 启用调试模式
  },
  monitoring: {
    logging: {
      level: 'debug'  // 详细日志
    }
  }
});
```

## 开发指南

### 开发环境搭建

1. **克隆项目**
```bash
git clone <repository-url>
cd cross-chain-payment-system
```

2. **安装依赖**
```bash
npm install
```

3. **配置环境**
```bash
cp .env.example .env
# 编辑 .env 文件
```

4. **运行测试**
```bash
npm test
```

5. **启动开发服务器**
```bash
npm run dev
```

### 代码规范

- 使用TypeScript
- 遵循ESLint规则
- 编写单元测试
- 文档化API

### 贡献指南

1. Fork项目
2. 创建功能分支
3. 提交代码更改
4. 创建Pull Request

## 许可证

MIT License

## 支持

- 📧 Email: support@example.com
- 💬 Discord: [社区链接]
- 📖 文档: [文档链接]
- 🐛 Issues: [GitHub Issues]

## 更新日志

### v1.0.0 (2025-10-28)
- 初始版本发布
- 基础跨链功能
- 安全机制
- 监控告警
- 性能优化

## 路线图

### v1.1.0 (计划中)
- [ ] 支持更多区块链
- [ ] 改进UI界面
- [ ] 增加移动端支持
- [ ] 优化性能

### v1.2.0 (计划中)
- [ ] DeFi集成
- [ ] NFT跨链转移
- [ ] 跨链治理
- [ ] 流动性挖矿

---

**注意**: 这是一个演示项目，生产环境使用前请进行充分的安全审计和测试。
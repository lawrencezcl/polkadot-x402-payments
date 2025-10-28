# 波卡主网连接配置文档

## 概述

本文档详细说明了波卡（Polkadot）主网环境的连接配置，包括RPC端点配置、WebSocket连接管理、故障转移机制、环境变量设置以及连接测试等完整配置方案。

## 目录

- [网络配置](#网络配置)
- [RPC端点配置](#rpc端点配置)
- [WebSocket连接管理](#websocket连接管理)
- [故障转移机制](#故障转移机制)
- [环境变量配置](#环境变量配置)
- [连接测试](#连接测试)
- [监控和日志](#监控和日志)
- [安全配置](#安全配置)
- [性能优化](#性能优化)
- [故障排除](#故障排除)

## 网络配置

### 基本信息

- **网络名称**: Polkadot 主网
- **网络ID**: 0
- **SS58前缀**: 0
- **代币符号**: DOT
- **代币精度**: 10
- **创世哈希**: `0x91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1eb49219da7a70ce90c3`
- **区块浏览器**: [Polkadot Subscan](https://polkadot.subscan.io)

### 区块链参数

```typescript
{
  blockTime: 6000,           // 6秒
  epochDuration: 3600,       // 6小时
  sessionDuration: 360,      // 36分钟
  minValidatorStake: "100000000000",      // 100 DOT
  minNominatorStake: "10000000000",       // 10 DOT
  maxValidators: 2000,
  maxNominators: 50000,
  proposalDeposit: "1000000000000",       // 1000 DOT
  votingPeriod: 100800,      // 7天
  enactmentPeriod: 28800,    // 2天
  cooloffPeriod: 21600,      // 1.5天
  transferBaseFee: "100000000",           // 0.1 DOT
  existentialDeposit: "1000000000"        // 1 DOT
}
```

## RPC端点配置

### 主端点（优先级1）

- **HTTP**: `https://rpc.polkadot.io`
- **WebSocket**: `wss://rpc.polkadot.io`
- **提供商**: Parity官方
- **地区**: 全球
- **速率限制**: 100 req/s, 200 burst

### 备用端点

#### 优先级2 - Dwellir
- **HTTP**: `https://polkadot-rpc.dwellir.com`
- **WebSocket**: `wss://polkadot-rpc.dwellir.com`
- **速率限制**: 50 req/s, 100 burst

#### 优先级3 - OnFinality
- **HTTP**: `https://polkadot.api.onfinality.io/public-http`
- **WebSocket**: `wss://polkadot.api.onfinality.io/public-ws`
- **速率限制**: 30 req/s, 60 burst

#### 优先级4 - PublicNode
- **HTTP**: `https://polkadot.publicnode.com`
- **WebSocket**: `wss://polkadot.publicnode.com`
- **速率限制**: 20 req/s, 40 burst

#### 优先级5 - Automata
- **HTTP**: `https://polkadot.automata.network/api/v1/chain/rpc`
- **WebSocket**: `wss://polkadot.automata.network/api/v1/chain/ws`
- **速率限制**: 40 req/s, 80 burst

#### 优先级6 - Gateway.fm
- **HTTP**: `https://polkadot-rpc.gateway.fm`
- **WebSocket**: `wss://polkadot-rpc.gateway.fm`
- **速率限制**: 25 req/s, 50 burst

### 端点选择策略

1. **优先级顺序**: 按照优先级1-6依次尝试
2. **健康检查**: 定期检查端点健康状态
3. **延迟优化**: 根据延迟自动选择最佳端点
4. **地理分布**: 根据用户位置选择最近端点

## WebSocket连接管理

### 连接配置

```typescript
{
  connectionTimeout: 15000,        // 15秒连接超时
  reconnect: {
    enabled: true,
    maxAttempts: 10,
    delay: 3000,                   // 3秒初始延迟
    backoffMultiplier: 1.5,
    maxDelay: 60000                // 60秒最大延迟
  },
  heartbeat: {
    enabled: true,
    interval: 20000,               // 20秒心跳间隔
    timeout: 8000                  // 8秒心跳超时
  },
  queue: {
    maxSize: 2000,
    flushInterval: 500,
    priorityQueue: true
  },
  compression: {
    enabled: true,
    threshold: 2048                // 2KB压缩阈值
  }
}
```

### 连接池配置

```typescript
{
  maxConnections: 5,
  minConnections: 2,
  healthCheckInterval: 30000,
  idleTimeout: 300000              // 5分钟空闲超时
}
```

### 使用示例

```typescript
import { PolkadotMainnetWebSocketManager } from './polkadot-mainnet-websocket';

// 创建连接管理器
const wsManager = new PolkadotMainnetWebSocketManager({
  connectionTimeout: 15000,
  retryAttempts: 5,
  enableHealthCheck: true
});

// 连接到主网
const api = await wsManager.connect();

// 执行RPC调用
const blockHash = await api.rpc.chain.getBlockHash();
const properties = await api.rpc.system.properties();

// 获取连接状态
const state = wsManager.getConnectionState();
console.log(`连接状态: ${state.isConnected ? '已连接' : '未连接'}`);
console.log(`当前端点: ${state.currentEndpoint}`);
console.log(`延迟: ${state.latency}ms`);

// 断开连接
await wsManager.disconnect();
```

## 故障转移机制

### 自动故障转移

1. **连接失败检测**: 实时监控连接状态
2. **延迟阈值监控**: 超过阈值时触发切换
3. **错误率监控**: 错误率超过5%时触发切换
4. **健康检查**: 定期执行健康检查

### 故障转移流程

```typescript
// 故障转移配置
const failoverConfig = {
  enabled: true,
  maxAttempts: 10,
  delay: 3000,
  backoffMultiplier: 1.5,
  maxDelay: 60000,
  healthCheckInterval: 20000,
  switchOnHealthFailure: true
};

// 故障转移触发条件
const triggerConditions = {
  connectionTimeout: 45000,        // 45秒连接超时
  highLatency: 6000,               // 6秒高延迟
  errorRate: 0.05,                 // 5%错误率
  consecutiveFailures: 3           // 3次连续失败
};
```

### 手动故障转移

```typescript
// 手动切换到下一个端点
await wsManager.switchEndpoint();

// 获取最佳端点
const bestEndpoint = await wsManager.getBestEndpoint();

// 批量健康检查
const healthResults = await wsManager.batchHealthCheck();
console.log('端点健康状态:', healthResults);
```

## 环境变量配置

### 基础配置

```bash
# 网络配置
POLKADOT_NETWORK=polkadot
POLKADOT_ENVIRONMENT=production
POLKADOT_RPC_PRIMARY=https://rpc.polkadot.io
POLKADOT_WS_PRIMARY=wss://rpc.polkadot.io

# 连接配置
POLKADOT_CONNECTION_TIMEOUT=20000
POLKADOT_RETRY_ATTEMPTS=8
POLKADOT_AUTO_RECONNECT=true
POLKADOT_HEALTH_CHECK_ENABLED=true
```

### 缓存配置

```bash
POLKADOT_CACHE_ENABLED=true
POLKADOT_CACHE_TTL_BALANCE=15000
POLKADOT_CACHE_TTL_BLOCK=30000
POLKADOT_CACHE_TTL_METADATA=3600000
POLKADOT_CACHE_COMPRESSION=true
```

### 监控配置

```bash
POLKADOT_MONITORING_ENABLED=true
POLKADOT_LOG_LEVEL=info
POLKADOT_METRICS_INTERVAL=20000
```

### 安全配置

```bash
POLKADOT_TLS_ENABLED=true
POLKADOT_TLS_VERIFY_CERTIFICATE=true
POLKADOT_RATE_LIMIT_ENABLED=true
POLKADOT_RATE_LIMIT_REQUESTS_PER_MINUTE=1000
```

## 连接测试

### 运行测试脚本

```bash
# 编译TypeScript
npx tsc polkadot-mainnet-test.ts

# 运行测试
node polkadot-mainnet-test.js
```

### 测试覆盖范围

1. **基础连接性测试**: 验证主端点可达性
2. **RPC端点测试**: 测试所有端点的连接性和延迟
3. **WebSocket连接测试**: 验证WebSocket连接功能
4. **性能测试**: 测试延迟、吞吐量和成功率
5. **故障转移测试**: 验证自动故障转移机制
6. **区块链操作测试**: 测试各种RPC调用
7. **监控功能测试**: 验证监控和指标收集
8. **安全配置测试**: 验证TLS和速率限制

### 测试结果示例

```json
{
  "timestamp": "2025-10-28T18:50:32.000Z",
  "summary": {
    "totalTests": 8,
    "passedTests": 8,
    "failedTests": 0,
    "skippedTests": 0,
    "successRate": 100.0,
    "totalDuration": 45230
  },
  "results": [
    {
      "testName": "Basic Connectivity",
      "status": "PASS",
      "duration": 1250,
      "details": { "isHealthy": true }
    },
    {
      "testName": "RPC Endpoints",
      "status": "PASS",
      "duration": 15680,
      "details": {
        "connectedCount": 6,
        "totalCount": 6
      }
    }
  ]
}
```

## 监控和日志

### 监控指标

```typescript
interface Metrics {
  connections: number;           // 连接次数
  disconnections: number;        // 断开次数
  reconnections: number;         // 重连次数
  failures: number;              // 失败次数
  averageLatency: number;        // 平均延迟
  totalRequests: number;         // 总请求数
  successfulRequests: number;    // 成功请求数
  successRate: number;           // 成功率
  uptime: number;                // 运行时间
}
```

### 告警配置

```typescript
const alertThresholds = {
  latencyThreshold: 3000,        // 3秒延迟告警
  errorRateThreshold: 0.05,      // 5%错误率告警
  connectionTimeout: 45000,      // 45秒连接超时告警
  blockDelayThreshold: 180000,   // 3分钟区块延迟告警
  memoryUsageThreshold: 0.8,     // 80%内存使用告警
  cpuUsageThreshold: 0.8         // 80%CPU使用告警
};
```

### 日志配置

```typescript
const loggingConfig = {
  level: 'info',
  includeMetadata: true,
  includePerformance: true,
  includeConnectionInfo: true,
  structuredLogging: true,
  timezone: 'UTC'
};
```

## 安全配置

### TLS配置

```typescript
const tlsConfig = {
  enabled: true,
  verifyCertificate: true,
  minVersion: 'TLSv1.2',
  ciphers: [
    'TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384',
    'TLS_ECDHE_RSA_WITH_CHACHA20_POLY1305',
    'TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256'
  ]
};
```

### 速率限制

```typescript
const rateLimitConfig = {
  enabled: true,
  requestsPerMinute: 1000,
  burstLimit: 100,
  whitelist: [],
  blacklist: []
};
```

### 访问控制

```typescript
const accessControl = {
  allowedOrigins: ['*'],
  allowedMethods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization']
};
```

## 性能优化

### 缓存策略

```typescript
const cacheConfig = {
  ttl: {
    balance: 15000,              // 15秒余额缓存
    block: 30000,                // 30秒区块缓存
    metadata: 3600000,           // 1小时元数据缓存
    transaction: 60000,          // 1分钟交易缓存
    networkInfo: 300000,         // 5分钟网络信息缓存
    constants: 86400000          // 24小时常量缓存
  },
  maxSize: {
    balance: 2000,
    block: 1000,
    metadata: 20,
    transaction: 5000,
    networkInfo: 200,
    constants: 50
  }
};
```

### 连接池优化

```typescript
const connectionPoolConfig = {
  maxConnections: 5,
  minConnections: 2,
  healthCheckInterval: 30000,
  idleTimeout: 300000,
  prewarm: {
    enabled: true,
    keys: ['system_properties', 'state_getMetadata', 'chain_getBlockHash']
  }
};
```

## 故障排除

### 常见问题

#### 1. 连接超时

**症状**: 连接请求超时
**解决方案**:
```typescript
// 增加超时时间
const wsManager = new PolkadotMainnetWebSocketManager({
  connectionTimeout: 30000  // 30秒
});

// 检查网络连接
const isHealthy = await isMainnetHealthy();
console.log('网络健康状态:', isHealthy);
```

#### 2. 高延迟

**症状**: RPC调用响应缓慢
**解决方案**:
```typescript
// 启用自动故障转移
const wsManager = new PolkadotMainnetWebSocketManager({
  enableHealthCheck: true
});

// 手动切换到低延迟端点
await wsManager.switchEndpoint();
```

#### 3. 频繁断线

**症状**: WebSocket连接频繁断开
**解决方案**:
```typescript
// 增加重连尝试次数
const wsManager = new PolkadotMainnetWebSocketManager({
  retryAttempts: 10,
  retryDelay: 5000
});

// 启用心跳检测
const wsManager = new PolkadotMainnetWebSocketManager({
  enableHealthCheck: true,
  healthCheckInterval: 15000
});
```

#### 4. 内存泄漏

**症状**: 长时间运行后内存使用量持续增长
**解决方案**:
```typescript
// 定期清理连接
setInterval(() => {
  wsManager.disconnect().catch(console.error);
  setTimeout(() => wsManager.connect().catch(console.error), 5000);
}, 300000); // 每5分钟重连一次
```

### 调试模式

```typescript
// 启用详细日志
process.env.POLKADOT_DEBUG_MODE = 'true';
process.env.POLKADOT_VERBOSE_LOGGING = 'true';

// 启用性能分析
process.env.POLKADOT_PROFILING_ENABLED = 'true';
```

### 诊断工具

```bash
# 检查端点健康状态
curl -X POST https://rpc.polkadot.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"system_health","params":[],"id":1}'

# 检查网络信息
curl -X POST https://rpc.polkadot.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"system_properties","params":[],"id":1}'

# 检查最新区块
curl -X POST https://rpc.polkadot.io \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"chain_getBlock","params":[],"id":1}'
```

## 最佳实践

### 1. 连接管理

- 使用连接池管理多个连接
- 定期检查连接健康状态
- 实现指数退避重连策略
- 监控连接延迟和成功率

### 2. 错误处理

- 实施全面的错误捕获
- 记录详细的错误日志
- 实现优雅的降级机制
- 避免无限重试循环

### 3. 性能优化

- 启用请求缓存
- 使用连接池
- 实施请求批处理
- 监控内存使用

### 4. 安全考虑

- 验证TLS证书
- 实施速率限制
- 限制访问来源
- 定期更新依赖

### 5. 监控告警

- 监控关键指标
- 设置合理的告警阈值
- 实施告警静默期
- 记录告警历史

## 更新日志

### v1.0.0 (2025-10-28)
- 初始版本发布
- 完整的RPC端点配置
- WebSocket连接管理
- 故障转移机制
- 环境变量配置
- 连接测试脚本
- 监控和日志系统

## 支持和联系

如有问题或建议，请联系开发团队或查看项目文档。

---

**注意**: 本配置适用于生产环境，请根据实际需求调整参数。建议在生产部署前进行充分的测试。
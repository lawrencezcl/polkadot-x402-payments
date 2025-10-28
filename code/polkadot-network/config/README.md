# AssetHub波卡资产测试网配置

本文档介绍了如何配置和使用AssetHub波卡资产测试网的连接。

## 概述

AssetHub是波卡生态中的资产中心，提供多资产支持和跨链资产转移功能。本配置包含了AssetHub测试网的完整连接设置和资产操作功能。

## 文件结构

```
code/polkadot-network/
├── config/
│   └── assethub-config.ts          # AssetHub配置文件
├── tests/
│   ├── assethub-connection-test.ts # 完整测试套件
│   └── assethub-quick-test.js      # 快速测试脚本
└── src/config/
    └── networks.ts                 # 更新的网络配置
```

## 主要功能

### 1. 网络配置 (assethub-config.ts)

- **网络基本信息**: 包含AssetHub测试网的完整配置
- **RPC端点**: 多个备用端点确保连接稳定性
- **资产配置**: 原生资产和测试资产的定义
- **XCM配置**: 跨链消息传递参数
- **监控配置**: 健康检查和性能监控设置

### 2. 资产操作功能

- 资产余额查询和格式化
- 资产ID验证和解析
- 转移费用计算
- 批量资产查询

### 3. 监控和诊断

- 网络健康状态监控
- 连接性能测试
- 端点可用性检查
- 错误处理和重试机制

## 使用方法

### 1. 基本连接

```typescript
import { SubstrateClient } from './src/client/substrate-client';
import { ASSETHUB_CONFIG } from './config/assethub-config';

const client = new SubstrateClient();

// 连接到AssetHub测试网
await client.connect(ASSETHUB_CONFIG);

// 获取网络信息
const networkInfo = await client.getNetworkInfo();
console.log('链名:', networkInfo.chain);

// 获取最新区块
const blockNumber = await client.getLatestBlockNumber();
console.log('最新区块:', blockNumber);
```

### 2. 资产余额查询

```typescript
import { AssetHubUtils } from './config/assethub-config';

// 格式化资产余额
const rawBalance = '123456789012345678901234';
const formattedBalance = AssetHubUtils.formatBalance(rawBalance);
console.log('格式化余额:', formattedBalance, 'DOT');

// 验证资产ID
const assetId = '0x0000000000000000000000000000000000000000000000000000000000000000';
const isValid = AssetHubUtils.isValidAssetId(assetId);
console.log('资产ID有效:', isValid);
```

### 3. 转移费用计算

```typescript
// 计算资产转移费用
const amount = '1000000000000'; // 1 DOT (12 decimals)
const fee = AssetHubUtils.calculateTransferFee(amount);
console.log('预估费用:', AssetHubUtils.formatBalance(fee), 'DOT');
```

### 4. 批量操作

```typescript
import { BALANCE_QUERY_CONFIG } from './config/assethub-config';

// 批量查询配置
const batchConfig = {
  cacheTTL: BALANCE_QUERY_CONFIG.CACHE_TTL,
  batchSize: BALANCE_QUERY_CONFIG.BATCH_SIZE,
  retryAttempts: BALANCE_QUERY_CONFIG.RETRY_ATTEMPTS
};
```

## 运行测试

### 1. 完整测试套件

```bash
cd code/polkadot-network
npm test -- tests/assethub-connection-test.ts
```

### 2. 快速测试脚本

```bash
cd code/polkadot-network
node tests/assethub-quick-test.js
```

### 3. Jest测试

```bash
cd code/polkadot-network
npm test
```

## 配置参数

### 网络配置

```typescript
{
  name: 'assethub',
  displayName: 'AssetHub Testnet',
  network: 'assethub',
  endpoint: 'https://assethub-tnet-rpc.polkadot.io',
  wsEndpoint: 'wss://assethub-tnet-rpc.polkadot.io',
  decimals: 12,
  token: 'DOT',
  tokenSymbol: 'DOT',
  prefix: 42,
  genesisHash: '0x46ee89cc65e40c3ec5d070b9c3eb239753dc5b11c32c077bdf784a469ccf3a6e',
  metadata: {
    networkId: 42,
    chainType: 'Test',
    paraId: 1000,
    relayChain: 'westend'
  }
}
```

### 资产配置

```typescript
ASSETS: {
  DOT: {
    id: '0x0000000000000000000000000000000000000000000000000000000000000000',
    symbol: 'DOT',
    decimals: 10,
    name: 'Polkadot',
    isNative: true
  },
  TEST_ASSET_1: {
    id: '0x0101010101010101010101010101010101010101010101010101010101010101',
    symbol: 'TST1',
    decimals: 12,
    name: 'Test Asset 1',
    isNative: false
  }
}
```

### 监控配置

```typescript
ASSETHUB_MONITORING: {
  HEALTH_CHECK_INTERVAL: 30000,      // 30秒
  BLOCK_MONITOR_INTERVAL: 60000,     // 1分钟
  ASSET_BALANCE_CHECK_INTERVAL: 120000, // 2分钟
  CONNECTION_TIMEOUT: 15000,         // 15秒
  RECONNECT_DELAY: 5000,             // 5秒
  MAX_RECONNECT_ATTEMPTS: 5
}
```

## 错误处理

### 常见错误及解决方案

1. **连接超时**
   - 检查网络连接
   - 尝试使用备用端点
   - 增加超时时间

2. **资产ID无效**
   - 验证资产ID格式 (64位十六进制)
   - 检查资产是否存在于网络中

3. **余额查询失败**
   - 确认地址格式正确
   - 检查地址是否存在于网络中
   - 验证API权限

### 重试机制

```typescript
const connectionOptions = {
  timeout: 15000,
  retryAttempts: 3,
  retryDelay: 2000
};
```

## 性能优化

### 缓存配置

```typescript
const CACHE_CONFIG = {
  ttl: 300000,           // 5分钟
  maxSize: 1000,
  enableCompression: true
};
```

### 批量操作

```typescript
const batchConfig = {
  batchSize: 10,
  cacheTTL: 30000
};
```

## 集成示例

### 与现有网络配置集成

```typescript
import { NETWORKS } from './src/config/networks';

// 现在可以像使用其他网络一样使用AssetHub
const assethubConfig = NETWORKS.assethub;
await client.connect(assethubConfig);
```

### 多网络切换

```typescript
import { NETWORKS } from './src/config/networks';
import { ASSETHUB_CONFIG } from './config/assethub-config';

const networks = {
  polkadot: NETWORKS.polkadot,
  kusama: NETWORKS.kusama,
  assethub: ASSETHUB_CONFIG
};

async function switchNetwork(networkName: string) {
  const config = networks[networkName];
  await client.connect(config);
}
```

## 注意事项

1. **测试网限制**: AssetHub是测试网，某些功能可能与主网不同
2. **端点可用性**: 备用端点可能不稳定，建议监控连接状态
3. **资产配置**: 测试资产ID可能发生变化，需要定期更新
4. **性能考虑**: 大量资产查询时注意缓存和批量处理

## 故障排除

### 1. 连接问题

```bash
# 检查端点连通性
curl -I https://assethub-tnet-rpc.polkadot.io

# 测试WebSocket连接
wscat -c wss://assethub-tnet-rpc.polkadot.io
```

### 2. 调试模式

```typescript
// 启用详细日志
client.setDebugMode(true);

// 监控连接状态
client.on('connected', () => console.log('已连接'));
client.on('disconnected', () => console.log('已断开'));
```

### 3. 性能监控

```typescript
// 获取性能指标
const metrics = await client.getPerformanceMetrics();
console.log('响应时间:', metrics.responseTime);
console.log('成功率:', metrics.successRate);
```

## 更新日志

- **v1.0.0**: 初始版本，包含基本连接和资产操作功能
- 支持多个RPC端点
- 完整的测试套件
- 资产工具和监控功能

## 贡献

如有问题或建议，请提交Issue或Pull Request。

## 许可证

本项目遵循MIT许可证。
# Rococo测试网连接配置使用指南

## 概述

本配置为Rococo波卡平行链测试网提供了完整的连接设置，包括网络配置、平行链配置、监控功能和连接验证。

## 文件结构

```
code/polkadot-network/
├── config/
│   └── rococo-config.ts          # Rococo网络配置文件
└── tests/
    └── rococo-connection-test.ts # Rococo连接测试文件
```

## 配置文件功能

### 1. 网络基础配置 (`rococo-config.ts`)

#### Rococo主网配置
- **网络名称**: rococo
- **显示名称**: Rococo 平行链测试网
- **代币**: ROC (12位小数)
- **地址前缀**: 42
- **Genesis哈希**: 0xe1bbc7a9b15cf3b1e93fc31c6219c86d7b967680c1976ebd27a6c0b71cfddce8

#### RPC端点配置
支持多个端点用于故障转移：
- `wss://rococo-rpc.polkadot.io` (主端点)
- `wss://rococo.api.onfinality.io/public-ws`
- `wss://rococo.publicnode.com`
- `wss://rococo-rpc.dwellir.com`
- `wss://rococo-mainnet-rpc.itrocket.net`

### 2. 平行链配置

支持以下平行链：

#### 资产平行链
- **Statemint**: 资产平行链，用于发行和管理资产
- **Statemine**: 测试资产平行链

#### 智能合约平行链
- **Contracts**: 智能合约平行链，支持WebAssembly合约

#### 测试平行链
- **Tick**: 基础测试平行链 (ID: 100)
- **Trick**: 基础测试平行链 (ID: 110)
- **Track**: 基础测试平行链 (ID: 120)

#### DeFi平行链
- **Mandala**: Acala测试网
- **Karura**: Acala金丝雀网络测试环境

### 3. 监控功能

#### 健康检查
- 监控间隔: 30秒
- 响应时间阈值: 5秒
- 区块生产时间阈值: 1分钟
- 错误率阈值: 10%

#### 性能监控
- 响应时间监控
- 错误率统计
- 健康分数计算

### 4. XCM配置

#### 跨链消息
- 支持XCM v2和v3版本
- 最大消息大小: 1MB
- 最大消息数: 100

#### 跨链资产
- ROC代币配置
- 最小余额: 1 ROC
- 存在性存款: 1 ROC

## 使用方法

### 1. 基本连接

```typescript
import { SubstrateClient } from '../src/client/substrate-client';
import { ROCOCO_TESTNET } from './config/rococo-config';

const client = new SubstrateClient();

// 连接到Rococo主网
await client.connect(ROCOCO_TESTNET);

// 获取网络信息
const networkInfo = await client.getNetworkInfo();
console.log('链名:', networkInfo.chain);
console.log('版本:', networkInfo.version);

// 获取最新区块
const blockNumber = await client.getLatestBlockNumber();
console.log('最新区块号:', blockNumber);
```

### 2. 多端点连接

```typescript
import { ROCOCO_ENDPOINTS } from './config/rococo-config';

// 尝试连接到不同的端点
for (const endpoint of ROCOCO_ENDPOINTS) {
  try {
    const config = { ...ROCOCO_TESTNET, wsEndpoint: endpoint };
    await client.connect(config);
    console.log(`成功连接到: ${endpoint}`);
    break;
  } catch (error) {
    console.log(`端点 ${endpoint} 连接失败`);
  }
}
```

### 3. 平行链连接

```typescript
import { getParachainConfig } from './config/rococo-config';

// 连接Statemint平行链
const statemintConfig = getParachainConfig('statemint');
if (statemintConfig?.isActive) {
  const statemintNetworkConfig = {
    name: 'statemint',
    displayName: 'Statemint',
    network: 'statemint',
    wsEndpoint: statemintConfig.wsEndpoint,
    decimals: 10,
    token: 'DOT',
    tokenSymbol: 'DOT',
    prefix: 0,
    genesisHash: '0x68d56f15f85d3136970ec16946040bc1752654e906147f7e40382168328bfc7e',
    metadata: {
      isTestnet: true,
      isParachain: true,
      relayChain: 'rococo'
    }
  };
  
  await client.connect(statemintNetworkConfig);
}
```

### 4. 健康监控

```typescript
import { getRococoHealthStatus, getActiveParachains } from './config/rococo-config';

// 检查网络健康状态
const healthStatus = await getRococoHealthStatus(ROCOCO_ENDPOINTS[0]);
console.log('健康状态:', healthStatus);

// 获取活跃平行链列表
const activeParachains = getActiveParachains();
console.log('活跃平行链:', activeParachains);
```

### 5. 批量测试

```typescript
import { testRococoConnection, testParachainConnection, monitorRococoNetwork } from './tests/rococo-connection-test';

// 测试主网络连接
const isConnected = await testRococoConnection();
console.log('主网络连接:', isConnected);

// 测试平行链连接
const parachainConnected = await testParachainConnection('statemint');
console.log('Statemint连接:', parachainConnected);

// 监控整个网络
const networkStatus = await monitorRococoNetwork();
console.log('网络状态:', networkStatus);
```

## 运行测试

### 运行所有Rococo测试

```bash
cd /workspace/code/polkadot-network
npm test -- rococo-connection-test.ts
```

### 运行特定测试组

```bash
# 只运行网络连接测试
npm test -- --testNamePattern="网络连接测试"

# 只运行平行链测试
npm test -- --testNamePattern="平行链连接测试"

# 只运行性能测试
npm test -- --testNamePattern="性能测试"
```

### 运行监控测试

```bash
# 运行监控功能测试
npm test -- --testNamePattern="监控功能测试"
```

## 配置参数说明

### 网络配置参数

| 参数 | 说明 | 示例值 |
|------|------|--------|
| name | 网络名称 | 'rococo' |
| displayName | 显示名称 | 'Rococo 平行链测试网' |
| endpoint | HTTP RPC端点 | 'https://rococo-rpc.polkadot.io' |
| wsEndpoint | WebSocket RPC端点 | 'wss://rococo-rpc.polkadot.io' |
| decimals | 代币小数位数 | 12 |
| token | 代币符号 | 'ROC' |
| prefix | 地址前缀 | 42 |
| genesisHash | 创世区块哈希 | '0xe1bbc7a9b15cf3b1e93fc31c6219c86d7b967680c1976ebd27a6c0b71cfddce8' |

### 平行链配置参数

| 参数 | 说明 | 示例值 |
|------|------|--------|
| id | 平行链ID | 1000 |
| name | 平行链名称 | 'statemint' |
| displayName | 显示名称 | 'Statemint 资产平行链' |
| wsEndpoint | WebSocket端点 | 'wss://statemint-rococo-rpc.paritytech.net' |
| isActive | 是否活跃 | true |
| features | 支持的功能 | ['assets', 'nfts', 'uniques'] |

### 监控配置参数

| 参数 | 说明 | 默认值 |
|------|------|--------|
| monitoringInterval | 监控间隔 | 30000ms |
| responseTime | 响应时间阈值 | 5000ms |
| blockProductionTime | 区块生产时间阈值 | 60000ms |
| errorRate | 错误率阈值 | 0.1 |

## 故障排除

### 常见问题

1. **连接超时**
   - 检查网络连接
   - 尝试使用备用端点
   - 增加超时时间

2. **平行链连接失败**
   - 确认平行链是否活跃
   - 检查端点是否可访问
   - 验证配置参数

3. **API调用失败**
   - 确认已正确连接
   - 检查API版本兼容性
   - 查看错误日志

### 调试模式

启用详细日志：

```typescript
process.env.DEBUG = 'rococo:*';
```

### 连接诊断

使用内置诊断工具：

```typescript
import { monitorRococoNetwork } from './tests/rococo-connection-test';

const diagnosis = await monitorRococoNetwork();
console.log('网络诊断结果:', diagnosis);
```

## 最佳实践

1. **使用多个端点**: 配置多个RPC端点以提高可靠性
2. **实施重试机制**: 在连接失败时自动重试
3. **监控网络健康**: 定期检查网络状态和性能
4. **错误处理**: 妥善处理连接错误和API异常
5. **资源清理**: 及时断开不需要的连接

## 更新日志

### v1.0.0 (2025-10-28)
- 初始版本发布
- 支持Rococo主网连接
- 支持8个平行链配置
- 完整的监控和测试功能
- XCM跨链功能支持

## 支持和贡献

如有问题或建议，请：
1. 查看现有文档和测试用例
2. 运行诊断工具进行问题排查
3. 提交Issue或Pull Request

---

**注意**: Rococo是测试网络，仅用于开发和测试目的。在生产环境中请使用主网配置。
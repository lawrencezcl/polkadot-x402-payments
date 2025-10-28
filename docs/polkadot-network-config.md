# 波卡网络配置文档

## 概述

本文档描述了为X402支付系统配置的波卡网络连接方案，包括主网和测试网的RPC端点配置、网络参数设置、网络切换功能实现等内容。

## 目录

1. [网络配置概述](#网络配置概述)
2. [支持的波卡网络](#支持的波卡网络)
3. [网络参数配置](#网络参数配置)
4. [RPC端点配置](#rpc端点配置)
5. [网络切换功能](#网络切换功能)
6. [使用方法](#使用方法)
7. [最佳实践](#最佳实践)
8. [故障排除](#故障排除)

## 网络配置概述

### 设计目标

- **多网络支持**: 支持波卡主网、Kusama、Paseo测试网、Westend测试网和AssetHub
- **自动故障转移**: 配置多个RPC端点，支持自动切换
- **实时监控**: 提供网络状态监控和健康检查
- **便捷切换**: 提供简单的网络切换API
- **类型安全**: 完整的TypeScript类型定义

### 架构组件

```
polkadot-network/
├── src/
│   ├── config/
│   │   ├── networks.ts           # 原有网络配置
│   │   └── network-config.ts     # 新增网络配置文件
│   ├── services/
│   │   ├── network-monitor.ts    # 网络监控服务
│   │   ├── network-switch.ts     # 网络切换服务
│   │   └── network-manager.ts    # 网络管理器
│   ├── client/
│   │   └── substrate-client.ts   # Substrate客户端
│   └── types/
│       └── index.ts              # 类型定义
└── examples/
    └── network-config-examples.ts # 使用示例
```

## 支持的波卡网络

### 1. Polkadot 主网 (polkadot)

- **描述**: 波卡主网络，用于生产环境
- **代币**: DOT (10 小数位)
- **地址前缀**: 0
- **类型**: 主网
- **用途**: 正式交易和治理

```typescript
export const POLKADOT_MAINNET: NetworkConfig = {
  name: 'polkadot',
  displayName: 'Polkadot 主网',
  network: 'polkadot',
  endpoint: 'https://rpc.polkadot.io',
  wsEndpoint: 'wss://rpc.polkadot.io',
  decimals: 10,
  token: 'DOT',
  tokenSymbol: 'DOT',
  prefix: 0,
  genesisHash: '0x91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1c492800da843e8764b',
  blockExplorerUrl: 'https://polkadot.subscan.io',
  metadata: {
    networkId: 0,
    chainType: 'Live',
    ss58Format: 0,
    tokenDecimals: 10,
    tokenSymbol: ['DOT'],
    prefix: 0,
    isTestnet: false
  }
};
```

### 2. Kusama 金丝雀网络 (kusama)

- **描述**: 波卡的金丝雀网络，实验性功能测试
- **代币**: KSM (12 小数位)
- **地址前缀**: 2
- **类型**: 主网
- **用途**: 实验性功能和治理测试

### 3. Paseo 测试网 (paseo)

- **描述**: 波卡官方测试网，取代Rococo
- **代币**: PAS (10 小数位)
- **地址前缀**: 42
- **类型**: 测试网
- **用途**: 开发和测试
- **水龙头**: https://faucet.polkadot.io/

### 4. Westend 测试网 (westend)

- **描述**: 波卡核心开发测试网
- **代币**: WND (12 小数位)
- **地址前缀**: 42
- **类型**: 测试网
- **用途**: 核心功能测试
- **水龙头**: https://faucet.polkadot.io/westend

### 5. AssetHub 资产中心 (assethub)

- **描述**: 波卡资产中心，支持多种资产
- **代币**: DOT (10 小数位)
- **地址前缀**: 0
- **类型**: 主网平行链
- **用途**: 资产管理和智能合约

## 网络参数配置

### 核心参数

| 参数 | 描述 | 示例 |
|------|------|------|
| `name` | 网络标识符 | 'polkadot' |
| `displayName` | 显示名称 | 'Polkadot 主网' |
| `network` | 网络类型 | 'polkadot' |
| `endpoint` | HTTP RPC端点 | 'https://rpc.polkadot.io' |
| `wsEndpoint` | WebSocket端点 | 'wss://rpc.polkadot.io' |
| `decimals` | 代币小数位 | 10 |
| `token` | 代币符号 | 'DOT' |
| `tokenSymbol` | 代币显示符号 | 'DOT' |
| `prefix` | SS58地址前缀 | 0 |
| `genesisHash` | 创世区块哈希 | '0x91b1...' |
| `blockExplorerUrl` | 区块浏览器URL | 'https://polkadot.subscan.io' |

### 元数据配置

```typescript
metadata: {
  networkId: number,           // 网络ID
  chainType: string,           // 链类型 (Live/Test/Dev)
  ss58Format: number,          // SS58格式
  tokenDecimals: number,       // 代币小数位
  tokenSymbol: string[],       // 代币符号数组
  prefix: number,              // 地址前缀
  isTestnet: boolean,          // 是否为测试网
  isParachain: boolean,        // 是否为平行链
  relayChain?: string,         // 中继链名称
  faucetUrl?: string           // 水龙头URL
}
```

## RPC端点配置

### 端点配置策略

每个网络配置多个RPC端点，实现故障转移：

```typescript
export const NETWORK_ENDPOINTS = {
  polkadot: [
    'wss://rpc.polkadot.io',                    // 官方端点
    'wss://polkadot-rpc.dwellir.com',           // Dwellir端点
    'wss://polkadot.api.onfinality.io/public-ws', // OnFinality端点
    'wss://polkadot.publicnode.com',            // PublicNode端点
    'wss://polkadot-mainnet-rpc.itrocket.net'   // ITrocket端点
  ],
  kusama: [
    'wss://rpc.kusama.io',
    'wss://kusama-rpc.dwellir.com',
    'wss://kusama.api.onfinality.io/public-ws',
    'wss://kusama.publicnode.com'
  ],
  // ... 其他网络端点
};
```

### 端点选择算法

1. **优先级排序**: 按响应时间和可用性排序
2. **健康检查**: 定期检测端点健康状态
3. **自动切换**: 失败时自动切换到下一个可用端点
4. **负载均衡**: 分散请求到不同端点

## 网络切换功能

### NetworkSwitchService

核心切换服务，提供以下功能：

- **网络切换**: 切换到指定网络
- **连接管理**: 管理WebSocket连接
- **故障转移**: 自动处理连接失败
- **状态监控**: 监控连接状态变化
- **事件系统**: 提供事件通知机制

```typescript
export class NetworkSwitchService {
  // 切换网络
  async switchNetwork(networkName: string, options?: NetworkSwitchOptions): Promise<void>
  
  // 连接到网络
  private async connect(networkName: string, endpoints: string[], timeout: number): Promise<void>
  
  // 断开连接
  public async disconnect(): Promise<void>
  
  // 获取当前网络配置
  public getCurrentNetworkConfig(): NetworkConfig | null
  
  // 检查连接状态
  public isConnected(): boolean
  
  // 监听事件
  public on(eventType: string, callback: (event: EventData) => void): void
}
```

### NetworkManager

高级网络管理器，整合多个服务：

```typescript
export class PolkadotNetworkManager {
  // 初始化管理器
  async initialize(): Promise<void>
  
  // 切换网络
  async switchNetwork(networkName: string): Promise<void>
  
  // 获取当前网络信息
  getCurrentNetworkInfo(): NetworkInfo | null
  
  // 获取所有网络信息
  getAllNetworksInfo(): Record<string, NetworkInfo>
  
  // 检查网络功能支持
  supportsFeature(networkName: string, feature: string): boolean
  
  // 获取网络健康状态
  getNetworkHealth(): { score: number; status: string; details: any }
}
```

### 网络切换选项

```typescript
export interface NetworkSwitchOptions {
  preserveState?: boolean;        // 保持状态
  reconnectTimeout?: number;      // 重连超时
  fallbackEndpoints?: string[];   // 备用端点
  validateConnection?: boolean;   // 验证连接
  notifyOnSwitch?: boolean;       // 通知切换事件
}
```

## 使用方法

### 基础使用

```typescript
import { connectToPolkadot, switchToPaseo, getNetworkConfigByName } from './src';

// 1. 初始化网络管理器
const manager = await connectToPolkadot({
  defaultNetwork: 'polkadot',
  autoConnect: true,
  enableMonitoring: true
});

// 2. 切换到测试网
await switchToPaseo({
  validateConnection: true,
  notifyOnSwitch: true
});

// 3. 获取网络配置
const config = getNetworkConfigByName('paseo');
console.log('Paseo配置:', config);
```

### 网络监控

```typescript
import { polkadotNetworkManager } from './src';

// 监听网络事件
polkadotNetworkManager.on('switchStart', (event) => {
  console.log(`开始切换: ${event.data.from} -> ${event.data.to}`);
});

polkadotNetworkManager.on('switchComplete', (event) => {
  console.log(`切换完成: ${event.data.network}`);
});

// 获取网络健康状态
const health = polkadotNetworkManager.getNetworkHealth();
console.log('网络健康:', health);
```

### 网络功能检查

```typescript
// 检查网络是否支持特定功能
const supportsStaking = polkadotNetworkManager.supportsFeature('polkadot', 'staking');
const supportsSmartContracts = polkadotNetworkManager.supportsFeature('paseo', 'smart-contracts');

console.log('Polkadot支持质押:', supportsStaking);
console.log('Paseo支持智能合约:', supportsSmartContracts);

// 获取网络组
const group = polkadotNetworkManager.getNetworkGroup('paseo');
console.log('Paseo属于组:', group); // 'testnet'
```

### 高级网络管理

```typescript
// 获取所有网络信息
const allNetworks = polkadotNetworkManager.getAllNetworksInfo();
Object.entries(allNetworks).forEach(([name, info]) => {
  console.log(`${name}: ${info.isActive ? '活跃' : '非活跃'}`);
});

// 获取推荐网络
const recommended = polkadotNetworkManager.getRecommendedNetworks();
console.log('推荐网络:', recommended);

// 网络验证
const validation = polkadotNetworkManager.validateNetworkConfig('paseo');
console.log('配置验证:', validation);
```

## 最佳实践

### 1. 网络选择

```typescript
// 根据环境选择网络
const getNetworkByEnvironment = () => {
  if (process.env.NODE_ENV === 'production') {
    return ['polkadot', 'kusama']; // 生产环境使用主网
  } else {
    return ['paseo', 'westend'];   // 开发环境使用测试网
  }
};
```

### 2. 连接管理

```typescript
// 使用连接池和重连策略
const connectionOptions = {
  timeout: 10000,           // 10秒超时
  retryAttempts: 3,         // 重试3次
  retryDelay: 2000,         // 2秒重试延迟
  enableAutoConnect: true,  // 启用自动重连
  maxConnections: 3         // 最大连接数
};
```

### 3. 错误处理

```typescript
try {
  await switchToPaseo();
} catch (error) {
  if (error.message.includes('timeout')) {
    // 处理超时错误
    console.log('连接超时，尝试备用端点');
  } else if (error.message.includes('network')) {
    // 处理网络错误
    console.log('网络错误，检查网络配置');
  }
}
```

### 4. 性能优化

```typescript
// 启用缓存和监控
const options = {
  enableMonitoring: true,   // 启用性能监控
  cacheConfig: {
    ttl: 300000,            // 5分钟缓存
    maxSize: 1000
  }
};
```

### 5. 安全考虑

```typescript
// 验证网络配置
const validation = manager.validateNetworkConfig(networkName);
if (!validation.isValid) {
  throw new Error(`无效的网络配置: ${validation.errors.join(', ')}`);
}

// 使用HTTPS/WSS端点
const endpoints = getNetworkEndpointsByName(networkName)
  .filter(endpoint => endpoint.startsWith('wss://'));
```

## 故障排除

### 常见问题

#### 1. 连接超时

```typescript
// 症状: 连接请求超时
// 解决方案: 增加超时时间或使用备用端点

await switchToPaseo({
  reconnectTimeout: 15000,  // 增加超时时间
  fallbackEndpoints: [
    'wss://backup-endpoint.example.com'
  ]
});
```

#### 2. 网络切换失败

```typescript
// 症状: 切换到指定网络失败
// 解决方案: 验证网络配置和端点可用性

const config = getNetworkConfigByName('paseo');
const validation = manager.validateNetworkConfig('paseo');
if (!validation.isValid) {
  console.error('网络配置错误:', validation.errors);
}
```

#### 3. WebSocket连接问题

```typescript
// 症状: WebSocket连接不稳定
// 解决方案: 检查网络环境和防火墙设置

// 在Node.js环境中可能需要polyfill
if (typeof window === 'undefined') {
  global.WebSocket = require('ws');
}
```

#### 4. 性能问题

```typescript
// 症状: 响应时间过长
// 解决方案: 使用性能监控和端点选择

const health = manager.getNetworkHealth();
if (health.status === 'poor') {
  // 切换到更快的端点
  await manager.reconnect();
}
```

### 调试技巧

```typescript
// 启用详细日志
process.env.DEBUG = 'polkadot:*';

// 监听所有网络事件
manager.on('*', (event) => {
  console.log(`事件: ${event.type}`, event.data);
});

// 获取详细状态信息
const status = manager.getNetworkStats();
console.log('详细状态:', status);
```

### 日志配置

```typescript
// 配置日志级别
const logConfig = {
  level: 'info',
  transports: {
    console: true,
    file: 'polkadot-network.log'
  }
};
```

## 总结

本配置方案为X402支付系统提供了完整的波卡网络连接解决方案，包括：

- ✅ **完整的网络配置**: 支持5个主要波卡网络
- ✅ **多端点故障转移**: 提高连接可靠性
- ✅ **便捷的切换功能**: 简化网络管理
- ✅ **实时监控**: 监控网络状态和性能
- ✅ **类型安全**: 完整的TypeScript支持
- ✅ **最佳实践**: 包含安全性和性能优化建议

通过这套配置，开发者可以轻松集成波卡网络功能，实现多网络支持和智能切换，为X402支付系统提供强大的区块链基础设施支持。
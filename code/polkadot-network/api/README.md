# Polkadot.js API 集成文档

本文档介绍了如何在X402支付系统中集成Polkadot.js API，包括连接管理、错误处理和重连机制。

## 目录

- [概述](#概述)
- [安装依赖](#安装依赖)
- [快速开始](#快速开始)
- [API管理器](#api管理器)
- [连接管理](#连接管理)
- [错误处理](#错误处理)
- [重连机制](#重连机制)
- [使用示例](#使用示例)
- [最佳实践](#最佳实践)
- [故障排除](#故障排除)

## 概述

Polkadot.js API集成提供了以下功能：

- 🔗 **多网络支持**: 支持Polkadot、Kusama、Westend等网络
- 🔄 **自动重连**: 网络断开时自动重连
- 🛡️ **错误处理**: 完善的错误处理和日志记录
- 📊 **状态监控**: 实时监控连接状态
- ⚡ **高性能**: 连接池和缓存优化
- 📝 **类型安全**: 完整的TypeScript类型定义

## 安装依赖

项目已经包含了必要的依赖：

```bash
npm install @polkadot/api @polkadot/keyring @polkadot/types @polkadot/util @polkadot/util-crypto
npm install eventemitter3 lru-cache rxjs
```

## 快速开始

### 1. 基础连接

```typescript
import { createPolkadotApiManager } from './api/api-manager';
import { NetworkConfig } from './api/types';

const config: NetworkConfig = {
  network: 'polkadot',
  wsUrl: 'wss://rpc.polkadot.io',
  wsOptions: {
    autoConnect: true,
    connectTimeout: 30000,
  },
};

async function main() {
  try {
    // 创建API管理器
    const apiManager = createPolkadotApiManager(config);
    
    // 监听连接事件
    apiManager.on('connected', () => {
      console.log('已连接到Polkadot网络');
    });
    
    // 初始化API
    await apiManager.initialize();
    
    // 获取网络信息
    const networkInfo = await apiManager.getNetworkInfo();
    console.log('网络信息:', networkInfo);
    
    // 清理资源
    await apiManager.destroy();
    
  } catch (error) {
    console.error('连接失败:', error);
  }
}

main();
```

### 2. 账户操作

```typescript
import { createPolkadotApiManager } from './api/api-manager';

async function accountExample() {
  const apiManager = await createPolkadotApiManager(config);
  await apiManager.initialize();
  
  // 获取账户信息
  const address = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
  const accountInfo = await apiManager.getAccountInfo(address);
  console.log('账户信息:', accountInfo);
  
  // 订阅余额变化
  const unsubscribe = apiManager.subscribeBalance(address, (balance) => {
    console.log('余额变化:', balance);
  });
  
  // 10秒后取消订阅
  setTimeout(() => {
    unsubscribe();
  }, 10000);
}
```

### 3. 发送交易

```typescript
import { createPolkadotApiManager } from './api/api-manager';

async function transactionExample() {
  const apiManager = await createPolkadotApiManager(config);
  await apiManager.initialize();
  
  const api = apiManager.getApi();
  const keyring = apiManager.getKeyring();
  
  // 创建签名者
  const signer = keyring.addFromUri('//Alice');
  
  // 创建转账交易
  const transfer = api.tx.balances.transfer(
    '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
    1000000000000 // 1 DOT
  );
  
  // 发送交易
  const result = await apiManager.sendTransaction(signer, transfer);
  console.log('交易哈希:', result.hash);
}
```

## API管理器

### PolkadotApiManager

主要的API管理器类，提供以下功能：

#### 构造函数

```typescript
constructor(config: NetworkConfig)
```

#### 主要方法

| 方法 | 描述 | 返回值 |
|------|------|--------|
| `initialize()` | 初始化API连接 | `Promise<ApiPromise>` |
| `getApi()` | 获取API实例 | `ApiPromise` |
| `isConnected()` | 检查连接状态 | `boolean` |
| `reconnect()` | 手动重连 | `Promise<void>` |
| `disconnect()` | 断开连接 | `Promise<void>` |
| `getNetworkInfo()` | 获取网络信息 | `Promise<NetworkInfo>` |
| `getAccountInfo(address)` | 获取账户信息 | `Promise<AccountInfo>` |
| `sendTransaction(signer, extrinsic)` | 发送交易 | `Promise<TransactionResult>` |
| `subscribeNewBlocks(callback)` | 订阅新区块 | `() => void` |
| `subscribeBalance(address, callback)` | 订阅余额变化 | `() => void` |
| `destroy()` | 清理资源 | `Promise<void>` |

#### 事件

| 事件 | 描述 |
|------|------|
| `initialized` | API初始化完成 |
| `connected` | 连接成功 |
| `disconnected` | 连接断开 |
| `connectionError` | 连接错误 |
| `connectionStatusChanged` | 连接状态变化 |
| `reconnectAttempt` | 重连尝试 |
| `reconnected` | 重连成功 |
| `reconnectFailed` | 重连失败 |
| `transactionSending` | 交易发送中 |
| `transactionSent` | 交易已发送 |

## 连接管理

### ConnectionManager

负责管理网络连接状态。

```typescript
const connectionManager = new ConnectionManager(config);

// 监听连接状态
connectionManager.on('statusChanged', (status) => {
  console.log('连接状态:', status);
});

// 获取连接信息
const info = connectionManager.getConnectionInfo();
console.log('连接信息:', info);
```

### 支持的网络

```typescript
// Polkadot主网
const polkadotConfig: NetworkConfig = {
  network: 'polkadot',
  wsUrl: 'wss://rpc.polkadot.io',
};

// Kusama网络
const kusamaConfig: NetworkConfig = {
  network: 'kusama',
  wsUrl: 'wss://kusama-rpc.polkadot.io',
};

// Westend测试网
const westendConfig: NetworkConfig = {
  network: 'westend',
  wsUrl: 'wss://westend-rpc.polkadot.io',
};

// 自定义网络
const customConfig: NetworkConfig = {
  network: 'custom',
  wsUrl: 'wss://your-custom-endpoint.com',
};
```

## 错误处理

### ErrorHandler

提供完善的错误处理机制。

```typescript
const errorHandler = new ErrorHandler();

try {
  await apiManager.initialize();
} catch (error) {
  const errorInfo = errorHandler.handleError(error, '初始化失败');
  console.log('错误信息:', errorInfo);
  
  // 检查是否可恢复
  if (errorInfo.recoverable) {
    console.log('错误可恢复，可以重试');
  }
}

// 获取错误统计
const stats = errorHandler.getErrorStats();
console.log('错误统计:', stats);

// 分析错误模式
const patterns = errorHandler.analyzeErrorPatterns();
console.log('错误模式:', patterns);
```

### 错误类型

- **网络错误**: 连接超时、网络不可达等
- **RPC错误**: 远程过程调用错误
- **交易错误**: 交易执行失败
- **配置错误**: 网络配置错误

## 重连机制

### ReconnectManager

自动重连机制，确保连接稳定性。

```typescript
const reconnectManager = new ReconnectManager(connectionManager, {
  maxAttempts: 10,        // 最大重连次数
  delay: 1000,            // 初始延迟（毫秒）
  backoffMultiplier: 1.5, // 退避倍数
  maxDelay: 30000,        // 最大延迟
});

// 启用自动重连
reconnectManager.enableAutoReconnect();

// 监听重连事件
reconnectManager.on('reconnectAttempt', (attempt) => {
  console.log(`重连尝试 ${attempt}`);
});

reconnectManager.on('reconnected', () => {
  console.log('重连成功');
});

// 手动重连
await reconnectManager.reconnect();
```

### 重连策略

1. **指数退避**: 重连延迟逐渐增加
2. **最大重试次数**: 避免无限重连
3. **状态监控**: 实时监控连接状态
4. **错误分析**: 分析错误类型决定是否重连

## 使用示例

### 完整示例

查看 `examples.ts` 文件中的详细示例：

```typescript
import { 
  basicConnectionExample,
  accountInfoExample,
  transactionExample,
  subscriptionExample,
  errorHandlingExample,
  reconnectionExample,
  networkSwitchingExample,
  batchOperationsExample,
} from './api/examples';

// 运行所有示例
async function runExamples() {
  await basicConnectionExample();
  await accountInfoExample();
  await transactionExample();
  await subscriptionExample();
  await errorHandlingExample();
  await reconnectionExample();
  await networkSwitchingExample();
  await batchOperationsExample();
}
```

### 高级用法

#### 1. 多网络管理

```typescript
class MultiNetworkManager {
  private managers: Map<string, PolkadotApiManager> = new Map();
  
  async addNetwork(name: string, config: NetworkConfig) {
    const manager = createPolkadotApiManager(config);
    await manager.initialize();
    this.managers.set(name, manager);
  }
  
  getNetwork(name: string): PolkadotApiManager | undefined {
    return this.managers.get(name);
  }
  
  async switchNetwork(from: string, to: string) {
    const fromManager = this.managers.get(from);
    const toManager = this.managers.get(to);
    
    if (fromManager) {
      await fromManager.disconnect();
    }
    
    if (toManager) {
      await toManager.reconnect();
    }
  }
}
```

#### 2. 批量操作

```typescript
async function batchAccountOperations(addresses: string[]) {
  const apiManager = await createPolkadotApiManager(config);
  await apiManager.initialize();
  
  // 并行获取多个账户信息
  const accountPromises = addresses.map(address => 
    apiManager.getAccountInfo(address).catch(error => ({
      address,
      error: error.message,
    }))
  );
  
  const results = await Promise.all(accountPromises);
  return results;
}
```

#### 3. 订阅管理

```typescript
class SubscriptionManager {
  private subscriptions: Map<string, () => void> = new Map();
  
  async subscribeToBlocks(apiManager: PolkadotApiManager) {
    const unsubscribe = apiManager.subscribeNewBlocks((block) => {
      console.log(`新区块: #${block.number}`);
    });
    
    this.subscriptions.set('blocks', unsubscribe);
  }
  
  async subscribeToBalance(apiManager: PolkadotApiManager, address: string) {
    const unsubscribe = apiManager.subscribeBalance(address, (balance) => {
      console.log(`余额变化: ${JSON.stringify(balance)}`);
    });
    
    this.subscriptions.set(`balance-${address}`, unsubscribe);
  }
  
  unsubscribeAll() {
    this.subscriptions.forEach((unsubscribe) => unsubscribe());
    this.subscriptions.clear();
  }
}
```

## 最佳实践

### 1. 连接管理

```typescript
// ✅ 推荐：使用连接池
const apiManager = createPolkadotApiManager(config);
await apiManager.initialize();

// ✅ 推荐：监听连接状态
apiManager.on('connectionError', (error) => {
  console.error('连接错误:', error);
});

// ❌ 避免：频繁创建和销毁连接
for (let i = 0; i < 100; i++) {
  const manager = createPolkadotApiManager(config);
  await manager.initialize();
  await manager.destroy();
}
```

### 2. 错误处理

```typescript
// ✅ 推荐：使用try-catch处理错误
try {
  const result = await apiManager.getAccountInfo(address);
  return result;
} catch (error) {
  const errorInfo = errorHandler.handleError(error, '获取账户信息');
  if (!errorInfo.recoverable) {
    throw error;
  }
  // 重试逻辑
  return await retryOperation();
}

// ✅ 推荐：检查连接状态
if (!apiManager.isConnected()) {
  await apiManager.reconnect();
}
```

### 3. 资源管理

```typescript
// ✅ 推荐：及时清理资源
async function cleanup() {
  await apiManager.destroy();
  subscriptions.unsubscribeAll();
}

// ✅ 推荐：使用try-finally确保清理
async function withCleanup() {
  try {
    await apiManager.initialize();
    // 业务逻辑
  } finally {
    await apiManager.destroy();
  }
}
```

### 4. 性能优化

```typescript
// ✅ 推荐：使用缓存
const networkInfo = await apiManager.getNetworkInfo(); // 首次调用
const cachedInfo = await apiManager.getNetworkInfo(); // 从缓存获取

// ✅ 推荐：批量操作
const results = await Promise.all([
  apiManager.getAccountInfo(address1),
  apiManager.getAccountInfo(address2),
  apiManager.getAccountInfo(address3),
]);

// ✅ 推荐：合理使用订阅
const unsubscribe = apiManager.subscribeBalance(address, callback);
// 及时取消订阅，避免内存泄漏
```

## 故障排除

### 常见问题

#### 1. 连接超时

```typescript
// 增加超时时间
const config: NetworkConfig = {
  wsOptions: {
    connectTimeout: 60000, // 60秒
  },
  timeout: 60000,
};
```

#### 2. WebSocket连接失败

```typescript
// 检查网络配置
const config: NetworkConfig = {
  wsUrl: 'wss://rpc.polkadot.io', // 确保URL正确
  wsOptions: {
    protocols: ['polkadot'], // 指定协议
  },
};
```

#### 3. 交易失败

```typescript
// 检查余额和费用
const accountInfo = await apiManager.getAccountInfo(address);
console.log('余额:', accountInfo.balance);

// 检查交易参数
const transfer = api.tx.balances.transfer(recipient, amount);
console.log('交易详情:', transfer.toHuman());
```

#### 4. 内存泄漏

```typescript
// ✅ 及时取消订阅
const unsubscribe = apiManager.subscribeNewBlocks(callback);
process.on('SIGINT', () => {
  unsubscribe();
  apiManager.destroy();
});
```

### 调试技巧

```typescript
// 启用详细日志
import { WsProvider } from '@polkadot/api';

const provider = new WsProvider('wss://rpc.polkadot.io', {
  // 启用调试模式
  debug: true,
});

// 监听所有事件
apiManager.on('anyEvent', (data) => {
  console.log('事件:', data);
});

// 检查连接状态
const status = connectionManager.getConnectionInfo();
console.log('连接状态:', status);
```

### 性能监控

```typescript
// 监控连接性能
const startTime = Date.now();
await apiManager.initialize();
const connectTime = Date.now() - startTime;
console.log(`连接耗时: ${connectTime}ms`);

// 监控API调用性能
const apiCallStart = Date.now();
const result = await apiManager.getNetworkInfo();
const apiCallTime = Date.now() - apiCallStart;
console.log(`API调用耗时: ${apiCallTime}ms`);
```

## 总结

Polkadot.js API集成为X402支付系统提供了完整的区块链网络连接能力。通过合理使用连接管理、错误处理和重连机制，可以构建稳定可靠的去中心化支付系统。

如有问题，请参考示例代码或联系开发团队。
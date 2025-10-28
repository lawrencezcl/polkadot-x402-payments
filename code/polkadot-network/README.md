# 波卡网络连接和集成系统

一个完整的波卡区块链网络连接和集成系统，支持多网络连接、钱包管理、网络监控和性能优化。

## 功能特性

### 🌐 多网络支持
- **Polkadot 主网** - 完整的波卡生态
- **Kusama 金丝雀网络** - 实验性功能测试
- **Westend 测试网** - 开发和测试环境
- **Rococo 中继链测试网** - 平行链测试
- **Statemine 平行链** - 资产管理和NFT

### 🔗 网络连接管理
- 自动连接和重连机制
- 多端点故障转移
- 连接状态监控
- 健康检查和性能评估

### 💼 钱包集成
- **Polkadot.js** - 官方浏览器扩展
- **Talisman** - 多平台钱包
- **SubWallet** - 移动端友好钱包
- **MetaMask** - 以太坊兼容钱包
- **Ledger** - 硬件钱包支持
- **Parity Signer** - 离线签名

### 📊 网络监控
- 实时连接状态监控
- 网络性能指标
- 区块同步状态
- 交易确认跟踪
- 健康分数评估

### ⚡ 性能优化
- 智能缓存机制
- 请求去重和批处理
- 网络延迟优化
- 资源使用监控

### 🛡️ 安全特性
- 端到端加密
- 签名验证
- 交易安全检查
- 恶意节点过滤

## 安装

```bash
# 克隆项目
git clone <repository-url>
cd polkadot-network

# 安装依赖
npm install

# 构建项目
npm run build

# 开发模式
npm run dev
```

## 快速开始

### 基础用法

```typescript
import { polkadotNetworkManager, connectToPolkadot } from './src';

// 初始化网络管理器
const networkManager = await connectToPolkadot({
  timeout: 10000,
  retryAttempts: 3,
  enableAutoConnect: true
});

// 切换到 Kusama 网络
await networkManager.switchNetwork('kusama');

// 获取账户余额
const balance = await networkManager.getBalance('your-address');
console.log('Balance:', balance);

// 获取最新区块
const blockNumber = await networkManager.getLatestBlockNumber();
console.log('Latest block:', blockNumber);
```

### 钱包集成

```typescript
import { getWallet } from './src';

const wallet = getWallet();

// 获取可用钱包
const availableWallets = wallet.getAvailableWallets();
console.log('Available wallets:', availableWallets);

// 连接钱包
const accounts = await wallet.connectWallet('Polkadot.js');
console.log('Connected accounts:', accounts);

// 创建新账户
const { address, mnemonic } = await wallet.createAccount();
console.log('New account:', address);
console.log('Mnemonic:', mnemonic);
```

### 网络监控

```typescript
import { polkadotNetworkManager } from './src';

const monitor = networkManager.getMonitor();

// 订阅连接状态变化
monitor.subscribe('connectionChange', (event) => {
  console.log('Connection changed:', event.data);
});

// 订阅健康检查结果
monitor.subscribe('healthCheck', (event) => {
  console.log('Health check:', event.data);
});

// 获取网络状态
const status = networkManager.getNetworkStatus();
console.log('Network status:', status);

// 获取性能指标
const metrics = networkManager.getPerformanceMetrics();
console.log('Performance metrics:', metrics);
```

### 交易操作

```typescript
// 发送交易
const hash = await networkManager.sendTransaction(
  'from-address',
  'to-address',
  '1000000000', // 1 DOT in wei
  { 
    nonce: 0,
    era: 64
  }
);

console.log('Transaction hash:', hash);
```

## API 参考

### PolkadotNetworkManager

主要的网络管理器类，提供完整的波卡网络集成功能。

#### 方法

- `initialize(options?)` - 初始化网络管理器
- `switchNetwork(networkName, options?)` - 切换网络
- `getCurrentNetwork()` - 获取当前网络配置
- `getBalance(address)` - 获取账户余额
- `getLatestBlockNumber()` - 获取最新区块号
- `sendTransaction(from, to, amount, options?)` - 发送交易
- `isConnected()` - 检查连接状态
- `disconnect()` - 断开连接

### NetworkMonitor

网络监控服务，提供实时网络状态监控。

#### 方法

- `startMonitoring()` - 开始监控
- `stopMonitoring()` - 停止监控
- `getStatus()` - 获取网络状态
- `getPerformanceMetrics()` - 获取性能指标
- `subscribe(eventType, callback)` - 订阅事件
- `getBestEndpoint(endpoints)` - 获取最佳端点

### WalletService

钱包服务，提供多钱包支持和账户管理。

#### 方法

- `getWallets()` - 获取所有钱包
- `getAvailableWallets()` - 获取可用钱包
- `connectWallet(walletName)` - 连接钱包
- `disconnectWallet(walletName)` - 断开钱包
- `createAccount(network?)` - 创建账户
- `importAccount(privateKey, network?)` - 导入账户
- `sendTransaction(from, to, amount, options?)` - 发送交易

### SubstrateClient

Substrate API 客户端，提供底层网络交互。

#### 方法

- `connect(networkConfig, options?)` - 连接到网络
- `disconnect()` - 断开连接
- `getApi()` - 获取 API 实例
- `getBalance(address)` - 获取余额
- `getLatestBlockNumber()` - 获取最新区块
- `getBlock(blockHash?)` - 获取区块
- `sendTransaction(from, to, amount, options?)` - 发送交易

## 配置

### 网络配置

```typescript
import { NETWORKS } from './src/config/networks';

// 自定义网络配置
const customNetwork: NetworkConfig = {
  name: 'custom',
  displayName: 'Custom Network',
  network: 'custom',
  endpoint: 'https://custom-rpc.io',
  wsEndpoint: 'wss://custom-rpc.io',
  decimals: 12,
  token: 'CUSTOM',
  tokenSymbol: 'CUSTOM',
  prefix: 42,
  genesisHash: '0x...',
  blockExplorerUrl: 'https://custom.subscan.io'
};
```

### 缓存配置

```typescript
import { CACHE_CONFIG, BALANCE_CACHE_TTL } from './src/config/networks';

// 自定义缓存配置
const customCacheConfig = {
  ttl: 600000, // 10分钟
  maxSize: 2000,
  enableCompression: true
};
```

### 连接选项

```typescript
const connectionOptions: ConnectionOptions = {
  timeout: 15000,        // 连接超时
  retryAttempts: 5,      // 重试次数
  retryDelay: 3000,      // 重试延迟
  enableAutoConnect: true, // 自动重连
  maxConnections: 3      // 最大连接数
};
```

## 事件系统

系统提供完整的事件驱动架构，支持以下事件类型：

### 连接事件
- `connectionChange` - 连接状态变化
- `connected` - 连接成功
- `disconnected` - 连接断开
- `error` - 连接错误

### 钱包事件
- `walletConnected` - 钱包连接
- `walletDisconnected` - 钱包断开
- `accountCreated` - 账户创建
- `accountImported` - 账户导入
- `balanceUpdate` - 余额更新
- `transactionSent` - 交易发送
- `transactionError` - 交易错误

### 监控事件
- `healthCheck` - 健康检查
- `healthScoreChange` - 健康分数变化
- `performanceUpdate` - 性能更新

## 性能优化

### 缓存策略
- **余额缓存** - 30秒TTL，减少重复请求
- **区块缓存** - 1分钟TTL，提升区块查询性能
- **交易缓存** - 2分钟TTL，避免重复交易查询
- **元数据缓存** - 1小时TTL，减少网络负载

### 网络优化
- **端点选择** - 自动选择延迟最低的端点
- **连接池** - 复用连接，减少建立连接开销
- **请求批处理** - 合并多个请求，减少网络往返
- **智能重连** - 指数退避重连策略

## 安全考虑

### 私钥安全
- 私钥从不存储在本地
- 使用浏览器扩展或硬件钱包
- 支持离线签名

### 网络安全
- 验证节点证书
- 过滤恶意节点
- 加密通信

### 交易安全
- 交易签名验证
- 余额检查
- 手续费估算

## 故障排除

### 常见问题

#### 连接失败
```typescript
// 检查网络状态
const status = networkManager.getNetworkStatus();
if (!status.isConnected) {
  console.error('Connection failed:', status.error);
  
  // 尝试重置连接
  await networkManager.resetConnection();
}
```

#### 钱包连接问题
```typescript
// 检查可用钱包
const wallets = wallet.getAvailableWallets();
console.log('Available wallets:', wallets);

// 检查扩展安装
if (wallets.length === 0) {
  console.log('Please install a wallet extension');
}
```

#### 性能问题
```typescript
// 检查性能指标
const metrics = networkManager.getPerformanceMetrics();
if (metrics.responseTime > 5000) {
  console.log('High latency detected, consider switching endpoint');
}
```

## 开发指南

### 添加新网络
1. 在 `src/config/networks.ts` 中添加网络配置
2. 更新 `NETWORK_ENDPOINTS` 配置
3. 测试网络连接和功能

### 添加新钱包
1. 在 `WalletService` 中添加钱包类型
2. 实现连接逻辑
3. 添加钱包图标和配置
4. 测试钱包功能

### 扩展监控指标
1. 在 `NetworkMonitor` 中添加新指标
2. 实现数据收集逻辑
3. 添加事件触发
4. 更新性能阈值

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

## 支持

如有问题，请创建 Issue 或联系开发团队。
# 以太坊桥接功能

支持X402跨链支付的以太坊桥接功能实现。

## 功能特性

### 🔗 核心功能
- **Web3集成**: 完整的以太坊网络交互支持
- **跨链桥接**: ETH/DOT跨链资产转移
- **资产锁定/解锁**: 安全的跨链资产托管机制
- **交易验证**: 全面的交易状态验证系统
- **网络监控**: 实时网络状态监控和告警

### 🛡️ 安全特性
- 交易状态验证
- 资产锁定机制
- 多重确认机制
- 网络健康检查
- 错误处理和恢复

### 📊 监控特性
- 实时网络状态监控
- 交易确认数跟踪
- Gas价格监控
- 网络延迟检测
- 性能指标收集

## 安装依赖

```bash
npm install
```

## 环境配置

创建 `.env` 文件并配置以下环境变量：

```env
# 以太坊网络配置
ETHEREUM_MAINNET_RPC=https://mainnet.infura.io/v3/YOUR_PROJECT_ID
ETHEREUM_MAINNET_WS=wss://mainnet.infura.io/ws/v3/YOUR_PROJECT_ID
ETHEREUM_GOERLI_RPC=https://goerli.infura.io/v3/YOUR_PROJECT_ID
ETHEREUM_GOERLI_WS=wss://goerli.infura.io/ws/v3/YOUR_PROJECT_ID
ETHEREUM_SEPOLIA_RPC=https://sepolia.infura.io/v3/YOUR_PROJECT_ID
ETHEREUM_SEPOLIA_WS=wss://sepolia.infura.io/ws/v3/YOUR_PROJECT_ID

# 私钥配置
ETHEREUM_PRIVATE_KEY=your_private_key_here

# 合约地址配置
BRIDGE_CONTRACT_MAINNET=0x...
BRIDGE_CONTRACT_GOERLI=0x...
BRIDGE_CONTRACT_SEPOLIA=0x...

# 日志级别
LOG_LEVEL=info
```

## 使用方法

### 基本使用

```typescript
import { createBridgeManager } from './src/index';
import { BRIDGE_CONFIGS } from './src/config';

// 创建桥接管理器
const manager = await createBridgeManager(BRIDGE_CONFIGS.SEPOLIA);

// 检查网络状态
const networkStatus = await manager.getNetworkStatus();
console.log('网络状态:', networkStatus);

// 获取支持的代币
const supportedTokens = manager.getSupportedTokens();
console.log('支持的代币:', supportedTokens);

// 关闭管理器
await manager.shutdown();
```

### ETH跨链转移

```typescript
import { quickLockETH } from './src/index';
import { BRIDGE_CONFIGS } from './src/config';

const fromAddress = '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1';
const toAddress = '0x8ba1f109551bD432803012645Hac136c22c17F9c';
const targetChain = 'polkadot';
const amount = '0.1';

const transaction = await quickLockETH(
  fromAddress,
  toAddress,
  targetChain,
  amount,
  BRIDGE_CONFIGS.SEPOLIA
);

console.log('ETH锁定交易:', transaction);
```

### ERC20代币跨链转移

```typescript
import { quickLockToken } from './src/index';
import { BRIDGE_CONFIGS } from './src/config';

const fromAddress = '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1';
const toAddress = '0x8ba1f109551bD432803012645Hac136c22c17F9c';
const targetChain = 'polkadot';
const tokenAddress = '0xA0b86a33E6441E6C31EdaE3Fe9BFD8c5D7d4e6d2'; // USDC
const amount = '100';

const transaction = await quickLockToken(
  fromAddress,
  toAddress,
  targetChain,
  tokenAddress,
  amount,
  BRIDGE_CONFIGS.SEPOLIA
);

console.log('代币锁定交易:', transaction);
```

### 高级使用

```typescript
import { EthereumBridgeManager } from './src/index';
import { BRIDGE_CONFIGS } from './src/config';

const manager = new EthereumBridgeManager(BRIDGE_CONFIGS.SEPOLIA);
await manager.initialize();

// 获取各个组件
const web3Integration = manager.getWeb3Integration();
const assetManager = manager.getAssetManager();
const transactionVerifier = manager.getTransactionVerifier();
const networkMonitor = manager.getNetworkMonitor();

// 验证交易
const mockTransaction = {
  id: 'test-transaction-123',
  fromChain: 'ethereum',
  toChain: 'polkadot',
  fromAddress: '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1',
  toAddress: '0x8ba1f109551bD432803012645Hac136c22c17F9c',
  amount: '1.0',
  txHash: '0x1234567890abcdef...',
  status: 'pending',
  timestamp: Date.now(),
  confirmations: 0,
  requiredConfirmations: 12
};

const verificationResult = await manager.verifyTransaction(mockTransaction);
console.log('交易验证结果:', verificationResult);

// 获取监控报告
const report = manager.generateReport();
console.log('监控报告:', report);

// 检查网络健康状态
const health = manager.checkNetworkHealth();
console.log('网络健康状态:', health);

await manager.shutdown();
```

### 事件监听

```typescript
import { createBridgeManager } from './src/index';
import { BRIDGE_CONFIGS } from './src/config';

const manager = await createBridgeManager(BRIDGE_CONFIGS.SEPOLIA);

// 监听新区块
const web3Integration = manager.getWeb3Integration();
const subscriptionId = web3Integration.subscribeToNewBlocks((blockNumber) => {
  console.log(`新区块: ${blockNumber}`);
});

// 监听合约事件
const bridgeContract = manager.getBridgeContract();

// 监听资产锁定事件
const lockListenerId = bridgeContract.subscribeToAssetLocked((event) => {
  console.log('资产锁定事件:', event);
});

// 监听资产解锁事件
const unlockListenerId = bridgeContract.subscribeToAssetUnlocked((event) => {
  console.log('资产解锁事件:', event);
});

// 监听交易状态更新事件
const statusListenerId = bridgeContract.subscribeToTransactionStatusUpdated((event) => {
  console.log('交易状态更新事件:', event);
});

// 取消订阅
web3Integration.unsubscribe(subscriptionId);
bridgeContract.unsubscribe(lockListenerId);
bridgeContract.unsubscribe(unlockListenerId);
bridgeContract.unsubscribe(statusListenerId);

await manager.shutdown();
```

## API参考

### EthereumBridgeManager

主要的桥接管理器类，提供所有核心功能。

#### 方法

- `initialize()`: 初始化桥接管理器
- `shutdown()`: 关闭桥接管理器
- `lockETH(from, to, chain, amount)`: 锁定ETH
- `lockToken(from, to, chain, token, amount)`: 锁定代币
- `approveToken(token, owner, amount)`: 批准代币授权
- `verifyTransaction(tx, options)`: 验证交易
- `getNetworkStatus()`: 获取网络状态
- `getLockedAssets(address)`: 获取锁定资产
- `getBridgeFee(amount)`: 获取桥接费用
- `checkNetworkHealth()`: 检查网络健康状态
- `generateReport()`: 生成监控报告

### Web3Integration

Web3集成模块，提供与以太坊网络的底层交互。

#### 方法

- `checkConnection()`: 检查连接状态
- `getNetworkStatus()`: 获取网络状态
- `getBalance(address)`: 获取账户余额
- `getTokenBalance(token, holder)`: 获取代币余额
- `getGasPrice()`: 获取Gas价格
- `subscribeToNewBlocks(callback)`: 订阅新区块
- `subscribeToTransaction(txHash, callback)`: 订阅交易

### BridgeContractHandler

桥接合约交互模块，处理与智能合约的交互。

#### 方法

- `lockAsset(txId, chain, recipient, token, amount)`: 锁定资产
- `unlockAsset(txId, recipient, token, amount)`: 解锁资产
- `getLockedAssets(address)`: 获取锁定资产
- `getTransactionStatus(txId)`: 获取交易状态
- `getBridgeFee(amount)`: 获取桥接费用
- `subscribeToAssetLocked(callback)`: 监听资产锁定事件
- `subscribeToAssetUnlocked(callback)`: 监听资产解锁事件

### AssetManager

资产管理模块，处理资产锁定和解锁逻辑。

#### 方法

- `lockETH(from, to, chain, amount)`: 锁定ETH
- `lockToken(from, to, chain, token, amount)`: 锁定代币
- `approveToken(token, owner, amount)`: 批准代币授权
- `getLockedAssets(address)`: 获取锁定资产
- `validateLockParams(amount, token, from)`: 验证锁定参数
- `getSupportedTokens()`: 获取支持的代币列表

### TransactionVerifier

交易验证模块，提供全面的交易验证功能。

#### 方法

- `verifyTransaction(tx, options)`: 验证交易
- `verifyBatchTransactions(txs, options)`: 批量验证交易
- `validateTransactionFormat(tx)`: 验证交易格式
- `getVerificationStats()`: 获取验证统计

### NetworkMonitor

网络监控模块，提供实时网络监控和告警。

#### 方法

- `startMonitoring()`: 开始监控
- `stopMonitoring()`: 停止监控
- `getCurrentStatus()`: 获取当前状态
- `checkNetworkHealth()`: 检查网络健康
- `getNetworkStats()`: 获取网络统计
- `generateReport()`: 生成监控报告

## 配置说明

### 网络配置

支持以下网络：
- `MAINNET`: 以太坊主网
- `GOERLI`: Goerli测试网
- `SEPOLIA`: Sepolia测试网

### 合约配置

每个网络都需要配置对应的合约地址和RPC节点。

### 监控配置

可配置监控间隔、告警阈值等参数。

## 开发

### 构建项目

```bash
npm run build
```

### 运行测试

```bash
npm test
```

### 运行示例

```bash
npm run dev
```

### 代码检查

```bash
npm run lint
```

## 故障排除

### 常见问题

1. **网络连接失败**
   - 检查RPC URL是否正确
   - 确认网络连接正常
   - 验证API密钥是否有效

2. **合约交互失败**
   - 确认合约地址正确
   - 检查合约是否已部署
   - 验证网络ID是否匹配

3. **交易验证失败**
   - 检查交易哈希是否有效
   - 确认交易是否已确认
   - 验证网络状态

4. **Gas费用过高**
   - 检查当前Gas价格
   - 调整Gas限制
   - 等待网络拥堵缓解

### 日志调试

设置日志级别为debug以获取详细信息：

```env
LOG_LEVEL=debug
```

日志文件位置：
- `logs/ethereum-bridge.log`: 主日志
- `logs/web3-integration.log`: Web3集成日志
- `logs/bridge-contract.log`: 合约交互日志
- `logs/asset-manager.log`: 资产管理日志
- `logs/transaction-verifier.log`: 交易验证日志
- `logs/network-monitor.log`: 网络监控日志

## 许可证

MIT License

## 贡献

欢迎提交Issue和Pull Request！
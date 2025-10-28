# X402 智能合约交互SDK

一个功能完整的X402智能合约交互SDK，提供与Ink!智能合约的全面交互功能。

## 特性

- ✅ **完整的合约交互** - 支持所有合约方法的调用和查询
- ✅ **事件监听系统** - 实时监听合约事件和SDK状态变化
- ✅ **交易管理** - 支持交易签名、发送、验证和状态跟踪
- ✅ **错误处理** - 完善的错误处理和重试机制
- ✅ **性能监控** - 内置性能指标收集和分析
- ✅ **插件系统** - 可扩展的插件架构
- ✅ **日志系统** - 灵活的日志记录和管理
- ✅ **类型安全** - 完整的TypeScript类型定义
- ✅ **批量操作** - 支持批量交易和查询
- ✅ **缓存机制** - 内置查询结果缓存
- ✅ **验证系统** - 参数验证和数据校验

## 安装

```bash
npm install @x402/smart-contract-sdk
# 或
yarn add @x402/smart-contract-sdk
# 或
pnpm add @x402/smart-contract-sdk
```

## 快速开始

### 基础使用

```typescript
import { createSDK } from '@x402/smart-contract-sdk';

async function main() {
  // 创建SDK实例
  const sdk = createSDK('development', 'development');
  
  try {
    // 初始化SDK
    await sdk.initialize();
    
    // 加载账户
    await sdk.loadAccount('your mnemonic phrase');
    
    // 创建支付
    const paymentId = await sdk.createPayment({
      recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      amount: '1000000000000', // 1 DOT
      expiry: Date.now() + 3600000, // 1小时后过期
      description: '示例支付',
      paymentType: 'Regular'
    });
    
    console.log('支付创建成功:', paymentId);
    
    // 执行支付
    const result = await sdk.executePayment(paymentId);
    console.log('交易结果:', result);
    
  } catch (error) {
    console.error('操作失败:', error);
  } finally {
    sdk.disconnect();
  }
}

main();
```

### 事件监听

```typescript
import { createSDK, Events } from '@x402/smart-contract-sdk';

const sdk = createSDK();

await sdk.initialize();

// 监听SDK事件
sdk.on(Events.INITIALIZED, () => {
  console.log('SDK已初始化');
});

sdk.on(Events.PAYMENT_CREATED, (event) => {
  console.log('支付创建事件:', event.data);
});

// 订阅合约事件
const subscriptionId = sdk.subscribeToEvents(
  Events.PAYMENT_EXECUTED,
  (event) => {
    console.log('支付执行事件:', event.data);
  }
);

// 取消订阅
sdk.unsubscribeFromEvents(subscriptionId);
```

### 错误处理

```typescript
import { createSDK, X402SDKError } from '@x402/smart-contract-sdk';

const sdk = createSDK();

try {
  await sdk.initialize();
} catch (error) {
  if (error instanceof X402SDKError) {
    console.error('SDK错误:', {
      code: error.code,
      message: error.message,
      retryable: error.retryable
    });
  } else {
    console.error('未知错误:', error);
  }
}
```

### 性能监控

```typescript
const sdk = createSDK();

await sdk.initialize();

// 执行一些操作...

// 获取性能指标
const metrics = sdk.getMetrics();
console.log('性能指标:', {
  总交易数: metrics.sdk.totalTransactions,
  成功率: `${(metrics.sdk.successfulTransactions / metrics.sdk.totalTransactions * 100).toFixed(2)}%`,
  平均响应时间: `${metrics.performance.averageResponseTime.toFixed(2)}ms`
});
```

## API文档

### SDK类

#### `X402ContractSDK`

主要的SDK类，提供所有合约交互功能。

##### 构造函数

```typescript
constructor(
  networkConfig?: Partial<NetworkConfig>,
  contractConfig?: Partial<ContractConfig>,
  sdkConfig?: Partial<SDKConfig>,
  options?: {
    errorHandler?: ErrorHandler;
    eventManager?: EventManager;
    metricsManager?: SDKMetricsManager;
    gasAnalyzer?: GasAnalyzer;
    networkMonitor?: NetworkMonitor;
    pluginManager?: PluginManager;
    logger?: Logger;
  }
)
```

##### 主要方法

###### 初始化和连接

- `initialize(): Promise<void>` - 初始化SDK
- `disconnect(): void` - 断开连接
- `isConnectedToNetwork(): boolean` - 检查连接状态
- `isInitialized(): boolean` - 检查初始化状态

###### 账户管理

- `loadAccount(mnemonicOrPrivateKey: string, type?: 'mnemonic' | 'privateKey'): Promise<void>` - 加载账户
- `getCurrentAccount(): KeyringPair | null` - 获取当前账户
- `getBalance(accountAddress?: string): Promise<BalanceInfo>` - 获取账户余额

###### 支付操作

- `createPayment(paymentRequest: PaymentRequest): Promise<string>` - 创建支付
- `executePayment(paymentId: string): Promise<TransactionResult>` - 执行支付
- `cancelPayment(paymentId: string): Promise<TransactionResult>` - 取消支付
- `getPayment(paymentId: string): Promise<Payment | null>` - 获取支付信息

###### 资金操作

- `deposit(amount: string): Promise<TransactionResult>` - 充值余额
- `withdraw(amount: string): Promise<TransactionResult>` - 提现余额

###### 合约信息

- `getContractInfo(): Promise<any>` - 获取合约信息
- `callContract(call: ContractCall): Promise<ContractResponse>` - 调用合约方法
- `queryContract(query: ContractQuery): Promise<ContractResponse>` - 查询合约状态

###### 交易管理

- `verifyTransaction(hash: string): Promise<TransactionResult>` - 验证交易状态

###### 事件管理

- `subscribeToEvents(eventName: string, callback: (event: EventData) => void): string` - 订阅事件
- `unsubscribeFromEvents(subscriptionId: string): boolean` - 取消事件订阅

###### 监控和统计

- `getMetrics()` - 获取性能指标
- `getState(): SDKState` - 获取SDK状态

### 类型定义

#### 基础类型

```typescript
interface NetworkConfig {
  name: string;
  rpcUrl: string;
  chainId?: number;
  decimals?: number;
  symbol?: string;
}

interface ContractConfig {
  address: string;
  abi: any;
  network: string;
}

interface PaymentRequest {
  recipient: string;
  amount: string;
  expiry: number;
  description: string;
  paymentType?: 'Regular' | 'Subscription' | 'Installment' | 'Escrow';
  metadata?: string;
}

interface TransactionResult {
  hash: string;
  status: 'pending' | 'success' | 'error' | 'finalized';
  blockNumber?: number;
  blockHash?: string;
  error?: string;
  timestamp?: number;
}
```

#### 配置类型

```typescript
interface SDKConfig {
  network: string;
  contract: string;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
  gasLimitMultiplier: number;
  enableLogging: boolean;
  enableMetrics: boolean;
  eventPollingInterval: number;
  transactionTimeout: number;
}
```

### 工厂函数

#### `createSDK`

```typescript
function createSDK(
  network?: string,
  contract?: string,
  config?: Partial<SDKConfig>
): X402ContractSDK
```

创建SDK实例的便捷函数。

#### `createDevelopmentSDK`

```typescript
function createDevelopmentSDK(): X402ContractSDK
```

创建开发环境SDK实例。

#### `createTestSDK`

```typescript
function createTestSDK(): X402ContractSDK
```

创建测试环境SDK实例。

### 预定义配置

#### 网络配置

```typescript
export const Networks = {
  DEVELOPMENT: NETWORK_CONFIGS.development,
  ROCOCO: NETWORK_CONFIGS.rococo,
  KUSAMA: NETWORK_CONFIGS.kusama,
  POLKADOT: NETWORK_CONFIGS.polkadot
};
```

#### 合约配置

```typescript
export const Contracts = {
  DEVELOPMENT: CONTRACT_CONFIGS.development,
  ROCOCO: CONTRACT_CONFIGS.rococo
};
```

### 事件系统

#### SDK事件

```typescript
export const Events = {
  INITIALIZED: 'initialized',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  ACCOUNT_LOADED: 'accountLoaded',
  BALANCE_UPDATED: 'balanceUpdated',
  PAYMENT_CREATED: 'paymentCreated',
  PAYMENT_EXECUTED: 'paymentExecuted',
  PAYMENT_CANCELLED: 'paymentCancelled',
  PAYMENT_COMPLETED: 'paymentCompleted',
  DEPOSIT_COMPLETED: 'depositCompleted',
  WITHDRAW_COMPLETED: 'withdrawCompleted',
  CONTRACT_PAUSED: 'contractPaused',
  CONTRACT_UNPAUSED: 'contractUnpaused',
  ERROR: 'error',
  CONNECTION_STATUS_CHANGED: 'connectionStatusChanged'
} as const;
```

### 错误处理

#### 错误代码

```typescript
export const ERROR_CODES = {
  NETWORK_CONNECTION_FAILED: 'NETWORK_CONNECTION_FAILED',
  NETWORK_TIMEOUT: 'NETWORK_TIMEOUT',
  CONTRACT_NOT_INITIALIZED: 'CONTRACT_NOT_INITIALIZED',
  ACCOUNT_NOT_LOADED: 'ACCOUNT_NOT_LOADED',
  INSUFFICIENT_BALANCE: 'INSUFFICIENT_BALANCE',
  TRANSACTION_FAILED: 'TRANSACTION_FAILED',
  INVALID_PARAMETERS: 'INVALID_PARAMETERS',
  // ... 更多错误代码
} as const;
```

#### 错误类

```typescript
class X402SDKError extends Error {
  public readonly code: string;
  public readonly details?: any;
  public readonly timestamp: number;
  public readonly retryable: boolean;
}
```

### 插件系统

#### 内置插件

- **LoggingPlugin** - 日志记录插件
- **PerformanceMonitoringPlugin** - 性能监控插件
- **RetryPlugin** - 自动重试插件
- **CachePlugin** - 查询缓存插件
- **ValidationPlugin** - 参数验证插件

#### 自定义插件

```typescript
import { SDKPlugin } from '@x402/smart-contract-sdk';

class CustomPlugin implements SDKPlugin {
  name = 'custom-plugin';
  version = '1.0.0';

  async initialize(sdk: any): Promise<void> {
    // 插件初始化逻辑
  }

  hooks = {
    beforeTransaction: (call) => {
      // 交易前钩子
      return call;
    },
    afterTransaction: (result) => {
      // 交易后钩子
    },
    onError: (error) => {
      // 错误钩子
    }
  };
}
```

### 日志系统

#### 日志级别

```typescript
export const LOG_LEVELS = {
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error'
} as const;
```

#### 使用日志

```typescript
const logger = sdk.getLogger();

logger.debug('调试信息', { data: 'debug data' });
logger.info('信息日志', { data: 'info data' });
logger.warn('警告日志', { data: 'warn data' });
logger.error('错误日志', { data: 'error data' });
```

### 性能监控

#### 获取指标

```typescript
const metrics = sdk.getMetrics();

console.log('SDK指标:', metrics.sdk);
console.log('性能统计:', metrics.performance);
console.log('Gas使用统计:', metrics.gas);
console.log('网络状态:', metrics.network);
```

## 配置选项

### SDK配置

```typescript
const sdkConfig = {
  network: 'development',        // 网络名称
  contract: 'development',       // 合约名称
  timeout: 30000,               // 超时时间(ms)
  retryAttempts: 3,             // 重试次数
  retryDelay: 1000,             // 重试延迟(ms)
  gasLimitMultiplier: 1.2,      // Gas限制乘数
  enableLogging: true,          // 启用日志
  enableMetrics: true,          // 启用指标
  eventPollingInterval: 5000,   // 事件轮询间隔(ms)
  transactionTimeout: 60000     // 交易超时(ms)
};
```

### 网络配置

```typescript
const networkConfig = {
  name: 'Development',
  rpcUrl: 'ws://localhost:9944',
  chainId: 0,
  decimals: 12,
  symbol: 'DEV'
};
```

## 最佳实践

### 1. 错误处理

```typescript
try {
  const result = await sdk.createPayment(paymentRequest);
  console.log('支付创建成功:', result);
} catch (error) {
  if (error instanceof X402SDKError) {
    switch (error.code) {
      case ERROR_CODES.INSUFFICIENT_BALANCE:
        console.log('余额不足，请先充值');
        break;
      case ERROR_CODES.INVALID_PARAMETERS:
        console.log('参数错误:', error.message);
        break;
      default:
        console.log('其他错误:', error.message);
    }
  } else {
    console.error('未知错误:', error);
  }
}
```

### 2. 事件监听

```typescript
// 监听重要事件
sdk.on(Events.ERROR, (error) => {
  console.error('SDK错误:', error);
});

// 监听支付事件
sdk.on(Events.PAYMENT_CREATED, (event) => {
  console.log('支付创建:', event.data.paymentId);
});

sdk.on(Events.PAYMENT_EXECUTED, (event) => {
  console.log('支付执行:', event.data.paymentId);
});
```

### 3. 性能优化

```typescript
// 启用缓存
const cachePlugin = pluginManager.getPlugin('cache');
if (cachePlugin) {
  console.log('缓存插件已启用');
}

// 监控性能
const metrics = sdk.getMetrics();
console.log('平均响应时间:', metrics.performance.averageResponseTime);
```

### 4. 资源管理

```typescript
async function main() {
  const sdk = createSDK();
  
  try {
    await sdk.initialize();
    // 使用SDK...
  } finally {
    sdk.disconnect(); // 确保释放资源
  }
}
```

## 示例代码

更多示例请参考 `examples/usage.ts` 文件。

## 故障排除

### 常见问题

1. **连接失败**
   - 检查网络配置是否正确
   - 确认RPC端点可访问
   - 检查防火墙设置

2. **交易失败**
   - 检查账户余额
   - 验证参数格式
   - 确认Gas限制设置

3. **事件监听问题**
   - 检查事件名称是否正确
   - 确认订阅ID有效性
   - 验证回调函数

### 调试技巧

```typescript
// 启用详细日志
const sdk = createSDK('development', 'development', {
  enableLogging: true
});

// 获取SDK状态
const state = sdk.getState();
console.log('SDK状态:', state);

// 获取错误详情
const errorHandler = sdk.getErrorHandler();
errorHandler.addErrorCallback((error) => {
  console.error('详细错误信息:', {
    code: error.code,
    message: error.message,
    details: error.details,
    timestamp: new Date(error.timestamp).toISOString()
  });
});
```

## 贡献

欢迎提交Issue和Pull Request！

## 许可证

MIT License

## 更新日志

### v1.0.0

- 初始版本发布
- 支持基础合约交互
- 实现事件监听系统
- 添加错误处理机制
- 集成性能监控
- 支持插件系统
- 提供完整日志功能
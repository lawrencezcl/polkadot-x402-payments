# X402协议核心实现

基于HTTP 402状态码的区块链支付协议核心实现，支持波卡生态系统。

## 功能特性

### 🔒 核心功能
- **X402支付处理逻辑** - 完整的支付流程处理
- **HTTP 402状态码响应处理** - 标准HTTP支付响应
- **支付请求和验证机制** - 安全的支付验证
- **签名验证和授权逻辑** - 支持多种授权方案
- **支付状态管理和追踪** - 完整的状态管理
- **支付安全和防重放机制** - 多层安全防护

### 🌐 支持的网络
- **EVM网络**: Base, Avalanche等
- **SVM网络**: Solana
- **多链支持**: 链无关设计

### 💳 授权方案
- **TransferWithAuthorization** (EIP-3009) - 免Gas授权
- **Permit** (EIP-2612) - 许可转移
- **Exact** (SVM) - Solana原生转账

### 🛡️ 安全特性
- 防重放攻击保护
- 时间窗口验证
- 链ID绑定
- 签名验证缓存
- 延迟支付支持

## 快速开始

### 安装依赖

```bash
npm install
# 或
yarn install
```

### 构建项目

```bash
npm run build
```

### 运行测试

```bash
npm run test
```

### 运行示例

```bash
npm run example
```

## 使用示例

### 基本使用

```typescript
import {
  X402Processor,
  validateConfig,
  AuthorizationType,
  generateNonce
} from 'x402-protocol';

// 配置X402
const config = validateConfig({
  defaultNetwork: 'base-mainnet',
  defaultAsset: 'USDC',
  payeeAddress: '0x...', // 您的收款地址
  facilitatorEndpoints: ['https://facilitator.x402.org'],
  paymentTimeout: 30000,
  maxRetries: 3,
  enableDelayedPayment: true,
  security: {
    minValidAfter: 300,
    maxValidBefore: 3600,
    enableNonceCheck: true,
    enableChainIdBinding: true
  }
});

// 创建处理器
const processor = new X402Processor(config);

// 创建支付请求
const paymentRequest = {
  amount: '1000000', // 1 USDC
  asset: 'USDC',
  network: 'base-mainnet',
  scheme: AuthorizationType.TRANSFER_WITH_AUTHORIZATION,
  signature: '0x...', // 签名数据
  payer: '0x...', // 付款方地址
  payee: config.payeeAddress,
  validAfter: Math.floor(Date.now() / 1000).toString(),
  validBefore: (Math.floor(Date.now() / 1000) + 300).toString(),
  nonce: generateNonce(),
  chainId: 8453,
  domain: 'X402-Payment'
};

// 处理支付
const response = await processor.processPayment(paymentRequest, context);
console.log('支付结果:', response);
```

### Express中间件集成

```typescript
import express from 'express';
import { X402Middleware, defaultX402MiddlewareConfig } from 'x402-protocol';

const app = express();

// 配置中间件
const middlewareConfig = {
  ...defaultX402MiddlewareConfig,
  enabled: true,
  paymentPaths: ['/api/premium/*'],
  skipPaths: ['/health', '/api/public/*']
};

const x402Middleware = new X402Middleware(middlewareConfig);

// 使用中间件
app.use(x402Middleware.middleware());

// 受保护的路由
app.get('/api/premium/data', (req, res) => {
  const paymentResponse = (req as any).x402PaymentResponse;
  
  if (paymentResponse?.status === 'confirmed') {
    res.json({ data: '高级数据' });
  } else {
    res.status(402).json({ error: 'Payment Required' });
  }
});
```

### 延迟支付

```typescript
// 创建延迟支付承诺
const delayedPayment = {
  commitmentId: generateCommitmentId(),
  clientSignature: '0x...',
  jwkPublicKey: '...',
  paymentCommitment: {
    amount: '1000000',
    asset: 'USDC',
    network: 'base-mainnet',
    payer: '0x...',
    payee: config.payeeAddress
  },
  settlementCycle: {
    frequency: 'daily',
    nextSettlement: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  },
  status: 'active'
};

// 处理延迟支付
const response = await processor.processDelayedPayment(delayedPayment, context);

// 批量结算
const results = await processor.settleDelayedPayments(
  [delayedPayment.commitmentId],
  context
);
```

## API文档

### X402Processor

主要的支付处理器类。

#### 方法

- `processPayment(request, context)` - 处理支付请求
- `generatePaymentOffer(context, amount, description)` - 生成支付要约
- `processDelayedPayment(commitment, context)` - 处理延迟支付
- `settleDelayedPayments(commitmentIds, context)` - 批量结算延迟支付
- `getPaymentStatus(requestId)` - 获取支付状态
- `cancelPayment(requestId, reason)` - 取消支付

### X402Validator

支付请求验证器。

#### 方法

- `validatePaymentRequest(request, context)` - 验证支付请求

### X402SecurityManager

安全管理器，处理防重放等安全机制。

#### 方法

- `checkReplayProtection(request, context)` - 检查防重放保护
- `verifyDelayedPaymentSignature(commitment, context)` - 验证延迟支付签名

### X402StateManager

状态管理器。

#### 方法

- `createState(context, offer)` - 创建支付状态
- `updateState(requestId, update)` - 更新支付状态
- `getState(requestId)` - 获取支付状态
- `getStatistics()` - 获取统计信息

## 配置说明

### 基本配置

```typescript
interface X402Config {
  defaultNetwork: string;        // 默认网络
  defaultAsset: string;          // 默认资产
  payeeAddress: string;          // 收款方地址
  facilitatorEndpoints: string[]; // 促进器端点
  paymentTimeout: number;        // 支付超时时间(ms)
  maxRetries: number;            // 最大重试次数
  enableDelayedPayment: boolean; // 是否启用延迟支付
  security: {
    minValidAfter: number;       // 最小授权时间窗口(秒)
    maxValidBefore: number;      // 最大授权时间窗口(秒)
    enableNonceCheck: boolean;   // 启用nonce检查
    enableChainIdBinding: boolean; // 启用链ID绑定
  };
}
```

### 网络配置

支持的区块链网络：

- Base Mainnet (ChainId: 8453)
- Base Sepolia (ChainId: 84532)
- Avalanche Mainnet (ChainId: 43114)
- Solana Mainnet (ChainId: 101)

## 安全考虑

### 防重放攻击
- 使用一次性nonce防止签名重用
- 时间窗口验证确保授权时效性
- 链ID绑定防止跨链重放

### 签名验证
- 支持EIP-712域分隔
- JWS签名验证延迟支付
- 签名缓存提高性能

### 错误处理
- 详细的错误分类
- 安全的错误信息泄露
- 完整的审计日志

## 性能优化

### 缓存策略
- 签名验证缓存
- 网络配置缓存
- 状态数据缓存

### 批处理
- 批量结算延迟支付
- 状态批量清理
- 统计信息聚合

## 错误处理

### 错误类型

```typescript
enum X402ErrorType {
  INVALID_SIGNATURE = 'INVALID_SIGNATURE',
  INSUFFICIENT_BALANCE = 'INSUFFICIENT_BALANCE',
  AUTHORIZATION_EXPIRED = 'AUTHORIZATION_EXPIRED',
  AUTHORIZATION_NOT_YET_VALID = 'AUTHORIZATION_NOT_YET_VALID',
  INVALID_NONCE = 'INVALID_NONCE',
  CHAIN_ID_MISMATCH = 'CHAIN_ID_MISMATCH',
  PAYMENT_TIMEOUT = 'PAYMENT_TIMEOUT',
  FACILITATOR_ERROR = 'FACILITATOR_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  INVALID_REQUEST = 'INVALID_REQUEST'
}
```

### 最佳实践

1. **超时处理**: 设置合理的支付超时时间
2. **重试策略**: 使用指数退避重试机制
3. **状态管理**: 定期清理过期状态
4. **日志记录**: 记录完整的审计日志
5. **监控告警**: 监控支付失败率和延迟

## 开发指南

### 项目结构

```
src/
├── core/           # 核心处理器
├── security/       # 安全组件
├── state/          # 状态管理
├── middleware/     # HTTP中间件
├── types/          # 类型定义
└── utils/          # 工具函数

examples/           # 使用示例
tests/             # 测试文件
```

### 开发命令

```bash
# 开发模式
npm run dev

# 构建
npm run build

# 测试
npm run test

# 代码检查
npm run lint

# 生成文档
npm run docs
```

## 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建Pull Request

## 许可证

Apache License 2.0

## 支持

- [GitHub Issues](https://github.com/your-org/x402-protocol/issues)
- [文档](https://docs.x402.org)
- [社区讨论](https://github.com/your-org/x402-protocol/discussions)

## 更新日志

### v1.0.0
- 初始版本发布
- 支持基本支付功能
- 实现HTTP 402中间件
- 添加安全防护机制
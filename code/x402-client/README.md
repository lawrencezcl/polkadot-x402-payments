# X402 Payment Protocol JavaScript/TypeScript Client Library

[![npm version](https://badge.fury.io/js/x402-client.svg)](https://badge.fury.io/js/x402-client)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green?logo=node.js&logoColor=white)](https://nodejs.org/)

一个完整的JavaScript/TypeScript客户端库，用于与X402支付协议端点交互。支持以太坊(EVM)、Solana(SVM)和波卡(Polkadot)等多条区块链网络。

## 特性

- 🚀 **多链支持**: 支持EVM、SVM和Polkadot网络
- 🔐 **多种授权模式**: TransferWithAuthorization、Permit、Exact
- 🔄 **智能重试机制**: 指数退避、熔断器、条件重试
- 🛡️ **完整错误处理**: 分类错误类型、详细错误信息
- 📝 **TypeScript支持**: 完整的类型定义
- 🧪 **完整测试覆盖**: 单元测试和集成测试
- 📦 **NPM包**: 易于安装和使用

## 安装

```bash
npm install x402-client
# 或者
yarn add x402-client
# 或者
pnpm add x402-client
```

## 快速开始

### 基本用法

```typescript
import { X402Client, utils } from 'x402-client'

// 创建客户端
const client = new X402Client({
  apiUrl: 'https://api.example.com',
  apiKey: 'your-api-key',
  defaultNetwork: 'Base Sepolia',
  defaultAsset: 'USDC'
})

// 创建并执行支付
const result = await client.executePayment({
  amount: 0.001,
  recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
  assetType: 'USDC',
  network: 'Base Sepolia',
  description: 'API usage payment'
})

if (result.success) {
  console.log('支付成功:', result.blockchainHash)
} else {
  console.error('支付失败:', result.error)
}
```

### EVM网络支付

```typescript
import { utils } from 'x402-client'

// 创建带钱包的EVM客户端
const client = utils.createEVMClient({
  apiUrl: 'https://api.example.com',
  apiKey: 'your-api-key',
  rpcUrl: 'https://sepolia.base.org',
  privateKey: 'your-private-key'
})

// 执行支付（自动签名）
const result = await client.executePayment({
  amount: 0.001,
  recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
  assetType: 'USDC',
  network: 'Base Sepolia'
})
```

### Solana网络支付

```typescript
import { utils } from 'x402-client'

// 创建Solana客户端
const client = utils.createSVMClient({
  apiUrl: 'https://api.example.com',
  apiKey: 'your-api-key',
  rpcUrl: 'https://api.devnet.solana.com',
  privateKey: 'base64-encoded-private-key'
})

// 执行支付
const result = await client.executePayment({
  amount: 0.001,
  recipientAddress: 'solana-address-here',
  assetType: 'SOL',
  network: 'Solana Devnet'
})
```

### 波卡网络支付

```typescript
import { utils } from 'x402-client'

// 创建波卡客户端
const client = utils.createPolkadotClient({
  apiUrl: 'https://api.example.com',
  apiKey: 'your-api-key',
  wsUrl: 'wss://kusama-rpc.polkadot.io',
  privateKey: 'base64-encoded-private-key'
})

// 执行支付
const result = await client.executePayment({
  amount: 0.001,
  recipientAddress: 'polkadot-address-here',
  assetType: 'KSM',
  network: 'Kusama Mainnet'
})
```

## API文档

### 核心类

#### X402Client

主要的客户端类，提供所有支付相关的API。

```typescript
const client = new X402Client(config: ClientConfig)
```

**方法:**

- `createPayment(request: PaymentRequest): Promise<PaymentOffer>` - 创建支付
- `signPayment(paymentOffer: PaymentOffer, fromAddress?: string): Promise<SignatureData>` - 签名支付
- `verifyPayment(transactionId: string, signatureData: SignatureData): Promise<VerifyResponse>` - 验证支付
- `processPayment(transactionId: string): Promise<SettlementResponse>` - 处理支付
- `executePayment(request: PaymentRequest, options?: PaymentOptions): Promise<PaymentExecutionResult>` - 执行完整支付流程
- `getTransaction(transactionId: string): Promise<Transaction>` - 获取交易
- `getTransactions(options?: QueryOptions): Promise<PaginatedResponse<Transaction>>` - 获取交易列表

### 类型定义

#### PaymentRequest

```typescript
interface PaymentRequest {
  amount: number
  recipientAddress: string
  assetType: string
  network: string
  description?: string
  metadata?: Record<string, any>
}
```

#### PaymentOffer

```typescript
interface PaymentOffer {
  transactionId: string
  amount: string
  asset: string
  network: string
  payee: string
  validBefore: number
  validAfter: number
  nonce: string
  chainId: string
  facilitatorUrl?: string
  metadata?: Record<string, any>
}
```

#### SignatureData

```typescript
interface SignatureData {
  signature: string
  fromAddress: string
  toAddress: string
  value: string
  validAfter: number
  validBefore: number
  nonce: string
  authorizationMode: AuthorizationMode
  r?: string
  s?: string
  v?: number
}
```

### 错误处理

库提供了完整的错误处理机制：

```typescript
import { X402Error, NetworkError, VerificationError, SignatureError } from 'x402-client'

try {
  const result = await client.executePayment(paymentRequest)
} catch (error) {
  if (error instanceof NetworkError) {
    console.log('网络错误:', error.message)
  } else if (error instanceof VerificationError) {
    console.log('验证错误:', error.message)
  } else if (error instanceof SignatureError) {
    console.log('签名错误:', error.message)
  } else if (error instanceof X402Error) {
    console.log('X402错误:', error.message)
  }
}
```

### 重试机制

库内置了智能重试机制：

```typescript
import { ExponentialBackoffRetry, FixedDelayRetry } from 'x402-client'

// 自定义重试策略
const customRetry = new ExponentialBackoffRetry({
  attempts: 5,
  delay: 2000,
  backoffFactor: 2,
  maxDelay: 30000
})

const client = new X402Client({
  apiUrl: 'https://api.example.com',
  retryAttempts: 5,
  retryDelay: 2000
})
```

### 网络管理

支持多条预定义网络：

```typescript
import { NetworkManagerFactory } from 'x402-client'

// 获取所有支持的网络
const networks = NetworkManagerFactory.listPredefinedNetworks()

// 获取特定网络配置
const baseSepolia = NetworkManagerFactory.getPredefinedNetwork('Base Sepolia')

// 创建网络管理器
const evmManager = NetworkManagerFactory.create('EVM', baseSepolia)
```

## 支持的网络

### EVM网络
- Ethereum Mainnet
- Ethereum Sepolia
- Base Mainnet
- Base Sepolia
- Avalanche Mainnet
- Avalanche Fuji

### SVM网络
- Solana Mainnet
- Solana Devnet

### Polkadot网络
- Polkadot Mainnet
- Kusama Mainnet

## 开发

### 环境要求

- Node.js 16+
- TypeScript 4.5+

### 安装依赖

```bash
npm install
```

### 运行测试

```bash
npm test
```

### 构建

```bash
npm run build
```

### 代码检查

```bash
npm run lint
```

## 示例项目

查看 `examples/` 目录中的完整示例：

- [基本支付示例](./examples/basic-payment.ts)
- [EVM网络支付](./examples/evm-payment.ts)
- [SVM网络支付](./examples/svm-payment.ts)
- [Polkadot网络支付](./examples/polkadot-payment.ts)
- [错误处理示例](./examples/error-handling.ts)
- [重试机制示例](./examples/retry-mechanism.ts)

## 贡献

欢迎贡献！请阅读 [CONTRIBUTING.md](./CONTRIBUTING.md) 了解详情。

## 许可证

本项目采用 Apache 2.0 许可证。详情请见 [LICENSE](./LICENSE) 文件。

## 支持

- 📖 [文档](https://github.com/x402/x402-client#readme)
- 🐛 [问题报告](https://github.com/x402/x402-client/issues)
- 💬 [讨论](https://github.com/x402/x402-client/discussions)

## 相关链接

- [X402官方文档](https://x402.gitbook.io/x402)
- [X402白皮书](https://www.x402.org/x402-whitepaper.pdf)
- [Coinbase CDP文档](https://docs.cdp.coinbase.com/x402/welcome)
- [Cloudflare Agents文档](https://developers.cloudflare.com/agents/x402/)

---

由 X402 Foundation 维护 ❤️
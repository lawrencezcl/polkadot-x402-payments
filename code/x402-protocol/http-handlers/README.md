# X402 HTTP Handlers

X402支付系统的HTTP 402状态码处理组件，提供完整的支付验证、拦截、重试和错误处理机制。

## 功能特性

- ✅ HTTP 402响应处理器
- ✅ 支付请求拦截机制
- ✅ 支付验证中间件（支持Express和Koa）
- ✅ 智能重试逻辑
- ✅ 统一错误处理和日志记录
- ✅ 完整的TypeScript类型支持
- ✅ 可配置的拦截规则
- ✅ 速率限制保护
- ✅ 支付签名验证

## 安装

```bash
npm install @x402/http-handlers
# 或
yarn add @x402/http-handlers
# 或
pnpm add @x402/http-handlers
```

## 快速开始

### Express应用

```typescript
import express from 'express';
import { setupX402Handlers } from '@x402/http-handlers';

const app = express();

// 设置X402处理器
const x402 = setupX402Handlers(app, {
  network: {
    chainId: 1,
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
    contractAddress: '0x...',
    explorerUrl: 'https://etherscan.io',
    nativeCurrency: 'ETH',
    minConfirmations: 12
  }
});

// 你的路由
app.get('/api/data', (req, res) => {
  res.json({ message: 'Hello World' });
});

app.listen(3000);
```

### Koa应用

```typescript
import Koa from 'koa';
import { X402HTTPHandlers } from '@x402/http-handlers';

const app = new Koa();
const x402 = new X402HTTPHandlers({
  network: {
    chainId: 1,
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
    contractAddress: '0x...',
    explorerUrl: 'https://etherscan.io',
    nativeCurrency: 'ETH',
    minConfirmations: 12
  }
});

app.use(x402.getKoaMiddleware());

app.use(ctx => {
  ctx.body = { message: 'Hello World' };
});

app.listen(3000);
```

## 详细配置

### 完整配置选项

```typescript
import { X402HTTPHandlers } from '@x402/http-handlers';

const x402 = new X402HTTPHandlers({
  // 网络配置
  network: {
    chainId: 1,
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
    contractAddress: '0x...',
    explorerUrl: 'https://etherscan.io',
    nativeCurrency: 'ETH',
    minConfirmations: 12
  },

  // 重试配置
  retry: {
    maxRetries: 3,
    initialDelay: 1000, // 1秒
    maxDelay: 30000,    // 30秒
    backoffMultiplier: 2,
    retryCondition: (error) => {
      // 自定义重试条件
      return error.message.includes('NETWORK_ERROR');
    }
  },

  // 拦截器配置
  interceptor: {
    enabled: true,
    whitelist: ['/health', '/status', '/public'],
    blacklist: ['/admin', '/internal'],
    requireAuth: true,
    rateLimit: {
      requests: 100,
      window: 60000 // 1分钟
    }
  },

  // 日志配置
  logging: {
    enabled: true,
    level: 'info', // debug, info, warn, error
    output: 'both', // console, file, both
    filePath: './logs/x402.log'
  },

  // 安全配置
  security: {
    requireSignature: true,
    allowedNetworks: [1, 137, 56, 42161, 10],
    maxAmount: '100'
  }
});
```

### 手动使用组件

```typescript
import { 
  HTTP402ResponseHandler, 
  PaymentInterceptor, 
  X402PaymentValidator 
} from '@x402/http-handlers';

// 手动发送402响应
const responseHandler = new HTTP402ResponseHandler();
await responseHandler.send402Response(res, paymentRequest, {
  message: 'Custom payment required message',
  retryAfter: 60
});

// 拦截请求
const interceptor = new PaymentInterceptor(config, networkConfig);
const result = await interceptor.interceptRequest(request);

// 验证支付
const validator = new X402PaymentValidator(networkConfig);
const validation = await validator.validatePaymentRequest(paymentRequest);
```

## API参考

### X402HTTPHandlers

主要的处理器类，包含所有功能。

#### 方法

- `getExpressMiddleware()` - 获取Express中间件
- `getKoaMiddleware()` - 获取Koa中间件
- `verifyPayment(paymentRequest)` - 手动验证支付
- `send402Response(response, paymentRequest, options)` - 发送402响应
- `interceptRequest(request)` - 拦截请求
- `shouldRetry(request, reason)` - 检查是否应该重试
- `getStats()` - 获取统计信息

### HTTP402ResponseHandler

处理HTTP 402响应的专门类。

#### 方法

- `create402Response(paymentRequest, message?, retryAfter?)` - 创建402响应
- `send402Response(response, paymentRequest, options)` - 发送402响应
- `createPaymentRedirectResponse(paymentRequest)` - 创建支付重定向响应

### PaymentInterceptor

请求拦截器，控制哪些请求需要支付验证。

#### 方法

- `interceptRequest(request)` - 拦截并检查请求
- `updateConfig(config)` - 更新配置
- `getStats()` - 获取统计信息

### PaymentRetryLogic

处理支付重试逻辑。

#### 方法

- `shouldRetry(request, reason?)` - 检查是否应该重试
- `getRetryDelay(request)` - 获取重试延迟
- `getRetryInfo(request)` - 获取重试信息
- `resetRetryState(request)` - 重置重试状态

### X402ErrorHandler

统一错误处理和日志记录。

#### 方法

- `handleError(error, context?)` - 处理错误
- `logWarning(message, details?)` - 记录警告
- `logInfo(message, details?)` - 记录信息
- `getErrorStats()` - 获取错误统计

## 支付请求格式

```typescript
interface PaymentRequest {
  amount: string;           // 支付金额
  currency: string;         // 货币类型 (ETH, USDC, etc.)
  recipient: string;        // 接收者地址
  network: string;          // 网络 (ethereum, polygon, etc.)
  paymentId?: string;       // 支付ID
  metadata?: Record<string, any>; // 元数据
  timestamp: number;        // 时间戳
}
```

## HTTP头

### 请求头

- `X-402-Payment` - JSON格式的支付请求信息
- `X-402-Signature` - 支付签名
- `X-402-Signer` - 签名者地址

### 响应头

- `X-Payment-Required` - 标识需要支付
- `X-Payment-Protocol` - 协议版本
- `WWW-Authenticate` - 支付认证信息
- `Retry-After` - 重试时间（秒）

## 错误代码

- `PAYMENT_REQUIRED` - 需要支付
- `INVALID_PAYMENT` - 支付信息无效
- `INSUFFICIENT_BALANCE` - 余额不足
- `PAYMENT_EXPIRED` - 支付已过期
- `NETWORK_ERROR` - 网络错误
- `RATE_LIMIT` - 超出速率限制

## 示例

查看 `examples/` 目录获取更多详细示例：

- `express-example.ts` - Express集成示例
- `koa-example.ts` - Koa集成示例
- `custom-handler.ts` - 自定义处理器示例

## 测试

```bash
npm test
npm run test:coverage
```

## 许可证

MIT License

## 贡献

欢迎提交Issue和Pull Request！

## 更新日志

### v1.0.0

- 初始版本
- 支持Express和Koa中间件
- 完整的HTTP 402处理逻辑
- 支付验证和重试机制
- 统一错误处理和日志记录
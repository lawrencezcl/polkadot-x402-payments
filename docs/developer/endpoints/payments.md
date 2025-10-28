# 支付端点详细文档

支付端点提供了完整的支付生命周期管理功能，包括创建、查询、更新和取消支付。

## 📋 概述

支付是X402系统的核心概念，每个支付都代表一次链上价值转移的请求。支付生命周期包括：

1. **创建** - 生成支付要约
2. **待处理** - 等待用户签名和授权
3. **处理中** - 正在验证和执行
4. **完成** - 支付成功完成
5. **失败** - 支付失败
6. **已取消** - 用户主动取消

## 🔄 创建支付

### 基本用法

```http
POST /api/v1/payments
```

创建新的支付请求，系统会返回支付ID和支付要约。

### 请求参数详解

#### 必需参数

| 参数 | 类型 | 描述 | 示例 |
|------|------|------|------|
| amount | number | 支付金额（以资产最小单位表示） | 0.001 |
| asset | string | 资产类型 | "USDC" |
| network | string | 区块链网络标识 | "base-sepolia" |

#### 可选参数

| 参数 | 类型 | 默认值 | 描述 |
|------|------|--------|------|
| description | string | null | 支付描述，用于显示给用户 |
| metadata | object | {} | 自定义元数据，最大1KB |
| payment_method | string | "immediate" | 支付方式：immediate（立即）或delayed（延迟） |
| timeout | number | 30 | 支付超时时间（秒） |
| callback_url | string | null | 支付完成后的回调URL |
| customer_id | string | null | 客户标识符 |
| invoice_id | string | null | 发票ID |
| reference_id | string | null | 外部引用ID |

#### 资产类型

支持的资产类型：

- **USDC** - USD Coin (主要推荐)
- **ETH** - 以太坊
- **USDT** - Tether USD
- **DAI** - DAI Stablecoin

#### 网络支持

| 网络ID | 网络名称 | Chain ID | 状态 |
|--------|----------|----------|------|
| base-mainnet | Base Mainnet | 8453 | 生产可用 |
| base-sepolia | Base Sepolia | 84532 | 测试可用 |
| ethereum-mainnet | Ethereum Mainnet | 1 | 开发中 |
| arbitrum-mainnet | Arbitrum One | 42161 | 计划中 |

### 请求示例

#### 基础支付

```bash
curl -X POST https://api.x402.org/api/v1/payments \
  -H "X-API-Key: your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "description": "API调用费用"
  }'
```

#### 高级支付

```bash
curl -X POST https://api.x402.org/api/v1/payments \
  -H "X-API-Key: your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "description": "Premium API调用费用",
    "metadata": {
      "user_id": "12345",
      "service": "premium_api",
      "endpoint": "/api/v1/premium-data"
    },
    "payment_method": "immediate",
    "timeout": 60,
    "callback_url": "https://your-app.com/webhooks/payment",
    "customer_id": "cust_67890"
  }'
```

### 响应详解

#### 成功响应

```json
{
  "success": true,
  "data": {
    "payment_id": "pay_1234567890abcdef",
    "status": "pending",
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "description": "API调用费用",
    "payment_offer": {
      "amount": "1000000",
      "asset": "USDC",
      "network": "84532",
      "payee": "0x1234567890123456789012345678901234567890",
      "valid_after": 1699000000,
      "valid_before": 1699000060,
      "nonce": "0xabcdef123456789abcdef123456789abcdef123456789abcdef123456789abcdef",
      "chain_id": 84532,
      "scheme": "TransferWithAuthorization"
    },
    "client_secret": "sec_1234567890abcdef",
    "created_at": "2025-10-28T12:37:40Z",
    "expires_at": "2025-10-28T12:38:40Z",
    "metadata": {
      "user_id": "12345",
      "service": "premium_api"
    }
  }
}
```

#### 字段说明

| 字段 | 描述 |
|------|------|
| payment_id | 支付唯一标识符 |
| status | 支付状态 |
| payment_offer | 支付要约（用于客户端签名） |
| client_secret | 客户端密钥（用于安全验证） |
| expires_at | 支付过期时间 |

### 错误响应

#### 余额不足 (402)

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_FUNDS",
    "message": "账户余额不足",
    "details": {
      "required": 0.001,
      "available": 0.0005,
      "asset": "USDC"
    }
  },
  "status_code": 402
}
```

#### 无效参数 (400)

```json
{
  "success": false,
  "error": {
    "code": "INVALID_REQUEST",
    "message": "请求参数无效",
    "details": {
      "field": "amount",
      "reason": "金额必须大于0"
    }
  },
  "status_code": 400
}
```

## 📊 查询支付状态

### 基本查询

```http
GET /api/v1/payments/{payment_id}
```

获取指定支付的详细信息和当前状态。

#### 响应示例

```json
{
  "success": true,
  "data": {
    "payment_id": "pay_1234567890abcdef",
    "status": "completed",
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "description": "API调用费用",
    "transaction_hash": "0xabcdef123456789abcdef123456789abcdef123456789abcdef123456789abcdef",
    "block_number": 12345678,
    "confirmed_at": "2025-10-28T12:37:45Z",
    "gas_used": 150000,
    "gas_price": "2000000000",
    "facilitator_fee": 0.00001,
    "metadata": {
      "user_id": "12345",
      "service": "premium_api"
    },
    "created_at": "2025-10-28T12:37:40Z",
    "updated_at": "2025-10-28T12:37:45Z"
  }
}
```

### 批量查询

```http
GET /api/v1/payments/batch
```

批量查询多个支付的状态。

#### 请求参数

| 参数 | 类型 | 描述 |
|------|------|------|
| payment_ids | array | 支付ID列表，最多100个 |

#### 请求示例

```bash
curl -X GET "https://api.x402.org/api/v1/payments/batch?payment_ids=pay_123,pay_456,pay_789" \
  -H "X-API-Key: your_api_key"
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "payments": [
      {
        "payment_id": "pay_123",
        "status": "completed",
        "amount": 0.001,
        "asset": "USDC"
      },
      {
        "payment_id": "pay_456",
        "status": "pending",
        "amount": 0.002,
        "asset": "USDC"
      }
    ],
    "not_found": ["pay_789"]
  }
}
```

## 🔄 更新支付

### 更新支付信息

```http
PUT /api/v1/payments/{payment_id}
```

更新支付的描述或元数据（仅限pending状态）。

#### 可更新字段

| 参数 | 类型 | 描述 |
|------|------|------|
| description | string | 新的描述 |
| metadata | object | 新的元数据 |
| callback_url | string | 新的回调URL |

#### 请求示例

```bash
curl -X PUT https://api.x402.org/api/v1/payments/pay_1234567890 \
  -H "X-API-Key: your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "description": "更新后的描述",
    "metadata": {
      "updated": true,
      "reason": "用户修改"
    }
  }'
```

## ❌ 取消支付

### 取消待处理支付

```http
DELETE /api/v1/payments/{payment_id}
```

取消状态为pending的支付。

#### 请求示例

```bash
curl -X DELETE https://api.x402.org/api/v1/payments/pay_1234567890 \
  -H "X-API-Key: your_api_key"
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "payment_id": "pay_1234567890",
    "status": "cancelled",
    "cancelled_at": "2025-10-28T12:37:50Z",
    "reason": "user_requested"
  }
}
```

## 🔍 支付状态详解

### 状态流转

```
pending → processing → completed
    ↓         ↓
  failed   cancelled
```

### 状态说明

| 状态 | 描述 | 持续时间 |
|------|------|----------|
| pending | 等待用户签名和授权 | 30秒-5分钟 |
| processing | 正在验证和执行链上交易 | 10秒-2分钟 |
| completed | 支付成功完成 | 永久 |
| failed | 支付失败 | 永久 |
| cancelled | 用户主动取消 | 永久 |

### 失败原因

| 原因代码 | 描述 |
|----------|------|
| insufficient_funds | 余额不足 |
| signature_invalid | 签名无效 |
| network_error | 网络错误 |
| facilitator_timeout | 促进器超时 |
| user_cancelled | 用户取消 |
| payment_expired | 支付过期 |

## 🔐 支付安全

### 签名验证

每个支付都需要用户签名验证：

```javascript
// 支付要约签名示例
const paymentOffer = {
  amount: "1000000",
  asset: "USDC", 
  network: "84532",
  payee: "0x1234567890123456789012345678901234567890",
  valid_after: 1699000000,
  valid_before: 1699000060,
  nonce: "0xabcdef..."
};

// 用户签名
const signature = await wallet.signMessage(JSON.stringify(paymentOffer));
```

### 安全参数

| 参数 | 作用 | 安全考虑 |
|------|------|----------|
| valid_after | 授权生效时间 | 防止提前使用 |
| valid_before | 授权过期时间 | 防止延迟使用 |
| nonce | 随机数 | 防止重放攻击 |
| chain_id | 链ID | 防止跨链攻击 |

## 📝 使用示例

### 完整支付流程

```javascript
const { PaymentClient } = require('@x402/sdk');

async function completePaymentFlow() {
  const client = new PaymentClient({
    apiKey: 'your_api_key',
    network: 'base-sepolia'
  });

  // 1. 创建支付
  const payment = await client.createPayment({
    amount: 0.001,
    asset: 'USDC',
    description: 'API调用费用'
  });

  console.log('支付创建:', payment.payment_id);

  // 2. 获取支付要约
  const offer = payment.payment_offer;

  // 3. 用户签名（在前端完成）
  // const signature = await signPayment(offer);

  // 4. 提交签名后的支付
  const confirmedPayment = await client.confirmPayment(
    payment.payment_id,
    signature
  );

  // 5. 轮询支付状态
  const status = await pollPaymentStatus(payment.payment_id);
  
  return status;
}

async function pollPaymentStatus(paymentId, maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i++) {
    const status = await client.getPaymentStatus(paymentId);
    
    if (status.status === 'completed') {
      return status;
    }
    
    if (status.status === 'failed') {
      throw new Error(`支付失败: ${status.error}`);
    }
    
    // 等待2秒后重试
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  throw new Error('支付超时');
}
```

### 错误处理

```javascript
try {
  const payment = await client.createPayment({
    amount: 0.001,
    asset: 'USDC',
    network: 'base-sepolia'
  });
} catch (error) {
  switch (error.code) {
    case 'INSUFFICIENT_FUNDS':
      console.log('余额不足，请充值');
      break;
    case 'NETWORK_ERROR':
      console.log('网络错误，请稍后重试');
      break;
    case 'INVALID_REQUEST':
      console.log('请求参数错误:', error.details);
      break;
    default:
      console.log('未知错误:', error.message);
  }
}
```

## 📈 最佳实践

### 1. 超时设置

- **API调用**: 30秒超时
- **批量操作**: 60秒超时
- **复杂交易**: 120秒超时

### 2. 重试策略

```javascript
async function createPaymentWithRetry(paymentData, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await client.createPayment(paymentData);
    } catch (error) {
      if (attempt === maxRetries) {
        throw error;
      }
      
      // 指数退避
      const delay = Math.pow(2, attempt) * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}
```

### 3. 状态监控

```javascript
// 实时状态更新
const eventSource = new EventSource(`/api/v1/payments/${paymentId}/events`);

eventSource.onmessage = (event) => {
  const status = JSON.parse(event.data);
  console.log('支付状态更新:', status);
  
  if (status.status === 'completed') {
    eventSource.close();
    // 处理支付完成逻辑
  }
};
```

---

更多支付相关功能请参考：
- [交易查询](./transactions.md)
- [Webhook配置](./webhooks.md)
- [安全指南](../security.md)
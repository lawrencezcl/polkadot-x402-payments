# API参考文档

X402支付系统提供完整的RESTful API，支持支付创建、状态查询、交易管理等核心功能。

## 🔗 基础信息

### 基础URL

```
生产环境: https://api.x402.org
测试环境: https://api-test.x402.org
```

### 认证方式

所有API请求需要在Header中包含API密钥：

```http
X-API-Key: your_api_key_here
Content-Type: application/json
```

### 通用响应格式

#### 成功响应

```json
{
  "success": true,
  "data": {
    // 响应数据
  },
  "timestamp": "2025-10-28T12:37:40Z"
}
```

#### 错误响应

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
  "timestamp": "2025-10-28T12:37:40Z"
}
```

### HTTP状态码

| 状态码 | 说明 |
|--------|------|
| 200 | 请求成功 |
| 201 | 创建成功 |
| 400 | 请求参数错误 |
| 401 | 认证失败 |
| 402 | 支付Required（特殊状态码） |
| 403 | 权限不足 |
| 404 | 资源不存在 |
| 429 | 请求频率限制 |
| 500 | 服务器内部错误 |

## 💳 支付端点

### 创建支付

创建新的支付交易。

```http
POST /api/v1/payments
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 |
|------|------|------|------|
| amount | number | 是 | 支付金额 |
| asset | string | 是 | 资产类型 (USDC, ETH, etc.) |
| network | string | 是 | 区块链网络 (base-mainnet, base-sepolia, etc.) |
| description | string | 否 | 支付描述 |
| metadata | object | 否 | 自定义元数据 |
| payment_method | string | 否 | 支付方式 (immediate, delayed) |
| timeout | number | 否 | 超时时间（秒），默认30 |

#### 请求示例

```bash
curl -X POST https://api.x402.org/api/v1/payments \
  -H "X-API-Key: your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "description": "API调用费用",
    "metadata": {
      "user_id": "12345",
      "service": "premium_api"
    },
    "timeout": 30
  }'
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "payment_id": "pay_1234567890",
    "status": "pending",
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "payment_offer": {
      "amount": "1000000",
      "asset": "USDC",
      "network": "84532",
      "payee": "0x1234567890123456789012345678901234567890",
      "valid_after": 1699000000,
      "valid_before": 1699000300,
      "nonce": "0xabcdef123456789",
      "chain_id": 84532
    },
    "created_at": "2025-10-28T12:37:40Z",
    "expires_at": "2025-10-28T12:38:10Z"
  }
}
```

### 查询支付状态

查询指定支付的状态。

```http
GET /api/v1/payments/{payment_id}
```

#### 路径参数

| 参数 | 类型 | 描述 |
|------|------|------|
| payment_id | string | 支付ID |

#### 响应示例

```json
{
  "success": true,
  "data": {
    "payment_id": "pay_1234567890",
    "status": "completed",
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "transaction_hash": "0xabcdef123456789",
    "block_number": 12345678,
    "confirmed_at": "2025-10-28T12:37:45Z",
    "metadata": {
      "user_id": "12345",
      "service": "premium_api"
    }
  }
}
```

### 更新支付

更新支付信息（仅限pending状态）。

```http
PUT /api/v1/payments/{payment_id}
```

#### 请求参数

| 参数 | 类型 | 描述 |
|------|------|------|
| description | string | 新的描述 |
| metadata | object | 新的元数据 |

### 取消支付

取消待处理的支付。

```http
DELETE /api/v1/payments/{payment_id}
```

## 📊 交易端点

### 列出交易

获取交易列表。

```http
GET /api/v1/transactions
```

#### 查询参数

| 参数 | 类型 | 描述 |
|------|------|------|
| page | number | 页码，默认1 |
| limit | number | 每页数量，默认20，最大100 |
| status | string | 状态过滤 (pending, completed, failed, refunded) |
| asset | string | 资产过滤 |
| network | string | 网络过滤 |
| start_date | string | 开始日期 (ISO 8601) |
| end_date | string | 结束日期 (ISO 8601) |

#### 响应示例

```json
{
  "success": true,
  "data": {
    "transactions": [
      {
        "transaction_id": "tx_1234567890",
        "payment_id": "pay_1234567890",
        "amount": 0.001,
        "asset": "USDC",
        "network": "base-sepolia",
        "status": "completed",
        "transaction_hash": "0xabcdef123456789",
        "created_at": "2025-10-28T12:37:40Z",
        "confirmed_at": "2025-10-28T12:37:45Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 100,
      "pages": 5
    }
  }
}
```

### 获取交易详情

```http
GET /api/v1/transactions/{transaction_id}
```

## 🔔 Webhook端点

### 创建Webhook

```http
POST /api/v1/webhooks
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 |
|------|------|------|------|
| url | string | 是 | Webhook URL |
| events | array | 是 | 监听的事件类型 |
| secret | string | 否 | 签名密钥 |

#### 事件类型

- `payment.created` - 支付创建
- `payment.completed` - 支付完成
- `payment.failed` - 支付失败
- `payment.cancelled` - 支付取消
- `transaction.confirmed` - 交易确认

#### 请求示例

```json
{
  "url": "https://your-app.com/webhooks/x402",
  "events": ["payment.completed", "payment.failed"],
  "secret": "your_webhook_secret"
}
```

### 列出Webhooks

```http
GET /api/v1/webhooks
```

### 删除Webhook

```http
DELETE /api/v1/webhooks/{webhook_id}
```

## 🔑 API密钥管理

### 创建API密钥

```http
POST /api/v1/api-keys
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 |
|------|------|------|------|
| name | string | 是 | 密钥名称 |
| permissions | object | 是 | 权限配置 |
| expires_at | string | 否 | 过期时间 |

#### 权限配置

```json
{
  "permissions": {
    "payments": {
      "read": true,
      "write": true,
      "delete": false
    },
    "transactions": {
      "read": true,
      "write": false
    }
  }
}
```

### 列出API密钥

```http
GET /api/v1/api-keys
```

### 撤销API密钥

```http
DELETE /api/v1/api-keys/{key_id}
```

### 轮换API密钥

```http
POST /api/v1/api-keys/{key_id}/rotate
```

## 📈 分析端点

### 获取支付统计

```http
GET /api/v1/analytics/payments
```

#### 查询参数

| 参数 | 类型 | 描述 |
|------|------|------|
| period | string | 时间周期 (1d, 7d, 30d, 90d) |
| group_by | string | 分组方式 (day, hour, asset, network) |

#### 响应示例

```json
{
  "success": true,
  "data": {
    "period": "7d",
    "total_payments": 150,
    "total_volume": 15.5,
    "success_rate": 0.95,
    "average_amount": 0.103,
    "breakdown": {
      "by_day": [
        {
          "date": "2025-10-21",
          "count": 20,
          "volume": 2.1
        }
      ],
      "by_asset": {
        "USDC": { "count": 140, "volume": 14.5 },
        "ETH": { "count": 10, "volume": 1.0 }
      }
    }
  }
}
```

## 🛡️ 安全端点

### 验证签名

```http
POST /api/v1/security/verify-signature
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 |
|------|------|------|------|
| signature | string | 是 | 签名数据 |
| message | object | 是 | 签名的消息 |
| public_key | string | 是 | 公钥 |

#### 响应示例

```json
{
  "success": true,
  "data": {
    "valid": true,
    "signer": "0x1234567890123456789012345678901234567890",
    "timestamp": 1699000000
  }
}
```

### 获取公钥

```http
GET /api/v1/security/public-keys
```

## 🔧 工具端点

### 健康检查

```http
GET /health
```

#### 响应示例

```json
{
  "status": "healthy",
  "timestamp": "2025-10-28T12:37:40Z",
  "services": {
    "database": "healthy",
    "blockchain": "healthy",
    "cache": "healthy"
  }
}
```

### 获取网络信息

```http
GET /api/v1/networks
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "networks": [
      {
        "id": "base-mainnet",
        "name": "Base Mainnet",
        "chain_id": 8453,
        "currency": "ETH",
        "block_explorer": "https://basescan.org",
        "facilitator_url": "https://facilitator.x402.org",
        "status": "active"
      },
      {
        "id": "base-sepolia",
        "name": "Base Sepolia",
        "chain_id": 84532,
        "currency": "ETH",
        "block_explorer": "https://sepolia.basescan.org",
        "facilitator_url": "https://facilitator-test.x402.org",
        "status": "active"
      }
    ]
  }
}
```

## ⚠️ 错误代码

### 通用错误代码

| 错误代码 | HTTP状态码 | 描述 |
|----------|------------|------|
| `INVALID_REQUEST` | 400 | 请求参数无效 |
| `UNAUTHORIZED` | 401 | 认证失败 |
| `FORBIDDEN` | 403 | 权限不足 |
| `NOT_FOUND` | 404 | 资源不存在 |
| `RATE_LIMITED` | 429 | 请求频率限制 |
| `INTERNAL_ERROR` | 500 | 服务器内部错误 |

### 支付特定错误代码

| 错误代码 | HTTP状态码 | 描述 |
|----------|------------|------|
| `INSUFFICIENT_FUNDS` | 402 | 余额不足 |
| `INVALID_SIGNATURE` | 402 | 签名无效 |
| `PAYMENT_EXPIRED` | 402 | 支付已过期 |
| `NETWORK_ERROR` | 402 | 网络错误 |
| `FACILITATOR_UNAVAILABLE` | 502 | 促进器不可用 |

## 📝 请求限制

### 频率限制

- **免费账户**: 100请求/分钟
- **基础账户**: 1,000请求/分钟
- **专业账户**: 10,000请求/分钟
- **企业账户**: 无限制

### 数据限制

- **单次支付金额**: 最小0.000001，最大1,000,000
- **批量查询**: 最多100条记录
- **Webhook重试**: 最多5次，指数退避

## 🔄 响应头

### 标准响应头

```
X-Request-ID: req_1234567890
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1699000000
```

### 支付相关响应头

```
X-Payment-Required: true
X-Payment-Amount: 1000000
X-Payment-Asset: USDC
X-Payment-Network: 84532
```

---

更多详细信息请参考具体的端点文档：
- [支付端点详细文档](./endpoints/payments.md)
- [交易端点详细文档](./endpoints/transactions.md)
- [Webhook配置](./endpoints/webhooks.md)
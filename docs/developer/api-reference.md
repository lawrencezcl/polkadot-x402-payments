# API参考文档

X402支付系统提供完整的RESTful API，支持支付创建、状态查询、交易管理等核心功能。本文档详细描述了所有可用的API端点、请求参数、响应格式和错误处理机制。

## 🔗 基础信息

### 基础URL

```
生产环境: https://fwskzhfgmjwuentoytah.supabase.co/functions/v1
测试环境: https://fwskzhfgmjwuentoytah.supabase.co/functions/v1
```

### 认证方式

X402支付系统采用API密钥认证机制，支持基于角色的权限控制(RBAC)。所有API请求需要在Header中包含API密钥：

```http
X-API-Key: sk_your_api_key_here
Content-Type: application/json
Authorization: Bearer sk_your_api_key_here
```

#### API密钥格式
- 格式: `sk_[32位十六进制字符串]`
- 示例: `sk_e37e4102695c4b74af93a41fb3978231`
- 有效期: 默认30天，可配置
- 权限: 支持细粒度权限控制

#### 权限模型

```typescript
interface APIPermissions {
    read: boolean;        // 读取权限
    write: boolean;       // 写入权限
    admin: boolean;       // 管理权限
    audit: boolean;       // 审计权限
    endpoints: {          // 端点权限
        transactions: boolean;
        payments: boolean;
        blockchain: boolean;
        monitoring: boolean;
    };
}
```

#### 速率限制

| 账户类型 | 请求频率 | 突发限制 |
|---------|---------|---------|
| 免费账户 | 100请求/分钟 | 200请求 |
| 基础账户 | 1,000请求/分钟 | 2,000请求 |
| 专业账户 | 10,000请求/分钟 | 20,000请求 |
| 企业账户 | 无限制 | 无限制 |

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

创建新的支付交易，返回支付要约(Payment Offer)。

```http
POST /payment-processor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "create_payment" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |
| amount | number | 是 | 支付金额 | 0.001 |
| currency | string | 是 | 货币类型 | "USD" |
| asset | string | 否 | 区块链资产类型 | "USDC" |
| network | string | 否 | 区块链网络 | "base-sepolia" |
| description | string | 否 | 支付描述 | "API调用费用" |
| metadata | object | 否 | 自定义元数据 | {"user_id": "12345", "service": "premium_api"} |
| timeout | number | 否 | 超时时间（秒），默认30 | 30 |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "create_payment",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "amount": 0.001,
    "currency": "USD",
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
    "currency": "USD",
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
      "chain_id": 84532,
      "scheme": "TransferWithAuthorization"
    },
    "created_at": "2025-10-28T12:37:40Z",
    "expires_at": "2025-10-28T12:38:10Z",
    "facilitator_url": "https://facilitator-test.x402.org"
  }
}
```

#### 支持的资产类型

- **USDC**: USD Coin (主要支持资产)
- **ETH**: 以太坊
- **BTC**: 比特币
- **USDT**: Tether USD

#### 支持的网络

- **base-mainnet**: Base主网
- **base-sepolia**: Base测试网
- **ethereum-mainnet**: 以太坊主网
- **ethereum-sepolia**: 以太坊测试网

### 查询支付状态

查询指定支付的状态和详细信息。

```http
POST /payment-processor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "get_payment_status" |
| payment_id | string | 是 | 支付ID | "pay_1234567890" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "get_payment_status",
    "payment_id": "pay_1234567890",
    "user_id": "550e8400-e29b-41d4-a716-446655440000"
  }'
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "payment_id": "pay_1234567890",
    "status": "completed",
    "amount": 0.001,
    "currency": "USD",
    "asset": "USDC",
    "network": "base-sepolia",
    "transaction_hash": "0xabcdef123456789",
    "block_number": 12345678,
    "confirmed_at": "2025-10-28T12:37:45Z",
    "blockchain_confirmations": 12,
    "facilitator_url": "https://facilitator-test.x402.org",
    "metadata": {
      "user_id": "12345",
      "service": "premium_api",
      "description": "API调用费用"
    },
    "created_at": "2025-10-28T12:37:40Z",
    "updated_at": "2025-10-28T12:37:45Z"
  }
}
```

### 查询交易列表

获取用户的交易列表，支持分页和过滤。

```http
POST /payment-processor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "get_transactions" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |
| status | string | 否 | 状态过滤 | "completed" |
| limit | number | 否 | 返回数量限制 | 50 |
| offset | number | 否 | 偏移量 | 0 |
| start_date | string | 否 | 开始日期(ISO 8601) | "2025-10-28T00:00:00Z" |
| end_date | string | 否 | 结束日期(ISO 8601) | "2025-10-28T23:59:59Z" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "get_transactions",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "completed",
    "limit": 20,
    "offset": 0
  }'
```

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
        "currency": "USD",
        "asset": "USDC",
        "network": "base-sepolia",
        "status": "completed",
        "transaction_hash": "0xabcdef123456789",
        "block_number": 12345678,
        "confirmations": 12,
        "created_at": "2025-10-28T12:37:40Z",
        "confirmed_at": "2025-10-28T12:37:45Z",
        "facilitator_url": "https://facilitator-test.x402.org"
      }
    ],
    "pagination": {
      "total": 100,
      "limit": 20,
      "offset": 0,
      "has_more": true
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

## 📋 日志记录端点

### 记录审计日志

记录用户操作和系统事件到审计日志。

```http
POST /logger
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "log" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |
| action_type | string | 是 | 操作类型 | "payment_created" |
| resource | string | 是 | 资源类型 | "transactions" |
| level | string | 否 | 日志级别(info/warn/error/debug) | "info" |
| metadata | object | 否 | 操作元数据 | {"amount": 100.00, "currency": "USD"} |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/logger \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "log",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "action_type": "payment_created",
    "resource": "transactions",
    "level": "info",
    "metadata": {
      "amount": 100.00,
      "currency": "USD"
    }
  }'
```

#### 响应示例

```json
{
  "success": true,
  "message": "Log recorded successfully",
  "log_id": "log_1234567890"
}
```

### 记录错误日志

记录系统错误和异常信息。

```http
POST /logger
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "log_error" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |
| error_message | string | 是 | 错误信息 | "Payment processing failed" |
| error_stack | string | 否 | 错误堆栈 | "Error stack trace..." |
| context | object | 否 | 错误上下文 | {"transaction_id": "tx_1234567890"} |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/logger \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "log_error",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "error_message": "Payment processing failed",
    "error_stack": "Error: Payment processing failed\n    at...",
    "context": {
      "transaction_id": "tx_1234567890"
    }
  }'
```

#### 响应示例

```json
{
  "success": true,
  "message": "Error log recorded successfully",
  "log_id": "error_1234567890"
}
```

### 查询审计日志

查询用户的审计日志记录。

```http
POST /logger
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "get_logs" |
| user_id | string | 否 | 用户ID(管理员可查看所有) | "550e8400-e29b-41d4-a716-446655440000" |
| action_type | string | 否 | 操作类型过滤 | "payment_created" |
| level | string | 否 | 日志级别过滤 | "info" |
| start_date | string | 否 | 开始日期 | "2025-10-28T00:00:00.000Z" |
| end_date | string | 否 | 结束日期 | "2025-10-28T23:59:59.999Z" |
| limit | number | 否 | 返回数量限制 | 100 |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/logger \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "get_logs",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "action_type": "payment_created",
    "start_date": "2025-10-28T00:00:00.000Z",
    "end_date": "2025-10-28T23:59:59.999Z",
    "limit": 100
  }'
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "logs": [
      {
        "id": "log_1234567890",
        "user_id": "550e8400-e29b-41d4-a716-446655440000",
        "action_type": "payment_created",
        "resource": "transactions",
        "level": "info",
        "metadata": {
          "amount": 100.00,
          "currency": "USD"
        },
        "ip_address": "192.168.1.1",
        "user_agent": "Mozilla/5.0...",
        "created_at": "2025-10-28T12:37:40Z"
      }
    ],
    "pagination": {
      "total": 100,
      "limit": 100,
      "offset": 0,
      "has_more": false
    }
  }
}
```

### 日志级别说明

| 级别 | 描述 | 使用场景 |
|------|------|----------|
| `debug` | 调试信息 | 开发调试时使用 |
| `info` | 一般信息 | 正常操作记录 |
| `warn` | 警告信息 | 异常但不影响功能 |
| `error` | 错误信息 | 系统错误和异常 |

### 支持的操作类型

| 操作类型 | 描述 |
|----------|------|
| `payment_created` | 支付创建 |
| `payment_completed` | 支付完成 |
| `payment_failed` | 支付失败 |
| `api_key_created` | API密钥创建 |
| `api_key_revoked` | API密钥撤销 |
| `user_login` | 用户登录 |
| `user_logout` | 用户登出 |
| `permission_changed` | 权限变更 |
| `security_alert` | 安全告警 |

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
POST /api-key-manager
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "create_key" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |
| key_name | string | 是 | 密钥名称 | "Production API Key" |
| permissions | object | 否 | 权限配置 | {"read": true, "write": true} |
| expires_in_days | number | 否 | 过期天数(默认30) | 30 |

#### 权限配置

```json
{
  "permissions": {
    "read": true,
    "write": false,
    "admin": false,
    "audit": false,
    "endpoints": {
      "transactions": true,
      "payments": true,
      "blockchain": false,
      "monitoring": false
    }
  }
}
```

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/api-key-manager \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "create_key",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "key_name": "Production API Key",
    "permissions": {
      "read": true,
      "write": true,
      "admin": false,
      "endpoints": {
        "transactions": true,
        "payments": true
      }
    },
    "expires_in_days": 30
  }'
```

#### 响应示例

```json
{
  "success": true,
  "message": "API key created successfully",
  "api_key": {
    "id": "e37e4102-695c-4b74-af93-a41fb3978231",
    "key_name": "Production API Key",
    "api_key": "sk_e37e4102695c4b74af93a41fb3978231",
    "permissions": {
      "read": true,
      "write": true,
      "admin": false,
      "endpoints": {
        "transactions": true,
        "payments": true
      }
    },
    "expires_at": "2025-11-27T11:23:29.493Z",
    "created_at": "2025-10-28T11:23:29.493Z"
  }
}
```

### 列出API密钥

```http
POST /api-key-manager
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "list_keys" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/api-key-manager \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "list_keys",
    "user_id": "550e8400-e29b-41d4-a716-446655440000"
  }'
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "api_keys": [
      {
        "id": "e37e4102-695c-4b74-af93-a41fb3978231",
        "key_name": "Production API Key",
        "api_key_masked": "sk_e37e41**********8231",
        "permissions": {
          "read": true,
          "write": true
        },
        "last_used": "2025-10-28T10:30:00Z",
        "expires_at": "2025-11-27T11:23:29.493Z",
        "revoked": false,
        "created_at": "2025-10-28T11:23:29.493Z"
      }
    ]
  }
}
```

### 撤销API密钥

```http
POST /api-key-manager
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "revoke_key" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |
| key_id | string | 是 | 密钥ID | "e37e4102-695c-4b74-af93-a41fb3978231" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/api-key-manager \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "revoke_key",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "key_id": "e37e4102-695c-4b74-af93-a41fb3978231"
  }'
```

#### 响应示例

```json
{
  "success": true,
  "message": "API key revoked successfully",
  "revoked_key": {
    "id": "e37e4102-695c-4b74-af93-a41fb3978231",
    "key_name": "Production API Key",
    "revoked_at": "2025-10-28T12:00:00Z"
  }
}
```

### API密钥安全最佳实践

1. **定期轮换**: 建议每30天轮换一次API密钥
2. **权限最小化**: 只授予必要的权限
3. **环境隔离**: 开发和生产环境使用不同的密钥
4. **监控使用**: 定期检查API密钥使用情况
5. **安全存储**: 使用环境变量或密钥管理服务存储API密钥

## 📈 分析端点

### 获取支付统计

```http
POST /system-monitor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "get_analytics" |
| metric_type | string | 是 | 指标类型 | "payments" |
| period | string | 否 | 时间周期 | "7d" |
| group_by | string | 否 | 分组方式 | "day" |
| user_id | string | 否 | 用户ID过滤 | "550e8400-e29b-41d4-a716-446655440000" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "get_analytics",
    "metric_type": "payments",
    "period": "7d",
    "group_by": "day"
  }'
```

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
          "volume": 2.1,
          "success_rate": 0.98
        }
      ],
      "by_asset": {
        "USDC": { "count": 140, "volume": 14.5, "success_rate": 0.96 },
        "ETH": { "count": 10, "volume": 1.0, "success_rate": 0.90 }
      },
      "by_network": {
        "base-sepolia": { "count": 145, "volume": 15.0 },
        "base-mainnet": { "count": 5, "volume": 0.5 }
      }
    }
  }
}
```

### 获取用户活动统计

```http
POST /system-monitor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "get_user_analytics" |
| user_id | string | 是 | 用户ID | "550e8400-e29b-41d4-a716-446655440000" |
| period | string | 否 | 时间周期 | "30d" |

#### 响应示例

```json
{
  "success": true,
  "data": {
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "period": "30d",
    "total_payments": 25,
    "total_volume": 2.5,
    "success_rate": 0.96,
    "average_payment_amount": 0.1,
    "favorite_asset": "USDC",
    "most_used_network": "base-sepolia",
    "activity_timeline": [
      {
        "date": "2025-10-28",
        "payments": 3,
        "volume": 0.3
      }
    ]
  }
}
```

## 🛡️ 安全端点

### 验证签名

验证区块链交易签名的有效性。

```http
POST /payment-processor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "verify_signature" |
| signature | string | 是 | 签名数据 | "0x1234..." |
| message | object | 是 | 签名的消息 | {"amount": 100, "asset": "USDC"} |
| public_key | string | 是 | 公钥 | "0x5678..." |
| network | string | 否 | 网络 | "base-sepolia" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "verify_signature",
    "signature": "0x1234567890abcdef...",
    "message": {
      "amount": "1000000",
      "asset": "USDC",
      "network": "84532",
      "payee": "0x1234567890123456789012345678901234567890",
      "valid_after": 1699000000,
      "valid_before": 1699000300,
      "nonce": "0xabcdef123456789"
    },
    "public_key": "0x0987654321fedcba...",
    "network": "base-sepolia"
  }'
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "valid": true,
    "signer": "0x1234567890123456789012345678901234567890",
    "timestamp": 1699000000,
    "verification_method": "eth_sign",
    "network": "base-sepolia",
    "message_hash": "0xabcdef123456789",
    "signature_valid": true,
    "expires_at": 1699000300
  }
}
```

### 获取系统公钥

获取用于签名验证的系统公钥。

```http
POST /system-monitor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "get_public_keys" |
| network | string | 否 | 网络过滤 | "base-sepolia" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "get_public_keys",
    "network": "base-sepolia"
  }'
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "public_keys": [
      {
        "key_id": "key_001",
        "public_key": "0x1234567890123456789012345678901234567890",
        "network": "base-sepolia",
        "algorithm": "secp256k1",
        "created_at": "2025-10-28T00:00:00Z",
        "active": true
      },
      {
        "key_id": "key_002",
        "public_key": "0x0987654321098765432109876543210987654321",
        "network": "base-mainnet",
        "algorithm": "secp256k1",
        "created_at": "2025-10-28T00:00:00Z",
        "active": true
      }
    ],
    "current_key_id": "key_001",
    "key_rotation_schedule": "2025-11-28T00:00:00Z"
  }
}
```

### 验证支付载荷

验证完整的支付载荷，包括签名和元数据。

```http
POST /payment-processor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "verify_payment_payload" |
| payment_payload | object | 是 | 支付载荷 | {...} |
| payment_id | string | 是 | 支付ID | "pay_1234567890" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "verify_payment_payload",
    "payment_id": "pay_1234567890",
    "payment_payload": {
      "amount": "1000000",
      "asset": "USDC",
      "network": "84532",
      "payee": "0x1234567890123456789012345678901234567890",
      "valid_after": 1699000000,
      "valid_before": 1699000300,
      "nonce": "0xabcdef123456789",
      "signature": "0x1234567890abcdef...",
      "scheme": "TransferWithAuthorization"
    }
  }'
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "valid": true,
    "verification_results": {
      "signature_valid": true,
      "message_valid": true,
      "timing_valid": true,
      "network_valid": true,
      "amount_valid": true
    },
    "payment_details": {
      "payment_id": "pay_1234567890",
      "amount": "1000000",
      "asset": "USDC",
      "network": "base-sepolia",
      "payee": "0x1234567890123456789012345678901234567890",
      "payer": "0x0987654321098765432109876543210987654321",
      "expires_at": 1699000300
    },
    "security_checks": {
      "replay_protection": true,
      "nonce_unique": true,
      "signature_format": true,
      "message_integrity": true
    }
  }
}
```

## 🔧 工具端点

### 健康检查

检查系统各个组件的健康状态。

```http
POST /system-monitor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "health_check" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "health_check"
  }'
```

#### 响应示例

```json
{
  "success": true,
  "health": {
    "timestamp": "2025-10-28T11:23:30.000Z",
    "status": "healthy",
    "services": {
      "database": "healthy",
      "auth": "healthy",
      "storage": "healthy",
      "blockchain": "healthy"
    },
    "uptime": 0.029,
    "memory": {
      "used": 7800216,
      "total": 9605120,
      "external": 3024301
    },
    "version": "2.0.0"
  }
}
```

### 记录系统指标

记录系统性能和使用指标。

```http
POST /system-monitor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "record_metric" |
| metric_type | string | 是 | 指标类型 | "api_requests" |
| metric_value | number | 是 | 指标值 | 150 |
| metadata | object | 否 | 指标元数据 | {"endpoint": "/api/v1/payments", "status": "success"} |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "record_metric",
    "metric_type": "api_requests",
    "metric_value": 150,
    "metadata": {
      "endpoint": "/api/v1/payments",
      "status": "success"
    }
  }'
```

#### 响应示例

```json
{
  "success": true,
  "message": "Metric recorded successfully",
  "metric_id": "metric_1234567890"
}
```

### 获取系统指标

查询系统性能和使用指标。

```http
POST /system-monitor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "get_metrics" |
| metric_type | string | 是 | 指标类型 | "api_requests" |
| limit | number | 否 | 返回数量限制 | 50 |
| start_date | string | 否 | 开始日期 | "2025-10-28T00:00:00Z" |
| end_date | string | 否 | 结束日期 | "2025-10-28T23:59:59Z" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "get_metrics",
    "metric_type": "api_requests",
    "limit": 50
  }'
```

#### 响应示例

```json
{
  "success": true,
  "data": {
    "metrics": [
      {
        "id": "metric_1234567890",
        "metric_type": "api_requests",
        "metric_value": 150,
        "metadata": {
          "endpoint": "/api/v1/payments",
          "status": "success"
        },
        "recorded_at": "2025-10-28T12:37:40Z"
      }
    ],
    "summary": {
      "total_requests": 1500,
      "success_rate": 0.98,
      "average_response_time": 0.25
    }
  }
}
```

### 获取网络信息

获取支持的区块链网络列表和配置。

```http
POST /system-monitor
```

#### 请求参数

| 参数 | 类型 | 必需 | 描述 | 示例值 |
|------|------|------|------|--------|
| action | string | 是 | 操作类型 | "get_networks" |

#### 请求示例

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor \
  -H "Content-Type: application/json" \
  -H "X-API-Key: sk_e37e4102695c4b74af93a41fb3978231" \
  -d '{
    "action": "get_networks"
  }'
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
        "status": "active",
        "assets": ["USDC", "ETH"],
        "average_confirmation_time": 15,
        "transaction_fee": "0.001"
      },
      {
        "id": "base-sepolia",
        "name": "Base Sepolia",
        "chain_id": 84532,
        "currency": "ETH",
        "block_explorer": "https://sepolia.basescan.org",
        "facilitator_url": "https://facilitator-test.x402.org",
        "status": "active",
        "assets": ["USDC", "ETH"],
        "average_confirmation_time": 15,
        "transaction_fee": "0.001"
      }
    ]
  }
}
```

## ⚠️ 错误代码和状态说明

### HTTP状态码

| 状态码 | 说明 | 场景 |
|--------|------|------|
| 200 | 请求成功 | 正常响应 |
| 201 | 创建成功 | 资源创建成功 |
| 400 | 请求参数错误 | 参数验证失败 |
| 401 | 认证失败 | API密钥无效或缺失 |
| 402 | 支付Required | 需要支付才能访问资源 |
| 403 | 权限不足 | 权限验证失败 |
| 404 | 资源不存在 | 资源未找到 |
| 429 | 请求频率限制 | 超出速率限制 |
| 500 | 服务器内部错误 | 系统内部错误 |
| 502 | 网关错误 | 上游服务不可用 |
| 503 | 服务不可用 | 系统维护中 |

### 通用错误代码

| 错误代码 | HTTP状态码 | 描述 | 解决方案 |
|----------|------------|------|----------|
| `MISSING_PARAMS` | 400 | 缺少必需参数 | 检查请求参数完整性 |
| `INVALID_REQUEST` | 400 | 请求参数无效 | 验证参数格式和类型 |
| `INVALID_API_KEY` | 401 | API密钥无效 | 检查API密钥是否正确 |
| `EXPIRED_API_KEY` | 401 | API密钥已过期 | 重新生成API密钥 |
| `UNAUTHORIZED` | 401 | 认证失败 | 验证认证凭据 |
| `FORBIDDEN` | 403 | 权限不足 | 检查用户权限配置 |
| `NOT_FOUND` | 404 | 资源不存在 | 确认资源ID正确 |
| `RATE_LIMITED` | 429 | 请求频率限制 | 降低请求频率或升级账户 |
| `RATE_LIMIT_EXCEEDED` | 429 | 超出限流限制 | 等待重置窗口或升级账户 |
| `INTERNAL_ERROR` | 500 | 服务器内部错误 | 联系技术支持 |
| `CONFIG_ERROR` | 500 | 配置错误 | 检查系统配置 |
| `FUNCTION_ERROR` | 500 | 函数执行错误 | 检查函数逻辑 |

### 支付特定错误代码

| 错误代码 | HTTP状态码 | 描述 | 解决方案 |
|----------|------------|------|----------|
| `INSUFFICIENT_FUNDS` | 402 | 余额不足 | 检查账户余额 |
| `INVALID_SIGNATURE` | 402 | 签名无效 | 验证签名格式和内容 |
| `PAYMENT_EXPIRED` | 402 | 支付已过期 | 重新创建支付 |
| `NETWORK_ERROR` | 402 | 网络错误 | 检查网络连接 |
| `BLOCKCHAIN_ERROR` | 402 | 区块链交互错误 | 检查区块链网络状态 |
| `FACILITATOR_UNAVAILABLE` | 502 | 促进器不可用 | 等待服务恢复或联系支持 |
| `TRANSACTION_FAILED` | 402 | 交易处理失败 | 检查交易参数和网络状态 |

### 错误响应格式

```json
{
  "success": false,
  "error": {
    "code": "INVALID_REQUEST",
    "message": "请求参数无效",
    "details": {
      "field": "amount",
      "reason": "金额必须大于0",
      "provided_value": -100
    },
    "request_id": "req_1234567890",
    "timestamp": "2025-10-28T12:37:40Z"
  }
}
```

### 支付状态说明

| 状态 | 描述 | 说明 |
|------|------|------|
| `pending` | 待处理 | 支付已创建，等待用户确认 |
| `processing` | 处理中 | 正在验证和处理支付 |
| `completed` | 已完成 | 支付成功完成 |
| `failed` | 失败 | 支付失败，可能的原因包括余额不足、签名无效等 |
| `cancelled` | 已取消 | 用户主动取消支付 |
| `refunded` | 已退款 | 支付金额已退回 |
| `expired` | 已过期 | 支付超过有效期未完成 |

### 交易状态说明

| 状态 | 描述 | 区块链确认 |
|------|------|------------|
| `pending` | 待确认 | 交易已提交，等待区块链确认 |
| `confirmed` | 已确认 | 区块链已确认交易 |
| `failed` | 失败 | 交易在区块链上失败 |
| `reverted` | 已回滚 | 交易被回滚 |

## 📝 请求限制

### 频率限制

| 账户类型 | 请求/分钟 | 突发限制 | 并发限制 |
|---------|-----------|----------|----------|
| 免费账户 | 100 | 200 | 10 |
| 基础账户 | 1,000 | 2,000 | 50 |
| 专业账户 | 10,000 | 20,000 | 200 |
| 企业账户 | 无限制 | 无限制 | 无限制 |

### 数据限制

- **单次支付金额**: 最小0.000001，最大1,000,000
- **批量查询**: 最多100条记录
- **Webhook重试**: 最多5次，指数退避
- **API密钥数量**: 每个用户最多10个
- **日志查询**: 最多1000条记录

## 🔄 响应头

### 标准响应头

```
X-Request-ID: req_1234567890
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1699000000
X-Response-Time: 245ms
X-API-Version: v2.0
```

### 支付相关响应头

```
X-Payment-Required: true
X-Payment-Amount: 1000000
X-Payment-Asset: USDC
X-Payment-Network: 84532
X-Payment-Expires: 1699000300
```

### 安全相关响应头

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

## 💻 完整代码示例

### JavaScript/TypeScript客户端

```typescript
import { PaymentClient } from '@x402/sdk';

// 初始化客户端
const client = new PaymentClient({
  apiKey: 'sk_e37e4102695c4b74af93a41fb3978231',
  network: 'base-sepolia',
  environment: 'testnet',
  facilitatorUrl: 'https://facilitator-test.x402.org'
});

// 完整的支付流程示例
class X402PaymentHandler {
  constructor(private client: PaymentClient) {}

  // 创建支付
  async createPayment(amount: number, asset: string, description: string) {
    try {
      const payment = await this.client.createPayment({
        amount,
        asset,
        description,
        metadata: {
          user_id: 'user_123',
          timestamp: Date.now()
        }
      });

      return payment;
    } catch (error) {
      console.error('支付创建失败:', error);
      throw error;
    }
  }

  // 处理402响应
  async handlePaymentRequired(response: Response) {
    const paymentOffer = await response.json();
    
    // 创建支付载荷
    const paymentPayload = await this.createPaymentPayload(paymentOffer);
    
    return paymentPayload;
  }

  // 创建支付载荷（需要钱包签名）
  private async createPaymentPayload(paymentOffer: any) {
    // 这里应该集成钱包签名逻辑
    // 示例使用ethers.js
    const { ethers } = require('ethers');
    
    const provider = new ethers.providers.Web3Provider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    const signer = provider.getSigner();
    
    const message = {
      amount: paymentOffer.amount,
      asset: paymentOffer.asset,
      network: paymentOffer.network,
      payee: paymentOffer.payee_address,
      validAfter: Math.floor(Date.now() / 1000),
      validBefore: Math.floor(Date.now() / 1000) + 300,
      nonce: this.generateNonce()
    };
    
    const signature = await signer.signMessage(JSON.stringify(message));
    
    return {
      ...message,
      signature,
      scheme: 'TransferWithAuthorization'
    };
  }

  // 生成随机数
  private generateNonce(): string {
    return '0x' + Math.random().toString(16).substr(2, 64);
  }

  // 查询支付状态
  async checkPaymentStatus(paymentId: string) {
    try {
      const status = await this.client.getPaymentStatus(paymentId);
      return status;
    } catch (error) {
      console.error('查询支付状态失败:', error);
      throw error;
    }
  }

  // 监听支付状态变化
  async monitorPayment(paymentId: string, callback: (status: any) => void) {
    const interval = setInterval(async () => {
      try {
        const status = await this.checkPaymentStatus(paymentId);
        callback(status);
        
        if (['completed', 'failed', 'expired'].includes(status.status)) {
          clearInterval(interval);
        }
      } catch (error) {
        console.error('监控支付状态失败:', error);
        clearInterval(interval);
      }
    }, 5000);

    // 30秒后停止监听
    setTimeout(() => clearInterval(interval), 30000);
  }
}

// 使用示例
const paymentHandler = new X402PaymentHandler(client);

// 创建支付
async function example() {
  try {
    const payment = await paymentHandler.createPayment(0.001, 'USDC', 'API调用费用');
    console.log('支付创建成功:', payment);
    
    // 监听支付状态
    paymentHandler.monitorPayment(payment.payment_id, (status) => {
      console.log('支付状态更新:', status);
    });
  } catch (error) {
    console.error('支付处理失败:', error);
  }
}
```

### Python客户端

```python
import asyncio
import aiohttp
import json
from typing import Dict, Any, Optional

class X402PaymentClient:
    def __init__(self, api_key: str, network: str = 'base-sepolia'):
        self.api_key = api_key
        self.network = network
        self.base_url = 'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1'
        self.session = None

    async def __aenter__(self):
        self.session = aiohttp.ClientSession(
            headers={
                'X-API-Key': self.api_key,
                'Content-Type': 'application/json'
            }
        )
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()

    async def create_payment(self, amount: float, asset: str, description: str, 
                           metadata: Optional[Dict] = None) -> Dict[str, Any]:
        """创建支付"""
        payload = {
            'action': 'create_payment',
            'user_id': 'user_123',  # 应该从认证获取
            'amount': amount,
            'currency': 'USD',
            'asset': asset,
            'network': self.network,
            'description': description,
            'metadata': metadata or {}
        }

        async with self.session.post(
            f'{self.base_url}/payment-processor',
            json=payload
        ) as response:
            result = await response.json()
            if not result.get('success'):
                raise Exception(f"支付创建失败: {result.get('error', {})}")
            return result['data']

    async def get_payment_status(self, payment_id: str) -> Dict[str, Any]:
        """查询支付状态"""
        payload = {
            'action': 'get_payment_status',
            'payment_id': payment_id,
            'user_id': 'user_123'
        }

        async with self.session.post(
            f'{self.base_url}/payment-processor',
            json=payload
        ) as response:
            result = await response.json()
            if not result.get('success'):
                raise Exception(f"查询支付状态失败: {result.get('error', {})}")
            return result['data']

    async def get_transactions(self, limit: int = 20) -> Dict[str, Any]:
        """获取交易列表"""
        payload = {
            'action': 'get_transactions',
            'user_id': 'user_123',
            'limit': limit
        }

        async with self.session.post(
            f'{self.base_url}/payment-processor',
            json=payload
        ) as response:
            result = await response.json()
            if not result.get('success'):
                raise Exception(f"获取交易列表失败: {result.get('error', {})}")
            return result['data']

    async def health_check(self) -> Dict[str, Any]:
        """健康检查"""
        payload = {'action': 'health_check'}

        async with self.session.post(
            f'{self.base_url}/system-monitor',
            json=payload
        ) as response:
            result = await response.json()
            return result

# 使用示例
async def example():
    async with X402PaymentClient('sk_e37e4102695c4b74af93a41fb3978231') as client:
        try:
            # 创建支付
            payment = await client.create_payment(
                amount=0.001,
                asset='USDC',
                description='API调用费用',
                metadata={'user_id': 'user_123'}
            )
            print(f"支付创建成功: {payment}")

            # 查询支付状态
            status = await client.get_payment_status(payment['payment_id'])
            print(f"支付状态: {status}")

            # 获取交易列表
            transactions = await client.get_transactions()
            print(f"交易列表: {transactions}")

        except Exception as error:
            print(f"操作失败: {error}")

# 运行示例
if __name__ == '__main__':
    asyncio.run(example())
```

### cURL示例

```bash
#!/bin/bash

# X402支付系统API测试脚本

API_KEY="sk_e37e4102695c4b74af93a41fb3978231"
BASE_URL="https://fwskzhfgmjwuentoytah.supabase.co/functions/v1"

# 1. 健康检查
echo "=== 健康检查 ==="
curl -X POST "$BASE_URL/system-monitor" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d '{"action": "health_check"}' | jq .

# 2. 创建支付
echo -e "\n=== 创建支付 ==="
PAYMENT_RESPONSE=$(curl -s -X POST "$BASE_URL/payment-processor" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d '{
    "action": "create_payment",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "amount": 0.001,
    "currency": "USD",
    "asset": "USDC",
    "network": "base-sepolia",
    "description": "API调用费用",
    "metadata": {
      "user_id": "12345",
      "service": "premium_api"
    }
  }')

echo "$PAYMENT_RESPONSE" | jq .

# 提取支付ID
PAYMENT_ID=$(echo "$PAYMENT_RESPONSE" | jq -r '.data.payment_id')

# 3. 查询支付状态
echo -e "\n=== 查询支付状态 ==="
curl -X POST "$BASE_URL/payment-processor" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d "{
    \"action\": \"get_payment_status\",
    \"payment_id\": \"$PAYMENT_ID\",
    \"user_id\": \"550e8400-e29b-41d4-a716-446655440000\"
  }" | jq .

# 4. 获取交易列表
echo -e "\n=== 获取交易列表 ==="
curl -X POST "$BASE_URL/payment-processor" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d '{
    "action": "get_transactions",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "limit": 10
  }' | jq .

# 5. 记录日志
echo -e "\n=== 记录审计日志 ==="
curl -X POST "$BASE_URL/logger" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY" \
  -d '{
    "action": "log",
    "user_id": "550e8400-e29b-41d4-a716-446655440000",
    "action_type": "api_test",
    "resource": "api",
    "level": "info",
    "metadata": {
      "test_type": "curl_test",
      "timestamp": "'$(date -Iseconds)'"
    }
  }' | jq .

echo -e "\n=== API测试完成 ==="
```

## 📚 相关文档

更多详细信息请参考：

### 核心文档
- [快速开始指南](./quick-start.md) - 5分钟快速集成
- [安全最佳实践](./security.md) - 安全使用指南
- [故障排除手册](./troubleshooting.md) - 问题排查指南
- [常见问题解答](./faq.md) - 常见问题解答

### 高级功能
- [Webhook配置](./endpoints/webhooks.md) - 事件通知设置
- [批量支付](./endpoints/batch-payments.md) - 批量操作指南
- [高级分析](./endpoints/analytics.md) - 数据分析接口

### 开发资源
- [SDK文档](https://github.com/x402/sdk) - 客户端库
- [代码示例](./examples/) - 完整示例代码
- [测试工具](./testing-tools/) - 开发和测试工具

---

**文档版本**: v2.0  
**最后更新**: 2025-10-28 20:06:16  
**维护者**: X402开发团队  
**审核状态**: 已审核 ✅
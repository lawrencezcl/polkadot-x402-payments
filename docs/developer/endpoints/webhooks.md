# Webhook配置详细文档

Webhook允许您接收X402支付系统的实时事件通知，实现异步事件处理和系统集成。

## 📋 概述

Webhook是X402系统向您的应用推送实时事件的重要机制。通过配置Webhook，您可以：

- 实时接收支付状态变化通知
- 自动更新订单和用户状态
- 触发后续业务流程
- 实现系统间的松耦合集成

## 🔔 支持的事件类型

### 支付相关事件

| 事件类型 | 描述 | 触发时机 |
|----------|------|----------|
| `payment.created` | 支付创建 | 支付请求创建时 |
| `payment.pending` | 支付待处理 | 等待用户签名时 |
| `payment.processing` | 支付处理中 | 正在验证和执行时 |
| `payment.completed` | 支付完成 | 链上交易确认时 |
| `payment.failed` | 支付失败 | 支付失败时 |
| `payment.cancelled` | 支付取消 | 用户主动取消时 |
| `payment.expired` | 支付过期 | 支付超时过期时 |

### 交易相关事件

| 事件类型 | 描述 | 触发时机 |
|----------|------|----------|
| `transaction.created` | 交易创建 | 链上交易创建时 |
| `transaction.confirmed` | 交易确认 | 达到确认数时 |
| `transaction.failed` | 交易失败 | 交易执行失败时 |
| `transaction.reverted` | 交易回滚 | 交易被回滚时 |

### 系统事件

| 事件类型 | 描述 | 触发时机 |
|----------|------|----------|
| `webhook.delivery.failed` | Webhook投递失败 | 投递失败时 |
| `api_key.rotated` | API密钥轮换 | 密钥轮换时 |
| `quota.exceeded` | 配额超限 | 达到使用限制时 |

## 🔧 Webhook配置

### 创建Webhook

```http
POST /api/v1/webhooks
```

创建新的Webhook端点配置。

#### 请求参数

| 参数 | 类型 | 必需 | 描述 |
|------|------|------|------|
| url | string | 是 | Webhook接收URL |
| events | array | 是 | 监听的事件类型列表 |
| secret | string | 否 | 签名密钥，用于验证请求 |
| description | string | 否 | Webhook描述 |
| active | boolean | 否 | 是否启用，默认true |
| timeout | number | 否 | 超时时间（秒），默认30 |
| retry_policy | object | 否 | 重试策略配置 |

#### 事件类型

```json
[
  "payment.completed",
  "payment.failed",
  "transaction.confirmed"
]
```

#### 重试策略配置

```json
{
  "max_attempts": 5,
  "initial_delay": 1,
  "max_delay": 300,
  "backoff_multiplier": 2,
  "retry_on_status": [500, 502, 503, 504]
}
```

### 请求示例

```bash
curl -X POST https://api.x402.org/api/v1/webhooks \
  -H "X-API-Key: your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://your-app.com/webhooks/x402",
    "events": [
      "payment.completed",
      "payment.failed",
      "transaction.confirmed"
    ],
    "secret": "your_webhook_secret",
    "description": "支付状态通知",
    "active": true,
    "timeout": 30,
    "retry_policy": {
      "max_attempts": 3,
      "initial_delay": 5,
      "max_delay": 60
    }
  }'
```

### 响应示例

```json
{
  "success": true,
  "data": {
    "webhook_id": "wh_1234567890abcdef",
    "url": "https://your-app.com/webhooks/x402",
    "events": [
      "payment.completed",
      "payment.failed",
      "transaction.confirmed"
    ],
    "secret": "your_webhook_secret",
    "description": "支付状态通知",
    "active": true,
    "timeout": 30,
    "retry_policy": {
      "max_attempts": 3,
      "initial_delay": 5,
      "max_delay": 60
    },
    "delivery_stats": {
      "total_deliveries": 0,
      "successful_deliveries": 0,
      "failed_deliveries": 0,
      "last_delivery": null
    },
    "created_at": "2025-10-28T12:37:40Z",
    "updated_at": "2025-10-28T12:37:40Z"
  }
}
```

## 📊 Webhook管理

### 列出Webhooks

```http
GET /api/v1/webhooks
```

获取所有Webhook配置列表。

#### 查询参数

| 参数 | 类型 | 描述 |
|------|------|------|
| active | boolean | 过滤活跃的Webhooks |
| events | string | 过滤包含特定事件的Webhooks |
| page | number | 页码 |
| limit | number | 每页数量 |

### 获取Webhook详情

```http
GET /api/v1/webhooks/{webhook_id}
```

获取指定Webhook的详细信息。

### 更新Webhook

```http
PUT /api/v1/webhooks/{webhook_id}
```

更新Webhook配置。

#### 可更新字段

| 参数 | 类型 | 描述 |
|------|------|------|
| url | string | 新的接收URL |
| events | array | 新的事件类型列表 |
| secret | string | 新的签名密钥 |
| description | string | 新的描述 |
| active | boolean | 启用/禁用状态 |
| timeout | number | 新的超时时间 |
| retry_policy | object | 新的重试策略 |

### 删除Webhook

```http
DELETE /api/v1/webhooks/{webhook_id}
```

删除指定的Webhook配置。

## 📨 Webhook事件格式

### 事件结构

所有Webhook事件都遵循统一的JSON格式：

```json
{
  "id": "evt_1234567890abcdef",
  "type": "payment.completed",
  "created": 1699000000,
  "data": {
    // 事件具体数据
  },
  "api_version": "2025-10-28",
  "request_id": "req_0987654321fedcba",
  "account_id": "acct_1234567890"
}
```

### 事件字段说明

| 字段 | 类型 | 描述 |
|------|------|------|
| id | string | 事件唯一标识符 |
| type | string | 事件类型 |
| created | number | 事件创建时间戳 |
| data | object | 事件数据 |
| api_version | string | API版本 |
| request_id | string | 请求ID |
| account_id | string | 账户ID |

## 📋 事件类型详解

### payment.completed

支付成功完成时触发。

```json
{
  "id": "evt_1234567890",
  "type": "payment.completed",
  "created": 1699000000,
  "data": {
    "payment_id": "pay_0987654321",
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "transaction_hash": "0xabcdef123456789",
    "block_number": 12345678,
    "payer": {
      "address": "0x1234567890123456789012345678901234567890",
      "user_id": "12345"
    },
    "payee": {
      "address": "0x0987654321098765432109876543210987654321"
    },
    "fees": {
      "gas_fee": 0.0003,
      "facilitator_fee": 0.00001,
      "total": 0.00031
    },
    "metadata": {
      "service": "premium_api",
      "user_id": "12345"
    },
    "confirmed_at": "2025-10-28T12:37:45Z"
  }
}
```

### payment.failed

支付失败时触发。

```json
{
  "id": "evt_1234567891",
  "type": "payment.failed",
  "created": 1699000000,
  "data": {
    "payment_id": "pay_0987654322",
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "failure_reason": "insufficient_funds",
    "failure_details": {
      "required": 0.001,
      "available": 0.0005,
      "asset": "USDC"
    },
    "metadata": {
      "service": "premium_api",
      "user_id": "12345"
    },
    "failed_at": "2025-10-28T12:37:50Z"
  }
}
```

### transaction.confirmed

交易确认时触发。

```json
{
  "id": "evt_1234567892",
  "type": "transaction.confirmed",
  "created": 1699000000,
  "data": {
    "transaction_id": "tx_abcdef123456789",
    "payment_id": "pay_0987654321",
    "transaction_hash": "0xabcdef123456789abcdef123456789abcdef123456789abcdef123456789abcdef",
    "block_number": 12345678,
    "confirmations": 12,
    "gas_used": 150000,
    "gas_price": "2000000000",
    "status": "confirmed",
    "confirmed_at": "2025-10-28T12:37:45Z"
  }
}
```

## 🔐 安全验证

### 签名验证

每个Webhook请求都包含签名信息，用于验证请求的真实性。

#### 签名头

```
X-X402-Signature: t=1699000000,v1=signature_hash
X-X402-Timestamp: 1699000000
X-X402-Event-Type: payment.completed
```

#### 验证过程

1. 提取签名和时间戳
2. 构造签名字符串
3. 使用密钥计算HMAC
4. 比较签名是否匹配
5. 检查时间戳是否在允许范围内

#### 验证示例

```javascript
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret, timestamp) {
  // 检查时间戳（5分钟窗口）
  const currentTime = Math.floor(Date.now() / 1000);
  if (Math.abs(currentTime - timestamp) > 300) {
    throw new Error('请求时间戳超出允许范围');
  }

  // 构造签名字符串
  const signedPayload = `${timestamp}.${payload}`;
  
  // 计算HMAC
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex');
  
  // 验证签名
  if (signature !== expectedSignature) {
    throw new Error('签名验证失败');
  }
  
  return true;
}

// 使用示例
try {
  const signature = req.headers['x-x402-signature'];
  const timestamp = parseInt(req.headers['x-x402-timestamp']);
  const payload = req.body;
  
  verifyWebhookSignature(
    JSON.stringify(payload), 
    signature, 
    'your_webhook_secret', 
    timestamp
  );
  
  console.log('Webhook验证成功');
} catch (error) {
  console.error('Webhook验证失败:', error.message);
  res.status(401).send('Unauthorized');
}
```

```python
import hmac
import hashlib
import time
from flask import request, jsonify

def verify_webhook_signature(payload, signature, secret, timestamp):
    # 检查时间戳
    current_time = int(time.time())
    if abs(current_time - timestamp) > 300:
        raise ValueError('请求时间戳超出允许范围')
    
    # 构造签名字符串
    signed_payload = f"{timestamp}.{payload}"
    
    # 计算HMAC
    expected_signature = hmac.new(
        secret.encode('utf-8'),
        signed_payload.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()
    
    # 验证签名
    if not hmac.compare_digest(signature, expected_signature):
        raise ValueError('签名验证失败')
    
    return True

@app.route('/webhooks/x402', methods=['POST'])
def handle_webhook():
    try:
        signature = request.headers.get('X-X402-Signature')
        timestamp = int(request.headers.get('X-X402-Timestamp'))
        payload = request.get_data(as_text=True)
        
        verify_webhook_signature(
            payload,
            signature,
            'your_webhook_secret',
            timestamp
        )
        
        # 处理事件
        event = request.get_json()
        process_webhook_event(event)
        
        return jsonify({'status': 'success'})
        
    except Exception as e:
        print(f'Webhook验证失败: {e}')
        return jsonify({'error': 'Unauthorized'}), 401
```

## 🔄 重试机制

### 自动重试

X402系统会自动重试失败的Webhook投递：

- **最大重试次数**: 5次
- **初始延迟**: 1秒
- **最大延迟**: 5分钟
- **退避策略**: 指数退避

### 重试状态

```json
{
  "delivery_id": "del_1234567890",
  "webhook_id": "wh_0987654321",
  "event_id": "evt_abcdef123456789",
  "status": "failed",
  "attempts": 3,
  "last_attempt": "2025-10-28T12:37:45Z",
  "next_retry": "2025-10-28T12:38:15Z",
  "error_message": "Connection timeout",
  "response_code": 504
}
```

### 手动重试

```http
POST /api/v1/webhooks/{webhook_id}/deliveries/{delivery_id}/retry
```

手动重试失败的Webhook投递。

## 📊 Webhook统计

### 获取投递统计

```http
GET /api/v1/webhooks/{webhook_id}/deliveries
```

获取Webhook投递历史和统计信息。

#### 查询参数

| 参数 | 类型 | 描述 |
|------|------|------|
| status | string | 投递状态 (success, failed, pending) |
| event_type | string | 事件类型 |
| start_date | string | 开始日期 |
| end_date | string | 结束日期 |
| page | number | 页码 |
| limit | number | 每页数量 |

### 响应示例

```json
{
  "success": true,
  "data": {
    "deliveries": [
      {
        "delivery_id": "del_1234567890",
        "event_id": "evt_abcdef123456789",
        "event_type": "payment.completed",
        "status": "success",
        "attempts": 1,
        "response_code": 200,
        "response_time": 150,
        "delivered_at": "2025-10-28T12:37:45Z"
      }
    ],
    "stats": {
      "total_deliveries": 1000,
      "successful_deliveries": 950,
      "failed_deliveries": 50,
      "success_rate": 0.95,
      "average_response_time": 180
    }
  }
}
```

## 💡 最佳实践

### 1. 快速响应

Webhook处理应该快速完成，避免超时：

```javascript
app.post('/webhooks/x402', async (req, res) => {
  // 验证签名
  if (!verifySignature(req)) {
    return res.status(401).send('Unauthorized');
  }
  
  // 异步处理事件
  processEventAsync(req.body);
  
  // 立即响应
  res.status(200).send('OK');
});

async function processEventAsync(event) {
  // 将事件放入队列异步处理
  await eventQueue.add('process-event', event);
}
```

### 2. 幂等性处理

确保Webhook处理是幂等的，避免重复处理：

```javascript
const processedEvents = new Set();

async function processEvent(event) {
  // 检查是否已处理
  if (processedEvents.has(event.id)) {
    console.log(`事件 ${event.id} 已处理，跳过`);
    return;
  }
  
  try {
    // 处理事件逻辑
    await handlePaymentCompleted(event.data);
    
    // 标记为已处理
    processedEvents.add(event.id);
    
    // 持久化到数据库
    await saveProcessedEvent(event.id);
    
  } catch (error) {
    console.error(`处理事件 ${event.id} 失败:`, error);
    throw error;
  }
}
```

### 3. 错误处理

正确处理各种错误情况：

```javascript
app.post('/webhooks/x402', async (req, res) => {
  try {
    // 验证签名
    verifySignature(req);
    
    // 处理事件
    await processEvent(req.body);
    
    res.status(200).send('OK');
    
  } catch (error) {
    if (error.name === 'SignatureError') {
      res.status(401).send('Unauthorized');
    } else if (error.name === 'ValidationError') {
      res.status(400).send('Bad Request');
    } else {
      // 服务器错误，X402会重试
      console.error('Webhook处理失败:', error);
      res.status(500).send('Internal Server Error');
    }
  }
});
```

### 4. 监控和日志

监控Webhook处理情况：

```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'webhooks.log' })
  ]
});

app.post('/webhooks/x402', async (req, res) => {
  const startTime = Date.now();
  
  try {
    logger.info('收到Webhook事件', {
      event_id: req.body.id,
      event_type: req.body.type,
      timestamp: req.body.created
    });
    
    await processEvent(req.body);
    
    logger.info('Webhook事件处理成功', {
      event_id: req.body.id,
      processing_time: Date.now() - startTime
    });
    
    res.status(200).send('OK');
    
  } catch (error) {
    logger.error('Webhook事件处理失败', {
      event_id: req.body.id,
      error: error.message,
      processing_time: Date.now() - startTime
    });
    
    res.status(500).send('Internal Server Error');
  }
});
```

## 🧪 测试Webhook

### 测试端点

```http
POST /api/v1/webhooks/{webhook_id}/test
```

发送测试事件到Webhook端点。

#### 请求参数

| 参数 | 类型 | 描述 |
|------|------|------|
| event_type | string | 测试事件类型 |
| payload | object | 测试数据 |

### 请求示例

```bash
curl -X POST https://api.x402.org/api/v1/webhooks/wh_1234567890/test \
  -H "X-API-Key: your_api_key" \
  -H "Content-Type: application/json" \
  -d '{
    "event_type": "payment.completed",
    "payload": {
      "payment_id": "test_payment_123",
      "amount": 0.001,
      "asset": "USDC"
    }
  }'
```

---

更多Webhook相关功能请参考：
- [支付端点](./payments.md)
- [交易端点](./transactions.md)
- [安全指南](../security.md)
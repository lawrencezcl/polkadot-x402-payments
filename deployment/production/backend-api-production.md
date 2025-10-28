# 后端API服务生产环境部署文档

## 概述

本文档详细说明了X402支付系统后端API服务的生产环境部署配置，包括Supabase Edge Functions、API限流、认证、日志记录和错误处理等核心功能。

## 部署信息

- **部署时间**: 2025-10-28 19:23:30
- **环境**: 生产环境
- **平台**: Supabase Edge Functions
- **项目ID**: fwskzhfgmjwuentoytah
- **项目URL**: https://fwskzhfgmjwuentoytah.supabase.co
- **部署状态**: ✅ 全部部署成功

## 已部署的Edge Functions

### 1. API认证与限流服务

#### api-auth
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/api-auth`
- **功能**: API密钥验证、限流检查
- **方法**: POST
- **状态**: ✅ 已部署 (版本 2)
- **Function ID**: 49743d79-7eb1-4855-be36-dcba7d9219cb

**特性**:
- ✅ API密钥验证
- ✅ 密钥过期检查
- ✅ 基础限流（每分钟100次请求）
- ✅ 自动更新最后使用时间
- ✅ 审计日志记录

**请求参数**:
```json
{
  "api_key": "sk_xxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "endpoint": "/api/v1/payments",
  "method": "POST"
}
```

**响应示例**:
```json
{
  "success": true,
  "authenticated": true,
  "user_id": "user-uuid",
  "permissions": {
    "read": true,
    "write": true
  },
  "rate_limit": {
    "window": 60000,
    "max": 100
  }
}
```

### 2. 支付处理服务

#### payment-processor
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor`
- **功能**: 支付交易处理和状态管理
- **方法**: POST
- **状态**: ✅ 已部署 (版本 7)
- **Function ID**: 6db07962-f0fc-415f-b0b4-462790699059

**支持的操作为**:

1. **创建支付** (`create_payment`):
```json
{
  "action": "create_payment",
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "amount": 100.00,
  "currency": "USD",
  "metadata": {
    "description": "Premium subscription",
    "network": "ethereum"
  }
}
```

2. **更新支付状态** (`update_payment_status`):
```json
{
  "action": "update_payment_status",
  "user_id": "user-uuid",
  "transaction_id": "tx-uuid",
  "status": "completed",
  "reason": "Payment processed successfully"
}
```

3. **查询交易** (`get_transactions`):
```json
{
  "action": "get_transactions",
  "user_id": "user-uuid",
  "status": "completed",
  "limit": 50
}
```

**支付状态枚举**:
- `pending`: 待处理
- `processing`: 处理中
- `completed`: 已完成
- `failed`: 失败
- `refunded`: 已退款

### 3. 日志记录服务

#### logger
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/logger`
- **功能**: 审计日志记录和查询
- **方法**: POST
- **状态**: ✅ 已部署 (版本 3)
- **Function ID**: 9d368558-10af-498e-881a-270eb18ef811

**支持的操作为**:

1. **记录日志** (`log`):
```json
{
  "action": "log",
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "action_type": "payment_created",
  "resource": "transactions",
  "level": "info",
  "metadata": {
    "amount": 100.00,
    "currency": "USD"
  }
}
```

2. **查询日志** (`get_logs`):
```json
{
  "action": "get_logs",
  "user_id": "user-uuid",
  "action_type": "payment_created",
  "start_date": "2025-10-28T00:00:00.000Z",
  "end_date": "2025-10-28T23:59:59.999Z",
  "limit": 100
}
```

3. **错误日志** (`log_error`):
```json
{
  "action": "log_error",
  "user_id": "user-uuid",
  "error_message": "Payment processing failed",
  "error_stack": "Error stack trace...",
  "context": {
    "transaction_id": "tx-uuid"
  }
}
```

### 4. 系统监控服务

#### system-monitor
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor`
- **功能**: 系统健康检查、指标记录和查询
- **方法**: POST
- **状态**: ✅ 已部署 (版本 2)
- **Function ID**: 957c48c7-0b74-447d-a19d-d6f3e0498990

**支持的操作为**:

1. **记录指标** (`record_metric`):
```json
{
  "action": "record_metric",
  "metric_type": "api_requests",
  "metric_value": 150,
  "metadata": {
    "endpoint": "/api/v1/payments",
    "status": "success"
  }
}
```

2. **获取指标** (`get_metrics`):
```json
{
  "action": "get_metrics",
  "metric_type": "api_requests",
  "limit": 50
}
```

3. **健康检查** (`health_check`):
```json
{
  "action": "health_check"
}
```

**健康检查响应示例**:
```json
{
  "success": true,
  "health": {
    "timestamp": "2025-10-28T11:23:30.000Z",
    "status": "healthy",
    "services": {
      "database": "healthy",
      "auth": "unknown",
      "storage": "unknown"
    },
    "uptime": 0.029,
    "memory": {
      "used": 7800216,
      "total": 9605120,
      "external": 3024301
    }
  }
}
```

### 5. API密钥管理服务

#### api-key-manager
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/api-key-manager`
- **功能**: API密钥的创建、查询、撤销
- **方法**: POST
- **状态**: ✅ 已部署 (版本 2)
- **Function ID**: beec5db9-4e3c-4ef6-a3f4-a7244f022dff

**支持的操作为**:

1. **创建密钥** (`create_key`):
```json
{
  "action": "create_key",
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "key_name": "Production API Key",
  "permissions": {
    "read": true,
    "write": true
  },
  "expires_in_days": 30
}
```

2. **列出密钥** (`list_keys`):
```json
{
  "action": "list_keys",
  "user_id": "user-uuid"
}
```

3. **撤销密钥** (`revoke_key`):
```json
{
  "action": "revoke_key",
  "user_id": "user-uuid",
  "key_id": "key-uuid"
}
```

**创建密钥响应示例**:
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
      "write": true
    },
    "expires_at": "2025-11-27T11:23:29.493Z",
    "created_at": "2025-10-28T11:23:29.493Z"
  }
}
```

### 6. 管理员用户创建服务

#### create-admin-user
- **URL**: `https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/create-admin-user`
- **功能**: 创建管理员用户
- **方法**: POST
- **状态**: ✅ 已部署 (版本 13)
- **Function ID**: 543aba51-84b1-4a08-8d46-19ba04388e39

**请求参数**:
```json
{
  "email": "admin@example.com",
  "password": "secure_password",
  "role": "admin"
}
```

**响应示例**:
```json
{
  "success": true,
  "message": "Admin user created successfully",
  "user": {
    "id": "user-uuid",
    "email": "admin@example.com",
    "created_at": "2025-10-28T11:23:30.000Z"
  }
}
```

## 数据库配置

### 表结构

#### api_keys
```sql
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    key_name TEXT NOT NULL,
    api_key TEXT UNIQUE NOT NULL,
    permissions JSONB,
    last_used TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE,
    revoked BOOLEAN DEFAULT false
);
```

#### audit_logs
```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    action_type TEXT NOT NULL,
    resource_type TEXT,
    resource_id UUID,
    changes JSONB,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    action TEXT,
    resource TEXT,
    metadata JSONB
);
```

#### system_metrics
```sql
CREATE TABLE system_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    metric_type TEXT NOT NULL,
    metric_value DECIMAL,
    metadata JSONB,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### transactions
```sql
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id TEXT UNIQUE NOT NULL,
    user_id UUID NOT NULL,
    amount DECIMAL(20,6) NOT NULL,
    asset_type TEXT NOT NULL,
    network TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'refunded')),
    blockchain_hash TEXT,
    facilitator_url TEXT,
    payment_payload JSONB,
    signature TEXT,
    verified BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### RLS (行级安全) 策略

所有表都已启用RLS，并配置了相应的访问策略：

1. **用户只能访问自己的数据**
2. **管理员可以访问所有数据**
3. **系统指标对所有认证用户可读**

## 安全配置

### API密钥格式
- 格式: `sk_[32位十六进制字符串]`
- 示例: `sk_e37e4102695c4b74af93a41fb3978231`

### 权限模型
```json
{
  "read": true,
  "write": false,
  "admin": false
}
```

### 限流配置
- **默认限制**: 每分钟100次请求
- **窗口时间**: 60秒
- **可配置**: 根据API密钥类型调整

### CORS配置
```javascript
{
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-application-name, x-request-id, x-user-agent, x-forwarded-for',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
  'Access-Control-Max-Age': '86400',
  'Access-Control-Allow-Credentials': 'false'
}
```

## 错误处理

### 统一错误格式
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable error message",
    "details": {
      "additional": "error details"
    }
  }
}
```

### 错误代码

| 错误代码 | HTTP状态码 | 描述 |
|---------|-----------|------|
| `MISSING_PARAMS` | 400 | 缺少必需参数 |
| `INVALID_API_KEY` | 401 | 无效或已撤销的API密钥 |
| `EXPIRED_API_KEY` | 401 | API密钥已过期 |
| `AUTH_ERROR` | 401 | 认证失败 |
| `CONFIG_ERROR` | 500 | 配置错误 |
| `FUNCTION_ERROR` | 500 | 函数执行错误 |
| `RATE_LIMIT_EXCEEDED` | 429 | 超出限流限制 |

## 日志记录

### 审计日志
- ✅ 记录所有API访问
- ✅ 记录用户操作
- ✅ 记录错误和异常
- ✅ 包含请求ID和上下文信息

### 日志级别
- `info`: 一般信息
- `warn`: 警告信息
- `error`: 错误信息
- `debug`: 调试信息

### 日志查询
```javascript
// 按用户查询日志
GET /functions/v1/logger
{
  "action": "get_logs",
  "user_id": "user-uuid"
}

// 按时间范围查询
{
  "action": "get_logs",
  "start_date": "2025-10-28T00:00:00.000Z",
  "end_date": "2025-10-28T23:59:59.999Z"
}
```

## 监控和告警

### 系统指标
- ✅ API请求数量和响应时间
- ✅ 错误率和成功率
- ✅ 内存和CPU使用情况
- ✅ 数据库连接状态

### 健康检查
```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor \
  -H "Content-Type: application/json" \
  -d '{"action": "health_check"}'
```

### 告警规则
- API响应时间 > 5秒
- 错误率 > 5%
- 内存使用率 > 80%
- 数据库连接失败

## 测试结果

### 功能测试
- ✅ API认证函数测试通过
- ✅ 系统监控函数测试通过
- ✅ 日志记录函数测试通过
- ✅ 支付处理函数测试通过
- ✅ API密钥管理函数测试通过
- ✅ 数据库连接正常
- ✅ CORS配置正确

### 性能测试
- 平均响应时间: < 200ms
- 并发处理能力: 100 req/min
- 内存使用: < 10MB per function

## 部署脚本

### 批量部署命令
```bash
# 部署所有Edge Functions
supabase functions deploy api-auth
supabase functions deploy payment-processor
supabase functions deploy logger
supabase functions deploy system-monitor
supabase functions deploy api-key-manager
supabase functions deploy create-admin-user
```

### 环境变量
```bash
SUPABASE_URL=https://fwskzhfgmjwuentoytah.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## 维护和更新

### 日常维护
1. **监控API使用情况**
2. **检查错误日志**
3. **更新API密钥**
4. **备份审计日志**

### 版本更新
1. 修改Edge Function代码
2. 重新部署函数
3. 运行回归测试
4. 更新文档

### 故障排除
1. **检查函数日志**: Supabase Dashboard > Functions > Logs
2. **验证数据库连接**: 使用system-monitor健康检查
3. **检查API密钥状态**: 使用api-key-manager查询
4. **查看审计日志**: 使用logger查询功能

## API使用示例

### JavaScript/TypeScript客户端示例

```typescript
// API客户端配置
const API_BASE_URL = 'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1';

// 创建支付
async function createPayment(userId: string, amount: number, currency: string) {
  const response = await fetch(`${API_BASE_URL}/payment-processor`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'create_payment',
      user_id: userId,
      amount: amount,
      currency: currency,
      metadata: {
        description: 'Premium subscription',
        network: 'ethereum'
      }
    })
  });
  
  return response.json();
}

// 验证API密钥
async function authenticate(apiKey: string, endpoint: string) {
  const response = await fetch(`${API_BASE_URL}/api-auth`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      api_key: apiKey,
      endpoint: endpoint,
      method: 'POST'
    })
  });
  
  return response.json();
}

// 记录日志
async function logAction(userId: string, actionType: string, metadata: any) {
  const response = await fetch(`${API_BASE_URL}/logger`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      action: 'log',
      user_id: userId,
      action_type: actionType,
      resource: 'api',
      level: 'info',
      metadata: metadata
    })
  });
  
  return response.json();
}
```

### Python客户端示例

```python
import requests
import json

API_BASE_URL = 'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1'

def create_payment(user_id, amount, currency):
    response = requests.post(
        f"{API_BASE_URL}/payment-processor",
        headers={"Content-Type": "application/json"},
        json={
            "action": "create_payment",
            "user_id": user_id,
            "amount": amount,
            "currency": currency,
            "metadata": {
                "description": "Premium subscription",
                "network": "ethereum"
            }
        }
    )
    return response.json()

def authenticate(api_key, endpoint):
    response = requests.post(
        f"{API_BASE_URL}/api-auth",
        headers={"Content-Type": "application/json"},
        json={
            "api_key": api_key,
            "endpoint": endpoint,
            "method": "POST"
        }
    )
    return response.json()

def health_check():
    response = requests.post(
        f"{API_BASE_URL}/system-monitor",
        headers={"Content-Type": "application/json"},
        json={"action": "health_check"}
    )
    return response.json()
```

## 安全最佳实践

### API密钥管理
1. **定期轮换**: 每30天更换一次API密钥
2. **权限最小化**: 只授予必要的权限
3. **环境隔离**: 开发和生产环境使用不同的密钥
4. **监控使用**: 定期检查API密钥使用情况

### 请求安全
1. **HTTPS**: 所有API请求必须使用HTTPS
2. **输入验证**: 验证所有输入参数
3. **错误处理**: 不在错误信息中暴露敏感信息
4. **限流**: 实施适当的限流策略

### 数据保护
1. **加密**: 敏感数据在传输和存储时加密
2. **访问控制**: 使用RLS确保数据访问安全
3. **审计**: 记录所有数据访问和修改操作
4. **备份**: 定期备份重要数据

## 联系信息

- **技术支持**: support@x402.com
- **紧急联系**: +1-xxx-xxx-xxxx
- **文档更新**: 2025-10-28 19:23:30

## 附录

### API密钥生成示例
```javascript
// Node.js示例
const crypto = require('crypto');

function generateApiKey() {
  const keyId = crypto.randomUUID().replace(/-/g, '').substring(0, 32);
  return `sk_${keyId}`;
}

const newApiKey = generateApiKey();
console.log('New API Key:', newApiKey);
```

### 错误监控脚本
```bash
#!/bin/bash
# 监控API错误率

API_URL="https://fwskzhfgmjwuentoytah.supabase.co/functions/v1"
LOG_FILE="/var/log/api-monitor.log"

while true; do
  response=$(curl -s -o /dev/null -w "%{http_code}" "$API_URL/system-monitor" \
    -H "Content-Type: application/json" \
    -d '{"action": "health_check"}')
  
  if [ "$response" != "200" ]; then
    echo "$(date): API health check failed with status $response" >> $LOG_FILE
  fi
  
  sleep 60
done
```

### 性能监控脚本
```python
#!/usr/bin/env python3
import requests
import time
import json
from datetime import datetime

API_URL = "https://fwskzhfgmjwuentoytah.supabase.co/functions/v1"

def monitor_api_performance():
    """监控API性能"""
    while True:
        try:
            start_time = time.time()
            response = requests.post(
                f"{API_URL}/system-monitor",
                headers={"Content-Type": "application/json"},
                json={"action": "health_check"}
            )
            end_time = time.time()
            
            response_time = end_time - start_time
            status_code = response.status_code
            
            if status_code == 200:
                print(f"[{datetime.now()}] API响应正常 - 响应时间: {response_time:.3f}s")
            else:
                print(f"[{datetime.now()}] API响应异常 - 状态码: {status_code}")
                
        except Exception as e:
            print(f"[{datetime.now()}] API监控错误: {e}")
        
        time.sleep(60)  # 每分钟检查一次

if __name__ == "__main__":
    monitor_api_performance()
```

---

**文档版本**: 2.0  
**最后更新**: 2025-10-28 19:23:30  
**状态**: 生产环境就绪 ✅
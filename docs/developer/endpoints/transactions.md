# 交易端点详细文档

交易端点提供完整的交易历史查询、统计分析和报告功能。

## 📋 概述

交易是X402系统中支付在区块链上的最终体现。每个支付都会生成对应的链上交易记录，包含完整的交易详情、状态变化和费用信息。

## 📊 交易列表查询

### 基本查询

```http
GET /api/v1/transactions
```

获取交易列表，支持分页、过滤和排序。

### 查询参数

#### 分页参数

| 参数 | 类型 | 默认值 | 最大值 | 描述 |
|------|------|--------|--------|------|
| page | number | 1 | 1000 | 页码 |
| limit | number | 20 | 100 | 每页数量 |

#### 过滤参数

| 参数 | 类型 | 描述 | 示例 |
|------|------|------|------|
| status | string | 状态过滤 | completed, failed, pending |
| asset | string | 资产过滤 | USDC, ETH, USDT |
| network | string | 网络过滤 | base-sepolia, base-mainnet |
| payment_id | string | 支付ID过滤 | pay_1234567890 |
| transaction_hash | string | 交易哈希过滤 | 0xabcdef... |
| min_amount | number | 最小金额 | 0.001 |
| max_amount | number | 最大金额 | 1000 |
| start_date | string | 开始日期 | 2025-10-01T00:00:00Z |
| end_date | string | 结束日期 | 2025-10-31T23:59:59Z |

#### 排序参数

| 参数 | 类型 | 默认值 | 描述 |
|------|------|--------|------|
| sort_by | string | created_at | 排序字段 |
| sort_order | string | desc | 排序方向 (asc, desc) |

### 请求示例

#### 基本查询

```bash
curl -X GET "https://api.x402.org/api/v1/transactions?page=1&limit=20" \
  -H "X-API-Key: your_api_key"
```

#### 过滤查询

```bash
curl -X GET "https://api.x402.org/api/v1/transactions?status=completed&asset=USDC&network=base-sepolia&start_date=2025-10-01T00:00:00Z" \
  -H "X-API-Key: your_api_key"
```

#### 复合查询

```bash
curl -X GET "https://api.x402.org/api/v1/transactions?status=completed&min_amount=0.001&max_amount=1.0&sort_by=amount&sort_order=desc&page=1&limit=50" \
  -H "X-API-Key: your_api_key"
```

### 响应格式

```json
{
  "success": true,
  "data": {
    "transactions": [
      {
        "transaction_id": "tx_1234567890abcdef",
        "payment_id": "pay_0987654321fedcba",
        "amount": 0.001,
        "asset": "USDC",
        "network": "base-sepolia",
        "status": "completed",
        "transaction_hash": "0xabcdef123456789abcdef123456789abcdef123456789abcdef123456789abcdef",
        "block_number": 12345678,
        "gas_used": 150000,
        "gas_price": "2000000000",
        "gas_fee": 0.0003,
        "facilitator_fee": 0.00001,
        "total_cost": 0.00031,
        "confirmations": 12,
        "confirmed_at": "2025-10-28T12:37:45Z",
        "created_at": "2025-10-28T12:37:40Z",
        "updated_at": "2025-10-28T12:37:45Z",
        "metadata": {
          "user_id": "12345",
          "service": "premium_api"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 150,
      "pages": 8,
      "has_next": true,
      "has_prev": false
    },
    "summary": {
      "total_count": 150,
      "completed_count": 142,
      "failed_count": 8,
      "total_volume": 15.5,
      "total_fees": 0.465,
      "success_rate": 0.947
    }
  }
}
```

## 🔍 交易详情查询

### 获取单个交易

```http
GET /api/v1/transactions/{transaction_id}
```

获取指定交易的详细信息。

### 响应示例

```json
{
  "success": true,
  "data": {
    "transaction_id": "tx_1234567890abcdef",
    "payment_id": "pay_0987654321fedcba",
    "amount": 0.001,
    "asset": "USDC",
    "network": "base-sepolia",
    "status": "completed",
    "transaction_hash": "0xabcdef123456789abcdef123456789abcdef123456789abcdef123456789abcdef",
    "block_number": 12345678,
    "block_hash": "0x123456789abcdef123456789abcdef123456789abcdef123456789abcdef123456789abcdef",
    "transaction_index": 42,
    "gas_used": 150000,
    "gas_price": "2000000000",
    "gas_fee": 0.0003,
    "facilitator_fee": 0.00001,
    "total_cost": 0.00031,
    "confirmations": 12,
    "revert_reason": null,
    "events": [
      {
        "event_name": "Transfer",
        "event_data": {
          "from": "0x1234567890123456789012345678901234567890",
          "to": "0x0987654321098765432109876543210987654321",
          "value": "1000000"
        },
        "block_number": 12345678,
        "log_index": 15
      }
    ],
    "payer": {
      "address": "0x1234567890123456789012345678901234567890",
      "balance_before": 1.5,
      "balance_after": 0.49969
    },
    "payee": {
      "address": "0x0987654321098765432109876543210987654321",
      "balance_before": 100.0,
      "balance_after": 100.00099
    },
    "metadata": {
      "user_id": "12345",
      "service": "premium_api",
      "api_endpoint": "/api/v1/premium-data"
    },
    "created_at": "2025-10-28T12:37:40Z",
    "confirmed_at": "2025-10-28T12:37:45Z",
    "updated_at": "2025-10-28T12:37:45Z"
  }
}
```

## 📈 交易统计

### 交易统计概览

```http
GET /api/v1/transactions/stats
```

获取交易统计概览数据。

### 查询参数

| 参数 | 类型 | 描述 | 默认值 |
|------|------|------|--------|
| period | string | 时间周期 | 30d |
| group_by | string | 分组方式 | day |
| asset | string | 资产过滤 | all |
| network | string | 网络过滤 | all |

#### 时间周期选项

- `1d` - 过去24小时
- `7d` - 过去7天
- `30d` - 过去30天
- `90d` - 过去90天
- `1y` - 过去1年

#### 分组方式选项

- `hour` - 按小时分组
- `day` - 按天分组
- `week` - 按周分组
- `month` - 按月分组

### 响应示例

```json
{
  "success": true,
  "data": {
    "period": "30d",
    "group_by": "day",
    "summary": {
      "total_transactions": 1500,
      "completed_transactions": 1425,
      "failed_transactions": 75,
      "success_rate": 0.95,
      "total_volume": 150.75,
      "total_fees": 4.65,
      "average_transaction_value": 0.105,
      "average_gas_cost": 0.00031
    },
    "time_series": [
      {
        "date": "2025-09-28",
        "transactions": 50,
        "volume": 5.25,
        "fees": 0.155,
        "success_rate": 0.96
      }
    ],
    "breakdown": {
      "by_asset": {
        "USDC": {
          "transactions": 1400,
          "volume": 147.0,
          "percentage": 93.3
        },
        "ETH": {
          "transactions": 100,
          "volume": 3.75,
          "percentage": 6.7
        }
      },
      "by_network": {
        "base-sepolia": {
          "transactions": 1200,
          "volume": 120.6,
          "percentage": 80.0
        },
        "base-mainnet": {
          "transactions": 300,
          "volume": 30.15,
          "percentage": 20.0
        }
      },
      "by_status": {
        "completed": 1425,
        "failed": 75,
        "pending": 0
      }
    }
  }
}
```

## 📊 交易分析

### 高级分析

```http
GET /api/v1/transactions/analytics
```

获取高级交易分析数据。

### 查询参数

| 参数 | 类型 | 描述 |
|------|------|------|
| metric | string | 分析指标 |
| dimension | string | 分析维度 |
| filters | object | 过滤条件 |

#### 分析指标

- `volume` - 交易量
- `count` - 交易数量
- `fees` - 手续费
- `success_rate` - 成功率
- `average_value` - 平均交易额

#### 分析维度

- `time` - 时间维度
- `asset` - 资产维度
- `network` - 网络维度
- `user` - 用户维度
- `service` - 服务维度

### 响应示例

```json
{
  "success": true,
  "data": {
    "metric": "volume",
    "dimension": "time",
    "filters": {
      "asset": "USDC",
      "network": "base-sepolia"
    },
    "analysis": {
      "trend": "increasing",
      "growth_rate": 0.15,
      "peak_day": "2025-10-15",
      "peak_value": 25.5,
      "correlation": {
        "with_gas_price": -0.3,
        "with_user_activity": 0.8
      }
    },
    "insights": [
      {
        "type": "trend",
        "message": "交易量呈上升趋势",
        "confidence": 0.85
      },
      {
        "type": "anomaly",
        "message": "10月15日交易量异常偏高",
        "confidence": 0.92
      }
    ]
  }
}
```

## 🔍 交易搜索

### 全文搜索

```http
GET /api/v1/transactions/search
```

在交易历史中进行全文搜索。

### 查询参数

| 参数 | 类型 | 描述 |
|------|------|------|
| q | string | 搜索关键词 |
| fields | array | 搜索字段 |
| fuzzy | boolean | 模糊搜索 |

#### 搜索字段

- `transaction_hash` - 交易哈希
- `payment_id` - 支付ID
- `metadata.*` - 元数据字段
- `description` - 描述

### 请求示例

```bash
curl -X GET "https://api.x402.org/api/v1/transactions/search?q=premium_api&fields=metadata.service,description&fuzzy=true" \
  -H "X-API-Key: your_api_key"
```

### 响应示例

```json
{
  "success": true,
  "data": {
    "query": "premium_api",
    "total_results": 25,
    "results": [
      {
        "transaction_id": "tx_1234567890",
        "score": 0.95,
        "highlights": {
          "metadata.service": "<em>premium_api</em>",
          "description": "Premium API调用费用"
        }
      }
    ],
    "suggestions": ["premium", "api", "premium service"]
  }
}
```

## 📋 导出交易

### 导出CSV

```http
GET /api/v1/transactions/export
```

导出交易数据为CSV格式。

### 查询参数

| 参数 | 类型 | 描述 |
|------|------|------|
| format | string | 导出格式 (csv, json, xlsx) |
| fields | array | 导出字段 |
| filters | object | 过滤条件 |

### 请求示例

```bash
curl -X GET "https://api.x402.org/api/v1/transactions/export?format=csv&fields=transaction_id,amount,asset,status,created_at" \
  -H "X-API-Key: your_api_key" \
  --output transactions.csv
```

### 导出字段

| 字段 | 描述 |
|------|------|
| transaction_id | 交易ID |
| payment_id | 支付ID |
| amount | 交易金额 |
| asset | 资产类型 |
| network | 网络 |
| status | 状态 |
| transaction_hash | 交易哈希 |
| gas_fee | 手续费 |
| created_at | 创建时间 |
| confirmed_at | 确认时间 |

## 🔄 交易同步

### 同步状态

```http
GET /api/v1/transactions/sync/status
```

获取区块链同步状态。

### 响应示例

```json
{
  "success": true,
  "data": {
    "sync_status": "synced",
    "latest_block": 12345678,
    "synced_block": 12345678,
    "sync_percentage": 100.0,
    "last_sync_time": "2025-10-28T12:37:40Z",
    "networks": {
      "base-sepolia": {
        "status": "synced",
        "latest_block": 12345678
      },
      "base-mainnet": {
        "status": "syncing",
        "latest_block": 23456789,
        "synced_block": 23456780
      }
    }
  }
}
```

### 手动同步

```http
POST /api/v1/transactions/sync
```

手动触发区块链同步。

```json
{
  "success": true,
  "data": {
    "sync_id": "sync_1234567890",
    "status": "started",
    "estimated_completion": "2025-10-28T12:40:00Z"
  }
}
```

## 🔔 交易事件

### 事件订阅

```http
GET /api/v1/transactions/events
```

订阅交易状态变化事件（Server-Sent Events）。

### 事件类型

| 事件类型 | 描述 |
|----------|------|
| transaction.created | 交易创建 |
| transaction.confirmed | 交易确认 |
| transaction.failed | 交易失败 |
| transaction.reverted | 交易回滚 |

### 事件格式

```json
{
  "event": "transaction.confirmed",
  "data": {
    "transaction_id": "tx_1234567890",
    "status": "completed",
    "block_number": 12345678,
    "confirmations": 12
  },
  "timestamp": "2025-10-28T12:37:45Z"
}
```

## 💡 使用示例

### 交易监控脚本

```javascript
const EventSource = require('eventsource');

class TransactionMonitor {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.eventSource = null;
  }

  start() {
    const url = `https://api.x402.org/api/v1/transactions/events?api_key=${this.apiKey}`;
    this.eventSource = new EventSource(url);

    this.eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.handleEvent(data);
    };

    this.eventSource.onerror = (error) => {
      console.error('事件流错误:', error);
      this.reconnect();
    };
  }

  handleEvent(event) {
    switch (event.event) {
      case 'transaction.confirmed':
        console.log(`交易确认: ${event.data.transaction_id}`);
        break;
      case 'transaction.failed':
        console.log(`交易失败: ${event.data.transaction_id}`);
        break;
    }
  }

  reconnect() {
    setTimeout(() => {
      console.log('重新连接事件流...');
      this.start();
    }, 5000);
  }

  stop() {
    if (this.eventSource) {
      this.eventSource.close();
    }
  }
}

// 使用示例
const monitor = new TransactionMonitor('your_api_key');
monitor.start();
```

### 交易分析脚本

```python
import requests
from datetime import datetime, timedelta
import pandas as pd

class TransactionAnalyzer:
    def __init__(self, api_key):
        self.api_key = api_key
        self.base_url = "https://api.x402.org/api/v1/transactions"
    
    def get_transaction_stats(self, days=30):
        """获取交易统计"""
        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)
        
        params = {
            'start_date': start_date.isoformat(),
            'end_date': end_date.isoformat(),
            'limit': 100
        }
        
        headers = {'X-API-Key': self.api_key}
        response = requests.get(f"{self.base_url}/stats", 
                              params=params, headers=headers)
        
        if response.status_code == 200:
            return response.json()['data']
        else:
            raise Exception(f"API请求失败: {response.status_code}")
    
    def analyze_trends(self, stats):
        """分析交易趋势"""
        df = pd.DataFrame(stats['time_series'])
        
        # 计算移动平均
        df['volume_ma7'] = df['volume'].rolling(window=7).mean()
        df['transactions_ma7'] = df['transactions'].rolling(window=7).mean()
        
        # 计算增长率
        df['volume_growth'] = df['volume'].pct_change()
        df['transactions_growth'] = df['transactions'].pct_change()
        
        return df
    
    def export_report(self, stats, filename):
        """导出分析报告"""
        df = self.analyze_trends(stats)
        df.to_csv(filename, index=False)
        print(f"报告已导出到: {filename}")

# 使用示例
analyzer = TransactionAnalyzer('your_api_key')
stats = analyzer.get_transaction_stats(30)
analyzer.export_report(stats, 'transaction_analysis.csv')
```

---

更多交易相关功能请参考：
- [支付端点](./payments.md)
- [Webhook配置](./webhooks.md)
- [监控和日志](../monitoring.md)
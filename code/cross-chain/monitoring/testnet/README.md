# 跨链交易状态监控系统 - Testnet版本

## 概述

这是一个完整的跨链交易状态监控系统，专为testnet环境设计，支持实时监控交易状态、管理超时重试、处理交易失败告警、统计分析以及提供监控仪表板和API接口。

## 功能特性

### 🔍 实时交易状态监控
- 多链支持（Polkadot、Ethereum等）
- 实时交易状态跟踪
- 链健康状态监控
- 区块确认状态跟踪

### ⏱️ 交易超时和重试机制
- 可配置的交易超时时间
- 智能重试策略（指数退避、线性退避、固定延迟）
- 支持多种错误类型的重试策略
- 重试次数限制和冷却机制

### 🚨 交易失败处理和告警
- 多渠道告警通知（邮件、Webhook、Slack、Telegram）
- 可配置的告警阈值
- 告警冷却机制
- 告警历史记录和统计

### 📊 交易历史和统计分析
- 完整的交易历史记录
- 多维度统计分析
- 图表数据生成
- 数据导出功能（JSON、CSV）

### 📈 监控仪表板
- 实时监控界面
- 交易状态概览
- 链健康状态显示
- 告警信息展示

### 🔌 API接口
- RESTful API设计
- 速率限制
- 完整的API文档
- 支持查询、统计、导出等功能

## 架构组件

```
cross-chain-monitoring-testnet/
├── src/
│   ├── index.ts                 # 主入口文件
│   ├── types.ts                 # 类型定义
│   ├── config.ts                # 配置文件
│   ├── transaction-monitor.ts   # 交易监控器
│   ├── timeout-retry-manager.ts # 超时重试管理器
│   ├── failure-alert-manager.ts # 失败告警管理器
│   ├── transaction-analytics.ts # 交易分析器
│   ├── monitoring-dashboard.ts  # 监控仪表板
│   └── monitoring-api.ts        # API接口服务器
├── dist/                        # 编译输出目录
├── public/                      # 静态文件
├── tests/                       # 测试文件
└── docs/                        # 文档目录
```

## 快速开始

### 环境要求

- Node.js >= 18.0.0
- npm >= 8.0.0
- 支持的区块链节点（Polkadot/Ethereum）

### 安装依赖

```bash
npm install
```

### 配置环境变量

创建 `.env` 文件并配置必要的环境变量：

```bash
# 链端点配置
POLKADOT_WS_ENDPOINT=ws://localhost:9944
ETHEREUM_RPC_ENDPOINT=http://localhost:8545
POLKADOT_WESTEND_WS_ENDPOINT=wss://westend-rpc.polkadot.io
ETHEREUM_SEPOLIA_RPC_ENDPOINT=https://sepolia.infura.io/v3/YOUR_INFURA_KEY

# 告警配置
ALERTS_ENABLED=true
EMAIL_ALERTS_ENABLED=false
WEBHOOK_ALERTS_ENABLED=true
WEBHOOK_URL=https://your-webhook-url.com/alerts
SLACK_ALERTS_ENABLED=false
TELEGRAM_ALERTS_ENABLED=false

# 数据库配置
DB_TYPE=sqlite
DB_CONNECTION=./monitoring.db

# API配置
API_PORT=3001
API_HOST=localhost

# 仪表板配置
DASHBOARD_PORT=3000
DASHBOARD_HOST=localhost
DASHBOARD_ENABLED=true

# 超时配置
TRANSACTION_TIMEOUT=300000
CONFIRMATION_TIMEOUT=1800000
MAX_RETRIES=3
```

### 启动系统

#### 开发模式
```bash
npm run dev
```

#### 生产模式
```bash
npm run build
npm start
```

#### 仅启动仪表板
```bash
npm run dashboard
```

#### 仅启动API服务器
```bash
npm run api
```

## 使用指南

### 添加交易监控

```typescript
import { CrossChainMonitoringSystem } from './src/index.js';

const system = new CrossChainMonitoringSystem();

// 添加交易到监控
const transaction = {
  id: 'tx_123',
  hash: '0x123...',
  fromChain: 'polkadot',
  toChain: 'ethereum',
  status: 'pending',
  amount: '100',
  asset: 'DOT',
  sender: '5Gv8...',
  recipient: '0x123...',
  timestamp: Date.now(),
  confirmations: 0,
  requiredConfirmations: 2,
  retryCount: 0
};

system.addTransaction(transaction);
```

### 更新交易状态

```typescript
// 更新交易状态
const updatedTransaction = {
  ...transaction,
  status: 'confirming',
  confirmations: 1
};

system.updateTransaction(updatedTransaction);
```

### 获取监控指标

```typescript
// 获取系统状态
const status = system.getSystemStatus();
console.log('系统状态:', status);

// 获取监控指标
const metrics = system.getMetrics();
console.log('监控指标:', metrics);

// 获取仪表板数据
const dashboardData = system.getDashboardData();
console.log('仪表板数据:', dashboardData);
```

### 配置告警

```typescript
import { getConfig } from './src/config.js';

const config = getConfig();

// 修改告警配置
config.alert.enabled = true;
config.alert.channels = [
  {
    type: 'webhook',
    config: {
      url: 'https://your-webhook-url.com/alerts'
    },
    enabled: true
  }
];

system.updateConfig(config);
```

## API文档

### 基础信息

- 基础URL: `http://localhost:3001/api`
- 认证: 无（当前版本）
- 格式: JSON

### 主要端点

#### 交易相关

- `GET /api/transactions` - 获取交易列表
- `GET /api/transactions/:id` - 获取单个交易
- `GET /api/transactions/stats` - 获取交易统计
- `GET /api/transactions/charts` - 获取交易图表数据

#### 告警相关

- `GET /api/alerts` - 获取告警列表
- `GET /api/alerts/:id` - 获取单个告警
- `POST /api/alerts/:id/resolve` - 解决告警
- `GET /api/alerts/stats` - 获取告警统计

#### 链状态相关

- `GET /api/chains` - 获取所有链状态
- `GET /api/chains/:name` - 获取单个链状态
- `GET /api/chains/health` - 获取链健康状态

#### 监控指标相关

- `GET /api/metrics` - 获取监控指标
- `GET /api/metrics/system` - 获取系统指标
- `GET /api/metrics/performance` - 获取性能指标

#### 统计分析相关

- `GET /api/analytics/overview` - 获取总体统计
- `GET /api/analytics/trends` - 获取趋势数据
- `GET /api/analytics/export` - 导出数据

#### 系统管理相关

- `GET /api/system/status` - 获取系统状态
- `GET /api/system/config` - 获取配置信息
- `PUT /api/system/config` - 更新配置
- `POST /api/system/restart` - 重启服务

### 请求示例

```bash
# 获取交易列表
curl -X GET "http://localhost:3001/api/transactions?page=1&limit=50"

# 获取交易统计
curl -X GET "http://localhost:3001/api/transactions/stats?period=24h"

# 获取告警列表
curl -X GET "http://localhost:3001/api/alerts?unresolvedOnly=true"

# 获取链状态
curl -X GET "http://localhost:3001/api/chains"
```

## 配置说明

### 链配置

```typescript
{
  name: 'polkadot',
  type: 'polkadot',
  endpoint: 'ws://localhost:9944',
  confirmations: 2,
  blockTime: 6000,
  enabled: true
}
```

### 超时配置

```typescript
{
  transactionTimeout: 300000,    // 交易超时时间（毫秒）
  confirmationTimeout: 1800000,  // 确认超时时间（毫秒）
  checkInterval: 10000,          // 检查间隔（毫秒）
  maxTimeout: 3600000            // 最大超时时间（毫秒）
}
```

### 重试配置

```typescript
{
  maxRetries: 3,                 // 最大重试次数
  baseDelay: 1000,               // 基础延迟时间（毫秒）
  maxDelay: 30000,               // 最大延迟时间（毫秒）
  backoffMultiplier: 2.0,        // 退避倍数
  retryableStates: ['pending', 'confirming']  // 可重试的状态
}
```

### 告警配置

```typescript
{
  enabled: true,
  channels: [
    {
      type: 'webhook',
      config: {
        url: 'https://your-webhook-url.com/alerts'
      },
      enabled: true
    }
  ],
  thresholds: {
    failedTransactionRate: 0.1,      // 失败交易率阈值
    averageConfirmationTime: 600000, // 平均确认时间阈值
    pendingTransactionCount: 100,    // 待处理交易数量阈值
    errorRate: 0.05                  // 错误率阈值
  },
  cooldown: 300000  // 告警冷却时间（毫秒）
}
```

## 监控仪表板

访问 `http://localhost:3000` 查看监控仪表板。

### 功能特性

- 实时交易状态概览
- 交易量趋势图表
- 链健康状态监控
- 活动告警列表
- 最近交易记录
- 系统性能指标

## 环境配置

### 开发环境

```bash
NODE_ENV=development
ALERTS_ENABLED=false
DASHBOARD_ENABLED=true
```

### 测试环境

```bash
NODE_ENV=testnet
ENABLE_WESTEND=true
ENABLE_SEPOLIA=true
ALERTS_ENABLED=true
WEBHOOK_ALERTS_ENABLED=true
```

### 生产环境

```bash
NODE_ENV=production
DB_TYPE=postgresql
DB_CONNECTION=postgresql://user:password@localhost:5432/monitoring
ALERTS_ENABLED=true
ALL_ALERT_CHANNELS_ENABLED=true
```

## 故障排除

### 常见问题

1. **链连接失败**
   - 检查链端点配置是否正确
   - 确认网络连接正常
   - 验证链节点状态

2. **告警发送失败**
   - 检查告警渠道配置
   - 验证网络连接
   - 确认API密钥有效性

3. **仪表板无法访问**
   - 检查端口是否被占用
   - 确认防火墙设置
   - 验证配置参数

### 日志查看

系统会输出详细的日志信息，包括：

- 交易状态变化
- 告警发送情况
- 链连接状态
- 错误信息

### 性能优化

1. **数据库优化**
   - 使用适当的数据库索引
   - 定期清理过期数据
   - 配置合适的连接池

2. **监控频率调整**
   - 根据需要调整检查间隔
   - 优化链查询频率
   - 合理设置超时时间

## 开发指南

### 添加新的链支持

1. 在 `types.ts` 中添加链类型定义
2. 在 `transaction-monitor.ts` 中实现链特定的监控逻辑
3. 在 `config.ts` 中添加链配置
4. 更新相关测试

### 添加新的告警渠道

1. 在 `types.ts` 中添加渠道类型
2. 在 `failure-alert-manager.ts` 中实现发送逻辑
3. 在 `config.ts` 中添加渠道配置
4. 更新相关测试

### 扩展API功能

1. 在 `monitoring-api.ts` 中添加新的路由
2. 实现相应的处理器函数
3. 添加输入验证
4. 更新API文档

## 测试

```bash
# 运行所有测试
npm test

# 运行测试并生成覆盖率报告
npm run test:coverage

# 监视模式运行测试
npm run test:watch
```

## 贡献指南

1. Fork 项目
2. 创建特性分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 许可证

MIT License

## 支持

如有问题或建议，请：

1. 查看文档和FAQ
2. 搜索已有的Issues
3. 创建新的Issue
4. 联系开发团队

## 更新日志

### v1.0.0 (2025-10-28)
- 初始版本发布
- 实现基础监控功能
- 支持多链监控
- 提供API和仪表板
- 完整的告警系统
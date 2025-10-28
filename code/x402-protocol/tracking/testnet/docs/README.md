# 支付状态追踪系统 (Payment Status Tracker)

X402 Protocol Testnet - 实时支付监控与状态管理系统

## 📋 概述

支付状态追踪系统是一个完整的实时支付监控解决方案，支持X402协议测试网环境。系统提供实时支付状态追踪、事件通知、数据持久化、统计分析和可视化监控等功能。

## 🚀 主要功能

### 1. 实时支付状态追踪
- ✅ 支持多种支付状态监控（pending、confirmed、completed、failed、cancelled）
- ✅ 区块链确认数跟踪
- ✅ 实时状态变更事件
- ✅ WebSocket实时数据推送

### 2. 事件系统和通知
- ✅ 灵活的事件驱动架构
- ✅ 支持Webhook、邮件、数据库等多种通知方式
- ✅ 事件重试机制
- ✅ 事件历史记录和统计

### 3. 数据持久化和历史记录
- ✅ SQLite数据库存储
- ✅ 自动备份机制
- ✅ 数据清理和归档
- ✅ 完整的审计日志

### 4. RESTful API服务
- ✅ 支付状态查询和管理
- ✅ 统计数据分析
- ✅ 事件管理接口
- ✅ 系统监控接口

### 5. 可视化监控仪表板
- ✅ 实时数据展示
- ✅ 支付状态分布
- ✅ 事件处理统计
- ✅ 系统性能监控

## 📁 项目结构

```
code/x402-protocol/tracking/testnet/
├── src/                          # 源代码
│   ├── payment-status-tracker.js # 实时状态追踪
│   ├── payment-event-system.js   # 事件系统
│   ├── payment-storage.js        # 数据存储
│   ├── payment-api.js           # API服务
│   ├── payment-dashboard.js     # 监控仪表板
│   └── server.js                # 主服务器
├── config/                       # 配置文件
│   └── payment-tracker-config.json
├── tests/                        # 测试文件
│   └── payment-tracker-tests.js
├── docs/                         # 文档
│   └── README.md
└── data/                         # 数据目录
    ├── payment_tracker.db       # SQLite数据库
    └── backups/                 # 备份目录
```

## 🛠️ 安装和配置

### 环境要求
- Node.js >= 14.0
- npm >= 6.0
- SQLite3

### 安装依赖
```bash
npm install express sqlite3 ws cors helmet morgan express-rate-limit node-cron axios
```

### 配置系统
编辑 `config/payment-tracker-config.json` 文件：

```json
{
  "database": {
    "type": "sqlite",
    "database": "./data/payment_tracker.db",
    "backup_interval": 3600
  },
  "tracking": {
    "real_time_enabled": true,
    "event_buffer_size": 1000,
    "cleanup_interval": 86400,
    "max_history_days": 30
  },
  "notifications": {
    "webhook_enabled": true,
    "webhook_url": "https://your-webhook-url.com/payment-status",
    "retry_attempts": 3,
    "retry_delay": 5000
  },
  "api": {
    "port": 3000,
    "host": "0.0.0.0",
    "rate_limit": { "requests_per_minute": 100 }
  },
  "monitoring": {
    "metrics_enabled": true,
    "metrics_port": 8080,
    "health_check_interval": 30
  },
  "testnet": {
    "network": "testnet",
    "blockchain_rpc": "https://testnet-api.example.com",
    "confirmation_blocks": 3,
    "auto_retry_failed": true
  }
}
```

## 🚀 启动系统

### 1. 启动主服务器
```bash
node src/server.js
```

### 2. 启动测试环境
```bash
node src/server.js config/payment-tracker-config.json
```

### 3. 运行测试
```bash
node tests/payment-tracker-tests.js
```

## 📊 访问系统

### 监控仪表板
- 主页: http://localhost:8080
- 仪表板: http://localhost:8080/dashboard

### API服务
- 基础URL: http://localhost:3000
- 健康检查: http://localhost:3000/health
- API文档: http://localhost:3000/api/version

## 🔌 API 接口

### 支付管理

#### 创建支付追踪
```http
POST /api/payments
Content-Type: application/json

{
  "paymentId": "payment_123",
  "amount": 100.00,
  "currency": "USD",
  "metadata": { "source": "web" }
}
```

#### 获取支付状态
```http
GET /api/payments/{paymentId}
```

#### 更新支付状态
```http
PATCH /api/payments/{paymentId}/status
Content-Type: application/json

{
  "status": "confirmed",
  "metadata": { "blockchain_tx": "tx_123" }
}
```

#### 获取支付列表
```http
GET /api/payments?status=pending&limit=20&offset=0
```

### 统计和监控

#### 获取总体统计
```http
GET /api/statistics
```

#### 获取系统状态
```http
GET /api/monitor/status
```

#### 获取性能指标
```http
GET /api/monitor/metrics
```

## 🔄 实时功能

### WebSocket连接
系统提供WebSocket接口用于实时数据推送：

```javascript
const ws = new WebSocket('ws://localhost:8080');

ws.onmessage = function(event) {
    const data = JSON.parse(event.data);
    if (data.type === 'realtime_update') {
        // 处理实时数据更新
        console.log('实时数据:', data.data);
    }
};
```

### 实时事件类型
- `payment_status_updated`: 支付状态变更
- `confirmation_added`: 区块链确认数增加
- `payment_completed`: 支付完成
- `system_alert`: 系统告警

## 📈 监控指标

### 业务指标
- 活动支付数量
- 支付成功率
- 平均确认时间
- 事件处理速率

### 技术指标
- API响应时间
- 数据库连接数
- 内存使用率
- 系统负载

### 告警阈值
- 错误率 > 5%
- 响应时间 > 2000ms
- 活动支付 > 1000

## 🗄️ 数据库设计

### 主要表结构

#### payments 表
```sql
CREATE TABLE payments (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    amount REAL,
    currency TEXT,
    blockchain_tx TEXT,
    confirmations INTEGER DEFAULT 0,
    required_confirmations INTEGER DEFAULT 3,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    metadata TEXT
);
```

#### payment_history 表
```sql
CREATE TABLE payment_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    event_data TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### events 表
```sql
CREATE TABLE events (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    data TEXT,
    metadata TEXT,
    processed BOOLEAN DEFAULT FALSE
);
```

## 🔧 高级配置

### 事件系统配置
```javascript
{
  "eventTypes": {
    "PAYMENT_CREATED": "payment_created",
    "PAYMENT_UPDATED": "payment_updated",
    "PAYMENT_COMPLETED": "payment_completed"
  },
  "notificationChannels": {
    "webhook": { "enabled": true, "url": "..." },
    "email": { "enabled": false },
    "log": { "enabled": true }
  }
}
```

### 性能优化
- 事件批量处理
- 数据库连接池
- 内存缓存机制
- 自动清理机制

## 🧪 测试

### 运行完整测试套件
```bash
node tests/payment-tracker-tests.js
```

### 测试覆盖范围
- ✅ 单元测试（所有核心模块）
- ✅ 集成测试（组件交互）
- ✅ API测试（接口功能）
- ✅ 性能测试（负载测试）

### 手动测试场景

#### 1. 创建支付追踪
```bash
curl -X POST http://localhost:3000/api/payments \
  -H "Content-Type: application/json" \
  -d '{
    "paymentId": "test_001",
    "amount": 100.00,
    "currency": "USD"
  }'
```

#### 2. 更新支付状态
```bash
curl -X PATCH http://localhost:3000/api/payments/test_001/status \
  -H "Content-Type: application/json" \
  -d '{"status": "confirmed"}'
```

#### 3. 查看统计信息
```bash
curl http://localhost:3000/api/statistics
```

## 🚨 故障排除

### 常见问题

#### 1. 数据库连接失败
```bash
# 检查数据目录权限
ls -la data/
# 重新创建数据库
rm data/payment_tracker.db
```

#### 2. API服务无法启动
```bash
# 检查端口占用
netstat -tulpn | grep 3000
# 修改配置文件中的端口
```

#### 3. WebSocket连接失败
```bash
# 检查防火墙设置
# 确认端口8080可访问
```

### 日志分析
系统日志位置：
- 应用日志: 控制台输出
- 数据库日志: `data/backups/`
- 错误日志: 查看控制台输出

### 性能调优
- 调整事件缓冲区大小
- 优化数据库查询索引
- 配置适当的清理间隔
- 监控内存使用情况

## 🔒 安全考虑

### 数据安全
- 敏感数据加密存储
- API访问控制
- 数据库访问权限控制

### 网络安全
- HTTPS支持
- CORS配置
- 速率限制
- 输入验证

### 监控告警
- 异常检测
- 性能监控
- 错误告警
- 安全事件记录

## 📞 支持和联系

### 技术支持
- 项目文档: 查看本README
- API文档: http://localhost:3000/api/version
- 健康检查: http://localhost:3000/health

### 报告问题
请通过以下方式报告问题：
1. 检查系统日志
2. 运行健康检查
3. 提供详细的错误信息

## 📝 更新日志

### v1.0.0 (2025-10-28)
- ✅ 初始版本发布
- ✅ 实时支付状态追踪
- ✅ 事件系统和通知
- ✅ 数据持久化存储
- ✅ RESTful API服务
- ✅ 可视化监控仪表板
- ✅ 完整的测试套件

## 📄 许可证

本项目采用 MIT 许可证。详见 LICENSE 文件。

---

**X402 Protocol Payment Tracker v1.0.0**  
*Testnet Environment - For Development and Testing Only*
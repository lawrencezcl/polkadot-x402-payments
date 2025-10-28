# 快速启动指南

## 🚀 快速开始

### 1. 安装依赖
```bash
cd code/x402-protocol/tracking/testnet
npm install
```

### 2. 运行演示
```bash
# 运行完整演示
node demo.js

# 运行特定场景
node demo.js basic      # 基本支付流程
node demo.js batch      # 批量支付处理
node demo.js events     # 事件系统
node demo.js analysis   # 数据分析
```

### 3. 启动完整系统
```bash
# 使用默认配置
node src/server.js

# 或使用启动脚本
bash start.sh

# 运行测试
node tests/payment-tracker-tests.js
```

## 📊 访问系统

### 监控仪表板
- 主页: http://localhost:8080
- 仪表板: http://localhost:8080/dashboard

### API服务
- 基础URL: http://localhost:3000
- 健康检查: http://localhost:3000/health
- API版本: http://localhost:3000/api/version

## 🔧 配置说明

编辑 `config/payment-tracker-config.json` 来自定义设置：

- `api.port`: API服务端口 (默认: 3000)
- `monitoring.metrics_port`: 仪表板端口 (默认: 8080)
- `database.database`: 数据库文件路径
- `notifications.webhook_url`: Webhook通知地址

## 📝 常用命令

```bash
# 检查环境
bash start.sh --check

# 运行测试
bash start.sh --test

# 清理数据
bash start.sh --clean

# 查看帮助
bash start.sh --help
```

## 🎯 核心功能

✅ **实时支付追踪** - 监控支付状态变化  
✅ **区块链确认** - 跟踪确认数进度  
✅ **事件通知** - Webhook、邮件等通知方式  
✅ **数据持久化** - SQLite数据库存储  
✅ **API接口** - RESTful API服务  
✅ **可视化监控** - 实时仪表板  
✅ **统计分析** - 完整的数据分析  

## 📞 获取帮助

- 查看完整文档: `docs/README.md`
- 运行健康检查: `curl http://localhost:3000/health`
- 检查API状态: `curl http://localhost:3000/api/version`

---

**开始探索 X402 Protocol Payment Tracker 吧！** 🎉
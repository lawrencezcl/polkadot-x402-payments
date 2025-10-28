# 跨链路由系统快速启动指南

## 🚀 快速开始

### 1. 环境准备

确保您的系统已安装：
- Node.js 16.0 或更高版本
- npm 或 yarn
- 至少 2GB 可用内存

检查版本：
```bash
node --version  # 应显示 v16.0.0 或更高
npm --version   # 应显示 6.0.0 或更高
```

### 2. 快速启动

#### 方法一：使用启动脚本（推荐）

```bash
# 进入项目目录
cd code/cross-chain/routing/testnet

# 赋予执行权限
chmod +x start.sh

# 开发模式启动（带热重载）
./start.sh --dev

# 或生产模式启动
./start.sh

# 或运行测试后启动
./start.sh --test
```

#### 方法二：手动启动

```bash
# 1. 安装依赖
npm install

# 2. 编译代码
npm run build

# 3. 启动服务
npm start
```

### 3. 验证启动

启动成功后，您将看到：

```
🚀 跨链路由管理系统已启动
============================================================
📡 API服务: http://localhost:3000
🌐 管理界面: http://localhost:3001
📊 监控面板: http://localhost:3001/monitoring
⚙️  配置页面: http://localhost:3001/config
============================================================
🔗 支持的测试网:
  • Polkadot Testnet
  • Ethereum Sepolia
  • Arbitrum Sepolia
  • Optimism Sepolia
============================================================
```

### 4. 访问系统

- **API服务**: http://localhost:3000
- **管理界面**: http://localhost:3001
- **监控面板**: http://localhost:3001/monitoring
- **路由管理**: http://localhost:3001/routing
- **性能分析**: http://localhost:3001/performance
- **故障转移**: http://localhost:3001/failover
- **系统配置**: http://localhost:3001/config

## 📋 快速测试

### 测试API接口

```bash
# 健康检查
curl http://localhost:3000/health

# 创建路由请求
curl -X POST http://localhost:3000/api/v1/route \
  -H "Content-Type: application/json" \
  -d '{
    "id": "test-route-1",
    "sourceChain": "polkadot-testnet",
    "destinationChain": "sepolia",
    "messageType": "transfer",
    "payload": {"amount": "1000000000000000000"},
    "priority": "normal"
  }'

# 获取路由建议
curl "http://localhost:3000/api/v1/route/suggestions?source=polkadot-testnet&destination=sepolia"

# 获取性能统计
curl http://localhost:3000/api/v1/stats/performance
```

### 使用管理界面

1. 打开浏览器访问 http://localhost:3001
2. 查看系统概览和实时监控
3. 在"路由管理"页面创建测试路由
4. 在"性能分析"页面查看统计数据
5. 在"故障转移"页面测试故障转移功能

## 🛠️ 开发模式

开发模式下，系统会：
- 启用热重载
- 显示详细日志
- 启用调试信息
- 自动重新编译

```bash
./start.sh --dev
```

## 🧪 运行测试

```bash
# 运行所有测试
npm test

# 运行特定测试文件
npm test -- routing-system.test.ts

# 运行测试并生成覆盖率报告
npm run test:coverage
```

## 📊 监控和日志

### 查看日志

```bash
# 实时查看日志
tail -f logs/combined.log

# 查看错误日志
tail -f logs/error.log
```

### WebSocket监控

管理界面支持实时WebSocket连接，可以：
- 实时查看性能指标
- 接收告警通知
- 监控故障转移事件
- 查看节点状态变更

## 🔧 配置调整

### 修改端口

```bash
# 通过环境变量修改端口
PORT=8080 npm start

# 或在代码中修改 src/config/index.ts
```

### 调整日志级别

```bash
# 设置日志级别
LOG_LEVEL=debug npm start
```

### 启用调试模式

```bash
NODE_ENV=development DEBUG=routing:* npm start
```

## 🐛 故障排除

### 常见问题

1. **端口被占用**
   ```bash
   # 查看端口占用
   lsof -i :3000
   
   # 修改端口
   PORT=3001 npm start
   ```

2. **依赖安装失败**
   ```bash
   # 清理并重新安装
   rm -rf node_modules package-lock.json
   npm install
   ```

3. **编译错误**
   ```bash
   # 检查TypeScript配置
   npx tsc --noEmit
   
   # 重新编译
   npm run build
   ```

4. **服务无法启动**
   ```bash
   # 检查系统资源
   free -h
   df -h
   
   # 检查Node.js内存限制
   node --max-old-space-size=4096 dist/index.js
   ```

### 获取帮助

如果遇到问题：

1. 查看日志文件：`logs/combined.log`
2. 检查系统状态：`curl http://localhost:3000/health`
3. 运行诊断：`npm run diagnose`
4. 查看文档：`README.md`

## 📈 性能优化

### 生产环境配置

```bash
# 设置生产环境
NODE_ENV=production

# 增加内存限制
node --max-old-space-size=8192 dist/index.js

# 启用集群模式
npm run cluster
```

### 监控建议

- 定期查看性能统计
- 设置合适的告警阈值
- 监控节点健康状态
- 关注故障转移事件

## 🎯 下一步

1. **配置实际节点**: 修改 `src/config/index.ts` 添加真实的区块链节点
2. **集成钱包**: 连接真实的钱包和账户
3. **部署到生产**: 配置生产环境和数据库
4. **扩展功能**: 添加更多路由算法和链支持

## 💡 使用提示

- 定期备份配置和数据
- 监控系统资源使用情况
- 及时更新依赖包
- 关注安全更新

---

**祝您使用愉快！** 🎉

如有问题，请查看详细文档或联系开发团队。
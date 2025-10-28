# X402协议测试网实现

X402协议在Polkadot测试网环境下的完整实现，支持Westend、Rococo和AssetHub测试网。

## 🚀 功能特性

### 核心功能
- **HTTP 402状态码支持**: 完整的HTTP 402 Payment Required实现
- **多测试网支持**: Westend、Rococo、AssetHub
- **X402支付协议**: 完整的支付请求和响应处理
- **区块链集成**: 与Polkadot网络深度集成
- **实时监控**: 全面的系统监控和警报

### 技术特性
- **TypeScript**: 完整的类型安全
- **模块化设计**: 可扩展的架构
- **错误处理**: 完善的错误处理机制
- **日志记录**: 结构化日志系统
- **性能监控**: 实时性能指标

## 📋 系统要求

- Node.js >= 16.0.0
- npm >= 8.0.0
- 内存: 至少2GB
- 网络: 稳定的互联网连接

## 🛠️ 安装和设置

### 1. 快速开始

```bash
# 克隆项目
git clone <repository-url>
cd x402-protocol/testnet

# 使用脚本快速设置
chmod +x run.sh
./run.sh setup
```

### 2. 手动安装

```bash
# 安装依赖
npm install

# 构建项目
npm run build

# 运行测试
npm test
```

## 🌐 支持的测试网

### Westend测试网
- **RPC URL**: `https://westend-rpc.polkadot.io`
- **WebSocket URL**: `wss://westend-rpc.polkadot.io`
- **代币符号**: WND
- **端口**: 3001
- **区块时间**: 6秒

### Rococo测试网
- **RPC URL**: `https://rococo-rpc.polkadot.io`
- **WebSocket URL**: `wss://rococo-rpc.polkadot.io`
- **代币符号**: ROC
- **端口**: 3002
- **区块时间**: 6秒
- **特殊功能**: 平行链支持

### AssetHub测试网
- **RPC URL**: `https://assethub-rococo-rpc.polkadot.io`
- **WebSocket URL**: `wss://assethub-rococo-rpc.polkadot.io`
- **代币符号**: ACA
- **端口**: 3003
- **区块时间**: 12秒
- **特殊功能**: 资产管理系统

## 🚀 使用方法

### 启动测试网

```bash
# 启动所有测试网
npm run start

# 启动特定测试网
npm run deploy:westend
npm run deploy:rococo
npm run deploy:assethub
```

### 运行测试

```bash
# 运行所有测试
npm test

# 运行特定网络测试
npm run test:westend
npm run test:rococo
npm run test:assethub
```

### 检查状态

```bash
# 检查所有网络状态
node dist/index.js status

# 检查特定网络状态
node dist/index.js status westend
```

### 使用运行脚本

```bash
# 设置项目
./run.sh setup

# 启动所有测试网
./run.sh start

# 启动特定测试网
./run.sh start westend

# 运行测试
./run.sh test

# 检查状态
./run.sh status

# 启动监控
./run.sh monitor
```

## 🔧 API接口

### HTTP 402端点

#### 创建支付请求
```http
POST /api/x402/payment-request
Content-Type: application/json

{
  "merchantId": "merchant-001",
  "amount": "1000000000000",
  "currency": "WND",
  "description": "Test payment",
  "callbackUrl": "https://example.com/callback"
}
```

**响应** (HTTP 402):
```json
{
  "success": true,
  "paymentId": "uuid",
  "facilitatorAddress": "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
  "protocolFee": "1000000000000",
  "totalAmount": "2000000000000",
  "expiresAt": 1234567890000
}
```

#### 查询支付状态
```http
GET /api/x402/payment/{paymentId}
```

#### 确认支付
```http
POST /api/x402/payment/{paymentId}/confirm
Content-Type: application/json

{
  "transactionHash": "0x..."
}
```

#### 取消支付
```http
POST /api/x402/payment/{paymentId}/cancel
```

### 协议信息端点

#### 获取协议信息
```http
GET /api/x402/info
```

#### 获取网络状态
```http
GET /api/x402/network-status
```

#### 健康检查
```http
GET /health
```

## 📊 监控和指标

### 监控指标
- **网络延迟**: 区块链网络响应时间
- **交易统计**: 成功/失败交易数量
- **确认时间**: 平均交易确认时间
- **错误率**: 系统错误率
- **活跃连接**: 当前活跃连接数

### 警报阈值
- **高延迟**: >5秒
- **高错误率**: >10%
- **失败交易**: >10个
- **网络不健康**: 连接断开

### 监控接口

```javascript
// 获取监控状态
const status = await testnet.getMonitoringStatus();
console.log(status.health.status);
console.log(status.metrics.totalRequests);
```

## 🧪 测试

### 单元测试
```bash
npm run test
```

### 集成测试
```bash
npm run test:integration
```

### 性能测试
```bash
npm run test:performance
```

### 网络特定测试
```bash
# Westend测试
npm run test:westend

# Rococo测试
npm run test:rococo

# AssetHub测试
npm run test:assethub
```

## 🔒 安全考虑

### 网络安全
- 所有通信使用HTTPS/WSS
- 速率限制保护
- CORS配置
- 请求验证

### 交易安全
- 交易签名验证
- 双重确认机制
- 超时保护
- 重放攻击防护

### 数据安全
- 输入验证
- SQL注入防护
- XSS防护
- 敏感数据加密

## 📈 性能优化

### 网络优化
- 连接池管理
- 请求批处理
- 缓存策略
- 负载均衡

### 内存优化
- 内存泄漏检测
- 垃圾回收优化
- 大对象处理
- 资源清理

## 🐛 故障排除

### 常见问题

#### 1. 连接失败
```bash
# 检查网络连接
curl -I https://westend-rpc.polkadot.io

# 检查端口占用
netstat -tlnp | grep :3001
```

#### 2. 交易失败
```bash
# 检查余额
node dist/index.js status westend

# 查看日志
tail -f logs/combined.log
```

#### 3. 监控系统异常
```bash
# 重启监控
npm run monitor

# 检查监控日志
tail -f logs/monitoring.log
```

### 日志位置
- **应用日志**: `logs/combined.log`
- **错误日志**: `logs/error.log`
- **异常日志**: `logs/exceptions.log`
- **拒绝日志**: `logs/rejections.log`

## 📚 文档

### API文档
- [HTTP 402 API文档](./docs/http402-api.md)
- [X402协议规范](./docs/x402-protocol.md)
- [网络配置文档](./docs/network-config.md)

### 开发文档
- [开发指南](./docs/development.md)
- [贡献指南](./docs/contributing.md)
- [架构设计](./docs/architecture.md)

## 🤝 贡献

1. Fork项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启Pull Request

## 📄 许可证

本项目采用MIT许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 📞 支持

如有问题或需要帮助，请：

1. 查看 [FAQ](./docs/faq.md)
2. 搜索 [Issues](../../issues)
3. 创建新的 [Issue](../../issues/new)

## 🙏 致谢

感谢以下项目和社区：
- Polkadot网络
- Substrate框架
- TypeScript社区
- 开源贡献者

---

**注意**: 这是一个测试网实现，仅用于开发和测试目的。请勿在生产环境中使用。
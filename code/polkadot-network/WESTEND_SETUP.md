# Westend测试网配置说明

本项目包含了Westend测试网的完整连接配置和测试工具，用于开发和测试基于Polkadot的应用程序。

## 📁 文件结构

```
polkadot-network/
├── config/
│   └── westend-config.ts          # Westend测试网完整配置
├── tests/
│   ├── westend-connection-test.ts # 连接测试脚本
│   └── run-westend-test.sh        # 快速启动脚本
└── src/
    └── config/
        └── network-config.ts      # 通用网络配置
```

## 🚀 快速开始

### 1. 安装依赖

```bash
cd code/polkadot-network
npm install
# 或
yarn install
```

### 2. 编译TypeScript

```bash
npm run build
# 或
yarn build
```

### 3. 运行Westend连接测试

```bash
# 使用npm
npm run test:westend

# 使用yarn
yarn test:westend

# 或直接运行脚本
./tests/run-westend-test.sh
```

## ⚙️ 配置详情

### Westend网络参数

- **网络名称**: westend
- **显示名称**: Westend 测试网
- **代币符号**: WND
- **小数位数**: 12
- **地址前缀**: 42
- **创世哈希**: `0xe143f23803ac50e8f6f8e62695d1ce9e4e1d68aa36c1cd2cfd15340213f3423e`

### RPC端点配置

#### 主要端点
- **HTTP**: `https://westend-rpc.polkadot.io`
- **WebSocket**: `wss://westend-rpc.polkadot.io`

#### 备用端点
- **Dwellir**: `https://westend-rpc.dwellir.com`
- **OnFinality**: `https://westend.api.onfinality.io/public-http`
- **PublicNode**: `https://westend.publicnode.com`
- **Westend2**: `https://rpc.westend2.io`

### 网络特性

- ✅ 智能合约支持
- ✅ XCM跨链消息
- ✅ 质押功能
- ✅ 治理功能
- ✅ 平行链支持

## 🔧 使用示例

### 基本连接

```typescript
import { WESTEND_CONFIG } from './config/westend-config';
import { ApiPromise, WsProvider } from '@polkadot/api';

async function connectToWestend() {
  const provider = new WsProvider(WESTEND_CONFIG.wsEndpoint);
  const api = new ApiPromise({ provider });
  
  await api.isReady;
  console.log('已连接到Westend测试网');
  
  return api;
}
```

### 网络信息获取

```typescript
import { getWestendNetworkInfo } from './config/westend-config';

const networkInfo = getWestendNetworkInfo();
console.log('网络信息:', networkInfo);
```

### 健康检查

```typescript
import { isWestendHealthy } from './config/westend-config';

const isHealthy = await isWestendHealthy();
if (isHealthy) {
  console.log('Westend网络状态正常');
} else {
  console.log('Westend网络连接异常');
}
```

### 获取可用端点

```typescript
import { getWestendBackupEndpoints } from './config/westend-config';

// 获取所有备用WebSocket端点
const backupEndpoints = getWestendBackupEndpoints('ws');
console.log('备用端点:', backupEndpoints);
```

## 🧪 测试功能

### 连接测试

测试脚本会执行以下检查：

1. **基础连接性测试**
   - HTTP端点可达性
   - 网络响应状态

2. **RPC端点测试**
   - 所有配置的RPC端点
   - 响应时间和可用性

3. **WebSocket连接测试**
   - WebSocket连接建立
   - 连接状态验证

4. **API功能测试**
   - API初始化
   - 链信息查询
   - 系统信息获取
   - 网络状态检查
   - 最新区块查询

5. **性能测试**
   - 并发请求测试
   - 响应时间统计
   - 吞吐量测量

6. **网络状态测试**
   - 网络元数据验证
   - 配置信息检查

7. **缓存功能测试**
   - 缓存配置验证
   - TTL设置检查

8. **错误处理测试**
   - 无效端点处理
   - 连接错误恢复

### 测试输出示例

```
🚀 开始Westend测试网连接测试...

📡 测试基础连接性...
✅ Basic Connectivity: PASS (245ms)

🔗 测试RPC端点...
✅ RPC Endpoint - Primary: PASS (156ms)
✅ RPC Endpoint - Backup 1: PASS (203ms)
✅ RPC Endpoint - Backup 2: PASS (178ms)

🔌 测试WebSocket连接...
✅ WebSocket Connection: PASS (1234ms)

🔧 测试API功能...
✅ API Initialization: PASS (567ms)
✅ Chain Info: PASS (89ms)
✅ System Info: PASS (76ms)
✅ Network Info: PASS (123ms)
✅ Latest Block: PASS (45ms)

⚡ 测试性能...
✅ Performance Test: PASS (2341ms)

📊 测试网络状态...
✅ Network Status: PASS (12ms)

💾 测试缓存功能...
✅ Cache Functionality: PASS (8ms)

🛡️ 测试错误处理...
✅ Error Handling: PASS (234ms)

🧹 清理资源...

📋 测试报告
==================================================
总测试数: 15
通过: 15 ✅
失败: 0 ❌
跳过: 0 ⏭️
总耗时: 5432ms
成功率: 100.0%
```

## 🔍 监控和告警

### 性能阈值

- **优秀**: < 1秒
- **良好**: < 3秒
- **可接受**: < 5秒
- **较差**: < 10秒

### 告警条件

- 延迟 > 5秒
- 错误率 > 10%
- 连接超时 > 30秒
- 区块延迟 > 2分钟

## 💰 获取测试代币

Westend测试网的测试代币可以通过以下方式获取：

1. **官方水龙头**: https://faucet.polkadot.io/westend
2. **Polkadot.js应用**: https://polkadot.js.org/apps/?rpc=wss://westend-rpc.polkadot.io#/accounts

## 📚 相关链接

- [Polkadot官方文档](https://docs.substrate.io/)
- [Westend区块浏览器](https://westend.subscan.io)
- [Polkadot.js应用](https://polkadot.js.org/apps/?rpc=wss://westend-rpc.polkadot.io)
- [Substrate开发文档](https://substrate.dev/)

## 🐛 故障排除

### 常见问题

1. **连接超时**
   - 检查网络连接
   - 尝试使用备用端点
   - 检查防火墙设置

2. **API初始化失败**
   - 确认WebSocket端点正确
   - 检查端点是否支持所需的RPC方法

3. **性能问题**
   - 使用负载较低的端点
   - 实施请求缓存
   - 优化并发请求数量

### 调试模式

运行测试时添加详细日志：

```bash
DEBUG=polkadot:* npm run test:westend
```

## 📄 许可证

MIT License

## 🤝 贡献

欢迎提交Issue和Pull Request来改进这个配置！

---

**注意**: Westend是测试网络，仅用于开发和测试目的。请勿在生产环境中使用。
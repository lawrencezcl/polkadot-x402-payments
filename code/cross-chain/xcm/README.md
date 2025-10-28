# X402 XCM跨链消息传输系统

为X402支付系统提供完整的跨链消息传输解决方案，支持安全的跨链通信、消息路由、加密签名、跟踪监控等功能。

## 🚀 主要功能

### 1. XCM消息格式和传输协议
- 标准化的XCM消息格式定义
- 支持多链位置编码（X1, X2, X3）
- 消息完整性和格式验证
- 传输协议抽象层

### 2. 跨链消息路由器
- 智能路由算法和负载均衡
- 路由性能监控和优化
- 熔断器机制防止级联故障
- 多路径路由支持

### 3. 消息加密和签名
- AES-GCM加密算法
- ECDSA数字签名
- 密钥轮换机制
- 批量加解密操作

### 4. 消息跟踪和状态管理
- 完整的消息生命周期跟踪
- 状态转换管理
- 事件记录和历史查询
- 重试和超时处理

### 5. 跨链消息监控仪表板
- 实时性能指标监控
- 链健康状态监控
- 告警系统
- 可视化仪表板

## 📁 项目结构

```
code/cross-chain/xcm/
├── types/                 # 类型定义
│   └── index.ts
├── config/                # 配置管理
│   ├── index.ts
│   └── message-format.ts
├── router/                # 消息路由
│   └── message-router.ts
├── security/              # 加密和签名
│   └── encryption-signature.ts
├── tracking/              # 消息跟踪
│   └── tracking-manager.ts
├── monitoring/            # 监控仪表板
│   └── dashboard.ts
├── utils/                 # 工具函数
│   └── xcm-utils.ts
├── examples/              # 使用示例
│   └── basic-usage.ts
└── index.ts              # 主入口文件
```

## 🛠️ 安装和使用

### 基本使用

```typescript
import { X402XCMManager, ChainLocation, MessageType, MessagePriority } from './xcm/index.js';

// 1. 初始化管理器
const xcmManager = new X402XCMManager();
await xcmManager.initialize();

// 2. 创建链位置
const source: ChainLocation = {
  accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
  relayChain: 'polkadot'
};

const destination: ChainLocation = {
  accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
  relayChain: 'kusama'
};

// 3. 发送跨链消息
const messageId = await xcmManager.sendMessage(
  source,
  destination,
  MessageType.PAYMENT_INITIATE,
  {
    amount: '100.00',
    currency: 'DOT',
    recipient: 'recipient_address'
  },
  {
    priority: MessagePriority.HIGH,
    encrypt: true,
    sign: true
  }
);

console.log('消息发送成功:', messageId);
```

### 消息跟踪

```typescript
// 获取消息跟踪信息
const trackingInfo = await xcmManager.getMessageTracking(messageId);
console.log('消息状态:', trackingInfo.tracking.status);
console.log('跟踪事件:', trackingInfo.events);
```

### 监控功能

```typescript
// 获取仪表板数据
const dashboardData = await xcmManager.getDashboardData();
console.log('系统指标:', dashboardData.overview);

// 获取系统指标
const metrics = await xcmManager.getSystemMetrics();
console.log('错误率:', metrics.errorRate);
```

### 配置管理

```typescript
// 添加自定义链配置
const chainConfig = {
  id: 'my-parachain',
  name: 'My Parachain',
  type: 'parachain',
  endpoint: 'wss://my-rpc.example.com',
  // ... 其他配置
};
xcmManager.addChainConfig(chainConfig);

// 导出配置
const configJson = xcmManager.exportConfig();
```

## 🔧 配置说明

### 链配置

```typescript
interface ChainConfig {
  id: string;                    // 链ID
  name: string;                  // 链名称
  type: 'relay' | 'parachain';   // 链类型
  endpoint: string;              // RPC端点
  wsEndpoint: string;            // WebSocket端点
  ss58Format: number;            // SS58格式
  decimals: number;              // 小数位数
  token: string;                 // 代币符号
  blockTime: number;             // 出块时间(ms)
  finality: number;              // 最终性确认数
  maxMessageSize: number;        // 最大消息大小
  supportedAssets: string[];     // 支持的资产
}
```

### 路由配置

```typescript
interface RouteConfig {
  source: ChainLocation;         // 源链位置
  destination: ChainLocation;    // 目标链位置
  path: ChainLocation[];         // 路由路径
  weight: number;                // 路由权重
  latency: number;               // 预估延迟(ms)
  reliability: number;           // 可靠性(0-100)
  cost: number;                  // 成本
}
```

### 加密配置

```typescript
interface EncryptionConfig {
  algorithm: string;             // 加密算法
  keySize: number;               // 密钥长度
  ivSize: number;                // IV长度
  mode: string;                  // 加密模式
  padding: string;               // 填充方式
}
```

### 签名配置

```typescript
interface SignatureConfig {
  algorithm: string;             // 签名算法
  curve: string;                 // 椭圆曲线
  hashAlgorithm: string;         // 哈希算法
  keySize: number;               // 密钥长度
}
```

## 📊 监控指标

系统提供以下监控指标：

- **消息统计**: 总消息数、成功消息数、失败消息数
- **性能指标**: 平均延迟、吞吐量、队列大小
- **链健康**: 各链的连接状态、延迟、错误率
- **告警系统**: 延迟过高、错误率过高、队列溢出等

## 🔒 安全特性

- **端到端加密**: 使用AES-GCM算法加密消息内容
- **数字签名**: 使用ECDSA算法签名消息
- **密钥管理**: 支持密钥轮换和安全管理
- **完整性验证**: 消息完整性和格式验证
- **访问控制**: 基于链和账户的访问控制

## 🚀 性能优化

- **智能路由**: 基于延迟、可靠性和成本的路由选择
- **负载均衡**: 支持多种负载均衡策略
- **批量处理**: 支持批量消息加密、签名、发送
- **缓存机制**: 密钥缓存和路由缓存
- **连接池**: 高效的网络连接管理

## 🧪 测试和示例

运行基本使用示例：

```bash
# 使用Node.js运行示例
node examples/basic-usage.js

# 或者使用TypeScript
ts-node examples/basic-usage.ts
```

示例包含以下演示：
- 发送跨链消息
- 消息跟踪和状态管理
- 监控功能
- 配置管理
- 路由优化
- 错误处理

## 📈 最佳实践

### 1. 消息设计
- 使用合适的消息类型和优先级
- 控制消息大小，避免过大消息
- 设置合理的超时时间

### 2. 安全考虑
- 始终启用加密和签名
- 定期轮换密钥
- 验证消息完整性

### 3. 性能优化
- 使用批量操作处理大量消息
- 监控路由性能并及时优化
- 合理设置监控告警阈值

### 4. 错误处理
- 实现适当的重试机制
- 监控和记录错误信息
- 设置熔断器防止级联故障

## 🔧 故障排除

### 常见问题

1. **消息发送失败**
   - 检查链连接状态
   - 验证消息格式
   - 查看路由配置

2. **消息跟踪异常**
   - 确认消息ID正确
   - 检查跟踪服务状态
   - 查看事件日志

3. **监控数据异常**
   - 检查监控服务状态
   - 验证数据源连接
   - 查看告警设置

### 日志调试

系统提供详细的日志记录，包括：
- 消息发送和接收日志
- 路由决策日志
- 安全操作日志
- 错误和异常日志

## 🤝 贡献

欢迎提交Issue和Pull Request来改进这个项目。

## 📄 许可证

本项目采用MIT许可证，详见LICENSE文件。

## 📞 支持

如有问题或需要支持，请：
1. 查看文档和示例
2. 搜索已有的Issue
3. 创建新的Issue描述问题
4. 联系开发团队

---

**X402 XCM跨链消息传输系统** - 为去中心化支付提供安全可靠的跨链通信解决方案。
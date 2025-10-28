# X402 支付验证和确认系统

X402支付验证和确认系统是一个完整的区块链支付验证解决方案，提供交易验证、支付确认、多签名验证、超时处理和防重复支付等功能。

## 🚀 功能特性

### 1. 区块链交易验证
- ✅ 验证交易真实性和完整性
- ✅ 检查交易状态和确认数
- ✅ 验证交易与支付请求的匹配性
- ✅ 支持批量验证
- ✅ 交易时间戳验证

### 2. 支付确认机制
- 🔄 自动确认状态跟踪
- 📊 实时确认进度监控
- 🔔 确认事件通知
- ⏱️ 可配置的确认超时
- 🔄 支持重试机制

### 3. 多签名验证
- ✍️ 多签名交易创建和管理
- 🔐 签名验证和授权检查
- 📋 签名进度跟踪
- ⏰ 签名超时处理
- 🛡️ 阈值验证

### 4. 超时处理逻辑
- ⏰ 多层级超时管理
- 🔄 智能重试机制
- 📊 超时统计和监控
- 🧹 自动清理过期任务
- ⚙️ 可配置超时参数

### 5. 防重复支付机制
- 🚫 重复支付检测
- 🔍 智能相似性匹配
- 📝 支付指纹生成
- 🗃️ 缓存管理
- 📈 重复支付统计

## 📁 目录结构

```
verification/
├── index.ts                    # 主入口文件
├── types.ts                    # 类型定义
├── examples.ts                 # 使用示例
├── blockchain/
│   └── transaction-verifier.ts # 区块链交易验证器
├── confirmations/
│   └── payment-confirmer.ts    # 支付确认机制
├── multisig/
│   └── multi-sig-validator.ts  # 多签名验证器
├── timeout/
│   └── timeout-handler.ts      # 超时处理器
└── deduplication/
    └── payment-deduplicator.ts # 防重复支付器
```

## 🛠️ 快速开始

### 安装依赖

```bash
npm install
# 或
yarn install
```

### 基础使用

```typescript
import { X402VerificationSystem } from './verification';

// 配置验证系统
const config = {
  network: {
    requiredConfirmations: 12,
    timeout: 300000, // 5分钟
    rpcUrl: 'https://mainnet.infura.io/v3/your-project-id'
  },
  verification: {
    enableMultiSig: true,
    enableTimeoutHandling: true,
    enableDeduplication: true
  }
};

// 创建验证系统实例
const verificationSystem = new X402VerificationSystem(config);

// 定义支付请求
const paymentRequest = {
  id: 'payment_001',
  amount: '1000000000000000000', // 1 ETH
  currency: 'ETH',
  from: '0x1234567890123456789012345678901234567890',
  to: '0x0987654321098765432109876543210987654321',
  timestamp: Date.now(),
  metadata: {
    description: '示例支付',
    orderId: 'order_12345'
  }
};

// 验证支付
const result = await verificationSystem.verifyPayment(paymentRequest, {
  transactionHash: '0x1234567890abcdef...',
  timeout: 180000
});

console.log('验证结果:', result);
```

## 📋 API 参考

### X402VerificationSystem

#### 构造函数
```typescript
constructor(config: VerificationSystemConfig, eventEmitter?: EventEmitter)
```

#### 主要方法

##### verifyPayment()
验证单个支付请求
```typescript
async verifyPayment(
  paymentRequest: PaymentRequest,
  options: {
    transactionHash?: string;
    signatures?: string[];
    timeout?: number;
    requiredConfirmations?: number;
  }
): Promise<VerificationSystemResult>
```

##### batchVerifyPayments()
批量验证支付请求
```typescript
async batchVerifyPayments(
  paymentRequests: PaymentRequest[],
  options: {
    transactionHashes?: string[];
    signatures?: string[][];
    timeout?: number;
    requiredConfirmations?: number;
  }
): Promise<VerificationSystemResult[]>
```

##### getVerificationStatus()
获取验证状态
```typescript
getVerificationStatus(paymentId: string): VerificationStatus
```

##### getSystemStats()
获取系统统计信息
```typescript
getSystemStats(): SystemStats
```

##### cleanup()
清理过期数据
```typescript
cleanup(): number
```

##### destroy()
销毁验证系统
```typescript
destroy(): void
```

### 配置选项

#### VerificationSystemConfig
```typescript
interface VerificationSystemConfig {
  network: {
    requiredConfirmations: number; // 需要的确认数
    timeout: number;              // 超时时间(毫秒)
    rpcUrl?: string;              // RPC节点URL
  };
  verification: {
    enableMultiSig: boolean;      // 启用多签名
    enableTimeoutHandling: boolean; // 启用超时处理
    enableDeduplication: boolean; // 启用防重复
  };
  multisig?: MultiSigConfig;      // 多签名配置
  timeout?: Partial<TimeoutConfig>; // 超时配置
  deduplication?: Partial<DeduplicationConfig>; // 防重复配置
}
```

#### MultiSigConfig
```typescript
interface MultiSigConfig {
  requiredSignatures: number;     // 需要的签名数
  totalSigners: number;          // 总签名者数
  signers: string[];             // 签名者地址列表
  threshold: number;             // 阈值百分比(0-100)
}
```

## 🔧 高级配置

### 多签名配置示例
```typescript
const multiSigConfig = {
  requiredSignatures: 2,
  totalSigners: 3,
  signers: [
    '0x1234567890123456789012345678901234567890',
    '0x0987654321098765432109876543210987654321',
    '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd'
  ],
  threshold: 67 // 67%
};
```

### 超时配置示例
```typescript
const timeoutConfig = {
  transactionTimeout: 300000,    // 交易超时: 5分钟
  confirmationTimeout: 600000,   // 确认超时: 10分钟
  signatureTimeout: 900000,      // 签名超时: 15分钟
  paymentTimeout: 1800000,       // 支付超时: 30分钟
  maxRetries: 3,                 // 最大重试次数
  retryInterval: 30000           // 重试间隔: 30秒
};
```

### 防重复配置示例
```typescript
const deduplicationConfig = {
  ttl: 3600000,                  // 缓存生存时间: 1小时
  maxCacheSize: 10000,           // 最大缓存大小
  cleanupInterval: 60000,        // 清理间隔: 1分钟
  timeWindow: 300000,            // 检测时间窗口: 5分钟
  amountTolerance: 0.001,        // 金额容差: 0.1%
  addressSimilarity: 0.9,        // 地址相似度阈值: 90%
  metadataMatching: true         // 启用元数据匹配
};
```

## 🎯 使用场景

### 1. DeFi 协议
- 流动性挖矿奖励验证
- 借贷清算确认
- 治理投票验证

### 2. 电商支付
- 加密货币支付验证
- 订单状态确认
- 退款处理验证

### 3. 企业应用
- 供应链支付验证
- 发票支付确认
- 工资发放验证

### 4. 跨链桥接
- 跨链交易验证
- 桥接状态确认
- 安全验证机制

## 🔍 事件系统

验证系统提供丰富的事件通知：

```typescript
// 支付确认事件
verificationSystem['eventEmitter'].on('confirmation:confirmed', (status) => {
  console.log('支付确认成功:', status.paymentId);
});

// 支付失败事件
verificationSystem['eventEmitter'].on('confirmation:failed', (status) => {
  console.log('支付确认失败:', status.paymentId);
});

// 超时事件
verificationSystem['eventEmitter'].on('verification:timeout', (data) => {
  console.log('验证超时:', data.paymentId);
});

// 多签名事件
verificationSystem['eventEmitter'].on('multisig:completed', (data) => {
  console.log('多签名完成:', data.transactionId);
});
```

## 📊 监控和统计

### 系统统计
```typescript
const stats = verificationSystem.getSystemStats();
console.log('确认统计:', stats.confirmations);
console.log('超时统计:', stats.timeouts);
console.log('重复支付统计:', stats.duplicates);
console.log('多签名统计:', stats.multisig);
```

### 实时监控
```typescript
// 设置监控定时器
setInterval(() => {
  const stats = verificationSystem.getSystemStats();
  
  // 检查确认失败率
  const totalConfirmations = stats.confirmations.pending + 
                           stats.confirmations.confirmed + 
                           stats.confirmations.failed;
  const failureRate = stats.confirmations.failed / totalConfirmations;
  
  if (failureRate > 0.1) { // 失败率超过10%
    console.warn('支付确认失败率过高:', failureRate);
  }
}, 60000); // 每分钟检查一次
```

## 🧪 测试

运行示例代码：
```bash
# 运行基础示例
npm run example:basic

# 运行多签名示例
npm run example:multisig

# 运行批量验证示例
npm run example:batch

# 运行防重复示例
npm run example:deduplication

# 运行超时处理示例
npm run example:timeout
```

运行所有测试：
```bash
npm test
```

## 🔒 安全考虑

### 1. 签名验证
- 使用以太坊加密库验证签名
- 检查签名者授权
- 防止重放攻击

### 2. 重复支付防护
- 多维度检测机制
- 时间窗口限制
- 智能相似性匹配

### 3. 超时处理
- 多层级超时保护
- 智能重试机制
- 资源清理

### 4. 数据完整性
- 交易哈希验证
- 金额匹配检查
- 地址格式验证

## 🚀 性能优化

### 1. 缓存策略
- LRU缓存算法
- 智能清理机制
- 内存使用优化

### 2. 并发处理
- 批量验证支持
- 并发签名验证
- 异步处理优化

### 3. 网络优化
- 连接池管理
- 请求去重
- 超时控制

## 📈 扩展性

### 1. 插件系统
- 自定义验证器
- 事件监听器
- 存储适配器

### 2. 多链支持
- 以太坊主网
- Polygon
- BSC
- Arbitrum

### 3. 集成接口
- REST API
- WebSocket
- GraphQL

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 📄 许可证

MIT License

## 🆘 支持

如有问题或建议，请：
- 提交 Issue
- 发送邮件至 support@example.com
- 查看文档：https://docs.example.com

---

**X402 支付验证系统** - 让区块链支付更安全、更可靠！
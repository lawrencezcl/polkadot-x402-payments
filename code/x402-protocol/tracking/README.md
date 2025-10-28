# X402支付状态实时追踪系统

一个完整的X402支付状态实时追踪系统，提供支付状态管理、事件处理、实时更新和API查询功能。

## 功能特性

### 🚀 核心功能
- **支付状态机**: 完整的状态转换逻辑，支持9种支付状态
- **事件系统**: 灵活的事件处理和分发机制
- **实时更新**: WebSocket实时推送状态变更
- **持久化存储**: 支持内存、Redis、数据库多种存储后端
- **RESTful API**: 完整的状态查询和报告接口

### 📊 支付状态
- `PENDING` - 待处理
- `INITIATED` - 已发起
- `PROCESSING` - 处理中
- `CONFIRMED` - 已确认
- `COMPLETED` - 已完成
- `FAILED` - 失败
- `CANCELLED` - 已取消
- `TIMEOUT` - 超时
- `REFUNDED` - 已退款

### 🔧 技术栈
- TypeScript
- Express.js (API服务器)
- WebSocket (实时通信)
- 多种存储后端支持

## 快速开始

### 安装依赖

```bash
npm install
```

### 编译项目

```bash
npm run build
```

### 运行示例

```bash
npm run dev
```

## 使用指南

### 基本使用

```typescript
import { createTrackingSystem, PaymentStatus } from '@x402/tracking';

async function main() {
  // 创建追踪系统
  const trackingSystem = createTrackingSystem({
    storage: { type: 'memory' },
    api: { port: 3000 },
    realtime: { port: 8080 }
  });

  // 启动系统
  await trackingSystem.start();

  // 创建支付追踪
  const payment = await trackingSystem.createPaymentTracking({
    paymentId: 'payment_001',
    amount: '1000000000000000000', // 1 ETH
    currency: 'ETH',
    recipient: '0x1234567890123456789012345678901234567890',
    requiredConfirmations: 12
  });

  // 更新状态
  await trackingSystem.updatePaymentStatus('payment_001', PaymentStatus.INITIATED, {
    transactionHash: '0xabcdef...',
    blockNumber: 12345
  });

  // 获取状态
  const status = await trackingSystem.getPaymentStatus('payment_001');
  console.log(status);

  // 停止系统
  await trackingSystem.stop();
}

main().catch(console.error);
```

### 事件监听

```typescript
// 订阅所有状态变更事件
const unsubscribe = trackingSystem['eventSystem'].subscribeToAll((event) => {
  console.log(`支付 ${event.paymentId} 状态变更: ${event.fromStatus} -> ${event.toStatus}`);
});

// 订阅特定支付的事件
const paymentUnsubscribe = trackingSystem['eventSystem'].subscribeToPayment(
  'payment_001',
  (event) => {
    console.log('支付事件:', event);
  }
);

// 取消订阅
unsubscribe();
paymentUnsubscribe();
```

### 实时WebSocket连接

```typescript
const ws = new WebSocket('ws://localhost:8080/ws');

// 订阅支付状态更新
ws.send(JSON.stringify({
  type: 'subscribe',
  data: { type: 'payment', id: 'payment_001' }
}));

// 监听消息
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log('收到实时更新:', message);
};
```

### API查询

```bash
# 获取支付状态
curl http://localhost:3000/api/payments/payment_001

# 查询支付列表
curl "http://localhost:3000/api/payments?status=COMPLETED&page=1&limit=10"

# 获取系统指标
curl http://localhost:3000/api/metrics

# 获取状态分布统计
curl http://localhost:3000/api/statistics/status-distribution
```

## 配置选项

### 存储配置

```typescript
// 内存存储
storage: { type: 'memory' }

// Redis存储
storage: { 
  type: 'redis',
  connection: 'redis://localhost:6379'
}

// 数据库存储
storage: { 
  type: 'database',
  connection: 'sqlite:./payments.db'
}
```

### API服务器配置

```typescript
api: {
  port: 3000,
  host: 'localhost',
  cors: true,
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15分钟
    max: 100 // 限制每个IP最多100个请求
  },
  auth: {
    enabled: true,
    apiKey: 'your-api-key'
  }
}
```

### 实时更新配置

```typescript
realtime: {
  port: 8080,
  host: 'localhost',
  path: '/ws',
  heartbeatInterval: 30000,
  maxConnections: 1000
}
```

### 状态机配置

```typescript
stateMachine: {
  timeoutMs: 300000, // 5分钟超时
  maxRetries: 3,
  autoTransition: true
}
```

## API接口

### 支付管理

- `GET /api/payments/:paymentId` - 获取支付状态
- `GET /api/payments` - 查询支付列表
- `POST /api/payments` - 创建支付记录
- `PUT /api/payments/:paymentId` - 更新支付状态
- `DELETE /api/payments/:paymentId` - 删除支付记录

### 事件查询

- `GET /api/payments/:paymentId/events` - 获取支付事件历史

### 统计报告

- `GET /api/metrics` - 获取系统指标
- `GET /api/statistics/status-distribution` - 获取状态分布
- `GET /api/statistics/time-range` - 获取时间范围统计

### 批量操作

- `POST /api/payments/batch` - 批量操作支付

## 事件类型

- `STATUS_CHANGED` - 状态变更
- `TRANSACTION_DETECTED` - 交易检测
- `CONFIRMATION_RECEIVED` - 确认接收
- `ERROR_OCCURRED` - 错误发生
- `TIMEOUT_OCCURRED` - 超时发生
- `REFUND_PROCESSED` - 退款处理

## 状态转换规则

```
PENDING → INITIATED | CANCELLED | TIMEOUT
INITIATED → PROCESSING | FAILED | CANCELLED | TIMEOUT
PROCESSING → CONFIRMED | FAILED | TIMEOUT
CONFIRMED → COMPLETED | FAILED | TIMEOUT
COMPLETED → REFUNDED
FAILED → REFUNDED
CANCELLED → REFUNDED
TIMEOUT → REFUNDED
REFUNDED → (最终状态)
```

## 监控和指标

系统提供以下监控指标：

- 总支付数
- 成功支付数
- 失败支付数
- 待处理支付数
- 平均确认时间
- 状态分布
- 最近活动

## 错误处理

系统提供完善的错误处理机制：

- 状态转换验证
- 存储失败回退
- 网络错误重试
- 超时自动处理

## 性能优化

- 连接池管理
- 事件批量处理
- 内存使用优化
- 缓存策略

## 扩展性

- 插件化架构
- 自定义事件处理器
- 多存储后端支持
- 水平扩展支持

## 许可证

MIT License

## 贡献

欢迎提交Issue和Pull Request！

## 更新日志

### v1.0.0
- 初始版本发布
- 完整的支付状态追踪功能
- RESTful API支持
- WebSocket实时更新
- 多种存储后端支持
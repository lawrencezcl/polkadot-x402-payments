# 快速开始指南

## 1. 安装依赖
```bash
cd code/x402-protocol/tracking
npm install
```

## 2. 编译项目
```bash
npm run build
```

## 3. 运行示例
```bash
npm run dev
```

## 4. 访问服务
- API服务: http://localhost:3000
- WebSocket: ws://localhost:8080/ws

## 5. 基本使用
```typescript
import { createTrackingSystem, PaymentStatus } from './index.js';

const system = createTrackingSystem();
await system.start();

const payment = await system.createPaymentTracking({
  paymentId: 'demo_001',
  amount: '1000000000000000000',
  currency: 'ETH',
  recipient: '0x1234567890123456789012345678901234567890'
});

console.log('支付创建:', payment);
```

## 6. API测试
```bash
# 查看健康状态
curl http://localhost:3000/health

# 获取系统指标
curl http://localhost:3000/api/metrics
```
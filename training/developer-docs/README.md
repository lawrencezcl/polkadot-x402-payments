# X402支付系统开发者中心

欢迎来到X402支付系统开发者中心！这里提供了完整的API文档、SDK、代码示例和集成指南，帮助开发者快速集成X402支付功能。

## 🚀 快速开始

### 5分钟集成示例

#### 1. 安装SDK
```bash
npm install @x402/payment-sdk
# 或
yarn add @x402/payment-sdk
# 或
pnpm add @x402/payment-sdk
```

#### 2. 初始化客户端
```javascript
import { X402Client } from '@x402/payment-sdk';

const client = new X402Client({
  apiKey: 'your-api-key',
  environment: 'production', // 或 'testnet'
  network: 'ethereum' // 或 'polygon', 'arbitrum'
});
```

#### 3. 发起支付
```javascript
// 创建支付
const payment = await client.payments.create({
  amount: '10.00',
  currency: 'USDC',
  recipient: '0x1234567890abcdef...',
  description: '购买数字商品',
  metadata: {
    orderId: 'order_123',
    productId: 'prod_456'
  }
});

// 等待支付确认
const result = await client.payments.confirm(payment.id);
console.log('支付成功:', result);
```

## 📚 文档目录

### 基础指南
- [快速开始](./quick-start.md) - 5分钟快速集成
- [环境配置](./environment-setup.md) - 开发环境搭建
- [认证授权](./authentication.md) - API认证方式

### API参考
- [API概述](./api-reference.md) - 完整API文档
- [支付端点](./endpoints/payments.md) - 支付相关API
- [交易端点](./endpoints/transactions.md) - 交易查询API
- [Webhooks](./endpoints/webhooks.md) - Webhook配置
- [用户端点](./endpoints/users.md) - 用户管理API
- [钱包端点](./endpoints/wallets.md) - 钱包管理API

### SDK和工具
- [JavaScript SDK](./sdks/javascript.md) - Node.js和浏览器SDK
- [Python SDK](./sdks/python.md) - Python SDK
- [Go SDK](./sdks/go.md) - Go语言SDK
- [REST API](./api/rest.md) - 原始REST API调用

### 代码示例
- [JavaScript示例](./examples/javascript/) - 完整JS示例项目
- [Python示例](./examples/python/) - 完整Python示例
- [React示例](./examples/react/) - React集成示例
- [Vue示例](./examples/vue/) - Vue集成示例
- [移动端示例](./examples/mobile/) - iOS/Android示例

### 高级功能
- [批量支付](./advanced/batch-payments.md) - 批量支付处理
- [订阅支付](./advanced/subscriptions.md) - 循环支付功能
- [退款处理](./advanced/refunds.md) - 退款和争议处理
- [汇率转换](./advanced/currency-conversion.md) - 多币种支持
- [费用优化](./advanced/fee-optimization.md) - 网络费用优化

### 安全与合规
- [安全最佳实践](./security/security-best-practices.md) - 安全集成指南
- [PCI DSS合规](./security/pci-compliance.md) - 合规要求
- [数据保护](./security/data-protection.md) - GDPR等隐私保护
- [审计日志](./security/audit-logs.md) - 安全审计功能

### 故障排除
- [常见错误](./troubleshooting/common-errors.md) - 错误代码和解决方案
- [调试指南](./troubleshooting/debugging.md) - 调试技巧和工具
- [性能优化](./troubleshooting/performance.md) - 性能调优建议
- [监控告警](./troubleshooting/monitoring.md) - 系统监控配置

## 🌟 核心特性

### 链无关设计
```javascript
// 支持多条区块链
const networks = ['ethereum', 'polygon', 'arbitrum', 'optimism'];

// 轻松切换网络
client.setNetwork('polygon');
```

### 代币无关
```javascript
// 支持多种代币
const tokens = ['USDC', 'ETH', 'MATIC', 'DAI'];

// 自动代币检测
const payment = await client.payments.create({
  amount: '10.00',
  token: 'USDC', // 系统自动识别网络
});
```

### 微支付友好
```javascript
// 支持小数点后多位
const micropayment = await client.payments.create({
  amount: '0.001234', // 0.001234 USDC
  currency: 'USDC'
});
```

### HTTP 402集成
```javascript
// 基于标准HTTP状态码
const response = await fetch('/api/payment', {
  method: 'POST',
  headers: {
    'X-Payment-Required': '10.00 USDC'
  }
});

if (response.status === 402) {
  // 处理支付请求
  const paymentUrl = response.headers.get('Payment-URL');
  // 引导用户完成支付
}
```

## 🛠️ 开发工具

### CLI工具
```bash
# 安装CLI工具
npm install -g @x402/cli

# 初始化项目
x402 init my-payment-app

# 生成API密钥
x402 keys create

# 测试支付
x402 payment test --amount 10 --token USDC
```

### 调试工具
```javascript
// 启用调试模式
const client = new X402Client({
  apiKey: 'your-api-key',
  debug: true, // 启用详细日志
  logger: console // 自定义日志器
});

// 监听支付事件
client.on('payment.created', (payment) => {
  console.log('新支付创建:', payment.id);
});

client.on('payment.completed', (payment) => {
  console.log('支付完成:', payment.id);
});
```

### 测试工具
```javascript
// 沙盒环境测试
const testClient = new X402Client({
  apiKey: 'test-api-key',
  environment: 'testnet',
  network: 'ethereum-sepolia'
});

// 模拟支付
const mockPayment = await testClient.payments.mock({
  amount: '10.00',
  currency: 'USDC',
  delay: 3000 // 3秒后自动完成
});
```

## 📊 监控和分析

### 实时监控
```javascript
// 支付监控
client.monitor.payments((event) => {
  switch(event.type) {
    case 'created':
      console.log('支付创建:', event.payment.id);
      break;
    case 'confirmed':
      console.log('支付确认:', event.payment.id);
      break;
    case 'failed':
      console.log('支付失败:', event.payment.id, event.error);
      break;
  }
});

// 系统健康检查
const health = await client.health.check();
console.log('系统状态:', health.status);
```

### 性能分析
```javascript
// 性能指标
const metrics = await client.analytics.getMetrics({
  period: '24h',
  metrics: ['transactions', 'volume', 'success_rate']
});

console.log('交易量:', metrics.transactions);
console.log('成功率:', metrics.success_rate);
```

## 🔧 集成示例

### React集成
```jsx
import React, { useState, useEffect } from 'react';
import { X402Provider, useX402 } from '@x402/react';

function PaymentButton({ amount, description }) {
  const { createPayment, loading } = useX402();
  
  const handlePayment = async () => {
    try {
      const payment = await createPayment({
        amount,
        description,
        currency: 'USDC'
      });
      
      // 处理支付结果
      if (payment.status === 'completed') {
        alert('支付成功！');
      }
    } catch (error) {
      console.error('支付失败:', error);
    }
  };
  
  return (
    <button onClick={handlePayment} disabled={loading}>
      {loading ? '处理中...' : `支付 ${amount} USDC`}
    </button>
  );
}

function App() {
  return (
    <X402Provider apiKey="your-api-key">
      <PaymentButton amount="10.00" description="购买商品" />
    </X402Provider>
  );
}
```

### Vue集成
```vue
<template>
  <div>
    <button @click="handlePayment" :disabled="loading">
      {{ loading ? '处理中...' : `支付 ${amount} USDC` }}
    </button>
  </div>
</template>

<script>
import { useX402 } from '@x402/vue';

export default {
  setup() {
    const { createPayment, loading } = useX402();
    const amount = ref('10.00');
    
    const handlePayment = async () => {
      try {
        const payment = await createPayment({
          amount: amount.value,
          description: '购买商品',
          currency: 'USDC'
        });
        
        if (payment.status === 'completed') {
          alert('支付成功！');
        }
      } catch (error) {
        console.error('支付失败:', error);
      }
    };
    
    return {
      amount,
      loading,
      handlePayment
    };
  }
};
</script>
```

### Node.js后端集成
```javascript
import express from 'express';
import { X402Server } from '@x402/server';

const app = express();
const x402 = new X402Server({
  apiKey: 'your-server-api-key',
  webhookSecret: 'your-webhook-secret'
});

// 支付中间件
app.post('/api/premium-content', x402.middleware({
  amount: '1.00',
  currency: 'USDC'
}), (req, res) => {
  // 只有支付成功后才会执行到这里
  res.json({ content: '高级内容' });
});

// Webhook处理
app.post('/webhooks/x402', x402.webhook(), (req, res) => {
  const { type, data } = req.body;
  
  switch(type) {
    case 'payment.completed':
      console.log('支付完成:', data.paymentId);
      break;
    case 'payment.failed':
      console.log('支付失败:', data.paymentId);
      break;
  }
  
  res.status(200).send('OK');
});

app.listen(3000);
```

## 📈 最佳实践

### 错误处理
```javascript
try {
  const payment = await client.payments.create({
    amount: '10.00',
    currency: 'USDC'
  });
} catch (error) {
  switch(error.code) {
    case 'INSUFFICIENT_BALANCE':
      console.log('余额不足');
      break;
    case 'INVALID_RECIPIENT':
      console.log('收款地址无效');
      break;
    case 'NETWORK_ERROR':
      console.log('网络错误，请重试');
      break;
    default:
      console.log('未知错误:', error.message);
  }
}
```

### 性能优化
```javascript
// 使用连接池
const client = new X402Client({
  apiKey: 'your-api-key',
  connectionPool: {
    maxConnections: 10,
    keepAlive: true
  }
});

// 批量处理
const payments = await client.payments.batchCreate([
  { amount: '10.00', currency: 'USDC' },
  { amount: '20.00', currency: 'USDC' },
  { amount: '30.00', currency: 'USDC' }
]);
```

### 安全建议
```javascript
// 1. 使用环境变量存储API密钥
const apiKey = process.env.X402_API_KEY;

// 2. 验证Webhook签名
app.post('/webhook', verifySignature, (req, res) => {
  // 处理Webhook
});

// 3. 最小权限原则
const limitedClient = new X402Client({
  apiKey: 'limited-api-key',
  permissions: ['payments:create', 'payments:read']
});

// 4. 定期轮换API密钥
const newApiKey = await client.keys.rotate();
```

## 🆘 获取帮助

### 自助服务
- [常见问题FAQ](./faq.md) - 快速找到问题答案
- [错误代码参考](./error-codes.md) - 完整错误代码列表
- [API状态页面](https://status.x402.org) - 实时系统状态

### 社区支持
- [GitHub讨论区](https://github.com/x402/payment-sdk/discussions) - 社区问答
- [Discord社区](https://discord.gg/x402) - 实时聊天支持
- [Stack Overflow](https://stackoverflow.com/questions/tagged/x402) - 技术问答

### 官方支持
- [技术支持](mailto:support@x402.org) - 邮件技术支持
- [企业支持](mailto:enterprise@x402.org) - 企业客户支持
- [文档反馈](mailto:docs@x402.org) - 文档改进建议

## 📄 版本历史

### v2.1.0 (2025-10-28)
- ✨ 新增批量支付API
- ✨ 支持订阅支付功能
- ✨ 新增Go SDK
- 🔧 优化支付确认速度
- 🔧 改进错误处理机制

### v2.0.0 (2025-09-15)
- 🚀 全新API设计
- ✨ 支持多链网络
- ✨ 新增React和Vue SDK
- 🔧 性能优化50%
- 🔧 安全增强

### v1.5.0 (2025-08-01)
- ✨ Webhook支持
- ✨ 退款API
- 🔧 移动端优化
- 🔧 文档完善

---

*开始集成：[快速开始指南](./quick-start.md)*
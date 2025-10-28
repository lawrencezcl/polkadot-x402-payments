# X402支付系统用户指南

## 📋 指南概述

**文档版本**: v1.0  
**适用对象**: 最终用户、开发者、商家  
**创建日期**: 2025年10月28日  
**最后更新**: 2025年10月28日  

---

## 🚀 快速开始

### 什么是X402支付系统？

X402支付系统是一个基于区块链的跨链支付解决方案，支持多种主流区块链网络之间的无缝支付和资产转移。

### 主要特性
- ✅ **多链支持**: Ethereum、Polygon、BSC、Arbitrum、Polkadot
- ✅ **跨链桥接**: 支持不同区块链网络间的资产转移
- ✅ **低费用**: 优化的Gas费用，降低交易成本
- ✅ **快速确认**: 快速的交易确认机制
- ✅ **安全可靠**: 多重安全验证机制
- ✅ **用户友好**: 简单直观的用户界面

---

## 👤 个人用户指南

### 1. 账户注册和设置

#### 1.1 创建账户

**步骤1: 访问网站**
- 打开浏览器，访问 https://uxrjvlxmj642.space.minimaxi.com
- 点击右上角"注册"按钮

**步骤2: 填写注册信息**
```
邮箱地址: your-email@example.com
用户名: your-username
密码: **********
确认密码: **********
```

**步骤3: 验证邮箱**
- 检查邮箱收件箱
- 点击验证链接完成邮箱验证
- 返回网站登录

**步骤4: 设置个人资料**
- 完善个人信息
- 设置安全问题
- 绑定手机号码（可选）

#### 1.2 钱包连接

**支持的钱包**:
- MetaMask
- WalletConnect
- Coinbase Wallet
- Trust Wallet
- 硬件钱包（Ledger、Trezor）

**连接步骤**:
1. 点击"连接钱包"按钮
2. 选择钱包类型
3. 在钱包中确认连接
4. 验证连接成功

### 2. 支付操作指南

#### 2.1 创建支付

**步骤1: 进入支付页面**
- 登录账户后，点击"创建支付"
- 或直接访问 /payment 页面

**步骤2: 填写支付信息**
```
支付金额: 100.00
支付货币: USDT
收款方: 0x1234...5678
支付描述: 购买商品费用
```

**步骤3: 选择区块链网络**
- Ethereum（费用较高，确认快）
- Polygon（费用低，确认快）
- BSC（费用低，确认中等）

**步骤4: 确认支付**
- 检查支付信息
- 点击"确认支付"
- 在钱包中签名交易

#### 2.2 支付状态跟踪

**支付状态说明**:
- 🟡 **待确认**: 交易已提交，等待区块链确认
- 🟢 **已确认**: 交易已成功确认
- 🔴 **失败**: 交易失败，需要重新发起

**查看支付记录**:
1. 进入"我的支付"页面
2. 查看所有支付记录
3. 点击支付ID查看详细信息
4. 查看区块链交易详情

#### 2.3 跨链支付

**步骤1: 选择跨链支付**
- 在支付页面选择"跨链支付"
- 选择源链和目标链

**步骤2: 配置跨链参数**
```
源链: Ethereum
目标链: Polygon
支付金额: 100 USDT
跨链费用: 5 USDT
```

**步骤3: 执行跨链支付**
- 确认跨链信息
- 支付跨链费用
- 等待跨链完成（通常2-5分钟）

### 3. 账户管理

#### 3.1 查看账户余额

**查看各链余额**:
- Ethereum: 1,234.56 ETH
- Polygon: 5,678.90 MATIC
- BSC: 9,012.34 BNB

**余额更新**:
- 余额每30秒自动更新
- 可手动点击"刷新"按钮
- 支持多种代币显示

#### 3.2 交易历史

**查看交易记录**:
1. 进入"交易历史"页面
2. 选择时间范围
3. 筛选交易类型
4. 查看交易详情

**交易记录包含**:
- 交易时间
- 交易类型（转入/转出）
- 金额和币种
- 区块链网络
- 交易哈希
- 状态

#### 3.3 安全设置

**两步验证设置**:
1. 进入"安全设置"页面
2. 启用两步验证
3. 扫描二维码或输入密钥
4. 验证设置成功

**登录通知**:
- 启用登录通知
- 设置信任设备
- 查看登录历史

---

## 🏪 商家用户指南

### 1. 商家账户设置

#### 1.1 商家注册

**注册要求**:
- 有效的营业执照
- 税务登记证明
- 银行账户信息
- 商家简介

**注册流程**:
1. 选择"商家注册"
2. 填写商家信息
3. 上传资质文件
4. 等待审核（1-3个工作日）
5. 审核通过后激活账户

#### 1.2 支付接口配置

**获取API密钥**:
1. 进入"开发者设置"
2. 点击"生成API密钥"
3. 设置密钥权限
4. 保存密钥信息

**API密钥权限**:
- 支付创建
- 支付查询
- 退款处理
- 统计查看

### 2. 支付集成

#### 2.1 在线支付集成

**JavaScript集成示例**:
```html
<!DOCTYPE html>
<html>
<head>
    <title>商家支付页面</title>
    <script src="https://x402.example.com/js/sdk.js"></script>
</head>
<body>
    <div id="payment-form">
        <input type="number" id="amount" placeholder="支付金额">
        <select id="currency">
            <option value="USDT">USDT</option>
            <option value="ETH">ETH</option>
            <option value="USDC">USDC</option>
        </select>
        <button onclick="createPayment()">创建支付</button>
    </div>

    <script>
        async function createPayment() {
            const amount = document.getElementById('amount').value;
            const currency = document.getElementById('currency').value;
            
            const payment = await X402.createPayment({
                amount: amount,
                currency: currency,
                merchantId: 'your-merchant-id',
                callbackUrl: 'https://your-site.com/callback'
            });
            
            // 重定向到支付页面
            window.location.href = payment.paymentUrl;
        }
    </script>
</body>
</html>
```

#### 2.2 支付回调处理

**回调URL配置**:
```
https://your-site.com/payment/callback
```

**回调参数示例**:
```json
{
    "paymentId": "pay_123456789",
    "status": "completed",
    "amount": "100.00",
    "currency": "USDT",
    "transactionHash": "0xabcdef...",
    "timestamp": 1635724800
}
```

**PHP回调处理示例**:
```php
<?php
// 验证回调签名
$signature = $_POST['signature'];
$data = json_encode($_POST, JSON_UNESCAPED_SLASHES);
$expectedSignature = hash_hmac('sha256', $data, 'your-webhook-secret');

if (hash_equals($signature, $expectedSignature)) {
    // 处理支付成功
    $paymentId = $_POST['paymentId'];
    $status = $_POST['status'];
    
    if ($status === 'completed') {
        // 更新订单状态
        updateOrderStatus($paymentId, 'paid');
        
        // 发货或提供服务
        fulfillOrder($paymentId);
    }
    
    http_response_code(200);
} else {
    http_response_code(400);
}
?>
```

### 3. 订单管理

#### 3.1 订单查看

**订单列表**:
- 查看所有订单
- 按状态筛选
- 按时间排序
- 导出订单数据

**订单详情**:
- 订单基本信息
- 支付信息
- 客户信息
- 物流信息

#### 3.2 退款处理

**退款条件**:
- 支付完成后24小时内
- 商品未发货或服务未提供
- 客户主动申请退款

**退款流程**:
1. 进入"订单管理"
2. 选择需要退款的订单
3. 点击"申请退款"
4. 填写退款原因
5. 确认退款金额
6. 等待系统处理

### 4. 数据统计

#### 4.1 销售报表

**日销售报表**:
- 销售额
- 订单数量
- 平均订单价值
- 支付成功率

**月销售报表**:
- 月度销售趋势
- 热销商品
- 客户分析
- 渠道分析

#### 4.2 财务对账

**对账功能**:
- 自动对账
- 手动对账
- 差异分析
- 对账报告

**财务报表**:
- 收入明细
- 手续费统计
- 退款统计
- 净收入计算

---

## 👨‍💻 开发者指南

### 1. API接口文档

#### 1.1 基础信息

**API基础URL**: `https://api.x402.example.com/v1`

**认证方式**: API Key + 签名

**请求格式**: JSON

**响应格式**: JSON

#### 1.2 认证配置

**获取API密钥**:
```bash
curl -X POST https://api.x402.example.com/v1/auth/api-keys \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Production Key",
    "permissions": ["payments:create", "payments:read"]
  }'
```

**签名算法**:
```javascript
const crypto = require('crypto');

function generateSignature(data, secret) {
  const payload = JSON.stringify(data);
  const timestamp = Date.now().toString();
  const signature = crypto
    .createHmac('sha256', secret)
    .update(timestamp + payload)
    .digest('hex');
    
  return {
    timestamp,
    signature,
    payload
  };
}
```

#### 1.3 支付接口

**创建支付**:
```javascript
POST /v1/payments

{
  "amount": "100.00",
  "currency": "USDT",
  "merchant_id": "mer_123456",
  "order_id": "ord_789012",
  "description": "Order #12345",
  "callback_url": "https://your-site.com/callback",
  "success_url": "https://your-site.com/success",
  "cancel_url": "https://your-site.com/cancel",
  "metadata": {
    "customer_id": "cust_345678",
    "product_id": "prod_901234"
  }
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "payment_id": "pay_123456789",
    "payment_url": "https://pay.x402.example.com/pay/pay_123456789",
    "qr_code": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...",
    "amount": "100.00",
    "currency": "USDT",
    "expires_at": 1635728400,
    "status": "pending"
  }
}
```

**查询支付状态**:
```javascript
GET /v1/payments/{payment_id}

Response:
{
  "success": true,
  "data": {
    "payment_id": "pay_123456789",
    "status": "completed",
    "amount": "100.00",
    "currency": "USDT",
    "transaction_hash": "0xabcdef1234567890...",
    "blockchain_network": "ethereum",
    "confirmed_at": 1635725000,
    "fees": {
      "blockchain_fee": "2.50",
      "service_fee": "1.00"
    }
  }
}
```

#### 1.4 退款接口

**申请退款**:
```javascript
POST /v1/payments/{payment_id}/refund

{
  "amount": "100.00",
  "reason": "Customer requested refund",
  "metadata": {
    "refund_reason": "product_not_received"
  }
}
```

**查询退款状态**:
```javascript
GET /v1/refunds/{refund_id}

Response:
{
  "success": true,
  "data": {
    "refund_id": "ref_123456789",
    "payment_id": "pay_123456789",
    "amount": "100.00",
    "currency": "USDT",
    "status": "completed",
    "transaction_hash": "0x1234567890abcdef...",
    "processed_at": 1635728600
  }
}
```

### 2. SDK使用指南

#### 2.1 JavaScript SDK

**安装**:
```bash
npm install @x402/sdk
```

**初始化**:
```javascript
import { X402Client } from '@x402/sdk';

const client = new X402Client({
  apiKey: 'your-api-key',
  apiSecret: 'your-api-secret',
  environment: 'production' // or 'sandbox'
});
```

**创建支付**:
```javascript
async function createPayment() {
  try {
    const payment = await client.payments.create({
      amount: '100.00',
      currency: 'USDT',
      merchantId: 'mer_123456',
      description: 'Test payment',
      callbackUrl: 'https://your-site.com/callback'
    });
    
    console.log('Payment created:', payment);
    return payment;
  } catch (error) {
    console.error('Payment creation failed:', error);
  }
}
```

#### 2.2 Python SDK

**安装**:
```bash
pip install x402-python-sdk
```

**使用示例**:
```python
from x402 import X402Client

client = X402Client(
    api_key='your-api-key',
    api_secret='your-api-secret',
    environment='production'
)

# 创建支付
payment = client.payments.create(
    amount='100.00',
    currency='USDT',
    merchant_id='mer_123456',
    description='Test payment'
)

print(f"Payment URL: {payment['payment_url']}")
```

#### 2.3 PHP SDK

**安装**:
```bash
composer require x402/php-sdk
```

**使用示例**:
```php
<?php
use X402\Client;

$client = new Client([
    'api_key' => 'your-api-key',
    'api_secret' => 'your-api-secret',
    'environment' => 'production'
]);

// 创建支付
$payment = $client->payments->create([
    'amount' => '100.00',
    'currency' => 'USDT',
    'merchant_id' => 'mer_123456',
    'description' => 'Test payment'
]);

echo "Payment URL: " . $payment['payment_url'];
?>
```

### 3. Webhook配置

#### 3.1 Webhook设置

**配置Webhook URL**:
```javascript
POST /v1/webhooks

{
  "url": "https://your-site.com/webhook",
  "events": [
    "payment.completed",
    "payment.failed",
    "refund.completed"
  ],
  "secret": "your-webhook-secret"
}
```

#### 3.2 Webhook事件

**支付完成事件**:
```json
{
  "event": "payment.completed",
  "timestamp": 1635725000,
  "data": {
    "payment_id": "pay_123456789",
    "status": "completed",
    "amount": "100.00",
    "currency": "USDT",
    "transaction_hash": "0xabcdef...",
    "merchant_id": "mer_123456",
    "order_id": "ord_789012"
  }
}
```

**支付失败事件**:
```json
{
  "event": "payment.failed",
  "timestamp": 1635724800,
  "data": {
    "payment_id": "pay_123456789",
    "status": "failed",
    "amount": "100.00",
    "currency": "USDT",
    "failure_reason": "insufficient_funds",
    "merchant_id": "mer_123456"
  }
}
```

#### 3.3 Webhook验证

**验证签名**:
```javascript
const crypto = require('crypto');

function verifyWebhook(payload, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload, 'utf8')
    .digest('hex');
    
  return crypto.timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(expectedSignature, 'hex')
  );
}

// 使用示例
app.post('/webhook', (req, res) => {
  const signature = req.headers['x-x402-signature'];
  const payload = JSON.stringify(req.body);
  
  if (verifyWebhook(payload, signature, 'your-webhook-secret')) {
    // 处理事件
    handleEvent(req.body);
    res.status(200).send('OK');
  } else {
    res.status(400).send('Invalid signature');
  }
});
```

---

## 🔧 故障排除

### 常见问题

#### 1. 钱包连接问题

**问题**: 无法连接MetaMask钱包

**解决方案**:
1. 确认MetaMask已安装并解锁
2. 检查网络连接是否正常
3. 尝试刷新页面后重新连接
4. 清除浏览器缓存后重试

**问题**: 钱包连接后余额显示为0

**解决方案**:
1. 确认选择的区块链网络正确
2. 检查钱包是否切换到对应网络
3. 手动刷新余额数据
4. 确认代币合约地址正确

#### 2. 支付问题

**问题**: 支付创建失败

**可能原因**:
- 网络连接问题
- 账户余额不足
- API密钥配置错误
- 请求参数格式错误

**解决方案**:
1. 检查网络连接
2. 确认账户余额充足
3. 验证API密钥权限
4. 检查请求参数格式

**问题**: 支付超时

**解决方案**:
1. 等待更长时间让交易确认
2. 检查区块链网络拥堵情况
3. 尝试增加Gas费用
4. 联系客服寻求帮助

#### 3. 跨链问题

**问题**: 跨链转账失败

**可能原因**:
- 源链余额不足
- 目标链不支持该代币
- 跨链桥维护中
- 网络拥堵

**解决方案**:
1. 确认源链余额充足
2. 检查目标链是否支持该代币
3. 查看跨链桥状态
4. 稍后重试

### 错误代码说明

| 错误代码 | 说明 | 解决方案 |
|---------|------|----------|
| INSUFFICIENT_FUNDS | 余额不足 | 充值或使用其他账户 |
| INVALID_ADDRESS | 地址格式错误 | 检查收款地址格式 |
| NETWORK_ERROR | 网络连接错误 | 检查网络连接 |
| TIMEOUT | 请求超时 | 稍后重试 |
| UNAUTHORIZED | 认证失败 | 检查API密钥 |
| RATE_LIMITED | 请求频率过高 | 降低请求频率 |

### 技术支持

#### 联系方式
- **技术支持邮箱**: support@x402.example.com
- **开发者论坛**: https://forum.x402.example.com
- **文档中心**: https://docs.x402.example.com
- **状态页面**: https://status.x402.example.com

#### 支持时间
- **工作时间**: 周一至周五 9:00-18:00 (UTC+8)
- **紧急支持**: 7x24小时
- **响应时间**: 
  - 紧急问题: 1小时内
  - 一般问题: 4小时内
  - 功能咨询: 1个工作日

---

## 📚 最佳实践

### 安全最佳实践

#### 1. API密钥安全
- 定期轮换API密钥
- 使用环境变量存储密钥
- 限制API密钥权限
- 监控API使用情况

#### 2. 签名验证
- 始终验证Webhook签名
- 使用HTTPS传输敏感数据
- 实施请求频率限制
- 记录所有API调用

#### 3. 错误处理
- 实施重试机制
- 记录错误日志
- 监控失败率
- 准备应急预案

### 性能最佳实践

#### 1. 缓存策略
- 缓存支付状态
- 使用CDN加速
- 实施本地缓存
- 定期清理缓存

#### 2. 批量处理
- 批量查询支付状态
- 批量处理退款
- 批量生成报表
- 避免单次请求过多数据

#### 3. 监控告警
- 监控支付成功率
- 设置响应时间告警
- 监控错误率
- 设置系统可用性告警

### 用户体验最佳实践

#### 1. 界面设计
- 提供清晰的支付流程
- 显示支付进度
- 提供错误提示
- 支持移动端适配

#### 2. 反馈机制
- 及时反馈支付状态
- 提供交易详情
- 支持客服联系
- 收集用户反馈

#### 3. 多语言支持
- 支持多种语言
- 本地化货币显示
- 适配当地法规
- 提供文化适应性

---

## 📞 联系信息

### 客服支持
- **邮箱**: support@x402.example.com
- **电话**: +86-xxx-xxxx-xxxx
- **在线客服**: https://x402.example.com/chat
- **工作时间**: 周一至周五 9:00-18:00

### 开发者支持
- **文档**: https://docs.x402.example.com
- **GitHub**: https://github.com/x402/payment-system
- **论坛**: https://forum.x402.example.com
- **API状态**: https://status.x402.example.com

### 商务合作
- **邮箱**: business@x402.example.com
- **电话**: +86-xxx-xxxx-xxxx
- **地址**: 中国上海市浦东新区

---

**文档版本**: v1.0  
**最后更新**: 2025年10月28日  
**下次审查**: 2025年11月28日  

---

*本用户指南将持续更新以反映系统的新功能和优化。如有疑问或建议，请联系我们的技术支持团队。*
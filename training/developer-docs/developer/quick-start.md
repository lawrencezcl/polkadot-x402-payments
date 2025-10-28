# 快速开始指南

欢迎使用X402支付系统！本指南将帮助您在5分钟内完成基本的支付集成。

## 📋 前置要求

- Node.js 16+ 或 Python 3.8+
- 有效的API密钥
- 支持的钱包（如MetaMask）
- 测试网络账户（推荐Base Sepolia）

## 🚀 步骤1：安装SDK

### JavaScript/Node.js

```bash
npm install @x402/sdk
# 或
yarn add @x402/sdk
```

### Python

```bash
pip install x402-sdk
```

## 🔑 步骤2：获取API密钥

1. 登录[X402开发者控制台](https://console.x402.org)
2. 进入"开发者工具"页面
3. 点击"创建密钥"按钮
4. 复制生成的API密钥

## 💳 步骤3：创建第一个支付

### JavaScript示例

```javascript
import { PaymentClient } from '@x402/sdk';

// 初始化客户端
const client = new PaymentClient({
  apiKey: 'your_api_key_here',
  network: 'base-sepolia', // 测试网络
  environment: 'testnet'
});

// 创建支付
async function createPayment() {
  try {
    const payment = await client.createPayment({
      amount: 0.001, // 支付金额
      asset: 'USDC', // 资产类型
      description: 'API调用费用',
      metadata: {
        user_id: '12345',
        service: 'premium_api'
      }
    });

    console.log('支付创建成功:', payment);
    
    // 处理支付响应
    if (payment.status === 'pending') {
      // 引导用户完成支付
      await handlePayment(payment);
    }
  } catch (error) {
    console.error('支付创建失败:', error);
  }
}

createPayment();
```

### Python示例

```python
from x402 import PaymentClient
import asyncio

# 初始化客户端
client = PaymentClient(
    api_key='your_api_key_here',
    network='base-sepolia',
    environment='testnet'
)

async def create_payment():
    try:
        payment = await client.create_payment(
            amount=0.001,
            asset='USDC',
            description='API调用费用',
            metadata={
                'user_id': '12345',
                'service': 'premium_api'
            }
        )
        
        print(f"支付创建成功: {payment}")
        
        if payment['status'] == 'pending':
            await handle_payment(payment)
            
    except Exception as error:
        print(f"支付创建失败: {error}")

asyncio.run(create_payment())
```

## 🔐 步骤4：处理支付响应

X402支付系统会返回HTTP 402状态码和支付要约。客户端需要解析这个响应并生成支付载荷。

### 前端处理示例

```javascript
async function makeApiRequest(url, options = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': 'your_api_key',
        ...options.headers
      }
    });

    if (response.status === 402) {
      // 解析支付要约
      const paymentOffer = await response.json();
      
      // 创建支付载荷
      const paymentPayload = await createPaymentPayload(paymentOffer);
      
      // 重新请求并包含支付载荷
      const paymentResponse = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': 'your_api_key',
          'X-PAYMENT': JSON.stringify(paymentPayload),
          ...options.headers
        }
      });

      return paymentResponse;
    }

    return response;
  } catch (error) {
    console.error('请求失败:', error);
    throw error;
  }
}

async function createPaymentPayload(paymentOffer) {
  // 这里应该集成钱包签名逻辑
  // 示例使用ethers.js
  const { ethers } = require('ethers');
  
  const provider = new ethers.providers.Web3Provider(window.ethereum);
  const signer = provider.getSigner();
  
  const message = {
    amount: paymentOffer.amount,
    asset: paymentOffer.asset,
    network: paymentOffer.network,
    payee: paymentOffer.payee_address,
    validAfter: Math.floor(Date.now() / 1000),
    validBefore: Math.floor(Date.now() / 1000) + 300, // 5分钟有效期
    nonce: generateNonce()
  };
  
  const signature = await signer.signMessage(JSON.stringify(message));
  
  return {
    ...message,
    signature,
    scheme: 'TransferWithAuthorization'
  };
}

function generateNonce() {
  return '0x' + Math.random().toString(16).substr(2, 64);
}
```

## 📊 步骤5：查询交易状态

```javascript
// 查询支付状态
async function checkPaymentStatus(paymentId) {
  try {
    const status = await client.getPaymentStatus(paymentId);
    console.log('支付状态:', status);
    
    switch (status.status) {
      case 'completed':
        console.log('支付成功完成');
        break;
      case 'failed':
        console.log('支付失败:', status.error);
        break;
      case 'pending':
        console.log('支付处理中...');
        break;
    }
    
    return status;
  } catch (error) {
    console.error('查询支付状态失败:', error);
  }
}
```

## 🔄 步骤6：集成到现有应用

### Express.js中间件示例

```javascript
const express = require('express');
const { PaymentClient } = require('@x402/sdk');

const app = express();
const paymentClient = new PaymentClient({
  apiKey: process.env.X402_API_KEY,
  network: 'base-sepolia'
});

// X402支付中间件
function requirePayment(amount, asset = 'USDC') {
  return async (req, res, next) => {
    try {
      // 检查是否已有有效的支付
      const existingPayment = await paymentClient.getActivePayment(
        req.ip, 
        req.path
      );
      
      if (existingPayment && existingPayment.status === 'completed') {
        return next();
      }
      
      // 创建新的支付要约
      const paymentOffer = await paymentClient.createPaymentOffer({
        amount,
        asset,
        payer: req.ip,
        path: req.path,
        method: req.method
      });
      
      // 返回402状态码和支付要约
      res.status(402).json({
        error: 'Payment Required',
        payment_offer: paymentOffer,
        message: '此资源需要支付才能访问'
      });
      
    } catch (error) {
      console.error('支付检查失败:', error);
      res.status(500).json({ error: 'Internal Server Error' });
    }
  };
}

// 使用示例
app.get('/api/premium-data', 
  requirePayment(0.001, 'USDC'),
  (req, res) => {
    res.json({ data: 'Premium content here' });
  }
);
```

### Flask中间件示例

```python
from flask import request, jsonify
from x402 import PaymentClient
import functools

payment_client = PaymentClient(
    api_key=os.getenv('X402_API_KEY'),
    network='base-sepolia'
)

def require_payment(amount, asset='USDC'):
    def decorator(f):
        @functools.wraps(f)
        def decorated_function(*args, **kwargs):
            try:
                # 检查现有支付
                existing_payment = payment_client.get_active_payment(
                    request.remote_addr,
                    request.path
                )
                
                if existing_payment and existing_payment['status'] == 'completed':
                    return f(*args, **kwargs)
                
                # 创建支付要约
                payment_offer = payment_client.create_payment_offer({
                    'amount': amount,
                    'asset': asset,
                    'payer': request.remote_addr,
                    'path': request.path,
                    'method': request.method
                })
                
                return jsonify({
                    'error': 'Payment Required',
                    'payment_offer': payment_offer,
                    'message': '此资源需要支付才能访问'
                }), 402
                
            except Exception as e:
                print(f'支付检查失败: {e}')
                return jsonify({'error': 'Internal Server Error'}), 500
                
        return decorated_function
    return decorator

# 使用示例
@app.route('/api/premium-data')
@require_payment(0.001, 'USDC')
def premium_data():
    return jsonify({'data': 'Premium content here'})
```

## 🧪 测试支付

### 使用测试网络

```javascript
// 配置测试网络
const client = new PaymentClient({
  apiKey: 'your_test_api_key',
  network: 'base-sepolia', // Base测试网络
  environment: 'testnet',
  facilitatorUrl: 'https://facilitator-test.x402.org'
});

// 测试支付
async function testPayment() {
  const payment = await client.createTestPayment({
    amount: 0.001,
    asset: 'USDC',
    testMode: true // 启用测试模式
  });
  
  console.log('测试支付创建:', payment);
}
```

## ✅ 验证集成

完成集成后，请验证以下功能：

1. **支付创建** - 能够成功创建支付请求
2. **支付处理** - 能够正确处理402响应
3. **签名验证** - 签名能够被正确验证
4. **状态查询** - 能够查询支付状态
5. **错误处理** - 错误情况得到正确处理

## 🔗 下一步

- 查看[完整API文档](./api-reference.md)
- 了解[安全最佳实践](./security.md)
- 配置[Webhooks](./endpoints/webhooks.md)
- 查看[代码示例](./examples/)

## ❓ 需要帮助？

- 查看[故障排除手册](./troubleshooting.md)
- 阅读[常见问题解答](./faq.md)
- 联系技术支持

---

恭喜！您已经成功集成了X402支付系统。现在您可以接受来自全球用户的链上支付了！
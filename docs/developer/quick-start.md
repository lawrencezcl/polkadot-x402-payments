# 快速开始指南

欢迎使用X402支付系统！本指南将帮助您在5分钟内完成基本的支付集成。

## 📋 前置要求

- Node.js 16+ 或 Python 3.8+
- 有效的API密钥
- 支持的钱包（如MetaMask、WalletConnect）
- 测试网络账户（推荐Base Sepolia）
- 基本的区块链知识

## 🚀 步骤1：安装SDK

### JavaScript/Node.js

```bash
npm install @x402/sdk
# 或
yarn add @x402/sdk
# 或
pnpm add @x402/sdk
```

### Python

```bash
pip install x402-sdk
```

### 其他语言支持
- Go: `go get github.com/x402/go-sdk`
- Rust: `cargo add x402-sdk`
- PHP: `composer require x402/php-sdk`

### SDK特性

- **完整的TypeScript支持**：提供完整的类型定义
- **Promise/Async支持**：支持现代JavaScript异步编程
- **错误处理**：内置错误处理和重试机制
- **自动重试**：网络错误自动重试
- **类型安全**：完整的类型检查
- **多网络支持**：支持多个区块链网络
- **钱包集成**：支持多种钱包连接方式

## 🔑 步骤2：获取API密钥

### 方法1：使用开发者控制台（推荐）

1. 访问 [X402开发者控制台](https://console.x402.org)
2. 注册开发者账户（如果尚未注册）
3. 进入"开发者工具"页面
4. 点击"创建密钥"按钮
5. 选择密钥类型：
   - **测试密钥**: 用于开发和测试
   - **生产密钥**: 用于正式环境
6. 设置密钥权限：
   - **只读**: 只能查询数据
   - **读写**: 可以创建和管理支付
   - **管理**: 完整管理权限
7. 复制生成的API密钥（妥善保管）

### 方法2：使用API创建密钥

您也可以通过API直接创建密钥：

```bash
curl -X POST https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/api-key-manager \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your_existing_api_key" \
  -d '{
    "action": "create_key",
    "user_id": "your_user_id",
    "key_name": "My New API Key",
    "permissions": {
      "read": true,
      "write": true,
      "admin": false,
      "endpoints": {
        "payments": true,
        "transactions": true
      }
    },
    "expires_in_days": 30
  }'
```

### 测试密钥获取

为了方便测试，您可以使用以下测试密钥：

```javascript
// 测试环境API密钥（仅用于测试）
const TEST_API_KEY = 'sk_test_1234567890abcdef1234567890abcdef';
```

**注意**: 测试密钥仅用于开发和测试环境，不要在生产环境中使用。

### 密钥管理最佳实践
- 为不同环境使用不同密钥
- 定期轮换API密钥（建议每30天）
- 限制密钥权限范围，遵循最小权限原则
- 不要在前端代码中暴露密钥
- 使用环境变量存储密钥
- 监控API密钥使用情况
- 及时撤销不再使用的密钥

### API密钥格式说明

- **格式**: `sk_[32位十六进制字符串]`
- **示例**: `sk_e37e4102695c4b74af93a41fb3978231`
- **长度**: 35个字符（sk_ + 32位十六进制）
- **有效期**: 默认30天，可自定义
- **权限**: 支持细粒度权限控制

## 💳 步骤3：创建第一个支付

### JavaScript示例

```javascript
import { PaymentClient } from '@x402/sdk';

// 初始化客户端
const client = new PaymentClient({
  apiKey: 'sk_e37e4102695c4b74af93a41fb3978231', // 您的API密钥
  network: 'base-sepolia', // 测试网络
  environment: 'testnet',
  facilitatorUrl: 'https://facilitator-test.x402.org',
  timeout: 30000 // 30秒超时
});

// 创建支付
async function createPayment() {
  try {
    // 直接调用API
    const response = await fetch('https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': 'sk_e37e4102695c4b74af93a41fb3978231'
      },
      body: JSON.stringify({
        action: 'create_payment',
        user_id: '550e8400-e29b-41d4-a716-446655440000',
        amount: 0.001,
        currency: 'USD',
        asset: 'USDC',
        network: 'base-sepolia',
        description: 'API调用费用',
        metadata: {
          user_id: '12345',
          service: 'premium_api',
          plan: 'enterprise'
        },
        timeout: 300
      })
    });

    const result = await response.json();
    
    if (result.success) {
      console.log('支付创建成功:', result.data);
      
      // 处理支付响应
      if (result.data.status === 'pending') {
        await handlePayment(result.data);
      }
    } else {
      console.error('支付创建失败:', result.error);
    }
  } catch (error) {
    console.error('支付创建失败:', error);
  }
}

createPayment();
```

### Python示例

```python
import asyncio
import aiohttp

# API配置
API_KEY = 'sk_e37e4102695c4b74af93a41fb3978231'
BASE_URL = 'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1'

async def create_payment():
    async with aiohttp.ClientSession() as session:
        try:
            payload = {
                'action': 'create_payment',
                'user_id': '550e8400-e29b-41d4-a716-446655440000',
                'amount': 0.001,
                'currency': 'USD',
                'asset': 'USDC',
                'network': 'base-sepolia',
                'description': 'API调用费用',
                'metadata': {
                    'user_id': '12345',
                    'service': 'premium_api',
                    'plan': 'enterprise'
                },
                'timeout': 300
            }
            
            async with session.post(
                f'{BASE_URL}/payment-processor',
                headers={
                    'Content-Type': 'application/json',
                    'X-API-Key': API_KEY
                },
                json=payload
            ) as response:
                result = await response.json()
                
                if result['success']:
                    print(f"支付创建成功: {result['data']}")
                    
                    if result['data']['status'] == 'pending':
                        await handle_payment(result['data'])
                else:
                    print(f"支付创建失败: {result['error']}")
                    
        except Exception as error:
            print(f"支付创建失败: {error}")

async def handle_payment(payment_data):
    """处理支付逻辑"""
    print(f"处理支付: {payment_data['payment_id']}")
    # 这里可以添加支付处理逻辑

# 运行示例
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
  // 使用ethers.js集成钱包签名
  const { ethers } = require('ethers');
  
  const provider = new ethers.providers.Web3Provider(window.ethereum);
  await provider.send("eth_requestAccounts", []);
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

### Web3Modal集成示例

```javascript
import Web3Modal from "web3modal";
import { ethers } from "ethers";

const web3Modal = new Web3Modal({
  cacheProvider: true,
  providerOptions: {
    walletconnect: {
      package: WalletConnectProvider,
      options: {
        infuraId: "your_infura_id"
      }
    }
  }
});

async function connectWallet() {
  const provider = await web3Modal.connect();
  const ethersProvider = new ethers.providers.Web3Provider(provider);
  const signer = ethersProvider.getSigner();
  return signer;
}

async function signPayment(paymentOffer) {
  const signer = await connectWallet();
  
  const message = {
    amount: paymentOffer.amount,
    asset: paymentOffer.asset,
    network: paymentOffer.network,
    payee: paymentOffer.payee_address,
    validAfter: Math.floor(Date.now() / 1000),
    validBefore: Math.floor(Date.now() / 1000) + 300,
    nonce: generateNonce()
  };
  
  const signature = await signer.signMessage(JSON.stringify(message));
  
  return {
    ...message,
    signature,
    scheme: 'TransferWithAuthorization'
  };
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
        // 激活用户权限或提供访问
        break;
      case 'failed':
        console.log('支付失败:', status.error);
        // 显示错误信息给用户
        break;
      case 'pending':
        console.log('支付处理中...');
        // 显示等待界面
        break;
      case 'expired':
        console.log('支付已过期');
        // 提示用户重新支付
        break;
    }
    
    return status;
  } catch (error) {
    console.error('查询支付状态失败:', error);
  }
}

// 监听支付状态变化
async function monitorPayment(paymentId) {
  const interval = setInterval(async () => {
    const status = await checkPaymentStatus(paymentId);
    
    if (['completed', 'failed', 'expired'].includes(status.status)) {
      clearInterval(interval);
    }
  }, 5000); // 每5秒检查一次
  
  // 30秒后停止监听
  setTimeout(() => clearInterval(interval), 30000);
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
        req.path,
        req.method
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
        method: req.method,
        userAgent: req.get('User-Agent')
      });
      
      // 返回402状态码和支付要约
      res.status(402).json({
        error: 'Payment Required',
        payment_offer: paymentOffer,
        message: '此资源需要支付才能访问',
        docs: 'https://docs.x402.org/payment-guide'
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
    res.json({ 
      data: 'Premium content here',
      message: '支付验证成功'
    });
  }
);

// 处理支付载荷的路由
app.post('/api/payment/callback', async (req, res) => {
  try {
    const paymentPayload = req.headers['x-payment'];
    
    // 验证支付载荷
    const result = await paymentClient.verifyPayment(paymentPayload);
    
    if (result.valid) {
      res.json({ success: true, message: '支付验证成功' });
    } else {
      res.status(400).json({ success: false, message: '支付验证失败' });
    }
  } catch (error) {
    console.error('支付验证失败:', error);
    res.status(500).json({ error: 'Payment verification failed' });
  }
});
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
                    request.path,
                    request.method
                )
                
                if existing_payment and existing_payment['status'] == 'completed':
                    return f(*args, **kwargs)
                
                # 创建支付要约
                payment_offer = payment_client.create_payment_offer({
                    'amount': amount,
                    'asset': asset,
                    'payer': request.remote_addr,
                    'path': request.path,
                    'method': request.method,
                    'user_agent': request.headers.get('User-Agent')
                })
                
                return jsonify({
                    'error': 'Payment Required',
                    'payment_offer': payment_offer,
                    'message': '此资源需要支付才能访问',
                    'docs': 'https://docs.x402.org/payment-guide'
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

# 处理支付载荷的路由
@app.route('/api/payment/callback', methods=['POST'])
def payment_callback():
    try:
        payment_payload = request.headers.get('X-PAYMENT')
        
        # 验证支付载荷
        result = payment_client.verify_payment(payment_payload)
        
        if result['valid']:
            return jsonify({'success': True, 'message': '支付验证成功'})
        else:
            return jsonify({'success': False, 'message': '支付验证失败'}), 400
            
    except Exception as e:
        print(f'支付验证失败: {e}')
        return jsonify({'error': 'Payment verification failed'}), 500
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

// 获取测试代币
async function getTestTokens() {
  const faucet = await client.getTestFaucet({
    network: 'base-sepolia',
    asset: 'USDC'
  });
  
  console.log('测试代币获取:', faucet);
}
```

### 测试场景

```javascript
// 测试各种支付场景
async function runPaymentTests() {
  console.log('=== X402支付测试 ===');
  
  // 测试1: 正常支付
  try {
    const payment1 = await client.createPayment({
      amount: 0.001,
      asset: 'USDC',
      description: '测试支付1'
    });
    console.log('✅ 正常支付测试通过');
  } catch (error) {
    console.log('❌ 正常支付测试失败:', error.message);
  }
  
  // 测试2: 无效金额
  try {
    const payment2 = await client.createPayment({
      amount: -0.001,
      asset: 'USDC'
    });
    console.log('❌ 无效金额测试失败（应该报错）');
  } catch (error) {
    console.log('✅ 无效金额测试通过:', error.message);
  }
  
  // 测试3: 不支持的资产
  try {
    const payment3 = await client.createPayment({
      amount: 0.001,
      asset: 'INVALID_TOKEN'
    });
    console.log('❌ 不支持资产测试失败（应该报错）');
  } catch (error) {
    console.log('✅ 不支持资产测试通过:', error.message);
  }
}
```

## ✅ 验证集成

完成集成后，请验证以下功能：

1. **支付创建** - 能够成功创建支付请求
2. **支付处理** - 能够正确处理402响应
3. **签名验证** - 签名能够被正确验证
4. **状态查询** - 能够查询支付状态
5. **错误处理** - 错误情况得到正确处理
6. **Webhooks** - 能够接收和处理Webhook通知
7. **安全性** - API密钥安全存储和使用

### 集成检查清单

```javascript
const integrationChecklist = {
  // 基础功能
  paymentCreation: false,
  paymentProcessing: false,
  signatureVerification: false,
  statusQuery: false,
  errorHandling: false,
  
  // 高级功能
  webhooks: false,
  batchPayments: false,
  scheduledPayments: false,
  refunds: false,
  
  // 安全功能
  apiKeySecurity: false,
  inputValidation: false,
  rateLimiting: false,
  auditLogging: false
};
```

## 🔗 下一步

- 查看[完整API文档](./api-reference.md)
- 了解[安全最佳实践](./security.md)
- 配置[Webhooks](./endpoints/webhooks.md)
- 查看[代码示例](./examples/)
- 阅读[故障排除手册](./troubleshooting.md)

## ❓ 需要帮助？

- 查看[故障排除手册](./troubleshooting.md)
- 阅读[常见问题解答](./faq.md)
- 联系技术支持：dev-support@x402.org
- 加入开发者社区：https://discord.gg/x402

## 📚 学习资源

- [X402技术规范](https://github.com/coinbase/x402)
- [以太坊开发者文档](https://ethereum.org/developers/)
- [Web3.js教程](https://web3js.readthedocs.io/)
- [ethers.js文档](https://docs.ethers.org/)

---

恭喜！您已经成功集成了X402支付系统。现在您可以接受来自全球用户的链上支付了！
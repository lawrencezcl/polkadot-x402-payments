# JavaScript/Node.js 集成示例

本文档提供了完整的JavaScript/Node.js集成X402支付系统的代码示例。

## 📦 安装和配置

### 安装依赖

```bash
npm install @x402/sdk ethers web3 @types/node
```

### 基础配置

```javascript
const { PaymentClient } = require('@x402/sdk');
const { ethers } = require('ethers');

// 配置
const config = {
  apiKey: process.env.X402_API_KEY,
  network: 'base-sepolia', // 或 'base-mainnet'
  environment: 'testnet', // 或 'production'
  facilitatorUrl: 'https://facilitator-test.x402.org',
  timeout: 30000
};

// 初始化客户端
const client = new PaymentClient(config);
```

## 💳 支付创建示例

### 基础支付创建

```javascript
async function createBasicPayment() {
  try {
    const payment = await client.createPayment({
      amount: 0.001, // 0.001 USDC
      asset: 'USDC',
      description: 'API调用费用',
      metadata: {
        user_id: '12345',
        service: 'premium_api',
        endpoint: '/api/v1/data'
      }
    });

    console.log('支付创建成功:', payment);
    return payment;
  } catch (error) {
    console.error('支付创建失败:', error);
    throw error;
  }
}
```

### 高级支付创建

```javascript
async function createAdvancedPayment() {
  try {
    const payment = await client.createPayment({
      amount: 0.001,
      asset: 'USDC',
      network: 'base-sepolia',
      description: '高级API调用费用',
      metadata: {
        user_id: '12345',
        service: 'premium_api',
        endpoint: '/api/v1/premium-data',
        user_agent: 'MyApp/1.0',
        ip_address: '192.168.1.1'
      },
      payment_method: 'immediate', // 或 'delayed'
      timeout: 60, // 60秒超时
      callback_url: 'https://your-app.com/webhooks/payment',
      customer_id: 'cust_67890',
      invoice_id: 'inv_abc123',
      reference_id: 'ref_xyz789'
    });

    console.log('高级支付创建成功:', payment);
    return payment;
  } catch (error) {
    console.error('高级支付创建失败:', error);
    throw error;
  }
}
```

## 🔐 钱包签名集成

### MetaMask集成

```javascript
class WalletSigner {
  constructor() {
    this.provider = null;
    this.signer = null;
  }

  async connect() {
    if (typeof window.ethereum !== 'undefined') {
      try {
        // 请求用户连接钱包
        await window.ethereum.request({ 
          method: 'eth_requestAccounts' 
        });
        
        this.provider = new ethers.providers.Web3Provider(window.ethereum);
        this.signer = this.provider.getSigner();
        
        console.log('钱包连接成功');
        return true;
      } catch (error) {
        console.error('钱包连接失败:', error);
        return false;
      }
    } else {
      console.error('未检测到MetaMask');
      return false;
    }
  }

  async signPayment(paymentOffer) {
    if (!this.signer) {
      throw new Error('钱包未连接');
    }

    try {
      // 构造签名消息
      const message = {
        amount: paymentOffer.amount,
        asset: paymentOffer.asset,
        network: paymentOffer.network,
        payee: paymentOffer.payee,
        validAfter: paymentOffer.valid_after,
        validBefore: paymentOffer.valid_before,
        nonce: paymentOffer.nonce,
        chainId: paymentOffer.chain_id
      };

      // 转换为字符串进行签名
      const messageString = JSON.stringify(message);
      
      // 用户签名
      const signature = await this.signer.signMessage(messageString);
      
      console.log('签名成功:', signature);
      return signature;
    } catch (error) {
      console.error('签名失败:', error);
      throw error;
    }
  }

  async getAddress() {
    if (!this.signer) {
      throw new Error('钱包未连接');
    }
    return await this.signer.getAddress();
  }

  async getBalance() {
    if (!this.provider) {
      throw new Error('钱包未连接');
    }
    
    const address = await this.getAddress();
    const balance = await this.provider.getBalance(address);
    
    return ethers.utils.formatEther(balance);
  }
}

// 使用示例
const wallet = new WalletSigner();

// 在前端组件中
async function handlePayment() {
  try {
    // 连接钱包
    await wallet.connect();
    
    // 创建支付
    const payment = await createBasicPayment();
    
    // 签名支付
    const signature = await wallet.signPayment(payment.payment_offer);
    
    // 提交签名后的支付
    const result = await client.confirmPayment(payment.payment_id, signature);
    
    console.log('支付完成:', result);
  } catch (error) {
    console.error('支付失败:', error);
  }
}
```

### WalletConnect集成

```javascript
const WalletConnectProvider = require('@walletconnect/web3-provider');

class WalletConnectSigner {
  constructor() {
    this.provider = null;
    this.signer = null;
    this.wcProvider = null;
  }

  async connect() {
    try {
      // 创建WalletConnect提供者
      this.wcProvider = new WalletConnectProvider({
        infuraId: 'your_infura_id', // 或其他RPC提供商ID
        qrcodeModalOptions: {
          mobileLinks: ['rainbow', 'metamask', 'trust']
        }
      });

      // 启用会话
      await this.wcProvider.enable();
      
      this.provider = new ethers.providers.Web3Provider(this.wcProvider);
      this.signer = this.provider.getSigner();
      
      console.log('WalletConnect连接成功');
      return true;
    } catch (error) {
      console.error('WalletConnect连接失败:', error);
      return false;
    }
  }

  async signPayment(paymentOffer) {
    if (!this.signer) {
      throw new Error('WalletConnect未连接');
    }

    try {
      const message = {
        amount: paymentOffer.amount,
        asset: paymentOffer.asset,
        network: paymentOffer.network,
        payee: paymentOffer.payee,
        validAfter: paymentOffer.valid_after,
        validBefore: paymentOffer.valid_before,
        nonce: paymentOffer.nonce,
        chainId: paymentOffer.chain_id
      };

      const messageString = JSON.stringify(message);
      const signature = await this.signer.signMessage(messageString);
      
      console.log('WalletConnect签名成功:', signature);
      return signature;
    } catch (error) {
      console.error('WalletConnect签名失败:', error);
      throw error;
    }
  }

  async disconnect() {
    if (this.wcProvider) {
      await this.wcProvider.disconnect();
      console.log('WalletConnect已断开');
    }
  }
}
```

## 🌐 HTTP客户端集成

### 自动处理402响应

```javascript
class X402HttpClient {
  constructor(options = {}) {
    this.client = new PaymentClient(options);
    this.baseURL = options.baseURL || 'https://api.your-app.com';
  }

  async request(url, options = {}) {
    try {
      const response = await fetch(`${this.baseURL}${url}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': this.client.apiKey,
          ...options.headers
        }
      });

      // 处理402支付Required响应
      if (response.status === 402) {
        return await this.handlePaymentRequired(response, url, options);
      }

      return response;
    } catch (error) {
      console.error('HTTP请求失败:', error);
      throw error;
    }
  }

  async handlePaymentRequired(response, url, options) {
    try {
      const paymentOffer = await response.json();
      
      if (!paymentOffer.payment_offer) {
        throw new Error('无效的支付要约');
      }

      // 创建支付
      const payment = await this.client.createPayment({
        amount: parseFloat(paymentOffer.payment_offer.amount) / 1000000,
        asset: paymentOffer.payment_offer.asset,
        network: paymentOffer.payment_offer.network,
        description: paymentOffer.description || 'API调用费用'
      });

      // 等待用户签名（在前端实现）
      const signature = await this.waitForSignature(payment.payment_offer);
      
      if (!signature) {
        throw new Error('用户取消支付');
      }

      // 提交签名后的支付
      const confirmedPayment = await this.client.confirmPayment(
        payment.payment_id, 
        signature
      );

      // 重新发起原始请求，包含支付载荷
      const paymentResponse = await fetch(`${this.baseURL}${url}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': this.client.apiKey,
          'X-PAYMENT': JSON.stringify({
            payment_id: payment.payment_id,
            signature: signature,
            payment_offer: payment.payment_offer
          }),
          ...options.headers
        }
      });

      return paymentResponse;
    } catch (error) {
      console.error('支付处理失败:', error);
      throw error;
    }
  }

  async waitForSignature(paymentOffer) {
    return new Promise((resolve, reject) => {
      // 这里应该触发前端签名流程
      // 实际实现中需要与前端通信
      const timeout = setTimeout(() => {
        reject(new Error('签名超时'));
      }, 300000); // 5分钟超时

      // 模拟签名完成
      // 在实际应用中，这里应该是用户交互的结果
      setTimeout(() => {
        clearTimeout(timeout);
        resolve('0x' + 'a'.repeat(130)); // 模拟签名
      }, 2000);
    });
  }

  // 便利方法
  async get(url, options = {}) {
    return this.request(url, { ...options, method: 'GET' });
  }

  async post(url, data, options = {}) {
    return this.request(url, {
      ...options,
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async put(url, data, options = {}) {
    return this.request(url, {
      ...options,
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async delete(url, options = {}) {
    return this.request(url, { ...options, method: 'DELETE' });
  }
}

// 使用示例
const httpClient = new X402HttpClient({
  apiKey: process.env.X402_API_KEY,
  network: 'base-sepolia'
});

// 使用HTTP客户端
async function makeApiCall() {
  try {
    const response = await httpClient.get('/api/v1/premium-data');
    const data = await response.json();
    console.log('API调用成功:', data);
  } catch (error) {
    console.error('API调用失败:', error);
  }
}
```

## 🔄 Express.js中间件

### 支付保护中间件

```javascript
const express = require('express');
const { PaymentClient } = require('@x402/sdk');

class X402Middleware {
  constructor(options = {}) {
    this.client = new PaymentClient(options);
  }

  // 创建支付保护中间件
  requirePayment(options = {}) {
    const defaultOptions = {
      amount: 0.001,
      asset: 'USDC',
      network: 'base-sepolia',
      description: 'API调用费用',
      timeout: 30000,
      ...options
    };

    return async (req, res, next) => {
      try {
        // 检查是否已有有效的支付
        const existingPayment = await this.getActivePayment(req);
        
        if (existingPayment && existingPayment.status === 'completed') {
          return next();
        }

        // 创建新的支付
        const payment = await this.client.createPayment({
          ...defaultOptions,
          metadata: {
            ...defaultOptions.metadata,
            user_id: req.user?.id,
            ip_address: req.ip,
            user_agent: req.get('User-Agent'),
            endpoint: req.path,
            method: req.method
          }
        });

        // 返回402响应
        res.status(402).json({
          error: 'Payment Required',
          payment_offer: payment.payment_offer,
          payment_id: payment.payment_id,
          message: '此资源需要支付才能访问',
          expires_at: payment.expires_at
        });

      } catch (error) {
        console.error('支付中间件错误:', error);
        res.status(500).json({ error: 'Internal Server Error' });
      }
    };
  }

  // 处理支付确认中间件
  handlePaymentConfirmation() {
    return async (req, res, next) => {
      try {
        const { payment_id, signature, payment_offer } = req.headers['x-payment'] ? 
          JSON.parse(req.headers['x-payment']) : req.body;

        if (!payment_id || !signature || !payment_offer) {
          return res.status(400).json({ error: '缺少支付信息' });
        }

        // 验证签名
        const isValid = await this.verifySignature(signature, payment_offer);
        if (!isValid) {
          return res.status(401).json({ error: '签名无效' });
        }

        // 确认支付
        const confirmedPayment = await this.client.confirmPayment(
          payment_id,
          signature
        );

        // 将支付信息附加到请求对象
        req.payment = confirmedPayment;
        next();

      } catch (error) {
        console.error('支付确认错误:', error);
        res.status(400).json({ error: '支付确认失败' });
      }
    };
  }

  async getActivePayment(req) {
    // 实现活跃支付检查逻辑
    // 可以基于IP、用户ID、会话等
    return null;
  }

  async verifySignature(signature, paymentOffer) {
    // 实现签名验证逻辑
    // 这里应该验证签名是否正确
    return true;
  }
}

// 使用示例
const app = express();
const x402 = new X402Middleware({
  apiKey: process.env.X402_API_KEY,
  network: 'base-sepolia'
});

// 保护特定路由
app.get('/api/premium-data', 
  x402.requirePayment({
    amount: 0.001,
    description: '高级数据API'
  }),
  (req, res) => {
    res.json({ 
      data: 'Premium content',
      payment_id: req.payment?.payment_id 
    });
  }
);

// 处理支付确认
app.post('/api/confirm-payment',
  x402.handlePaymentConfirmation(),
  (req, res) => {
    res.json({ 
      status: 'confirmed',
      payment_id: req.payment.payment_id 
    });
  }
);
```

## 📱 React组件集成

### 支付按钮组件

```jsx
import React, { useState } from 'react';
import { PaymentClient } from '@x402/sdk';

const PaymentButton = ({ 
  amount, 
  asset = 'USDC', 
  description, 
  onSuccess, 
  onError,
  children 
}) => {
  const [loading, setLoading] = useState(false);
  const [paymentClient] = useState(() => new PaymentClient({
    apiKey: process.env.REACT_APP_X402_API_KEY,
    network: 'base-sepolia'
  }));

  const handlePayment = async () => {
    setLoading(true);
    
    try {
      // 创建支付
      const payment = await paymentClient.createPayment({
        amount,
        asset,
        description
      });

      // 触发签名流程
      const signature = await promptUserSignature(payment.payment_offer);
      
      if (!signature) {
        throw new Error('用户取消支付');
      }

      // 确认支付
      const confirmedPayment = await paymentClient.confirmPayment(
        payment.payment_id,
        signature
      );

      if (confirmedPayment.status === 'completed') {
        onSuccess?.(confirmedPayment);
      } else {
        throw new Error('支付未完成');
      }

    } catch (error) {
      console.error('支付失败:', error);
      onError?.(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handlePayment}
      disabled={loading}
      className={`payment-button ${loading ? 'loading' : ''}`}
    >
      {loading ? '处理中...' : children || `支付 ${amount} ${asset}`}
    </button>
  );
};

// 签名提示组件
const SignaturePrompt = ({ paymentOffer, onSignature, onCancel }) => {
  const [signature, setSignature] = useState('');

  const handleSign = async () => {
    try {
      if (typeof window.ethereum !== 'undefined') {
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        const signer = provider.getSigner();

        const message = {
          amount: paymentOffer.amount,
          asset: paymentOffer.asset,
          network: paymentOffer.network,
          payee: paymentOffer.payee,
          validAfter: paymentOffer.valid_after,
          validBefore: paymentOffer.valid_before,
          nonce: paymentOffer.nonce,
          chainId: paymentOffer.chain_id
        };

        const messageString = JSON.stringify(message);
        const userSignature = await signer.signMessage(messageString);
        
        onSignature(userSignature);
      } else {
        throw new Error('未检测到钱包');
      }
    } catch (error) {
      console.error('签名失败:', error);
      onCancel();
    }
  };

  return (
    <div className="signature-prompt">
      <h3>确认支付</h3>
      <p>金额: {paymentOffer.amount} {paymentOffer.asset}</p>
      <p>网络: {paymentOffer.network}</p>
      <button onClick={handleSign}>确认支付</button>
      <button onClick={onCancel}>取消</button>
    </div>
  );
};

// 使用示例
function PremiumContent() {
  const [paymentComplete, setPaymentComplete] = useState(false);

  const handlePaymentSuccess = (payment) => {
    console.log('支付成功:', payment);
    setPaymentComplete(true);
  };

  const handlePaymentError = (error) => {
    console.error('支付失败:', error);
    alert('支付失败，请重试');
  };

  return (
    <div>
      <h2>高级内容</h2>
      
      {!paymentComplete ? (
        <PaymentButton
          amount={0.001}
          asset="USDC"
          description="高级内容访问"
          onSuccess={handlePaymentSuccess}
          onError={handlePaymentError}
        >
          购买访问权限
        </PaymentButton>
      ) : (
        <div className="premium-content">
          <h3>高级内容</h3>
          <p>这里是只有付费用户才能看到的内容...</p>
        </div>
      )}
    </div>
  );
}

export default PremiumContent;
```

### 支付状态组件

```jsx
import React, { useState, useEffect } from 'react';
import { PaymentClient } from '@x402/sdk';

const PaymentStatus = ({ paymentId, onComplete }) => {
  const [status, setStatus] = useState('pending');
  const [payment, setPayment] = useState(null);
  const [paymentClient] = useState(() => new PaymentClient({
    apiKey: process.env.REACT_APP_X402_API_KEY,
    network: 'base-sepolia'
  }));

  useEffect(() => {
    if (paymentId) {
      pollPaymentStatus();
    }
  }, [paymentId]);

  const pollPaymentStatus = async () => {
    try {
      const paymentStatus = await paymentClient.getPaymentStatus(paymentId);
      setPayment(paymentStatus);
      setStatus(paymentStatus.status);

      if (paymentStatus.status === 'completed') {
        onComplete?.(paymentStatus);
      } else if (paymentStatus.status === 'failed') {
        console.error('支付失败:', paymentStatus.error);
      } else {
        // 继续轮询
        setTimeout(pollPaymentStatus, 2000);
      }
    } catch (error) {
      console.error('查询支付状态失败:', error);
      setTimeout(pollPaymentStatus, 5000); // 错误时延长重试间隔
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'completed': return 'green';
      case 'failed': return 'red';
      case 'pending': return 'blue';
      default: return 'gray';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'completed': return '支付成功';
      case 'failed': return '支付失败';
      case 'pending': return '等待确认';
      default: return '未知状态';
    }
  };

  return (
    <div className="payment-status">
      <div className="status-indicator" style={{ color: getStatusColor() }}>
        <div className={`spinner ${status === 'pending' ? 'spinning' : ''}`}></div>
        <span>{getStatusText()}</span>
      </div>
      
      {payment && (
        <div className="payment-details">
          <p>金额: {payment.amount} {payment.asset}</p>
          <p>网络: {payment.network}</p>
          {payment.transaction_hash && (
            <p>
              交易哈希: 
              <a 
                href={`https://sepolia.basescan.org/tx/${payment.transaction_hash}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {payment.transaction_hash.substring(0, 10)}...
              </a>
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default PaymentStatus;
```

## 🔍 错误处理示例

```javascript
class X402ErrorHandler {
  static handlePaymentError(error) {
    switch (error.code) {
      case 'INSUFFICIENT_FUNDS':
        return {
          message: '账户余额不足',
          action: '请充值后重试',
          type: 'funds'
        };
      
      case 'INVALID_SIGNATURE':
        return {
          message: '签名无效',
          action: '请重新签名',
          type: 'signature'
        };
      
      case 'PAYMENT_EXPIRED':
        return {
          message: '支付已过期',
          action: '请重新创建支付',
          type: 'expired'
        };
      
      case 'NETWORK_ERROR':
        return {
          message: '网络连接错误',
          action: '请检查网络连接后重试',
          type: 'network'
        };
      
      case 'FACILITATOR_UNAVAILABLE':
        return {
          message: '支付服务暂时不可用',
          action: '请稍后重试',
          type: 'service'
        };
      
      default:
        return {
          message: error.message || '未知错误',
          action: '请联系技术支持',
          type: 'unknown'
        };
    }
  }

  static async retryWithBackoff(fn, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        const isLastAttempt = attempt === maxRetries;
        
        if (isLastAttempt) {
          throw error;
        }

        // 指数退避
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
        
        console.log(`重试 ${attempt}/${maxRetries}，等待 ${delay}ms`);
      }
    }
  }
}

// 使用示例
async function robustPaymentCreation(paymentData) {
  try {
    return await X402ErrorHandler.retryWithBackoff(() => 
      client.createPayment(paymentData)
    );
  } catch (error) {
    const errorInfo = X402ErrorHandler.handlePaymentError(error);
    console.error('支付创建失败:', errorInfo);
    
    // 显示用户友好的错误信息
    showErrorNotification(errorInfo.message, errorInfo.action);
    throw error;
  }
}
```

## 📊 监控和日志

```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'x402-payments' },
  transports: [
    new winston.transports.File({ filename: 'logs/x402-error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/x402-combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

class PaymentLogger {
  static logPaymentCreated(payment) {
    logger.info('支付创建', {
      payment_id: payment.payment_id,
      amount: payment.amount,
      asset: payment.asset,
      network: payment.network,
      user_id: payment.metadata?.user_id
    });
  }

  static logPaymentCompleted(payment) {
    logger.info('支付完成', {
      payment_id: payment.payment_id,
      transaction_hash: payment.transaction_hash,
      amount: payment.amount,
      gas_fee: payment.gas_fee,
      processing_time: payment.processing_time
    });
  }

  static logPaymentFailed(payment, error) {
    logger.error('支付失败', {
      payment_id: payment.payment_id,
      error_code: error.code,
      error_message: error.message,
      amount: payment.amount,
      asset: payment.asset
    });
  }

  static logApiCall(endpoint, userId, success, responseTime) {
    logger.info('API调用', {
      endpoint,
      user_id: userId,
      success,
      response_time: responseTime
    });
  }
}

// 使用示例
async function createPaymentWithLogging(paymentData) {
  const startTime = Date.now();
  
  try {
    const payment = await client.createPayment(paymentData);
    PaymentLogger.logPaymentCreated(payment);
    
    return payment;
  } catch (error) {
    PaymentLogger.logPaymentFailed(paymentData, error);
    throw error;
  }
}
```

这些示例涵盖了JavaScript/Node.js集成X402支付系统的主要场景。您可以根据具体需求选择和修改相应的代码示例。
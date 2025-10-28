# 常见问题解答 (FAQ)

本文档收集了X402支付系统集成过程中的常见问题和解答。

## 💳 支付相关

### Q1: 为什么收到402状态码但没有支付要约？

**A:** 402状态码表示"Payment Required"，但如果没有收到支付要约，可能的原因包括：

1. **服务端配置错误**
   ```javascript
   // 检查中间件配置
   app.use('/api/premium', requirePayment({
     amount: 0.001,
     asset: 'USDC'
   }));
   ```

2. **API密钥权限不足**
   - 确保API密钥有创建支付的权限
   - 检查API密钥是否已过期

3. **网络配置问题**
   - 确认facilitator端点可访问
   - 检查防火墙设置

**解决方案:**
```javascript
// 调试支付要约
async function debugPaymentOffer(response) {
  if (response.status === 402) {
    const paymentOffer = await response.json();
    console.log('支付要约:', paymentOffer);
    
    if (!paymentOffer.payment_offer) {
      console.error('缺少支付要约，检查服务端配置');
    }
  }
}
```

### Q2: 签名验证失败怎么办？

**A:** 签名验证失败通常由以下原因造成：

1. **签名格式错误**
   ```javascript
   // 正确的签名格式检查
   function validateSignatureFormat(signature) {
     return signature && 
            signature.startsWith('0x') && 
            signature.length === 132;
   }
   ```

2. **消息内容不匹配**
   ```javascript
   // 确保签名消息与支付要约完全一致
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
   ```

3. **时间窗口问题**
   ```javascript
   // 检查签名时间窗口
   const now = Math.floor(Date.now() / 1000);
   if (now < paymentOffer.valid_after) {
     throw new Error('签名尚未生效');
   }
   if (now > paymentOffer.valid_before) {
     throw new Error('签名已过期');
   }
   ```

**调试步骤:**
```javascript
async function debugSignature(signature, paymentOffer) {
  console.log('=== 签名调试 ===');
  console.log('签名长度:', signature?.length);
  console.log('签名格式:', signature?.startsWith('0x') ? '正确' : '错误');
  console.log('支付要约字段:', Object.keys(paymentOffer));
  
  // 验证时间窗口
  const now = Math.floor(Date.now() / 1000);
  console.log('当前时间:', now);
  console.log('生效时间:', paymentOffer.valid_after);
  console.log('过期时间:', paymentOffer.valid_before);
  
  // 尝试恢复签名地址
  try {
    const { ethers } = require('ethers');
    const message = JSON.stringify({
      amount: paymentOffer.amount,
      asset: paymentOffer.asset,
      network: paymentOffer.network,
      payee: paymentOffer.payee,
      validAfter: paymentOffer.valid_after,
      validBefore: paymentOffer.valid_before,
      nonce: paymentOffer.nonce,
      chainId: paymentOffer.chain_id
    });
    
    const recoveredAddress = ethers.utils.verifyMessage(message, signature);
    console.log('恢复的地址:', recoveredAddress);
  } catch (error) {
    console.error('签名验证失败:', error.message);
  }
}
```

### Q3: 支付一直处于pending状态怎么处理？

**A:** 支付pending状态表示正在等待区块链确认，可能的原因和解决方案：

1. **区块链网络拥堵**
   ```javascript
   // 检查网络状态
   async function checkNetworkStatus() {
     const response = await fetch('https://api.x402.org/api/v1/networks');
     const networks = await response.json();
     
     return networks.data.find(n => n.id === 'base-sepolia');
   }
   ```

2. **促进器服务问题**
   ```javascript
   // 检查促进器状态
   async function checkFacilitator() {
     try {
       const response = await fetch('https://facilitator-test.x402.org/health');
       return response.ok ? 'healthy' : 'unhealthy';
     } catch (error) {
       return 'unreachable';
     }
   }
   ```

3. **解决方案**
   ```javascript
   // 轮询支付状态
   async function monitorPayment(paymentId, timeout = 300000) { // 5分钟超时
     const startTime = Date.now();
     
     while (Date.now() - startTime < timeout) {
       const status = await client.getPaymentStatus(paymentId);
       
       if (status.status === 'completed') {
         return status;
       }
       
       if (status.status === 'failed') {
         throw new Error(`支付失败: ${status.error}`);
       }
       
       // 等待2秒后重试
       await new Promise(resolve => setTimeout(resolve, 2000));
     }
     
     throw new Error('支付超时');
   }
   ```

### Q4: 余额不足错误如何处理？

**A:** 余额不足是最常见的支付失败原因：

1. **检查用户余额**
   ```javascript
   async function checkUserBalance(userAddress, tokenAddress = null) {
     if (tokenAddress) {
       // 检查代币余额
       const contract = new ethers.Contract(tokenAddress, tokenABI, provider);
       const balance = await contract.balanceOf(userAddress);
       const decimals = await contract.decimals();
       return ethers.utils.formatUnits(balance, decimals);
     } else {
       // 检查ETH余额
       const balance = await provider.getBalance(userAddress);
       return ethers.utils.formatEther(balance);
     }
   }
   ```

2. **提供充值指导**
   ```javascript
   function showRechargeInstructions(asset, requiredAmount) {
     const instructions = {
       'USDC': {
         title: '充值USDC',
         steps: [
           '1. 访问您的加密货币交易所',
           '2. 购买USDC',
           '3. 提现到您的钱包地址',
           `4. 确保余额至少为 ${requiredAmount} USDC`
         ],
         link: 'https://coinbase.com/buy-usdc'
       },
       'ETH': {
         title: '充值ETH',
         steps: [
           '1. 访问您的加密货币交易所',
           '2. 购买ETH',
           '3. 提现到您的钱包地址',
           `4. 确保余额至少为 ${requiredAmount} ETH`
         ],
         link: 'https://coinbase.com/buy-ethereum'
       }
     };
     
     return instructions[asset];
   }
   ```

3. **自动余额检查**
   ```javascript
   class BalanceChecker {
     async checkAndHandleInsufficientFunds(paymentOffer, userAddress) {
       const requiredAmount = parseFloat(paymentOffer.amount) / 1000000;
       
       const userBalance = await this.getUserBalance(userAddress, paymentOffer.asset);
       
       if (userBalance < requiredAmount) {
         const instructions = showRechargeInstructions(paymentOffer.asset, requiredAmount);
         
         throw new Error(
           `余额不足。当前余额: ${userBalance} ${paymentOffer.asset}，需要: ${requiredAmount} ${paymentOffer.asset}`
         );
       }
       
       return true;
     }
   }
   ```

## 👤 用户使用问题

### Q5: 忘记密码怎么办？

**A:** 忘记密码的解决方案：

1. **通过邮箱重置**
   ```
   1. 在登录页面点击"忘记密码"
   2. 输入注册邮箱地址
   3. 查收重置密码邮件
   4. 点击邮件中的重置链接
   5. 设置新密码（符合安全要求）
   6. 确认新密码
   7. 完成密码重置
   ```

2. **通过手机重置**
   ```
   1. 选择"短信重置"选项
   2. 输入手机号码
   3. 接收6位验证码
   4. 输入验证码
   5. 设置新密码
   ```

3. **通过安全问题重置**
   ```
   1. 点击"安全问题重置"
   2. 回答预设的安全问题
   3. 验证答案正确性
   4. 设置新密码
   ```

4. **无法重置的情况**
   - 联系客服：support@x402.org
   - 提供身份证明材料
   - 完成人工验证流程

### Q6: 邮箱验证失败怎么办？

**A:** 邮箱验证问题的解决方案：

1. **检查垃圾邮件文件夹**
   - 验证邮件可能被误判为垃圾邮件
   - 检查邮箱的垃圾邮件、促销邮件文件夹

2. **重新发送验证邮件**
   ```
   1. 登录账户
   2. 进入"账户设置" > "邮箱验证"
   3. 点击"重新发送验证邮件"
   4. 查收新邮件
   ```

3. **更换邮箱地址**
   ```
   1. 进入"账户设置"
   2. 点击"更改邮箱"
   3. 输入新邮箱地址
   4. 验证新邮箱
   ```

4. **常见问题**
   - 临时邮箱无法接收验证邮件
   - 邮箱地址拼写错误
   - 邮箱服务器限制

### Q7: 无法登录账户？

**A:** 登录问题的诊断和解决：

1. **基础检查**
   ```
   ✅ 确认用户名/邮箱正确
   ✅ 检查密码是否正确（注意大小写）
   ✅ 确认Caps Lock未开启
   ✅ 检查键盘布局
   ```

2. **浏览器问题**
   ```
   ✅ 清除浏览器缓存和Cookie
   ✅ 禁用浏览器插件
   ✅ 尝试无痕/隐私模式
   ✅ 更新浏览器到最新版本
   ```

3. **账户状态检查**
   ```
   ✅ 确认账户未被冻结
   ✅ 检查是否有安全限制
   ✅ 确认邮箱已完成验证
   ```

4. **网络问题**
   ```
   ✅ 检查网络连接
   ✅ 尝试更换网络
   ✅ 检查防火墙设置
   ✅ 确认DNS解析正常
   ```

### Q8: 支付一直显示"处理中"？

**A:** 支付处理中的问题排查：

1. **网络状态检查**
   ```
   1. 访问 https://x402-payment-system.minimaxi.space
   2. 查看系统状态页面
   3. 检查区块链网络状态
   4. 确认Gas费设置合理
   ```

2. **交易详情查看**
   ```
   1. 点击支付记录
   2. 查看交易哈希
   3. 在区块链浏览器中查看状态
   4. 确认交易确认数
   ```

3. **解决方案**
   ```
   ✅ 等待更长时间（网络拥堵时可能需要30分钟）
   ✅ 提高Gas费设置
   ✅ 联系技术支持
   ✅ 检查钱包余额
   ```

### Q9: 跨链转账失败？

**A:** 跨链转账问题的处理：

1. **检查跨链桥状态**
   ```
   1. 访问区块链页面
   2. 查看跨链桥状态
   3. 确认维护时间
   4. 检查网络兼容性
   ```

2. **余额检查**
   ```
   ✅ 源链余额充足
   ✅ 目标链余额充足
   ✅ Gas费充足
   ✅ 最小转账金额符合要求
   ```

3. **常见错误**
   ```
   ❌ 网络不兼容
   ❌ 余额不足
   ❌ 金额过小
   ❌ 跨链桥维护中
   ```

4. **解决步骤**
   ```
   1. 确认网络状态正常
   2. 检查余额充足
   3. 调整转账金额
   4. 等待维护结束
   5. 联系技术支持
   ```

## 🔧 集成相关

### Q10: 如何在React应用中集成X402支付？

**A:** 以下是React集成的完整示例：

```jsx
import React, { useState } from 'react';
import { PaymentClient } from '@x402/sdk';

const PaymentButton = ({ amount, asset, onSuccess, onError }) => {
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
        description: 'API调用费用'
      });

      // 检查是否有MetaMask
      if (typeof window.ethereum === 'undefined') {
        throw new Error('请安装MetaMask钱包');
      }

      // 连接钱包
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      
      // 签名支付
      const signature = await signPayment(payment.payment_offer);
      
      // 确认支付
      const confirmedPayment = await paymentClient.confirmPayment(
        payment.payment_id,
        signature
      );

      onSuccess?.(confirmedPayment);
    } catch (error) {
      onError?.(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button 
      onClick={handlePayment} 
      disabled={loading}
      className="payment-button"
    >
      {loading ? '处理中...' : `支付 ${amount} ${asset}`}
    </button>
  );
};

export default PaymentButton;
```

### Q11: 如何处理支付回调？

**A:** 实现支付回调的几种方式：

1. **轮询方式**
   ```javascript
   async function pollPaymentStatus(paymentId, callback) {
     const poll = async () => {
       try {
         const status = await client.getPaymentStatus(paymentId);
         callback(status);
         
         if (status.status === 'completed' || status.status === 'failed') {
           return; // 停止轮询
         }
         
         // 继续轮询
         setTimeout(poll, 2000);
       } catch (error) {
         console.error('轮询失败:', error);
         setTimeout(poll, 5000); // 错误时延长间隔
       }
     };
     
     poll();
   }
   ```

2. **WebSocket方式**
   ```javascript
   class PaymentWebSocket {
     constructor(paymentId) {
       this.paymentId = paymentId;
       this.ws = null;
     }

     connect(callback) {
       this.ws = new WebSocket(`wss://api.x402.org/ws/payments/${this.paymentId}`);
       
       this.ws.onmessage = (event) => {
         const data = JSON.parse(event.data);
         callback(data);
       };
       
       this.ws.onclose = () => {
         console.log('WebSocket连接关闭');
       };
     }

     disconnect() {
       if (this.ws) {
         this.ws.close();
       }
     }
   }

   // 使用示例
   const ws = new PaymentWebSocket(paymentId);
   ws.connect((status) => {
     console.log('支付状态更新:', status);
   });
   ```

3. **Webhook方式**
   ```javascript
   // 服务端Webhook处理
   app.post('/webhooks/x402', async (req, res) => {
     const event = req.body;
     
     switch (event.type) {
       case 'payment.completed':
         await handlePaymentCompleted(event.data);
         break;
       case 'payment.failed':
         await handlePaymentFailed(event.data);
         break;
     }
     
     res.status(200).send('OK');
   });
   ```

### Q12: 如何处理批量支付？

**A:** 批量支付处理示例：

```javascript
class BatchPaymentProcessor {
  constructor() {
    this.client = new PaymentClient(config);
    this.concurrency = 5; // 并发数限制
  }

  async processBatch(payments) {
    const results = [];
    const chunks = this.chunkArray(payments, this.concurrency);
    
    for (const chunk of chunks) {
      const chunkResults = await Promise.allSettled(
        chunk.map(payment => this.processSinglePayment(payment))
      );
      
      results.push(...chunkResults);
    }
    
    return results;
  }

  async processSinglePayment(paymentData) {
    try {
      // 创建支付
      const payment = await this.client.createPayment(paymentData);
      
      // 等待用户签名（实际应用中需要用户交互）
      const signature = await this.waitForSignature(payment.payment_offer);
      
      // 确认支付
      const confirmedPayment = await this.client.confirmPayment(
        payment.payment_id,
        signature
      );
      
      return {
        success: true,
        payment_id: payment.payment_id,
        status: confirmedPayment.status
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        payment_data: paymentData
      };
    }
  }

  chunkArray(array, size) {
    const chunks = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  async waitForSignature(paymentOffer) {
    // 实现签名等待逻辑
    // 在实际应用中，这里应该与前端通信
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        resolve('0x' + 'a'.repeat(130));
      }, 2000);
    });
  }
}

// 使用示例
const processor = new BatchPaymentProcessor();

const payments = [
  { amount: 0.001, asset: 'USDC', description: '支付1' },
  { amount: 0.002, asset: 'USDC', description: '支付2' },
  { amount: 0.003, asset: 'USDC', description: '支付3' }
];

const results = await processor.processBatch(payments);
console.log('批量支付结果:', results);
```

## 🔐 安全相关

### Q13: 如何确保API密钥安全？

**A:** API密钥安全的最佳实践：

1. **环境变量存储**
   ```bash
   # .env文件（不要提交到版本控制）
   X402_API_KEY=sk_live_1234567890abcdef
   ```

2. **密钥轮换**
   ```javascript
   class APIKeyRotator {
     async rotateKey(oldKeyId) {
       // 1. 创建新密钥
       const newKey = await this.createNewKey();
       
       // 2. 测试新密钥
       await this.testKey(newKey.key);
       
       // 3. 逐步切换
       await this.gradualRollout(newKey.key);
       
       // 4. 撤销旧密钥
       await this.revokeKey(oldKeyId);
       
       return newKey;
     }
   }
   ```

3. **权限控制**
   ```javascript
   // 只授予必要的权限
   const permissions = {
     payments: { read: true, write: true },
     transactions: { read: true, write: false },
     webhooks: { read: true, write: true }
   };
   ```

### Q14: 如何防止重放攻击？

**A:** 重放攻击防护措施：

1. **Nonce机制**
   ```javascript
   class NonceManager {
     constructor() {
       this.usedNonces = new Set();
       this.ttl = 3600; // 1小时
     }

     generateNonce() {
       const nonce = '0x' + crypto.randomBytes(32).toString('hex');
       this.usedNonces.add(nonce);
       
       // 定时清理过期nonce
       setTimeout(() => {
         this.usedNonces.delete(nonce);
       }, this.ttl * 1000);
       
       return nonce;
     }

     isUsed(nonce) {
       return this.usedNonces.has(nonce);
     }
   }
   ```

2. **时间戳验证**
   ```javascript
   function validateTimestamp(timestamp, tolerance = 300) { // 5分钟容差
     const now = Math.floor(Date.now() / 1000);
     const diff = Math.abs(now - timestamp);
     
     return diff <= tolerance;
   }
   ```

3. **签名绑定**
   ```javascript
   function createBoundMessage(paymentOffer, userContext) {
     return JSON.stringify({
       ...paymentOffer,
       user_agent: userContext.userAgent,
       ip_address: userContext.ipAddress,
       timestamp: Math.floor(Date.now() / 1000)
     });
   }
   ```

## 🌐 网络相关

### Q15: 如何处理网络超时？

**A:** 网络超时的处理策略：

1. **超时配置**
   ```javascript
   const client = new PaymentClient({
     timeout: 30000, // 30秒超时
     retries: 3,
     retryDelay: 1000
   });
   ```

2. **指数退避重试**
   ```javascript
   async function retryWithBackoff(fn, maxRetries = 3) {
     for (let attempt = 1; attempt <= maxRetries; attempt++) {
       try {
         return await fn();
       } catch (error) {
         if (attempt === maxRetries) {
           throw error;
         }
         
         const delay = Math.pow(2, attempt) * 1000;
         await new Promise(resolve => setTimeout(resolve, delay));
       }
     }
   }
   ```

3. **断路器模式**
   ```javascript
   class CircuitBreaker {
     constructor(threshold = 5, timeout = 60000) {
       this.threshold = threshold;
       this.timeout = timeout;
       this.failureCount = 0;
       this.lastFailureTime = null;
       this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
     }

     async execute(fn) {
       if (this.state === 'OPEN') {
         if (Date.now() - this.lastFailureTime > this.timeout) {
           this.state = 'HALF_OPEN';
         } else {
           throw new Error('Circuit breaker is OPEN');
         }
       }

       try {
         const result = await fn();
         this.onSuccess();
         return result;
       } catch (error) {
         this.onFailure();
         throw error;
       }
     }

     onSuccess() {
       this.failureCount = 0;
       this.state = 'CLOSED';
     }

     onFailure() {
       this.failureCount++;
       this.lastFailureTime = Date.now();
       
       if (this.failureCount >= this.threshold) {
         this.state = 'OPEN';
       }
     }
   }
   ```

### Q16: 如何处理CORS问题？

**A:** CORS配置和解决方案：

1. **服务端CORS配置**
   ```javascript
   const cors = require('cors');

   const corsOptions = {
     origin: [
       'https://your-app.com',
       'https://admin.your-app.com'
     ],
     credentials: true,
     methods: ['GET', 'POST', 'PUT', 'DELETE'],
     allowedHeaders: [
       'Content-Type',
       'X-API-Key',
       'X-PAYMENT',
       'Authorization'
     ]
   };

   app.use(cors(corsOptions));
   ```

2. **客户端请求配置**
   ```javascript
   // 带凭据的请求
   fetch('/api/payment', {
     method: 'POST',
     credentials: 'include',
     headers: {
       'Content-Type': 'application/json',
       'X-API-Key': 'your-api-key'
     },
     body: JSON.stringify(data)
   });
   ```

3. **预检请求处理**
   ```javascript
   app.options('*', cors(corsOptions));
   ```

## 📊 监控相关

### Q17: 如何监控支付状态？

**A:** 支付监控的实现方法：

1. **实时监控**
   ```javascript
   class PaymentMonitor {
     constructor() {
       this.monitors = new Map();
     }

     startMonitoring(paymentId, callback) {
       const monitor = {
         paymentId,
         callback,
         interval: null,
         startTime: Date.now()
       };

       monitor.interval = setInterval(async () => {
         try {
           const status = await client.getPaymentStatus(paymentId);
           callback(status);
           
           if (status.status === 'completed' || status.status === 'failed') {
             this.stopMonitoring(paymentId);
           }
         } catch (error) {
           console.error('监控支付状态失败:', error);
         }
       }, 2000);

       this.monitors.set(paymentId, monitor);
     }

     stopMonitoring(paymentId) {
       const monitor = this.monitors.get(paymentId);
       if (monitor) {
         clearInterval(monitor.interval);
         this.monitors.delete(paymentId);
       }
     }
   }
   ```

2. **事件驱动监控**
   ```javascript
   class EventDrivenMonitor {
     constructor() {
       this.eventHandlers = new Map();
     }

     on(eventType, handler) {
       if (!this.eventHandlers.has(eventType)) {
         this.eventHandlers.set(eventType, []);
       }
       this.eventHandlers.get(eventType).push(handler);
     }

     emit(eventType, data) {
       const handlers = this.eventHandlers.get(eventType) || [];
       handlers.forEach(handler => handler(data));
     }

     // 监听支付事件
     listenToPaymentEvents() {
       this.on('payment.created', (payment) => {
         console.log('支付创建:', payment.payment_id);
       });

       this.on('payment.completed', (payment) => {
         console.log('支付完成:', payment.payment_id);
         // 触发后续业务逻辑
       });

       this.on('payment.failed', (payment) => {
         console.log('支付失败:', payment.payment_id);
         // 处理失败逻辑
       });
     }
   }
   ```

3. **指标收集**
   ```javascript
   class MetricsCollector {
     constructor() {
       this.metrics = {
         paymentsCreated: 0,
         paymentsCompleted: 0,
         paymentsFailed: 0,
         averageProcessingTime: 0
       };
     }

     recordPaymentCreated() {
       this.metrics.paymentsCreated++;
     }

     recordPaymentCompleted(processingTime) {
       this.metrics.paymentsCompleted++;
       this.updateAverageProcessingTime(processingTime);
     }

     recordPaymentFailed() {
       this.metrics.paymentsFailed++;
     }

     updateAverageProcessingTime(processingTime) {
       const total = this.metrics.paymentsCompleted;
       this.metrics.averageProcessingTime = 
         (this.metrics.averageProcessingTime * (total - 1) + processingTime) / total;
     }

     getMetrics() {
       return {
         ...this.metrics,
         successRate: this.metrics.paymentsCompleted / 
                     (this.metrics.paymentsCreated || 1)
       };
     }
   }
   ```

## 🔧 调试相关

### Q18: 如何调试支付流程？

**A:** 支付流程调试工具：

1. **详细日志记录**
   ```javascript
   class PaymentDebugger {
     constructor() {
       this.logger = console;
     }

     logPaymentCreation(paymentData) {
       this.logger.info('创建支付', {
         amount: paymentData.amount,
         asset: paymentData.asset,
         network: paymentData.network,
         timestamp: new Date().toISOString()
       });
     }

     logSignatureProcess(paymentOffer, signature) {
       this.logger.info('签名处理', {
         paymentOffer: this.sanitize(paymentOffer),
         signatureLength: signature?.length,
         timestamp: new Date().toISOString()
       });
     }

     logPaymentConfirmation(paymentId, result) {
       this.logger.info('支付确认', {
         paymentId,
         status: result.status,
         transactionHash: result.transaction_hash,
         timestamp: new Date().toISOString()
       });
     }

     sanitize(data) {
       // 脱敏敏感信息
       const sanitized = { ...data };
       if (sanitized.payee) {
         sanitized.payee = sanitized.payee.substring(0, 10) + '...';
       }
       return sanitized;
     }
   }
   ```

2. **状态跟踪**
   ```javascript
   class PaymentStateTracker {
     constructor() {
       this.states = new Map();
     }

     updateState(paymentId, state, data = {}) {
       const stateHistory = this.states.get(paymentId) || [];
       
       stateHistory.push({
         state,
         data,
         timestamp: new Date().toISOString()
       });

       this.states.set(paymentId, stateHistory);
     }

     getStateHistory(paymentId) {
       return this.states.get(paymentId) || [];
     }

     getCurrentState(paymentId) {
       const history = this.getStateHistory(paymentId);
       return history[history.length - 1];
     }
   }
   ```

3. **性能分析**
   ```javascript
   class PaymentProfiler {
     constructor() {
       this.profiles = new Map();
     }

     startProfile(operation) {
       const profile = {
         operation,
         startTime: Date.now(),
         startMemory: process.memoryUsage()
       };
       
       this.profiles.set(operation, profile);
     }

     endProfile(operation) {
       const profile = this.profiles.get(operation);
       if (!profile) return;

       const endTime = Date.now();
       const endMemory = process.memoryUsage();
       
       const result = {
         operation,
         duration: endTime - profile.startTime,
         memoryDelta: {
           rss: endMemory.rss - profile.startMemory.rss,
           heapUsed: endMemory.heapUsed - profile.startMemory.heapUsed,
           heapTotal: endMemory.heapTotal - profile.startMemory.heapTotal
         }
       };

       this.profiles.delete(operation);
       return result;
     }
   }
   ```

## 📞 获取更多帮助

如果以上FAQ没有解决您的问题，请通过以下方式获取帮助：

1. **查看完整文档**: [API参考](./api-reference.md)
2. **提交GitHub Issue**: [项目仓库](https://github.com/company/x402-sdk)
3. **联系技术支持**: support@x402.org
4. **加入开发者社区**: [Discord](https://discord.gg/x402-dev)
5. **在线文档**: https://docs.x402.org

提交问题时，请提供：
- 详细的错误描述
- 重现步骤
- 环境信息（SDK版本、Node.js版本等）
- 相关日志和错误信息
- 代码片段（如适用）
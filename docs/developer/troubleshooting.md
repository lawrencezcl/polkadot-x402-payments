# 故障排除手册

本手册提供了X402支付系统常见问题的诊断和解决方案。

## 🔍 快速诊断

### 系统健康检查

```bash
# 检查API服务状态
curl -X GET https://api.x402.org/health

# 检查区块链网络连接
curl -X GET https://api.x402.org/api/v1/networks/status

# 检查促进器状态
curl -X GET https://facilitator.x402.org/health
```

### 常见症状快速检查

| 症状 | 可能原因 | 快速检查 |
|------|----------|----------|
| 402响应无支付要约 | 服务端配置错误 | 检查支付中间件配置 |
| 签名验证失败 | 签名格式或内容错误 | 验证签名格式和消息内容 |
| 支付超时 | 网络拥堵或促进器问题 | 检查促进器状态和重试 |
| 余额不足 | 用户账户余额不足 | 检查链上余额 |
| 交易未确认 | 区块链网络问题 | 检查区块链浏览器 |

## 💳 支付问题

### 1. 支付创建失败

#### 症状
- API返回400/500错误
- 支付ID为null
- 超时异常

#### 诊断步骤

```javascript
async function diagnosePaymentCreation(error) {
  console.log('=== 支付创建诊断 ===');
  
  // 1. 检查API密钥
  if (!process.env.X402_API_KEY) {
    console.error('❌ 错误: API密钥未配置');
    return;
  }
  console.log('✅ API密钥已配置');
  
  // 2. 检查网络连接
  try {
    const response = await fetch('https://api.x402.org/health');
    if (!response.ok) {
      throw new Error(`API服务不可用: ${response.status}`);
    }
    console.log('✅ API服务正常');
  } catch (error) {
    console.error('❌ 错误: API服务不可用', error.message);
    return;
  }
  
  // 3. 检查请求参数
  if (error.details) {
    console.log('❌ 请求参数错误:', error.details);
    return;
  }
  
  // 4. 检查账户余额
  if (error.code === 'INSUFFICIENT_FUNDS') {
    console.log('❌ 错误: 账户余额不足');
    console.log('建议: 请充值后重试');
    return;
  }
  
  console.log('❌ 未知错误:', error.message);
}
```

#### 解决方案

**API密钥问题**
```javascript
// 检查环境变量
console.log('API Key:', process.env.X402_API_KEY ? '已设置' : '未设置');

// 重新设置环境变量
process.env.X402_API_KEY = 'your_new_api_key';

// 验证API密钥
async function validateApiKey() {
  try {
    const response = await fetch('https://api.x402.org/api/v1/api-keys/verify', {
      headers: {
        'X-API-Key': process.env.X402_API_KEY
      }
    });
    return response.ok;
  } catch (error) {
    return false;
  }
}
```

**网络连接问题**
```javascript
// 测试网络连接
async function testNetworkConnection() {
  const endpoints = [
    'https://api.x402.org',
    'https://facilitator.x402.org',
    'https://base-sepolia.g.alchemy.com/v2/'
  ];
  
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, { 
        method: 'HEAD',
        timeout: 5000 
      });
      console.log(`${endpoint}: ${response.ok ? '✅' : '❌'}`);
    } catch (error) {
      console.log(`${endpoint}: ❌ ${error.message}`);
    }
  }
}
```

### 2. 签名验证失败

#### 症状
- 支付状态为failed
- 错误代码：INVALID_SIGNATURE
- 交易未执行

#### 诊断步骤

```javascript
class SignatureDiagnostic {
  constructor() {
    this.requiredFields = [
      'amount', 'asset', 'network', 'payee',
      'valid_after', 'valid_before', 'nonce', 'chain_id'
    ];
  }

  async diagnose(signature, paymentOffer) {
    console.log('=== 签名验证诊断 ===');
    
    // 1. 检查签名格式
    if (!this.isValidSignatureFormat(signature)) {
      console.error('❌ 签名格式无效');
      return false;
    }
    console.log('✅ 签名格式正确');
    
    // 2. 检查支付要约完整性
    const missingFields = this.checkRequiredFields(paymentOffer);
    if (missingFields.length > 0) {
      console.error('❌ 支付要约缺少字段:', missingFields);
      return false;
    }
    console.log('✅ 支付要约字段完整');
    
    // 3. 检查时间窗口
    if (!this.isValidTimeWindow(paymentOffer)) {
      console.error('❌ 时间窗口无效');
      return false;
    }
    console.log('✅ 时间窗口有效');
    
    // 4. 验证签名内容
    const isValidContent = await this.verifySignatureContent(signature, paymentOffer);
    if (!isValidContent) {
      console.error('❌ 签名内容验证失败');
      return false;
    }
    console.log('✅ 签名内容验证成功');
    
    return true;
  }

  isValidSignatureFormat(signature) {
    return signature && 
           signature.startsWith('0x') && 
           signature.length === 132;
  }

  checkRequiredFields(paymentOffer) {
    return this.requiredFields.filter(field => 
      !paymentOffer[field] && paymentOffer[field] !== 0
    );
  }

  isValidTimeWindow(paymentOffer) {
    const now = Math.floor(Date.now() / 1000);
    return now >= paymentOffer.valid_after && 
           now <= paymentOffer.valid_before;
  }

  async verifySignatureContent(signature, paymentOffer) {
    // 使用ethers.js验证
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
    
    try {
      const recoveredAddress = ethers.utils.verifyMessage(message, signature);
      console.log('恢复的地址:', recoveredAddress);
      return true;
    } catch (error) {
      console.error('签名验证错误:', error.message);
      return false;
    }
  }
}
```

#### 解决方案

**签名格式错误**
```javascript
// 正确的签名格式
const correctSignature = '0x' + 'a'.repeat(130);

// 检查签名长度
function validateSignatureLength(signature) {
  if (!signature || signature.length !== 132) {
    throw new Error(`签名长度无效: 期望132字符，实际${signature?.length || 0}`);
  }
  if (!signature.startsWith('0x')) {
    throw new Error('签名必须以0x开头');
  }
}

// 签名消息格式
function formatMessage(paymentOffer) {
  return JSON.stringify({
    amount: paymentOffer.amount,
    asset: paymentOffer.asset,
    network: paymentOffer.network,
    payee: paymentOffer.payee,
    validAfter: paymentOffer.valid_after,
    validBefore: paymentOffer.valid_before,
    nonce: paymentOffer.nonce,
    chainId: paymentOffer.chain_id
  }, null, 0); // 无空格压缩
}
```

**时间窗口问题**
```javascript
function validateTimeWindow(paymentOffer) {
  const now = Math.floor(Date.now() / 1000);
  
  if (now < paymentOffer.valid_after) {
    const waitTime = paymentOffer.valid_after - now;
    throw new Error(`签名尚未生效，请等待${waitTime}秒`);
  }
  
  if (now > paymentOffer.valid_before) {
    throw new Error('签名已过期，请重新创建支付');
  }
  
  return true;
}

// 重新生成支付要约
async function refreshPaymentOffer(paymentId) {
  try {
    const payment = await client.getPaymentStatus(paymentId);
    if (payment.status === 'pending') {
      // 重新获取支付要约
      const newOffer = await client.refreshPaymentOffer(paymentId);
      return newOffer;
    }
  } catch (error) {
    throw new Error('无法刷新支付要约: ' + error.message);
  }
}
```

### 3. 支付超时

#### 症状
- 支付长时间停留在pending状态
- 超过配置的timeout时间
- 交易确认延迟

#### 诊断步骤

```javascript
async function diagnosePaymentTimeout(paymentId) {
  console.log('=== 支付超时诊断 ===');
  
  try {
    // 1. 检查支付状态
    const payment = await client.getPaymentStatus(paymentId);
    console.log('支付状态:', payment.status);
    
    // 2. 检查区块链状态
    if (payment.transaction_hash) {
      const txStatus = await checkBlockchainStatus(payment.transaction_hash);
      console.log('区块链状态:', txStatus);
    }
    
    // 3. 检查促进器状态
    const facilitatorStatus = await checkFacilitatorStatus();
    console.log('促进器状态:', facilitatorStatus);
    
    // 4. 检查网络拥堵
    const networkCongestion = await checkNetworkCongestion(payment.network);
    console.log('网络拥堵情况:', networkCongestion);
    
  } catch (error) {
    console.error('诊断过程出错:', error);
  }
}

async function checkBlockchainStatus(transactionHash) {
  try {
    // 使用区块链浏览器API检查交易状态
    const response = await fetch(`https://sepolia.basescan.org/api?module=proxy&action=eth_getTransactionReceipt&txhash=${transactionHash}`);
    const data = await response.json();
    
    if (data.result) {
      return {
        status: 'confirmed',
        blockNumber: data.result.blockNumber,
        gasUsed: data.result.gasUsed
      };
    } else {
      return { status: 'pending' };
    }
  } catch (error) {
    return { status: 'unknown', error: error.message };
  }
}

async function checkFacilitatorStatus() {
  try {
    const response = await fetch('https://facilitator.x402.org/health');
    return response.ok ? 'healthy' : 'unhealthy';
  } catch (error) {
    return 'unreachable';
  }
}
```

#### 解决方案

**延长超时时间**
```javascript
// 客户端超时配置
const client = new PaymentClient({
  timeout: 60000, // 延长到60秒
  retryAttempts: 3,
  retryDelay: 5000
});

// 服务器端超时配置
const serverConfig = {
  paymentTimeout: 120, // 2分钟
  blockchainTimeout: 300, // 5分钟
  facilitatorTimeout: 60
};
```

**重试机制**
```javascript
async function retryPayment(paymentId, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`重试支付 ${attempt}/${maxRetries}`);
      
      const payment = await client.getPaymentStatus(paymentId);
      
      if (payment.status === 'completed') {
        return payment;
      }
      
      if (payment.status === 'failed') {
        throw new Error(`支付失败: ${payment.error}`);
      }
      
      // 等待后重试
      await new Promise(resolve => setTimeout(resolve, 5000));
      
    } catch (error) {
      if (attempt === maxRetries) {
        throw error;
      }
      console.log(`重试失败，${5000 * attempt}ms后重试`);
    }
  }
}
```

## 🌐 网络问题

### 1. API连接失败

#### 症状
- 网络请求超时
- 连接被拒绝
- DNS解析失败

#### 诊断步骤

```bash
# 检查DNS解析
nslookup api.x402.org

# 检查网络连通性
ping api.x402.org

# 检查端口连通性
telnet api.x402.org 443

# 检查代理设置
echo $HTTP_PROXY
echo $HTTPS_PROXY
```

#### 解决方案

**代理配置**
```javascript
// Node.js代理配置
const https = require('https');
const { HttpsProxyAgent } = require('https-proxy-agent');

const proxyAgent = new HttpsProxyAgent(process.env.HTTP_PROXY);

const client = new PaymentClient({
  httpsAgent: proxyAgent,
  timeout: 30000
});

// 或者在环境变量中设置
process.env.HTTP_PROXY = 'http://proxy.company.com:8080';
process.env.HTTPS_PROXY = 'http://proxy.company.com:8080';
```

**防火墙配置**
```bash
# 检查防火墙规则
sudo iptables -L

# 允许HTTPS出站
sudo iptables -A OUTPUT -p tcp --dport 443 -j ACCEPT

# 允许特定域名
sudo iptables -A OUTPUT -d api.x402.org -p tcp --dport 443 -j ACCEPT
```

### 2. Webhook投递失败

#### 症状
- Webhook状态为failed
- 收到重复事件
- 事件丢失

#### 诊断步骤

```javascript
async function diagnoseWebhook(webhookId) {
  console.log('=== Webhook诊断 ===');
  
  try {
    // 1. 检查Webhook配置
    const webhook = await client.getWebhook(webhookId);
    console.log('Webhook配置:', webhook);
    
    // 2. 检查投递历史
    const deliveries = await client.getWebhookDeliveries(webhookId, { limit: 10 });
    console.log('最近投递记录:', deliveries);
    
    // 3. 测试Webhook端点
    const testResult = await testWebhookEndpoint(webhook.url);
    console.log('端点测试结果:', testResult);
    
    // 4. 检查签名验证
    const signatureTest = await testSignatureVerification(webhook.secret);
    console.log('签名验证测试:', signatureTest);
    
  } catch (error) {
    console.error('Webhook诊断失败:', error);
  }
}

async function testWebhookEndpoint(url) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-X402-Signature': 'test_signature'
      },
      body: JSON.stringify({ test: true })
    });
    
    return {
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries())
    };
  } catch (error) {
    return { error: error.message };
  }
}
```

#### 解决方案

**Webhook端点修复**
```javascript
// 正确的Webhook处理
app.post('/webhooks/x402', async (req, res) => {
  try {
    // 1. 验证签名
    const signature = req.headers['x-x402-signature'];
    const timestamp = req.headers['x-x402-timestamp'];
    
    if (!verifyWebhookSignature(req.body, signature, timestamp)) {
      return res.status(401).send('Unauthorized');
    }
    
    // 2. 处理事件
    const event = req.body;
    await processWebhookEvent(event);
    
    // 3. 快速响应
    res.status(200).send('OK');
    
  } catch (error) {
    console.error('Webhook处理失败:', error);
    res.status(500).send('Internal Server Error');
  }
});

// 签名验证
function verifyWebhookSignature(payload, signature, timestamp) {
  const secret = process.env.WEBHOOK_SECRET;
  const signedPayload = `${timestamp}.${JSON.stringify(payload)}`;
  
  const crypto = require('crypto');
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(signedPayload)
    .digest('hex');
  
  return signature === expectedSignature;
}
```

## 🔧 配置问题

### 1. 环境变量配置错误

#### 诊断脚本

```bash
#!/bin/bash
echo "=== X402配置检查 ==="

# 检查必需的环境变量
required_vars=("X402_API_KEY" "X402_NETWORK" "FACILITATOR_URL")

for var in "${required_vars[@]}"; do
  if [ -z "${!var}" ]; then
    echo "❌ $var 未设置"
  else
    echo "✅ $var 已设置"
  fi
done

# 检查网络配置
echo "网络配置: $X402_NETWORK"
echo "促进器URL: $FACILITATOR_URL"

# 测试连接
echo "测试API连接..."
curl -s -o /dev/null -w "%{http_code}" https://api.x402.org/health
echo ""
```

#### 解决方案

**环境变量设置**
```bash
# .env文件
X402_API_KEY=sk_live_1234567890abcdef
X402_NETWORK=base-sepolia
FACILITATOR_URL=https://facilitator-test.x402.org
NODE_ENV=production

# 开发环境
X402_API_KEY=sk_test_0987654321fedcba
X402_NETWORK=base-sepolia
FACILITATOR_URL=https://facilitator-test.x402.org
NODE_ENV=development
```

**配置验证**
```javascript
class ConfigurationValidator {
  static validate() {
    const config = {
      apiKey: process.env.X402_API_KEY,
      network: process.env.X402_NETWORK,
      facilitatorUrl: process.env.FACILITATOR_URL,
      environment: process.env.NODE_ENV
    };

    const errors = [];

    // 检查API密钥
    if (!config.apiKey) {
      errors.push('X402_API_KEY未设置');
    } else if (!this.isValidApiKey(config.apiKey)) {
      errors.push('X402_API_KEY格式无效');
    }

    // 检查网络
    if (!config.network) {
      errors.push('X402_NETWORK未设置');
    } else if (!this.isValidNetwork(config.network)) {
      errors.push('X402_NETWORK值无效');
    }

    // 检查促进器URL
    if (!config.facilitatorUrl) {
      errors.push('FACILITATOR_URL未设置');
    } else if (!this.isValidUrl(config.facilitatorUrl)) {
      errors.push('FACILITATOR_URL格式无效');
    }

    if (errors.length > 0) {
      throw new Error(`配置错误: ${errors.join(', ')}`);
    }

    return config;
  }

  static isValidApiKey(key) {
    return key && 
           key.length >= 20 && 
           (key.startsWith('sk_') || key.startsWith('pk_'));
  }

  static isValidNetwork(network) {
    const validNetworks = [
      'base-mainnet', 
      'base-sepolia',
      'ethereum-mainnet'
    ];
    return validNetworks.includes(network);
  }

  static isValidUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }
}

// 使用验证
try {
  const config = ConfigurationValidator.validate();
  console.log('配置验证成功:', config);
} catch (error) {
  console.error('配置验证失败:', error.message);
}
```

### 2. 依赖版本冲突

#### 诊断步骤

```bash
# 检查依赖版本
npm list x402-sdk
npm list ethers
npm list web3

# 检查兼容性
npm audit

# 更新依赖
npm update
```

#### 解决方案

**package.json配置**
```json
{
  "dependencies": {
    "x402-sdk": "^1.0.0",
    "ethers": "^5.7.0",
    "web3": "^1.8.0"
  },
  "peerDependencies": {
    "ethers": "^5.0.0"
  },
  "engines": {
    "node": ">=16.0.0",
    "npm": ">=8.0.0"
  }
}
```

## 📊 性能问题

### 1. 响应时间过长

#### 诊断工具

```javascript
class PerformanceMonitor {
  constructor() {
    this.metrics = {
      responseTime: [],
      errorRate: 0,
      throughput: 0
    };
  }

  async measureApiPerformance() {
    const endpoints = [
      '/api/v1/payments',
      '/api/v1/transactions',
      '/api/v1/payments/status'
    ];

    for (const endpoint of endpoints) {
      const startTime = Date.now();
      
      try {
        const response = await fetch(`https://api.x402.org${endpoint}`, {
          headers: { 'X-API-Key': process.env.X402_API_KEY }
        });
        
        const endTime = Date.now();
        const responseTime = endTime - startTime;
        
        this.metrics.responseTime.push({
          endpoint,
          responseTime,
          status: response.status,
          timestamp: new Date()
        });
        
        console.log(`${endpoint}: ${responseTime}ms`);
        
      } catch (error) {
        console.error(`${endpoint} 失败:`, error.message);
      }
    }
  }

  generateReport() {
    const avgResponseTime = this.metrics.responseTime.reduce((sum, metric) => 
      sum + metric.responseTime, 0) / this.metrics.responseTime.length;
    
    console.log(`平均响应时间: ${avgResponseTime}ms`);
    
    // 识别慢查询
    const slowQueries = this.metrics.responseTime.filter(metric => 
      metric.responseTime > 5000);
    
    if (slowQueries.length > 0) {
      console.log('慢查询:', slowQueries);
    }
  }
}
```

#### 解决方案

**连接池优化**
```javascript
// HTTP客户端连接池
const https = require('https');
const { Agent } = require('agentkeepalive');

const keepaliveAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 50,
  maxFreeSockets: 10,
  timeout: 60000,
  freeSocketTimeout: 30000
});

const client = new PaymentClient({
  httpsAgent: keepaliveAgent,
  timeout: 30000,
  retries: 3
});
```

**缓存策略**
```javascript
const NodeCache = require('node-cache');

class PaymentCache {
  constructor() {
    this.cache = new NodeCache({ stdTTL: 300 }); // 5分钟缓存
  }

  async getCachedPaymentStatus(paymentId) {
    const cacheKey = `payment_status_${paymentId}`;
    let status = this.cache.get(cacheKey);
    
    if (!status) {
      status = await client.getPaymentStatus(paymentId);
      this.cache.set(cacheKey, status);
    }
    
    return status;
  }

  async invalidatePaymentCache(paymentId) {
    const cacheKey = `payment_status_${paymentId}`;
    this.cache.del(cacheKey);
  }
}
```

## 🚨 紧急故障处理

### 故障分级

```javascript
const INCIDENT_SEVERITY = {
  P1: 'critical', // 系统完全不可用
  P2: 'high',     // 核心功能受影响
  P3: 'medium',   // 部分功能受影响
  P4: 'low'       // 轻微影响
};

const RESPONSE_TIME = {
  P1: 15,  // 15分钟
  P2: 60,  // 1小时
  P3: 240, // 4小时
  P4: 1440 // 24小时
};
```

### 应急响应流程

```javascript
class IncidentManager {
  constructor() {
    this.escalationContacts = {
      P1: ['oncall@company.com', 'cto@company.com'],
      P2: ['engineering@company.com', 'product@company.com'],
      P3: ['team@company.com'],
      P4: ['support@company.com']
    };
  }

  async handleIncident(incident) {
    const severity = this.assessSeverity(incident);
    const responseTime = RESPONSE_TIME[severity];
    
    console.log(`🚨 故障等级: ${severity}, 响应时间: ${responseTime}分钟`);
    
    // 1. 立即响应
    await this.immediateResponse(incident, severity);
    
    // 2. 升级通知
    await this.escalate(incident, severity);
    
    // 3. 临时缓解
    await this.implementWorkaround(incident);
    
    // 4. 根因分析
    const rootCause = await this.analyzeRootCause(incident);
    
    // 5. 修复实施
    await this.implementFix(incident, rootCause);
    
    // 6. 验证修复
    await this.verifyFix(incident);
    
    // 7. 事后总结
    await this.postMortem(incident, rootCause);
  }

  assessSeverity(incident) {
    // 根据影响范围、用户数量、收入影响等评估
    if (incident.affectedUsers > 10000) return 'P1';
    if (incident.affectedUsers > 1000) return 'P2';
    if (incident.affectedUsers > 100) return 'P3';
    return 'P4';
  }

  async immediateResponse(incident, severity) {
    console.log('执行立即响应措施...');
    
    // 记录事件
    await this.logIncident(incident);
    
    // 启用监控
    await this.enableEnhancedMonitoring(incident);
    
    // 准备状态页面
    await this.prepareStatusPage(incident);
  }

  async escalate(incident, severity) {
    const contacts = this.escalationContacts[severity];
    
    for (const contact of contacts) {
      await this.sendAlert(contact, incident, severity);
    }
  }

  async implementWorkaround(incident) {
    console.log('实施临时解决方案...');
    
    switch (incident.type) {
      case 'api_timeout':
        await this.increaseTimeout();
        break;
      case 'high_error_rate':
        await this.enableCircuitBreaker();
        break;
      case 'facilitator_down':
        await this.switchToBackupFacilitator();
        break;
    }
  }
}
```

### 常用修复命令

```bash
#!/bin/bash

echo "=== X402紧急修复脚本 ==="

# 1. 重启服务
echo "重启X402服务..."
sudo systemctl restart x402-api
sudo systemctl restart x402-worker

# 2. 清理缓存
echo "清理Redis缓存..."
redis-cli FLUSHALL

# 3. 重启数据库连接池
echo "重启数据库连接..."
sudo systemctl restart postgresql

# 4. 检查磁盘空间
echo "检查磁盘空间..."
df -h

# 5. 检查内存使用
echo "检查内存使用..."
free -h

# 6. 重启负载均衡器
echo "重启负载均衡器..."
sudo systemctl restart nginx

# 7. 验证服务状态
echo "验证服务状态..."
curl -f https://api.x402.org/health || echo "API服务异常"

echo "修复脚本执行完成"
```

## 📞 获取帮助

### 支持渠道

1. **文档**: 查看完整的[API文档](./api-reference.md)
2. **社区**: 访问[X402开发者社区](https://community.x402.org)
3. **工单系统**: [提交技术支持工单](https://support.x402.org)
4. **紧急联系**: security@x402.org (仅限安全相关问题)

### 报告问题

提交问题时请包含：

```markdown
## 问题描述
简要描述遇到的问题

## 重现步骤
1. 执行的操作
2. 期望的结果
3. 实际的结果

## 环境信息
- SDK版本: 
- Node.js版本: 
- 操作系统: 
- 网络环境: 

## 错误日志
完整的错误日志和堆栈跟踪

## 复现代码
能够重现问题的最小代码示例
```

### 诊断信息收集

```javascript
// 自动收集诊断信息
function collectDiagnosticInfo() {
  return {
    timestamp: new Date().toISOString(),
    environment: {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      uptime: process.uptime()
    },
    configuration: {
      apiKey: process.env.X402_API_KEY ? '已设置' : '未设置',
      network: process.env.X402_NETWORK,
      environment: process.env.NODE_ENV
    },
    system: {
      memory: process.memoryUsage(),
      cpu: process.cpuUsage()
    },
    dependencies: {
      'x402-sdk': require('x402-sdk/package.json').version,
      'ethers': require('ethers/package.json').version
    }
  };
}
```

通过本故障排除手册，您可以快速识别和解决X402支付系统集成过程中遇到的常见问题。如需进一步帮助，请联系技术支持团队。
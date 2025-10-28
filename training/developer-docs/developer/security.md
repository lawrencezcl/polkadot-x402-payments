# 安全性指南

X402支付系统的安全性是重中之重。本指南详细说明了安全最佳实践、威胁模型和防护措施。

## 🔒 核心安全原则

### 1. 最小权限原则

- **API密钥权限**: 只授予必要的API权限
- **签名范围**: 签名消息应包含最小必要信息
- **访问控制**: 实施基于角色的访问控制(RBAC)

### 2. 防御深度

- **多层验证**: 客户端、服务端、链上多层验证
- **冗余检查**: 关键操作实施双重验证
- **监控告警**: 实时监控异常行为

### 3. 零信任架构

- **验证一切**: 每个请求都需要验证
- **假设 breach**: 假设系统可能被攻破
- **最小暴露**: 最小化系统暴露面

## 🔐 API密钥安全

### 生成和存储

```javascript
// ✅ 好的做法：使用环境变量
const API_KEY = process.env.X402_API_KEY;

// ❌ 错误做法：硬编码密钥
const API_KEY = 'sk_live_1234567890abcdef';
```

```python
# ✅ 好的做法：使用环境变量
import os
API_KEY = os.getenv('X402_API_KEY')

# ❌ 错误做法：硬编码密钥
API_KEY = 'sk_live_1234567890abcdef'
```

### 密钥轮换

```javascript
class APIKeyManager {
  constructor() {
    this.currentKey = process.env.X402_API_KEY;
    this.backupKey = process.env.X402_BACKUP_API_KEY;
    this.rotationSchedule = new Map();
  }

  async rotateKey(newKey, oldKeyId) {
    try {
      // 1. 创建新密钥
      const newKeyData = await this.createNewKey();
      
      // 2. 测试新密钥
      await this.testKey(newKeyData.key);
      
      // 3. 逐步切换流量
      await this.graduateKey(newKeyData.key);
      
      // 4. 撤销旧密钥
      await this.revokeKey(oldKeyId);
      
      console.log('密钥轮换成功');
    } catch (error) {
      console.error('密钥轮换失败:', error);
      throw error;
    }
  }

  async createNewKey() {
    // 创建新API密钥的逻辑
    return { key: 'new_api_key', id: 'key_123' };
  }

  async testKey(apiKey) {
    // 测试API密钥是否有效
    const client = new PaymentClient({ apiKey });
    await client.healthCheck();
  }

  async graduateKey(newKey) {
    // 渐进式切换流量
    this.currentKey = newKey;
  }

  async revokeKey(keyId) {
    // 撤销旧密钥
  }
}
```

### 密钥监控

```javascript
class APIKeyMonitor {
  constructor() {
    this.usageThreshold = 1000; // 每小时请求数限制
    this.alertThreshold = 800;  // 告警阈值
  }

  async monitorUsage(apiKey) {
    const usage = await this.getUsageStats(apiKey);
    
    if (usage.requests_per_hour > this.alertThreshold) {
      await this.sendAlert(apiKey, usage);
    }
    
    if (usage.requests_per_hour > this.usageThreshold) {
      await this.rateLimit(apiKey);
    }
  }

  async getUsageStats(apiKey) {
    // 获取API密钥使用统计
    return {
      requests_per_hour: 750,
      last_used: new Date(),
      success_rate: 0.98
    };
  }

  async sendAlert(apiKey, usage) {
    // 发送安全告警
    console.warn(`API密钥使用异常: ${apiKey.substring(0, 10)}...`);
  }

  async rateLimit(apiKey) {
    // 实施速率限制
  }
}
```

## 🔏 签名安全

### 签名验证

```javascript
const crypto = require('crypto');

class SignatureValidator {
  constructor() {
    this.allowedChains = [8453, 84532]; // Base Mainnet, Base Sepolia
    this.maxValidPeriod = 300; // 5分钟
  }

  async validateSignature(signature, paymentOffer, publicKey) {
    try {
      // 1. 验证签名格式
      if (!this.isValidSignatureFormat(signature)) {
        throw new Error('无效的签名格式');
      }

      // 2. 验证时间窗口
      const now = Math.floor(Date.now() / 1000);
      if (now < paymentOffer.valid_after) {
        throw new Error('签名尚未生效');
      }
      if (now > paymentOffer.valid_before) {
        throw new Error('签名已过期');
      }

      // 3. 验证链ID
      if (!this.allowedChains.includes(paymentOffer.chain_id)) {
        throw new Error('不支持的区块链网络');
      }

      // 4. 验证nonce唯一性
      if (await this.isNonceUsed(paymentOffer.nonce)) {
        throw new Error('nonce已被使用');
      }

      // 5. 验证签名内容
      const message = this.constructMessage(paymentOffer);
      const isValid = await this.verifyMessageSignature(
        message, 
        signature, 
        publicKey
      );

      if (!isValid) {
        throw new Error('签名验证失败');
      }

      // 6. 标记nonce为已使用
      await this.markNonceAsUsed(paymentOffer.nonce);

      return true;
    } catch (error) {
      console.error('签名验证失败:', error);
      return false;
    }
  }

  isValidSignatureFormat(signature) {
    return signature && 
           signature.startsWith('0x') && 
           signature.length === 132;
  }

  constructMessage(paymentOffer) {
    return JSON.stringify({
      amount: paymentOffer.amount,
      asset: paymentOffer.asset,
      network: paymentOffer.network,
      payee: paymentOffer.payee,
      validAfter: paymentOffer.valid_after,
      validBefore: paymentOffer.valid_before,
      nonce: paymentOffer.nonce,
      chainId: paymentOffer.chain_id
    });
  }

  async verifyMessageSignature(message, signature, publicKey) {
    // 使用Web3.js或ethers.js验证签名
    const { ethers } = require('ethers');
    
    const recoveredAddress = ethers.utils.verifyMessage(message, signature);
    return recoveredAddress.toLowerCase() === publicKey.toLowerCase();
  }

  async isNonceUsed(nonce) {
    // 检查nonce是否已被使用
    // 在生产环境中应使用Redis或数据库
    return false;
  }

  async markNonceAsUsed(nonce) {
    // 标记nonce为已使用
    // 在生产环境中应使用Redis或数据库
  }
}
```

### 防重放攻击

```javascript
class AntiReplayProtection {
  constructor() {
    this.usedNonces = new Set();
    this.nonceTTL = 3600; // 1小时
    this.nonceCache = new Map();
  }

  async validateNonce(nonce, timestamp) {
    // 1. 检查nonce格式
    if (!this.isValidNonce(nonce)) {
      throw new Error('无效的nonce格式');
    }

    // 2. 检查时间戳
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > 300) { // 5分钟窗口
      throw new Error('时间戳超出允许范围');
    }

    // 3. 检查nonce是否已使用
    if (this.usedNonces.has(nonce)) {
      throw new Error('nonce已被使用');
    }

    // 4. 检查nonce是否在有效期内
    const nonceKey = `nonce_${nonce}`;
    if (this.nonceCache.has(nonceKey)) {
      const expiry = this.nonceCache.get(nonceKey);
      if (now > expiry) {
        this.nonceCache.delete(nonceKey);
      } else {
        throw new Error('nonce已过期');
      }
    }

    // 5. 缓存nonce
    this.usedNonces.add(nonce);
    this.nonceCache.set(nonceKey, now + this.nonceTTL);

    // 6. 定期清理过期nonce
    this.cleanupExpiredNonces();

    return true;
  }

  isValidNonce(nonce) {
    return nonce && 
           nonce.startsWith('0x') && 
           nonce.length === 66; // 32字节hex + 0x前缀
  }

  cleanupExpiredNonces() {
    const now = Math.floor(Date.now() / 1000);
    
    for (const [key, expiry] of this.nonceCache.entries()) {
      if (now > expiry) {
        this.nonceCache.delete(key);
      }
    }
  }
}
```

## 🛡️ 网络安全

### HTTPS强制

```javascript
const helmet = require('helmet');
const express = require('express');

const app = express();

// 安全头设置
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.x402.org"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: []
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// 强制HTTPS
app.use((req, res, next) => {
  if (process.env.NODE_ENV === 'production' && !req.secure) {
    return res.redirect(301, `https://${req.headers.host}${req.url}`);
  }
  next();
});

// 防止点击劫持
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
```

### CORS配置

```javascript
const cors = require('cors');

const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = [
      'https://your-app.com',
      'https://admin.your-app.com'
    ];
    
    // 允许无origin的请求（如移动应用）
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('不允许的CORS请求'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: [
    'Origin',
    'X-Requested-With',
    'Content-Type',
    'Accept',
    'X-API-Key',
    'X-PAYMENT',
    'Authorization'
  ],
  exposedHeaders: [
    'X-Payment-Required',
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining'
  ],
  maxAge: 86400 // 24小时
};

app.use(cors(corsOptions));
```

### 请求限流

```javascript
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');

const redisClient = require('./redis');

// 基本限流
const generalLimiter = rateLimit({
  store: new RedisStore({
    client: redisClient,
    prefix: 'rl:general:'
  }),
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 100, // 最多100个请求
  message: {
    error: 'Too many requests',
    retry_after: '15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false
});

// 支付相关API限流
const paymentLimiter = rateLimit({
  store: new RedisStore({
    client: redisClient,
    prefix: 'rl:payment:'
  }),
  windowMs: 60 * 1000, // 1分钟
  max: 10, // 最多10个支付请求
  message: {
    error: 'Too many payment requests',
    retry_after: '1 minute'
  }
});

// IP特定限流
const ipLimiter = rateLimit({
  store: new RedisStore({
    client: redisClient,
    prefix: 'rl:ip:'
  }),
  windowMs: 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.ip,
  message: {
    error: 'Too many requests from this IP',
    retry_after: '1 minute'
  }
});

app.use('/api', generalLimiter);
app.use('/api/v1/payments', paymentLimiter);
app.use('/api/v1/payments', ipLimiter);
```

## 🔍 数据安全

### 敏感数据处理

```javascript
const crypto = require('crypto');

class DataEncryption {
  constructor() {
    this.algorithm = 'aes-256-gcm';
    this.key = process.env.ENCRYPTION_KEY;
  }

  encrypt(text) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipher(this.algorithm, this.key);
    cipher.setAAD(Buffer.from('x402-data'));
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex')
    };
  }

  decrypt(encryptedData) {
    const decipher = crypto.createDecipher(this.algorithm, this.key);
    decipher.setAAD(Buffer.from('x402-data'));
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  // 脱敏处理
  maskSensitiveData(data) {
    const masked = { ...data };
    
    // 脱敏API密钥
    if (masked.api_key) {
      masked.api_key = masked.api_key.substring(0, 8) + '...' + 
                       masked.api_key.substring(masked.api_key.length - 4);
    }
    
    // 脱敏钱包地址
    if (masked.wallet_address) {
      masked.wallet_address = masked.wallet_address.substring(0, 6) + '...' + 
                             masked.wallet_address.substring(masked.wallet_address.length - 4);
    }
    
    // 脱敏交易哈希
    if (masked.transaction_hash) {
      masked.transaction_hash = masked.transaction_hash.substring(0, 10) + '...' + 
                               masked.transaction_hash.substring(masked.transaction_hash.length - 8);
    }
    
    return masked;
  }
}

// 使用示例
const encryption = new DataEncryption();

// 加密敏感数据
const sensitiveData = {
  api_key: 'sk_live_1234567890abcdef',
  wallet_address: '0x1234567890123456789012345678901234567890',
  transaction_hash: '0xabcdef123456789abcdef123456789abcdef123456789abcdef123456789abcdef'
};

const encrypted = encryption.encrypt(JSON.stringify(sensitiveData));
console.log('加密后的数据:', encrypted);

// 脱敏处理
const masked = encryption.maskSensitiveData(sensitiveData);
console.log('脱敏后的数据:', masked);
```

### 日志安全

```javascript
const winston = require('winston');
const redact = require('redact-secrets');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format((info) => {
      // 脱敏敏感信息
      const redacted = redact(info.message, {
        'api_key': '[API_KEY]',
        'private_key': '[PRIVATE_KEY]',
        'signature': '[SIGNATURE]',
        'password': '[PASSWORD]'
      });
      info.message = redacted;
      return info;
    })(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ 
      filename: 'logs/security.log',
      level: 'warn'
    }),
    new winston.transports.File({ 
      filename: 'logs/combined.log' 
    })
  ]
});

// 安全事件记录
class SecurityLogger {
  static logSuspiciousActivity(activity, details) {
    logger.warn('可疑活动检测', {
      type: 'suspicious_activity',
      activity,
      details,
      timestamp: new Date().toISOString(),
      severity: 'high'
    });
  }

  static logFailedAuthentication(attempt, reason) {
    logger.warn('认证失败', {
      type: 'auth_failure',
      attempt,
      reason,
      timestamp: new Date().toISOString(),
      severity: 'medium'
    });
  }

  static logPaymentAnomaly(paymentId, anomaly) {
    logger.error('支付异常', {
      type: 'payment_anomaly',
      payment_id: paymentId,
      anomaly,
      timestamp: new Date().toISOString(),
      severity: 'high'
    });
  }

  static logSecurityBreach(breach) {
    logger.error('安全漏洞', {
      type: 'security_breach',
      breach,
      timestamp: new Date().toISOString(),
      severity: 'critical'
    });
  }
}
```

## 🚨 威胁检测和防护

### 异常检测

```javascript
class AnomalyDetector {
  constructor() {
    this.thresholds = {
      payment_frequency: 10, // 每分钟最大支付次数
      amount_deviation: 3,   // 金额标准差倍数
      signature_failure_rate: 0.1, // 签名失败率阈值
      concurrent_payments: 5  // 最大并发支付数
    };
  }

  async detectAnomalies(userId, activity) {
    const anomalies = [];

    // 检测支付频率异常
    const paymentFrequency = await this.getPaymentFrequency(userId);
    if (paymentFrequency > this.thresholds.payment_frequency) {
      anomalies.push({
        type: 'high_payment_frequency',
        severity: 'high',
        details: { frequency: paymentFrequency }
      });
    }

    // 检测金额异常
    const amountAnomaly = await this.detectAmountAnomaly(userId, activity.amount);
    if (amountAnomaly.isAnomaly) {
      anomalies.push({
        type: 'unusual_amount',
        severity: amountAnomaly.severity,
        details: amountAnomaly.details
      });
    }

    // 检测签名失败率
    const failureRate = await this.getSignatureFailureRate(userId);
    if (failureRate > this.thresholds.signature_failure_rate) {
      anomalies.push({
        type: 'high_signature_failure_rate',
        severity: 'medium',
        details: { failure_rate: failureRate }
      });
    }

    // 检测并发支付异常
    const concurrentPayments = await this.getConcurrentPayments(userId);
    if (concurrentPayments > this.thresholds.concurrent_payments) {
      anomalies.push({
        type: 'too_many_concurrent_payments',
        severity: 'medium',
        details: { concurrent_count: concurrentPayments }
      });
    }

    return anomalies;
  }

  async getPaymentFrequency(userId, windowMinutes = 5) {
    // 获取用户在指定时间窗口内的支付次数
    return 5; // 示例返回值
  }

  async detectAmountAnomaly(userId, amount) {
    // 检测金额是否异常
    const historicalAmounts = await this.getHistoricalAmounts(userId);
    const mean = historicalAmounts.reduce((a, b) => a + b) / historicalAmounts.length;
    const stdDev = Math.sqrt(
      historicalAmounts.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / 
      historicalAmounts.length
    );

    const deviation = Math.abs(amount - mean) / stdDev;
    
    return {
      isAnomaly: deviation > this.thresholds.amount_deviation,
      severity: deviation > 5 ? 'high' : 'medium',
      details: { amount, mean, stdDev, deviation }
    };
  }

  async getHistoricalAmounts(userId) {
    // 获取历史支付金额
    return [0.001, 0.002, 0.001, 0.003, 0.001]; // 示例数据
  }

  async getSignatureFailureRate(userId) {
    // 获取签名失败率
    return 0.05; // 5%
  }

  async getConcurrentPayments(userId) {
    // 获取并发支付数
    return 3; // 示例返回值
  }
}
```

### 自动防护

```javascript
class AutoProtection {
  constructor() {
    this.detector = new AnomalyDetector();
    this.actions = {
      rate_limit: this.applyRateLimit.bind(this),
      suspend_account: this.suspendAccount.bind(this),
      require_verification: this.requireVerification.bind(this),
      alert_admin: this.alertAdmin.bind(this)
    };
  }

  async handleSuspiciousActivity(userId, activity) {
    try {
      const anomalies = await this.detector.detectAnomalies(userId, activity);
      
      for (const anomaly of anomalies) {
        await this.executeProtection(anomaly, userId);
      }
      
      // 记录安全事件
      await this.logSecurityEvent(userId, anomalies);
      
    } catch (error) {
      console.error('自动防护处理失败:', error);
    }
  }

  async executeProtection(anomaly, userId) {
    const action = this.getProtectionAction(anomaly);
    
    try {
      await this.actions[action](userId, anomaly);
      console.log(`执行防护措施: ${action} for user ${userId}`);
    } catch (error) {
      console.error(`防护措施执行失败: ${action}`, error);
    }
  }

  getProtectionAction(anomaly) {
    const actionMap = {
      'high_payment_frequency': 'rate_limit',
      'unusual_amount': 'require_verification',
      'high_signature_failure_rate': 'suspend_account',
      'too_many_concurrent_payments': 'rate_limit'
    };

    return actionMap[anomaly.type] || 'alert_admin';
  }

  async applyRateLimit(userId, anomaly) {
    // 实施速率限制
    const redis = require('./redis');
    await redis.setex(`rate_limit:${userId}`, 3600, 'limited');
  }

  async suspendAccount(userId, anomaly) {
    // 暂停账户
    const database = require('./database');
    await database.updateUser(userId, { 
      status: 'suspended',
      suspension_reason: anomaly.type,
      suspended_at: new Date()
    });
  }

  async requireVerification(userId, anomaly) {
    // 要求额外验证
    const redis = require('./redis');
    await redis.setex(`verification_required:${userId}`, 1800, 'true');
  }

  async alertAdmin(anomaly, userId) {
    // 告警管理员
    const email = require('./email');
    await email.sendAdminAlert({
      subject: '安全异常检测',
      user_id: userId,
      anomaly,
      timestamp: new Date()
    });
  }

  async logSecurityEvent(userId, anomalies) {
    const database = require('./database');
    await database.insertSecurityEvent({
      user_id: userId,
      anomalies,
      timestamp: new Date(),
      resolved: false
    });
  }
}
```

## 🔒 最佳实践清单

### 开发阶段

- [ ] 所有API通信使用HTTPS
- [ ] API密钥存储在环境变量中
- [ ] 实施输入验证和清理
- [ ] 使用参数化查询防止SQL注入
- [ ] 实施适当的错误处理，避免信息泄露
- [ ] 记录安全相关日志
- [ ] 实施速率限制
- [ ] 使用安全的随机数生成器
- [ ] 验证所有用户输入
- [ ] 实施CSRF保护

### 部署阶段

- [ ] 使用最新的依赖版本
- [ ] 实施安全头设置
- [ ] 配置防火墙规则
- [ ] 启用审计日志
- [ ] 设置监控和告警
- [ ] 实施备份和恢复策略
- [ ] 配置SSL/TLS证书
- [ ] 实施访问控制
- [ ] 设置入侵检测系统
- [ ] 定期安全扫描

### 运营阶段

- [ ] 监控异常活动
- [ ] 定期更新安全策略
- [ ] 实施密钥轮换
- [ ] 备份重要数据
- [ ] 培训开发团队安全意识
- [ ] 定期安全审计
- [ ] 实施事件响应计划
- [ ] 监控第三方依赖安全
- [ ] 定期渗透测试
- [ ] 更新安全文档

## 🚨 事件响应

### 安全事件分类

```javascript
const SECURITY_EVENTS = {
  LOW: 'low',
  MEDIUM: 'medium', 
  HIGH: 'high',
  CRITICAL: 'critical'
};

const RESPONSE_ACTIONS = {
  [SECURITY_EVENTS.LOW]: ['log', 'monitor'],
  [SECURITY_EVENTS.MEDIUM]: ['log', 'alert', 'monitor'],
  [SECURITY_EVENTS.HIGH]: ['log', 'alert', 'investigate', 'contain'],
  [SECURITY_EVENTS.CRITICAL]: ['log', 'alert', 'immediate_response', 'contain', 'recover']
};
```

### 事件响应流程

```javascript
class IncidentResponse {
  constructor() {
    this.responseTeam = [
      'security@your-company.com',
      'admin@your-company.com'
    ];
  }

  async handleSecurityIncident(incident) {
    const severity = this.assessSeverity(incident);
    const actions = RESPONSE_ACTIONS[severity];

    // 1. 立即响应
    if (actions.includes('immediate_response')) {
      await this.immediateResponse(incident);
    }

    // 2. 遏制
    if (actions.includes('contain')) {
      await this.containThreat(incident);
    }

    // 3. 告警
    if (actions.includes('alert')) {
      await this.sendAlert(incident, severity);
    }

    // 4. 记录
    if (actions.includes('log')) {
      await this.logIncident(incident, severity);
    }

    // 5. 监控
    if (actions.includes('monitor')) {
      await this.enhancedMonitoring(incident);
    }

    // 6. 调查
    if (actions.includes('investigate')) {
      await this.investigate(incident);
    }

    // 7. 恢复
    if (actions.includes('recover')) {
      await this.recover(incident);
    }
  }

  assessSeverity(incident) {
    // 根据事件类型、影响范围等因素评估严重程度
    if (incident.type === 'data_breach') return SECURITY_EVENTS.CRITICAL;
    if (incident.type === 'payment_fraud') return SECURITY_EVENTS.HIGH;
    if (incident.type === 'unusual_activity') return SECURITY_EVENTS.MEDIUM;
    return SECURITY_EVENTS.LOW;
  }

  async immediateResponse(incident) {
    // 立即响应措施
    console.log('执行立即响应措施:', incident);
  }

  async containThreat(incident) {
    // 威胁遏制措施
    console.log('执行威胁遏制:', incident);
  }

  async sendAlert(incident, severity) {
    // 发送告警
    console.log('发送安全告警:', { incident, severity });
  }

  async logIncident(incident, severity) {
    // 记录事件
    console.log('记录安全事件:', { incident, severity });
  }

  async enhancedMonitoring(incident) {
    // 增强监控
    console.log('启用增强监控:', incident);
  }

  async investigate(incident) {
    // 调查事件
    console.log('调查安全事件:', incident);
  }

  async recover(incident) {
    // 系统恢复
    console.log('执行系统恢复:', incident);
  }
}
```

遵循这些安全最佳实践可以显著提高X402支付系统的安全性，保护用户资金和数据安全。
# 故障排除指南

本指南帮助您快速诊断和解决X402支付系统使用过程中遇到的常见问题。

## 📋 目录

### 快速诊断
- [问题分类速查](#问题分类速查)
- [诊断工具](#诊断工具)
- [常见错误代码](#常见错误代码)

### 按问题类型分类
- [账户问题](#账户问题)
- [支付问题](#支付问题)
- [钱包连接问题](#钱包连接问题)
- [API集成问题](#api集成问题)
- [网络连接问题](#网络连接问题)
- [性能问题](#性能问题)

### 高级故障排除
- [日志分析](#日志分析)
- [网络抓包](#网络抓包)
- [性能分析](#性能分析)
- [安全事件处理](#安全事件处理)

## 🚨 问题分类速查

### 🔴 紧急问题 (立即处理)
```
问题类型                    解决方案
账户被盗                  立即冻结账户 + 修改密码
资金异常转移              联系客服 + 保留证据
系统完全无法访问          检查系统状态 + 等待恢复
大量交易失败              检查网络 + 重试操作
```

### 🟡 重要问题 (30分钟内处理)
```
问题类型                    解决方案
支付确认缓慢              调整费用等级 + 耐心等待
钱包连接失败              重启钱包 + 检查权限
API调用频繁失败           检查频率限制 + 实现重试
页面加载缓慢              清理缓存 + 更换网络
```

### 🟢 一般问题 (2小时内处理)
```
问题类型                    解决方案
界面显示异常              刷新页面 + 清除缓存
通知接收不到              检查通知设置 + 重新授权
小功能异常                重启应用 + 等待更新
文档不清楚               查看FAQ + 联系文档团队
```

## 🔧 诊断工具

### 系统状态检查
```bash
# 检查系统状态
curl https://status.x402.org/api/v2/status.json

# 检查API可用性
curl -H "Authorization: Bearer YOUR_API_KEY" \
     https://api.x402.org/v2/health

# 检查区块链网络状态
curl https://api.x402.org/v2/networks/status
```

### 浏览器诊断工具
```javascript
// 检查钱包连接
console.log('Wallet connected:', window.ethereum.isConnected());
console.log('Wallet accounts:', await window.ethereum.request({method: 'eth_accounts'}));

// 检查网络连接
console.log('Network:', await window.ethereum.request({method: 'eth_chainId'}));

// 检查余额
const balance = await window.ethereum.request({
  method: 'eth_getBalance',
  params: ['0x...', 'latest']
});
console.log('Balance:', balance);
```

### 网络诊断
```bash
# 检查DNS解析
nslookup api.x402.org

# 检查网络连通性
ping api.x402.org

# 检查端口连通性
telnet api.x402.org 443

# 跟踪路由
traceroute api.x402.org
```

## ❌ 常见错误代码

### 账户相关错误
```
1001: ACCOUNT_NOT_FOUND
原因: 账户不存在或已被删除
解决: 检查账户ID或重新注册

1002: ACCOUNT_DISABLED
原因: 账户被禁用
解决: 联系客服了解原因并申请恢复

1003: ACCOUNT_VERIFICATION_REQUIRED
原因: 需要完成账户验证
解决: 完成邮箱/手机验证

1004: INSUFFICIENT_PERMISSIONS
原因: 权限不足
解决: 联系管理员分配权限
```

### 支付相关错误
```
2001: INSUFFICIENT_BALANCE
原因: 余额不足
解决: 充值或降低支付金额

2002: INVALID_RECIPIENT
原因: 收款地址无效
解决: 检查地址格式和网络匹配

2003: PAYMENT_TOO_SMALL
原因: 支付金额小于最小限制
解决: 增加支付金额

2004: PAYMENT_TOO_LARGE
原因: 支付金额超过限额
解决: 分批支付或申请限额提升

2005: NETWORK_UNAVAILABLE
原因: 网络不可用
解决: 等待网络恢复或切换网络

2006: TRANSACTION_REJECTED
原因: 交易被拒绝
解决: 检查交易详情并重新提交
```

### API相关错误
```
3001: INVALID_API_KEY
原因: API密钥无效
解决: 检查API密钥是否正确

3002: API_KEY_EXPIRED
原因: API密钥已过期
解决: 生成新的API密钥

3003: RATE_LIMIT_EXCEEDED
原因: 超出API调用频率限制
解决: 实现指数退避重试

3004: INVALID_REQUEST
原因: 请求参数无效
解决: 检查请求参数格式

3005: WEBHOOK_VERIFICATION_FAILED
原因: Webhook签名验证失败
解决: 检查签名密钥和算法
```

### 网络相关错误
```
4001: CONNECTION_TIMEOUT
原因: 连接超时
解决: 检查网络连接，增加超时时间

4002: DNS_RESOLUTION_FAILED
原因: DNS解析失败
解决: 检查DNS设置或更换DNS服务器

4003: SSL_HANDSHAKE_FAILED
原因: SSL握手失败
解决: 检查证书或更新浏览器

4004: NETWORK_UNREACHABLE
原因: 网络不可达
解决: 检查防火墙和网络设置
```

## 👤 账户问题

### 账户无法登录

#### 问题现象
- 输入正确密码仍无法登录
- 显示"用户名或密码错误"
- 页面一直加载或跳转

#### 诊断步骤
```bash
# 1. 检查账户状态
curl -X GET https://api.x402.org/v2/users/me \
     -H "Authorization: Bearer YOUR_TOKEN"

# 2. 检查登录历史
# 在账户设置中查看登录记录

# 3. 检查账户验证状态
# 确认邮箱和手机号已验证
```

#### 解决方案
1. **密码问题**:
   - 使用"忘记密码"功能重置
   - 检查键盘大小写锁定
   - 尝试复制粘贴密码

2. **账户状态**:
   - 检查账户是否被冻结
   - 完成必要的身份验证
   - 联系客服确认状态

3. **浏览器问题**:
   - 清除浏览器缓存和Cookie
   - 禁用浏览器扩展
   - 使用隐私/无痕模式

### 双重验证失败

#### 问题现象
- 2FA验证码无效
- 无法接收验证码
- 验证设备丢失

#### 解决方案
1. **验证码问题**:
   - 检查时间同步（时区设置）
   - 重新同步Google Authenticator
   - 使用备用验证码

2. **接收问题**:
   - 检查手机信号和短信存储
   - 确认手机号码正确
   - 尝试语音验证码

3. **设备丢失**:
   - 使用备用验证码登录
   - 重新绑定新设备
   - 联系客服重置2FA

## 💰 支付问题

### 支付一直处于待确认状态

#### 问题现象
- 交易已发送但长时间未确认
- 状态显示"处理中"或"待确认"

#### 诊断方法
```javascript
// 检查交易状态
const txHash = '0x...';
const status = await client.transactions.getStatus(txHash);
console.log('Transaction status:', status);

// 检查网络拥堵情况
const networkStatus = await client.networks.getStatus('ethereum');
console.log('Network congestion:', networkStatus.congestion);
```

#### 解决方案
1. **等待确认**:
   - 耐心等待，网络确认需要时间
   - Ethereum通常需要3-5分钟
   - 避免重复发送交易

2. **加速确认**:
   - 提高交易费用（加速费）
   - 使用快速费用等级
   - 考虑切换到其他网络

3. **取消交易**:
   - 如果交易还未确认，可以尝试取消
   - 发送金额为0的同名交易
   - 注意：取消操作不可逆

### 支付失败

#### 常见失败原因
1. **余额不足**:
   - 检查账户余额
   - 确认余额包含网络费用
   - 充值后重试

2. **地址错误**:
   - 验证收款地址格式
   - 确认地址网络匹配
   - 检查地址是否有效

3. **网络问题**:
   - 检查网络连接状态
   - 尝试切换网络
   - 等待网络恢复

#### 解决方案
```javascript
// 详细错误处理
try {
  const payment = await client.payments.create(data);
} catch (error) {
  console.error('Payment failed:', error);
  
  switch(error.code) {
    case 'INSUFFICIENT_BALANCE':
      // 余额不足处理
      await showInsufficientBalanceDialog();
      break;
      
    case 'INVALID_RECIPIENT':
      // 地址错误处理
      await showInvalidAddressDialog();
      break;
      
    case 'NETWORK_ERROR':
      // 网络错误处理
      await retryWithBackoff();
      break;
  }
}
```

## 💳 钱包连接问题

### MetaMask连接失败

#### 问题现象
- 点击连接钱包无响应
- MetaMask弹窗未出现
- 连接后立即断开

#### 诊断步骤
```javascript
// 检查MetaMask是否安装
if (typeof window.ethereum !== 'undefined') {
  console.log('MetaMask is installed');
} else {
  console.log('MetaMask is not installed');
}

// 检查连接状态
const isConnected = await window.ethereum.isConnected();
console.log('Wallet connected:', isConnected);

// 获取账户信息
const accounts = await window.ethereum.request({
  method: 'eth_accounts'
});
console.log('Accounts:', accounts);
```

#### 解决方案
1. **安装检查**:
   - 确认MetaMask已正确安装
   - 检查浏览器扩展是否启用
   - 刷新页面重试

2. **权限问题**:
   - 在MetaMask中允许网站连接
   - 检查浏览器权限设置
   - 尝试手动连接

3. **网络问题**:
   - 切换到支持的区块链网络
   - 检查网络连接状态
   - 重启MetaMask扩展

### WalletConnect连接问题

#### 问题现象
- 二维码扫描失败
- 连接超时
- 移动端无响应

#### 解决方案
1. **二维码问题**:
   - 确保相机权限已授权
   - 检查二维码清晰度
   - 尝试重新生成二维码

2. **超时问题**:
   - 增加连接超时时间
   - 检查移动端网络连接
   - 重试连接过程

3. **移动端问题**:
   - 确保WalletConnect应用已安装
   - 检查应用版本兼容性
   - 重启移动端应用

## 💻 API集成问题

### API调用返回401错误

#### 问题原因
- API密钥无效或过期
- 认证头格式错误
- 权限不足

#### 诊断方法
```bash
# 测试API密钥
curl -H "Authorization: Bearer YOUR_API_KEY" \
     https://api.x402.org/v2/users/me

# 检查密钥权限
curl -H "Authorization: Bearer YOUR_API_KEY" \
     https://api.x402.org/v2/keys/permissions
```

#### 解决方案
1. **密钥问题**:
   - 检查API密钥是否正确复制
   - 确认密钥未过期
   - 重新生成API密钥

2. **认证格式**:
   ```javascript
   // 正确的认证格式
   const response = await fetch('https://api.x402.org/v2/payments', {
     method: 'POST',
     headers: {
       'Authorization': `Bearer ${apiKey}`,
       'Content-Type': 'application/json'
     },
     body: JSON.stringify(data)
   });
   ```

### Webhook接收不到

#### 问题诊断
```javascript
// 检查Webhook配置
const webhooks = await client.webhooks.list();
console.log('Configured webhooks:', webhooks);

// 测试Webhook端点
const testEvent = {
  type: 'payment.completed',
  data: { paymentId: 'test_123' }
};

const response = await fetch('YOUR_WEBHOOK_URL', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Signature': signWebhook(testEvent, webhookSecret)
  },
  body: JSON.stringify(testEvent)
});

console.log('Webhook response status:', response.status);
```

#### 解决方案
1. **URL可访问性**:
   - 确保Webhook URL公网可访问
   - 检查防火墙和端口设置
   - 使用HTTPS协议

2. **签名验证**:
   - 检查签名算法是否正确
   - 验证签名密钥是否匹配
   - 处理时序问题

3. **错误处理**:
   - 实现重试机制
   - 记录Webhook日志
   - 监控Webhook状态

## 🌐 网络连接问题

### 页面加载缓慢

#### 诊断方法
```javascript
// 检查网络性能
const startTime = performance.now();
fetch('https://api.x402.org/v2/health')
  .then(response => response.json())
  .then(data => {
    const endTime = performance.now();
    console.log('API response time:', endTime - startTime, 'ms');
  });

// 检查资源加载
window.addEventListener('load', () => {
  const navigation = performance.getEntriesByType('navigation')[0];
  console.log('Page load time:', navigation.loadEventEnd - navigation.fetchStart);
});
```

#### 解决方案
1. **网络优化**:
   - 使用CDN加速
   - 启用Gzip压缩
   - 优化图片和资源

2. **缓存策略**:
   ```javascript
   // 启用浏览器缓存
   const response = await fetch('/api/data', {
     headers: {
       'Cache-Control': 'max-age=3600'
     }
   });
   ```

3. **代码优化**:
   - 减少API调用次数
   - 实现数据缓存
   - 使用懒加载

### 间歇性连接断开

#### 问题原因
- 网络信号不稳定
- 代理服务器问题
- DNS解析异常

#### 解决方案
1. **网络检查**:
   ```bash
   # 检查网络稳定性
   ping -c 10 api.x402.org
   
   # 检查DNS解析
   nslookup api.x402.org
   
   # 检查代理设置
   echo $HTTP_PROXY
   echo $HTTPS_PROXY
   ```

2. **重连机制**:
   ```javascript
   class ConnectionManager {
     constructor() {
       this.maxRetries = 3;
       this.retryDelay = 1000;
     }
     
     async makeRequest(url, options) {
       for (let i = 0; i < this.maxRetries; i++) {
         try {
           return await fetch(url, options);
         } catch (error) {
           if (i === this.maxRetries - 1) throw error;
           await this.delay(this.retryDelay * Math.pow(2, i));
         }
       }
     }
     
     delay(ms) {
       return new Promise(resolve => setTimeout(resolve, ms));
     }
   }
   ```

## 📊 日志分析

### 客户端日志分析

#### 浏览器控制台日志
```javascript
// 启用详细日志
localStorage.setItem('x402-debug', 'true');

// 查看错误日志
console.group('X402 Error Log');
console.error('Error details:', error);
console.error('Stack trace:', error.stack);
console.groupEnd();

// 网络请求日志
const originalFetch = window.fetch;
window.fetch = async function(...args) {
  console.log('Request:', args);
  const response = await originalFetch.apply(this, args);
  console.log('Response:', response.status, response.statusText);
  return response;
};
```

#### 日志级别设置
```javascript
// 设置日志级别
const logger = {
  debug: (...args) => console.debug('[DEBUG]', ...args),
  info: (...args) => console.info('[INFO]', ...args),
  warn: (...args) => console.warn('[WARN]', ...args),
  error: (...args) => console.error('[ERROR]', ...args)
};

// 根据环境控制日志输出
if (process.env.NODE_ENV === 'development') {
  logger.debug('Debug information:', debugData);
}
```

### 服务器端日志分析

#### 错误日志模式
```bash
# 查看错误日志
tail -f /var/log/x402/error.log

# 搜索特定错误
grep "INSUFFICIENT_BALANCE" /var/log/x402/error.log

# 统计错误频率
awk '{print $4}' /var/log/x402/error.log | sort | uniq -c | sort -nr

# 分析响应时间
awk '{print $NF}' /var/log/x402/access.log | sort -n
```

#### 日志分析脚本
```bash
#!/bin/bash
# 日志分析脚本

LOG_FILE="/var/log/x402/app.log"
DATE=$(date +%Y-%m-%d)

echo "=== $DATE 日志分析报告 ==="

# 错误统计
echo "错误统计:"
grep "ERROR" $LOG_FILE | grep $DATE | wc -l

# 警告统计
echo "警告统计:"
grep "WARN" $LOG_FILE | grep $DATE | wc -l

# 响应时间统计
echo "平均响应时间:"
grep "Response time:" $LOG_FILE | grep $DATE | awk '{sum+=$NF; count++} END {print sum/count}ms'

# 热门API
echo "热门API:"
grep "API call:" $LOG_FILE | grep $DATE | awk '{print $NF}' | sort | uniq -c | sort -nr | head -10
```

## 🔍 网络抓包

### HTTP请求分析

#### 使用Chrome DevTools
1. 打开开发者工具 (F12)
2. 切换到Network标签
3. 筛选X402相关请求
4. 查看请求/响应详情
5. 分析请求头和状态码

#### 使用curl命令
```bash
# 详细请求信息
curl -v -X POST https://api.x402.org/v2/payments \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"amount":"10.00","currency":"USDC"}'

# 保存响应头
curl -I https://api.x402.org/v2/health

# 跟踪重定向
curl -L https://api.x402.org/v2/redirect-test
```

### WebSocket连接分析

#### 连接状态监控
```javascript
// WebSocket连接监控
const ws = new WebSocket('wss://api.x402.org/v2/ws');

ws.onopen = () => {
  console.log('WebSocket connected');
  startHeartbeat();
};

ws.onclose = (event) => {
  console.log('WebSocket disconnected:', event.code, event.reason);
  attemptReconnect();
};

ws.onerror = (error) => {
  console.error('WebSocket error:', error);
};

function startHeartbeat() {
  setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({type: 'ping'}));
    }
  }, 30000);
}
```

## ⚡ 性能分析

### 前端性能监控

#### 核心指标监控
```javascript
// 页面加载性能
const observer = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    if (entry.entryType === 'navigation') {
      console.log('Page load time:', entry.loadEventEnd - entry.fetchStart);
      console.log('DOM ready:', entry.domContentLoadedEventEnd - entry.fetchStart);
    }
  }
});

observer.observe({entryTypes: ['navigation']});

// API响应时间监控
const originalFetch = window.fetch;
window.fetch = async function(...args) {
  const start = performance.now();
  try {
    const response = await originalFetch.apply(this, args);
    const duration = performance.now() - start;
    console.log(`API call to ${args[0]} took ${duration}ms`);
    return response;
  } catch (error) {
    const duration = performance.now() - start;
    console.error(`API call to ${args[0]} failed after ${duration}ms:`, error);
    throw error;
  }
};
```

### 后端性能分析

#### 数据库查询优化
```sql
-- 慢查询分析
SELECT query, mean_time, calls, total_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;

-- 连接池状态
SELECT state, count(*)
FROM pg_stat_activity
GROUP BY state;

-- 索引使用情况
SELECT schemaname, tablename, indexname, idx_scan, idx_tup_read, idx_tup_fetch
FROM pg_stat_user_indexes
ORDER BY idx_scan DESC;
```

#### 内存使用分析
```javascript
// Node.js内存监控
const used = process.memoryUsage();
console.log('Memory usage:', {
  rss: Math.round(used.rss / 1024 / 1024) + 'MB',
  heapTotal: Math.round(used.heapTotal / 1024 / 1024) + 'MB',
  heapUsed: Math.round(used.heapUsed / 1024 / 1024) + 'MB',
  external: Math.round(used.external / 1024 / 1024) + 'MB'
});

// 垃圾回收监控
if (global.gc) {
  global.gc();
  console.log('Garbage collected');
}
```

## 🛡️ 安全事件处理

### 可疑活动检测

#### 异常登录监控
```javascript
// 登录异常检测
const suspiciousActivity = {
  multipleFailedLogins: false,
  unusualLocation: false,
  deviceChange: false,
  timeAnomaly: false
};

function checkLoginActivity(loginData) {
  // 检查失败登录次数
  if (loginData.failedAttempts > 5) {
    suspiciousActivity.multipleFailedLogins = true;
  }
  
  // 检查登录地点
  if (!isKnownLocation(loginData.ipAddress)) {
    suspiciousActivity.unusualLocation = true;
  }
  
  // 检查设备指纹
  if (!isKnownDevice(loginData.deviceFingerprint)) {
    suspiciousActivity.deviceChange = true;
  }
  
  // 检查登录时间
  if (isUnusualTime(loginData.timestamp)) {
    suspiciousActivity.timeAnomaly = true;
  }
  
  if (Object.values(suspiciousActivity).some(Boolean)) {
    alertSecurityTeam(suspiciousActivity);
  }
}
```

#### 交易异常监控
```javascript
// 交易异常检测
function detectAnomalousTransaction(transaction) {
  const anomalies = [];
  
  // 大额交易检测
  if (transaction.amount > transaction.user.averageAmount * 10) {
    anomalies.push('LARGE_AMOUNT');
  }
  
  // 频繁交易检测
  if (transaction.user.recentTransactions > 50) {
    anomalies.push('HIGH_FREQUENCY');
  }
  
  // 新地址交易
  if (transaction.recipient.isNew) {
    anomalies.push('NEW_RECIPIENT');
  }
  
  // 时间异常
  if (isOffHours(transaction.timestamp)) {
    anomalies.push('OFF_HOURS');
  }
  
  return anomalies;
}
```

### 应急响应流程

#### 安全事件分级
```javascript
const securityLevels = {
  LOW: {
    description: '低风险事件',
    responseTime: '2小时',
    actions: ['记录日志', '监控观察']
  },
  MEDIUM: {
    description: '中风险事件',
    responseTime: '30分钟',
    actions: ['立即响应', '用户通知', '临时限制']
  },
  HIGH: {
    description: '高风险事件',
    responseTime: '15分钟',
    actions: ['紧急响应', '账户冻结', '安全团队介入']
  },
  CRITICAL: {
    description: '严重安全事件',
    responseTime: '5分钟',
    actions: ['立即响应', '系统隔离', '管理层通知']
  }
};
```

#### 响应脚本
```bash
#!/bin/bash
# 安全事件响应脚本

SECURITY_LEVEL=$1
INCIDENT_ID=$2

case $SECURITY_LEVEL in
  "CRITICAL")
    echo "严重安全事件: $INCIDENT_ID"
    # 立即隔离系统
    ./scripts/isolate_system.sh
    # 通知安全团队
    ./scripts/notify_security_team.sh $INCIDENT_ID
    # 启动应急响应
    ./scripts/start_emergency_response.sh $INCIDENT_ID
    ;;
  "HIGH")
    echo "高风险事件: $INCIDENT_ID"
    # 冻结相关账户
    ./scripts/freeze_accounts.sh $INCIDENT_ID
    # 通知用户
    ./scripts/notify_users.sh $INCIDENT_ID
    ;;
  "MEDIUM")
    echo "中风险事件: $INCIDENT_ID"
    # 增加监控
    ./scripts/increase_monitoring.sh $INCIDENT_ID
    ;;
  *)
    echo "未知安全级别: $SECURITY_LEVEL"
    ;;
esac
```

## 📞 获取支持

### 问题反馈渠道
- **在线客服**: 工作日 9:00-18:00
- **邮件支持**: support@x402.org
- **紧急联系**: emergency@x402.org
- **社区论坛**: https://forum.x402.org

### 反馈信息要求
提交问题时请提供：
1. **问题描述**: 详细描述问题现象
2. **重现步骤**: 具体的操作步骤
3. **环境信息**: 浏览器版本、操作系统等
4. **错误日志**: 相关的错误信息
5. **截图**: 问题现象的截图

### 问题跟踪
- 所有问题都会分配唯一ID
- 可通过ID查询处理进度
- 定期更新处理状态
- 问题解决后提供详细报告

---

*如果您遇到的问题不在此指南中，请[联系技术支持](contact-support.md)*
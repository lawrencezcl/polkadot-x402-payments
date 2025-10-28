# X402支付系统性能测试配置指南

## 📋 概述

本文档详细说明了X402支付系统性能测试套件的配置方法、参数调优和最佳实践。

---

## 🛠️ 基础配置

### 1. 环境配置

#### 系统要求
- **Node.js**: 14.0+ 
- **内存**: 建议4GB+
- **网络**: 稳定的互联网连接
- **操作系统**: Linux/macOS/Windows

#### 依赖安装
```bash
cd testing/performance
npm install
```

### 2. 目标系统配置

在 `configs/performance-config.json` 中配置目标系统：

```json
{
  "baseURL": "https://your-domain.com",
  "apiURL": "https://your-domain.com/api",
  "testConfig": {
    "loadTests": {
      "light": {
        "connections": 10,
        "pipelining": 1,
        "duration": 30,
        "warmup": 5
      }
    }
  }
}
```

---

## ⚙️ 详细配置参数

### 负载测试配置 (Load Tests)

#### 轻负载测试
```json
"light": {
  "connections": 10,        // 并发连接数
  "pipelining": 1,          // 管道深度
  "duration": 30,           // 测试持续时间(秒)
  "warmup": 5,              // 预热时间(秒)
  "rampUp": 10              // 渐进启动时间(秒)
}
```

#### 中负载测试
```json
"medium": {
  "connections": 50,
  "pipelining": 1,
  "duration": 60,
  "warmup": 10,
  "rampUp": 20
}
```

#### 重负载测试
```json
"heavy": {
  "connections": 100,
  "pipelining": 1,
  "duration": 60,
  "warmup": 10,
  "rampUp": 20
}
```

### 压力测试配置 (Stress Tests)

#### 逐步增压测试
```json
"gradual": {
  "startConnections": 10,   // 起始连接数
  "maxConnections": 500,    // 最大连接数
  "increment": 20,          // 每次增加连接数
  "duration": 10,           // 每步测试时间(秒)
  "stepDuration": 30        // 完整步骤时间(秒)
}
```

#### 极限压力测试
```json
"extreme": {
  "connections": 1000,      // 极限并发数
  "pipelining": 1,
  "duration": 30,
  "rampUp": 15
}
```

### 稳定性测试配置 (Endurance Tests)

```json
"stability": {
  "connections": 20,        // 稳定并发数
  "pipelining": 1,
  "duration": 300,          // 5分钟长时间测试
  "warmup": 30              // 充分预热
}
```

### 峰值测试配置 (Spike Tests)

```json
"burst": {
  "normalConnections": 10,   // 正常流量连接数
  "spikeConnections": 200,   // 峰值流量连接数
  "normalDuration": 20,      // 正常流量持续时间
  "spikeDuration": 20,       // 峰值流量持续时间
  "recoveryDuration": 20     // 恢复阶段持续时间
}
```

### 容量测试配置 (Volume Tests)

#### 大数据量测试
```json
"largePayload": {
  "payloadSize": "large",    // 大数据量标识
  "requestCount": 100        // 测试请求数量
}
```

#### 并发用户测试
```json
"concurrentUsers": {
  "concurrentUsers": 500,    // 并发用户数
  "duration": 120            // 测试持续时间
}
```

---

## 📊 性能阈值配置

### 响应时间阈值
```json
"responseTime": {
  "p50": 200,    // 50%请求响应时间 < 200ms
  "p95": 500,    // 95%请求响应时间 < 500ms
  "p99": 1000    // 99%请求响应时间 < 1000ms
}
```

### 吞吐量阈值
```json
"throughput": {
  "minimum": 100,    // 最小吞吐量 100 req/sec
  "target": 500,     // 目标吞吐量 500 req/sec
  "maximum": 1000    // 最大吞吐量 1000 req/sec
}
```

### 错误率阈值
```json
"errorRate": {
  "maximum": 0.1     // 最大错误率 0.1%
}
```

### 可用性阈值
```json
"availability": {
  "minimum": 99.9    // 最小可用性 99.9%
}
```

---

## 🔧 监控配置

### 监控指标
```json
"metrics": [
  "response_time",      // 响应时间
  "throughput",         // 吞吐量
  "error_rate",         // 错误率
  "cpu_usage",          // CPU使用率
  "memory_usage",       // 内存使用率
  "database_connections" // 数据库连接数
]
```

### 监控参数
```json
"monitoring": {
  "interval": 5,        // 监控间隔(秒)
  "retention": "24h"    // 数据保留时间
}
```

---

## 🎯 测试场景配置

### 支付流程测试
```json
"paymentFlow": {
  "url": "/api/payments",
  "method": "POST",
  "body": {
    "amount": 100,
    "currency": "USD",
    "merchantId": "test_merchant",
    "customerId": "test_customer",
    "description": "Test payment"
  }
}
```

### 用户认证测试
```json
"authFlow": {
  "login": {
    "url": "/api/auth/login",
    "method": "POST",
    "body": {
      "email": "test@example.com",
      "password": "test123"
    }
  },
  "refresh": {
    "url": "/api/auth/refresh",
    "method": "POST"
  }
}
```

### 数据库操作测试
```json
"databaseTests": {
  "query": {
    "table": "payments",
    "query": "SELECT * FROM payments WHERE created_at > NOW() - INTERVAL 1 DAY"
  },
  "insert": {
    "table": "payments",
    "data": {
      "amount": 100,
      "currency": "USD",
      "status": "pending"
    }
  }
}
```

---

## 🚀 高级配置

### WebSocket测试配置
```json
"webSocketTests": {
  "single": {
    "connections": 1,        // 单连接测试
    "duration": 30,
    "messageInterval": 1000  // 消息间隔(毫秒)
  },
  "multiple": {
    "connections": 50,       // 多连接测试
    "duration": 30,
    "messageInterval": 2000
  }
}
```

### 自定义测试配置
```json
"customTests": {
  "name": "自定义支付测试",
  "config": {
    "connections": 25,
    "duration": 45,
    "url": "/api/custom-endpoint",
    "method": "POST",
    "headers": {
      "Authorization": "Bearer test-token",
      "Content-Type": "application/json"
    },
    "body": {
      "customField1": "value1",
      "customField2": "value2"
    }
  }
}
```

---

## 📈 性能调优建议

### 1. 连接数调优

#### 小型系统 (< 1000用户)
```json
{
  "light": { "connections": 10 },
  "medium": { "connections": 25 },
  "heavy": { "connections": 50 }
}
```

#### 中型系统 (1000-10000用户)
```json
{
  "light": { "connections": 50 },
  "medium": { "connections": 100 },
  "heavy": { "connections": 200 }
}
```

#### 大型系统 (> 10000用户)
```json
{
  "light": { "connections": 100 },
  "medium": { "connections": 500 },
  "heavy": { "connections": 1000 }
}
```

### 2. 测试时长调优

#### 快速验证 (CI/CD)
```json
{
  "duration": 10,    // 10秒快速测试
  "warmup": 2        // 2秒预热
}
```

#### 标准测试 (日常监控)
```json
{
  "duration": 60,    // 1分钟标准测试
  "warmup": 10       // 10秒预热
}
```

#### 深度测试 (发布前)
```json
{
  "duration": 300,   // 5分钟深度测试
  "warmup": 30       // 30秒充分预热
}
```

### 3. 负载模式配置

#### 阶梯负载
```json
"rampPattern": {
  "type": "step",
  "steps": [
    { "connections": 10, "duration": 30 },
    { "connections": 25, "duration": 30 },
    { "connections": 50, "duration": 30 }
  ]
}
```

#### 波浪负载
```json
"wavePattern": {
  "type": "wave",
  "baseLoad": 20,
  "spikeLoad": 100,
  "waveDuration": 60,
  "restDuration": 30
}
```

#### 随机负载
```json
"randomPattern": {
  "type": "random",
  "minConnections": 5,
  "maxConnections": 100,
  "changeInterval": 10
}
```

---

## 🔍 监控和告警配置

### 实时告警阈值
```json
"alerts": {
  "responseTime": {
    "warning": 1000,    // 1秒警告
    "critical": 2000    // 2秒严重
  },
  "errorRate": {
    "warning": 1,       // 1%警告
    "critical": 5       // 5%严重
  },
  "throughput": {
    "warning": 50,      // 50 req/sec警告
    "critical": 20      // 20 req/sec严重
  }
}
```

### 性能基线
```json
"baselines": {
  "responseTime": {
    "p50": 150,
    "p95": 400,
    "p99": 800
  },
  "throughput": {
    "light": 100,
    "medium": 300,
    "heavy": 500
  },
  "errorRate": {
    "maximum": 0.1
  }
}
```

---

## 🛡️ 安全配置

### 请求头配置
```json
"headers": {
  "User-Agent": "PerformanceTestBot/2.0",
  "Accept": "application/json",
  "Content-Type": "application/json",
  "Authorization": "Bearer ${API_TOKEN}"
}
```

### 速率限制
```json
"rateLimit": {
  "requestsPerSecond": 100,  // 每秒最大请求数
  "burstSize": 200,          // 突发最大请求数
  "timeout": 30000           // 请求超时时间(毫秒)
}
```

### SSL/TLS配置
```json
"ssl": {
  "rejectUnauthorized": false,  // 允许自签名证书
  "ciphers": "HIGH:!aNULL:!MD5", // 加密算法
  "honorCipherOrder": true       // 优先使用服务器密码套件
}
```

---

## 📊 报告配置

### 报告格式
```json
"reportFormats": {
  "json": true,      // JSON格式报告
  "html": true,      // HTML格式报告
  "markdown": true,  // Markdown格式报告
  "csv": true        // CSV格式报告
}
```

### 图表配置
```json
"charts": {
  "responseTime": true,    // 响应时间图表
  "throughput": true,      // 吞吐量图表
  "errorRate": true,       // 错误率图表
  "resourceUsage": true    // 资源使用图表
}
```

### 报告内容
```json
"reportContent": {
  "summary": true,         // 执行概要
  "detailedResults": true, // 详细结果
  "analysis": true,        // 性能分析
  "recommendations": true, // 优化建议
  "rawData": false         // 原始数据
}
```

---

## 🔧 故障排除配置

### 重试策略
```json
"retry": {
  "maxAttempts": 3,        // 最大重试次数
  "backoffMultiplier": 2,  // 退避倍数
  "initialDelay": 1000,    // 初始延迟(毫秒)
  "maxDelay": 10000        // 最大延迟(毫秒)
}
```

### 超时配置
```json
"timeouts": {
  "connection": 5000,      // 连接超时
  "request": 30000,        // 请求超时
  "idle": 60000            // 空闲超时
}
```

### 错误处理
```json
"errorHandling": {
  "continueOnError": false,  // 错误时继续测试
  "logErrors": true,         // 记录错误日志
  "collectStackTraces": false // 收集堆栈跟踪
}
```

---

## 📝 配置最佳实践

### 1. 环境隔离
- 开发环境: 使用较低负载配置
- 测试环境: 使用标准配置
- 生产环境: 使用高负载配置

### 2. 渐进式测试
- 从低负载开始测试
- 逐步增加负载强度
- 监控每个阶段的表现

### 3. 基线建立
- 在系统稳定时建立基线
- 定期更新基线数据
- 用于性能回归检测

### 4. 监控集成
- 集成APM工具
- 设置实时告警
- 建立性能仪表板

### 5. 自动化流程
- 集成CI/CD流水线
- 自动化测试执行
- 自动生成和分发报告

---

## 📞 技术支持

如需配置支持或遇到问题，请联系：

- **技术团队**: dev-team@company.com
- **性能专家**: perf-team@company.com  
- **文档维护**: docs@company.com

---

*最后更新: 2025年10月28日*
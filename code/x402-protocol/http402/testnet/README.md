# HTTP 402 Payment Required 测试套件

这是一个完整的HTTP 402状态码测试和验证工具包，用于测试和验证HTTP 402 Payment Required状态码的各种实现场景。

## 📋 功能特性

### 🖥️ 服务器端处理
- 完整的HTTP 402状态码服务器实现
- 支持付费资源管理
- 灵活的支付状态跟踪
- 完善的HTTP头部设置
- CORS支持

### 📱 客户端处理
- 智能的402响应处理
- 自动重试机制（指数退避）
- 自动支付功能（测试环境）
- 详细的请求日志记录
- 性能统计和监控

### 🔧 错误处理和重试
- 复杂的错误分类处理
- 多种重试策略（指数、线性、固定）
- 批量请求重试
- 随机抖动防雪崩
- 详细的错误统计

### 🧪 测试套件
- 10个核心测试场景
- 免费/付费资源访问测试
- 支付流程端到端测试
- 自动/手动支付测试
- 错误恢复测试
- 并发处理测试

### 🔍 验证工具
- 10个验证维度
- 状态码正确性验证
- 响应头完整性验证
- JSON格式验证
- 性能基准测试
- 安全特性检查
- 边界条件测试

## 🚀 快速开始

### 安装依赖
```bash
npm install
```

### 运行完整测试
```bash
node index.js
# 或
node index.js full
```

### 运行快速测试
```bash
node index.js quick
```

### 仅运行验证工具
```bash
node index.js validation
```

## 📁 文件结构

```
http402/testnet/
├── index.js              # 主程序入口
├── server.js             # HTTP 402服务器实现
├── client.js             # 客户端处理逻辑
├── error-handler.js      # 错误处理和重试机制
├── test-suite.js         # 测试套件
├── validator.js          # 验证工具
├── README.md             # 说明文档
└── package.json          # 依赖管理
```

## 🧪 测试场景

### 1. 免费资源访问测试
验证非付费资源可以正常访问，返回200状态码。

### 2. 付费资源未支付访问测试
验证未付费的付费资源返回402状态码，包含正确的错误信息。

### 3. 付费资源已支付访问测试
验证完成支付后可以正常访问付费资源。

### 4. 自动支付重试机制测试
验证客户端自动支付功能（测试环境下的小额支付）。

### 5. 手动支付流程测试
验证完整的手动支付和访问流程。

### 6. 错误处理和重试测试
验证错误处理机制和重试策略的有效性。

### 7. 批量请求处理测试
验证批量请求的处理能力和错误恢复。

### 8. 支付状态查询测试
验证支付状态的查询和管理功能。

### 9. 服务器响应格式验证
验证402响应的格式符合HTTP标准。

### 10. 客户端错误恢复测试
验证客户端的错误恢复能力。

## 🔍 验证维度

### 状态码验证
- 验证402状态码的正确性
- 检查状态文本的准确性

### 响应头验证
- `Content-Type: application/json`
- `X-Error-Code: PAYMENT_REQUIRED`
- `X-Required-Payment: <amount>`
- `Retry-After: <seconds>`
- `WWW-Authenticate: Payment realm="premium-content"`

### 响应体验证
- 错误代码和消息
- 详细的错误信息
- 支付建议和提示

### 重试机制验证
- 重试次数统计
- 重试成功率
- 退避策略验证

### 支付流程验证
- 支付前状态检查
- 支付过程验证
- 支付后状态确认

### 性能验证
- 响应时间统计
- 吞吐量测试
- 并发处理能力

### 安全验证
- CORS头部检查
- 敏感信息泄露检查
- 用户身份验证

## 📊 输出报告

测试完成后会生成详细的报告：

### 测试报告
- 测试通过/失败统计
- 每个测试的详细结果
- 客户端请求统计
- 错误处理统计

### 验证报告
- 验证项目通过率
- 性能基准数据
- 安全检查结果
- 边界条件测试

### 综合报告
- 整体评分（A+到F）
- 改进建议
- 保存到 `reports/` 目录

## 🔧 配置选项

### 服务器配置
```javascript
const server = new HTTPServer402({
    port: 8080,              // 监听端口
    maxRetries: 3,           // 最大重试次数
    retryDelay: 1000         // 重试延迟（毫秒）
});
```

### 客户端配置
```javascript
const client = new HTTPClient402({
    baseURL: 'http://localhost:8080',
    maxRetries: 3,
    retryDelay: 1000,
    userId: 'test-user-001',
    paymentToken: null
});
```

### 错误处理器配置
```javascript
const errorHandler = new HTTP402ErrorHandler({
    maxRetries: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    backoffStrategy: 'exponential',  // exponential, linear, fixed
    jitter: true,                    // 是否添加随机抖动
    retryableStatuses: [402, 429, 500, 502, 503, 504]
});
```

## 📡 API 端点

### GET /api/premium-content?resourceId=<id>
访问付费资源，返回402如果未支付。

### POST /api/simulate-payment
模拟支付处理。
```json
{
    "userId": "user123",
    "resourceId": "premium1",
    "paymentMethod": "credit_card",
    "amount": 9.99
}
```

### GET /api/payment-status?resourceId=<id>
查询支付状态。

### POST /api/admin/add-payment-resource
添加付费资源（管理员功能）。
```json
{
    "resourceId": "premium1",
    "requiredPayment": 9.99
}
```

## 🎯 使用示例

### 基本使用
```javascript
const HTTP402TestSuite = require('./test-suite');

async function runTest() {
    const testSuite = new HTTP402TestSuite();
    await testSuite.initialize();
    await testSuite.runAllTests();
    await testSuite.cleanup();
}
```

### 自定义测试
```javascript
const HTTPClient402 = require('./client');

async function customTest() {
    const client = new HTTPClient402({
        baseURL: 'http://localhost:8080'
    });

    // 访问免费资源
    const freeResponse = await client.getPremiumContent('free-resource');
    console.log('免费资源:', freeResponse.statusCode);

    // 访问付费资源（会自动尝试支付）
    const premiumResponse = await client.getPremiumContent('premium-resource');
    console.log('付费资源:', premiumResponse.statusCode);
}
```

### 验证工具使用
```javascript
const HTTP402Validator = require('./validator');

async function runValidation() {
    const validator = new HTTP402Validator({
        baseURL: 'http://localhost:8080'
    });

    const report = await validator.runFullValidation();
    console.log('验证结果:', report.summary);
}
```

## 📈 监控和统计

### 客户端统计
- 总请求数
- 成功/失败请求数
- 402响应数量
- 平均响应时间
- 支付历史记录

### 错误处理器统计
- 错误类型分布
- 重试次数统计
- 重试成功率
- 最近错误记录

### 性能指标
- 请求响应时间
- 吞吐量（请求/秒）
- 并发处理能力
- 错误恢复时间

## 🔒 安全考虑

### CORS配置
- 允许跨域请求
- 限制允许的方法和头部

### 敏感信息保护
- 不在错误响应中泄露敏感信息
- 安全的用户身份验证

### 支付安全
- 模拟支付仅用于测试
- 真实的支付需要集成真实支付网关

## 🚨 故障排除

### 常见问题

1. **端口被占用**
   ```
   Error: listen EADDRINUSE :::8080
   ```
   解决方案：更改端口或停止占用8080端口的进程

2. **连接超时**
   ```
   Error: connect ECONNREFUSED
   ```
   解决方案：确保服务器已启动

3. **测试失败**
   ```
   ❌ 测试名称 - 失败: 错误信息
   ```
   解决方案：检查服务器日志和错误详情

### 调试模式
设置环境变量启用详细日志：
```bash
DEBUG=http402:* node index.js
```

## 📝 开发指南

### 添加新测试
在 `test-suite.js` 中添加新的测试方法：
```javascript
async testNewFeature() {
    // 测试逻辑
    return { message: '新功能测试通过' };
}
```

### 添加新验证
在 `validator.js` 中添加新的验证方法：
```javascript
async validateNewFeature() {
    // 验证逻辑
    return { isValid: true, details: {} };
}
```

## 📄 许可证

MIT License

## 🤝 贡献

欢迎提交Issue和Pull Request来改进这个测试套件。

## 📞 支持

如有问题请提交Issue或联系开发团队。

---

**注意**: 这是一个测试工具包，仅用于开发和测试目的。生产环境使用需要额外的安全措施和真实支付集成。
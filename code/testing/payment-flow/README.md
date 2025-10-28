# X402支付系统完整流程测试套件

这个测试套件提供了X402支付系统的完整流程测试，包括支付请求到确认的完整流程、多链支付处理、失败恢复机制、状态追踪和性能测试。

## 📋 目录结构

```
code/testing/payment-flow/
├── configs/                    # 配置文件
│   ├── test-config.js         # 主要测试配置
│   ├── test-accounts.json     # 测试账户（自动生成）
│   ├── test-contracts.json    # 测试合约（自动生成）
│   ├── test-data.json         # 测试数据（自动生成）
│   └── monitoring.json        # 监控配置（自动生成）
├── tests/                     # 测试文件
│   ├── payment-flow.test.js   # 主要支付流程测试
│   └── setup.js              # Jest测试设置
├── scripts/                   # 测试脚本
│   ├── setup.js              # 环境设置脚本
│   ├── cleanup.js            # 环境清理脚本
│   ├── performance-test.js   # 性能测试脚本
│   ├── integration-test.js   # 集成测试脚本
│   └── generate-report.js    # 报告生成脚本
├── utils/                     # 工具和辅助函数
│   └── test-utils.js         # 测试工具类
├── reports/                   # 测试报告（自动生成）
│   ├── comprehensive-test-report.html
│   ├── comprehensive-test-report.md
│   ├── comprehensive-test-report.json
│   ├── performance-test-results.json
│   ├── integration-test-results.json
│   └── prometheus-metrics.txt
├── package.json              # 项目配置
└── README.md                 # 本文档
```

## 🚀 快速开始

### 1. 环境准备

确保系统已安装：
- Node.js (>= 16.0.0)
- npm 或 yarn
- X402支付系统API服务
- 以太坊测试网络
- Polkadot测试网络

### 2. 安装依赖

```bash
cd code/testing/payment-flow
npm install
```

### 3. 设置测试环境

```bash
# 初始化测试环境
node scripts/setup.js

# 验证环境设置
node scripts/setup.js validate
```

### 4. 运行测试

```bash
# 运行所有测试
npm run test

# 运行性能测试
npm run test:performance

# 运行集成测试
npm run test:integration

# 生成测试报告
npm run test:report

# 运行完整测试套件
npm run test:full
```

## 📊 测试覆盖范围

### 1. 支付流程测试 (`payment-flow.test.js`)

- ✅ **基本支付流程**: 测试从支付请求到确认的完整流程
- ✅ **多链支付处理**: 验证以太坊、Polkadot和跨链支付
- ✅ **支付失败和恢复**: 测试各种失败场景和恢复机制
- ✅ **状态追踪和通知**: 验证支付状态变化和通知机制
- ✅ **并发支付**: 测试高并发场景下的系统表现

### 2. 性能测试 (`performance-test.js`)

- ✅ **负载测试**: 测试系统在不同负载下的表现
- ✅ **压力测试**: 确定系统的性能极限
- ✅ **容量测试**: 验证系统在持续负载下的稳定性
- ✅ **稳定性测试**: 长期运行测试，验证系统稳定性

### 3. 集成测试 (`integration-test.js`)

- ✅ **X402 API集成**: 测试API端点的完整功能
- ✅ **区块链集成**: 验证与以太坊和Polkadot的集成
- ✅ **端到端流程**: 测试完整的用户支付流程

## 🔧 配置说明

### 测试配置 (`configs/test-config.js`)

```javascript
module.exports = {
  test: {
    // X402支付系统API配置
    x402: {
      apiUrl: 'http://localhost:3000/api',
      wsUrl: 'ws://localhost:3000/ws',
      timeout: 30000,
      retries: 3
    },
    
    // 区块链网络配置
    networks: {
      ethereum: {
        rpcUrl: 'http://localhost:8545',
        chainId: 1337,
        contractAddress: '0x...'
      },
      polkadot: {
        wsUrl: 'ws://localhost:9944',
        chainId: 'westend'
      }
    },
    
    // 测试账户配置
    accounts: {
      payer: { /* ... */ },
      payee: { /* ... */ }
    },
    
    // 性能测试配置
    performance: {
      concurrentPayments: 10,
      totalPayments: 100,
      timeout: 60000
    }
  }
};
```

### 环境变量

可以通过环境变量覆盖配置：

```bash
export X402_API_URL=https://api.example.com
export ETHEREUM_RPC_URL=https://eth.example.com
export POLKADOT_WS_URL=wss://polkadot.example.com
export TEST_CONCURRENCY=20
```

## 📈 监控和指标

### Prometheus指标

测试套件自动收集以下指标：

- `payment_duration_seconds`: 支付处理时间
- `payment_total`: 支付总数（按状态、链、方法分组）
- `concurrent_payments`: 并发支付数量
- `payment_throughput_per_second`: 每秒支付处理数

### 日志记录

- 测试日志: `reports/test.log`
- 性能指标: `reports/prometheus-metrics.txt`
- 详细报告: `reports/comprehensive-test-report.html`

## 🧪 测试用例详解

### 基本支付流程测试

```javascript
test('应该能够创建和执行基本支付', async () => {
  const paymentRequest = testUtils.createPaymentRequest({
    amount: '1.0',
    currency: 'ETH',
    description: '基本支付测试'
  });

  const result = await testUtils.executePayment(paymentRequest);
  
  expect(result.success).toBe(true);
  expect(result.transactionId).toBeTruthy();
  expect(result.duration).toBeLessThan(30000);
});
```

### 跨链支付测试

```javascript
test('应该能够执行跨链支付', async () => {
  const paymentRequest = testUtils.createPaymentRequest({
    amount: '1.0',
    currency: 'ETH',
    description: '跨链支付测试',
    method: 'crossChain'
  });

  const result = await testUtils.executeCrossChainPayment(paymentRequest);
  
  expect(result.success).toBe(true);
  expect(result.sourceTxId).toBeTruthy();
  expect(result.targetTxId).toBeTruthy();
});
```

### 失败恢复测试

```javascript
test('应该能够执行支付恢复', async () => {
  // 模拟失败
  const failedResult = await testUtils.simulatePaymentFailure(
    paymentRequest, 
    'networkError'
  );
  
  // 测试恢复
  const recoveryResult = await testUtils.testPaymentRecovery(
    failedPayment.id
  );
  
  expect(recoveryResult.retryCount).toBeGreaterThan(0);
});
```

## 📊 测试报告

### 生成报告

```bash
# 生成HTML报告
node scripts/generate-report.js

# 查看报告
open reports/comprehensive-test-report.html
```

### 报告内容

- **测试摘要**: 总体测试结果和关键指标
- **支付流程测试**: 详细的功能测试结果
- **性能测试**: 负载、压力、容量和稳定性测试结果
- **集成测试**: API、区块链和端到端集成测试结果
- **建议和推荐**: 基于测试结果的优化建议
- **附录**: 测试环境、工具和配置信息

## 🔧 故障排除

### 常见问题

1. **API连接失败**
   ```bash
   # 检查X402 API服务状态
   curl http://localhost:3000/api/health
   
   # 检查网络配置
   node scripts/setup.js validate
   ```

2. **区块链连接问题**
   ```bash
   # 检查以太坊连接
   curl -X POST -H "Content-Type: application/json" \
        -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
        http://localhost:8545
   
   # 检查Polkadot连接
   # 使用Polkadot JS API连接测试
   ```

3. **测试超时**
   ```bash
   # 增加测试超时时间
   export TEST_TIMEOUT=60000
   
   # 减少并发数
   export TEST_CONCURRENCY=5
   ```

4. **内存不足**
   ```bash
   # 清理测试数据
   node scripts/cleanup.js
   
   # 减少测试数据量
   export TEST_DATA_SIZE=small
   ```

### 调试模式

```bash
# 启用详细日志
export VERBOSE_TESTS=1

# 启用调试模式
export DEBUG_TESTS=1

# 运行单个测试
npm test -- --testNamePattern="基本支付流程"
```

## 🚀 持续集成

### GitHub Actions示例

```yaml
name: Payment Flow Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v2
    
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '16'
    
    - name: Install dependencies
      run: npm install
    
    - name: Setup test environment
      run: node scripts/setup.js
    
    - name: Run payment flow tests
      run: npm run test
    
    - name: Run performance tests
      run: npm run test:performance
    
    - name: Run integration tests
      run: npm run test:integration
    
    - name: Generate test report
      run: npm run test:report
    
    - name: Upload test results
      uses: actions/upload-artifact@v2
      with:
        name: test-reports
        path: reports/
```

## 📝 开发指南

### 添加新测试

1. **创建测试文件**
   ```javascript
   // tests/new-feature.test.js
   describe('新功能测试', () => {
     test('应该...', async () => {
       // 测试代码
     });
   });
   ```

2. **更新配置**
   ```javascript
   // configs/test-config.js
   test: {
     newFeature: {
       // 新功能配置
     }
   }
   ```

3. **添加工具函数**
   ```javascript
   // utils/test-utils.js
   class PaymentTestUtils {
     async testNewFeature() {
       // 新功能测试逻辑
     }
   }
   ```

### 自定义报告

```javascript
// scripts/custom-report.js
const TestReportGenerator = require('./generate-report');

const generator = new TestReportGenerator();

// 添加自定义报告逻辑
generator.addCustomSection({
  title: '自定义分析',
  content: '自定义分析内容'
});

await generator.generateReport();
```

## 🤝 贡献指南

1. Fork项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启Pull Request

### 代码规范

- 使用ESLint进行代码检查
- 遵循Jest测试最佳实践
- 添加适当的测试注释
- 确保测试覆盖率>80%

## 📄 许可证

本项目采用MIT许可证。详情请见 [LICENSE](LICENSE) 文件。

## 📞 支持

如有问题或建议，请：

1. 查看 [故障排除](#故障排除) 部分
2. 搜索现有的 [Issues](../../issues)
3. 创建新的 [Issue](../../issues/new)
4. 联系开发团队

---

**注意**: 这是一个测试套件，仅用于开发和测试目的。在生产环境中使用前，请确保充分测试和验证。
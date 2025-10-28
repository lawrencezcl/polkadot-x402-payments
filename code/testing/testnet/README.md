# 测试网测试用例框架

## 概述

这是一个全面的测试网测试用例框架，专为X402支付系统和区块链应用设计。框架提供了完整的测试覆盖，包括单元测试、集成测试、端到端测试、性能测试和安全测试。

## 🚀 功能特性

### 测试类型覆盖
- **单元测试**: 测试单个组件和函数的功能
- **集成测试**: 测试组件间的交互和集成点
- **端到端测试**: 测试完整的用户流程和系统交互
- **性能测试**: 测试系统性能和负载能力
- **安全测试**: 检测安全漏洞和风险

### 核心组件
- **自动化测试执行器**: 统一管理测试执行和结果收集
- **测试结果分析器**: 分析测试结果并生成洞察
- **测试数据生成器**: 生成各种测试场景的数据
- **环境配置管理**: 支持多环境测试配置
- **报告生成系统**: 生成多种格式的测试报告

### 支持的技术栈
- **前端**: React, Vue.js, Angular (E2E测试)
- **后端**: Node.js, Express, REST APIs
- **数据库**: MongoDB, PostgreSQL, Redis
- **区块链**: Polkadot, Ethereum, 智能合约
- **消息队列**: Redis, RabbitMQ

## 📁 项目结构

```
code/testing/testnet/
├── package.json                 # 项目配置和依赖
├── run-tests.js                # 主测试入口脚本
├── README.md                   # 项目文档
├── unit-tests/                 # 单元测试
│   ├── payment-service.test.js
│   └── blockchain-network.test.js
├── integration-tests/          # 集成测试
│   └── payment-system-integration.test.js
├── e2e-tests/                  # 端到端测试
│   └── payment-system-e2e.test.js
├── test-data/                  # 测试数据
│   └── test-data-generator.js
├── test-environments/          # 测试环境配置
│   ├── config.js              # 主要配置
│   ├── environments.js        # 环境配置
│   └── setup.js               # 环境设置
├── test-scripts/              # 测试脚本
│   ├── test-executor.js       # 测试执行器
│   ├── performance-test.js    # 性能测试
│   └── security-test.js       # 安全测试
├── validation-tools/          # 验证工具
│   └── test-result-analyzer.js # 结果分析器
└── test-reports/              # 测试报告 (生成)
    ├── html/                  # HTML报告
    ├── json/                  # JSON报告
    ├── junit/                 # JUnit XML报告
    ├── coverage/              # 覆盖率报告
    ├── analysis/              # 分析报告
    └── performance/           # 性能报告
```

## 🛠️ 安装和设置

### 1. 安装依赖

```bash
cd code/testing/testnet
npm install
```

### 2. 环境配置

复制环境配置文件并根据需要修改：

```bash
cp test-environments/environments.js test-environments/environments.local.js
```

### 3. 数据库设置

确保测试环境中的数据库服务正在运行：

```bash
# MongoDB
mongod --dbpath /path/to/testdb

# PostgreSQL
createdb testnet
psql testnet < schema.sql

# Redis
redis-server
```

### 4. 区块链网络连接

配置测试网区块链节点连接：

```javascript
// test-environments/config.js
blockchain: {
  polkadot: {
    rpc: 'wss://westend-rpc.polkadot.io'
  },
  ethereum: {
    rpc: 'https://rpc.sepolia.org'
  }
}
```

## 🏃‍♂️ 使用指南

### 基本用法

#### 运行所有测试
```bash
npm test
# 或者
node run-tests.js all
```

#### 运行特定类型的测试
```bash
# 单元测试
node run-tests.js unit

# 集成测试
node run-tests.js integration

# 端到端测试
node run-tests.js e2e

# 性能测试
node run-tests.js performance

# 安全测试
node run-tests.js security
```

#### 高级选项
```bash
# 指定环境
node run-tests.js all --env testnet

# 生成覆盖率报告
node run-tests.js all --coverage

# 详细输出
node run-tests.js all --verbose

# 设置超时时间
node run-tests.js unit --timeout 60000

# 生成多种格式报告
node run-tests.js all --report html,json,xml

# 运行结果分析
node run-tests.js all --analyze

# 并行运行测试
node run-tests.js all --parallel
```

### 测试脚本命令

```bash
# 单元测试
npm run test:unit

# 集成测试
npm run test:integration

# 端到端测试
npm run test:e2e

# 性能测试
npm run test:performance

# 安全测试
npm run test:security

# 监视模式
npm run test:watch

# 生成完整报告
npm run test:report

# 设置测试环境
npm run setup

# 清理测试环境
npm run cleanup
```

## 📊 测试报告

### 报告类型

1. **HTML报告**: 交互式测试报告，包含详细的结果和图表
2. **JSON报告**: 机器可读的测试结果数据
3. **JUnit XML报告**: 与CI/CD系统集成的标准格式
4. **覆盖率报告**: 代码覆盖率的详细分析
5. **性能报告**: 性能指标和趋势分析
6. **安全报告**: 安全漏洞和风险评估

### 报告位置

所有报告都保存在 `test-reports/` 目录下：

```
test-reports/
├── html/                    # HTML格式报告
├── json/                    # JSON格式报告  
├── junit/                   # JUnit XML报告
├── coverage/                # 覆盖率报告
├── analysis/                # 测试结果分析
├── performance/             # 性能分析报告
└── security/                # 安全测试报告
```

### 查看报告

#### HTML报告
在浏览器中打开 `test-reports/html/test-report.html`

#### 命令行查看
```bash
# 查看最新JSON报告
cat test-reports/json/test-results-*.json | jq .

# 查看覆盖率摘要
cat test-reports/coverage/coverage-*.json | jq '.total'
```

## 🔧 配置说明

### 环境配置

支持多种测试环境：

- **development**: 开发环境，本地测试
- **testnet**: 测试网环境，集成测试
- **staging**: 预发布环境，验收测试
- **performance**: 性能测试专用环境
- **security**: 安全测试专用环境

### 数据库配置

```javascript
// test-environments/config.js
database: {
  mongodb: {
    url: 'mongodb://localhost:27017/testnet_dev',
    options: {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000
    }
  },
  postgres: {
    host: 'localhost',
    port: 5432,
    database: 'testnet_dev',
    max: 20
  }
}
```

### 区块链配置

```javascript
// 支持多条区块链网络
blockchain: {
  polkadot: {
    name: 'Westend',
    rpc: 'wss://westend-rpc.polkadot.io',
    decimals: 12,
    symbol: 'WND'
  },
  ethereum: {
    name: 'Sepolia',
    rpc: 'https://rpc.sepolia.org',
    decimals: 18,
    symbol: 'ETH'
  }
}
```

## 🧪 测试用例编写

### 单元测试示例

```javascript
const { describe, test, expect } = require('@jest/globals');

describe('支付服务测试', () => {
  test('应该能够创建有效支付', async () => {
    const paymentData = {
      amount: '100.00',
      currency: 'USD',
      description: '测试支付'
    };

    const response = await request(app)
      .post('/api/payments/create')
      .send(paymentData);

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty('paymentId');
  });
});
```

### 集成测试示例

```javascript
describe('支付系统集成测试', () => {
  test('完整支付流程', async () => {
    // 1. 创建支付
    const payment = await createPayment(testPaymentData);
    expect(payment.status).toBe('pending');

    // 2. 更新支付状态
    const updated = await updatePayment(payment.id, 'completed');
    expect(updated.status).toBe('completed');

    // 3. 验证区块链交易
    const tx = await getBlockchainTransaction(updated.txHash);
    expect(tx.status).toBe('confirmed');
  });
});
```

### 端到端测试示例

```javascript
const { test, expect } = require('@playwright/test');

test('用户支付流程', async ({ page }) => {
  // 1. 登录
  await page.goto('/login');
  await page.fill('[data-testid="username"]', 'testuser');
  await page.fill('[data-testid="password"]', 'password');
  await page.click('[data-testid="login-submit"]');

  // 2. 创建支付
  await page.click('[data-testid="create-payment"]');
  await page.fill('[data-testid="amount"]', '100');
  await page.click('[data-testid="submit-payment"]');

  // 3. 验证结果
  await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
});
```

## 🔍 测试结果分析

### 自动分析功能

框架提供智能测试结果分析：

- **趋势分析**: 识别测试成功率的变化趋势
- **性能分析**: 检测性能回归和瓶颈
- **可靠性分析**: 发现不稳定的测试
- **覆盖率分析**: 识别低覆盖率代码
- **异常检测**: 自动发现测试异常

### 分析报告内容

```javascript
{
  "summary": {
    "total": 150,
    "passed": 142,
    "failed": 6,
    "skipped": 2,
    "passRate": 94.7
  },
  "insights": [
    {
      "category": "quality",
      "type": "warning",
      "title": "测试质量需要改进",
      "description": "单元测试通过率低于95%"
    }
  ],
  "recommendations": [
    {
      "category": "coverage",
      "priority": "high",
      "title": "提高测试覆盖率",
      "actions": ["编写缺失的测试用例"]
    }
  ]
}
```

## 🔒 安全测试

### 安全测试覆盖

- **身份认证**: 密码强度、会话管理、令牌安全
- **授权控制**: 权限提升、水平权限攻击
- **输入验证**: SQL注入、XSS、命令注入
- **数据传输**: HTTPS使用、敏感数据保护
- **API安全**: 速率限制、CORS配置
- **区块链安全**: 私钥管理、智能合约漏洞

### 运行安全测试

```bash
# 完整安全测试
node run-tests.js security

# 特定安全检查
node run-tests.js security --verbose
```

## ⚡ 性能测试

### 性能测试指标

- **响应时间**: API和页面加载时间
- **吞吐量**: 每秒处理的请求数
- **并发性能**: 多用户同时访问
- **资源使用**: CPU、内存、数据库性能
- **区块链性能**: 网络延迟、交易确认时间

### 性能基准

```javascript
// 性能基准配置
performance: {
  api: {
    responseTime: 500,    // 500ms
    throughput: 100       // 100 req/s
  },
  database: {
    queryTime: 100,       // 100ms
    concurrent: 50        // 50 connections
  },
  blockchain: {
    confirmationTime: 30000, // 30s
    gasLimit: 500000       // 500k gas
  }
}
```

## 🔄 CI/CD 集成

### GitHub Actions 示例

```yaml
name: TestNet Tests

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      mongodb:
        image: mongo:5.0
        ports:
          - 27017:27017
      
      postgres:
        image: postgres:13
        env:
          POSTGRES_PASSWORD: testpass
        ports:
          - 5432:5432
      
      redis:
        image: redis:6-alpine
        ports:
          - 6379:6379

    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'
        cache-dependency-path: 'code/testing/testnet/package-lock.json'
    
    - name: Install dependencies
      run: |
        cd code/testing/testnet
        npm ci
    
    - name: Run tests
      run: |
        cd code/testing/testnet
        npm run setup
        node run-tests.js all --env testnet --coverage --analyze
    
    - name: Upload test results
      uses: actions/upload-artifact@v3
      with:
        name: test-results
        path: code/testing/testnet/test-reports/
    
    - name: Upload coverage
      uses: codecov/codecov-action@v3
      with:
        file: code/testing/testnet/test-reports/coverage/coverage-final.json
```

### Jenkins Pipeline 示例

```groovy
pipeline {
    agent any
    
    environment {
        TEST_ENV = 'testnet'
        NODE_ENV = 'test'
    }
    
    stages {
        stage('Setup') {
            steps {
                sh 'cd code/testing/testnet && npm ci'
                sh 'npm run setup'
            }
        }
        
        stage('Unit Tests') {
            steps {
                sh 'node run-tests.js unit --env testnet --coverage'
            }
        }
        
        stage('Integration Tests') {
            steps {
                sh 'node run-tests.js integration --env testnet'
            }
        }
        
        stage('E2E Tests') {
            steps {
                sh 'node run-tests.js e2e --env testnet'
            }
        }
        
        stage('Security Tests') {
            steps {
                sh 'node run-tests.js security --env testnet'
            }
        }
        
        stage('Performance Tests') {
            when {
                branch 'main'
            }
            steps {
                sh 'node run-tests.js performance --env testnet'
            }
        }
        
        stage('Analysis') {
            steps {
                sh 'node run-tests.js all --analyze'
            }
        }
    }
    
    post {
        always {
            publishHTML([
                allowMissing: false,
                alwaysLinkToLastBuild: true,
                keepAll: true,
                reportDir: 'code/testing/testnet/test-reports/html',
                reportFiles: '*.html',
                reportName: 'Test Report'
            ])
        }
        
        failure {
            emailext (
                subject: "Test Failed: ${env.JOB_NAME} - ${env.BUILD_NUMBER}",
                body: "Tests failed. Check the results at ${env.BUILD_URL}",
                to: "${env.CHANGE_AUTHOR_EMAIL}"
            )
        }
    }
}
```

## 🐛 故障排除

### 常见问题

#### 1. 测试超时
```bash
# 增加超时时间
node run-tests.js unit --timeout 60000
```

#### 2. 数据库连接失败
```bash
# 检查数据库服务
mongod --version
redis-server --version

# 重置测试数据
npm run cleanup
npm run setup
```

#### 3. 区块链网络连接问题
```javascript
// 检查RPC端点
const testConnection = async () => {
  const Web3 = require('web3');
  const web3 = new Web3('https://rpc.sepolia.org');
  const isConnected = await web3.eth.net.isListening();
  console.log('Connected:', isConnected);
};
```

#### 4. 依赖安装问题
```bash
# 清理并重新安装
rm -rf node_modules package-lock.json
npm install
```

### 调试模式

```bash
# 启用详细日志
node run-tests.js all --verbose

# 调试特定测试
node run-tests.js unit --verbose --testNamePattern="payment"

# 保留测试数据
export PRESERVE_TEST_DATA=true
node run-tests.js integration
```

## 📈 最佳实践

### 测试编写规范

1. **测试命名**: 使用描述性的测试名称
2. **测试结构**: AAA模式 (Arrange, Act, Assert)
3. **断言使用**: 使用具体的断言而不是泛化的
4. **测试隔离**: 每个测试应该是独立的
5. **数据管理**: 使用测试数据生成器

### 性能优化

1. **并行执行**: 使用 `--parallel` 选项
2. **测试分片**: 按功能模块分割测试
3. **缓存利用**: 缓存测试依赖和配置
4. **资源管理**: 及时清理测试资源

### 安全考虑

1. **测试数据**: 不要在测试中使用真实的生产数据
2. **凭据管理**: 使用环境变量管理敏感信息
3. **网络隔离**: 在隔离的网络环境中运行安全测试
4. **日志清理**: 避免在日志中记录敏感信息

## 🤝 贡献指南

### 添加新测试

1. 在相应的测试目录中创建新的测试文件
2. 遵循现有的命名和结构规范
3. 添加适当的注释和文档
4. 确保测试通过所有环境

### 扩展框架

1. 新的测试类型：在 `test-scripts/` 中添加脚本
2. 新的报告格式：在 `test-scripts/test-executor.js` 中扩展
3. 新的分析功能：在 `validation-tools/` 中添加分析器

### 提交规范

- 遵循语义化提交格式
- 确保所有测试通过
- 更新相关文档
- 添加必要的测试用例

## 📞 支持和联系

- **项目仓库**: [GitHub Repository]
- **问题反馈**: [Issues Page]
- **文档**: [Wiki Pages]
- **邮件**: testnet-team@example.com

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

---

## 更新日志

### v1.0.0 (2024-01-15)
- 初始版本发布
- 支持单元测试、集成测试、端到端测试
- 集成性能测试和安全测试
- 提供完整的报告和分析功能
- 支持多环境和CI/CD集成
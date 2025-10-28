# X402支付系统测试套件

## 概述

X402支付系统全面测试套件提供了完整的功能测试、性能测试、安全测试和区块链集成测试解决方案。本测试套件确保系统的可靠性、性能和安全性。

## 测试类型

### 1. 单元测试和集成测试
- **位置**: `unit-tests/`, `integration-tests/`
- **功能**: 测试核心业务逻辑和组件间交互
- **工具**: Jest, Supertest
- **覆盖范围**:
  - 支付处理逻辑
  - 区块链服务集成
  - 数据库操作
  - API接口测试

### 2. 端到端测试和用户界面测试
- **位置**: `e2e-tests/`
- **功能**: 测试完整用户流程和界面交互
- **工具**: Playwright
- **测试场景**:
  - 用户注册和登录
  - 支付创建和确认
  - 仪表板访问
  - 设置管理
  - 响应式设计
  - 无障碍性测试

### 3. 负载测试和压力测试
- **位置**: `performance-tests/`
- **功能**: 评估系统性能和稳定性
- **工具**: Autocannon
- **测试类型**:
  - 负载测试（正常流量）
  - 压力测试（极限负载）
  - 耐力测试（长时间运行）
  - 峰值测试（突发流量）
  - 容量测试（大数据量）

### 4. 区块链集成测试
- **位置**: `blockchain-tests/`
- **功能**: 测试区块链网络集成
- **工具**: Web3.js, Ethers.js
- **测试内容**:
  - 网络连接
  - 智能合约部署
  - 交易处理
  - 事件监听
  - Gas优化
  - 跨链兼容性

### 5. 跨链功能测试
- **位置**: `cross-chain-tests/`
- **功能**: 测试多链互操作性
- **支持网络**:
  - Ethereum
  - Polygon
  - BSC
  - Arbitrum
  - Goerli Testnet
- **测试场景**:
  - 跨链桥部署
  - 代币桥接
  - 消息传递
  - 流动性池
  - 治理功能

### 6. 安全测试和渗透测试
- **位置**: `security-tests/`
- **功能**: 发现安全漏洞和风险
- **测试类型**:
  - SQL注入测试
  - XSS漏洞测试
  - CSRF保护测试
  - 身份认证测试
  - 授权控制测试
  - 数据验证测试
  - 加密测试
  - 会话管理测试

## 快速开始

### 环境要求

- Node.js >= 16.0.0
- npm >= 8.0.0
- Python 3.7+ (用于报告服务)

### 安装依赖

```bash
cd testing
npm install
```

### 配置环境变量

创建 `.env` 文件：

```bash
# 测试环境URL
TEST_BASE_URL=https://uxrjvlxmj642.space.minimaxi.com
API_BASE_URL=https://uxrjvlxmj642.space.minimaxi.com/api
WS_BASE_URL=wss://uxrjvlxmj642.space.minimaxi.com/ws

# 区块链网络配置
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/YOUR_INFURA_KEY
POLYGON_RPC_URL=https://polygon-rpc.com
BSC_RPC_URL=https://bsc-dataseed.binance.org
TESTNET_RPC_URL=https://rpc.ankr.com/eth_goerli

# 数据库配置
DATABASE_URL=postgresql://user:password@localhost:5432/x402_test

# 安全配置
JWT_SECRET=your-jwt-secret
ENCRYPTION_KEY=your-encryption-key
```

### 运行测试

#### 运行所有测试
```bash
npm test
```

#### 运行特定测试类型
```bash
# 集成测试
npm run test:integration

# 端到端测试
npm run test:e2e

# 性能测试
npm run test:performance

# 区块链测试
npm run test:blockchain

# 跨链测试
npm run test:crosschain

# 安全测试
npm run test:security
```

#### 运行多个测试类型
```bash
npm run test:all
```

#### 单元测试
```bash
npm run test:unit
```

#### 监控模式
```bash
npm run test:watch
```

#### 生成覆盖率报告
```bash
npm run test:coverage
```

## 测试报告

### 报告位置
所有测试报告保存在 `reports/` 目录下：

- `integration-test-report-*.json` - 集成测试报告
- `e2e-test-report-*.json` - 端到端测试报告
- `performance-test-report-*.json` - 性能测试报告
- `blockchain-test-report-*.json` - 区块链测试报告
- `cross-chain-test-report-*.json` - 跨链测试报告
- `security-test-report-*.json` - 安全测试报告
- `comprehensive-test-report-*.json` - 综合测试报告
- `comprehensive-test-report-*.md` - Markdown格式报告

### 查看报告

#### 生成并查看报告
```bash
npm run report:generate
npm run report:serve
```

然后在浏览器中访问 `http://localhost:8080`

## 测试数据

### 测试数据配置
测试数据配置文件位于 `test-data/test-data.js`，包含：

- 测试用户数据
- 商户配置
- 支付样本
- 区块链网络配置
- 跨链路由配置
- 安全测试载荷

### 自定义测试数据

可以在 `test-data/test-data.js` 中添加自定义测试数据：

```javascript
// 添加新的测试用户
users: {
  valid: [
    // 现有用户...
    {
      id: 'custom_user',
      email: 'custom@test.com',
      password: 'CustomPass123!',
      role: 'user',
      // ... 其他字段
    }
  ]
}
```

## 测试配置

### 环境配置

#### 开发环境
```bash
TEST_BASE_URL=http://localhost:3000
API_BASE_URL=http://localhost:3000/api
```

#### 测试环境
```bash
TEST_BASE_URL=https://test.uxrjvlxmj642.space.minimaxi.com
API_BASE_URL=https://test.uxrjvlxmj642.space.minimaxi.com/api
```

#### 生产环境
```bash
TEST_BASE_URL=https://uxrjvlxmj642.space.minimaxi.com
API_BASE_URL=https://uxrjvlxmj642.space.minimaxi.com/api
```

### 性能测试配置

可以在 `performance-tests/performance.test.js` 中调整性能测试参数：

```javascript
const loadTestConfigs = [
  {
    name: '自定义负载测试',
    connections: 100,        // 并发连接数
    pipelining: 1,           // 管道化
    duration: 60,            // 测试持续时间（秒）
    // ... 其他配置
  }
];
```

### 安全测试配置

可以在 `security-tests/security.test.js` 中添加自定义安全测试：

```javascript
const customSecurityTests = [
  {
    name: '自定义安全测试',
    test: async () => {
      // 自定义测试逻辑
    }
  }
];
```

## 持续集成

### GitHub Actions

创建 `.github/workflows/test.yml`：

```yaml
name: X402 Payment System Tests

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  test:
    runs-on: ubuntu-latest
    
    steps:
    - uses: actions/checkout@v3
    
    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '16'
        cache: 'npm'
        cache-dependency-path: testing/package-lock.json
    
    - name: Install dependencies
      run: cd testing && npm install
    
    - name: Run tests
      run: cd testing && npm test
      env:
        TEST_BASE_URL: ${{ secrets.TEST_BASE_URL }}
        API_BASE_URL: ${{ secrets.API_BASE_URL }}
    
    - name: Upload test reports
      uses: actions/upload-artifact@v3
      with:
        name: test-reports
        path: testing/reports/
```

### Jenkins Pipeline

```groovy
pipeline {
    agent any
    
    stages {
        stage('Setup') {
            steps {
                sh 'cd testing && npm install'
            }
        }
        
        stage('Test') {
            steps {
                sh 'cd testing && npm test'
            }
        }
        
        stage('Report') {
            steps {
                publishHTML([
                    allowMissing: false,
                    alwaysLinkToLastBuild: true,
                    keepAll: true,
                    reportDir: 'testing/reports',
                    reportFiles: '*.html',
                    reportName: 'Test Report'
                ])
            }
        }
    }
    
    post {
        always {
            archiveArtifacts artifacts: 'testing/reports/**/*', fingerprint: true
        }
    }
}
```

## 故障排除

### 常见问题

#### 1. 测试超时
```bash
# 增加超时时间
export TEST_TIMEOUT=60000
npm test
```

#### 2. 网络连接问题
```bash
# 检查网络连接
curl -I $TEST_BASE_URL

# 检查API连接
curl -I $API_BASE_URL
```

#### 3. 区块链网络连接失败
```bash
# 检查RPC URL配置
echo $ETHEREUM_RPC_URL

# 测试网络连接
node -e "const Web3 = require('web3'); new Web3(process.env.ETHEREUM_RPC_URL).eth.getBlockNumber().then(console.log)"
```

#### 4. 权限问题
```bash
# 修复文件权限
chmod +x testing/scripts/*.sh

# 修复npm权限
sudo chown -R $(whoami) ~/.npm
```

### 调试模式

#### 启用详细日志
```bash
DEBUG=* npm test
```

#### 运行单个测试文件
```bash
node testing/unit-tests/payment-service.test.js
```

#### 跳过某些测试
```bash
# 跳过集成测试
npm test -- --testPathIgnorePatterns=integration

# 只运行特定测试
npm test -- --testNamePattern="支付创建"
```

## 最佳实践

### 测试编写指南

1. **单元测试**
   - 每个函数都应该有对应的测试
   - 测试应该独立，不依赖其他测试
   - 使用描述性的测试名称

2. **集成测试**
   - 测试组件间的交互
   - 使用真实的测试数据
   - 模拟外部依赖

3. **端到端测试**
   - 测试完整的用户流程
   - 使用页面对象模式
   - 避免过于脆弱的测试

4. **性能测试**
   - 定义明确的性能基准
   - 在类似生产环境的条件下测试
   - 监控资源使用情况

5. **安全测试**
   - 定期更新测试载荷
   - 测试常见的安全漏洞
   - 验证安全控制措施

### 测试数据管理

1. **使用工厂模式生成测试数据**
2. **确保测试数据的独立性**
3. **及时清理测试数据**
4. **使用有意义的测试数据**

### 报告分析

1. **关注失败率趋势**
2. **分析性能指标变化**
3. **跟踪安全漏洞修复**
4. **定期审查测试覆盖率**

## 贡献指南

### 添加新测试

1. 在相应的测试目录中创建新的测试文件
2. 遵循现有的命名约定
3. 添加适当的文档和注释
4. 更新测试数据配置

### 报告问题

如果发现测试问题或需要新功能：

1. 创建详细的issue描述
2. 提供复现步骤
3. 包含相关日志和截图
4. 指定测试环境信息

## 许可证

本项目采用MIT许可证。详见 [LICENSE](LICENSE) 文件。

## 联系方式

- 项目维护者: X402 Test Team
- 邮箱: test-team@x402.org
- 文档: [项目文档](https://docs.x402.org)

---

**注意**: 本测试套件仅用于开发和测试目的。请勿在生产环境中运行完整的测试套件。
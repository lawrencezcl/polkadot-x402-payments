# 支付流程测试执行示例

## 快速开始

```bash
# 进入测试目录
cd code/testing/payment-flow

# 安装依赖
npm install

# 设置测试环境
node scripts/setup.js

# 运行完整测试套件
node run-all-tests.js full

# 或者运行快速测试（跳过性能测试）
node run-all-tests.js quick

# 查看测试报告
open reports/comprehensive-test-report.html
```

## 分步执行

```bash
# 1. 设置环境
node scripts/setup.js

# 2. 运行支付流程测试
npm test

# 3. 运行性能测试
node scripts/performance-test.js

# 4. 运行集成测试
node scripts/integration-test.js

# 5. 生成报告
node scripts/generate-report.js

# 6. 清理环境
node scripts/cleanup.js
```

## 单个测试模块

```bash
# 仅运行支付流程测试
npm test -- tests/payment-flow.test.js

# 运行特定测试用例
npm test -- --testNamePattern="基本支付流程"

# 运行性能测试
node scripts/performance-test.js

# 运行集成测试
node scripts/integration-test.js
```

## 查看结果

测试完成后，查看生成的报告：

- HTML报告: `reports/comprehensive-test-report.html`
- Markdown报告: `reports/comprehensive-test-report.md`
- JSON数据: `reports/comprehensive-test-report.json`
- 性能指标: `reports/prometheus-metrics.txt`

## 故障排除

如果遇到问题：

1. 检查环境设置: `node scripts/setup.js validate`
2. 查看详细日志: `export VERBOSE_TESTS=1`
3. 清理并重新设置: `node scripts/cleanup.js && node scripts/setup.js`
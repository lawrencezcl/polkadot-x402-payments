# 波卡网络连接测试系统

这是一个全面的波卡网络连接测试系统，用于测试各种波卡网络（Polkadot、Kusama、Westend、Rococo、Statemine）的连接性、API功能和性能。

## 功能特性

- 🔌 **网络连接测试** - 测试所有配置的端点连接性
- 🔄 **网络切换测试** - 验证网络切换功能
- 🔧 **API功能测试** - 测试各种Substrate API调用
- ⚡ **性能测试** - 测试响应时间、吞吐量和稳定性
- 📊 **详细报告** - 生成JSON和Markdown格式的测试报告
- 🎯 **灵活配置** - 支持多种测试环境和配置选项

## 文件结构

```
tests/
├── README.md                    # 此文件
├── test-config.ts              # 测试配置文件
├── test-runner.ts              # 测试运行器
├── run-tests.js                # 命令行测试脚本
├── network-connection.test.ts  # 网络连接测试
├── network-switching.test.ts   # 网络切换测试
├── api-functionality.test.ts   # API功能测试
├── performance.test.ts         # 性能测试
├── polkadot.test.ts           # 原有测试文件
└── reports/                   # 测试报告输出目录
```

## 快速开始

### 1. 安装依赖

确保已经安装了项目依赖：

```bash
cd code/polkadot-network
npm install
```

### 2. 运行快速测试

```bash
# 快速测试（推荐首次使用）
node tests/run-tests.js --env quick

# 或使用npm脚本
npm test
```

### 3. 运行完整测试

```bash
# 标准测试
node tests/run-tests.js --env testing

# 全面测试（包括性能测试）
node tests/run-tests.js --env production
```

## 使用方法

### 命令行选项

```bash
node tests/run-tests.js [选项]

选项:
  -h, --help              显示帮助信息
  -e, --env <环境>        设置测试环境
  -v, --verbose           详细输出模式
  --skip-performance      跳过性能测试
  --skip-network          跳过网络连接测试
  --networks <网络列表>   指定要测试的网络
  --timeout <毫秒>        设置测试超时时间
  -o, --output <目录>     设置报告输出目录
```

### 测试环境

- **development**: 快速测试，只测试主要网络和基本功能
- **testing**: 标准测试，测试所有配置的网络
- **production**: 全面测试，包括性能测试和稳定性测试
- **quick**: 最小测试，仅测试基本连接

### 示例命令

```bash
# 快速测试
node tests/run-tests.js --env quick

# 只测试指定网络
node tests/run-tests.js --networks polkadot,kusama

# 跳过性能测试
node tests/run-tests.js --skip-performance

# 详细输出模式
node tests/run-tests.js --verbose

# 自定义超时时间
node tests/run-tests.js --timeout 20000

# 指定报告输出目录
node tests/run-tests.js --output ./my-reports
```

## 测试内容

### 1. 网络连接测试

- 测试所有配置的端点连接性
- 验证连接响应时间
- 检查网络健康状态
- 测试并发连接处理

### 2. 网络切换测试

- 测试网络间切换功能
- 验证切换后连接状态
- 测试钱包服务适配
- 检查网络配置持久化

### 3. API功能测试

- 区块数据获取（最新区块、区块详情）
- 账户余额查询
- 网络信息查询
- 交易相关功能
- 系统信息查询
- 运行时信息查询

### 4. 性能测试

- 连接响应时间测试
- API响应性能测试
- 并发性能测试
- 稳定性测试
- 内存使用测试

## 测试报告

测试完成后会生成以下报告：

### JSON报告
- 详细的测试结果数据
- 性能指标统计
- 网络测试结果
- 错误信息记录

### Markdown报告
- 格式化的测试摘要
- 网络测试结果表格
- 性能指标展示
- 改进建议

### 报告位置
```
tests/reports/
├── network-test-report-2024-01-01T12-00-00.000Z.json
└── network-test-report-2024-01-01T12-00-00.000Z.md
```

## 配置说明

### 测试配置

测试配置在 `test-config.ts` 中定义，包括：

- **通用配置**: 超时时间、重试次数等
- **网络配置**: 启用的网络、端点测试等
- **性能配置**: 并发连接数、响应时间测试次数等
- **API配置**: 测试操作列表、测试地址等
- **报告配置**: 报告格式、输出目录等

### 环境变量

可以通过环境变量覆盖配置：

```bash
export TEST_TIMEOUT=20000
export TEST_NETWORKS=polkadot,kusama
export TEST_SKIP_SLOW=true
export TEST_OUTPUT_DIR=./custom-reports
```

## 故障排除

### 常见问题

1. **连接超时**
   - 检查网络连接
   - 增加超时时间: `--timeout 30000`
   - 跳过慢速测试: `--skip-slow`

2. **测试失败**
   - 使用详细模式查看错误: `--verbose`
   - 检查端点配置
   - 验证网络状态

3. **性能测试慢**
   - 跳过性能测试: `--skip-performance`
   - 使用快速环境: `--env quick`

### 调试技巧

1. **启用详细输出**
   ```bash
   node tests/run-tests.js --verbose
   ```

2. **只测试特定网络**
   ```bash
   node tests/run-tests.js --networks polkadot
   ```

3. **检查报告文件**
   ```bash
   ls tests/reports/
   cat tests/reports/network-test-report-*.md
   ```

## 开发指南

### 添加新测试

1. 在相应的测试文件中添加测试用例
2. 更新 `test-config.ts` 中的配置
3. 更新 `test-runner.ts` 中的测试逻辑

### 自定义配置

1. 修改 `test-config.ts` 中的默认配置
2. 添加新的测试环境
3. 更新命令行参数解析

### 扩展功能

1. 添加新的测试类型
2. 集成外部监控工具
3. 添加自动化CI/CD集成

## 最佳实践

1. **开发阶段**: 使用 `quick` 环境进行快速测试
2. **测试阶段**: 使用 `testing` 环境进行完整测试
3. **生产部署**: 使用 `production` 环境进行全面测试
4. **定期测试**: 建议每日运行基础测试，每周运行完整测试

## 技术支持

如果遇到问题或需要帮助：

1. 查看测试报告中的错误信息
2. 检查网络连接和端点状态
3. 参考故障排除部分
4. 查看详细日志输出

## 许可证

MIT License
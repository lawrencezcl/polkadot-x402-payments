# 跨链支付功能测试框架

## 概述

这是一个全面的跨链支付功能测试框架，专门用于验证跨链支付系统的各个核心功能。该框架包含了XCM跨链消息传递、资产转移完整性、路由负载均衡、监控告警和性能基准测试等关键测试模块。

## 功能特性

### 🚀 核心测试模块

1. **XCM跨链消息传递测试**
   - 验证XCM协议消息格式和结构
   - 测试消息发送和接收功能
   - 验证消息路由和验证机制
   - 确保跨链通信的可靠性

2. **跨链资产转移完整性验证**
   - 测试转移前后的余额验证
   - 监控资产转移过程状态
   - 验证转移证明和签名
   - 防护双花攻击等安全威胁

3. **跨链支付路由和负载均衡**
   - 测试智能路由选择算法
   - 验证负载均衡机制
   - 测试故障转移功能
   - 优化路由性能

4. **跨链交易监控和告警**
   - 实时监控交易状态
   - 智能告警规则引擎
   - 监控数据持久化
   - 告警恢复检测

5. **跨链支付性能基准测试**
   - 吞吐量基准测试
   - 延迟性能测试
   - 并发性能测试
   - 资源使用率监控

### 🛠️ 技术特性

- **多链支持**: 支持Polkadot、Kusama、Ethereum、Binance等主流区块链
- **并发测试**: 支持高并发场景下的性能测试
- **实时监控**: 提供实时的系统状态监控和告警
- **性能分析**: 详细的性能指标分析和报告
- **自动化**: 支持CI/CD集成的自动化测试
- **可扩展**: 模块化设计，易于扩展新功能

## 目录结构

```
code/testing/cross-chain/
├── README.md                    # 项目说明文档
├── package.json                 # 项目依赖配置
├── index.js                     # 主入口文件
├── run-tests.js                 # 测试运行器
├── config/                      # 配置文件目录
│   └── test-config.js           # 测试配置
├── xcm/                         # XCM测试模块
│   └── xcm-message-test.js      # XCM消息测试
├── asset-transfer/              # 资产转移测试模块
│   └── asset-integrity-test.js  # 资产完整性测试
├── routing/                     # 路由测试模块
│   └── routing-test.js          # 路由和负载均衡测试
├── monitoring/                  # 监控测试模块
│   └── monitoring-test.js       # 监控和告警测试
├── performance/                 # 性能测试模块
│   └── performance-test.js      # 性能基准测试
├── utils/                       # 工具函数
│   └── test-utils.js            # 测试工具函数
└── reports/                     # 测试报告输出目录
```

## 快速开始

### 安装依赖

```bash
cd code/testing/cross-chain
npm install
```

### 环境配置

1. **设置环境变量** (可选):
```bash
export POLKADOT_ENDPOINT="ws://localhost:9944"
export KUSAMA_ENDPOINT="ws://localhost:9933"
export ETHEREUM_ENDPOINT="http://localhost:8545"
export BINANCE_ENDPOINT="https://data-seed-prebsc-1-s1.binance.org:8545"
```

2. **配置文件**: 编辑 `config/test-config.js` 根据需要调整测试参数

### 运行测试

#### 运行所有测试
```bash
npm test
```

#### 运行特定测试套件
```bash
# 运行XCM测试
npm run test:xcm

# 运行资产转移测试
npm run test:asset

# 运行路由测试
npm run test:routing

# 运行监控测试
npm run test:monitoring

# 运行性能测试
npm run test:performance
```

#### 使用测试运行器
```bash
# 运行所有测试
node run-tests.js

# 运行特定测试套件
node run-tests.js --suite "XCM跨链消息传递测试"

# 并行运行测试
node run-tests.js --parallel true

# 不生成报告
node run-tests.js --no-report
```

#### 性能基准测试
```bash
npm run benchmark
```

#### 生成测试报告
```bash
npm run report
```

## 测试用例详解

### 1. XCM跨链消息传递测试

**测试内容**:
- XCM消息格式验证
- 消息发送和接收功能
- 消息路由机制
- 消息验证规则

**关键指标**:
- 消息处理延迟 < 5秒
- 消息成功率 > 95%
- 消息格式验证准确率 = 100%

### 2. 跨链资产转移完整性验证

**测试内容**:
- 转移前余额验证
- 转移过程状态监控
- 转移证明生成和验证
- 双花攻击防护

**关键指标**:
- 资产转移时间 < 30秒
- 余额验证准确率 = 100%
- 双花防护成功率 = 100%

### 3. 跨链支付路由和负载均衡

**测试内容**:
- 路由发现和选择
- 负载均衡算法
- 故障转移机制
- 性能优化

**关键指标**:
- 路由选择时间 < 2秒
- 负载分布方差 < 30%
- 故障转移时间 < 30秒

### 4. 跨链交易监控和告警

**测试内容**:
- 实时交易监控
- 告警规则引擎
- 监控数据持久化
- 告警恢复检测

**关键指标**:
- 监控延迟 < 1秒
- 告警响应时间 < 15秒
- 告警准确率 > 95%

### 5. 跨链支付性能基准测试

**测试内容**:
- 吞吐量基准测试
- 延迟性能测试
- 并发性能测试
- 资源使用率监控

**关键指标**:
- 吞吐量 > 100 TPS
- P95延迟 < 5秒
- CPU使用率 < 80%
- 内存使用率 < 85%

## 配置说明

### 网络配置

在 `config/test-config.js` 中配置各个区块链网络的连接信息:

```javascript
networks: {
  polkadot: {
    endpoint: 'ws://localhost:9944',
    chainId: 0,
    decimals: 10,
    symbol: 'DOT'
  },
  ethereum: {
    endpoint: 'http://localhost:8545',
    chainId: 1337,
    decimals: 18,
    symbol: 'ETH'
  }
}
```

### 测试参数配置

```javascript
testParams: {
  timeout: 300000,        // 测试超时时间
  retryAttempts: 3,       // 重试次数
  concurrentTests: 5,     // 并发测试数
  batchSize: 10          // 批次大小
}
```

### 性能基准配置

```javascript
benchmarks: {
  throughputTPS: 100,           // 吞吐量基准
  xcmMessageLatency: 5000,      // XCM消息延迟基准
  assetTransferTime: 30000,     // 资产转移时间基准
  maxCPUUsage: 80,              // CPU使用率上限
  maxMemoryUsage: 85            // 内存使用率上限
}
```

## 报告和监控

### 测试报告

测试完成后会自动生成以下报告:
- **综合测试报告**: `reports/cross-chain-test-report.json`
- **测试结果数据**: `reports/test-results.json`
- **性能基准报告**: 包含详细的性能指标分析

### 监控指标

框架提供以下监控指标:
- **吞吐量**: 每秒处理的交易数 (TPS)
- **延迟**: 平均响应时间、P95、P99延迟
- **错误率**: 失败交易比例
- **资源使用**: CPU、内存、网络使用率
- **可用性**: 系统正常运行时间比例

### 告警规则

内置以下告警规则:
- 高错误率告警 (错误率 > 5%)
- 高延迟告警 (平均延迟 > 10秒)
- 低吞吐量告警 (吞吐量 < 80 TPS)
- 资源耗尽告警 (CPU > 80% 或内存 > 85%)

## 扩展开发

### 添加新的测试模块

1. 在相应目录创建测试文件
2. 继承基础测试类
3. 实现测试方法
4. 在 `run-tests.js` 中注册

```javascript
// 示例: 新建 custom-test.js
class CustomTest {
  async runAllTests() {
    // 实现测试逻辑
  }
  
  getResults() {
    return {
      testSuite: '自定义测试',
      results: []
    };
  }
}

module.exports = CustomTest;
```

### 添加新的网络支持

在 `config/test-config.js` 中添加网络配置:

```javascript
networks: {
  newNetwork: {
    name: 'New Network',
    endpoint: 'ws://localhost:9999',
    chainId: 999,
    decimals: 18,
    symbol: 'NEW'
  }
}
```

### 自定义告警规则

```javascript
alerts: {
  rules: [
    {
      id: 'custom_alert',
      name: '自定义告警',
      condition: 'customMetric > threshold',
      severity: 'warning',
      enabled: true
    }
  ]
}
```

## 最佳实践

### 测试开发

1. **模块化设计**: 每个测试模块应该独立且可复用
2. **错误处理**: 完善的错误处理和重试机制
3. **资源清理**: 测试完成后及时清理资源
4. **数据隔离**: 确保测试数据不会相互影响

### 性能测试

1. **热身阶段**: 在正式测试前进行热身
2. **渐进负载**: 逐步增加测试负载
3. **监控资源**: 实时监控系统资源使用
4. **多次测试**: 进行多次测试确保结果稳定性

### 监控配置

1. **合理阈值**: 根据业务需求设置合理的告警阈值
2. **分级告警**: 区分警告和严重告警
3. **告警收敛**: 避免告警风暴
4. **恢复检测**: 及时检测和清除已恢复的告警

## 故障排除

### 常见问题

1. **网络连接失败**
   - 检查网络端点配置
   - 确认网络服务是否正常运行
   - 验证防火墙设置

2. **测试超时**
   - 增加超时时间配置
   - 检查系统性能
   - 优化测试逻辑

3. **内存不足**
   - 减少并发测试数量
   - 增加系统内存
   - 优化测试数据量

4. **测试结果不一致**
   - 检查测试环境一致性
   - 验证网络状态稳定性
   - 增加测试样本数量

### 调试模式

启用调试模式获取更详细的日志:

```bash
export DEBUG=true
export VERBOSE=true
npm test
```

### 日志分析

查看详细日志:
```bash
tail -f logs/test.log
```

## 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交变更
4. 推送到分支
5. 创建 Pull Request

### 代码规范

- 使用 ESLint 进行代码检查
- 遵循 JavaScript Standard Style
- 添加适当的注释和文档
- 确保测试覆盖率 > 80%

## 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 联系方式

- 项目维护者: [Your Name]
- 邮箱: [your.email@example.com]
- 问题反馈: [GitHub Issues](https://github.com/your-repo/issues)

## 更新日志

### v1.0.0 (2025-10-28)
- 初始版本发布
- 实现核心测试模块
- 添加性能基准测试
- 集成监控和告警功能

---

**注意**: 本框架目前处于开发阶段，部分功能可能还在完善中。如有问题或建议，请提交 Issue。
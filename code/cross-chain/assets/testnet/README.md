# 跨链资产转移测试系统

## 概述

这是一个完整的跨链资产转移测试系统，支持DOT、ROC、USDT等资产在Polkadot、Rococo和以太坊测试网之间的转移。系统包含资产锁定/解锁机制、费用管理、汇率管理、状态跟踪和监控功能。

## 功能特性

### 🔗 跨链转移支持
- **DOT资产**: Polkadot原生代币
- **ROC资产**: Rococo测试网代币  
- **USDT资产**: Tether USD稳定币
- **ETH资产**: 以太坊原生代币

### 🔒 资产锁定/解锁机制
- 安全的资产锁定机制
- 多重签名验证
- 状态验证和确认
- 失败恢复机制

### 💰 费用和汇率管理
- 动态费用计算
- 实时汇率更新
- 滑点保护
- 费用合理性验证

### 📊 状态跟踪和监控
- 实时转移状态跟踪
- 状态变更历史
- 监控告警系统
- 性能指标收集

### 🧪 完整测试套件
- 单元测试
- 集成测试
- 性能测试
- 压力测试
- 自动化测试脚本

## 目录结构

```
testnet/
├── config/                    # 配置文件
│   ├── networks.ts           # 网络配置
│   └── test-config.json      # 测试配置
├── tests/                    # 测试文件
│   └── cross-chain-asset-test-suite.ts  # 主测试套件
├── monitoring/               # 监控系统
│   ├── transfer-state-manager.ts        # 状态管理
│   └── fee-and-rate-manager.ts          # 费用汇率管理
├── scripts/                  # 脚本文件
│   └── run-tests.sh         # 自动化测试脚本
├── data/                    # 测试数据
└── README.md               # 说明文档
```

## 快速开始

### 1. 环境准备

确保系统已安装：
- Node.js (>= 16.0.0)
- npm (>= 8.0.0)
- TypeScript (>= 4.5.0)

### 2. 设置测试环境

```bash
# 克隆项目并进入测试目录
cd code/cross-chain/assets/testnet

# 运行设置脚本
chmod +x scripts/run-tests.sh
./scripts/run-tests.sh --setup
```

### 3. 运行测试

#### 运行所有测试
```bash
./scripts/run-tests.sh --all
```

#### 运行特定测试
```bash
# 单元测试
./scripts/run-tests.sh --unit

# 集成测试
./scripts/run-tests.sh --integration

# 性能测试
./scripts/run-tests.sh --performance

# 压力测试
./scripts/run-tests.sh --stress
```

#### 生成测试报告
```bash
./scripts/run-tests.sh --report
```

### 4. 清理环境
```bash
./scripts/run-tests.sh --clean
```

## 核心组件

### CrossChainAssetTestSuite

主要的测试套件类，包含所有测试用例：

```typescript
import { CrossChainAssetTestSuite } from './tests/cross-chain-asset-test-suite';

const testSuite = new CrossChainAssetTestSuite();
const results = await testSuite.runAllTests();
```

### TransferStateManager

状态管理和监控系统：

```typescript
import { TransferStateManager } from './monitoring/transfer-state-manager';

const stateManager = new TransferStateManager();

// 创建转移状态
stateManager.createTransferState(transfer);

// 更新状态
stateManager.updateTransferStatus(transferId, newStatus, metadata);

// 获取监控指标
const metrics = stateManager.getMetrics();
```

### FeeAndRateManager

费用和汇率管理系统：

```typescript
import { FeeAndRateManager } from './monitoring/fee-and-rate-manager';

const feeManager = new FeeAndRateManager();

// 计算转移费用
const feeCalculation = feeManager.calculateTransferFee(
  amount, 
  assetSymbol, 
  fromChain, 
  toChain
);

// 获取汇率
const rate = feeManager.getExchangeRate('DOT', 'ETH');
```

## 测试用例

### 资产锁定测试
- DOT资产锁定
- ROC资产锁定
- USDT资产锁定
- 并发锁定测试

### 资产解锁测试
- 正常解锁流程
- 验证失败处理
- 超时解锁处理

### 转移验证测试
- 有效转移验证
- 无效金额检测
- 签名验证
- 重放攻击防护

### 跨链路由测试
- Polkadot ↔ Rococo
- Polkadot ↔ Ethereum
- Rococo ↔ Ethereum

### 性能测试
- 响应时间测试
- 吞吐量测试
- 内存使用测试
- 并发处理测试

## 监控和告警

### 监控指标
- 转移成功率
- 平均处理时间
- 活跃转移数量
- 网络延迟
- 内存使用率

### 告警类型
- 转移失败
- 转移超时
- 网络错误
- 费用异常
- 系统负载过高

### 告警级别
- **LOW**: 信息性告警
- **MEDIUM**: 需要关注
- **HIGH**: 需要处理
- **CRITICAL**: 紧急处理

## 配置说明

### 网络配置

在 `config/networks.ts` 中配置测试网络：

```typescript
export const TESTNET_NETWORKS = {
  polkadot: {
    chainId: 0,
    name: 'Polkadot Testnet',
    rpcUrl: 'wss://westend-rpc.polkadot.io',
    // ... 其他配置
  }
};
```

### 资产配置

配置支持的资产：

```typescript
export const TESTNET_ASSETS = {
  DOT: {
    symbol: 'DOT',
    decimals: 10,
    minAmount: '1000000000', // 0.1 DOT
    maxAmount: '1000000000000000000', // 100 DOT
    feeRate: 0.001, // 0.1%
  }
};
```

### 限制配置

设置转移限制：

```typescript
export const TESTNET_LIMITS = {
  maxTransferAmount: '1000000000000000000000', // 最大转移金额
  maxTransfersPerDay: 1000, // 每日最大转移次数
  // ... 其他限制
};
```

## 故障排除

### 常见问题

1. **依赖安装失败**
   ```bash
   npm install --force
   ```

2. **TypeScript编译错误**
   ```bash
   npx tsc --build --clean
   ```

3. **测试超时**
   - 检查网络连接
   - 增加超时时间配置
   - 验证测试环境设置

4. **内存不足**
   - 增加Node.js内存限制
   - 减少并发测试数量
   - 清理临时数据

### 调试模式

启用详细日志：

```bash
DEBUG=* ./scripts/run-tests.sh --unit
```

### 日志查看

测试日志保存在 `logs/` 目录：
- `test-run.log`: 测试执行日志
- `error.log`: 错误日志
- `performance.log`: 性能指标日志

## 性能基准

### 目标性能指标
- **响应时间**: < 100ms
- **吞吐量**: > 10 transfers/second
- **成功率**: > 95%
- **内存使用**: < 80%

### 压力测试参数
- **最大并发**: 100 transfers
- **测试时长**: 1 minute
- **成功率阈值**: 95%

## 安全考虑

### 签名验证
- 所有转移都需要有效签名
- 支持多重签名验证
- 防重放攻击保护

### 权限控制
- 限制转移金额范围
- 限制转移频率
- 监控异常行为

### 数据保护
- 敏感数据加密存储
- 安全传输协议
- 审计日志记录

## 扩展开发

### 添加新资产

1. 在 `config/networks.ts` 中添加资产配置
2. 实现资产特定的锁定/解锁逻辑
3. 添加相应的测试用例
4. 更新文档

### 添加新链

1. 在网络配置中添加新链信息
2. 实现链特定的适配器
3. 配置跨链路由
4. 添加集成测试

### 监控扩展

1. 添加新的监控指标
2. 实现自定义告警规则
3. 集成外部监控系统
4. 添加可视化面板

## 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 创建Pull Request

### 代码规范
- 使用TypeScript
- 遵循ESLint规则
- 添加单元测试
- 更新文档

## 许可证

MIT License

## 支持

如有问题，请创建Issue或联系开发团队。

---

**注意**: 这是一个测试系统，仅用于开发和测试目的。请勿在生产环境中使用。
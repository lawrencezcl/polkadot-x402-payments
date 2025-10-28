# Ink!智能合约测试套件

这是一个全面的测试套件，用于测试X402支付智能合约的各种功能，包括基本功能、多签名、跨链支付和性能分析。

## 📋 测试套件组成

### 1. 基本功能测试 (`basic-functionality.test.ts`)
- ✅ 合约部署测试
- ✅ 支付创建测试
- ✅ 支付执行测试
- ✅ 余额管理测试
- ✅ 支付取消测试
- ✅ 权限控制测试
- ✅ 合约暂停测试

### 2. 多签名和超时功能测试 (`multisig-timeout.test.ts`)
- 🔐 多签名支付创建测试
- 🔐 多签名确认流程测试
- ⏰ 多签名超时处理测试
- 🔐 多签名取消测试
- 🔐 阈值验证测试
- 🔐 签名者管理测试
- ⏰ 自动超时处理测试

### 3. 跨链支付功能测试 (`cross-chain-payment.test.ts`)
- 🌉 跨链支付创建测试
- 🌉 跨链锁定铸造测试
- 🌉 跨链确认机制测试
- 🌉 跨链失败处理测试
- 🌉 中继器网络测试
- 🌉 跨链状态同步测试
- 🌉 跨链手续费测试
- 🌉 跨链安全机制测试

### 4. 性能分析和压力测试 (`performance-analysis.test.ts`)
- ⚡ 吞吐量测试
- ⚡ 延迟测试
- ⚡ 负载测试
- ⚡ 并发测试
- ⚡ 内存使用测试
- ⚡ 存储性能测试
- ⚡ 长时间稳定性测试
- ⚡ 极端负载测试

## 🚀 快速开始

### 环境要求

- Node.js >= 16.0.0
- TypeScript >= 4.5.0
- Polkadot.js API
- 正在运行的Substrate节点（本地或远程）

### 安装依赖

```bash
cd code/smart-contracts/tests
npm install
```

### 配置测试环境

1. 复制配置文件：
```bash
cp test-config.example.ts test-config.ts
```

2. 编辑 `test-config.ts` 文件，配置你的网络端点、合约地址和账户信息。

### 运行测试

#### 运行所有测试
```bash
npm run test:all
```

#### 运行特定测试套件
```bash
npm run test:basic          # 基本功能测试
npm run test:multisig       # 多签名和超时测试
npm run test:crosschain     # 跨链支付测试
npm run test:performance    # 性能分析测试
```

#### 运行单个测试文件
```bash
npm run test -- basic-functionality.test.ts
npm run test -- multisig-timeout.test.ts
npm run test -- cross-chain-payment.test.ts
npm run test -- performance-analysis.test.ts
```

## 📊 测试报告

测试完成后，会生成以下类型的报告：

### 控制台报告
- 实时测试进度
- 测试结果摘要
- 性能指标
- 错误详情

### 文件报告
- JSON格式详细报告 (`test-report-YYYY-MM-DD.json`)
- HTML格式可视化报告（可选）
- CSV格式数据报告（可选）

### 报告内容
- 测试执行时间
- 通过/失败/跳过的测试数量
- 成功率统计
- 性能指标分析
- 资源使用情况
- 改进建议

## ⚙️ 配置选项

### 网络配置
```typescript
network: {
  local: {
    endpoint: 'ws://localhost:9944',
    timeout: 10000
  }
}
```

### 合约配置
```typescript
contracts: {
  x402Payment: {
    address: '你的合约地址',
    abiPath: '合约ABI文件路径',
    gasLimit: 1000000
  }
}
```

### 测试参数
```typescript
testParameters: {
  basicFunctionality: {
    concurrentOperations: 10,
    testDurations: 30000
  },
  multisig: {
    threshold: 2,
    timeoutDuration: 300000
  },
  performance: {
    loadTestDuration: 300000,
    concurrentUsers: [10, 50, 100, 200]
  }
}
```

## 🔧 环境变量

可以通过环境变量覆盖配置：

```bash
export TEST_NETWORK_ENDPOINT="ws://localhost:9944"
export TEST_DEBUG_MODE="true"
export TEST_PARALLEL_EXECUTION="false"
export CONTRACT_ADDRESS="你的合约地址"
export CONCURRENT_USERS="10,50,100"
```

## 📈 性能基准

### 期望性能指标
- **吞吐量**: > 50 ops/sec
- **响应时间**: < 500ms (P95)
- **错误率**: < 1%
- **并发用户**: 支持 100+ 用户
- **系统可用性**: > 99.9%

### 资源使用
- **CPU使用率**: < 80%
- **内存使用**: < 1GB
- **存储使用**: 优化存储访问

## 🛠️ 开发指南

### 添加新测试

1. 创建新的测试文件：
```typescript
// new-feature.test.ts
import { ApiPromise, WsProvider } from '@polkadot/api';

class NewFeatureTest {
  async setup() { /* ... */ }
  async runTests() { /* ... */ }
  // 添加你的测试方法
}
```

2. 在 `test-runner.ts` 中注册测试套件：
```typescript
{
  name: '新功能测试',
  testClass: NewFeatureTest,
  description: '测试新功能',
  estimatedDuration: 15
}
```

### 测试最佳实践

1. **异步处理**: 所有测试方法都应该是异步的
2. **错误处理**: 妥善处理网络错误和合约错误
3. **资源清理**: 确保测试后清理资源
4. **性能监控**: 记录测试执行时间
5. **详细日志**: 提供有意义的测试日志

### 调试测试

启用调试模式：
```bash
export TEST_DEBUG_MODE="true"
npm run test
```

查看详细日志：
```typescript
console.log('调试信息:', data);
console.error('错误信息:', error);
```

## 🐛 故障排除

### 常见问题

1. **连接超时**
   - 检查网络端点是否正确
   - 确认节点是否正在运行
   - 增加超时时间配置

2. **合约调用失败**
   - 验证合约地址是否正确
   - 检查合约ABI文件
   - 确认账户有足够的余额

3. **测试执行缓慢**
   - 减少并发操作数量
   - 调整测试持续时间
   - 检查网络延迟

4. **内存不足**
   - 减少测试数据量
   - 增加Node.js内存限制
   - 优化测试逻辑

### 日志分析

查看详细日志：
```bash
npm run test:debug 2>&1 | tee test-debug.log
```

## 📚 相关文档

- [Ink! 文档](https://ink.substrate.io/)
- [Polkadot.js API](https://polkadot.js.org/docs/)
- [Substrate 开发指南](https://docs.substrate.io/)
- [智能合约测试最佳实践](https://docs.substrate.io/test/)

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 📄 许可证

本项目采用 MIT 许可证。详情请查看 [LICENSE](LICENSE) 文件。

## 📞 支持

如有问题或建议，请：
- 提交 Issue
- 发送邮件至 [support@example.com]
- 查看项目 Wiki

---

**注意**: 本测试套件正在积极开发中，功能和API可能会发生变化。请关注项目更新。
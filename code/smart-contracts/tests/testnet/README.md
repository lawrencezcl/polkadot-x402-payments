# 测试网智能合约测试套件

这是一个全面的测试套件，专门用于测试部署在测试网上的X402支付智能合约的各种功能，包括基本功能、跨网络交互、安全性和性能测试。

## 📋 测试套件组成

### 1. 基本功能测试 (`basic-functionality/`)
- ✅ 合约部署验证
- ✅ 支付创建功能
- ✅ 支付执行功能
- ✅ 支付取消功能
- ✅ 余额管理
- ✅ 管理员功能
- ✅ 紧急暂停功能
- ✅ 事件发射验证

### 2. 跨网络交互测试 (`cross-network/`)
- 🌐 网络连接性测试
- 🌉 跨网络支付创建
- 🌉 桥接交易流程
- 🌐 跨网络余额同步
- 📡 多网络事件监听
- 🔴 网络故障处理
- 🔐 跨网络安全验证
- ⚡ 跨网络性能测试

### 3. 安全性和权限控制测试 (`security/`)
- 🔄 重入攻击防护测试
- 🔢 数值溢出保护测试
- 🔐 访问控制机制测试
- ⏰ 时间戳操纵防护测试
- 🛡️ 拒绝服务攻击防护测试
- 👑 管理员权限控制测试
- 🎭 基于角色的访问控制测试
- 🔐 多签名安全测试
- 🔍 模糊测试漏洞检测
- ✅ 输入验证测试

### 4. 性能测试和压力测试 (`performance/`)
- ⚡ 负载性能测试
- 💪 压力极限测试
- ⏱️ 持久性稳定性测试
- ⏱️ 响应时间基准测试
- 🚀 吞吐量极限测试
- 🔀 并发操作测试
- 🧠 内存使用测试
- 💾 存储性能测试
- 🌐 网络延迟测试
- 📈 可扩展性测试

### 5. 报告生成工具 (`utils/`)
- 📊 综合测试报告生成器
- 📄 JSON格式详细报告
- 🌐 HTML格式可视化报告
- 📈 CSV格式数据报告
- 💡 智能建议生成

## 🚀 快速开始

### 环境要求

- Node.js >= 16.0.0
- TypeScript >= 4.5.0
- Polkadot.js API
- 测试网节点访问权限

### 安装依赖

```bash
cd code/smart-contracts/tests/testnet
npm install
```

### 配置测试环境

1. 编辑 `testnet-config.ts` 文件，配置你的测试网端点、合约地址和账户信息：

```typescript
export const defaultTestnetConfig = {
  networks: {
    westend: {
      name: 'Westend Test Network',
      endpoint: 'wss://westend-rpc.polkadot.io',
      wsEndpoint: 'wss://westend-rpc.polkadot.io',
      // ...
    }
  },
  contracts: {
    x402Payment: {
      westend: {
        address: '你的合约地址',
        abiPath: '合约ABI文件路径',
        // ...
      }
    }
  }
};
```

2. 配置测试账户（可选）：

```typescript
accounts: {
  admin: {
    mnemonic: '//Alice',
    address: '管理员地址',
    network: 'westend'
  },
  users: [
    {
      mnemonic: '//Bob',
      address: '用户地址',
      network: 'westend',
      balance: '1000000000000'
    }
  ]
}
```

### 运行测试

#### 运行所有测试
```bash
npm run testnet
```

#### 运行特定测试套件
```bash
npm run testnet -- basic          # 基本功能测试
npm run testnet -- cross-network  # 跨网络交互测试
npm run testnet -- security       # 安全性和权限控制测试
npm run testnet -- performance    # 性能测试和压力测试
```

#### 生成测试报告
```bash
npm run testnet -- report
```

#### 查看配置和执行计划
```bash
npm run testnet -- config         # 显示测试配置
npm run testnet -- plan           # 显示执行计划
```

## 📊 测试报告

测试完成后，会生成以下类型的报告：

### 控制台报告
- 实时测试进度
- 测试结果摘要
- 性能指标
- 错误详情

### 文件报告
- **JSON格式**: `testnet-comprehensive-report-YYYY-MM-DD.json`
- **HTML格式**: `testnet-comprehensive-report-YYYY-MM-DD.html`
- **CSV格式**: `testnet-test-results-YYYY-MM-DD.csv`

### 报告内容
- 测试执行时间
- 通过/失败/跳过的测试数量
- 成功率统计
- 性能指标分析
- 安全评分
- 跨网络交互统计
- 改进建议
- 测试结论

## ⚙️ 配置选项

### 网络配置
```typescript
networks: {
  westend: {
    endpoint: 'wss://westend-rpc.polkadot.io',
    wsEndpoint: 'wss://westend-rpc.polkadot.io',
    timeout: 20000
  }
}
```

### 合约配置
```typescript
contracts: {
  x402Payment: {
    westend: {
      address: '合约地址',
      abiPath: 'ABI文件路径',
      blockNumber: 1500000,
      verified: true
    }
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
  performance: {
    loadTestDuration: 300000,
    concurrentUsers: [10, 25, 50, 100],
    operationsPerSecond: 20
  },
  security: {
    enableSecurityTests: true,
    fuzzingTests: {
      enabled: true,
      iterations: 1000
    }
  }
}
```

## 🔧 环境变量

可以通过环境变量覆盖配置：

```bash
export TESTNET_NETWORK="westend"
export TESTNET_ENDPOINT="wss://westend-rpc.polkadot.io"
export TESTNET_CONTRACT_ADDRESS="你的合约地址"
export TESTNET_DEBUG_MODE="true"
export TESTNET_CONCURRENT_USERS="10,25,50,100"
```

## 📈 性能基准

### 期望性能指标
- **吞吐量**: > 20 ops/sec
- **响应时间**: < 500ms (P95)
- **错误率**: < 5%
- **并发用户**: 支持 100+ 用户
- **系统可用性**: > 95%

### 安全基准
- **安全评分**: > 90%
- **漏洞数量**: 0 个关键漏洞
- **权限控制**: 100% 通过
- **输入验证**: 100% 通过

## 🛠️ 开发指南

### 添加新测试

1. 创建新的测试文件：
```typescript
// new-feature.test.ts
import { TestnetBasicTest } from '../testnet-test-base';

class NewFeatureTest extends TestnetBasicTest {
  async testNewFeature(): Promise<void> {
    // 测试逻辑
  }
}
```

2. 在 `testnet-test-runner.ts` 中注册测试套件：
```typescript
{
  name: '新功能测试',
  testClass: NewFeatureTest,
  description: '测试新功能',
  estimatedDuration: 15,
  enabled: true
}
```

### 测试最佳实践

1. **异步处理**: 所有测试方法都应该是异步的
2. **错误处理**: 妥善处理网络错误和合约错误
3. **资源清理**: 确保测试后清理资源
4. **性能监控**: 记录测试执行时间
5. **详细日志**: 提供有意义的测试日志
6. **并发安全**: 考虑测试之间的并发影响

### 调试测试

启用调试模式：
```bash
export TESTNET_DEBUG_MODE="true"
npm run testnet
```

查看详细日志：
```typescript
if (this.config.environment.debugMode) {
  console.log('调试信息:', data);
}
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
npm run testnet 2>&1 | tee test-debug.log
```

## 📚 相关文档

- [Ink! 文档](https://ink.substrate.io/)
- [Polkadot.js API](https://polkadot.js.org/docs/)
- [Substrate 开发指南](https://docs.substrate.io/)
- [X402支付协议](../README.md)

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

### 代码规范

- 使用 TypeScript
- 遵循 ESLint 规则
- 添加适当的注释
- 编写单元测试
- 更新文档

## 📄 许可证

本项目采用 MIT 许可证。详情请查看 [LICENSE](../../LICENSE) 文件。

## 📞 支持

如有问题或建议，请：
- 提交 Issue
- 发送邮件至 [support@example.com]
- 查看项目 Wiki

## 🔄 更新日志

### v1.0.0 (2025-10-28)
- ✨ 初始版本发布
- ✅ 基本功能测试
- ✅ 跨网络交互测试
- ✅ 安全性和权限控制测试
- ✅ 性能测试和压力测试
- ✅ 报告生成工具
- ✅ HTML/JSON/CSV报告格式

---

**注意**: 本测试套件正在积极开发中，功能和API可能会发生变化。请关注项目更新。
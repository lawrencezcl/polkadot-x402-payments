# X402 Payment Contract - Westend Deployment Guide

## 概述

本指南详细说明如何在Westend测试网部署和配置X402支付智能合约。X402是一个基于Ink!开发的智能合约系统，支持多签名支付、跨链交易和治理功能。

## 目录结构

```
deployment/westend/
├── config/                 # 配置文件
│   ├── westend-network.json    # Westend网络配置
│   └── accounts.json           # 账户配置
├── contracts/             # 合约代码
│   ├── x402_payment_westend.rs # 主合约
│   └── governance.rs           # 治理模块
├── scripts/               # 部署脚本
│   ├── compile.sh             # 编译脚本
│   ├── deploy.sh              # 部署脚本
│   ├── setup-governance.sh    # 治理配置
│   ├── verify-deployment.sh   # 部署验证
│   └── run-tests.sh           # 测试脚本
├── tests/                 # 测试文件
├── verification/          # 验证文件
└── artifacts/             # 编译产物
```

## 前置要求

### 系统要求
- Rust 1.70+
- cargo-contract 2.0+
- Node.js 16+ (用于测试脚本)
- jq (JSON处理工具)

### 安装依赖

```bash
# 安装Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# 安装cargo-contract
cargo install cargo-contract --force

# 安装jq
sudo apt-get install jq  # Ubuntu/Debian
brew install jq          # macOS
```

### 网络要求
- 稳定的互联网连接
- 访问Westend RPC端点: `wss://westend-rpc.polkadot.io`

## 部署流程

### 1. 编译合约

```bash
# 进入部署目录
cd code/smart-contracts/deployment/westend

# 编译合约
chmod +x scripts/compile.sh
./scripts/compile.sh
```

编译过程包括：
- 检查系统环境
- 创建构建环境
- 编译智能合约
- 优化WASM二进制
- 生成元数据
- 创建部署产物

### 2. 配置网络和账户

编辑配置文件：

```bash
# 编辑网络配置
vim config/westend-network.json

# 编辑账户配置
vim config/accounts.json
```

**重要**: 在生产环境中，请使用真实的私钥而不是占位符。

### 3. 部署合约

```bash
# 设置合约地址环境变量（可选）
export CONTRACT_ADDRESS="5YourContractAddressHere"

# 运行部署脚本
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```

### 4. 配置治理和权限

```bash
# 设置合约地址
export CONTRACT_ADDRESS="5YourContractAddressHere"

# 配置治理参数
chmod +x scripts/setup-governance.sh
./scripts/setup-governance.sh
```

### 5. 验证部署

```bash
# 运行验证脚本
chmod +x scripts/verify-deployment.sh
./scripts/verify-deployment.sh
```

### 6. 运行测试

```bash
# 运行完整测试套件
chmod +x scripts/run-tests.sh
./scripts/run-tests.sh
```

## 合约功能

### 核心功能
- **支付管理**: 创建、确认和管理支付请求
- **多签名**: 支持多签名钱包和阈值验证
- **超时处理**: 自动处理超时支付和退款
- **跨链支付**: 支持XCM跨链交易

### 治理功能
- **管理员控制**: 基于角色的访问控制
- **提案系统**: 治理提案创建和投票
- **紧急暂停**: 紧急情况下的合约暂停
- **参数配置**: 可配置的治理参数

### 安全特性
- **访问控制**: 基于角色的权限管理
- **速率限制**: 防止DDoS攻击
- **输入验证**: 全面的参数验证
- **审计日志**: 完整的操作记录

## 配置参数

### 网络配置 (westend-network.json)

```json
{
  "network": {
    "name": "Westend Testnet",
    "chain_id": 4202,
    "rpc_endpoint": "wss://westend-rpc.polkadot.io",
    "symbol": "WND",
    "decimals": 18
  },
  "deployment": {
    "gas_limit": 1000000,
    "storage_deposit_limit": "1000000000000",
    "optimization_level": 3
  },
  "governance": {
    "admin_accounts": [...],
    "emergency_pause_threshold": 3,
    "proposal_threshold": "1000000000000000000",
    "voting_period": 50400
  }
}
```

### 账户配置 (accounts.json)

```json
{
  "deployer_accounts": [
    {
      "name": "admin",
      "address": "5...",
      "role": "admin",
      "permissions": ["deploy", "upgrade", "admin"]
    }
  ],
  "multisig_accounts": [
    {
      "name": "emergency_multisig",
      "threshold": 2,
      "signers": [...]
    }
  ]
}
```

## 部署验证

### 验证清单

部署完成后，请验证以下项目：

- [ ] 合约成功部署到Westend网络
- [ ] 合约地址可访问
- [ ] 管理员账户权限正确
- [ ] 治理参数配置正确
- [ ] 紧急暂停功能可用
- [ ] 监控和告警已设置

### 验证脚本

```bash
# 运行部署验证
./scripts/verify-deployment.sh

# 查看验证报告
cat verification-report.md
```

## 测试

### 测试类型

1. **单元测试**: 合约基本功能测试
2. **集成测试**: 完整支付流程测试
3. **安全测试**: 安全特性验证
4. **性能测试**: 性能和可扩展性测试
5. **跨链测试**: 跨链功能测试

### 运行测试

```bash
# 运行所有测试
./scripts/run-tests.sh

# 查看测试报告
cat test-reports/comprehensive-test-report.md
```

## 监控和维护

### 监控指标

- 合约状态
- 交易量
- Gas使用量
- 错误率
- 响应时间

### 监控工具

```bash
# 启动监控
./scripts/monitor-contract.sh

# 查看监控面板
open monitoring-dashboard.html
```

### 维护任务

- 定期检查合约状态
- 监控Gas使用情况
- 更新治理参数
- 处理紧急情况

## 故障排除

### 常见问题

1. **编译失败**
   - 检查Rust版本
   - 确认依赖安装
   - 查看错误日志

2. **部署失败**
   - 检查账户余额
   - 验证网络连接
   - 确认Gas限制

3. **测试失败**
   - 检查合约地址
   - 验证配置参数
   - 查看测试日志

### 日志位置

- 编译日志: `artifacts/`
- 部署日志: `logs/`
- 测试报告: `test-reports/`

## 安全注意事项

### 部署前检查

- [ ] 代码安全审计
- [ ] 私钥安全存储
- [ ] 网络配置验证
- [ ] 权限设置检查

### 运行时监控

- [ ] 交易监控
- [ ] 异常检测
- [ ] 性能监控
- [ ] 安全告警

### 应急响应

- [ ] 紧急暂停程序
- [ ] 故障恢复计划
- [ ] 通信预案
- [ ] 事后分析

## 升级和迁移

### 合约升级

```bash
# 编译新版本
./scripts/compile.sh

# 部署升级
./scripts/upgrade.sh
```

### 数据迁移

如需迁移数据，请参考专门的迁移文档。

## 支持和联系

- **技术支持**: support@x402.io
- **紧急联系**: emergency@x402.io
- **文档**: https://docs.x402.io
- **社区**: https://community.x402.io

## 许可证

本项目采用MIT许可证。详见LICENSE文件。

---

**版本**: 1.0.0  
**最后更新**: 2025-10-28  
**维护者**: X402开发团队
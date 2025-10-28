# 波卡测试网Ink!智能合约部署指南

## 概述

本指南将帮助您将X402支付智能合约部署到波卡测试网（Rococo或Westend）。

## 部署架构

```
波卡测试网部署架构
├── 配置管理
│   ├── polkadot-testnet.json    # 网络配置
│   ├── contracts.json           # 合约配置
│   └── accounts.json            # 账户配置
├── 部署脚本
│   └── deploy-polkadot-testnet.sh  # 主部署脚本
├── 构建产物
│   └── artifacts/               # WASM和元数据文件
├── 部署日志
│   └── logs/                    # 部署过程日志
└── 验证结果
    └── verification/            # 合约验证结果
```

## 快速开始

### 1. 环境准备

确保您已安装以下工具：

```bash
# 安装Rust和cargo
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# 安装cargo-contract
cargo install cargo-contract

# 安装其他依赖
npm install -g jq

# 可选：安装subkey用于账户生成
cargo install subkey
```

### 2. 配置网络

编辑配置文件以选择目标网络：

```bash
# 编辑网络配置
vim deployment/config/polkadot-testnet.json

# 设置默认网络（rococo或westend）
```

### 3. 生成测试账户

为选定的测试网生成账户：

```bash
# 生成Rococo测试账户
./deployment/scripts/deploy-polkadot-testnet.sh generate-account rococo

# 生成Westend测试账户
./deployment/scripts/deploy-polkadot-testnet.sh generate-account westend
```

### 4. 获取测试代币

从水龙头获取测试代币：

```bash
# Rococo水龙头
https://matrix.to/#/#rococo_faucet:matrix.org

# Westend水龙头
https://matrix.to/#/#westend_faucet:matrix.org
```

### 5. 完整部署

执行完整的部署流程：

```bash
# 部署到Rococo测试网
./deployment/scripts/deploy-polkadot-testnet.sh full-deploy rococo

# 部署到Westend测试网
./deployment/scripts/deploy-polkadot-testnet.sh full-deploy westend
```

## 详细命令说明

### 部署脚本命令

```bash
# 设置网络配置
./deployment/scripts/deploy-polkadot-testnet.sh setup-network <network>

# 生成测试账户
./deployment/scripts/deploy-polkadot-testnet.sh generate-account <network>

# 获取测试代币
./deployment/scripts/deploy-polkadot-testnet.sh get-tokens <network>

# 构建合约
./deployment/scripts/deploy-polkadot-testnet.sh build

# 部署合约
./deployment/scripts/deploy-polkadot-testnet.sh deploy <network>

# 验证合约
./deployment/scripts/deploy-polkadot-testnet.sh verify <network>

# 显示部署状态
./deployment/scripts/deploy-polkadot-testnet.sh status

# 生成部署报告
./deployment/scripts/deploy-polkadot-testnet.sh report

# 完整部署流程
./deployment/scripts/deploy-polkadot-testnet.sh full-deploy <network>
```

### 命令行选项

```bash
--network <network>   指定网络 (rococo|westend)
--admin <address>     指定管理员地址
--dry-run            试运行模式（不实际部署）
--verbose            详细输出
```

### 环境变量

```bash
export NETWORK="rococo"                    # 默认网络
export ADMIN_ADDRESS="your_address_here"   # 管理员地址
export DRY_RUN="true"                      # 试运行模式
export VERBOSE="true"                      # 详细输出
```

## 部署流程详解

### 1. 环境检查
- 检查cargo和cargo-contract安装
- 验证合约代码存在
- 确认配置文件完整

### 2. 账户准备
- 生成或导入部署账户
- 从水龙头获取测试代币
- 验证账户余额充足

### 3. 合约构建
- 清理之前的构建文件
- 编译Rust合约代码
- 生成WASM字节码和元数据

### 4. 合约部署
- 连接到波卡测试网RPC
- 实例化合约构造函数
- 设置管理员权限
- 配置Gas和存储限制

### 5. 部署验证
- 查询合约基本信息
- 测试合约公共方法
- 验证合约状态正确

### 6. 结果记录
- 保存合约地址
- 记录交易哈希
- 生成部署报告

## 配置文件说明

### polkadot-testnet.json
网络配置文件，包含RPC端点、货币信息等。

### contracts.json
合约配置，记录部署状态和历史。

### accounts.json
账户配置，存储部署账户信息。

## 故障排除

### 常见问题

1. **RPC连接失败**
   ```
   解决方案：检查网络连接，尝试其他RPC端点
   ```

2. **账户余额不足**
   ```
   解决方案：从水龙头获取更多测试代币
   ```

3. **合约构建失败**
   ```
   解决方案：检查Rust代码语法，确保依赖正确
   ```

4. **部署超时**
   ```
   解决方案：增加Gas限制，检查网络状态
   ```

### 调试模式

启用详细输出：

```bash
./deployment/scripts/deploy-polkadot-testnet.sh full-deploy rococo --verbose
```

### 试运行模式

测试部署流程（不实际部署）：

```bash
./deployment/scripts/deploy-polkadot-testnet.sh full-deploy rococo --dry-run
```

## 监控和验证

### 区块浏览器

部署完成后，可在以下浏览器中查看合约：

- **Rococo**: https://rococo.subscan.io
- **Westend**: https://westend.subscan.io

### 合约验证

脚本会自动验证合约功能：

```bash
# 验证已部署的合约
./deployment/scripts/deploy-polkadot-testnet.sh verify rococo
```

### 部署报告

生成详细的部署报告：

```bash
./deployment/scripts/deploy-polkadot-testnet.sh report
```

## 安全注意事项

1. **助记词安全**
   - 妥善保管账户助记词
   - 不要在生产环境中使用测试账户

2. **权限管理**
   - 合约管理员权限仅授予可信账户
   - 定期轮换管理员密钥

3. **测试验证**
   - 在测试网充分验证合约功能
   - 进行安全审计

## 后续步骤

1. **功能测试**
   - 测试所有合约方法
   - 验证支付流程

2. **性能优化**
   - 优化Gas使用
   - 减少存储开销

3. **生产准备**
   - 配置生产网络参数
   - 设置监控告警

4. **文档更新**
   - 更新API文档
   - 编写用户指南

## 支持和帮助

如遇到问题，请：

1. 检查部署日志文件
2. 查看区块浏览器状态
3. 参考故障排除指南
4. 联系开发团队

---

部署完成后，您将拥有一个在波卡测试网上运行的X402支付智能合约。
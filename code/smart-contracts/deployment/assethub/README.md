# AssetHub测试网资产合约部署指南

## 概述

本项目提供了在AssetHub测试网部署和管理资产管理智能合约的完整解决方案。包括合约编译、部署、资产管理和功能测试的全套工具。

## 项目结构

```
code/smart-contracts/deployment/assethub/
├── contracts/
│   ├── Cargo.toml                    # 合约依赖配置
│   └── asset_management.rs           # 主要资产管理合约代码
├── config/
│   └── assethub-config.json          # AssetHub网络配置
├── scripts/
│   ├── compile.sh                    # 合约编译脚本
│   ├── deploy.sh                     # 合约部署脚本
│   ├── asset-manager.sh              # 资产管理和转移脚本
│   └── test-asset-functions.sh       # 功能测试脚本
├── artifacts/
│   ├── asset_management.wasm         # 编译后的WASM文件
│   ├── asset_management.json         # 合约元数据
│   ├── contract_info.json            # 合约信息
│   └── gas_estimation.json           # Gas使用估算
├── verification/
│   └── deployment_info.json          # 部署信息
└── tests/
    └── results/                      # 测试结果
```

## 功能特性

### 核心功能

- ✅ **资产创建**: 创建自定义代币资产
- ✅ **资产转移**: 安全高效的资产转移
- ✅ **授权机制**: 支持代币授权和代理转移
- ✅ **铸造销毁**: 灵活的资产铸造和销毁功能
- ✅ **冻结机制**: 资产冻结和解冻控制
- ✅ **元数据管理**: 动态更新资产元数据
- ✅ **批量操作**: 支持批量资产操作

### 安全特性

- 🔒 **权限控制**: 严格的访问权限管理
- 🔒 **错误处理**: 完善的错误处理机制
- 🔒 **Gas优化**: 优化的Gas使用策略
- 🔒 **重入保护**: 防止重入攻击

## 快速开始

### 前置要求

1. **Rust环境**
   ```bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   source ~/.cargo/env
   ```

2. **cargo-contract**
   ```bash
   cargo install cargo-contract --force
   ```

3. **polkadot-js CLI**
   ```bash
   npm install -g @polkadot-js/cli
   ```

4. **jq (JSON处理工具)**
   ```bash
   # Ubuntu/Debian
   sudo apt-get install jq
   
   # macOS
   brew install jq
   
   # CentOS/RHEL
   sudo yum install jq
   ```

### 配置设置

1. **编辑配置文件**
   ```bash
   vim config/assethub-config.json
   ```

2. **设置必要的配置项**:
   - `accounts.deployer.mnemonic`: 部署者助记词
   - `accounts.admin.mnemonic`: 管理员助记词
   - `accounts.test_users`: 测试用户助记词

### 部署流程

#### 1. 编译合约

```bash
chmod +x scripts/compile.sh
./scripts/compile.sh
```

编译成功后会在 `artifacts/` 目录生成：
- `asset_management.wasm` - 合约字节码
- `asset_management.json` - 合约元数据
- `contract_info.json` - 合约信息
- `gas_estimation.json` - Gas使用估算

#### 2. 部署合约

```bash
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```

部署成功后会生成：
- `verification/deployment_info.json` - 部署信息
- `logs/deployment_log.txt` - 部署日志

#### 3. 资产管理和操作

```bash
chmod +x scripts/asset-manager.sh
./scripts/asset-manager.sh
```

提供交互式菜单，支持：
- 创建资产
- 转移资产
- 授权操作
- 铸造销毁
- 冻结管理
- 余额查询

#### 4. 功能测试

```bash
chmod +x scripts/test-asset-functions.sh
./scripts/test-asset-functions.sh
```

执行全面的功能测试，生成：
- `tests/results/test_results.json` - 测试结果JSON
- `tests/results/test_log.txt` - 测试日志
- `tests/results/test_report.html` - HTML测试报告

## 详细使用说明

### 合约接口

#### 创建资产
```javascript
create_asset(name, symbol, decimals, initial_supply)
```

#### 资产转移
```javascript
transfer(asset_id, to, amount)
```

#### 授权操作
```javascript
approve(asset_id, spender, amount)
transfer_from(asset_id, from, to, amount)
```

#### 铸造销毁
```javascript
mint(asset_id, to, amount)
burn(asset_id, amount)
```

#### 冻结管理
```javascript
freeze_asset(asset_id, freeze)
```

#### 元数据管理
```javascript
update_metadata(asset_id, metadata)
```

### 配置文件说明

#### 网络配置
```json
{
  "network": {
    "name": "AssetHub Testnet",
    "chain_id": "assethub-rococo",
    "rpc_endpoint": "wss://rococo-asset-hub-rpc.polkadot.io",
    "explorer_url": "https://assethub-rococo.subscan.io"
  }
}
```

#### 账户配置
```json
{
  "accounts": {
    "deployer": {
      "mnemonic": "your_deployer_mnemonic_here",
      "ss58_format": 42
    }
  }
}
```

#### 资产配置
```json
{
  "asset_config": {
    "max_assets": 10000,
    "max_metadata_length": 100,
    "asset_hub_fee": 1000000000000
  }
}
```

## 测试场景

### 基础功能测试

1. **资产创建测试**
   - 创建标准代币
   - 验证元数据正确性
   - 检查初始供应量

2. **转移功能测试**
   - 正常转移
   - 余额不足处理
   - 冻结状态检查

3. **授权机制测试**
   - 授权操作
   - 代理转移
   - 授权额度检查

4. **铸造销毁测试**
   - 铸造新代币
   - 销毁代币
   - 供应量更新

### 高级功能测试

5. **冻结机制测试**
   - 冻结资产
   - 解冻资产
   - 冻结状态验证

6. **元数据测试**
   - 更新元数据
   - 长度限制检查
   - 权限验证

7. **错误处理测试**
   - 无效操作处理
   - 权限错误
   - 边界条件

8. **性能测试**
   - 批量操作
   - Gas使用优化
   - 响应时间

## 监控和维护

### 日志监控

- **部署日志**: `logs/deployment_log.txt`
- **操作日志**: `logs/assets/`
- **测试日志**: `tests/results/test_log.txt`

### 性能监控

- Gas使用量监控
- 存储增长监控
- 交易成功率监控

### 安全检查

- 权限验证
- 输入参数验证
- 状态一致性检查

## 故障排除

### 常见问题

1. **编译失败**
   - 检查Rust版本: `rustc --version`
   - 更新依赖: `cargo update`
   - 清理缓存: `cargo clean`

2. **部署失败**
   - 检查网络连接
   - 验证账户余额
   - 确认Gas限制设置

3. **操作失败**
   - 检查权限设置
   - 验证参数格式
   - 查看错误日志

### 调试工具

```bash
# 检查合约状态
polkadot-js contract read --contract <address> --message <message>

# 查看交易详情
polkadot-js contract call --contract <address> --message <message> --dry-run

# 监控事件
polkadot-js contract listen --contract <address>
```

## 最佳实践

### 安全建议

1. **私钥管理**
   - 使用硬件钱包
   - 定期轮换密钥
   - 多重签名保护

2. **权限控制**
   - 最小权限原则
   - 定期权限审计
   - 紧急暂停机制

3. **Gas优化**
   - 批量操作
   - 存储优化
   - 计算优化

### 维护建议

1. **定期备份**
   - 合约状态备份
   - 配置信息备份
   - 密钥备份

2. **监控告警**
   - 异常交易监控
   - Gas使用告警
   - 性能指标监控

3. **版本管理**
   - 合约版本控制
   - 升级策略规划
   - 回滚机制

## 支持和贡献

### 获取帮助

- 查看项目文档
- 检查GitHub Issues
- 联系开发团队

### 贡献指南

1. Fork项目仓库
2. 创建功能分支
3. 提交代码变更
4. 创建Pull Request

## 许可证

本项目采用MIT许可证，详情请参阅LICENSE文件。

---

**注意**: 本项目仅用于测试目的。在生产环境使用前，请进行充分的安全审计和测试。
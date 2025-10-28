# 资产管理合约波卡主网部署文档

## 概述

本文档详细说明了资产管理合约在波卡主网的部署流程、配置要求、安全控制以及运维监控等关键信息。该合约支持DOT原生资产和跨链资产的转移、余额查询、权限管理等功能。

## 部署信息

### 基本信息
- **合约名称**: asset_management
- **合约版本**: 1.0.0
- **部署网络**: 波卡主网 (Polkadot)
- **部署时间**: 2025-10-28
- **部署者**: 超级管理员账户
- **合约类型**: Ink! 智能合约

### 网络配置
- **主网 RPC 端点**: `wss://rpc.polkadot.io`
- **备用 RPC 端点**: 
  - `wss://polkadot-rpc.dwellir.com`
  - `wss://polkadot.api.onfinality.io/public-ws`
  - `https://polkadot-rpc.publicnode.com`
  - `wss://1rpc.io/dot`
- **区块浏览器**: https://polkadot.subscan.io
- **链 ID**: 0 (主网)

## 合约功能

### 核心功能
1. **资产管理**
   - 注册和配置资产信息
   - 支持DOT原生资产
   - 支持平行链资产
   - 支持跨链资产

2. **资产转移**
   - 账户间资产转移
   - 余额查询和验证
   - 转移状态跟踪
   - 批量转移支持

3. **跨链转移**
   - 支持平行链间转移
   - XCM 协议集成
   - 跨链手续费管理
   - 转移确认机制

4. **权限管理**
   - 用户角色管理
   - 多重签名支持
   - 权限分级控制
   - 操作审计日志

### 安全特性
1. **访问控制**
   - 基于角色的权限控制 (RBAC)
   - 多重签名验证
   - 时间锁机制
   - 紧急停止功能

2. **风控机制**
   - 转移限额控制
   - 频率限制
   - 异常检测
   - 黑名单管理

3. **审计跟踪**
   - 完整的操作日志
   - 转移记录跟踪
   - 权限变更记录
   - 安全事件监控

## 部署前准备

### 系统要求
1. **硬件要求**
   - CPU: 4 核心以上
   - 内存: 8GB 以上
   - 存储: 100GB 以上 SSD
   - 网络: 稳定的互联网连接

2. **软件依赖**
   - Rust 1.70+
   - cargo-contract 2.0+
   - Node.js 16+
   - jq (JSON 处理工具)

### 环境配置
```bash
# 安装 Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# 安装 cargo-contract
cargo install cargo-contract --force

# 安装 Node.js 和 jq
# Ubuntu/Debian
sudo apt-get install nodejs npm jq

# macOS
brew install node jq
```

### 账户准备
1. **部署账户**
   - 生成安全的密钥对
   - 确保账户有足够的 DOT 余额
   - 设置多重签名 (推荐)

2. **管理员账户**
   - 配置超级管理员
   - 设置管理员权限
   - 配置备用管理员

## 部署流程

### 第一步: 环境验证
```bash
# 检查依赖
./deployment/production/check-dependencies.sh

# 验证网络连接
curl -X POST "https://rpc.polkadot.io" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"system_version","params":[],"id":1}'
```

### 第二步: 合约构建
```bash
cd code/smart-contracts/contracts/asset-management

# 清理之前的构建
cargo clean

# 构建合约
cargo contract build --release

# 验证构建结果
ls -la target/release/
# 应该包含: asset_management.wasm, asset_management.json
```

### 第三步: 合约验证
```bash
# 检查合约大小
WASM_SIZE=$(stat -f%z "target/release/asset_management.wasm" 2>/dev/null || stat -c%s "target/release/asset_management.wasm")
echo "合约大小: $WASM_SIZE bytes"

# 验证合约元数据
cargo contract metadata --validate-only
```

### 第四步: 合约部署
```bash
# 执行部署脚本
cd deployment/production
chmod +x deploy-mainnet.sh
./deploy-mainnet.sh mainnet-config.json
```

### 第五步: 验证部署
```bash
# 检查合约地址
cat contract-address.txt

# 验证合约状态
cargo contract call --contract <CONTRACT_ADDRESS> \
  --message get_contract_status \
  --url wss://rpc.polkadot.io
```

## 初始化配置

### 1. 资产注册
```bash
# 注册 DOT 资产
cargo contract call --contract <CONTRACT_ADDRESS> \
  --message register_asset \
  --args "DOT" "Polkadot" "DOT" 10 "118406844830000000000" true null \
  --url wss://rpc.polkadot.io
```

### 2. 权限配置
```bash
# 设置管理员权限
cargo contract call --contract <CONTRACT_ADDRESS> \
  --message set_role \
  --args <ADMIN_ADDRESS> "Admin" \
  --url wss://rpc.polkadot.io
```

### 3. 安全参数配置
```bash
# 更新安全配置
cargo contract call --contract <CONTRACT_ADDRESS> \
  --message update_config \
  --args <CONFIG_HASH> \
  --url wss://rpc.polkadot.io
```

## 跨链配置

### 支持的平行链
1. **Astar** (ID: 2000)
   - RPC: `wss://astar.api.onfinality.io/public-ws`
   - 手续费率: 30 basis points
   - 最小转移: 1 DOT
   - 最大转移: 1000 DOT

2. **Moonbeam** (ID: 2001)
   - RPC: `wss://moonbeam.api.onfinality.io/public-ws`
   - 手续费率: 25 basis points
   - 最小转移: 1 DOT
   - 最大转移: 1000 DOT

3. **Phala** (ID: 2002)
   - RPC: `wss://phala.api.onfinality.io/public-ws`
   - 手续费率: 35 basis points
   - 最小转移: 1 DOT
   - 最大转移: 500 DOT

4. **Bifrost** (ID: 2004)
   - RPC: `wss://bifrost.api.onfinality.io/public-ws`
   - 手续费率: 20 basis points
   - 最小转移: 1 DOT
   - 最大转移: 2000 DOT

### XCM 配置
```json
{
  "xcm_version": "V3",
  "max_instructions": 4,
  "weight_limit": "Unlimited",
  "fee_asset": {
    "parents": 0,
    "interior": "Here"
  }
}
```

## 监控配置

### 1. 健康检查
```bash
# 启动监控服务
./deployment/production/monitor.sh <CONTRACT_ADDRESS> <RPC_ENDPOINT>

# 检查合约状态
curl -X POST <RPC_ENDPOINT> \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_call","params":[{"to":"<CONTRACT_ADDRESS>","data":"0x00000000"},"latest"],"id":1}'
```

### 2. 告警配置
```json
{
  "alert_rules": {
    "large_transfer": {
      "threshold": "50000 DOT",
      "channels": ["email", "slack"]
    },
    "high_frequency": {
      "threshold": 50,
      "time_window": "1h",
      "channels": ["email"]
    },
    "contract_error": {
      "threshold": 1,
      "channels": ["email", "sms", "slack"]
    }
  }
}
```

### 3. 性能监控
- **转移成功率**: 目标 > 99.5%
- **平均确认时间**: 目标 < 30秒
- **系统可用性**: 目标 > 99.9%
- **错误率**: 目标 < 0.1%

## 安全控制

### 1. 权限管理
- **用户权限**: 基础转移和查询功能
- **管理员权限**: 资产冻结、限额设置
- **超级管理员权限**: 合约配置、紧急停止

### 2. 安全措施
- **多重签名**: 关键操作需要多签验证
- **时间锁**: 重要操作有延迟执行
- **审计日志**: 所有操作都有完整记录
- **紧急机制**: 一键停止所有操作

### 3. 风控规则
- **转移限额**: 
  - 用户: 单笔 1000 DOT, 每日 10000 DOT
  - 管理员: 单笔 100000 DOT, 每日 1000000 DOT
  - 超级管理员: 单笔 1000000 DOT, 每日 10000000 DOT

- **频率限制**: 
  - 用户: 每小时最多 50 笔
  - 管理员: 每小时最多 200 笔

## 运维操作

### 1. 日常维护
```bash
# 检查系统状态
./deployment/production/health-check.sh

# 备份配置
./deployment/production/backup-config.sh

# 更新监控
./deployment/production/update-monitoring.sh
```

### 2. 故障处理
```bash
# 紧急停止
cargo contract call --contract <CONTRACT_ADDRESS> \
  --message emergency_stop \
  --url wss://rpc.polkadot.io

# 恢复操作
cargo contract call --contract <CONTRACT_ADDRESS> \
  --message set_pause \
  --args false \
  --url wss://rpc.polkadot.io
```

### 3. 升级流程
```bash
# 1. 备份当前状态
./deployment/production/backup-state.sh

# 2. 部署新版本
./deploy-mainnet.sh new-config.json

# 3. 迁移数据
./deployment/production/migrate-data.sh

# 4. 验证功能
./deployment/production/verify-deployment.sh
```

## 测试验证

### 1. 功能测试
```bash
# 测试资产转移
cargo contract call --contract <CONTRACT_ADDRESS> \
  --message transfer \
  --args <RECIPIENT> <ASSET_ID> <AMOUNT> \
  --url wss://rpc.polkadot.io

# 测试跨链转移
cargo contract call --contract <CONTRACT_ADDRESS> \
  --message cross_chain_transfer \
  --args <TARGET_CHAIN> <RECIPIENT> <ASSET_ID> <AMOUNT> \
  --url wss://rpc.polkadot.io
```

### 2. 性能测试
```bash
# 压力测试
./deployment/production/load-test.sh

# 并发测试
./deployment/production/concurrency-test.sh
```

### 3. 安全测试
```bash
# 权限测试
./deployment/production/permission-test.sh

# 边界测试
./deployment/production/edge-case-test.sh
```

## 应急响应

### 1. 安全事件响应
1. **立即停止**: 激活紧急停止机制
2. **评估影响**: 分析受影响范围
3. **通知相关方**: 发送告警通知
4. **执行恢复**: 制定并执行恢复计划
5. **事后分析**: 详细分析事件原因

### 2. 技术故障响应
1. **问题诊断**: 快速定位问题原因
2. **临时措施**: 实施临时解决方案
3. **修复实施**: 部署修复补丁
4. **验证测试**: 确保修复有效
5. **监控跟踪**: 持续监控系统状态

### 3. 联系信息
- **技术负责人**: [联系方式]
- **安全负责人**: [联系方式]
- **运营负责人**: [联系方式]
- **紧急热线**: [联系方式]

## 合规要求

### 1. 监管合规
- 遵循当地法律法规
- 实施 KYC/AML 程序
- 定期合规审计
- 税务报告支持

### 2. 数据保护
- 用户隐私保护
- 数据加密存储
- 访问权限控制
- 数据备份策略

### 3. 审计要求
- 定期安全审计
- 操作日志审计
- 财务审计
- 合规性审计

## 附录

### A. 合约 ABI
详细的合约接口定义请参考生成的 `metadata.json` 文件。

### B. API 文档
完整的 API 文档请参考 `api-reference.md` 文件。

### C. 配置模板
各种配置文件的模板请参考 `config-templates/` 目录。

### D. 故障排除
常见问题和解决方案请参考 `troubleshooting.md` 文件。

---

**文档版本**: 1.0.0  
**最后更新**: 2025-10-28  
**维护团队**: 波卡资产管理团队  
**联系方式**: [联系邮箱]

---

> **重要提醒**: 本文档包含敏感信息，请妥善保管。生产环境部署前请务必进行充分测试和验证。
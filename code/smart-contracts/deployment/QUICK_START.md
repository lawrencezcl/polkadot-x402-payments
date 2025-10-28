# 🚀 波卡测试网部署快速开始指南

## 5分钟快速部署

### 前提条件
确保您的系统已安装以下工具：
```bash
# Rust和cargo
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source ~/.cargo/env

# cargo-contract
cargo install cargo-contract

# 其他工具
npm install -g jq
```

### 步骤1: 查看演示 (30秒)
```bash
cd /workspace/code/smart-contracts
bash deployment/scripts/demo-deployment.sh
```

### 步骤2: 检查环境 (30秒)
```bash
node deployment/scripts/deploy-helper.js status
```

### 步骤3: 开始部署 (3分钟)
```bash
node deployment/scripts/deploy-helper.js interactive
```

### 步骤4: 验证部署 (1分钟)
```bash
bash deployment/scripts/deploy-polkadot-testnet.sh status
```

## 一键部署命令

### 部署到Rococo测试网
```bash
bash deployment/scripts/deploy-polkadot-testnet.sh full-deploy rococo
```

### 部署到Westend测试网
```bash
bash deployment/scripts/deploy-polkadot-testnet.sh full-deploy westend
```

### 试运行模式 (不实际部署)
```bash
bash deployment/scripts/deploy-polkadot-testnet.sh full-deploy rococo --dry-run
```

## 获取测试代币

### Rococo水龙头
访问: https://matrix.to/#/#rococo_faucet:matrix.org
发送消息: "!drip YOUR_ADDRESS"

### Westend水龙头  
访问: https://matrix.to/#/#westend_faucet:matrix.org
发送消息: "!drip YOUR_ADDRESS"

## 查看部署结果

### 区块浏览器
- **Rococo**: https://rococo.subscan.io
- **Westend**: https://westend.subscan.io

### 生成部署报告
```bash
bash deployment/scripts/deploy-polkadot-testnet.sh report
```

## 常用命令参考

```bash
# 环境检查
bash deployment/scripts/deploy-polkadot-testnet.sh build

# 生成账户
bash deployment/scripts/deploy-polkadot-testnet.sh generate-account rococo

# 部署合约
bash deployment/scripts/deploy-polkadot-testnet.sh deploy rococo

# 验证合约
bash deployment/scripts/deploy-polkadot-testnet.sh verify rococo

# 显示状态
node deployment/scripts/deploy-helper.js status
```

## 需要帮助？

- 📖 查看详细文档: `deployment/README.md`
- ✅ 检查部署清单: `deployment/DEPLOYMENT_CHECKLIST.md`
- 📊 查看部署总结: `deployment/DEPLOYMENT_SUMMARY.md`
- 🎯 运行演示: `bash deployment/scripts/demo-deployment.sh`

---
**快速部署，现在就开始！** 🎉
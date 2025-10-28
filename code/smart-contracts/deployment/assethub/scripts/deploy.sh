#!/bin/bash

# AssetHub合约部署脚本
# 在AssetHub测试网部署资产管理合约

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 开始部署AssetHub资产管理合约...${NC}"

# 检查配置文件
if [ ! -f "config/assethub-config.json" ]; then
    echo -e "${RED}❌ 配置文件不存在: config/assethub-config.json${NC}"
    exit 1
fi

# 检查编译产物
if [ ! -f "artifacts/asset_management.wasm" ]; then
    echo -e "${RED}❌ WASM文件不存在，请先运行编译脚本${NC}"
    exit 1
fi

if [ ! -f "artifacts/asset_management.json" ]; then
    echo -e "${RED}❌ Metadata文件不存在，请先运行编译脚本${NC}"
    exit 1
fi

# 加载配置
echo -e "${BLUE}📋 加载配置信息...${NC}"
DEPLOYER_MNEMONIC=$(jq -r '.accounts.deployer.mnemonic' config/assethub-config.json)
RPC_ENDPOINT=$(jq -r '.network.rpc_endpoint' config/assethub-config.json)
GAS_LIMIT=$(jq -r '.deployment.gas_limit' config/assethub-config.json)
STORAGE_DEPOSIT_LIMIT=$(jq -r '.deployment.storage_deposit_limit' config/assethub-config.json)

# 验证必要的配置
if [ "$DEPLOYER_MNEMONIC" = "your_deployer_mnemonic_here" ]; then
    echo -e "${RED}❌ 请在config/assethub-config.json中配置真实的部署者助记词${NC}"
    exit 1
fi

echo -e "${GREEN}✅ 配置验证通过${NC}"

# 检查网络连接
echo -e "${BLUE}🌐 检查网络连接...${NC}"
if ! curl -s --connect-timeout 10 "$RPC_ENDPOINT" > /dev/null 2>&1; then
    echo -e "${RED}❌ 无法连接到RPC端点: $RPC_ENDPOINT${NC}"
    exit 1
fi

echo -e "${GREEN}✅ 网络连接正常${NC}"

# 创建部署目录
mkdir -p logs verification

# 部署合约
echo -e "${BLUE}📦 部署合约到AssetHub测试网...${NC}"

# 使用polkadot-js CLI部署
echo "正在部署合约..."
DEPLOYMENT_RESULT=$(polkadot-js contract deploy \
    --contract ./artifacts/asset_management.json \
    --code ./artifacts/asset_management.wasm \
    --suri "$DEPLOYER_MNEMONIC" \
    --url "$RPC_ENDPOINT" \
    --gas "$GAS_LIMIT" \
    --storageDepositLimit "$STORAGE_DEPOSIT_LIMIT" \
    --output json 2>&1)

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ 合约部署成功!${NC}"
    
    # 解析部署结果
    CONTRACT_ADDRESS=$(echo "$DEPLOYMENT_RESULT" | jq -r '.contract.address' 2>/dev/null || echo "unknown")
    TX_HASH=$(echo "$DEPLOYMENT_RESULT" | jq -r '.tx.hash' 2>/dev/null || echo "unknown")
    
    echo -e "${BLUE}📊 部署信息:${NC}"
    echo "  合约地址: $CONTRACT_ADDRESS"
    echo "  交易哈希: $TX_HASH"
    
    # 保存部署信息
    cat > verification/deployment_info.json << EOF
{
  "deployment_time": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "contract_address": "$CONTRACT_ADDRESS",
  "transaction_hash": "$TX_HASH",
  "network": "AssetHub Testnet",
  "gas_used": "$GAS_LIMIT",
  "storage_deposit": "$STORAGE_DEPOSIT_LIMIT",
  "deployer": "$DEPLOYER_MNEMONIC"
}
EOF

    # 验证部署
    echo -e "${BLUE}🔍 验证合约部署...${NC}"
    
    # 检查合约是否正确部署
    VERIFICATION_RESULT=$(polkadot-js contract read \
        --contract "$CONTRACT_ADDRESS" \
        --message "asset_registry" \
        --url "$RPC_ENDPOINT" 2>&1)
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 合约验证成功，合约正常运行${NC}"
    else
        echo -e "${YELLOW}⚠️  合约验证警告: $VERIFICATION_RESULT${NC}"
    fi
    
    # 初始化合约
    echo -e "${BLUE}⚙️  初始化合约...${NC}"
    
    INITIALIZE_RESULT=$(polkadot-js contract call \
        --contract "$CONTRACT_ADDRESS" \
        --message "initialize" \
        --suri "$DEPLOYER_MNEMONIC" \
        --url "$RPC_ENDPOINT" \
        --gas 10000000 \
        --output json 2>&1)
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 合约初始化成功${NC}"
    else
        echo -e "${YELLOW}⚠️  合约初始化失败: $INITIALIZE_RESULT${NC}"
    fi
    
    # 生成部署报告
    cat > logs/deployment_log.txt << EOF
AssetHub资产管理合约部署报告
===============================

部署时间: $(date)
网络: AssetHub测试网
RPC端点: $RPC_ENDPOINT

合约信息:
- 合约地址: $CONTRACT_ADDRESS
- 交易哈希: $TX_HASH
- Gas限制: $GAS_LIMIT
- 存储押金: $STORAGE_DEPOSIT_LIMIT

部署状态: 成功
验证状态: $([ $? -eq 0 ] && echo "通过" || echo "警告")

下一步操作:
1. 创建测试资产
2. 执行功能测试
3. 配置监控
EOF

    echo -e "${GREEN}🎉 合约部署完成!${NC}"
    echo -e "${BLUE}📝 部署信息已保存到: verification/deployment_info.json${NC}"
    echo -e "${BLUE}📋 部署日志已保存到: logs/deployment_log.txt${NC}"
    
else
    echo -e "${RED}❌ 合约部署失败${NC}"
    echo "错误信息: $DEPLOYMENT_RESULT"
    
    # 记录失败日志
    cat > logs/deployment_error.log << EOF
AssetHub合约部署失败
===================

失败时间: $(date)
错误信息: $DEPLOYMENT_RESULT

请检查:
1. 网络连接
2. 账户余额
3. Gas限制设置
4. 配置文件
EOF
    
    exit 1
fi
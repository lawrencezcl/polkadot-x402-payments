#!/bin/bash

# AssetHub资产管理和转移功能脚本
# 提供资产创建、转移、授权等核心功能

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🏦 AssetHub资产管理系统${NC}"

# 检查配置文件
if [ ! -f "config/assethub-config.json" ]; then
    echo -e "${RED}❌ 配置文件不存在${NC}"
    exit 1
fi

# 加载配置
CONTRACT_ADDRESS=$(jq -r '.contract_address' verification/deployment_info.json 2>/dev/null || echo "")
ADMIN_MNEMONIC=$(jq -r '.accounts.admin.mnemonic' config/assethub-config.json)
RPC_ENDPOINT=$(jq -r '.network.rpc_endpoint' config/assethub-config.json)

if [ -z "$CONTRACT_ADDRESS" ] || [ "$CONTRACT_ADDRESS" = "null" ]; then
    echo -e "${RED}❌ 合约未部署，请先运行部署脚本${NC}"
    exit 1
fi

# 创建操作日志目录
mkdir -p logs/assets

# 资产创建函数
create_asset() {
    local name=$1
    local symbol=$2
    local decimals=$3
    local initial_supply=$4
    
    echo -e "${BLUE}📝 创建资产: $name ($symbol)${NC}"
    
    RESULT=$(polkadot-js contract call \
        --contract "$CONTRACT_ADDRESS" \
        --message "create_asset" \
        --args "$name" "$symbol" "$decimals" "$initial_supply" \
        --suri "$ADMIN_MNEMONIC" \
        --url "$RPC_ENDPOINT" \
        --gas 15000000 \
        --output json 2>&1)
    
    if [ $? -eq 0 ]; then
        ASSET_ID=$(echo "$RESULT" | jq -r '.events[] | select(.event == "AssetCreated") | .data.asset_id' 2>/dev/null || echo "unknown")
        echo -e "${GREEN}✅ 资产创建成功，资产ID: $ASSET_ID${NC}"
        echo "$ASSET_ID"
    else
        echo -e "${RED}❌ 资产创建失败: $RESULT${NC}"
        echo "unknown"
    fi
}

# 资产转移函数
transfer_asset() {
    local asset_id=$1
    local to=$2
    local amount=$3
    local from_suri=$4
    
    echo -e "${BLUE}💸 转移资产: $asset_id -> $to (数量: $amount)${NC}"
    
    RESULT=$(polkadot-js contract call \
        --contract "$CONTRACT_ADDRESS" \
        --message "transfer" \
        --args "$asset_id" "$to" "$amount" \
        --suri "$from_suri" \
        --url "$RPC_ENDPOINT" \
        --gas 5000000 \
        --output json 2>&1)
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 资产转移成功${NC}"
    else
        echo -e "${RED}❌ 资产转移失败: $RESULT${NC}"
    fi
}

# 授权函数
approve_asset() {
    local asset_id=$1
    local spender=$2
    local amount=$3
    local owner_suri=$4
    
    echo -e "${BLUE}🔐 授权资产: $asset_id -> $spender (数量: $amount)${NC}"
    
    RESULT=$(polkadot-js contract call \
        --contract "$CONTRACT_ADDRESS" \
        --message "approve" \
        --args "$asset_id" "$spender" "$amount" \
        --suri "$owner_suri" \
        --url "$RPC_ENDPOINT" \
        --gas 5000000 \
        --output json 2>&1)
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 资产授权成功${NC}"
    else
        echo -e "${RED}❌ 资产授权失败: $RESULT${NC}"
    fi
}

# 铸造函数
mint_asset() {
    local asset_id=$1
    local to=$2
    local amount=$3
    
    echo -e "${BLUE}🪙 铸造资产: $asset_id -> $to (数量: $amount)${NC}"
    
    RESULT=$(polkadot-js contract call \
        --contract "$CONTRACT_ADDRESS" \
        --message "mint" \
        --args "$asset_id" "$to" "$amount" \
        --suri "$ADMIN_MNEMONIC" \
        --url "$RPC_ENDPOINT" \
        --gas 6000000 \
        --output json 2>&1)
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 资产铸造成功${NC}"
    else
        echo -e "${RED}❌ 资产铸造失败: $RESULT${NC}"
    fi
}

# 销毁函数
burn_asset() {
    local asset_id=$1
    local amount=$2
    local burner_suri=$3
    
    echo -e "${BLUE}🔥 销毁资产: $asset_id (数量: $amount)${NC}"
    
    RESULT=$(polkadot-js contract call \
        --contract "$CONTRACT_ADDRESS" \
        --message "burn" \
        --args "$asset_id" "$amount" \
        --suri "$burner_suri" \
        --url "$RPC_ENDPOINT" \
        --gas 6000000 \
        --output json 2>&1)
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 资产销毁成功${NC}"
    else
        echo -e "${RED}❌ 资产销毁失败: $RESULT${NC}"
    fi
}

# 冻结/解冻函数
freeze_asset() {
    local asset_id=$1
    local freeze=$2
    
    echo -e "${BLUE}❄️  $([ "$freeze" = "true" ] && echo "冻结" || echo "解冻")资产: $asset_id${NC}"
    
    RESULT=$(polkadot-js contract call \
        --contract "$CONTRACT_ADDRESS" \
        --message "freeze_asset" \
        --args "$asset_id" "$freeze" \
        --suri "$ADMIN_MNEMONIC" \
        --url "$RPC_ENDPOINT" \
        --gas 3000000 \
        --output json 2>&1)
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ 资产状态更新成功${NC}"
    else
        echo -e "${RED}❌ 资产状态更新失败: $RESULT${NC}"
    fi
}

# 查询资产余额
get_balance() {
    local asset_id=$1
    local account=$2
    
    echo -e "${BLUE}🔍 查询资产余额: $asset_id (账户: $account)${NC}"
    
    RESULT=$(polkadot-js contract read \
        --contract "$CONTRACT_ADDRESS" \
        --message "asset_balance" \
        --args "$asset_id" "$account" \
        --url "$RPC_ENDPOINT" \
        --output json 2>&1)
    
    if [ $? -eq 0 ]; then
        BALANCE=$(echo "$RESULT" | jq -r '.result' 2>/dev/null || echo "unknown")
        echo -e "${GREEN}💰 余额: $BALANCE${NC}"
    else
        echo -e "${RED}❌ 查询失败: $RESULT${NC}"
    fi
}

# 批量操作演示
demo_batch_operations() {
    echo -e "${YELLOW}🎭 开始批量操作演示...${NC}"
    
    # 创建测试资产
    echo -e "${BLUE}步骤1: 创建测试资产${NC}"
    ASSET1_ID=$(create_asset "TestToken" "TEST" 18 "1000000000000000000000000")
    ASSET2_ID=$(create_asset "SampleCoin" "SAMPLE" 8 "100000000000")
    
    if [ "$ASSET1_ID" != "unknown" ] && [ "$ASSET2_ID" != "unknown" ]; then
        echo -e "${GREEN}✅ 资产创建完成${NC}"
        
        # 获取测试用户账户
        USER1=$(jq -r '.accounts.test_users[0].mnemonic' config/assethub-config.json)
        USER2=$(jq -r '.accounts.test_users[1].mnemonic' config/assethub-config.json)
        
        # 铸造资产给用户
        echo -e "${BLUE}步骤2: 铸造资产给测试用户${NC}"
        mint_asset "$ASSET1_ID" "$USER1" "100000000000000000000000"
        mint_asset "$ASSET2_ID" "$USER1" "10000000000"
        
        # 转移资产
        echo -e "${BLUE}步骤3: 转移资产${NC}"
        transfer_asset "$ASSET1_ID" "$USER2" "50000000000000000000000" "$USER1"
        
        # 授权操作
        echo -e "${BLUE}步骤4: 授权操作${NC}"
        approve_asset "$ASSET1_ID" "$USER2" "10000000000000000000000" "$USER1"
        
        # 查询余额
        echo -e "${BLUE}步骤5: 查询余额${NC}"
        get_balance "$ASSET1_ID" "$USER1"
        get_balance "$ASSET1_ID" "$USER2"
        
        # 冻结操作
        echo -e "${BLUE}步骤6: 冻结操作${NC}"
        freeze_asset "$ASSET1_ID" "true"
        
        # 解冻操作
        echo -e "${BLUE}步骤7: 解冻操作${NC}"
        freeze_asset "$ASSET1_ID" "false"
        
        # 销毁操作
        echo -e "${BLUE}步骤8: 销毁操作${NC}"
        burn_asset "$ASSET1_ID" "1000000000000000000000" "$USER1"
        
        echo -e "${GREEN}🎉 批量操作演示完成!${NC}"
    else
        echo -e "${RED}❌ 资产创建失败，跳过后续操作${NC}"
    fi
}

# 菜单系统
show_menu() {
    echo -e "${BLUE}请选择操作:${NC}"
    echo "1. 创建资产"
    echo "2. 转移资产"
    echo "3. 授权资产"
    echo "4. 铸造资产"
    echo "5. 销毁资产"
    echo "6. 冻结/解冻资产"
    echo "7. 查询余额"
    echo "8. 批量操作演示"
    echo "9. 退出"
}

# 主循环
while true; do
    show_menu
    read -p "请输入选择 (1-9): " choice
    
    case $choice in
        1)
            read -p "输入资产名称: " name
            read -p "输入资产符号: " symbol
            read -p "输入小数位数: " decimals
            read -p "输入初始供应量: " supply
            create_asset "$name" "$symbol" "$decimals" "$supply"
            ;;
        2)
            read -p "输入资产ID: " asset_id
            read -p "输入接收地址: " to
            read -p "输入转移数量: " amount
            read -p "输入发送方私钥: " from_suri
            transfer_asset "$asset_id" "$to" "$amount" "$from_suri"
            ;;
        3)
            read -p "输入资产ID: " asset_id
            read -p "输入被授权方地址: " spender
            read -p "输入授权数量: " amount
            read -p "输入授权方私钥: " owner_suri
            approve_asset "$asset_id" "$spender" "$amount" "$owner_suri"
            ;;
        4)
            read -p "输入资产ID: " asset_id
            read -p "输入铸造目标地址: " to
            read -p "输入铸造数量: " amount
            mint_asset "$asset_id" "$to" "$amount"
            ;;
        5)
            read -p "输入资产ID: " asset_id
            read -p "输入销毁数量: " amount
            read -p "输入销毁方私钥: " burner_suri
            burn_asset "$asset_id" "$amount" "$burner_suri"
            ;;
        6)
            read -p "输入资产ID: " asset_id
            read -p "输入操作 (true=冻结, false=解冻): " freeze
            freeze_asset "$asset_id" "$freeze"
            ;;
        7)
            read -p "输入资产ID: " asset_id
            read -p "输入账户地址: " account
            get_balance "$asset_id" "$account"
            ;;
        8)
            demo_batch_operations
            ;;
        9)
            echo -e "${GREEN}👋 再见!${NC}"
            exit 0
            ;;
        *)
            echo -e "${RED}❌ 无效选择${NC}"
            ;;
    esac
    
    echo
    read -p "按回车键继续..."
done
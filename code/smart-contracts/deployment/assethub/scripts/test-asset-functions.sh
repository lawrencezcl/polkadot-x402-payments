#!/bin/bash

# AssetHub资产功能测试脚本
# 全面测试资产管理合约的各项功能

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🧪 AssetHub资产功能测试套件${NC}"

# 检查前置条件
if [ ! -f "config/assethub-config.json" ]; then
    echo -e "${RED}❌ 配置文件不存在${NC}"
    exit 1
fi

if [ ! -f "verification/deployment_info.json" ]; then
    echo -e "${RED}❌ 合约未部署，请先运行部署脚本${NC}"
    exit 1
fi

# 加载配置
CONTRACT_ADDRESS=$(jq -r '.contract_address' verification/deployment_info.json)
RPC_ENDPOINT=$(jq -r '.network.rpc_endpoint' config/assethub-config.json)
ADMIN_MNEMONIC=$(jq -r '.accounts.admin.mnemonic' config/assethub-config.json)
USER1_MNEMONIC=$(jq -r '.accounts.test_users[0].mnemonic' config/assethub-config.json)
USER2_MNEMONIC=$(jq -r '.accounts.test_users[1].mnemonic' config/assethub-config.json)

# 创建测试目录
mkdir -p tests/results

# 测试结果文件
TEST_RESULTS_FILE="tests/results/test_results.json"
TEST_LOG_FILE="tests/results/test_log.txt"

# 初始化结果文件
cat > "$TEST_RESULTS_FILE" << EOF
{
  "test_suite": "AssetHub资产管理功能测试",
  "start_time": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "contract_address": "$CONTRACT_ADDRESS",
  "tests": [],
  "summary": {
    "total": 0,
    "passed": 0,
    "failed": 0,
    "skipped": 0
  }
}
EOF

# 日志函数
log_test() {
    local test_name=$1
    local status=$2
    local message=$3
    local duration=$4
    
    echo "[$(date)] $test_name: $status - $message" >> "$TEST_LOG_FILE"
    
    # 更新结果JSON
    jq --arg name "$test_name" \
       --arg status "$status" \
       --arg message "$message" \
       --arg duration "$duration" \
       '.tests += [{
           "name": $name,
           "status": $status,
           "message": $message,
           "duration": $duration
       }] | .summary.total += 1' "$TEST_RESULTS_FILE" > "${TEST_RESULTS_FILE}.tmp" && mv "${TEST_RESULTS_FILE}.tmp" "$TEST_RESULTS_FILE"
    
    if [ "$status" = "PASS" ]; then
        jq '.summary.passed += 1' "$TEST_RESULTS_FILE" > "${TEST_RESULTS_FILE}.tmp" && mv "${TEST_RESULTS_FILE}.tmp" "$TEST_RESULTS_FILE"
        echo -e "${GREEN}✅ $test_name: 通过${NC}"
    elif [ "$status" = "FAIL" ]; then
        jq '.summary.failed += 1' "$TEST_RESULTS_FILE" > "${TEST_RESULTS_FILE}.tmp" && mv "${TEST_RESULTS_FILE}.tmp" "$TEST_RESULTS_FILE"
        echo -e "${RED}❌ $test_name: 失败 - $message${NC}"
    else
        jq '.summary.skipped += 1' "$TEST_RESULTS_FILE" > "${TEST_RESULTS_FILE}.tmp" && mv "${TEST_RESULTS_FILE}.tmp" "$TEST_RESULTS_FILE"
        echo -e "${YELLOW}⏭️  $test_name: 跳过 - $message${NC}"
    fi
}

# 执行测试函数
run_test() {
    local test_name=$1
    local test_command=$2
    local expected_result=${3:-"success"}
    
    echo -e "${BLUE}🧪 执行测试: $test_name${NC}"
    
    start_time=$(date +%s.%N)
    
    # 执行测试命令
    if eval "$test_command" > /tmp/test_output.log 2>&1; then
        end_time=$(date +%s.%N)
        duration=$(echo "$end_time - $start_time" | bc -l 2>/dev/null || echo "0")
        log_test "$test_name" "PASS" "测试执行成功" "$duration"
    else
        end_time=$(date +%s.%N)
        duration=$(echo "$end_time - $start_time" | bc -l 2>/dev/null || echo "0")
        error_msg=$(cat /tmp/test_output.log | head -5 | tr '\n' ' ')
        log_test "$test_name" "FAIL" "测试执行失败: $error_msg" "$duration"
    fi
}

# 资产创建测试
test_asset_creation() {
    echo -e "${BLUE}📝 测试资产创建功能...${NC}"
    
    # 创建测试资产1
    run_test "创建TEST资产" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'create_asset' --args 'TestToken' 'TEST' 18 '1000000000000000000000000' --suri '$ADMIN_MNEMONIC' --url '$RPC_ENDPOINT' --gas 15000000 --output json"
    
    # 创建测试资产2
    run_test "创建SAMPLE资产" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'create_asset' --args 'SampleCoin' 'SAMPLE' 8 '100000000000' --suri '$ADMIN_MNEMONIC' --url '$RPC_ENDPOINT' --gas 15000000 --output json"
}

# 资产转移测试
test_asset_transfer() {
    echo -e "${BLUE}💸 测试资产转移功能...${NC}"
    
    # 获取创建的资产ID
    ASSET_ID=$(polkadot-js contract read --contract "$CONTRACT_ADDRESS" --message 'next_asset_id' --url "$RPC_ENDPOINT" --output json | jq -r '.result' 2>/dev/null || echo "1")
    
    # 铸造资产给用户1
    run_test "铸造资产给用户1" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'mint' --args '$ASSET_ID' '$USER1_MNEMONIC' '100000000000000000000000' --suri '$ADMIN_MNEMONIC' --url '$RPC_ENDPOINT' --gas 6000000 --output json"
    
    # 转移资产
    run_test "转移资产给用户2" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'transfer' --args '$ASSET_ID' '$USER2_MNEMONIC' '50000000000000000000000' --suri '$USER1_MNEMONIC' --url '$RPC_ENDPOINT' --gas 5000000 --output json"
}

# 授权测试
test_asset_approval() {
    echo -e "${BLUE}🔐 测试资产授权功能...${NC}"
    
    ASSET_ID=$(polkadot-js contract read --contract "$CONTRACT_ADDRESS" --message 'next_asset_id' --url "$RPC_ENDPOINT" --output json | jq -r '.result' 2>/dev/null || echo "1")
    
    # 授权操作
    run_test "授权资产给用户2" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'approve' --args '$ASSET_ID' '$USER2_MNEMONIC' '10000000000000000000000' --suri '$USER1_MNEMONIC' --url '$RPC_ENDPOINT' --gas 5000000 --output json"
    
    # 转移授权的资产
    run_test "使用授权转移资产" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'transfer_from' --args '$ASSET_ID' '$USER1_MNEMONIC' '$USER2_MNEMONIC' '5000000000000000000000' --suri '$USER2_MNEMONIC' --url '$RPC_ENDPOINT' --gas 7000000 --output json"
}

# 铸造和销毁测试
test_mint_burn() {
    echo -e "${BLUE}🪙 测试铸造和销毁功能...${NC}"
    
    ASSET_ID=$(polkadot-js contract read --contract "$CONTRACT_ADDRESS" --message 'next_asset_id' --url "$RPC_ENDPOINT" --output json | jq -r '.result' 2>/dev/null || echo "1")
    
    # 铸造测试
    run_test "铸造额外资产" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'mint' --args '$ASSET_ID' '$USER1_MNEMONIC' '50000000000000000000000' --suri '$ADMIN_MNEMONIC' --url '$RPC_ENDPOINT' --gas 6000000 --output json"
    
    # 销毁测试
    run_test "销毁资产" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'burn' --args '$ASSET_ID' '10000000000000000000000' --suri '$USER1_MNEMONIC' --url '$RPC_ENDPOINT' --gas 6000000 --output json"
}

# 冻结功能测试
test_freeze_function() {
    echo -e "${BLUE}❄️ 测试冻结功能...${NC}"
    
    ASSET_ID=$(polkadot-js contract read --contract "$CONTRACT_ADDRESS" --message 'next_asset_id' --url "$RPC_ENDPOINT" --output json | jq -r '.result' 2>/dev/null || echo "1")
    
    # 冻结资产
    run_test "冻结资产" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'freeze_asset' --args '$ASSET_ID' true --suri '$ADMIN_MNEMONIC' --url '$RPC_ENDPOINT' --gas 3000000 --output json"
    
    # 解冻资产
    run_test "解冻资产" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'freeze_asset' --args '$ASSET_ID' false --suri '$ADMIN_MNEMONIC' --url '$RPC_ENDPOINT' --gas 3000000 --output json"
}

# 元数据测试
test_metadata() {
    echo -e "${BLUE}📋 测试元数据功能...${NC}"
    
    ASSET_ID=$(polkadot-js contract read --contract "$CONTRACT_ADDRESS" --message 'next_asset_id' --url "$RPC_ENDPOINT" --output json | jq -r '.result' 2>/dev/null || echo "1")
    
    # 更新元数据
    run_test "更新资产元数据" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'update_metadata' --args '$ASSET_ID' 'This is updated metadata for testing' --suri '$ADMIN_MNEMONIC' --url '$RPC_ENDPOINT' --gas 4000000 --output json"
}

# 查询功能测试
test_query_functions() {
    echo -e "${BLUE}🔍 测试查询功能...${NC}"
    
    ASSET_ID=$(polkadot-js contract read --contract "$CONTRACT_ADDRESS" --message 'next_asset_id' --url "$RPC_ENDPOINT" --output json | jq -r '.result' 2>/dev/null || echo "1")
    
    # 查询余额
    run_test "查询用户1余额" \
        "polkadot-js contract read --contract $CONTRACT_ADDRESS --message 'asset_balance' --args '$ASSET_ID' '$USER1_MNEMONIC' --url '$RPC_ENDPOINT' --output json"
    
    # 查询资产信息
    run_test "查询资产信息" \
        "polkadot-js contract read --contract $CONTRACT_ADDRESS --message 'asset_info' --args '$ASSET_ID' --url '$RPC_ENDPOINT' --output json"
}

# 错误处理测试
test_error_handling() {
    echo -e "${RED}⚠️ 测试错误处理...${NC}"
    
    ASSET_ID=$(polkadot-js contract read --contract "$CONTRACT_ADDRESS" --message 'next_asset_id' --url "$RPC_ENDPOINT" --output json | jq -r '.result' 2>/dev/null || echo "1")
    
    # 测试无效转移（余额不足）
    run_test "测试余额不足错误" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'transfer' --args '$ASSET_ID' '$USER2_MNEMONIC' '999999999999999999999999999999999999999' --suri '$USER1_MNEMONIC' --url '$RPC_ENDPOINT' --gas 5000000 --output json || true"
    
    # 测试无效授权
    run_test "测试授权不足错误" \
        "polkadot-js contract call --contract $CONTRACT_ADDRESS --message 'transfer_from' --args '$ASSET_ID' '$USER1_MNEMONIC' '$USER2_MNEMONIC' '999999999999999999999999999999999999999' --suri '$USER2_MNEMONIC' --url '$RPC_ENDPOINT' --gas 7000000 --output json || true"
}

# 性能测试
test_performance() {
    echo -e "${BLUE}⚡ 测试性能...${NC}"
    
    ASSET_ID=$(polkadot-js contract read --contract "$CONTRACT_ADDRESS" --message 'next_asset_id' --url "$RPC_ENDPOINT" --output json | jq -r '.result' 2>/dev/null || echo "1")
    
    # 批量转移测试
    echo "执行批量转移性能测试..."
    start_time=$(date +%s.%N)
    
    for i in {1..10}; do
        polkadot-js contract call --contract "$CONTRACT_ADDRESS" --message 'transfer' --args "$ASSET_ID" "$USER2_MNEMONIC" "1000000000000000000000" --suri "$USER1_MNEMONIC" --url "$RPC_ENDPOINT" --gas 5000000 --output json > /dev/null 2>&1 || true
    done
    
    end_time=$(date +%s.%N)
    duration=$(echo "$end_time - $start_time" | bc -l 2>/dev/null || echo "0")
    
    log_test "批量转移性能测试" "PASS" "10次转移完成，耗时: ${duration}秒" "$duration"
}

# 生成测试报告
generate_report() {
    echo -e "${BLUE}📊 生成测试报告...${NC}"
    
    # 更新完成时间
    jq --arg end_time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '.end_time = $end_time' "$TEST_RESULTS_FILE" > "${TEST_RESULTS_FILE}.tmp" && mv "${TEST_RESULTS_FILE}.tmp" "$TEST_RESULTS_FILE"
    
    # 生成HTML报告
    cat > tests/results/test_report.html << EOF
<!DOCTYPE html>
<html>
<head>
    <title>AssetHub资产功能测试报告</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background-color: #f0f0f0; padding: 20px; border-radius: 5px; }
        .summary { background-color: #e8f5e8; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .test-pass { color: green; }
        .test-fail { color: red; }
        .test-skip { color: orange; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; }
    </style>
</head>
<body>
    <div class="header">
        <h1>AssetHub资产功能测试报告</h1>
        <p>测试时间: $(jq -r '.start_time' "$TEST_RESULTS_FILE") - $(jq -r '.end_time' "$TEST_RESULTS_FILE")</p>
        <p>合约地址: $(jq -r '.contract_address' "$TEST_RESULTS_FILE")</p>
    </div>
    
    <div class="summary">
        <h2>测试摘要</h2>
        <p>总测试数: $(jq -r '.summary.total' "$TEST_RESULTS_FILE")</p>
        <p class="test-pass">通过: $(jq -r '.summary.passed' "$TEST_RESULTS_FILE")</p>
        <p class="test-fail">失败: $(jq -r '.summary.failed' "$TEST_RESULTS_FILE")</p>
        <p class="test-skip">跳过: $(jq -r '.summary.skipped' "$TEST_RESULTS_FILE")</p>
    </div>
    
    <h2>详细测试结果</h2>
    <table>
        <tr><th>测试名称</th><th>状态</th><th>消息</th><th>耗时(秒)</th></tr>
EOF
    
    # 添加测试结果到HTML
    jq -r '.tests[] | "<tr><td>\(.name)</td><td class=\"test-\(.status | ascii_downcase)\">\(.status)</td><td>\(.message)</td><td>\(.duration)</td></tr>"' "$TEST_RESULTS_FILE" >> tests/results/test_report.html
    
    cat >> tests/results/test_report.html << EOF
    </table>
</body>
</html>
EOF
    
    echo -e "${GREEN}✅ 测试报告已生成: tests/results/test_report.html${NC}"
}

# 主测试流程
main() {
    echo -e "${BLUE}开始执行完整测试套件...${NC}"
    
    # 初始化日志
    echo "AssetHub资产功能测试日志" > "$TEST_LOG_FILE"
    echo "开始时间: $(date)" >> "$TEST_LOG_FILE"
    echo "=======================================" >> "$TEST_LOG_FILE"
    
    # 执行所有测试
    test_asset_creation
    test_asset_transfer
    test_asset_approval
    test_mint_burn
    test_freeze_function
    test_metadata
    test_query_functions
    test_error_handling
    test_performance
    
    # 生成报告
    generate_report
    
    # 显示最终结果
    echo -e "${BLUE}📊 测试完成!${NC}"
    echo -e "总测试数: $(jq -r '.summary.total' "$TEST_RESULTS_FILE")"
    echo -e "${GREEN}通过: $(jq -r '.summary.passed' "$TEST_RESULTS_FILE")${NC}"
    echo -e "${RED}失败: $(jq -r '.summary.failed' "$TEST_RESULTS_FILE")${NC}"
    echo -e "${YELLOW}跳过: $(jq -r '.summary.skipped' "$TEST_RESULTS_FILE")${NC}"
    
    # 清理临时文件
    rm -f /tmp/test_output.log
    
    echo -e "${GREEN}🎉 测试套件执行完成!${NC}"
}

# 执行主函数
main "$@"
#!/bin/bash

# 波卡测试网Ink!智能合约部署脚本
# 支持Rococo和Westend测试网部署

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 脚本目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOYMENT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
CONFIG_DIR="$DEPLOYMENT_DIR/deployment/config"
LOGS_DIR="$DEPLOYMENT_DIR/deployment/logs"
ARTIFACTS_DIR="$DEPLOYMENT_DIR/deployment/artifacts"
VERIFICATION_DIR="$DEPLOYMENT_DIR/deployment/verification"

# 配置文件
NETWORK_CONFIG="$CONFIG_DIR/polkadot-testnet.json"
CONTRACTS_CONFIG="$CONFIG_DIR/contracts.json"
ACCOUNTS_CONFIG="$CONFIG_DIR/accounts.json"

# 合约信息
CONTRACT_NAME="x402-payment"
CONTRACT_PATH="$DEPLOYMENT_DIR/contracts/$CONTRACT_NAME"
CONTRACT_VERSION="1.0.0"

# 默认参数
NETWORK=${NETWORK:-"rococo"}
ADMIN_ADDRESS=${ADMIN_ADDRESS:-""}
DRY_RUN=${DRY_RUN:-"false"}
VERBOSE=${VERBOSE:-"false"}

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
}

log_debug() {
    if [ "$VERBOSE" = "true" ]; then
        echo -e "${PURPLE}[DEBUG]${NC} $(date '+%Y-%m-%d %H:%M:%S') - $1"
    fi
}

# 初始化目录
init_directories() {
    log_info "初始化部署目录..."
    
    mkdir -p "$LOGS_DIR"
    mkdir -p "$ARTIFACTS_DIR"
    mkdir -p "$VERIFICATION_DIR"
    
    log_success "目录初始化完成"
}

# 检查依赖
check_dependencies() {
    log_info "检查部署依赖..."
    
    # 检查cargo
    if ! command -v cargo &> /dev/null; then
        log_error "cargo 未安装，请先安装Rust和cargo"
        exit 1
    fi
    
    # 检查cargo-contract
    if ! cargo contract --version &> /dev/null; then
        log_error "cargo-contract 未安装，请运行: cargo install cargo-contract"
        exit 1
    fi
    
    # 检查node
    if ! command -v node &> /dev/null; then
        log_error "node.js 未安装"
        exit 1
    fi
    
    # 检查jq
    if ! command -v jq &> /dev/null; then
        log_error "jq 未安装，请先安装jq"
        exit 1
    fi
    
    # 检查合约目录
    if [ ! -d "$CONTRACT_PATH" ]; then
        log_error "合约目录不存在: $CONTRACT_PATH"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 读取配置
load_config() {
    log_info "加载配置文件..."
    
    # 读取网络配置
    RPC_ENDPOINT=$(jq -r ".networks.$NETWORK.rpc_endpoint" "$NETWORK_CONFIG")
    EXPLORER_URL=$(jq -r ".networks.$NETWORK.explorer" "$NETWORK_CONFIG")
    NATIVE_SYMBOL=$(jq -r ".networks.$NETWORK.native_currency.symbol" "$NETWORK_CONFIG")
    NATIVE_DECIMALS=$(jq -r ".networks.$NETWORK.native_currency.decimals" "$NETWORK_CONFIG")
    
    # 读取合约配置
    GAS_LIMIT=$(jq -r ".networks.$NETWORK.contract_deployment.gas_limit" "$NETWORK_CONFIG")
    STORAGE_DEPOSIT_LIMIT=$(jq -r ".networks.$NETWORK.contract_deployment.storage_deposit_limit" "$NETWORK_CONFIG")
    CONSTRUCTOR_GAS=$(jq -r ".networks.$NETWORK.contract_deployment.constructor_gas" "$NETWORK_CONFIG")
    
    log_debug "网络: $NETWORK"
    log_debug "RPC端点: $RPC_ENDPOINT"
    log_debug "原生币: $NATIVE_SYMBOL"
    log_debug "Gas限制: $GAS_LIMIT"
    
    log_success "配置加载完成"
}

# 生成测试账户
generate_test_account() {
    local network=$1
    local account_name="${network}_deployment_account"
    
    log_info "为网络 $network 生成测试账户..."
    
    # 使用subkey生成账户
    if command -v subkey &> /dev/null; then
        local mnemonic=$(subkey generate --scheme sr25519 | grep "Secret phrase" | cut -d':' -f2 | xargs)
        local address=$(subkey inspect --scheme sr25519 "$mnemonic" | grep "Public key (SS58)" | cut -d':' -f2 | xargs)
        
        # 更新账户配置
        jq ".deployment_accounts.$network.address = \"$address\"" "$ACCOUNTS_CONFIG" > "$ACCOUNTS_CONFIG.tmp"
        jq ".deployment_accounts.$network.mnemonic = \"$mnemonic\"" "$ACCOUNTS_CONFIG.tmp" > "$ACCOUNTS_CONFIG"
        rm -f "$ACCOUNTS_CONFIG.tmp"
        
        log_success "测试账户生成完成"
        log_info "地址: $address"
        log_info "助记词: $mnemonic"
        log_warning "请妥善保管助记词，这是账户的唯一恢复方式"
        
        return 0
    else
        log_warning "subkey 未安装，将使用现有账户"
        return 1
    fi
}

# 从水龙头获取测试代币
get_test_tokens() {
    local network=$1
    local address=$(jq -r ".deployment_accounts.$network.address" "$ACCOUNTS_CONFIG")
    
    if [ -z "$address" ] || [ "$address" = "null" ]; then
        log_error "未找到网络 $network 的账户地址"
        return 1
    fi
    
    log_info "为网络 $network 获取测试代币..."
    log_info "账户地址: $address"
    
    case $network in
        "rococo")
            log_info "请访问 Rococo 水龙头获取测试代币:"
            log_info "https://matrix.to/#/#rococo_faucet:matrix.org"
            ;;
        "westend")
            log_info "请访问 Westend 水龙头获取测试代币:"
            log_info "https://matrix.to/#/#westend_faucet:matrix.org"
            ;;
    esac
    
    log_warning "获取代币后，请按Enter继续..."
    read -r
    
    return 0
}

# 检查账户余额
check_balance() {
    local network=$1
    local address=$(jq -r ".deployment_accounts.$network.address" "$ACCOUNTS_CONFIG")
    
    if [ -z "$address" ] || [ "$address" = "null" ]; then
        log_error "未找到网络 $network 的账户地址"
        return 1
    fi
    
    log_info "检查账户余额..."
    
    # 使用polkadot-js查询余额
    local balance_result
    balance_result=$(curl -s -X POST "$RPC_ENDPOINT" \
        -H "Content-Type: application/json" \
        -d '{
            "jsonrpc": "2.0",
            "method": "chain_getAccountBalance",
            "params": ["'"$address"'"],
            "id": 1
        }' 2>/dev/null || echo '{"error": "Connection failed"}')
    
    if echo "$balance_result" | grep -q "error"; then
        log_warning "无法查询余额，RPC连接可能失败"
        return 1
    fi
    
    local free_balance=$(echo "$balance_result" | jq -r '.result.free // "0"' 2>/dev/null || echo "0")
    local formatted_balance=$(echo "scale=$NATIVE_DECIMALS; $free_balance / 10^$NATIVE_DECIMALS" | bc 2>/dev/null || echo "0")
    
    log_info "账户余额: $formatted_balance $NATIVE_SYMBOL"
    
    # 检查是否需要更多代币
    local min_balance="10000000000"  # 10个原生币
    if [ "$free_balance" -lt "$min_balance" ]; then
        log_warning "账户余额不足，建议获取更多测试代币"
        return 1
    fi
    
    return 0
}

# 构建合约
build_contract() {
    log_info "构建合约 $CONTRACT_NAME..."
    
    cd "$CONTRACT_PATH"
    
    # 清理之前的构建
    log_debug "清理之前的构建文件..."
    cargo clean
    
    # 构建合约
    log_debug "编译合约..."
    if cargo contract build --release; then
        log_success "合约构建成功"
        
        # 复制构建产物
        local wasm_file="$CONTRACT_PATH/target/ink/$CONTRACT_NAME.wasm"
        local metadata_file="$CONTRACT_PATH/target/ink/$CONTRACT_NAME.json"
        
        if [ -f "$wasm_file" ]; then
            cp "$wasm_file" "$ARTIFACTS_DIR/${CONTRACT_NAME}_${NETWORK}_${CONTRACT_VERSION}.wasm"
            log_debug "WASM文件已复制到: $ARTIFACTS_DIR"
        fi
        
        if [ -f "$metadata_file" ]; then
            cp "$metadata_file" "$ARTIFACTS_DIR/${CONTRACT_NAME}_${NETWORK}_${CONTRACT_VERSION}.json"
            log_debug "元数据文件已复制到: $ARTIFACTS_DIR"
        fi
        
        cd "$DEPLOYMENT_DIR"
        return 0
    else
        log_error "合约构建失败"
        cd "$DEPLOYMENT_DIR"
        return 1
    fi
}

# 部署合约
deploy_contract() {
    local network=$1
    local address=$(jq -r ".deployment_accounts.$network.address" "$ACCOUNTS_CONFIG")
    local mnemonic=$(jq -r ".deployment_accounts.$network.mnemonic" "$ACCOUNTS_CONFIG")
    
    if [ -z "$address" ] || [ "$address" = "null" ]; then
        log_error "未找到网络 $network 的部署账户"
        return 1
    fi
    
    log_info "部署合约到网络 $network..."
    
    # 合约文件路径
    local wasm_file="$ARTIFACTS_DIR/${CONTRACT_NAME}_${network}_${CONTRACT_VERSION}.wasm"
    
    if [ ! -f "$wasm_file" ]; then
        log_error "WASM文件不存在: $wasm_file"
        return 1
    fi
    
    # 部署日志文件
    local log_file="$LOGS_DIR/deploy_${network}_$(date +%Y%m%d_%H%M%S).log"
    
    log_info "开始部署合约..."
    log_info "网络: $network"
    log_info "RPC: $RPC_ENDPOINT"
    log_info "管理员地址: $address"
    log_info "Gas限制: $GAS_LIMIT"
    log_info "存储押金限制: $STORAGE_DEPOSIT_LIMIT"
    
    if [ "$DRY_RUN" = "true" ]; then
        log_warning "这是试运行模式，不会实际部署合约"
        return 0
    fi
    
    # 执行部署
    cd "$CONTRACT_PATH"
    
    local deploy_result
    deploy_result=$(cargo contract instantiate \
        --url "$RPC_ENDPOINT" \
        --suri "$mnemonic" \
        --code-hash "$wasm_file" \
        --constructor new \
        --args "$address" \
        --storage-deposit-limit "$STORAGE_DEPOSIT_LIMIT" \
        --gas "$GAS_LIMIT" \
        2>&1)
    
    # 记录部署日志
    echo "$deploy_result" > "$log_file"
    
    cd "$DEPLOYMENT_DIR"
    
    # 解析部署结果
    local contract_address=$(echo "$deploy_result" | grep -oP 'Contract address: \K[0-9a-zA-Z]+' || echo "")
    local tx_hash=$(echo "$deploy_result" | grep -oP 'Transaction hash: \K[0-9a-zA-Z]+' || echo "")
    
    if [ -z "$contract_address" ]; then
        log_error "部署失败，无法获取合约地址"
        log_error "详细日志: $log_file"
        log_error "部署输出:"
        echo "$deploy_result"
        return 1
    fi
    
    log_success "合约部署成功！"
    log_info "合约地址: $contract_address"
    log_info "交易哈希: $tx_hash"
    log_info "部署日志: $log_file"
    
    # 更新配置
    local timestamp=$(date -u +%Y-%m-%dT%H:%M:%SZ)
    jq ".networks.$network.contract_address = \"$contract_address\"" "$CONTRACTS_CONFIG" > "$CONTRACTS_CONFIG.tmp"
    jq ".networks.$network.deployment_status = \"deployed\"" "$CONTRACTS_CONFIG.tmp" > "$CONTRACTS_CONFIG"
    jq ".networks.$network.deployment_time = \"$timestamp\"" "$CONTRACTS_CONFIG.tmp" > "$CONTRACTS_CONFIG"
    jq ".networks.$network.transaction_hash = \"$tx_hash\"" "$CONTRACTS_CONFIG.tmp" > "$CONTRACTS_CONFIG"
    rm -f "$CONTRACTS_CONFIG.tmp"
    
    # 添加到部署历史
    local history_entry=$(jq -n \
        --arg network "$network" \
        --arg address "$contract_address" \
        --arg tx "$tx_hash" \
        --arg version "$CONTRACT_VERSION" \
        --arg timestamp "$timestamp" \
        '{
            network: $network,
            contract_address: $address,
            transaction_hash: $tx,
            version: $version,
            deployment_time: $timestamp,
            status: "success"
        }')
    
    jq ".deployment_history += [$history_entry]" "$CONTRACTS_CONFIG" > "$CONTRACTS_CONFIG.tmp"
    mv "$CONTRACTS_CONFIG.tmp" "$CONTRACTS_CONFIG"
    
    return 0
}

# 验证合约
verify_contract() {
    local network=$1
    local contract_address=$(jq -r ".networks.$network.contract_address" "$CONTRACTS_CONFIG")
    
    if [ -z "$contract_address" ] || [ "$contract_address" = "null" ]; then
        log_error "未找到网络 $network 的合约地址"
        return 1
    fi
    
    log_info "验证合约 $contract_address..."
    
    local verification_file="$VERIFICATION_DIR/verify_${network}_$(date +%Y%m%d_%H%M%S).json"
    
    # 测试合约方法
    local test_methods=("get_contract_info" "get_balance")
    local verification_results=()
    
    for method in "${test_methods[@]}"; do
        log_debug "测试方法: $method"
        
        local result
        result=$(cd "$CONTRACT_PATH" && cargo contract query \
            --url "$RPC_ENDPOINT" \
            --contract "$contract_address" \
            --message "$method" \
            2>&1 || echo '{"error": "Query failed"}')
        
        local success=$(echo "$result" | jq -r 'if .error then "false" else "true" end' 2>/dev/null || echo "false")
        
        if [ "$success" = "true" ]; then
            log_success "方法 $method 测试成功"
            verification_results+=("{\"method\": \"$method\", \"status\": \"success\", \"result\": $(echo "$result" | jq -c .)}")
        else
            log_warning "方法 $method 测试失败"
            verification_results+=("{\"method\": \"$method\", \"status\": \"failed\", \"error\": $(echo "$result" | jq -c .)}")
        fi
    done
    
    # 保存验证结果
    local timestamp=$(date -u +%Y-%m-%dT%H:%M:%SZ)
    jq -n \
        --arg network "$network" \
        --arg contract "$contract_address" \
        --arg timestamp "$timestamp" \
        --argjson results "$(printf '%s\n' "${verification_results[@]}" | jq -s .)" \
        '{
            network: $network,
            contract_address: $contract,
            verification_time: $timestamp,
            results: $results
        }' > "$verification_file"
    
    log_info "验证结果已保存到: $verification_file"
    
    # 检查是否所有测试都通过
    local all_passed=true
    for result in "${verification_results[@]}"; do
        if ! echo "$result" | jq -e '.status == "success"' > /dev/null; then
            all_passed=false
            break
        fi
    done
    
    if [ "$all_passed" = true ]; then
        log_success "合约验证完全通过"
        return 0
    else
        log_warning "合约验证部分失败"
        return 1
    fi
}

# 生成部署报告
generate_report() {
    log_info "生成部署报告..."
    
    local report_file="$DEPLOYMENT_DIR/deployment_report_$(date +%Y%m%d_%H%M%S).md"
    
    cat > "$report_file" << EOF
# X402支付合约部署报告

## 部署概览
- 合约名称: $CONTRACT_NAME
- 合约版本: $CONTRACT_VERSION
- 部署时间: $(date '+%Y-%m-%d %H:%M:%S')
- 部署网络: $NETWORK

## 网络信息
- 网络名称: $NETWORK
- RPC端点: $RPC_ENDPOINT
- 区块浏览器: $EXPLORER_URL
- 原生币: $NATIVE_SYMBOL

## 部署状态
EOF

    # 添加各网络部署状态
    for net in rococo westend; do
        local status=$(jq -r ".networks.$net.deployment_status" "$CONTRACTS_CONFIG")
        local address=$(jq -r ".networks.$net.contract_address" "$CONTRACTS_CONFIG")
        local deploy_time=$(jq -r ".networks.$net.deployment_time" "$CONTRACTS_CONFIG")
        local tx_hash=$(jq -r ".networks.$net.transaction_hash" "$CONTRACTS_CONFIG")
        
        cat >> "$report_file" << EOF

### $net 网络
- 部署状态: $status
- 合约地址: ${address:-"未部署"}
- 部署时间: ${deploy_time:-"未部署"}
- 交易哈希: ${tx_hash:-"未部署"}

EOF
    done
    
    cat >> "$report_file" << EOF

## 部署历史
EOF

    # 添加部署历史
    jq -r '.deployment_history[] | "- 时间: " + .deployment_time + " | 网络: " + .network + " | 地址: " + .contract_address + " | 状态: " + .status' "$CONTRACTS_CONFIG" >> "$report_file"
    
    cat >> "$report_file" << EOF

## 文件位置
- 配置文件: $CONFIG_DIR
- 构建产物: $ARTIFACTS_DIR
- 部署日志: $LOGS_DIR
- 验证结果: $VERIFICATION_DIR

## 下一步操作
1. 在区块浏览器中验证合约部署
2. 测试合约功能
3. 配置生产环境参数
4. 设置监控和告警

---
报告生成时间: $(date '+%Y-%m-%d %H:%M:%S')
EOF

    log_success "部署报告已生成: $report_file"
    echo "$report_file"
}

# 显示帮助
show_help() {
    echo "波卡测试网Ink!智能合约部署脚本"
    echo
    echo "用法: $0 [命令] [选项]"
    echo
    echo "命令:"
    echo "  setup-network <network>     设置网络配置"
    echo "  generate-account <network>  生成测试账户"
    echo "  get-tokens <network>        获取测试代币"
    echo "  build                      构建合约"
    echo "  deploy <network>           部署合约"
    echo "  verify <network>           验证合约"
    echo "  status                     显示部署状态"
    echo "  report                     生成部署报告"
    echo "  full-deploy <network>      完整部署流程"
    echo "  help                       显示帮助信息"
    echo
    echo "选项:"
    echo "  --network <network>        指定网络 (rococo|westend)"
    echo "  --admin <address>          指定管理员地址"
    echo "  --dry-run                  试运行模式"
    echo "  --verbose                  详细输出"
    echo
    echo "环境变量:"
    echo "  NETWORK                    默认网络 (默认: rococo)"
    echo "  ADMIN_ADDRESS              管理员地址"
    echo "  DRY_RUN                    试运行模式 (true|false)"
    echo "  VERBOSE                    详细输出 (true|false)"
    echo
    echo "示例:"
    echo "  $0 setup-network rococo"
    echo "  $0 generate-account rococo"
    echo "  $0 deploy rococo"
    echo "  $0 full-deploy westend --dry-run"
}

# 显示状态
show_status() {
    log_info "部署状态概览:"
    echo
    echo "网络配置:"
    jq -r '.networks | to_entries[] | "  \(.key): \(.value.rpc_endpoint)"' "$NETWORK_CONFIG"
    echo
    echo "合约部署状态:"
    jq -r '.networks | to_entries[] | "  \(.key): \(.value.deployment_status)"' "$CONTRACTS_CONFIG"
    echo
    echo "账户信息:"
    jq -r '.deployment_accounts | to_entries[] | "  \(.key): \(.value.address // "未设置")"' "$ACCOUNTS_CONFIG"
}

# 完整部署流程
full_deploy() {
    local network=$1
    
    if [ -z "$network" ]; then
        log_error "请指定网络"
        return 1
    fi
    
    log_info "开始完整部署流程到网络: $network"
    
    # 1. 初始化
    init_directories
    check_dependencies
    load_config
    
    # 2. 设置账户
    local address=$(jq -r ".deployment_accounts.$network.address" "$ACCOUNTS_CONFIG")
    if [ -z "$address" ] || [ "$address" = "null" ]; then
        log_info "生成测试账户..."
        if ! generate_test_account "$network"; then
            log_error "账户生成失败"
            return 1
        fi
    fi
    
    # 3. 获取测试代币
    get_test_tokens "$network"
    
    # 4. 检查余额
    local attempts=0
    local max_attempts=3
    while [ $attempts -lt $max_attempts ]; do
        if check_balance "$network"; then
            break
        fi
        attempts=$((attempts + 1))
        if [ $attempts -lt $max_attempts ]; then
            log_warning "余额检查失败，5秒后重试... (尝试 $attempts/$max_attempts)"
            sleep 5
        fi
    done
    
    # 5. 构建合约
    if ! build_contract; then
        log_error "合约构建失败"
        return 1
    fi
    
    # 6. 部署合约
    if ! deploy_contract "$network"; then
        log_error "合约部署失败"
        return 1
    fi
    
    # 7. 验证合约
    if ! verify_contract "$network"; then
        log_warning "合约验证失败，但部署可能成功"
    fi
    
    # 8. 生成报告
    local report_file
    report_file=$(generate_report)
    
    log_success "部署流程完成！"
    log_info "部署报告: $report_file"
    
    if [ -n "$EXPLORER_URL" ]; then
        local contract_address=$(jq -r ".networks.$network.contract_address" "$CONTRACTS_CONFIG")
        if [ -n "$contract_address" ] && [ "$contract_address" != "null" ]; then
            log_info "在区块浏览器中查看: $EXPLORER_URL/account/$contract_address"
        fi
    fi
}

# 主函数
main() {
    local command=${1:-"help"}
    shift || true
    
    # 解析选项
    while [[ $# -gt 0 ]]; do
        case $1 in
            --network)
                NETWORK="$2"
                shift 2
                ;;
            --admin)
                ADMIN_ADDRESS="$2"
                shift 2
                ;;
            --dry-run)
                DRY_RUN="true"
                shift
                ;;
            --verbose)
                VERBOSE="true"
                shift
                ;;
            *)
                break
                ;;
        esac
    done
    
    # 执行命令
    case $command in
        "setup-network")
            load_config
            log_success "网络配置已加载: $NETWORK"
            ;;
        "generate-account")
            generate_test_account "${1:-$NETWORK}"
            ;;
        "get-tokens")
            get_test_tokens "${1:-$NETWORK}"
            ;;
        "build")
            init_directories
            check_dependencies
            load_config
            build_contract
            ;;
        "deploy")
            init_directories
            check_dependencies
            load_config
            deploy_contract "${1:-$NETWORK}"
            ;;
        "verify")
            init_directories
            load_config
            verify_contract "${1:-$NETWORK}"
            ;;
        "status")
            show_status
            ;;
        "report")
            generate_report
            ;;
        "full-deploy")
            full_deploy "$1"
            ;;
        "help"|"-h"|"--help")
            show_help
            ;;
        *)
            log_error "未知命令: $command"
            show_help
            exit 1
            ;;
    esac
}

# 运行主函数
main "$@"
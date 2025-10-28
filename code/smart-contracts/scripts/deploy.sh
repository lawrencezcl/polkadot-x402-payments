#!/bin/bash

# X402支付合约部署脚本
# 用于部署和升级Ink!智能合约

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置变量
CONTRACT_NAME="x402-payment"
CONTRACT_VERSION="1.0.0"
NETWORK="rococo"  # rococo, kusama, polkadot
RPC_ENDPOINT="wss://rococo-rpc.polkadot.io"
ADMIN_ADDRESS=""
GAS_LIMIT="1000000000"
STORAGE_DEPOSIT_LIMIT="100000000000"  # 100 DOT

# 合约参数
FEE_RATE="100"  # 1% (100 basis points)
MIN_PAYMENT="1000000000"  # 1 DOT
MAX_PAYMENT="100000000000000"  # 100000 DOT

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    log_info "检查依赖..."
    
    if ! command -v cargo &> /dev/null; then
        log_error "cargo 未安装"
        exit 1
    fi
    
    if ! command -v node &> /dev/null; then
        log_error "node.js 未安装"
        exit 1
    fi
    
    if ! command -v npm &> /dev/null; then
        log_error "npm 未安装"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 构建合约
build_contract() {
    log_info "构建合约..."
    
    cd contracts/$CONTRACT_NAME
    
    # 清理之前的构建
    cargo clean
    
    # 构建合约
    if cargo contract build --release; then
        log_success "合约构建成功"
    else
        log_error "合约构建失败"
        exit 1
    fi
    
    cd ../..
}

# 部署合约
deploy_contract() {
    local version=${1:-"1.0.0"}
    local contract_type=${2:-"standard"}  # standard, v2
    
    log_info "部署合约版本 $version (类型: $contract_type)..."
    
    # 合约地址文件
    DEPLOYMENT_FILE="deployment-$contract_type-$version.json"
    
    # 部署参数
    local constructor_args=""
    if [ "$contract_type" = "v2" ]; then
        constructor_args="--constructor new --args $ADMIN_ADDRESS $FEE_RATE $MIN_PAYMENT $MAX_PAYMENT"
    else
        constructor_args="--constructor new --args $ADMIN_ADDRESS"
    fi
    
    # 部署合约
    if cargo contract instantiate \
        --url $RPC_ENDPOINT \
        --suri $ADMIN_ADDRESS \
        --code-hash contracts/$CONTRACT_NAME/target/ink/$CONTRACT_NAME.wasm \
        $constructor_args \
        --storage-deposit-limit $STORAGE_DEPOSIT_LIMIT \
        --gas $GAS_LIMIT \
        > deployment_output.tmp 2>&1; then
        
        # 解析部署结果
        CONTRACT_ADDRESS=$(grep -oP 'Contract address: \K[0-9a-zA-Z]+' deployment_output.tmp || echo "")
        
        if [ -z "$CONTRACT_ADDRESS" ]; then
            log_error "无法获取合约地址"
            cat deployment_output.tmp
            exit 1
        fi
        
        # 保存部署信息
        cat > $DEPLOYMENT_FILE << EOF
{
  "contract_name": "$CONTRACT_NAME",
  "version": "$version",
  "contract_type": "$contract_type",
  "network": "$NETWORK",
  "rpc_endpoint": "$RPC_ENDPOINT",
  "contract_address": "$CONTRACT_ADDRESS",
  "admin_address": "$ADMIN_ADDRESS",
  "deployment_time": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "constructor_args": $constructor_args,
  "gas_limit": $GAS_LIMIT,
  "storage_deposit_limit": $STORAGE_DEPOSIT_LIMIT
}
EOF
        
        log_success "合约部署成功"
        log_info "合约地址: $CONTRACT_ADDRESS"
        log_info "部署信息已保存到: $DEPLOYMENT_FILE"
        
        # 清理临时文件
        rm -f deployment_output.tmp
        
    else
        log_error "合约部署失败"
        cat deployment_output.tmp
        exit 1
    fi
}

# 升级合约
upgrade_contract() {
    local new_version=${1:-"2.0.0"}
    local contract_type=${2:-"v2"}
    local old_address=${3:-""}
    
    if [ -z "$old_address" ]; then
        log_error "请提供旧合约地址"
        exit 1
    fi
    
    log_info "升级合约到版本 $new_version..."
    
    # 升级参数
    local upgrade_args="--constructor upgrade_contract --args $new_version"
    
    # 升级合约
    if cargo contract call \
        --url $RPC_ENDPOINT \
        --suri $ADMIN_ADDRESS \
        --contract $old_address \
        $upgrade_args \
        --gas $GAS_LIMIT \
        > upgrade_output.tmp 2>&1; then
        
        log_success "合约升级成功"
        
        # 清理临时文件
        rm -f upgrade_output.tmp
        
    else
        log_error "合约升级失败"
        cat upgrade_output.tmp
        exit 1
    fi
}

# 验证合约
verify_contract() {
    local contract_address=${1:-""}
    
    if [ -z "$contract_address" ]; then
        log_error "请提供合约地址"
        exit 1
    fi
    
    log_info "验证合约 $contract_address..."
    
    # 获取合约信息
    if cargo contract query \
        --url $RPC_ENDPOINT \
        --contract $contract_address \
        --message get_contract_info \
        > verify_output.tmp 2>&1; then
        
        log_success "合约验证成功"
        cat verify_output.tmp
        
        # 清理临时文件
        rm -f verify_output.tmp
        
    else
        log_error "合约验证失败"
        cat verify_output.tmp
        exit 1
    fi
}

# 列出已部署的合约
list_deployed() {
    log_info "已部署的合约:"
    
    for file in deployment-*.json; do
        if [ -f "$file" ]; then
            echo "  - $file"
            jq -r '"    合约地址: " + .contract_address + "\n    版本: " + .version + "\n    类型: " + .contract_type + "\n    部署时间: " + .deployment_time' "$file" 2>/dev/null || echo "    (JSON格式错误)"
            echo
        fi
    done
}

# 清理构建文件
clean_build() {
    log_info "清理构建文件..."
    
    find contracts/ -name "target" -type d -exec rm -rf {} + 2>/dev/null || true
    find contracts/ -name "*.wasm" -delete 2>/dev/null || true
    find contracts/ -name "*.json" -path "*/target/*" -delete 2>/dev/null || true
    
    log_success "构建文件清理完成"
}

# 显示帮助信息
show_help() {
    echo "X402支付合约部署脚本"
    echo
    echo "用法: $0 [命令] [选项]"
    echo
    echo "命令:"
    echo "  build [类型]        构建合约 (类型: standard, v2)"
    echo "  deploy [版本] [类型] 部署合约 (默认版本: 1.0.0, 类型: standard)"
    echo "  upgrade [版本] [类型] [旧地址] 升级合约"
    echo "  verify [地址]       验证合约"
    echo "  list               列出已部署的合约"
    echo "  clean              清理构建文件"
    echo "  help               显示此帮助信息"
    echo
    echo "环境变量:"
    echo "  ADMIN_ADDRESS      管理员地址"
    echo "  NETWORK            网络 (默认: rococo)"
    echo "  RPC_ENDPOINT       RPC端点 (默认: wss://rococo-rpc.polkadot.io)"
    echo "  FEE_RATE           手续费率 (默认: 100)"
    echo "  MIN_PAYMENT        最小支付金额 (默认: 1000000000)"
    echo "  MAX_PAYMENT        最大支付金额 (默认: 100000000000000)"
    echo
    echo "示例:"
    echo "  $0 build"
    echo "  $0 deploy 1.0.0 standard"
    echo "  $0 deploy 2.0.0 v2"
    echo "  $0 upgrade 2.0.0 v2 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"
    echo "  $0 verify 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"
}

# 主函数
main() {
    # 检查必需的环境变量
    if [ -z "$ADMIN_ADDRESS" ]; then
        log_error "请设置 ADMIN_ADDRESS 环境变量"
        exit 1
    fi
    
    case "${1:-help}" in
        "build")
            check_dependencies
            build_contract
            ;;
        "deploy")
            check_dependencies
            build_contract
            deploy_contract "${2:-1.0.0}" "${3:-standard}"
            ;;
        "upgrade")
            if [ $# -lt 4 ]; then
                log_error "升级命令需要版本、类型和旧地址参数"
                exit 1
            fi
            check_dependencies
            upgrade_contract "$2" "$3" "$4"
            ;;
        "verify")
            if [ -z "$2" ]; then
                log_error "验证命令需要合约地址参数"
                exit 1
            fi
            verify_contract "$2"
            ;;
        "list")
            list_deployed
            ;;
        "clean")
            clean_build
            ;;
        "help"|"-h"|"--help")
            show_help
            ;;
        *)
            log_error "未知命令: $1"
            show_help
            exit 1
            ;;
    esac
}

# 运行主函数
main "$@"

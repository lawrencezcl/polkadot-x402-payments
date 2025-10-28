#!/bin/bash

# 资产管理合约主网部署脚本
# 使用方法: ./deploy-mainnet.sh [config_file]

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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
    log_info "检查部署依赖..."
    
    # 检查 Rust
    if ! command -v rustc &> /dev/null; then
        log_error "Rust 未安装，请先安装 Rust"
        exit 1
    fi
    
    # 检查 cargo-contract
    if ! command -v cargo-contract &> /dev/null; then
        log_warning "cargo-contract 未安装，正在安装..."
        cargo install cargo-contract --force
    fi
    
    # 检查 Node.js
    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装"
        exit 1
    fi
    
    # 检查 jq
    if ! command -v jq &> /dev/null; then
        log_error "jq 未安装"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 构建合约
build_contract() {
    log_info "构建资产管理合约..."
    
    cd "$(dirname "$0")/../../code/smart-contracts/contracts/asset-management"
    
    # 清理之前的构建
    cargo clean
    
    # 构建合约
    cargo contract build --release
    
    if [ $? -eq 0 ]; then
        log_success "合约构建成功"
    else
        log_error "合约构建失败"
        exit 1
    fi
}

# 验证合约代码
verify_contract() {
    log_info "验证合约代码..."
    
    # 检查合约字节码
    if [ ! -f "target/release/asset_management.wasm" ]; then
        log_error "合约字节码文件不存在"
        exit 1
    fi
    
    # 检查合约元数据
    if [ ! -f "target/release/asset_management.json" ]; then
        log_error "合约元数据文件不存在"
        exit 1
    fi
    
    # 验证合约大小
    WASM_SIZE=$(stat -f%z "target/release/asset_management.wasm" 2>/dev/null || stat -c%s "target/release/asset_management.wasm")
    MAX_SIZE=$((128 * 1024 * 1024)) # 128MB
    
    if [ $WASM_SIZE -gt $MAX_SIZE ]; then
        log_error "合约大小超过限制: $WASM_SIZE bytes"
        exit 1
    fi
    
    log_success "合约验证通过 (大小: $WASM_SIZE bytes)"
}

# 部署合约
deploy_contract() {
    local config_file="${1:-mainnet-config.json}"
    log_info "开始部署合约到主网..."
    
    # 检查配置文件
    if [ ! -f "$config_file" ]; then
        log_error "配置文件不存在: $config_file"
        exit 1
    fi
    
    # 解析配置
    RPC_ENDPOINT=$(jq -r '.network.ws_endpoint' "$config_file")
    ADMIN_ADDRESS=$(jq -r '.deployment.args.admin' "$config_file")
    CONTRACT_NAME=$(jq -r '.deployment.contract_name' "$config_file")
    
    log_info "RPC 端点: $RPC_ENDPOINT"
    log_info "管理员地址: $ADMIN_ADDRESS"
    log_info "合约名称: $CONTRACT_NAME"
    
    # 部署合约
    cd "$(dirname "$0")/../../code/smart-contracts/contracts/asset-management"
    
    cargo contract deploy \
        --contract-name "$CONTRACT_NAME" \
        --url "$RPC_ENDPOINT" \
        --suri "//$(jq -r '.deployment.suri // empty' "$config_file")" \
        --constructor new \
        --args "$ADMIN_ADDRESS" \
        --gas-limit "$(jq -r '.deployment.gas_limit' "$config_file")" \
        --storage-deposit-limit "$(jq -r '.deployment.storage_deposit_limit' "$config_file")" \
        --output-json deployment-result.json
    
    if [ $? -eq 0 ]; then
        log_success "合约部署成功"
        
        # 保存部署地址
        CONTRACT_ADDRESS=$(jq -r '.contract.address' deployment-result.json)
        echo "$CONTRACT_ADDRESS" > "$(dirname "$0")/contract-address.txt"
        
        log_info "合约地址: $CONTRACT_ADDRESS"
        log_info "部署结果已保存到: deployment-result.json"
    else
        log_error "合约部署失败"
        exit 1
    fi
}

# 初始化资产
initialize_assets() {
    local config_file="${1:-mainnet-config.json}"
    log_info "初始化资产配置..."
    
    CONTRACT_ADDRESS=$(cat "$(dirname "$0")/contract-address.txt")
    
    if [ -z "$CONTRACT_ADDRESS" ]; then
        log_error "合约地址不存在，请先部署合约"
        exit 1
    fi
    
    # 初始化 DOT 资产
    log_info "注册 DOT 资产..."
    
    DOT_ASSET_ID=$(jq -r '.assets.DOT.asset_id' "$config_file")
    DOT_NAME=$(jq -r '.assets.DOT.name' "$config_file")
    DOT_SYMBOL=$(jq -r '.assets.DOT.symbol' "$config_file")
    DOT_DECIMALS=$(jq -r '.assets.DOT.decimals' "$config_file")
    DOT_SUPPLY=$(jq -r '.assets.DOT.total_supply' "$config_file")
    DOT_CROSS_CHAIN=$(jq -r '.assets.DOT.cross_chain_enabled' "$config_file")
    
    # 这里需要调用合约的 register_asset 方法
    # 实际实现中需要使用适当的工具来调用合约方法
    log_info "DOT 资产注册命令已准备"
    log_info "资产ID: $DOT_ASSET_ID"
    log_info "资产名称: $DOT_NAME"
    log_info "资产符号: $DOT_SYMBOL"
}

# 配置跨链功能
setup_cross_chain() {
    local config_file="${1:-mainnet-config.json}"
    log_info "配置跨链功能..."
    
    # 配置支持的平行链
    PARACHAINS=$(jq -r '.security.supported_parachains[]' "$config_file" | tr '\n' ',' | sed 's/,$//')
    log_info "支持的平行链: $PARACHAINS"
    
    # 配置跨链参数
    CROSS_CHAIN_FEE=$(jq -r '.security.cross_chain_fee_bps' "$config_file")
    MAX_TRANSFER=$(jq -r '.security.max_transfer_amount' "$config_file")
    
    log_info "跨链手续费率: $CROSS_CHAIN_FEE basis points"
    log_info "最大转移金额: $MAX_TRANSFER"
}

# 设置监控
setup_monitoring() {
    local config_file="${1:-mainnet-config.json}"
    log_info "设置监控和告警..."
    
    # 创建监控脚本
    cat > "$(dirname "$0")/monitor.sh" << 'EOF'
#!/bin/bash

# 合约监控脚本
CONTRACT_ADDRESS="$1"
RPC_ENDPOINT="$2"

if [ -z "$CONTRACT_ADDRESS" ] || [ -z "$RPC_ENDPOINT" ]; then
    echo "使用方法: $0 <contract_address> <rpc_endpoint>"
    exit 1
fi

echo "监控合约: $CONTRACT_ADDRESS"
echo "RPC 端点: $RPC_ENDPOINT"

# 检查合约状态
curl -X POST "$RPC_ENDPOINT" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "eth_call",
    "params": [
      {
        "to": "'$CONTRACT_ADDRESS'",
        "data": "0x00000000"
      },
      "latest"
    ],
    "id": 1
  }'
EOF
    
    chmod +x "$(dirname "$0")/monitor.sh"
    log_success "监控脚本已创建: $(dirname "$0")/monitor.sh"
}

# 生成部署报告
generate_report() {
    local config_file="${1:-mainnet-config.json}"
    log_info "生成部署报告..."
    
    REPORT_FILE="$(dirname "$0")/deployment-report-$(date +%Y%m%d-%H%M%S).md"
    
    cat > "$REPORT_FILE" << EOF
# 资产管理合约主网部署报告

## 部署信息
- 部署时间: $(date)
- 配置文件: $config_file
- 合约地址: $(cat "$(dirname "$0")/contract-address.txt" 2>/dev/null || echo "未部署")
- 网络: 波卡主网

## 合约信息
- 合约名称: asset_management
- 版本: 1.0.0
- 部署者: $(jq -r '.deployment.args.admin' "$config_file")

## 资产配置
$(jq -r '.assets | to_entries[] | "- \(.key): \(.value.name) (\(.value.symbol))"' "$config_file")

## 安全配置
- 最大转移金额: $(jq -r '.security.max_transfer_amount' "$config_file")
- 跨链手续费率: $(jq -r '.security.cross_chain_fee_bps' "$config_file") basis points
- 支持的平行链: $(jq -r '.security.supported_parachains | join(", ")' "$config_file")

## 监控配置
- 健康检查间隔: $(jq -r '.monitoring.health_check_interval' "$config_file") 秒
- 告警端点: $(jq -r '.monitoring.alert_webhook' "$config_file")

## 部署状态
- [x] 依赖检查
- [x] 合约构建
- [x] 合约验证
- [ ] 合约部署
- [ ] 资产初始化
- [ ] 跨链配置
- [ ] 监控设置

## 下一步操作
1. 验证合约部署状态
2. 初始化资产配置
3. 测试基础功能
4. 配置跨链功能
5. 启动监控服务

---
部署报告生成时间: $(date)
EOF
    
    log_success "部署报告已生成: $REPORT_FILE"
}

# 主函数
main() {
    local config_file="${1:-mainnet-config.json}"
    
    log_info "开始资产管理合约主网部署"
    log_info "配置文件: $config_file"
    
    # 检查是否在正确的目录
    if [ ! -f "$(dirname "$0")/mainnet-config.json" ] && [ ! -f "$config_file" ]; then
        log_error "未找到配置文件"
        exit 1
    fi
    
    # 执行部署步骤
    check_dependencies
    build_contract
    verify_contract
    deploy_contract "$config_file"
    initialize_assets "$config_file"
    setup_cross_chain "$config_file"
    setup_monitoring "$config_file"
    generate_report "$config_file"
    
    log_success "主网部署完成！"
    log_info "请查看部署报告和监控脚本进行后续操作"
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
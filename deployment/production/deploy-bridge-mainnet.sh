#!/bin/bash
# 跨链桥主网部署脚本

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

# 检查环境变量
check_env_vars() {
    log_info "检查环境变量..."
    
    required_vars=(
        "ADMIN_ADDRESS"
        "BRIDGE_OPERATOR"
        "EMERGENCY_ADMIN"
        "POLKADOT_MAINNET_RPC"
        "ETHEREUM_MAINNET_RPC"
        "DATABASE_URL"
        "REDIS_URL"
    )
    
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            log_error "环境变量 $var 未设置"
            exit 1
        else
            log_success "环境变量 $var 已设置"
        fi
    done
}

# 检查系统要求
check_system_requirements() {
    log_info "检查系统要求..."
    
    # 检查磁盘空间
    available_space=$(df -BG . | awk 'NR==2 {print $4}' | sed 's/G//')
    if [ "$available_space" -lt 50 ]; then
        log_error "磁盘空间不足 (需要至少 50GB, 当前: ${available_space}GB)"
        exit 1
    else
        log_success "磁盘空间充足: ${available_space}GB"
    fi
    
    # 检查内存
    total_memory=$(free -g | awk '/^Mem:/{print $2}')
    if [ "$total_memory" -lt 64 ]; then
        log_error "内存不足 (需要至少 64GB, 当前: ${total_memory}GB)"
        exit 1
    else
        log_success "内存充足: ${total_memory}GB"
    fi
    
    # 检查Node.js版本
    node_version=$(node -v | sed 's/v//')
    required_node_version="18.0.0"
    
    if ! npx semver -r ">=$required_node_version" "$node_version" > /dev/null 2>&1; then
        log_error "Node.js 版本过低 (需要 >= $required_node_version, 当前: $node_version)"
        exit 1
    else
        log_success "Node.js 版本符合要求: $node_version"
    fi
}

# 检查网络连接
check_network_connectivity() {
    log_info "检查网络连接..."
    
    # 检查Polkadot RPC
    if ! timeout 10 bash -c "</dev/tcp/rpc.polkadot.io/443" > /dev/null 2>&1; then
        log_error "无法连接到 Polkadot RPC"
        exit 1
    else
        log_success "Polkadot RPC 连接正常"
    fi
    
    # 检查以太坊RPC
    if ! curl -s -f "$ETHEREUM_MAINNET_RPC" > /dev/null 2>&1; then
        log_error "无法连接到 Ethereum RPC"
        exit 1
    else
        log_success "Ethereum RPC 连接正常"
    fi
}

# 编译合约
compile_contracts() {
    log_info "编译跨链桥合约..."
    
    cd contracts/cross-chain-bridge
    
    # 清理之前的构建
    cargo clean
    
    # 编译合约
    cargo contract build --release --features mainnet
    
    # 验证编译结果
    if [ ! -f "target/ink/cross_chain_bridge.wasm" ]; then
        log_error "WASM文件未生成"
        exit 1
    fi
    
    if [ ! -f "target/ink/cross_chain_bridge.json" ]; then
        log_error "元数据文件未生成"
        exit 1
    fi
    
    log_success "合约编译完成"
    cd ../..
}

# 部署合约
deploy_contract() {
    log_info "部署跨链桥合约到波卡主网..."
    
    cd contracts/cross-chain-bridge
    
    # 部署合约
    DEPLOYMENT_OUTPUT=$(cargo contract instantiate \
        --constructor new \
        --args $ADMIN_ADDRESS $BRIDGE_OPERATOR $EMERGENCY_ADMIN \
        --salt $(date +%s) \
        --url $POLKADOT_MAINNET_RPC \
        --suri $ADMIN_PRIVATE_KEY \
        --code-hash target/ink/cross_chain_bridge.wasm \
        --manifest-path Cargo.toml \
        --output json 2>/dev/null)
    
    CONTRACT_ADDRESS=$(echo $DEPLOYMENT_OUTPUT | jq -r '.contract' 2>/dev/null || echo "")
    
    if [ -z "$CONTRACT_ADDRESS" ] || [ "$CONTRACT_ADDRESS" = "null" ]; then
        log_error "合约部署失败"
        echo "部署输出: $DEPLOYMENT_OUTPUT"
        exit 1
    fi
    
    log_success "合约部署成功: $CONTRACT_ADDRESS"
    
    # 验证合约
    sleep 10
    
    VERIFICATION_RESULT=$(cargo contract query \
        --url $POLKADOT_MAINNET_RPC \
        --contract $CONTRACT_ADDRESS \
        --message get_contract_info \
        --output json 2>/dev/null || echo '{"error": "verification_failed"}')
    
    if echo "$VERIFICATION_RESULT" | grep -q "error"; then
        log_error "合约验证失败"
        exit 1
    fi
    
    log_success "合约验证通过"
    
    # 保存合约地址
    echo "$CONTRACT_ADDRESS" > ../../.contract-address
    
    cd ../..
    echo "$CONTRACT_ADDRESS"
}

# 初始化配置
initialize_config() {
    local contract_address=$1
    
    log_info "初始化系统配置..."
    
    # 创建配置文件
    cat > config/mainnet-config.json << EOF
{
  "contract_address": "$contract_address",
  "network": {
    "polkadot": {
      "rpc": "$POLKADOT_MAINNET_RPC",
      "chain_id": "polkadot"
    },
    "ethereum": {
      "rpc": "$ETHEREUM_MAINNET_RPC",
      "chain_id": 1
    }
  },
  "security": {
    "max_transfer_amount": "1000000000000000",
    "min_confirmations": 30,
    "emergency_stop_enabled": true,
    "rate_limiting": {
      "enabled": true,
      "max_transfers_per_hour": 100,
      "max_amount_per_hour": "100000000000000"
    }
  },
  "xcm": {
    "version": "v3",
    "max_message_size": 102400,
    "max_instructions": 64
  }
}
EOF
    
    log_success "配置文件创建完成"
}

# 设置监控
setup_monitoring() {
    log_info "设置监控系统..."
    
    # 创建监控配置
    cat > config/monitoring-config.json << EOF
{
  "metrics": {
    "collection_interval": 60000,
    "retention_days": 30
  },
  "alerts": {
    "error_rate_threshold": 0.05,
    "latency_threshold": 5000,
    "memory_threshold": 0.85,
    "cpu_threshold": 0.85
  },
  "dashboard": {
    "port": 3000,
    "refresh_interval": 5000
  }
}
EOF
    
    # 启动监控服务
    pm2 start ecosystem.config.js --env production
    
    log_success "监控系统设置完成"
}

# 启动服务
start_services() {
    log_info "启动跨链桥服务..."
    
    # 启动主服务
    pm2 start ecosystem.config.js --env production
    
    # 等待服务启动
    sleep 5
    
    # 检查服务状态
    if pm2 list | grep -q "online"; then
        log_success "服务启动成功"
    else
        log_error "服务启动失败"
        exit 1
    fi
}

# 验证部署
verify_deployment() {
    local contract_address=$1
    
    log_info "验证部署结果..."
    
    # 验证合约状态
    CONTRACT_INFO=$(cargo contract query \
        --url $POLKADOT_MAINNET_RPC \
        --contract $contract_address \
        --message get_contract_info \
        --output json 2>/dev/null || echo '{"error": "query_failed"}')
    
    if echo "$CONTRACT_INFO" | grep -q "error"; then
        log_error "合约查询失败"
        exit 1
    fi
    
    log_success "合约状态正常"
    
    # 验证服务状态
    if ! curl -s -f "http://localhost:3000/health" > /dev/null; then
        log_error "监控服务未运行"
        exit 1
    fi
    
    log_success "监控服务正常"
    
    # 验证数据库连接
    if ! pg_isready -h localhost -p 5432 > /dev/null; then
        log_error "数据库连接失败"
        exit 1
    fi
    
    log_success "数据库连接正常"
    
    # 验证Redis连接
    if ! redis-cli ping > /dev/null 2>&1; then
        log_error "Redis连接失败"
        exit 1
    fi
    
    log_success "Redis连接正常"
    
    log_success "部署验证完成"
}

# 生成部署报告
generate_deployment_report() {
    local contract_address=$1
    local deployment_time=$2
    
    log_info "生成部署报告..."
    
    cat > deployment-report.md << EOF
# 跨链桥主网部署报告

## 部署信息
- **部署时间**: $deployment_time
- **合约地址**: $contract_address
- **部署人员**: $(whoami)
- **网络环境**: 波卡主网

## 系统配置
- **管理员地址**: $ADMIN_ADDRESS
- **操作员地址**: $BRIDGE_OPERATOR
- **紧急管理员**: $EMERGENCY_ADMIN
- **Polkadot RPC**: $POLKADOT_MAINNET_RPC
- **Ethereum RPC**: $ETHEREUM_MAINNET_RPC

## 验证结果
- ✅ 合约部署成功
- ✅ 合约验证通过
- ✅ 监控系统正常
- ✅ 数据库连接正常
- ✅ Redis连接正常
- ✅ 网络连接正常

## 后续步骤
1. 监控部署后的系统运行状态
2. 执行测试转移验证功能
3. 设置定期维护任务
4. 配置告警通知

## 联系信息
- **技术支持**: support@example.com
- **紧急联系**: emergency@example.com

---
部署完成时间: $(date)
EOF
    
    log_success "部署报告已生成: deployment-report.md"
}

# 主函数
main() {
    echo "========================================="
    echo "  跨链桥合约主网部署脚本"
    echo "========================================="
    
    # 检查是否为root用户
    if [ "$EUID" -eq 0 ]; then
        log_warning "建议不要使用root用户运行此脚本"
        read -p "是否继续? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    fi
    
    local start_time=$(date)
    local deployment_start=$(date +%s)
    
    # 执行部署步骤
    check_env_vars
    check_system_requirements
    check_network_connectivity
    compile_contracts
    CONTRACT_ADDRESS=$(deploy_contract)
    initialize_config $CONTRACT_ADDRESS
    setup_monitoring
    start_services
    verify_deployment $CONTRACT_ADDRESS
    
    local deployment_end=$(date +%s)
    local duration=$((deployment_end - deployment_start))
    
    echo ""
    log_success "=== 主网部署完成 ==="
    echo ""
    echo "📋 部署信息:"
    echo "   合约地址: $CONTRACT_ADDRESS"
    echo "   部署时间: $start_time"
    echo "   耗时: ${duration}秒"
    echo ""
    echo "🔗 访问地址:"
    echo "   监控面板: http://localhost:3000"
    echo "   合约地址: https://polkascan.io/polkadot/contract/$CONTRACT_ADDRESS"
    echo ""
    echo "📊 下一步:"
    echo "   1. 查看部署报告: deployment-report.md"
    echo "   2. 监控服务状态: pm2 status"
    echo "   3. 查看日志: pm2 logs"
    echo ""
    
    generate_deployment_report $CONTRACT_ADDRESS "$start_time"
    
    log_success "部署脚本执行完成"
}

# 错误处理
trap 'log_error "部署过程中发生错误，退出代码: $?"; exit 1' ERR

# 运行主函数
main "$@"

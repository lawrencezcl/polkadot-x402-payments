#!/bin/bash

# Rococo跨链桥合约部署脚本
# 使用方法: ./deploy-rococo.sh [network] [private_key]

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
    
    # 检查Node.js
    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装"
        exit 1
    fi
    
    # 检查npm
    if ! command -v npm &> /dev/null; then
        log_error "npm 未安装"
        exit 1
    fi
    
    # 检查合约编译工具
    if ! command -v solc &> /dev/null; then
        log_warning "solc 未安装，将使用npm版本"
    fi
    
    log_success "依赖检查完成"
}

# 安装依赖
install_dependencies() {
    log_info "安装项目依赖..."
    
    if [ -f "package.json" ]; then
        npm install
    fi
    
    # 安装全局依赖
    npm install -g @polkadot/api-cli
    npm install -g solc
    
    log_success "依赖安装完成"
}

# 编译合约
compile_contracts() {
    log_info "编译跨链桥合约..."
    
    # 创建编译输出目录
    mkdir -p artifacts
    
    # 编译合约
    solc --optimize --output-dir ./artifacts \
        --abi --bin \
        --include-path node_modules/@polkadot/contracts/ \
        contracts/CrossChainBridge.sol
    
    if [ $? -eq 0 ]; then
        log_success "合约编译成功"
    else
        log_error "合约编译失败"
        exit 1
    fi
}

# 验证合约
verify_contracts() {
    log_info "验证合约字节码..."
    
    # 检查编译后的文件
    if [ ! -f "artifacts/CrossChainBridge.abi" ]; then
        log_error "ABI文件未生成"
        exit 1
    fi
    
    if [ ! -f "artifacts/CrossChainBridge.bin" ]; then
        log_error "二进制文件未生成"
        exit 1
    fi
    
    log_success "合约验证通过"
}

# 部署合约
deploy_contract() {
    local network=${1:-"rococo"}
    local private_key=${2:-""}
    
    log_info "开始部署合约到 $network 网络..."
    
    # 检查私钥
    if [ -z "$private_key" ]; then
        log_warning "未提供私钥，请确保环境变量 ROCOCO_PRIVATE_KEY 已设置"
        private_key=${ROCOCO_PRIVATE_KEY:-""}
    fi
    
    if [ -z "$private_key" ]; then
        log_error "部署需要私钥"
        exit 1
    fi
    
    # 读取配置
    if [ ! -f "config/rococo-config.json" ]; then
        log_error "配置文件不存在"
        exit 1
    fi
    
    # 使用Node.js脚本部署
    node scripts/deploy-contract.js \
        --network "$network" \
        --private-key "$private_key" \
        --config "config/rococo-config.json" \
        --contract-path "artifacts/CrossChainBridge.bin" \
        --abi-path "artifacts/CrossChainBridge.abi"
}

# 验证部署
verify_deployment() {
    local contract_address=$1
    
    if [ -z "$contract_address" ]; then
        log_error "合约地址未提供"
        exit 1
    fi
    
    log_info "验证合约部署..."
    
    # 使用API检查合约状态
    node scripts/verify-deployment.js \
        --contract-address "$contract_address" \
        --network "rococo"
}

# 生成部署报告
generate_report() {
    local contract_address=$1
    
    log_info "生成部署报告..."
    
    cat > deployment-report.md << EOF
# Rococo跨链桥合约部署报告

## 部署信息
- 网络: Rococo测试网
- 合约地址: $contract_address
- 部署时间: $(date)
- 部署者: $(whoami)

## 合约详情
- 合约名称: RococoCrossChainBridge
- 版本: 1.0.0
- 编译器: solc 0.8.19

## 网络配置
- RPC端点: wss://rococo-rpc.polkadot.io
- 链ID: rococo
- SS58格式: 42

## XCM配置
- 版本: 3
- 网络ID: rococo
- 平行链ID: 0

## 下一步
1. 配置验证者节点
2. 设置跨链通道
3. 运行测试套件
4. 监控合约状态

## 联系方式
如有问题，请联系开发团队。
EOF
    
    log_success "部署报告已生成: deployment-report.md"
}

# 主函数
main() {
    local network=${1:-"rococo"}
    local private_key=${2:-""}
    local contract_address=""
    
    echo "========================================"
    echo "    Rococo跨链桥合约部署工具"
    echo "========================================"
    echo
    
    # 检查环境
    check_dependencies
    
    # 安装依赖
    install_dependencies
    
    # 编译合约
    compile_contracts
    
    # 验证合约
    verify_contracts
    
    # 部署合约
    deploy_contract "$network" "$private_key"
    contract_address=$?
    
    if [ -n "$contract_address" ]; then
        # 验证部署
        verify_deployment "$contract_address"
        
        # 生成报告
        generate_report "$contract_address"
        
        log_success "部署完成！合约地址: $contract_address"
    else
        log_error "部署失败"
        exit 1
    fi
}

# 错误处理
trap 'log_error "部署过程中发生错误，退出代码: $?"' ERR

# 执行主函数
main "$@"
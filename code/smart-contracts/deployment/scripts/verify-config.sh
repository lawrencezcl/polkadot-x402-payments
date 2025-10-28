#!/bin/bash

# 波卡测试网部署配置验证脚本
# 验证所有配置文件和脚本是否正确设置

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 计数器
TOTAL_CHECKS=0
PASSED_CHECKS=0

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[PASS]${NC} $1"
    ((PASSED_CHECKS++))
}

log_error() {
    echo -e "${RED}[FAIL]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

# 检查函数
check_file() {
    local file=$1
    local description=$2
    ((TOTAL_CHECKS++))
    
    if [ -f "$file" ]; then
        log_success "$description: $file"
        return 0
    else
        log_error "$description: $file 不存在"
        return 1
    fi
}

check_directory() {
    local dir=$1
    local description=$2
    ((TOTAL_CHECKS++))
    
    if [ -d "$dir" ]; then
        log_success "$description: $dir"
        return 0
    else
        log_error "$description: $dir 不存在"
        return 1
    fi
}

check_json() {
    local file=$1
    local description=$2
    ((TOTAL_CHECKS++))
    
    if [ -f "$file" ]; then
        if jq empty "$file" 2>/dev/null; then
            log_success "$description: JSON格式正确"
            return 0
        else
            log_error "$description: JSON格式错误"
            return 1
        fi
    else
        log_error "$description: 文件不存在"
        return 1
    fi
}

# 主验证函数
main() {
    echo -e "${BLUE}╔══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${BLUE}║              波卡测试网部署配置验证工具                         ║${NC}"
    echo -e "${BLUE}╚══════════════════════════════════════════════════════════════╝${NC}"
    echo
    
    local base_dir="/workspace/code/smart-contracts/deployment"
    
    log_info "开始验证部署配置..."
    echo
    
    # 检查目录结构
    log_info "检查目录结构:"
    check_directory "$base_dir" "部署根目录"
    check_directory "$base_dir/config" "配置目录"
    check_directory "$base_dir/scripts" "脚本目录"
    check_directory "$base_dir/logs" "日志目录"
    check_directory "$base_dir/artifacts" "构建产物目录"
    check_directory "$base_dir/verification" "验证目录"
    echo
    
    # 检查配置文件
    log_info "检查配置文件:"
    check_json "$base_dir/config/polkadot-testnet.json" "网络配置"
    check_json "$base_dir/config/contracts.json" "合约配置"
    check_json "$base_dir/config/accounts.json" "账户配置"
    echo
    
    # 检查脚本文件
    log_info "检查脚本文件:"
    check_file "$base_dir/scripts/deploy-polkadot-testnet.sh" "主部署脚本"
    check_file "$base_dir/scripts/deploy-helper.js" "Node.js辅助工具"
    check_file "$base_dir/scripts/demo-deployment.sh" "演示脚本"
    echo
    
    # 检查文档文件
    log_info "检查文档文件:"
    check_file "$base_dir/README.md" "部署文档"
    check_file "$base_dir/DEPLOYMENT_CHECKLIST.md" "部署清单"
    check_file "$base_dir/DEPLOYMENT_SUMMARY.md" "部署总结"
    check_file "$base_dir/QUICK_START.md" "快速开始"
    echo
    
    # 验证配置文件内容
    log_info "验证配置文件内容:"
    
    # 验证网络配置
    if [ -f "$base_dir/config/polkadot-testnet.json" ]; then
        ((TOTAL_CHECKS++))
        if jq -e '.networks.rococo' "$base_dir/config/polkadot-testnet.json" > /dev/null 2>&1; then
            log_success "Rococo网络配置存在"
        else
            log_error "Rococo网络配置缺失"
        fi
        
        ((TOTAL_CHECKS++))
        if jq -e '.networks.westend' "$base_dir/config/polkadot-testnet.json" > /dev/null 2>&1; then
            log_success "Westend网络配置存在"
        else
            log_error "Westend网络配置缺失"
        fi
    fi
    
    # 验证合约配置
    if [ -f "$base_dir/config/contracts.json" ]; then
        ((TOTAL_CHECKS++))
        if jq -e '.contracts."x402-payment"' "$base_dir/config/contracts.json" > /dev/null 2>&1; then
            log_success "X402支付合约配置存在"
        else
            log_error "X402支付合约配置缺失"
        fi
    fi
    
    echo
    
    # 检查合约代码
    log_info "检查合约代码:"
    ((TOTAL_CHECKS++))
    if [ -f "/workspace/code/smart-contracts/contracts/x402-payment/Cargo.toml" ]; then
        log_success "X402支付合约Cargo.toml存在"
    else
        log_error "X402支付合约Cargo.toml不存在"
    fi
    
    ((TOTAL_CHECKS++))
    if [ -f "/workspace/code/smart-contracts/contracts/x402-payment/src/lib.rs" ]; then
        log_success "X402支付合约源代码存在"
    else
        log_error "X402支付合约源代码不存在"
    fi
    
    echo
    
    # 检查工具安装
    log_info "检查工具安装:"
    
    local tools=("cargo" "node" "jq")
    for tool in "${tools[@]}"; do
        ((TOTAL_CHECKS++))
        if command -v "$tool" &> /dev/null; then
            log_success "$tool 已安装"
        else
            log_warning "$tool 未安装"
        fi
    done
    
    ((TOTAL_CHECKS++))
    if cargo contract --version &> /dev/null; then
        log_success "cargo-contract 已安装"
    else
        log_warning "cargo-contract 未安装"
    fi
    
    echo
    
    # 验证脚本可执行性
    log_info "验证脚本权限:"
    
    for script in "$base_dir/scripts/"*.sh; do
        if [ -f "$script" ]; then
            ((TOTAL_CHECKS++))
            if [ -x "$script" ] || chmod +x "$script" 2>/dev/null; then
                log_success "脚本可执行: $(basename "$script")"
            else
                log_warning "脚本权限问题: $(basename "$script")"
            fi
        fi
    done
    
    echo
    
    # 生成验证报告
    log_info "验证结果统计:"
    echo
    echo -e "${BLUE}总检查项: $TOTAL_CHECKS${NC}"
    echo -e "${GREEN}通过检查: $PASSED_CHECKS${NC}"
    echo -e "${RED}失败检查: $((TOTAL_CHECKS - PASSED_CHECKS))${NC}"
    echo
    
    if [ $PASSED_CHECKS -eq $TOTAL_CHECKS ]; then
        echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
        echo -e "${GREEN}║                    验证完成!                                  ║${NC}"
        echo -e "${GREEN}║                                                              ║${NC}"
        echo -e "${GREEN}║  所有配置检查通过，可以开始部署合约了                          ║${NC}"
        echo -e "${GREEN}║                                                              ║${NC}"
        echo -e "${GREEN}║  使用以下命令开始部署:                                        ║${NC}"
        echo -e "${GREEN}║  node deployment/scripts/deploy-helper.js interactive          ║${NC}"
        echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
        return 0
    else
        echo -e "${YELLOW}╔══════════════════════════════════════════════════════════════╗${NC}"
        echo -e "${YELLOW}║                  验证发现问题                                  ║${NC}"
        echo -e "${YELLOW}║                                                              ║${NC}"
        echo -e "${YELLOW}║  请修复上述问题后重新运行验证                                  ║${NC}"
        echo -e "${YELLOW}║                                                              ║${NC}"
        echo -e "${YELLOW}║  查看详细文档: deployment/README.md                           ║${NC}"
        echo -e "${YELLOW}╚══════════════════════════════════════════════════════════════╝${NC}"
        return 1
    fi
}

# 运行验证
main "$@"
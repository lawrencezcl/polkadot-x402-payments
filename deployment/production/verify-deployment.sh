#!/bin/bash

# 跨链桥主网部署验证脚本
# 使用方法: ./verify-deployment.sh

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

# 验证计数器
TOTAL_CHECKS=0
PASSED_CHECKS=0
FAILED_CHECKS=0

# 记录验证结果
verify_result() {
    local check_name=$1
    local result=$2
    local message=$3
    
    TOTAL_CHECKS=$((TOTAL_CHECKS + 1))
    
    if [ "$result" = "PASS" ]; then
        PASSED_CHECKS=$((PASSED_CHECKS + 1))
        log_success "$check_name: $message"
    else
        FAILED_CHECKS=$((FAILED_CHECKS + 1))
        log_error "$check_name: $message"
    fi
}

# 读取合约地址
load_contract_address() {
    if [ -f ".contract-address" ]; then
        CONTRACT_ADDRESS=$(cat .contract-address)
        log_info "合约地址: $CONTRACT_ADDRESS"
    else
        log_error "合约地址文件不存在: .contract-address"
        CONTRACT_ADDRESS=""
    fi
}

# 全局变量
RPC_ENDPOINT="wss://rpc.polkadot.io"
TEST_RESULT_FILE="test-results-$(date +%Y%m%d-%H%M%S).json"

# 验证环境变量
verify_environment() {
    log_info "验证环境变量..."
    
    required_vars=(
        "POLKADOT_MAINNET_RPC"
        "ETHEREUM_MAINNET_RPC"
        "ADMIN_ADDRESS"
        "BRIDGE_OPERATOR"
        "EMERGENCY_ADMIN"
    )
    
    for var in "${required_vars[@]}"; do
        if [ -n "${!var}" ]; then
            verify_result "环境变量 $var" "PASS" "已设置"
        else
            verify_result "环境变量 $var" "FAIL" "未设置"
        fi
    done
}

# 验证网络连接
verify_network_connectivity() {
    log_info "验证网络连接..."
    
    # 测试Polkadot RPC连接
    if timeout 30 bash -c "</dev/tcp/rpc.polkadot.io/443" > /dev/null 2>&1; then
        verify_result "Polkadot RPC连接" "PASS" "连接正常"
    else
        verify_result "Polkadot RPC连接" "FAIL" "连接失败"
    fi
    
    # 测试以太坊RPC连接
    if curl -s -f "$ETHEREUM_MAINNET_RPC" > /dev/null 2>&1; then
        verify_result "Ethereum RPC连接" "PASS" "连接正常"
    else
        verify_result "Ethereum RPC连接" "FAIL" "连接失败"
    fi
    
    # 测试内部服务连接
    for port in 3000 3001 3002 3003 3004 3005; do
        if curl -s -f "http://localhost:$port/health" > /dev/null 2>&1; then
            verify_result "服务端口 $port" "PASS" "服务正常"
        else
            verify_result "服务端口 $port" "FAIL" "服务不可用"
        fi
    done
}

# 验证数据库连接
verify_database() {
    log_info "验证数据库连接..."
    
    # 测试PostgreSQL连接
    if pg_isready -h localhost -p 5432 > /dev/null 2>&1; then
        verify_result "PostgreSQL连接" "PASS" "连接正常"
    else
        verify_result "PostgreSQL连接" "FAIL" "连接失败"
    fi
    
    # 测试Redis连接
    if redis-cli ping > /dev/null 2>&1; then
        verify_result "Redis连接" "PASS" "连接正常"
    else
        verify_result "Redis连接" "FAIL" "连接失败"
    fi
}

# 验证系统资源
verify_system_resources() {
    log_info "验证系统资源..."
    
    # 检查磁盘空间
    available_space=$(df -BG . | awk 'NR==2 {print $4}' | sed 's/G//')
    if [ "$available_space" -gt 10 ]; then
        verify_result "磁盘空间" "PASS" "可用空间: ${available_space}GB"
    else
        verify_result "磁盘空间" "FAIL" "可用空间不足: ${available_space}GB"
    fi
    
    # 检查内存使用
    memory_usage=$(free | grep Mem | awk '{printf "%.0f", $3/$2 * 100.0}')
    if [ "$memory_usage" -lt 90 ]; then
        verify_result "内存使用" "PASS" "使用率: ${memory_usage}%"
    else
        verify_result "内存使用" "FAIL" "使用率过高: ${memory_usage}%"
    fi
}



# 生成验证报告
generate_verification_report() {
    local report_file="deployment-verification-report.md"
    
    log_info "生成验证报告: $report_file"
    
    cat > "$report_file" << EOF
# 跨链桥主网部署验证报告

## 验证概要
- **验证时间**: $(date)
- **验证人员**: $(whoami)
- **合约地址**: ${CONTRACT_ADDRESS:-"未部署"}

## 验证结果统计
- **总检查项**: $TOTAL_CHECKS
- **通过检查**: $PASSED_CHECKS
- **失败检查**: $FAILED_CHECKS
- **成功率**: $(echo "scale=2; $PASSED_CHECKS * 100 / $TOTAL_CHECKS" | bc)%

## 系统状态
- **部署状态**: $([ $FAILED_CHECKS -eq 0 ] && echo "✅ 成功" || echo "❌ 存在问题")

## 联系信息
- **技术支持**: support@example.com

---
报告生成时间: $(date)
EOF
    
    log_success "验证报告已生成: $report_file"
}

# 主函数
main() {
    echo "========================================="
    echo "  跨链桥主网部署验证脚本"
    echo "========================================="
    echo ""
    
    # 加载合约地址
    load_contract_address
    
    # 初始化测试结果文件
    echo "{" > "$TEST_RESULT_FILE"
    echo '  "verification_time": "'$(date -Iseconds)'",' >> "$TEST_RESULT_FILE"
    echo '  "contract_address": "'$CONTRACT_ADDRESS'",' >> "$TEST_RESULT_FILE"
    echo '  "tests": [' >> "$TEST_RESULT_FILE"
    
    # 执行验证
    verify_environment
    echo ""
    
    verify_network_connectivity
    echo ""
    
    verify_database
    echo ""
    
    verify_system_resources
    echo ""
    
    # 完成测试结果文件
    echo '  ]' >> "$TEST_RESULT_FILE"
    echo '}' >> "$TEST_RESULT_FILE"
    
    # 生成报告
    generate_verification_report
    
    # 显示总结
    echo "========================================="
    echo "  验证结果总结"
    echo "========================================="
    echo "总检查项: $TOTAL_CHECKS"
    echo "通过检查: $PASSED_CHECKS"
    echo "失败检查: $FAILED_CHECKS"
    echo "成功率: $(echo "scale=2; $PASSED_CHECKS * 100 / $TOTAL_CHECKS" | bc)%"
    echo ""
    
    if [ $FAILED_CHECKS -eq 0 ]; then
        log_success "🎉 所有验证项通过，部署成功！"
        exit 0
    else
        log_error "❌ 存在 $FAILED_CHECKS 个失败项，请检查并修复"
        exit 1
    fi
}

# 运行主函数
main "$@"
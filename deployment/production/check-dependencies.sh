#!/bin/bash

# 软件依赖版本检查工具
# 检查生产环境所需的软件版本是否满足要求

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 版本要求
DOCKER_MIN_VERSION="20.10.0"
COMPOSE_MIN_VERSION="2.0.0"
NODE_MIN_VERSION="18.0.0"
GIT_MIN_VERSION="2.0.0"
OPENSSL_MIN_VERSION="1.1.0"
CURL_MIN_VERSION="7.0.0"
JQ_MIN_VERSION="1.5"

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

# 版本比较函数
version_compare() {
    # 比较两个版本号，返回 0 如果 $1 >= $2
    local version1=$1
    local version2=$2
    
    if [[ $version1 == $2 ]]; then
        return 0
    fi
    
    local IFS=.
    local i ver1=($version1) ver2=($version2)
    
    # 填充空缺版本号
    for ((i=${#ver1[@]}; i<${#ver2[@]}; i++)); do
        ver1[i]=0
    done
    
    for ((i=0; i<${#ver1[@]}; i++)); do
        if [[ -z ${ver2[i]} ]]; then
            ver2[i]=0
        fi
        if ((10#${ver1[i]} > 10#${ver2[i]})); then
            return 0
        fi
        if ((10#${ver1[i]} < 10#${ver2[i]})); then
            return 1
        fi
    done
    
    return 0
}

# 检查Docker
check_docker() {
    log_info "检查Docker..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker未安装"
        return 1
    fi
    
    local version=$(docker --version | grep -oP '\d+\.\d+\.\d+' | head -1)
    if [[ -z $version ]]; then
        log_error "无法获取Docker版本"
        return 1
    fi
    
    if version_compare $version $DOCKER_MIN_VERSION; then
        log_success "Docker $version (>= $DOCKER_MIN_VERSION) ✓"
        return 0
    else
        log_error "Docker $version (< $DOCKER_MIN_VERSION) ✗"
        return 1
    fi
}

# 检查Docker Compose
check_docker_compose() {
    log_info "检查Docker Compose..."
    
    if ! command -v docker compose &> /dev/null; then
        log_error "Docker Compose未安装"
        return 1
    fi
    
    local version=$(docker compose version --short)
    if [[ -z $version ]]; then
        log_error "无法获取Docker Compose版本"
        return 1
    fi
    
    if version_compare $version $COMPOSE_MIN_VERSION; then
        log_success "Docker Compose $version (>= $COMPOSE_MIN_VERSION) ✓"
        return 0
    else
        log_error "Docker Compose $version (< $COMPOSE_MIN_VERSION) ✗"
        return 1
    fi
}

# 检查Node.js
check_nodejs() {
    log_info "检查Node.js..."
    
    if ! command -v node &> /dev/null; then
        log_error "Node.js未安装"
        return 1
    fi
    
    local version=$(node --version | sed 's/v//')
    if [[ -z $version ]]; then
        log_error "无法获取Node.js版本"
        return 1
    fi
    
    if version_compare $version $NODE_MIN_VERSION; then
        log_success "Node.js $version (>= $NODE_MIN_VERSION) ✓"
        
        # 检查npm版本
        local npm_version=$(npm --version)
        log_info "npm版本: $npm_version"
        
        return 0
    else
        log_error "Node.js $version (< $NODE_MIN_VERSION) ✗"
        return 1
    fi
}

# 检查Git
check_git() {
    log_info "检查Git..."
    
    if ! command -v git &> /dev/null; then
        log_error "Git未安装"
        return 1
    fi
    
    local version=$(git --version | grep -oP '\d+\.\d+\.\d+' | head -1)
    if [[ -z $version ]]; then
        log_error "无法获取Git版本"
        return 1
    fi
    
    if version_compare $version $GIT_MIN_VERSION; then
        log_success "Git $version (>= $GIT_MIN_VERSION) ✓"
        return 0
    else
        log_error "Git $version (< $GIT_MIN_VERSION) ✗"
        return 1
    fi
}

# 检查OpenSSL
check_openssl() {
    log_info "检查OpenSSL..."
    
    if ! command -v openssl &> /dev/null; then
        log_error "OpenSSL未安装"
        return 1
    fi
    
    local version=$(openssl version | awk '{print $2}')
    if [[ -z $version ]]; then
        log_error "无法获取OpenSSL版本"
        return 1
    fi
    
    if version_compare $version $OPENSSL_MIN_VERSION; then
        log_success "OpenSSL $version (>= $OPENSSL_MIN_VERSION) ✓"
        return 0
    else
        log_error "OpenSSL $version (< $OPENSSL_MIN_VERSION) ✗"
        return 1
    fi
}

# 检查curl
check_curl() {
    log_info "检查curl..."
    
    if ! command -v curl &> /dev/null; then
        log_error "curl未安装"
        return 1
    fi
    
    local version=$(curl --version | head -n1 | awk '{print $2}' | cut -d'/' -f2)
    if [[ -z $version ]]; then
        log_error "无法获取curl版本"
        return 1
    fi
    
    if version_compare $version $CURL_MIN_VERSION; then
        log_success "curl $version (>= $CURL_MIN_VERSION) ✓"
        return 0
    else
        log_error "curl $version (< $CURL_MIN_VERSION) ✗"
        return 1
    fi
}

# 检查jq
check_jq() {
    log_info "检查jq..."
    
    if ! command -v jq &> /dev/null; then
        log_error "jq未安装"
        return 1
    fi
    
    local version=$(jq --version | sed 's/jq-//')
    if [[ -z $version ]]; then
        log_error "无法获取jq版本"
        return 1
    fi
    
    if version_compare $version $JQ_MIN_VERSION; then
        log_success "jq $version (>= $JQ_MIN_VERSION) ✓"
        return 0
    else
        log_error "jq $version (< $JQ_MIN_VERSION) ✗"
        return 1
    fi
}

# 检查Docker服务状态
check_docker_service() {
    log_info "检查Docker服务状态..."
    
    if systemctl is-active --quiet docker; then
        log_success "Docker服务运行中 ✓"
        return 0
    else
        log_error "Docker服务未运行 ✗"
        return 1
    fi
}

# 检查Docker权限
check_docker_permissions() {
    log_info "检查Docker权限..."
    
    if docker ps &> /dev/null; then
        log_success "Docker权限正常 ✓"
        return 0
    else
        log_warning "Docker权限检查失败，请确保用户在docker组中 ✗"
        return 1
    fi
}

# 生成检查报告
generate_report() {
    local report_file="dependency-check-report.txt"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    {
        echo "========================================"
        echo "软件依赖版本检查报告"
        echo "检查时间: $timestamp"
        echo "========================================"
        echo ""
        
        # 检查各项依赖
        local total=0
        local passed=0
        
        check_docker && ((passed++)) || true
        ((total++))
        
        check_docker_compose && ((passed++)) || true
        ((total++))
        
        check_nodejs && ((passed++)) || true
        ((total++))
        
        check_git && ((passed++)) || true
        ((total++))
        
        check_openssl && ((passed++)) || true
        ((total++))
        
        check_curl && ((passed++)) || true
        ((total++))
        
        check_jq && ((passed++)) || true
        ((total++))
        
        check_docker_service && ((passed++)) || true
        ((total++))
        
        check_docker_permissions && ((passed++)) || true
        ((total++))
        
        echo ""
        echo "========================================"
        echo "检查结果汇总"
        echo "通过: $passed/$total"
        echo "========================================"
        
        if [[ $passed -eq $total ]]; then
            echo "✓ 所有依赖检查通过！"
        else
            echo "✗ 有 $((total - passed)) 项检查未通过"
        fi
        
    } | tee "$report_file"
    
    log_info "检查报告已保存到: $report_file"
}

# 显示帮助信息
show_help() {
    echo "软件依赖版本检查工具"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  -h, --help          显示此帮助信息"
    echo "  -a, --all           运行所有检查"
    echo "  -d, --docker        检查Docker"
    echo "  -c, --compose       检查Docker Compose"
    echo "  -n, --node          检查Node.js"
    echo "  -g, --git           检查Git"
    echo "  -s, --openssl       检查OpenSSL"
    echo "  -u, --curl          检查curl"
    echo "  -j, --jq            检查jq"
    echo "  -r, --report        生成检查报告"
    echo ""
    echo "示例:"
    echo "  $0 --all            # 检查所有依赖"
    echo "  $0 --docker         # 只检查Docker"
    echo "  $0 --report         # 生成检查报告"
}

# 主函数
main() {
    local check_all=false
    local generate_report_flag=false
    
    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -a|--all)
                check_all=true
                shift
                ;;
            -d|--docker)
                check_docker
                exit $?
                ;;
            -c|--compose)
                check_docker_compose
                exit $?
                ;;
            -n|--node)
                check_nodejs
                exit $?
                ;;
            -g|--git)
                check_git
                exit $?
                ;;
            -s|--openssl)
                check_openssl
                exit $?
                ;;
            -u|--curl)
                check_curl
                exit $?
                ;;
            -j|--jq)
                check_jq
                exit $?
                ;;
            -r|--report)
                generate_report_flag=true
                shift
                ;;
            *)
                log_error "未知选项: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    # 如果没有指定参数，运行所有检查
    if [[ $check_all == true ]] || [[ $# -eq 0 ]]; then
        log_info "开始软件依赖版本检查..."
        echo ""
        
        if [[ $generate_report_flag == true ]]; then
            generate_report
        else
            check_docker
            echo ""
            check_docker_compose
            echo ""
            check_nodejs
            echo ""
            check_git
            echo ""
            check_openssl
            echo ""
            check_curl
            echo ""
            check_jq
            echo ""
            check_docker_service
            echo ""
            check_docker_permissions
            echo ""
        fi
    fi
}

# 执行主函数
main "$@"
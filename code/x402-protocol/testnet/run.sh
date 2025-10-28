#!/bin/bash

# X402协议测试网运行脚本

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
    log_info "检查依赖..."
    
    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装"
        exit 1
    fi
    
    if ! command -v npm &> /dev/null; then
        log_error "npm 未安装"
        exit 1
    fi
    
    log_success "依赖检查通过"
}

# 安装依赖
install_dependencies() {
    log_info "安装依赖包..."
    npm install
    log_success "依赖安装完成"
}

# 构建项目
build_project() {
    log_info "构建项目..."
    npm run build
    log_success "项目构建完成"
}

# 运行测试
run_tests() {
    local network=$1
    if [ -z "$network" ]; then
        log_info "运行所有测试网的测试..."
        npm run test
    else
        log_info "运行 $network 测试网的测试..."
        case $network in
            "westend")
                npm run test:westend
                ;;
            "rococo")
                npm run test:rococo
                ;;
            "assethub")
                npm run test:assethub
                ;;
            *)
                log_error "未知的测试网: $network"
                exit 1
                ;;
        esac
    fi
}

# 启动测试网
start_testnet() {
    local network=$1
    if [ -z "$network" ]; then
        log_info "启动所有测试网..."
        node dist/index.js start
    else
        log_info "启动 $network 测试网..."
        case $network in
            "westend")
                npm run deploy:westend
                ;;
            "rococo")
                npm run deploy:rococo
                ;;
            "assethub")
                npm run deploy:assethub
                ;;
            *)
                log_error "未知的测试网: $network"
                exit 1
                ;;
        esac
    fi
}

# 停止测试网
stop_testnet() {
    local network=$1
    if [ -z "$network" ]; then
        log_info "停止所有测试网..."
        node dist/index.js stop
    else
        log_info "停止 $network 测试网..."
        # 这里可以添加特定网络的停止逻辑
        log_warning "请手动停止 $network 测试网进程"
    fi
}

# 检查状态
check_status() {
    local network=$1
    if [ -z "$network" ]; then
        log_info "检查所有测试网状态..."
        node dist/index.js status
    else
        log_info "检查 $network 测试网状态..."
        node dist/index.js status $network
    fi
}

# 启动监控
start_monitoring() {
    log_info "启动监控系统..."
    npm run monitor &
    log_success "监控系统已启动 (PID: $!)"
}

# 显示帮助
show_help() {
    echo "X402协议测试网运行脚本"
    echo ""
    echo "用法: $0 [命令] [选项]"
    echo ""
    echo "命令:"
    echo "  setup                 - 初始化项目（安装依赖并构建）"
    echo "  test [network]        - 运行测试"
    echo "  start [network]       - 启动测试网"
    echo "  stop [network]        - 停止测试网"
    echo "  status [network]      - 检查状态"
    echo "  monitor               - 启动监控系统"
    echo "  networks              - 显示可用网络列表"
    echo "  help                  - 显示此帮助信息"
    echo ""
    echo "网络选项:"
    echo "  westend               - Westend测试网"
    echo "  rococo                - Rococo测试网"
    echo "  assethub              - AssetHub测试网"
    echo ""
    echo "示例:"
    echo "  $0 setup"
    echo "  $0 test"
    echo "  $0 test westend"
    echo "  $0 start"
    echo "  $0 start rococo"
    echo "  $0 status"
    echo "  $0 monitor"
}

# 主函数
main() {
    local command=$1
    local option=$2
    
    case $command in
        "setup")
            check_dependencies
            install_dependencies
            build_project
            ;;
        "test")
            run_tests $option
            ;;
        "start")
            start_testnet $option
            ;;
        "stop")
            stop_testnet $option
            ;;
        "status")
            check_status $option
            ;;
        "monitor")
            start_monitoring
            ;;
        "networks")
            log_info "可用网络:"
            echo "  - westend"
            echo "  - rococo"
            echo "  - assethub"
            ;;
        "help"|"-h"|"--help")
            show_help
            ;;
        "")
            log_error "请指定命令"
            show_help
            exit 1
            ;;
        *)
            log_error "未知命令: $command"
            show_help
            exit 1
            ;;
    esac
}

# 捕获中断信号
trap 'log_warning "脚本被中断"; exit 1' INT TERM

# 执行主函数
main "$@"
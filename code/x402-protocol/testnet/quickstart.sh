#!/bin/bash

# X402协议测试网快速启动脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 打印横幅
print_banner() {
    echo -e "${CYAN}"
    cat << "EOF"
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   ██████╗ ██╗   ██╗██████╗ ███████╗███████╗                 ║
║  ██╔════╝ ╚██╗ ██╔╝██╔══██╗██╔════╝██╔════╝                 ║
║  ██║      ╚████╔╝ ██████╔╝█████╗  ███████╗                 ║
║  ██║       ╚██╔╝  ██╔══██╗██╔══╝  ╚════██║                 ║
║  ╚██████╗   ██║   ██████╔╝███████╗███████║                 ║
║   ╚═════╝   ╚═╝   ╚═════╝ ╚══════╝╚══════╝                 ║
║                                                              ║
║              X402 Protocol Testnet Suite                    ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
EOF
    echo -e "${NC}"
}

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

log_header() {
    echo -e "${PURPLE}[HEADER]${NC} $1"
}

# 检查命令是否存在
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# 检查端口是否被占用
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# 查找可用端口
find_available_port() {
    local start_port=$1
    local port=$start_port
    
    while [ $port -lt $((start_port + 100)) ]; do
        if ! check_port $port; then
            echo $port
            return 0
        fi
        port=$((port + 1))
    done
    
    log_error "无法找到可用端口 (从 $start_port 开始)"
    exit 1
}

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    local missing_deps=()
    
    if ! command_exists node; then
        missing_deps+=("Node.js")
    fi
    
    if ! command_exists npm; then
        missing_deps+=("npm")
    fi
    
    if [ ${#missing_deps[@]} -ne 0 ]; then
        log_error "缺少以下依赖: ${missing_deps[*]}"
        echo ""
        echo "请安装缺少的依赖后重试:"
        echo "  Node.js: https://nodejs.org/"
        echo "  npm: 随Node.js自动安装"
        exit 1
    fi
    
    # 检查Node.js版本
    local node_version=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$node_version" -lt 16 ]; then
        log_error "Node.js版本过低 (当前: $(node --version), 需要: >=16.0.0)"
        exit 1
    fi
    
    log_success "依赖检查通过"
}

# 安装依赖
install_dependencies() {
    log_info "安装项目依赖..."
    
    if [ ! -f "package.json" ]; then
        log_error "未找到package.json文件"
        exit 1
    fi
    
    npm install
    
    if [ $? -eq 0 ]; then
        log_success "依赖安装完成"
    else
        log_error "依赖安装失败"
        exit 1
    fi
}

# 构建项目
build_project() {
    log_info "构建项目..."
    
    npm run build
    
    if [ $? -eq 0 ]; then
        log_success "项目构建完成"
    else
        log_error "项目构建失败"
        exit 1
    fi
}

# 启动Westend测试网
start_westend() {
    log_header "启动Westend测试网"
    
    local port=3001
    if check_port $port; then
        log_warning "端口 $port 已被占用，寻找可用端口..."
        port=$(find_available_port 3001)
        log_info "使用端口: $port"
    fi
    
    export WESTEND_PORT=$port
    export TESTNET_NETWORK=westend
    
    log_info "启动Westend测试网服务器 (端口: $port)..."
    npm run deploy:westend &
    local pid=$!
    
    echo $pid > .westend.pid
    log_success "Westend测试网已启动 (PID: $pid)"
    
    # 等待服务启动
    sleep 5
    
    # 检查服务状态
    if curl -s http://localhost:$port/health >/dev/null; then
        log_success "Westend测试网运行正常"
        echo "  URL: http://localhost:$port"
        echo "  健康检查: http://localhost:$port/health"
    else
        log_error "Westend测试网启动失败"
        kill $pid 2>/dev/null || true
        exit 1
    fi
}

# 启动Rococo测试网
start_rococo() {
    log_header "启动Rococo测试网"
    
    local port=3002
    if check_port $port; then
        log_warning "端口 $port 已被占用，寻找可用端口..."
        port=$(find_available_port 3002)
        log_info "使用端口: $port"
    fi
    
    export ROCOCO_PORT=$port
    export TESTNET_NETWORK=rococo
    
    log_info "启动Rococo测试网服务器 (端口: $port)..."
    npm run deploy:rococo &
    local pid=$!
    
    echo $pid > .rococo.pid
    log_success "Rococo测试网已启动 (PID: $pid)"
    
    # 等待服务启动
    sleep 5
    
    # 检查服务状态
    if curl -s http://localhost:$port/health >/dev/null; then
        log_success "Rococo测试网运行正常"
        echo "  URL: http://localhost:$port"
        echo "  健康检查: http://localhost:$port/health"
    else
        log_error "Rococo测试网启动失败"
        kill $pid 2>/dev/null || true
        exit 1
    fi
}

# 启动AssetHub测试网
start_assethub() {
    log_header "启动AssetHub测试网"
    
    local port=3003
    if check_port $port; then
        log_warning "端口 $port 已被占用，寻找可用端口..."
        port=$(find_available_port 3003)
        log_info "使用端口: $port"
    fi
    
    export ASSETHUB_PORT=$port
    export TESTNET_NETWORK=assethub
    
    log_info "启动AssetHub测试网服务器 (端口: $port)..."
    npm run deploy:assethub &
    local pid=$!
    
    echo $pid > .assethub.pid
    log_success "AssetHub测试网已启动 (PID: $pid)"
    
    # 等待服务启动
    sleep 5
    
    # 检查服务状态
    if curl -s http://localhost:$port/health >/dev/null; then
        log_success "AssetHub测试网运行正常"
        echo "  URL: http://localhost:$port"
        echo "  健康检查: http://localhost:$port/health"
    else
        log_error "AssetHub测试网启动失败"
        kill $pid 2>/dev/null || true
        exit 1
    fi
}

# 启动监控系统
start_monitoring() {
    log_header "启动监控系统"
    
    log_info "启动实时监控..."
    node monitor.js monitor 10 &
    local pid=$!
    
    echo $pid > .monitor.pid
    log_success "监控系统已启动 (PID: $pid)"
}

# 运行测试
run_tests() {
    log_header "运行测试套件"
    
    log_info "执行完整测试套件..."
    
    # 运行基础测试
    log_info "运行基础测试..."
    npm test
    
    # 运行网络特定测试
    if [ -f ".westend.pid" ]; then
        log_info "运行Westend测试..."
        npm run test:westend
    fi
    
    if [ -f ".rococo.pid" ]; then
        log_info "运行Rococo测试..."
        npm run test:rococo
    fi
    
    if [ -f ".assethub.pid" ]; then
        log_info "运行AssetHub测试..."
        npm run test:assethub
    fi
    
    log_success "测试完成"
}

# 显示状态
show_status() {
    log_header "系统状态"
    
    echo ""
    echo "测试网状态:"
    echo "───────────"
    
    # Westend状态
    if [ -f ".westend.pid" ] && kill -0 $(cat .westend.pid) 2>/dev/null; then
        log_success "Westend: 运行中 (PID: $(cat .westend.pid))"
        if curl -s http://localhost:3001/health >/dev/null; then
            echo "  ✓ 健康检查通过"
        else
            echo "  ✗ 健康检查失败"
        fi
    else
        log_error "Westend: 未运行"
        [ -f ".westend.pid" ] && rm .westend.pid
    fi
    
    # Rococo状态
    if [ -f ".rococo.pid" ] && kill -0 $(cat .rococo.pid) 2>/dev/null; then
        log_success "Rococo: 运行中 (PID: $(cat .rococo.pid))"
        if curl -s http://localhost:3002/health >/dev/null; then
            echo "  ✓ 健康检查通过"
        else
            echo "  ✗ 健康检查失败"
        fi
    else
        log_error "Rococo: 未运行"
        [ -f ".rococo.pid" ] && rm .rococo.pid
    fi
    
    # AssetHub状态
    if [ -f ".assethub.pid" ] && kill -0 $(cat .assethub.pid) 2>/dev/null; then
        log_success "AssetHub: 运行中 (PID: $(cat .assethub.pid))"
        if curl -s http://localhost:3003/health >/dev/null; then
            echo "  ✓ 健康检查通过"
        else
            echo "  ✗ 健康检查失败"
        fi
    else
        log_error "AssetHub: 未运行"
        [ -f ".assethub.pid" ] && rm .assethub.pid
    fi
    
    # 监控系统状态
    if [ -f ".monitor.pid" ] && kill -0 $(cat .monitor.pid) 2>/dev/null; then
        log_success "监控系统: 运行中 (PID: $(cat .monitor.pid))"
    else
        log_error "监控系统: 未运行"
        [ -f ".monitor.pid" ] && rm .monitor.pid
    fi
    
    echo ""
    echo "系统资源:"
    echo "───────────"
    echo "内存使用: $(free -h | grep '^Mem:' | awk '{print $3 "/" $2}')"
    echo "CPU负载: $(uptime | awk -F'load average:' '{print $2}')"
    echo "磁盘使用: $(df -h . | tail -1 | awk '{print $3 "/" $2 " (" $5 " 已用)"}')"
}

# 停止所有服务
stop_all() {
    log_header "停止所有服务"
    
    # 停止监控系统
    if [ -f ".monitor.pid" ]; then
        log_info "停止监控系统..."
        kill $(cat .monitor.pid) 2>/dev/null || true
        rm .monitor.pid
        log_success "监控系统已停止"
    fi
    
    # 停止测试网
    for network in westend rococo assethub; do
        if [ -f ".$network.pid" ]; then
            log_info "停止$network测试网..."
            kill $(cat ".$network.pid") 2>/dev/null || true
            rm ".$network.pid"
            log_success "$network测试网已停止"
        fi
    done
    
    log_success "所有服务已停止"
}

# 清理资源
cleanup() {
    log_info "清理资源..."
    
    # 停止所有服务
    stop_all
    
    # 清理构建文件
    if [ -d "dist" ]; then
        log_info "清理构建文件..."
        rm -rf dist
    fi
    
    # 清理日志文件
    if [ -d "logs" ]; then
        log_info "清理日志文件..."
        rm -rf logs
    fi
    
    # 清理临时文件
    rm -f .*.pid
    
    log_success "资源清理完成"
}

# 显示帮助
show_help() {
    echo -e "${CYAN}X402协议测试网启动脚本${NC}\n"
    
    echo "用法: $0 [命令] [选项]\n"
    
    echo -e "${YELLOW}命令:${NC}"
    echo "  quickstart     快速启动 (推荐新用户)"
    echo "  setup          安装和构建项目"
    echo "  start          启动所有测试网"
    echo "  start-westend  启动Westend测试网"
    echo "  start-rococo   启动Rococo测试网"
    echo "  start-assethub 启动AssetHub测试网"
    echo "  monitor        启动监控系统"
    echo "  test           运行测试套件"
    echo "  status         显示系统状态"
    echo "  stop           停止所有服务"
    echo "  cleanup        清理资源"
    echo "  help           显示此帮助信息\n"
    
    echo -e "${YELLOW}示例:${NC}"
    echo "  $0 quickstart"
    echo "  $0 setup"
    echo "  $0 start"
    echo "  $0 start-westend"
    echo "  $0 status"
    echo "  $0 stop\n"
    
    echo -e "${YELLOW}网络端口:${NC}"
    echo "  Westend:   3001"
    echo "  Rococo:    3002"
    echo "  AssetHub:  3003\n"
    
    echo -e "${YELLOW}更多信息:${NC}"
    echo "  文档: README.md"
    echo "  监控: node monitor.js help"
    echo "  API: http://localhost:[3001-3003]/api/x402/info\n"
}

# 快速启动
quickstart() {
    log_header "X402协议测试网快速启动"
    
    echo "此脚本将:"
    echo "1. 检查系统依赖"
    echo "2. 安装项目依赖"
    echo "3. 构建项目"
    echo "4. 启动所有测试网"
    echo "5. 启动监控系统"
    echo ""
    
    read -p "是否继续? (y/N): " -n 1 -r
    echo
    
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "已取消"
        exit 0
    fi
    
    # 执行完整流程
    check_dependencies
    install_dependencies
    build_project
    start_westend
    start_rococo
    start_assethub
    start_monitoring
    
    echo ""
    log_success "🎉 X402协议测试网启动完成!"
    echo ""
    echo "访问地址:"
    echo "  Westend:   http://localhost:3001"
    echo "  Rococo:    http://localhost:3002"
    echo "  AssetHub:  http://localhost:3003"
    echo ""
    echo "管理命令:"
    echo "  查看状态: $0 status"
    echo "  停止服务: $0 stop"
    echo "  运行测试: $0 test"
    echo ""
    log_info "按 Ctrl+C 可停止所有服务"
}

# 主函数
main() {
    # 打印横幅
    print_banner
    
    local command=$1
    
    case $command in
        "quickstart")
            quickstart
            ;;
        "setup")
            check_dependencies
            install_dependencies
            build_project
            ;;
        "start")
            check_dependencies
            start_westend
            start_rococo
            start_assethub
            ;;
        "start-westend")
            check_dependencies
            start_westend
            ;;
        "start-rococo")
            check_dependencies
            start_rococo
            ;;
        "start-assethub")
            check_dependencies
            start_assethub
            ;;
        "monitor")
            start_monitoring
            ;;
        "test")
            run_tests
            ;;
        "status")
            show_status
            ;;
        "stop")
            stop_all
            ;;
        "cleanup")
            cleanup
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
trap 'log_warning "\n脚本被中断"; exit 1' INT TERM

# 执行主函数
main "$@"
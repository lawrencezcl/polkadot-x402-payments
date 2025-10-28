#!/bin/bash

# X402测试工具快速启动脚本
# 用于快速启动开发环境

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

# 检查端口是否被占用
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null ; then
        return 0
    else
        return 1
    fi
}

# 启动本地开发服务器
start_dev_server() {
    log_info "启动本地开发服务器..."
    
    if check_port 3001; then
        log_warning "端口3001已被占用"
        return 1
    fi
    
    cd ../local-dev-server
    npm install
    npm start &
    DEV_PID=$!
    
    # 等待服务器启动
    for i in {1..30}; do
        if curl -s http://localhost:3001/api/health >/dev/null 2>&1; then
            log_success "开发服务器已启动 (PID: $DEV_PID)"
            echo $DEV_PID > /tmp/x402-dev.pid
            return 0
        fi
        sleep 1
    done
    
    log_error "开发服务器启动失败"
    return 1
}

# 启动区块链模拟器
start_blockchain_sim() {
    log_info "启动区块链模拟器..."
    
    if check_port 3002; then
        log_warning "端口3002已被占用"
        return 1
    fi
    
    cd ../blockchain-simulator
    npm install
    npm start &
    BLOCKCHAIN_PID=$!
    
    # 等待模拟器启动
    for i in {1..30}; do
        if curl -s http://localhost:3002/api/health >/dev/null 2>&1; then
            log_success "区块链模拟器已启动 (PID: $BLOCKCHAIN_PID)"
            echo $BLOCKCHAIN_PID > /tmp/x402-blockchain.pid
            return 0
        fi
        sleep 1
    done
    
    log_error "区块链模拟器启动失败"
    return 1
}

# 运行API测试
run_api_tests() {
    log_info "运行API测试..."
    
    cd ../api-testing
    
    # 检查是否有newman
    if ! command -v newman &> /dev/null; then
        log_warning "Newman未安装，跳过API测试"
        return 0
    fi
    
    newman run postman-collection.json \
        --environment ../local-dev-server/.env.example \
        --reporters cli,json \
        --reporter-json-export api-test-results.json
    
    log_success "API测试完成"
}

# 运行性能测试
run_performance_test() {
    log_info "运行性能测试..."
    
    cd ../performance-tools
    
    node performance-tester.js
    
    log_success "性能测试完成"
}

# 运行调试工具
run_debugging() {
    log_info "启动调试工具..."
    
    cd ../debugging-tools
    
    node debug-assistant.js interactive &
    DEBUG_PID=$!
    
    echo $DEBUG_PID > /tmp/x402-debug.pid
    log_success "调试工具已启动 (PID: $DEBUG_PID)"
}

# 停止所有服务
stop_all() {
    log_info "停止所有服务..."
    
    # 停止开发服务器
    if [ -f /tmp/x402-dev.pid ]; then
        kill $(cat /tmp/x402-dev.pid) 2>/dev/null || true
        rm /tmp/x402-dev.pid
    fi
    
    # 停止区块链模拟器
    if [ -f /tmp/x402-blockchain.pid ]; then
        kill $(cat /tmp/x402-blockchain.pid) 2>/dev/null || true
        rm /tmp/x402-blockchain.pid
    fi
    
    # 停止调试工具
    if [ -f /tmp/x402-debug.pid ]; then
        kill $(cat /tmp/x402-debug.pid) 2>/dev/null || true
        rm /tmp/x402-debug.pid
    fi
    
    # 停止其他node进程
    pkill -f "node.*server.js" 2>/dev/null || true
    pkill -f "node.*debug-assistant" 2>/dev/null || true
    
    log_success "所有服务已停止"
}

# 显示状态
show_status() {
    log_info "服务状态:"
    
    echo ""
    echo "=== 本地服务 ==="
    if check_port 3001; then
        echo -e "  ${GREEN}✓${NC} 本地开发服务器 (http://localhost:3001)"
    else
        echo -e "  ${RED}✗${NC} 本地开发服务器"
    fi
    
    if check_port 3002; then
        echo -e "  ${GREEN}✓${NC} 区块链模拟器 (http://localhost:3002)"
    else
        echo -e "  ${RED}✗${NC} 区块链模拟器"
    fi
    
    echo ""
    echo "=== 测试工具 ==="
    echo "  API测试工具: Postman/Insomnia配置"
    echo "  性能测试: node performance-tester.js"
    echo "  调试工具: node debug-assistant.js interactive"
    echo "  交易跟踪: node transaction-tracer.js track <id>"
    
    echo ""
    echo "=== 快速命令 ==="
    echo "  运行API测试: ./quick-start.sh test"
    echo "  运行性能测试: ./quick-start.sh performance"
    echo "  启动调试工具: ./quick-start.sh debug"
    echo "  停止所有服务: ./quick-start.sh stop"
}

# 显示帮助
show_help() {
    echo "X402测试工具快速启动脚本"
    echo ""
    echo "用法: ./quick-start.sh [命令]"
    echo ""
    echo "命令:"
    echo "  dev         启动开发环境（默认）"
    echo "  test        运行API测试"
    echo "  performance 运行性能测试"
    echo "  debug       启动调试工具"
    echo "  status      显示服务状态"
    echo "  stop        停止所有服务"
    echo "  help        显示帮助信息"
    echo ""
    echo "示例:"
    echo "  ./quick-start.sh        # 启动开发环境"
    echo "  ./quick-start.sh test   # 运行API测试"
    echo "  ./quick-start.sh stop   # 停止所有服务"
}

# 主函数
main() {
    local command=${1:-dev}
    
    case $command in
        dev)
            log_info "启动X402测试工具开发环境..."
            
            # 检查Node.js
            if ! command -v node &> /dev/null; then
                log_error "Node.js未安装，请先安装Node.js"
                exit 1
            fi
            
            # 检查npm
            if ! command -v npm &> /dev/null; then
                log_error "npm未安装，请先安装npm"
                exit 1
            fi
            
            # 启动服务
            start_dev_server || exit 1
            start_blockchain_sim || exit 1
            
            log_success "开发环境启动完成！"
            echo ""
            echo "服务地址:"
            echo "  本地开发服务器: http://localhost:3001"
            echo "  区块链模拟器: http://localhost:3002"
            echo ""
            echo "使用以下命令进行测试:"
            echo "  ./quick-start.sh test        # API测试"
            echo "  ./quick-start.sh performance # 性能测试"
            echo "  ./quick-start.sh debug       # 调试工具"
            echo ""
            echo "按 Ctrl+C 停止所有服务"
            
            # 等待中断信号
            trap 'log_info "正在停止服务..."; stop_all; exit 0' INT
            wait
            ;;
            
        test)
            run_api_tests
            ;;
            
        performance)
            run_performance_test
            ;;
            
        debug)
            run_debugging
            ;;
            
        status)
            show_status
            ;;
            
        stop)
            stop_all
            ;;
            
        help|--help|-h)
            show_help
            ;;
            
        *)
            log_error "未知命令: $command"
            show_help
            exit 1
            ;;
    esac
}

# 执行主函数
main "$@"
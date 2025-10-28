#!/bin/bash

# X402 Protocol Payment Tracker 启动脚本
# Testnet Environment

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置变量
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="$PROJECT_DIR/config/payment-tracker-config.json"
DATA_DIR="$PROJECT_DIR/data"
LOG_DIR="$PROJECT_DIR/logs"

# 打印带颜色的消息
print_message() {
    local color=$1
    local message=$2
    echo -e "${color}[$(date '+%Y-%m-%d %H:%M:%S')] ${message}${NC}"
}

print_header() {
    echo -e "${BLUE}"
    echo "============================================"
    echo "  X402 Protocol Payment Tracker v1.0.0"
    echo "  Testnet Environment"
    echo "============================================"
    echo -e "${NC}"
}

# 检查依赖
check_dependencies() {
    print_message $YELLOW "检查系统依赖..."
    
    # 检查Node.js
    if ! command -v node &> /dev/null; then
        print_message $RED "错误: Node.js 未安装"
        exit 1
    fi
    
    local node_version=$(node -v | sed 's/v//')
    local required_version="14.0.0"
    
    if ! node -e "process.exit(process.version.slice(1).localeCompare('$required_version', undefined, {numeric: true}) >= 0 ? 0 : 1)"; then
        print_message $RED "错误: Node.js 版本过低 (需要 >= $required_version, 当前: $node_version)"
        exit 1
    fi
    
    print_message $GREEN "✅ Node.js 版本检查通过: $node_version"
    
    # 检查npm
    if ! command -v npm &> /dev/null; then
        print_message $RED "错误: npm 未安装"
        exit 1
    fi
    
    print_message $GREEN "✅ npm 可用"
    
    # 检查项目依赖
    if [ ! -d "node_modules" ]; then
        print_message $YELLOW "安装项目依赖..."
        npm install
    fi
    
    print_message $GREEN "✅ 项目依赖检查完成"
}

# 创建必要目录
create_directories() {
    print_message $YELLOW "创建必要目录..."
    
    mkdir -p "$DATA_DIR"
    mkdir -p "$DATA_DIR/backups"
    mkdir -p "$LOG_DIR"
    
    print_message $GREEN "✅ 目录创建完成"
}

# 检查配置文件
check_config() {
    print_message $YELLOW "检查配置文件..."
    
    if [ ! -f "$CONFIG_FILE" ]; then
        print_message $RED "错误: 配置文件不存在: $CONFIG_FILE"
        exit 1
    fi
    
    # 验证JSON格式
    if ! node -e "JSON.parse(require('fs').readFileSync('$CONFIG_FILE', 'utf8'))" 2>/dev/null; then
        print_message $RED "错误: 配置文件格式无效"
        exit 1
    fi
    
    print_message $GREEN "✅ 配置文件检查通过"
}

# 运行测试
run_tests() {
    if [ "$1" = "--test" ] || [ "$1" = "-t" ]; then
        print_message $BLUE "运行测试套件..."
        node tests/payment-tracker-tests.js
        
        if [ $? -eq 0 ]; then
            print_message $GREEN "✅ 所有测试通过"
        else
            print_message $RED "❌ 测试失败"
            exit 1
        fi
    fi
}

# 启动服务
start_service() {
    print_message $BLUE "启动支付状态追踪服务..."
    
    # 设置环境变量
    export NODE_ENV=testnet
    export CONFIG_PATH="$CONFIG_FILE"
    
    # 启动服务
    if [ -n "$1" ]; then
        node src/server.js "$1"
    else
        node src/server.js
    fi
}

# 显示帮助信息
show_help() {
    echo "X402 Protocol Payment Tracker 启动脚本"
    echo ""
    echo "用法:"
    echo "  $0 [选项] [配置文件路径]"
    echo ""
    echo "选项:"
    echo "  -h, --help     显示此帮助信息"
    echo "  -t, --test     运行测试套件"
    echo "  -c, --check    仅检查环境和依赖"
    echo "  --clean        清理数据和日志"
    echo ""
    echo "示例:"
    echo "  $0                          # 使用默认配置启动"
    echo "  $0 config/custom.json       # 使用自定义配置启动"
    echo "  $0 -t                       # 运行测试"
    echo "  $0 --check                  # 仅检查环境"
    echo ""
    echo "服务地址:"
    echo "  监控仪表板: http://localhost:8080"
    echo "  API服务:    http://localhost:3000"
    echo "  健康检查:   http://localhost:3000/health"
}

# 清理数据
clean_data() {
    print_message $YELLOW "清理数据和日志..."
    
    if [ -d "$DATA_DIR" ]; then
        rm -rf "$DATA_DIR"/*
        print_message $GREEN "✅ 数据目录已清理"
    fi
    
    if [ -d "$LOG_DIR" ]; then
        rm -rf "$LOG_DIR"/*
        print_message $GREEN "✅ 日志目录已清理"
    fi
}

# 主函数
main() {
    print_header
    
    case "${1:-}" in
        -h|--help)
            show_help
            exit 0
            ;;
        --clean)
            clean_data
            exit 0
            ;;
        -c|--check)
            check_dependencies
            create_directories
            check_config
            print_message $GREEN "✅ 环境检查完成"
            exit 0
            ;;
        *)
            check_dependencies
            create_directories
            check_config
            run_tests "$@"
            start_service "$@"
            ;;
    esac
}

# 错误处理
trap 'print_message $RED "脚本执行失败，退出"; exit 1' ERR

# 执行主函数
main "$@"
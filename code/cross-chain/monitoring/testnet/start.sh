#!/bin/bash

# 跨链交易监控系统启动脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印带颜色的消息
print_message() {
    local color=$1
    local message=$2
    echo -e "${color}${message}${NC}"
}

# 打印标题
print_title() {
    echo
    print_message $BLUE "=========================================="
    print_message $BLUE "  跨链交易监控系统 - Testnet版本"
    print_message $BLUE "=========================================="
    echo
}

# 检查Node.js版本
check_node_version() {
    if ! command -v node &> /dev/null; then
        print_message $RED "❌ Node.js 未安装，请先安装 Node.js >= 18.0.0"
        exit 1
    fi
    
    NODE_VERSION=$(node -v | cut -d'v' -f2)
    REQUIRED_VERSION="18.0.0"
    
    if [ "$(printf '%s\n' "$REQUIRED_VERSION" "$NODE_VERSION" | sort -V | head -n1)" != "$REQUIRED_VERSION" ]; then
        print_message $RED "❌ Node.js 版本过低 ($NODE_VERSION)，需要 >= $REQUIRED_VERSION"
        exit 1
    fi
    
    print_message $GREEN "✓ Node.js 版本检查通过: $NODE_VERSION"
}

# 检查npm版本
check_npm_version() {
    if ! command -v npm &> /dev/null; then
        print_message $RED "❌ npm 未安装"
        exit 1
    fi
    
    NPM_VERSION=$(npm -v)
    print_message $GREEN "✓ npm 版本: $NPM_VERSION"
}

# 安装依赖
install_dependencies() {
    print_message $YELLOW "📦 安装项目依赖..."
    
    if [ ! -f "package.json" ]; then
        print_message $RED "❌ 未找到 package.json 文件"
        exit 1
    fi
    
    npm install
    print_message $GREEN "✓ 依赖安装完成"
}

# 编译TypeScript
build_project() {
    print_message $YELLOW "🔨 编译TypeScript代码..."
    
    npm run build
    print_message $GREEN "✓ 代码编译完成"
}

# 检查配置文件
check_config() {
    print_message $YELLOW "🔍 检查配置文件..."
    
    if [ ! -f ".env" ]; then
        print_message $YELLOW "⚠️  未找到 .env 文件，创建默认配置..."
        cat > .env << EOF
# 链端点配置
POLKADOT_WS_ENDPOINT=ws://localhost:9944
ETHEREUM_RPC_ENDPOINT=http://localhost:8545

# 告警配置
ALERTS_ENABLED=false
EMAIL_ALERTS_ENABLED=false
WEBHOOK_ALERTS_ENABLED=false

# 数据库配置
DB_TYPE=sqlite
DB_CONNECTION=./monitoring.db

# API配置
API_PORT=3001
API_HOST=localhost

# 仪表板配置
DASHBOARD_PORT=3000
DASHBOARD_HOST=localhost
DASHBOARD_ENABLED=true

# 超时配置
TRANSACTION_TIMEOUT=300000
CONFIRMATION_TIMEOUT=1800000
MAX_RETRIES=3
EOF
        print_message $GREEN "✓ 默认配置文件已创建"
    else
        print_message $GREEN "✓ 配置文件存在"
    fi
}

# 运行测试
run_tests() {
    if [ "$1" = "--test" ] || [ "$1" = "-t" ]; then
        print_message $YELLOW "🧪 运行测试..."
        npm test
        print_message $GREEN "✓ 测试完成"
    fi
}

# 启动系统
start_system() {
    local mode=$1
    
    print_message $YELLOW "🚀 启动跨链交易监控系统..."
    
    case $mode in
        "dev"|"development")
            print_message $BLUE "📝 开发模式启动"
            npm run dev
            ;;
        "prod"|"production")
            print_message $BLUE "🏭 生产模式启动"
            npm start
            ;;
        "dashboard")
            print_message $BLUE "📊 仅启动仪表板"
            npm run dashboard
            ;;
        "api")
            print_message $BLUE "🔌 仅启动API服务器"
            npm run api
            ;;
        "example")
            print_message $BLUE "📖 运行示例"
            npx tsx examples.ts
            ;;
        *)
            print_message $BLUE "🌐 完整系统启动"
            npm run monitor
            ;;
    esac
}

# 显示帮助信息
show_help() {
    echo "用法: $0 [选项]"
    echo
    echo "选项:"
    echo "  -h, --help          显示此帮助信息"
    echo "  -t, --test          运行测试"
    echo "  -d, --dev           开发模式启动"
    echo "  -p, --prod          生产模式启动"
    echo "  --dashboard         仅启动仪表板"
    echo "  --api               仅启动API服务器"
    echo "  --example           运行示例"
    echo "  --install           仅安装依赖"
    echo "  --build             仅编译代码"
    echo "  --clean             清理编译文件"
    echo
    echo "示例:"
    echo "  $0                  # 完整系统启动"
    echo "  $0 --dev            # 开发模式"
    echo "  $0 --dashboard      # 仅启动仪表板"
    echo "  $0 --example        # 运行示例"
    echo
}

# 清理函数
cleanup() {
    print_message $YELLOW "🧹 清理资源..."
    # 这里可以添加清理逻辑
    print_message $GREEN "✓ 清理完成"
}

# 信号处理
trap cleanup EXIT

# 主函数
main() {
    print_title
    
    # 解析命令行参数
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        --install)
            check_node_version
            check_npm_version
            install_dependencies
            exit 0
            ;;
        --build)
            check_node_version
            check_npm_version
            build_project
            exit 0
            ;;
        --clean)
            print_message $YELLOW "🧹 清理编译文件..."
            npm run clean
            print_message $GREEN "✓ 清理完成"
            exit 0
            ;;
        -t|--test)
            check_node_version
            check_npm_version
            install_dependencies
            build_project
            run_tests $1
            exit 0
            ;;
    esac
    
    # 完整启动流程
    check_node_version
    check_npm_version
    
    if [ ! -d "node_modules" ]; then
        install_dependencies
    fi
    
    if [ ! -d "dist" ]; then
        build_project
    fi
    
    check_config
    run_tests $1
    
    # 启动系统
    start_system $1
}

# 执行主函数
main $1
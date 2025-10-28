#!/bin/bash

# 跨链路由系统启动脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印带颜色的消息
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查Node.js版本
check_node_version() {
    if ! command -v node &> /dev/null; then
        print_error "Node.js 未安装，请先安装 Node.js 16.0 或更高版本"
        exit 1
    fi

    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 16 ]; then
        print_error "Node.js 版本过低，需要 16.0 或更高版本，当前版本: $(node -v)"
        exit 1
    fi

    print_success "Node.js 版本检查通过: $(node -v)"
}

# 检查npm版本
check_npm_version() {
    if ! command -v npm &> /dev/null; then
        print_error "npm 未安装"
        exit 1
    fi

    print_success "npm 版本: $(npm -v)"
}

# 安装依赖
install_dependencies() {
    print_info "安装依赖包..."
    
    if [ -f "package-lock.json" ]; then
        npm ci
    else
        npm install
    fi
    
    print_success "依赖安装完成"
}

# 编译TypeScript
build_project() {
    print_info "编译TypeScript代码..."
    
    npm run build
    
    if [ $? -eq 0 ]; then
        print_success "代码编译完成"
    else
        print_error "代码编译失败"
        exit 1
    fi
}

# 运行测试
run_tests() {
    if [ "$RUN_TESTS" = "true" ]; then
        print_info "运行测试套件..."
        
        npm test
        
        if [ $? -eq 0 ]; then
            print_success "所有测试通过"
        else
            print_warning "部分测试失败，但继续启动..."
        fi
    fi
}

# 启动服务
start_services() {
    print_info "启动跨链路由系统..."
    
    if [ "$NODE_ENV" = "development" ]; then
        npm run dev
    else
        npm start
    fi
}

# 创建日志目录
create_logs_dir() {
    if [ ! -d "logs" ]; then
        mkdir logs
        print_success "创建日志目录"
    fi
}

# 显示帮助信息
show_help() {
    echo "跨链路由系统启动脚本"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  -h, --help     显示帮助信息"
    echo "  -d, --dev      开发模式启动"
    echo "  -t, --test     运行测试后启动"
    echo "  -b, --build    仅编译不启动"
    echo "  -c, --clean    清理并重新安装依赖"
    echo ""
    echo "环境变量:"
    echo "  NODE_ENV       运行环境 (development/production)"
    echo "  PORT           API服务端口 (默认: 3000)"
    echo "  LOG_LEVEL      日志级别 (default: info)"
    echo ""
    echo "示例:"
    echo "  $0              # 生产模式启动"
    echo "  $0 --dev        # 开发模式启动"
    echo "  $0 --test       # 运行测试后启动"
    echo "  $0 --build      # 仅编译代码"
}

# 清理函数
cleanup() {
    print_info "正在停止服务..."
    # 这里可以添加停止服务的逻辑
    exit 0
}

# 信号处理
trap cleanup SIGINT SIGTERM

# 解析命令行参数
BUILD_ONLY=false
CLEAN_INSTALL=false

while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        -d|--dev)
            NODE_ENV=development
            shift
            ;;
        -t|--test)
            RUN_TESTS=true
            shift
            ;;
        -b|--build)
            BUILD_ONLY=true
            shift
            ;;
        -c|--clean)
            CLEAN_INSTALL=true
            shift
            ;;
        *)
            print_error "未知选项: $1"
            show_help
            exit 1
            ;;
    esac
done

# 设置默认值
NODE_ENV=${NODE_ENV:-production}
PORT=${PORT:-3000}
LOG_LEVEL=${LOG_LEVEL:-info}

print_info "跨链路由系统启动脚本"
print_info "环境: $NODE_ENV"
print_info "端口: $PORT"
print_info "日志级别: $LOG_LEVEL"
echo ""

# 执行启动流程
main() {
    print_info "开始启动流程..."
    
    # 1. 检查环境
    check_node_version
    check_npm_version
    
    # 2. 清理并重新安装依赖（如果需要）
    if [ "$CLEAN_INSTALL" = true ]; then
        print_info "清理依赖..."
        rm -rf node_modules package-lock.json
    fi
    
    # 3. 安装依赖
    install_dependencies
    
    # 4. 创建日志目录
    create_logs_dir
    
    # 5. 编译项目
    build_project
    
    # 6. 运行测试（如果需要）
    if [ "$RUN_TESTS" = "true" ]; then
        run_tests
    fi
    
    # 7. 仅编译模式退出
    if [ "$BUILD_ONLY" = true ]; then
        print_success "编译完成，退出"
        exit 0
    fi
    
    # 8. 启动服务
    print_success "所有检查通过，启动服务..."
    echo ""
    echo "=================================="
    echo "🚀 跨链路由系统即将启动"
    echo "=================================="
    echo "API服务: http://localhost:$PORT"
    echo "管理界面: http://localhost:$((PORT + 1))"
    echo "=================================="
    echo ""
    
    start_services
}

# 运行主函数
main
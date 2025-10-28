#!/bin/bash

# X402 支付验证系统运行脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印彩色信息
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

# 检查 Node.js 版本
check_node_version() {
    if ! command -v node &> /dev/null; then
        print_error "Node.js 未安装，请先安装 Node.js 14+ 版本"
        exit 1
    fi

    NODE_VERSION=$(node -v | cut -d'v' -f2)
    MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'.' -f1)

    if [ "$MAJOR_VERSION" -lt 14 ]; then
        print_error "Node.js 版本过低，需要 14+ 版本，当前版本: $NODE_VERSION"
        exit 1
    fi

    print_success "Node.js 版本检查通过: $NODE_VERSION"
}

# 安装依赖
install_dependencies() {
    print_info "检查依赖..."
    
    if [ ! -f "package.json" ]; then
        print_error "未找到 package.json 文件"
        exit 1
    fi

    if [ ! -d "node_modules" ]; then
        print_info "安装依赖包..."
        npm install
        print_success "依赖安装完成"
    else
        print_info "依赖已存在，跳过安装"
    fi
}

# 构建项目
build_project() {
    print_info "构建项目..."
    
    if [ ! -f "tsconfig.json" ]; then
        print_error "未找到 tsconfig.json 文件"
        exit 1
    fi

    npm run build
    print_success "项目构建完成"
}

# 运行测试
run_tests() {
    print_info "运行测试..."
    
    if npm test; then
        print_success "所有测试通过"
    else
        print_error "测试失败"
        exit 1
    fi
}

# 运行示例
run_example() {
    local example_type=${1:-"basic"}
    
    print_info "运行示例: $example_type"
    
    case $example_type in
        "basic")
            print_info "运行基础验证示例..."
            ;;
        "multisig")
            print_info "运行多签名示例..."
            ;;
        "batch")
            print_info "运行批量验证示例..."
            ;;
        "deduplication")
            print_info "运行防重复示例..."
            ;;
        "timeout")
            print_info "运行超时处理示例..."
            ;;
        "all")
            print_info "运行所有示例..."
            ;;
        *)
            print_warning "未知的示例类型: $example_type"
            print_info "可用类型: basic, multisig, batch, deduplication, timeout, all"
            exit 1
            ;;
    esac

    npm run example:$example_type
    print_success "示例运行完成"
}

# 启动开发模式
start_dev() {
    print_info "启动开发模式..."
    npm run dev
}

# 启动生产模式
start_prod() {
    print_info "启动生产模式..."
    npm start
}

# 运行基准测试
run_benchmark() {
    print_info "运行基准测试..."
    npm run benchmark
}

# 清理构建文件
clean_build() {
    print_info "清理构建文件..."
    npm run clean
    print_success "清理完成"
}

# 显示帮助信息
show_help() {
    echo "X402 支付验证系统运行脚本"
    echo ""
    echo "用法: $0 [命令] [选项]"
    echo ""
    echo "命令:"
    echo "  setup       设置项目环境（检查版本、安装依赖、构建）"
    echo "  test        运行测试"
    echo "  example     运行示例 (basic|multisig|batch|deduplication|timeout|all)"
    echo "  dev         启动开发模式"
    echo "  start       启动生产模式"
    echo "  benchmark   运行基准测试"
    echo "  clean       清理构建文件"
    echo "  help        显示帮助信息"
    echo ""
    echo "示例:"
    echo "  $0 setup                    # 完整设置环境"
    echo "  $0 test                     # 运行测试"
    echo "  $0 example basic            # 运行基础示例"
    echo "  $0 example all              # 运行所有示例"
    echo "  $0 dev                      # 启动开发模式"
    echo ""
}

# 主函数
main() {
    local command=${1:-"help"}
    
    case $command in
        "setup")
            print_info "开始设置 X402 支付验证系统..."
            check_node_version
            install_dependencies
            build_project
            print_success "环境设置完成！"
            ;;
        "test")
            check_node_version
            install_dependencies
            build_project
            run_tests
            ;;
        "example")
            check_node_version
            install_dependencies
            build_project
            run_example $2
            ;;
        "dev")
            check_node_version
            install_dependencies
            start_dev
            ;;
        "start")
            check_node_version
            install_dependencies
            build_project
            start_prod
            ;;
        "benchmark")
            check_node_version
            install_dependencies
            build_project
            run_benchmark
            ;;
        "clean")
            clean_build
            ;;
        "help"|"--help"|"-h")
            show_help
            ;;
        *)
            print_error "未知命令: $command"
            echo ""
            show_help
            exit 1
            ;;
    esac
}

# 捕获中断信号
trap 'print_warning "脚本被中断"; exit 130' INT

# 运行主函数
main "$@"
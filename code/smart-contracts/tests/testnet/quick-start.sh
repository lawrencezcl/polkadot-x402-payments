#!/bin/bash

# 测试网智能合约测试套件快速启动脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印带颜色的消息
print_message() {
    echo -e "${2}${1}${NC}"
}

print_header() {
    echo
    print_message "================================================" "$BLUE"
    print_message "$1" "$BLUE"
    print_message "================================================" "$BLUE"
    echo
}

print_success() {
    print_message "✅ $1" "$GREEN"
}

print_warning() {
    print_message "⚠️  $1" "$YELLOW"
}

print_error() {
    print_message "❌ $1" "$RED"
}

# 检查依赖
check_dependencies() {
    print_header "检查依赖"
    
    # 检查 Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js 未安装，请先安装 Node.js >= 16.0.0"
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2)
    REQUIRED_VERSION="16.0.0"
    
    if ! node -e "process.exit(require('semver').gte('$NODE_VERSION', '$REQUIRED_VERSION'))" 2>/dev/null; then
        print_error "Node.js 版本过低 ($NODE_VERSION)，需要 >= $REQUIRED_VERSION"
        exit 1
    fi
    
    print_success "Node.js 版本: $NODE_VERSION"
    
    # 检查 npm
    if ! command -v npm &> /dev/null; then
        print_error "npm 未安装"
        exit 1
    fi
    
    NPM_VERSION=$(npm --version)
    print_success "npm 版本: $NPM_VERSION"
    
    # 检查 TypeScript
    if ! command -v tsc &> /dev/null; then
        print_warning "TypeScript 未全局安装，将使用本地版本"
    else
        print_success "TypeScript 已安装"
    fi
}

# 安装依赖
install_dependencies() {
    print_header "安装依赖"
    
    if [ ! -f "package.json" ]; then
        print_error "未找到 package.json 文件"
        exit 1
    fi
    
    print_message "正在安装 npm 依赖..." "$BLUE"
    npm install
    
    print_success "依赖安装完成"
}

# 构建项目
build_project() {
    print_header "构建项目"
    
    if [ -f "tsconfig.json" ]; then
        print_message "正在编译 TypeScript..." "$BLUE"
        npx tsc --noEmit
        
        if [ $? -eq 0 ]; then
            print_success "TypeScript 编译成功"
        else
            print_warning "TypeScript 编译有警告，但可以继续"
        fi
    else
        print_warning "未找到 tsconfig.json，跳过编译检查"
    fi
}

# 验证配置
validate_config() {
    print_header "验证配置"
    
    if [ ! -f "testnet-config.ts" ]; then
        print_error "未找到 testnet-config.ts 配置文件"
        exit 1
    fi
    
    print_message "验证配置文件..." "$BLUE"
    
    # 简单的配置检查
    if grep -q "westend" testnet-config.ts; then
        print_success "找到 Westend 网络配置"
    else
        print_warning "未找到 Westend 网络配置"
    fi
    
    if grep -q "rococo" testnet-config.ts; then
        print_success "找到 Rococo 网络配置"
    else
        print_warning "未找到 Rococo 网络配置"
    fi
}

# 运行测试
run_tests() {
    local test_type="$1"
    
    print_header "运行测试"
    
    case "$test_type" in
        "basic")
            print_message "运行基本功能测试..." "$BLUE"
            npm run testnet:basic
            ;;
        "cross-network")
            print_message "运行跨网络交互测试..." "$BLUE"
            npm run testnet:cross-network
            ;;
        "security")
            print_message "运行安全性测试..." "$BLUE"
            npm run testnet:security
            ;;
        "performance")
            print_message "运行性能测试..." "$BLUE"
            npm run testnet:performance
            ;;
        "all")
            print_message "运行所有测试..." "$BLUE"
            npm run testnet
            ;;
        "report")
            print_message "生成测试报告..." "$BLUE"
            npm run testnet:report
            ;;
        *)
            print_error "未知的测试类型: $test_type"
            print_message "可用选项: basic, cross-network, security, performance, all, report" "$YELLOW"
            exit 1
            ;;
    esac
}

# 显示帮助信息
show_help() {
    print_header "测试网智能合约测试套件"
    
    print_message "用法:" "$BLUE"
    echo "  $0 [选项]"
    echo
    print_message "选项:" "$BLUE"
    echo "  setup          - 设置环境和依赖"
    echo "  basic          - 运行基本功能测试"
    echo "  cross-network  - 运行跨网络交互测试"
    echo "  security       - 运行安全性测试"
    echo "  performance    - 运行性能测试"
    echo "  all            - 运行所有测试"
    echo "  report         - 生成测试报告"
    echo "  config         - 显示配置信息"
    echo "  help           - 显示此帮助信息"
    echo
    print_message "示例:" "$BLUE"
    echo "  $0 setup              # 首次设置"
    echo "  $0 all                # 运行所有测试"
    echo "  $0 basic              # 只运行基本功能测试"
    echo "  $0 report             # 生成测试报告"
    echo
    print_message "环境变量:" "$BLUE"
    echo "  TESTNET_NETWORK       - 指定测试网络"
    echo "  TESTNET_ENDPOINT      - 网络端点"
    echo "  TESTNET_DEBUG_MODE    - 调试模式"
    echo
}

# 显示配置信息
show_config() {
    print_header "配置信息"
    
    if [ -f "testnet-config.ts" ]; then
        print_message "配置文件: testnet-config.ts" "$GREEN"
        
        # 显示网络配置
        if grep -q "westend" testnet-config.ts; then
            print_success "Westend 测试网: 已配置"
        fi
        
        if grep -q "rococo" testnet-config.ts; then
            print_success "Rococo 测试网: 已配置"
        fi
        
        # 显示合约配置
        if grep -q "x402Payment" testnet-config.ts; then
            print_success "X402 Payment 合约: 已配置"
        fi
        
        if grep -q "x402PaymentV2" testnet-config.ts; then
            print_success "X402 Payment V2 合约: 已配置"
        fi
    else
        print_error "未找到配置文件"
    fi
    
    echo
    print_message "当前环境:" "$BLUE"
    echo "Node.js: $(node --version 2>/dev/null || echo '未安装')"
    echo "npm: $(npm --version 2>/dev/null || echo '未安装')"
    echo "工作目录: $(pwd)"
    echo "时间: $(date)"
}

# 主函数
main() {
    local command="${1:-help}"
    
    case "$command" in
        "setup")
            check_dependencies
            install_dependencies
            build_project
            validate_config
            print_success "环境设置完成！"
            print_message "现在可以运行: $0 all" "$GREEN"
            ;;
        "basic"|"cross-network"|"security"|"performance"|"all"|"report")
            check_dependencies
            run_tests "$command"
            ;;
        "config")
            show_config
            ;;
        "help"|"-h"|"--help")
            show_help
            ;;
        *)
            print_error "未知命令: $command"
            show_help
            exit 1
            ;;
    esac
}

# 检查是否在正确的目录
if [ ! -f "package.json" ] || [ ! -d "testnet" ]; then
    print_error "请在测试网测试套件根目录运行此脚本"
    print_message "正确目录应该包含:" "$YELLOW"
    echo "  - package.json"
    echo "  - testnet/ 目录"
    echo "  - testnet-config.ts"
    exit 1
fi

# 运行主函数
main "$@"
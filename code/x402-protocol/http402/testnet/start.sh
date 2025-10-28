#!/bin/bash

# HTTP 402 测试套件启动脚本

set -e

echo "🚀 HTTP 402 Payment Required 测试套件"
echo "======================================"

# 检查Node.js版本
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未找到Node.js，请先安装Node.js"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 14 ]; then
    echo "❌ 错误: Node.js版本过低，需要14.0.0或更高版本"
    exit 1
fi

echo "✅ Node.js版本检查通过: $(node -v)"

# 检查npm
if ! command -v npm &> /dev/null; then
    echo "❌ 错误: 未找到npm"
    exit 1
fi

echo "✅ npm版本: $(npm -v)"

# 安装依赖
echo ""
echo "📦 安装依赖..."
npm install

# 创建必要的目录
echo ""
echo "📁 创建目录..."
mkdir -p logs
mkdir -p reports
mkdir -p temp

# 设置权限
chmod +x index.js

# 显示帮助信息
show_help() {
    echo ""
    echo "使用方法:"
    echo "  ./start.sh [选项]"
    echo ""
    echo "选项:"
    echo "  full       运行完整测试套件（默认）"
    echo "  quick      运行快速测试"
    echo "  validation 运行验证工具"
    echo "  demo       运行演示程序"
    echo "  help       显示此帮助信息"
    echo ""
    echo "示例:"
    echo "  ./start.sh full"
    echo "  ./start.sh quick"
    echo "  ./start.sh validation"
    echo ""
}

# 解析命令行参数
case "${1:-full}" in
    "full")
        echo ""
        echo "🧪 运行完整测试套件..."
        node index.js full
        ;;
    "quick")
        echo ""
        echo "⚡ 运行快速测试..."
        node index.js quick
        ;;
    "validation")
        echo ""
        echo "🔍 运行验证工具..."
        node index.js validation
        ;;
    "demo")
        echo ""
        echo "🎬 运行演示程序..."
        node demo.js
        ;;
    "help"|"-h"|"--help")
        show_help
        ;;
    *)
        echo "❌ 未知选项: $1"
        show_help
        exit 1
        ;;
esac

echo ""
echo "✅ 脚本执行完成"
echo "📊 查看报告: ls -la reports/"
echo "📋 查看日志: ls -la logs/"
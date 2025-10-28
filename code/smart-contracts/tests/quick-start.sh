#!/bin/bash

# Ink!智能合约测试套件快速启动脚本

set -e

echo "🚀 Ink!智能合约测试套件快速启动"
echo "=================================="

# 检查Node.js版本
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未找到Node.js，请先安装Node.js 16+版本"
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "❌ 错误: Node.js版本过低，需要16+版本，当前版本: $(node --version)"
    exit 1
fi

echo "✅ Node.js版本检查通过: $(node --version)"

# 检查npm
if ! command -v npm &> /dev/null; then
    echo "❌ 错误: 未找到npm"
    exit 1
fi

echo "✅ npm版本: $(npm --version)"

# 安装依赖
echo ""
echo "📦 安装测试依赖..."
if [ -f "package.json" ]; then
    npm install
    echo "✅ 依赖安装完成"
else
    echo "❌ 错误: 未找到package.json文件"
    exit 1
fi

# 编译TypeScript
echo ""
echo "🔧 编译TypeScript..."
npm run build
echo "✅ 编译完成"

# 验证配置
echo ""
echo "⚙️ 验证测试配置..."
if [ -f "test-config.ts" ]; then
    npm run validate-config || echo "⚠️ 配置验证警告，请检查配置"
else
    echo "⚠️ 未找到配置文件，将使用默认配置"
fi

# 运行测试
echo ""
echo "🧪 开始运行测试套件..."
echo "选择测试类型:"
echo "1. 运行所有测试 (推荐)"
echo "2. 仅运行基本功能测试"
echo "3. 仅运行多签名和超时测试"
echo "4. 仅运行跨链支付测试"
echo "5. 仅运行性能测试"
echo "6. 交互式测试选择"

read -p "请输入选择 (1-6): " choice

case $choice in
    1)
        echo "🚀 运行所有测试..."
        npm run test:all
        ;;
    2)
        echo "🔧 运行基本功能测试..."
        npm run test:basic
        ;;
    3)
        echo "🔐 运行多签名和超时测试..."
        npm run test:multisig
        ;;
    4)
        echo "🌉 运行跨链支付测试..."
        npm run test:crosschain
        ;;
    5)
        echo "⚡ 运行性能测试..."
        npm run test:performance
        ;;
    6)
        echo "📋 可用的测试套件:"
        echo "1. 基本功能测试"
        echo "2. 多签名和超时功能测试"
        echo "3. 跨链支付功能测试"
        echo "4. 性能分析和压力测试"
        echo ""
        read -p "请输入要运行的测试编号 (1-4, 多个编号用逗号分隔): " tests
        
        IFS=',' read -ra TEST_ARRAY <<< "$tests"
        for test in "${TEST_ARRAY[@]}"; do
            case $test in
                1) npm run test:basic ;;
                2) npm run test:multisig ;;
                3) npm run test:crosschain ;;
                4) npm run test:performance ;;
                *) echo "⚠️ 未知测试编号: $test" ;;
            esac
        done
        ;;
    *)
        echo "❌ 无效选择"
        exit 1
        ;;
esac

echo ""
echo "🎉 测试完成!"
echo ""
echo "📊 查看测试报告:"
echo "- 控制台输出包含详细结果"
echo "- JSON报告: test-report-$(date +%Y-%m-%d).json"
echo "- 查看总结: cat TEST_REPORT_SUMMARY.md"
echo ""
echo "🔧 常用命令:"
echo "- 重新运行测试: npm run test:all"
echo "- 调试模式: npm run test:debug"
echo "- 监视模式: npm run test:watch"
echo "- 代码检查: npm run lint"
echo ""
echo "📖 更多信息请查看 README.md"
#!/bin/bash

# 波卡网络测试系统演示脚本

echo "🚀 波卡网络连接测试系统演示"
echo "=================================="
echo ""

# 检查Node.js环境
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未找到Node.js，请先安装Node.js"
    exit 1
fi

echo "✅ Node.js版本: $(node --version)"

# 检查npm
if ! command -v npm &> /dev/null; then
    echo "❌ 错误: 未找到npm"
    exit 1
fi

echo "✅ npm版本: $(npm --version)"
echo ""

# 进入项目目录
cd "$(dirname "$0")/.."

# 检查项目依赖
if [ ! -d "node_modules" ]; then
    echo "📦 安装项目依赖..."
    npm install
    echo "✅ 依赖安装完成"
    echo ""
fi

# 构建项目
echo "🔨 构建项目..."
npm run build
echo "✅ 项目构建完成"
echo ""

# 显示可用命令
echo "📋 可用的测试命令:"
echo "  npm run test:quick        - 快速测试"
echo "  npm run test:dev          - 开发环境测试"
echo "  npm run test:full         - 完整测试"
echo "  npm run test:prod         - 生产环境测试"
echo "  npm run test:network      - 网络测试"
echo "  npm run test:performance  - 性能测试"
echo "  npm run test:examples     - 运行示例"
echo "  npm run test:help         - 显示帮助"
echo ""

# 运行快速测试演示
echo "🎯 运行快速测试演示..."
echo "=================================="
echo ""

# 设置演示超时
export TEST_TIMEOUT=20000
export TEST_NETWORKS=polkadot,westend

# 运行快速测试
npm run test:quick

echo ""
echo "🎉 演示完成！"
echo ""
echo "💡 提示:"
echo "  - 查看 'tests/README.md' 了解更多使用方法"
echo "  - 查看 'tests/TESTING_REPORT.md' 了解详细功能"
echo "  - 运行 'npm run test:help' 查看所有选项"
echo ""
echo "📊 测试报告位置: tests/reports/"
echo ""

# 显示最近的报告文件
if [ -d "tests/reports" ] && [ "$(ls -A tests/reports)" ]; then
    echo "📄 最近的测试报告:"
    ls -t tests/reports/ | head -5 | while read file; do
        echo "  - tests/reports/$file"
    done
    echo ""
fi

echo "🔗 相关链接:"
echo "  - 项目文档: README.md"
echo "  - 测试文档: tests/README.md"
echo "  - API文档: src/"
echo ""
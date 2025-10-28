#!/bin/bash

# 跨链资产转移测试系统启动脚本

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TESTNET_DIR="$SCRIPT_DIR"

echo "🚀 跨链资产转移测试系统"
echo "================================"
echo ""

# 检查Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js 未安装，请先安装 Node.js 16+ 版本"
    exit 1
fi

# 检查npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm 未安装，请先安装 npm"
    exit 1
fi

echo "✅ 环境检查通过"

# 进入测试目录
cd "$TESTNET_DIR"

# 安装依赖
echo ""
echo "📦 安装依赖..."
npm install --silent

# 编译TypeScript
echo "🔨 编译TypeScript..."
npm run build

echo ""
echo "🎯 快速开始选项:"
echo "1. 运行所有测试"
echo "2. 运行示例"
echo "3. 生成测试数据"
echo "4. 查看监控"
echo "5. 退出"
echo ""

read -p "请选择 (1-5): " choice

case $choice in
    1)
        echo ""
        echo "🧪 运行所有测试..."
        npm run test:all
        ;;
    2)
        echo ""
        echo "📚 运行示例..."
        npx ts-node examples/usage-examples.ts
        ;;
    3)
        echo ""
        echo "📊 生成测试数据..."
        npx ts-node data/test-data-generator.ts
        ;;
    4)
        echo ""
        echo "📈 启动监控..."
        npx ts-node monitoring/transfer-state-manager.ts
        ;;
    5)
        echo ""
        echo "👋 再见！"
        exit 0
        ;;
    *)
        echo ""
        echo "❌ 无效选择"
        exit 1
        ;;
esac

echo ""
echo "✅ 操作完成！"
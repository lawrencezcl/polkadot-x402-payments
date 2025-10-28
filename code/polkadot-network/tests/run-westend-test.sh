#!/bin/bash

# Westend测试网连接测试快速启动脚本

echo "🚀 Westend测试网连接测试启动脚本"
echo "=================================="

# 检查Node.js环境
if ! command -v node &> /dev/null; then
    echo "❌ Node.js未安装，请先安装Node.js"
    exit 1
fi

# 检查npm/yarn
if ! command -v npm &> /dev/null && ! command -v yarn &> /dev/null; then
    echo "❌ 未找到npm或yarn包管理器"
    exit 1
fi

# 切换到项目目录
cd "$(dirname "$0")"

# 检查package.json是否存在
if [ ! -f "package.json" ]; then
    echo "❌ 未找到package.json文件"
    exit 1
fi

# 安装依赖（如果node_modules不存在）
if [ ! -d "node_modules" ]; then
    echo "📦 安装依赖包..."
    if command -v yarn &> /dev/null; then
        yarn install
    else
        npm install
    fi
fi

# 编译TypeScript
echo "🔨 编译TypeScript文件..."
if command -v yarn &> /dev/null; then
    yarn build
else
    npm run build
fi

# 运行测试
echo "🧪 运行Westend连接测试..."
if command -v yarn &> /dev/null; then
    yarn test:westend
else
    npm run test:westend
fi

echo "✅ 测试完成！"
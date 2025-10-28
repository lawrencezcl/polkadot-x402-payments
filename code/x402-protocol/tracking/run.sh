#!/bin/bash

# X402支付状态追踪系统启动脚本

echo "🚀 启动X402支付状态追踪系统..."

# 检查Node.js版本
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未找到Node.js，请先安装Node.js"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "❌ 错误: Node.js版本过低，需要16.0.0或更高版本"
    exit 1
fi

echo "✅ Node.js版本检查通过: $(node -v)"

# 安装依赖
if [ ! -d "node_modules" ]; then
    echo "📦 安装依赖包..."
    npm install
fi

# 编译TypeScript
echo "🔨 编译TypeScript..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ 编译失败"
    exit 1
fi

echo "✅ 编译完成"

# 运行示例
echo "🎯 运行示例..."
echo ""
echo "API服务器: http://localhost:3000"
echo "WebSocket: ws://localhost:8080/ws"
echo ""
echo "按 Ctrl+C 停止服务"
echo ""

npm run start
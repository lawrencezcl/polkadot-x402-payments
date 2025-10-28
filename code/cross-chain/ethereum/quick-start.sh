#!/bin/bash

# 以太坊桥接功能快速启动脚本

echo "🚀 以太坊桥接功能快速启动"
echo "================================"

# 检查Node.js版本
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未找到Node.js，请先安装Node.js"
    exit 1
fi

NODE_VERSION=$(node --version)
echo "✅ Node.js版本: $NODE_VERSION"

# 检查npm版本
if ! command -v npm &> /dev/null; then
    echo "❌ 错误: 未找到npm，请先安装npm"
    exit 1
fi

NPM_VERSION=$(npm --version)
echo "✅ npm版本: $NPM_VERSION"

# 安装依赖
echo ""
echo "📦 安装依赖..."
if npm install; then
    echo "✅ 依赖安装成功"
else
    echo "❌ 依赖安装失败"
    exit 1
fi

# 检查环境变量文件
echo ""
echo "🔧 检查配置..."
if [ ! -f ".env" ]; then
    echo "⚠️  未找到.env文件，正在从.env.example复制..."
    cp .env.example .env
    echo "✅ 已创建.env文件，请根据需要修改配置"
else
    echo "✅ 找到.env配置文件"
fi

# 构建项目
echo ""
echo "🔨 构建项目..."
if npm run build; then
    echo "✅ 项目构建成功"
else
    echo "❌ 项目构建失败"
    exit 1
fi

# 运行测试
echo ""
echo "🧪 运行测试..."
if npm test; then
    echo "✅ 所有测试通过"
else
    echo "⚠️  部分测试失败，但可以继续使用"
fi

# 创建日志目录
echo ""
echo "📁 创建日志目录..."
mkdir -p logs
echo "✅ 日志目录已创建"

# 显示使用说明
echo ""
echo "🎉 启动完成！"
echo "================================"
echo ""
echo "使用方法:"
echo ""
echo "1. 运行示例:"
echo "   npm run dev"
echo ""
echo "2. 查看文档:"
echo "   cat README.md"
echo ""
echo "3. 配置环境变量:"
echo "   编辑 .env 文件"
echo ""
echo "4. 运行测试:"
echo "   npm test"
echo ""
echo "5. 代码检查:"
echo "   npm run lint"
echo ""
echo "主要功能:"
echo "• Web3集成和合约交互"
echo "• ETH/DOT跨链桥接"
echo "• 资产锁定/解锁机制"
echo "• 交易验证系统"
echo "• 网络监控和告警"
echo ""
echo "📚 更多信息请查看 README.md 文件"
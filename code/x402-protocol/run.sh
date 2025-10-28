#!/bin/bash

# X402协议运行脚本

set -e

echo "🚀 X402协议核心实现"
echo "===================="

# 检查Node.js版本
if ! command -v node &> /dev/null; then
    echo "❌ Node.js未安装，请先安装Node.js 16+版本"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "❌ Node.js版本过低，需要16+版本，当前版本: $(node -v)"
    exit 1
fi

echo "✅ Node.js版本检查通过: $(node -v)"

# 安装依赖
echo ""
echo "📦 安装依赖..."
if command -v npm &> /dev/null; then
    npm install
elif command -v yarn &> /dev/null; then
    yarn install
else
    echo "❌ 未找到npm或yarn，请安装npm或yarn"
    exit 1
fi

# 构建项目
echo ""
echo "🔨 构建项目..."
npm run build

# 运行测试
echo ""
echo "🧪 运行测试..."
npm run test

echo ""
echo "✅ 所有测试通过！"

# 询问是否运行示例
echo ""
read -p "是否运行Express示例服务器？(y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "🌐 启动Express示例服务器..."
    echo "服务器将在 http://localhost:3000 启动"
    echo ""
    echo "可用端点:"
    echo "  GET  /health                    - 健康检查"
    echo "  GET  /api/public/data           - 公共数据（无需支付）"
    echo "  GET  /api/premium/data          - 高级数据（需要支付）"
    echo "  POST /api/ai/generate           - AI生成（需要支付）"
    echo "  POST /api/manual-payment        - 手动支付处理"
    echo "  GET  /api/payment/status/:id    - 支付状态查询"
    echo "  POST /api/delayed-payment       - 延迟支付"
    echo "  POST /api/batch-settlement      - 批量结算"
    echo ""
    echo "按 Ctrl+C 停止服务器"
    echo ""
    
    npm run example
fi

echo ""
echo "🎉 X402协议演示完成！"
echo ""
echo "📚 更多信息:"
echo "  - 文档: https://docs.x402.org"
echo "  - GitHub: https://github.com/your-org/x402-protocol"
echo "  - 示例: ./examples/express-example.ts"
echo "  - 测试: ./tests/test-x402.ts"
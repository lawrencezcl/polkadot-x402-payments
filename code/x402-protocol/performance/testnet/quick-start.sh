#!/bin/bash

# X402协议性能测试系统快速启动脚本

echo "=== X402协议性能测试系统 ==="
echo "正在启动性能测试系统..."

# 检查Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未找到Node.js，请先安装Node.js 16+"
    exit 1
fi

# 检查npm
if ! command -v npm &> /dev/null; then
    echo "❌ 错误: 未找到npm，请先安装npm"
    exit 1
fi

echo "✅ Node.js版本: $(node --version)"
echo "✅ npm版本: $(npm --version)"

# 安装依赖
echo ""
echo "📦 安装依赖..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ 依赖安装失败"
    exit 1
fi

# 编译TypeScript
echo ""
echo "🔨 编译TypeScript..."
npm run build

if [ $? -ne 0 ]; then
    echo "❌ 编译失败"
    exit 1
fi

# 创建报告目录
mkdir -p reports

echo ""
echo "🚀 系统准备完成！"
echo ""
echo "可用的测试命令:"
echo "  npm run test        - 快速性能测试 (1分钟)"
echo "  npm run test:full   - 完整测试套件 (5-10分钟)"
echo "  npm run test:stress - 压力测试 (10-15分钟)"
echo "  npm run benchmark   - 基准测试"
echo "  npm run concurrent  - 并发测试"
echo "  npm run monitor     - 实时监控"
echo ""
echo "或者使用便捷脚本:"
echo "  ./tools/run-tests.sh quick"
echo "  ./tools/run-tests.sh full"
echo "  ./tools/run-tests.sh stress"
echo ""

# 询问是否立即运行测试
read -p "是否立即运行快速性能测试? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🚀 开始运行快速性能测试..."
    npm run test
else
    echo "💡 提示: 稍后可使用上述命令运行测试"
fi

echo ""
echo "✨ X402协议性能测试系统已准备就绪！"
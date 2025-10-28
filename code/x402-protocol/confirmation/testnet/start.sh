#!/bin/bash

# X402 协议支付确认机制启动脚本

echo "=== X402 协议支付确认机制 ==="
echo "正在启动测试环境..."

# 检查 Node.js 版本
if ! command -v node &> /dev/null; then
    echo "错误: 未找到 Node.js，请先安装 Node.js"
    exit 1
fi

NODE_VERSION=$(node --version)
echo "Node.js 版本: $NODE_VERSION"

# 检查 npm
if ! command -v npm &> /dev/null; then
    echo "错误: 未找到 npm"
    exit 1
fi

# 安装依赖
echo "正在安装依赖..."
npm install

# 编译 TypeScript
echo "正在编译 TypeScript..."
npm run build

if [ $? -ne 0 ]; then
    echo "编译失败，请检查代码错误"
    exit 1
fi

# 运行测试
echo "正在运行测试..."
npm test

if [ $? -eq 0 ]; then
    echo "✓ 所有测试通过"
else
    echo "✗ 测试失败"
    exit 1
fi

# 运行基本示例
echo "正在运行基本使用示例..."
npm run example:basic

if [ $? -eq 0 ]; then
    echo "✓ 基本示例运行成功"
else
    echo "✗ 基本示例运行失败"
    exit 1
fi

echo ""
echo "=== 启动完成 ==="
echo "您现在可以："
echo "1. 运行高级示例: npm run example:advanced"
echo "2. 启动开发模式: npm run dev"
echo "3. 查看测试覆盖率: npm run test:coverage"
echo ""
echo "更多信息请查看 README.md 文件"
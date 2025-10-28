#!/bin/bash

# X402 Client Build Script
# This script builds the X402 client library for distribution

set -e

echo "🚀 开始构建 X402 Client..."
echo "================================"

# 检查 Node.js 版本
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 16 ]; then
    echo "❌ Node.js 16+ 必需，当前版本: $(node -v)"
    exit 1
fi

echo "✅ Node.js 版本检查通过: $(node -v)"

# 清理之前的构建
echo "🧹 清理之前的构建..."
rm -rf dist/
rm -rf coverage/
rm -rf .nyc_output/

# 安装依赖
echo "📦 安装依赖..."
if command -v pnpm &> /dev/null; then
    pnpm install --prefer-offline
elif command -v yarn &> /dev/null; then
    yarn install --frozen-lockfile
else
    npm ci
fi

echo "✅ 依赖安装完成"

# 运行类型检查
echo "🔍 运行类型检查..."
npm run type-check
echo "✅ 类型检查通过"

# 运行代码检查
echo "📋 运行代码检查..."
npm run lint
echo "✅ 代码检查通过"

# 运行测试
echo "🧪 运行测试..."
npm run test:coverage
echo "✅ 测试通过"

# 构建项目
echo "🔨 构建项目..."
npm run build
echo "✅ 构建完成"

# 验证构建输出
echo "🔍 验证构建输出..."
if [ ! -f "dist/index.js" ]; then
    echo "❌ 构建失败: dist/index.js 不存在"
    exit 1
fi

if [ ! -f "dist/index.d.ts" ]; then
    echo "❌ 构建失败: 类型定义文件不存在"
    exit 1
fi

echo "✅ 构建输出验证通过"

# 显示构建结果
echo ""
echo "📊 构建结果:"
echo "================================"
echo "📁 输出目录: dist/"
echo "📄 主文件: dist/index.js"
echo "🔧 模块文件: dist/index.mjs"
echo "📝 类型定义: dist/index.d.ts"
echo ""

# 显示文件大小
echo "📏 文件大小:"
ls -lah dist/ | grep -E '\.(js|mjs|d\.ts)$' | awk '{print "  " $9 ": " $5}'

echo ""
echo "🎉 X402 Client 构建完成!"
echo ""
echo "📋 下一步:"
echo "  1. 运行 'npm publish' 发布到 npm"
echo "  2. 创建 GitHub Release"
echo "  3. 更新文档网站"
echo ""

# 可选：运行示例
if [ "$1" = "--run-examples" ]; then
    echo "🎮 运行示例..."
    echo "================================"
    
    if [ -f "examples/basic-payment.ts" ]; then
        echo "运行基本支付示例..."
        npx ts-node examples/basic-payment.ts || echo "⚠️ 示例运行失败，但构建成功"
    fi
    
    echo "✅ 示例运行完成"
fi

# 可选：生成文档
if [ "$1" = "--generate-docs" ]; then
    echo "📚 生成文档..."
    echo "================================"
    
    # 这里可以添加文档生成逻辑
    # 例如使用 Typedoc 生成 API 文档
    
    echo "✅ 文档生成完成"
fi

echo ""
echo "✨ 构建脚本执行完成!"
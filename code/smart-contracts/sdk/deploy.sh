#!/bin/bash

# X402智能合约SDK部署脚本

set -e

echo "🚀 开始部署X402智能合约SDK..."

# 检查Node.js版本
node_version=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$node_version" -lt 16 ]; then
    echo "❌ Node.js版本需要>=16.0.0，当前版本: $(node --version)"
    exit 1
fi

echo "✅ Node.js版本检查通过: $(node --version)"

# 清理之前的构建
echo "🧹 清理之前的构建..."
rm -rf dist/
rm -rf coverage/
rm -rf docs/

# 安装依赖
echo "📦 安装依赖..."
npm ci --silent

# 运行代码检查
echo "🔍 运行代码检查..."
npm run lint

# 运行测试
echo "🧪 运行测试..."
npm test -- --coverage --silent

# 构建项目
echo "🏗️  构建项目..."
npm run build

# 检查构建输出
if [ ! -d "dist" ]; then
    echo "❌ 构建失败：dist目录不存在"
    exit 1
fi

echo "✅ 构建成功"

# 运行示例代码
echo "📋 运行示例代码..."
if npm run example; then
    echo "✅ 示例代码运行成功"
else
    echo "⚠️  示例代码运行失败（可能是网络问题）"
fi

# 生成文档
echo "📚 生成文档..."
npm run docs

# 显示构建信息
echo "📊 构建信息："
echo "  - 源码文件: $(find src -name "*.ts" | wc -l)个"
echo "  - 测试文件: $(find tests -name "*.ts" | wc -l)个"
echo "  - 示例文件: $(find examples -name "*.ts" | wc -l)个"
echo "  - 构建文件: $(find dist -name "*.js" | wc -l)个"
echo "  - 类型定义: $(find dist -name "*.d.ts" | wc -l)个"

# 显示测试覆盖率
if [ -f "coverage/lcov.info" ]; then
    echo "📈 测试覆盖率:"
    npm test -- --coverage --silent 2>/dev/null | grep -E "(Lines|Functions|Branches|Stmts)" || true
fi

echo ""
echo "🎉 部署完成！"
echo ""
echo "📁 输出文件："
echo "  - dist/          - 构建输出目录"
echo "  - coverage/      - 测试覆盖率报告"
echo "  - docs/          - API文档"
echo ""
echo "📋 下一步："
echo "  1. 检查构建输出"
echo "  2. 运行集成测试"
echo "  3. 发布到npm（如果需要）"
echo ""

# 可选：发布到npm
if [ "$1" = "--publish" ]; then
    echo "📤 发布到npm..."
    if npm publish; then
        echo "✅ 发布成功"
    else
        echo "❌ 发布失败"
        exit 1
    fi
fi

echo "🚀 部署脚本执行完成"
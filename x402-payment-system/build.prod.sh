#!/bin/bash

# X402 Payment System - 生产环境构建脚本
# Production Build Script for X402 Payment System

set -e

echo "🚀 开始生产环境构建..."

# 设置环境变量
export BUILD_MODE=prod
export NODE_ENV=production

# 清理之前的构建产物
echo "🧹 清理构建目录..."
rm -rf dist
rm -rf node_modules/.vite
rm -rf node_modules/.vite-temp

# 安装依赖
echo "📦 安装依赖..."
pnpm install --prefer-offline --frozen-lockfile

# 类型检查
echo "🔍 TypeScript 类型检查..."
npx tsc --noEmit

# ESLint 检查
echo "📋 ESLint 代码检查..."
npx eslint src --ext .ts,.tsx --max-warnings 0

# 构建应用
echo "🏗️ 构建生产版本..."
BUILD_MODE=prod vite build

# 分析构建结果
echo "📊 构建结果分析..."
if [ -d "dist" ]; then
    echo "✅ 构建成功！"
    echo "📁 构建产物大小："
    du -sh dist
    
    echo "📁 文件详情："
    find dist -type f -exec ls -lh {} \; | awk '{print $5, $9}' | sort -k1,1hr
    
    echo "🎯 静态资源优化："
    echo "  - JavaScript 文件数量: $(find dist -name "*.js" | wc -l)"
    echo "  - CSS 文件数量: $(find dist -name "*.css" | wc -l)"
    echo "  - 图片和其他资源: $(find dist -type f ! -name "*.js" ! -name "*.css" ! -name "*.html" | wc -l)"
else
    echo "❌ 构建失败！"
    exit 1
fi

# 生成构建报告
echo "📝 生成构建报告..."
cat > dist/build-report.json << EOF
{
  "buildTime": "$(date -Iseconds)",
  "buildMode": "production",
  "version": "$(node -p "require('./package.json').version")",
  "nodeVersion": "$(node --version)",
  "pnpmVersion": "$(pnpm --version)",
  "bundleStats": {
    "totalSize": "$(du -sh dist | cut -f1)",
    "jsFiles": $(find dist -name "*.js" | wc -l),
    "cssFiles": $(find dist -name "*.css" | wc -l),
    "otherAssets": $(find dist -type f ! -name "*.js" ! -name "*.css" ! -name "*.html" | wc -l)
  }
}
EOF

echo "🎉 生产环境构建完成！"
echo "📦 构建产物位于: ./dist"
echo "📊 构建报告: ./dist/build-report.json"
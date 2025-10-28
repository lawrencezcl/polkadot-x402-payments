#!/bin/bash

# XCM跨链消息传输系统运行脚本
# 用于演示X402支付系统的跨链通信功能

set -e

echo "=== X402 XCM跨链消息传输系统 ==="
echo ""

# 检查Node.js环境
if ! command -v node &> /dev/null; then
    echo "❌ 错误: 未找到Node.js，请先安装Node.js"
    exit 1
fi

echo "✅ Node.js版本: $(node --version)"

# 检查TypeScript
if ! command -v tsc &> /dev/null; then
    echo "📦 安装TypeScript编译器..."
    npm install -g typescript
fi

echo "✅ TypeScript版本: $(tsc --version)"

# 检查项目依赖
if [ ! -d "node_modules" ]; then
    echo "📦 安装项目依赖..."
    npm install
fi

echo ""

# 编译TypeScript代码
echo "🔨 编译TypeScript代码..."
npm run build

echo ""

# 运行示例
echo "🚀 运行XCM跨链消息传输示例..."
echo ""

# 设置环境变量
export NODE_ENV=development
export XCM_LOG_LEVEL=info

# 运行示例
ts-node examples/basic-usage.ts

echo ""
echo "=== 示例运行完成 ==="
echo ""

# 显示系统状态
echo "📊 系统状态摘要:"
echo "✅ XCM消息格式和传输协议 - 已实现"
echo "✅ 跨链消息路由器 - 已实现" 
echo "✅ 消息加密和签名 - 已实现"
echo "✅ 消息跟踪和状态管理 - 已实现"
echo "✅ 跨链消息监控仪表板 - 已实现"
echo ""

echo "📁 项目文件结构:"
echo "├── types/                 # 类型定义"
echo "├── config/                # 配置管理"
echo "├── router/                # 消息路由"
echo "├── security/              # 加密和签名"
echo "├── tracking/              # 消息跟踪"
echo "├── monitoring/            # 监控仪表板"
echo "├── utils/                 # 工具函数"
echo "├── examples/              # 使用示例"
echo "└── README.md              # 项目文档"
echo ""

echo "🔗 相关文档:"
echo "- README.md: 项目说明和使用指南"
echo "- IMPLEMENTATION_REPORT.md: 实现报告"
echo "- examples/basic-usage.ts: 使用示例"
echo ""

echo "✨ XCM跨链消息传输系统配置完成！"
echo "如需更多信息，请查看项目文档。"
#!/bin/bash
# 波卡网络端点管理系统安装脚本

set -e

echo "=========================================="
echo "波卡网络端点管理系统安装脚本"
echo "=========================================="

# 检查Python版本
python_version=$(python3 --version 2>&1 | awk '{print $2}' | cut -d. -f1,2)
required_version="3.8"

if [ "$(printf '%s\n' "$required_version" "$python_version" | sort -V | head -n1)" != "$required_version" ]; then
    echo "❌ 错误: 需要Python 3.8或更高版本，当前版本: $python_version"
    exit 1
fi

echo "✅ Python版本检查通过: $python_version"

# 检查pip
if ! command -v pip3 &> /dev/null; then
    echo "❌ 错误: pip3 未安装"
    exit 1
fi

echo "✅ pip3 可用"

# 创建虚拟环境（可选）
read -p "是否创建虚拟环境? (y/n): " create_venv
if [ "$create_venv" = "y" ] || [ "$create_venv" = "Y" ]; then
    echo "创建虚拟环境..."
    python3 -m venv venv
    source venv/bin/activate
    echo "✅ 虚拟环境已创建并激活"
fi

# 安装依赖
echo "安装依赖包..."
pip3 install -r requirements.txt

echo "✅ 依赖包安装完成"

# 运行测试
echo "运行测试套件..."
python3 test_suite.py

if [ $? -eq 0 ]; then
    echo "✅ 所有测试通过"
else
    echo "❌ 部分测试失败"
    exit 1
fi

# 创建示例配置
echo "创建示例配置..."
python3 -c "
from polkadot_network.endpoints import get_manager
import asyncio

async def create_example():
    manager = await get_manager()
    manager.export_configuration('example_config.json')
    print('示例配置已创建: example_config.json')

asyncio.run(create_example())
"

# 创建启动脚本
cat > start_example.py << 'EOF'
#!/usr/bin/env python3
"""
波卡网络端点管理系统启动示例
"""

import asyncio
from polkadot_network.endpoints import get_manager, NetworkType

async def main():
    print("启动波卡网络端点管理系统...")
    
    # 获取管理器实例
    manager = await get_manager()
    
    # 显示监控仪表板
    manager.print_dashboard()
    
    # 测试连接
    print("\n测试连接...")
    results = await manager.test_connectivity(NetworkType.POLKADOT)
    
    for url, result in results.items():
        status = "✅ 成功" if result["success"] else "❌ 失败"
        print(f"{url}: {status}")
    
    # 获取建议
    print("\n优化建议:")
    recommendations = manager.get_recommendations()
    for i, rec in enumerate(recommendations, 1):
        print(f"{i}. {rec}")
    
    print("\n系统运行中，按 Ctrl+C 退出...")
    
    try:
        # 保持运行
        while True:
            await asyncio.sleep(60)
            # 这里可以添加定期检查逻辑
    except KeyboardInterrupt:
        print("\n正在关闭系统...")
        await manager.shutdown()
        print("系统已关闭")

if __name__ == "__main__":
    asyncio.run(main())
EOF

chmod +x start_example.py

echo ""
echo "=========================================="
echo "安装完成！"
echo "=========================================="
echo ""
echo "使用说明:"
echo "1. 运行示例: python3 start_example.py"
echo "2. 查看API文档: cat README.md"
echo "3. 运行测试: python3 test_suite.py"
echo "4. 查看配置: cat example_config.json"
echo ""
echo "主要功能:"
echo "- 多网络端点管理 (Polkadot, Kusama, Rococo, Westend)"
echo "- 智能负载均衡 (6种策略)"
echo "- 实时健康检查"
echo("- 连接状态监控"
echo "- 告警系统"
echo "- 配置管理"
echo ""
echo "开始使用吧！ 🚀"
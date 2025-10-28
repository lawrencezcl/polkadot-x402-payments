#!/usr/bin/env python3
"""
波卡网络端点管理器使用示例
"""

import asyncio
import json
from datetime import timedelta

from polkadot_network.endpoints import (
    get_manager, NetworkType, Protocol, LoadBalancingStrategy, AlertLevel
)

async def basic_usage_example():
    """基本使用示例"""
    print("=== 波卡网络端点管理器基本使用示例 ===\n")
    
    # 获取管理器实例
    manager = await get_manager()
    
    # 1. 查看网络配置
    print("1. 网络配置信息:")
    for network_type in NetworkType:
        config = manager.config_manager.get_network_config(network_type)
        if config:
            print(f"   {config.name} ({network_type.value}):")
            print(f"   - 链ID: {config.chain_id}")
            print(f"   - 端点数量: {len(config.endpoints)}")
            print(f"   - 默认端点: {config.default_endpoint}")
    
    # 2. 获取健康端点
    print("\n2. 获取健康端点:")
    polkadot_endpoints = await manager.get_healthy_endpoints(NetworkType.POLKADOT)
    print(f"   波卡主网健康端点数量: {len(polkadot_endpoints)}")
    for endpoint in polkadot_endpoints[:3]:  # 显示前3个
        print(f"   - {endpoint.url} (提供商: {endpoint.provider})")
    
    # 3. 执行RPC请求
    print("\n3. 执行RPC请求:")
    success, result = await manager.execute_rpc_request(
        NetworkType.POLKADOT, 
        "system_version"
    )
    if success:
        print(f"   系统版本: {result.get('result', 'Unknown')}")
    else:
        print(f"   请求失败: {result}")
    
    # 4. 批量RPC请求
    print("\n4. 批量RPC请求:")
    requests = [
        {"method": "system_chain", "params": []},
        {"method": "system_name", "params": []},
        {"method": "system_version", "params": []}
    ]
    
    results = await manager.batch_rpc_requests(NetworkType.POLKADOT, requests)
    for i, (success, result) in enumerate(results):
        method = requests[i]["method"]
        if success:
            print(f"   {method}: {result.get('result', 'Unknown')}")
        else:
            print(f"   {method}: 失败 - {result}")

async def advanced_usage_example():
    """高级使用示例"""
    print("\n=== 高级功能示例 ===\n")
    
    manager = await get_manager()
    
    # 1. 健康检查
    print("1. 执行健康检查:")
    health_results = await manager.check_all_endpoints_health()
    healthy_count = sum(1 for result in health_results.values() 
                       if result.status.value == "healthy")
    print(f"   健康端点: {healthy_count}/{len(health_results)}")
    
    # 显示不健康的端点
    for url, result in health_results.items():
        if result.status.value != "healthy":
            print(f"   - {url}: {result.status.value} ({result.error_message})")
    
    # 2. 负载均衡策略
    print("\n2. 设置负载均衡策略:")
    strategies = [
        LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN,
        LoadBalancingStrategy.LEAST_CONNECTIONS,
        LoadBalancingStrategy.FASTEST_RESPONSE
    ]
    
    for strategy in strategies:
        manager.set_load_balancing_strategy(NetworkType.POLKADOT, strategy)
        print(f"   设置策略: {strategy.value}")
    
    # 3. 端点管理
    print("\n3. 端点管理:")
    # 添加自定义端点
    from polkadot_network.endpoints.config import EndpointConfig
    custom_endpoint = EndpointConfig(
        url="wss://custom-endpoint.example.com",
        protocol=Protocol.WSS,
        network=NetworkType.POLKADOT,
        provider="Custom",
        priority=10,
        weight=0.5
    )
    
    manager.add_endpoint(NetworkType.POLKADOT, custom_endpoint)
    print(f"   添加自定义端点: {custom_endpoint.url}")
    
    # 更新端点状态
    manager.update_endpoint_status(NetworkType.POLKADOT, custom_endpoint.url, False)
    print(f"   停用端点: {custom_endpoint.url}")
    
    # 4. 监控和告警
    print("\n4. 监控信息:")
    alerts = manager.get_active_alerts()
    print(f"   活跃告警数量: {len(alerts)}")
    
    for alert in alerts[:3]:  # 显示前3个告警
        print(f"   - [{alert.level.upper()}] {alert.title}: {alert.message}")
    
    # 5. 连接测试
    print("\n5. 连接测试:")
    test_results = await manager.test_connectivity(NetworkType.POLKADOT)
    for url, result in test_results.items():
        status = "成功" if result["success"] else "失败"
        print(f"   {url}: {status}")
        if not result["success"]:
            print(f"     错误: {result['response']}")

def monitoring_example():
    """监控功能示例"""
    print("\n=== 监控功能示例 ===\n")
    
    # 假设管理器已经初始化
    manager = manager  # 使用全局实例
    
    # 1. 获取统计信息
    print("1. 网络统计信息:")
    for network_type in NetworkType:
        stats = manager.get_network_stats(network_type)
        if stats:
            network_info = stats.get("network", {})
            load_balancer_stats = stats.get("load_balancer", {})
            
            print(f"   {network_info.get('name', network_type.value)}:")
            print(f"   - 活跃端点: {network_info.get('active_endpoints', 0)}")
            print(f"   - 总请求数: {load_balancer_stats.get('total_requests', 0)}")
            print(f"   - 成功率: {load_balancer_stats.get('success_rate', 0):.2%}")
    
    # 2. 获取事件历史
    print("\n2. 最近事件:")
    events = manager.get_recent_events(limit=5)
    for event in events:
        from datetime import datetime
        timestamp = datetime.fromtimestamp(event.timestamp).strftime("%H:%M:%S")
        print(f"   [{timestamp}] {event.event_type}: {event.message}")
    
    # 3. 获取优化建议
    print("\n3. 优化建议:")
    recommendations = manager.get_recommendations()
    for i, rec in enumerate(recommendations, 1):
        print(f"   {i}. {rec}")
    
    # 4. 打印仪表板
    print("\n4. 监控仪表板:")
    manager.print_dashboard()

def configuration_example():
    """配置管理示例"""
    print("\n=== 配置管理示例 ===\n")
    
    manager = manager  # 使用全局实例
    
    # 1. 导出配置
    print("1. 导出配置:")
    manager.export_configuration("polkadot_config_export.json")
    print("   配置已导出到: polkadot_config_export.json")
    
    # 2. 查看配置统计
    print("\n2. 配置统计:")
    config_stats = manager.config_manager.get_stats()
    print(f"   总网络数: {config_stats['total_networks']}")
    
    for network_name, network_stats in config_stats['networks'].items():
        print(f"   {network_stats['name']}:")
        print(f"   - 总端点数: {network_stats['total_endpoints']}")
        print(f"   - 活跃端点: {network_stats['active_endpoints']}")
        print(f"   - WSS端点: {network_stats['wss_endpoints']}")
        print(f"   - HTTPS端点: {network_stats['https_endpoints']}")
    
    # 3. 导出监控数据
    print("\n3. 导出监控数据:")
    manager.export_monitoring_data("polkadot_monitoring_export.json")
    print("   监控数据已导出到: polkadot_monitoring_export.json")

async def main():
    """主函数"""
    try:
        # 运行基本示例
        await basic_usage_example()
        
        # 运行高级示例
        await advanced_usage_example()
        
        # 监控示例
        monitoring_example()
        
        # 配置示例
        configuration_example()
        
        print("\n=== 示例运行完成 ===")
        
    except Exception as e:
        print(f"运行示例时出错: {e}")
        import traceback
        traceback.print_exc()
    
    finally:
        # 清理资源
        if manager:
            await manager.shutdown()

if __name__ == "__main__":
    asyncio.run(main())
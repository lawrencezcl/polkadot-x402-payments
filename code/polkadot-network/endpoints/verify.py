#!/usr/bin/env python3
"""
波卡网络端点管理系统验证脚本
验证所有核心功能是否正常工作
"""

import sys
import asyncio
import traceback

def test_imports():
    """测试模块导入"""
    print("🔍 测试模块导入...")
    
    try:
        from polkadot_network.endpoints.config import (
            EndpointConfig, NetworkType, Protocol, EndpointConfigManager
        )
        print("  ✅ config 模块导入成功")
        
        from polkadot_network.endpoints.health_check import (
            HealthChecker, HealthStatus
        )
        print("  ✅ health_check 模块导入成功")
        
        from polkadot_network.endpoints.load_balancer import (
            LoadBalancer, LoadBalancingStrategy
        )
        print("  ✅ load_balancer 模块导入成功")
        
        from polkadot_network.endpoints.monitor import (
            ConnectionMonitor, AlertLevel
        )
        print("  ✅ monitor 模块导入成功")
        
        from polkadot_network.endpoints import (
            get_manager, NetworkType as NT
        )
        print("  ✅ 主模块导入成功")
        
        return True
    except Exception as e:
        print(f"  ❌ 模块导入失败: {e}")
        return False

def test_configuration():
    """测试配置功能"""
    print("\n🔧 测试配置功能...")
    
    try:
        from polkadot_network.endpoints.config import EndpointConfigManager
        
        manager = EndpointConfigManager()
        
        # 测试网络配置
        polkadot_config = manager.get_network_config(NetworkType.POLKADOT)
        assert polkadot_config is not None
        assert polkadot_config.name == "Polkadot"
        print("  ✅ 波卡网络配置加载成功")
        
        # 测试端点获取
        endpoints = manager.get_active_endpoints(NetworkType.POLKADOT)
        assert len(endpoints) > 0
        print(f"  ✅ 成功获取 {len(endpoints)} 个活跃端点")
        
        # 测试协议过滤
        wss_endpoints = manager.get_endpoints_by_protocol(
            NetworkType.POLKADOT, Protocol.WSS
        )
        assert len(wss_endpoints) > 0
        print(f"  ✅ WSS端点过滤成功: {len(wss_endpoints)} 个")
        
        return True
    except Exception as e:
        print(f"  ❌ 配置测试失败: {e}")
        traceback.print_exc()
        return False

def test_health_checker():
    """测试健康检查器"""
    print("\n🏥 测试健康检查器...")
    
    try:
        from polkadot_network.endpoints.health_check import HealthChecker
        
        checker = HealthChecker(timeout=5)
        
        # 测试初始化
        assert checker.timeout == 5
        print("  ✅ 健康检查器初始化成功")
        
        # 测试状态记录
        from polkadot_network.endpoints.health_check import HealthCheckResult, HealthStatus
        
        result = HealthCheckResult(
            endpoint_url="wss://test.example.com",
            status=HealthStatus.HEALTHY,
            response_time=1.5
        )
        
        checker._update_health_status(result)
        assert "wss://test.example.com" in checker.health_status
        print("  ✅ 健康状态记录功能正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 健康检查器测试失败: {e}")
        traceback.print_exc()
        return False

def test_load_balancer():
    """测试负载均衡器"""
    print("\n⚖️ 测试负载均衡器...")
    
    try:
        from polkadot_network.endpoints.load_balancer import LoadBalancer, LoadBalancingStrategy
        
        lb = LoadBalancer()
        
        # 测试初始化
        assert lb.strategy == LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN
        print("  ✅ 负载均衡器初始化成功")
        
        # 测试策略切换
        lb.set_strategy(LoadBalancingStrategy.ROUND_ROBIN)
        assert lb.strategy == LoadBalancingStrategy.ROUND_ROBIN
        print("  ✅ 策略切换功能正常")
        
        # 测试连接池
        pool = lb.connection_pool
        conn = pool.create_connection("test.com")
        assert conn is not None
        print("  ✅ 连接池功能正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 负载均衡器测试失败: {e}")
        traceback.print_exc()
        return False

def test_monitor():
    """测试监控器"""
    print("\n📊 测试监控器...")
    
    try:
        from polkadot_network.endpoints.monitor import ConnectionMonitor, AlertLevel
        
        monitor = ConnectionMonitor()
        
        # 测试初始化
        assert monitor.check_interval == 30
        print("  ✅ 监控器初始化成功")
        
        # 测试事件记录
        monitor.record_connection_event(
            endpoint_url="wss://test.com",
            event_type="test_event",
            message="测试事件"
        )
        assert len(monitor.events) == 1
        print("  ✅ 事件记录功能正常")
        
        # 测试告警创建
        alert_id = monitor.create_alert(
            level=AlertLevel.WARNING,
            title="测试告警",
            message="这是一个测试告警"
        )
        assert alert_id in monitor.alerts
        print("  ✅ 告警创建功能正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 监控器测试失败: {e}")
        traceback.print_exc()
        return False

async def test_manager():
    """测试主管理器"""
    print("\n🚀 测试主管理器...")
    
    try:
        from polkadot_network.endpoints import get_manager, NetworkType
        
        # 注意：这里不实际初始化管理器，只测试类结构
        from polkadot_network.endpoints import PolkadotEndpointManager
        
        manager = PolkadotEndpointManager()
        
        # 测试初始化
        assert len(manager.load_balancers) == len(NetworkType)
        print("  ✅ 主管理器初始化成功")
        
        # 测试网络统计
        stats = manager.get_network_stats(NetworkType.POLKADOT)
        assert "network" in stats
        assert "load_balancer" in stats
        print("  ✅ 网络统计功能正常")
        
        # 测试总体统计
        overall_stats = manager.get_overall_stats()
        assert "timestamp" in overall_stats
        assert "network_stats" in overall_stats
        print("  ✅ 总体统计功能正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 主管理器测试失败: {e}")
        traceback.print_exc()
        return False

def test_data_structures():
    """测试数据结构"""
    print("\n📋 测试数据结构...")
    
    try:
        from polkadot_network.endpoints.config import EndpointConfig, NetworkType, Protocol
        
        # 测试端点配置
        endpoint = EndpointConfig(
            url="wss://test.example.com",
            protocol=Protocol.WSS,
            network=NetworkType.POLKADOT,
            provider="TestProvider",
            priority=1,
            weight=1.0
        )
        
        assert endpoint.url == "wss://test.example.com"
        assert endpoint.protocol == Protocol.WSS
        assert endpoint.network == NetworkType.POLKADOT
        print("  ✅ EndpointConfig 数据结构正常")
        
        # 测试网络类型
        assert NetworkType.POLKADOT.value == "polkadot"
        assert NetworkType.KUSAMA.value == "kusama"
        print("  ✅ NetworkType 枚举正常")
        
        # 测试协议类型
        assert Protocol.WSS.value == "wss"
        assert Protocol.HTTPS.value == "https"
        print("  ✅ Protocol 枚举正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 数据结构测试失败: {e}")
        traceback.print_exc()
        return False

def main():
    """主测试函数"""
    print("=" * 60)
    print("🔍 波卡网络端点管理系统验证")
    print("=" * 60)
    
    tests = [
        ("模块导入", test_imports),
        ("配置功能", test_configuration),
        ("健康检查", test_health_checker),
        ("负载均衡", test_load_balancer),
        ("监控功能", test_monitor),
        ("主管理器", test_manager),
        ("数据结构", test_data_structures),
    ]
    
    passed = 0
    failed = 0
    
    for test_name, test_func in tests:
        try:
            if asyncio.iscoroutinefunction(test_func):
                result = asyncio.run(test_func())
            else:
                result = test_func()
            
            if result:
                passed += 1
            else:
                failed += 1
        except Exception as e:
            print(f"  ❌ {test_name} 测试异常: {e}")
            failed += 1
    
    print("\n" + "=" * 60)
    print("📊 测试结果汇总")
    print("=" * 60)
    print(f"✅ 通过: {passed}")
    print(f"❌ 失败: {failed}")
    print(f"📈 成功率: {passed/(passed+failed)*100:.1f}%")
    
    if failed == 0:
        print("\n🎉 所有验证测试通过！系统准备就绪！")
        return True
    else:
        print(f"\n⚠️  {failed} 个测试失败，请检查相关功能")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
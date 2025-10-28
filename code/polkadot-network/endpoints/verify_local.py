#!/usr/bin/env python3
"""
波卡网络端点管理系统本地验证脚本
直接导入本地模块进行测试
"""

import sys
import os
import asyncio
import traceback

# 添加当前目录到Python路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def test_imports():
    """测试模块导入"""
    print("🔍 测试模块导入...")
    
    try:
        from config import (
            EndpointConfig, NetworkType, Protocol, EndpointConfigManager
        )
        print("  ✅ config 模块导入成功")
        
        from health_check import (
            HealthChecker, HealthStatus
        )
        print("  ✅ health_check 模块导入成功")
        
        from load_balancer import (
            LoadBalancer, LoadBalancingStrategy
        )
        print("  ✅ load_balancer 模块导入成功")
        
        from monitor import (
            ConnectionMonitor, AlertLevel
        )
        print("  ✅ monitor 模块导入成功")
        
        return True
    except Exception as e:
        print(f"  ❌ 模块导入失败: {e}")
        traceback.print_exc()
        return False

def test_configuration():
    """测试配置功能"""
    print("\n🔧 测试配置功能...")
    
    try:
        from config import EndpointConfigManager, NetworkType, Protocol
        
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
        
        # 测试配置统计
        stats = manager.get_stats()
        assert stats['total_networks'] == 4  # 4个网络
        print(f"  ✅ 配置统计正常: {stats['total_networks']} 个网络")
        
        return True
    except Exception as e:
        print(f"  ❌ 配置测试失败: {e}")
        traceback.print_exc()
        return False

def test_health_checker():
    """测试健康检查器"""
    print("\n🏥 测试健康检查器...")
    
    try:
        from health_check import HealthChecker, HealthStatus, HealthCheckResult
        
        checker = HealthChecker(timeout=5)
        
        # 测试初始化
        assert checker.timeout == 5
        print("  ✅ 健康检查器初始化成功")
        
        # 测试状态记录
        result = HealthCheckResult(
            endpoint_url="wss://test.example.com",
            status=HealthStatus.HEALTHY,
            response_time=1.5
        )
        
        checker._update_health_status(result)
        assert "wss://test.example.com" in checker.health_status
        saved_result = checker.health_status["wss://test.example.com"]
        assert saved_result.status == HealthStatus.HEALTHY
        print("  ✅ 健康状态记录功能正常")
        
        # 测试健康摘要
        summary = checker.get_health_summary()
        assert "total_endpoints" in summary
        print("  ✅ 健康摘要功能正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 健康检查器测试失败: {e}")
        traceback.print_exc()
        return False

def test_load_balancer():
    """测试负载均衡器"""
    print("\n⚖️ 测试负载均衡器...")
    
    try:
        from load_balancer import LoadBalancer, LoadBalancingStrategy
        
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
        assert pool.get_pool_size("test.com") == 1
        print("  ✅ 连接池功能正常")
        
        # 测试统计信息
        stats = lb.get_stats()
        assert "strategy" in stats
        assert stats["strategy"] == "round_robin"
        print("  ✅ 统计信息功能正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 负载均衡器测试失败: {e}")
        traceback.print_exc()
        return False

def test_monitor():
    """测试监控器"""
    print("\n📊 测试监控器...")
    
    try:
        from monitor import ConnectionMonitor, AlertLevel
        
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
        event = monitor.events[0]
        assert event.event_type == "test_event"
        print("  ✅ 事件记录功能正常")
        
        # 测试告警创建
        alert_id = monitor.create_alert(
            level=AlertLevel.WARNING,
            title="测试告警",
            message="这是一个测试告警"
        )
        assert alert_id in monitor.alerts
        alert = monitor.alerts[alert_id]
        assert alert.level == AlertLevel.WARNING
        print("  ✅ 告警创建功能正常")
        
        # 测试告警解决
        monitor.resolve_alert(alert_id)
        assert alert.resolved == True
        print("  ✅ 告警解决功能正常")
        
        # 测试监控摘要
        summary = monitor.get_overall_summary()
        assert "total_endpoints" in summary
        print("  ✅ 监控摘要功能正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 监控器测试失败: {e}")
        traceback.print_exc()
        return False

def test_data_structures():
    """测试数据结构"""
    print("\n📋 测试数据结构...")
    
    try:
        from config import EndpointConfig, NetworkType, Protocol
        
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
        assert endpoint.provider == "TestProvider"
        assert endpoint.priority == 1
        assert endpoint.weight == 1.0
        print("  ✅ EndpointConfig 数据结构正常")
        
        # 测试网络类型
        assert NetworkType.POLKADOT.value == "polkadot"
        assert NetworkType.KUSAMA.value == "kusama"
        assert NetworkType.ROCOCO.value == "rococo"
        assert NetworkType.WESTEND.value == "westend"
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

def test_endpoint_management():
    """测试端点管理功能"""
    print("\n🔧 测试端点管理功能...")
    
    try:
        from config import EndpointConfigManager, EndpointConfig, NetworkType, Protocol
        
        manager = EndpointConfigManager()
        
        # 测试添加端点
        new_endpoint = EndpointConfig(
            url="wss://test-add.com",
            protocol=Protocol.WSS,
            network=NetworkType.POLKADOT,
            provider="TestProvider",
            priority=10
        )
        
        original_count = len(manager.get_active_endpoints(NetworkType.POLKADOT))
        manager.add_endpoint(NetworkType.POLKADOT, new_endpoint)
        new_count = len(manager.get_active_endpoints(NetworkType.POLKADOT))
        assert new_count == original_count + 1
        print("  ✅ 端点添加功能正常")
        
        # 测试更新端点状态
        manager.update_endpoint_status(NetworkType.POLKADOT, "wss://test-add.com", False)
        updated_endpoint = next(
            (ep for ep in manager.get_network_config(NetworkType.POLKADOT).endpoints 
             if ep.url == "wss://test-add.com"), None
        )
        assert updated_endpoint is not None
        assert updated_endpoint.is_active == False
        print("  ✅ 端点状态更新功能正常")
        
        # 测试移除端点
        manager.remove_endpoint(NetworkType.POLKADOT, "wss://test-add.com")
        final_count = len(manager.get_active_endpoints(NetworkType.POLKADOT))
        assert final_count == original_count
        print("  ✅ 端点移除功能正常")
        
        return True
    except Exception as e:
        print(f"  ❌ 端点管理测试失败: {e}")
        traceback.print_exc()
        return False

def test_file_operations():
    """测试文件操作功能"""
    print("\n📁 测试文件操作功能...")
    
    try:
        from config import EndpointConfigManager
        import tempfile
        import json
        
        manager = EndpointConfigManager()
        
        # 测试配置保存
        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.json') as f:
            temp_file = f.name
        
        try:
            manager.save_config(temp_file)
            assert os.path.exists(temp_file)
            print("  ✅ 配置保存功能正常")
            
            # 验证文件内容
            with open(temp_file, 'r') as f:
                data = json.load(f)
            assert "polkadot" in data
            assert "kusama" in data
            print("  ✅ 配置文件格式正确")
            
            # 测试配置加载
            new_manager = EndpointConfigManager()
            new_manager.load_config(temp_file)
            assert len(new_manager.networks) == len(manager.networks)
            print("  ✅ 配置加载功能正常")
            
        finally:
            if os.path.exists(temp_file):
                os.unlink(temp_file)
        
        return True
    except Exception as e:
        print(f"  ❌ 文件操作测试失败: {e}")
        traceback.print_exc()
        return False

def main():
    """主测试函数"""
    print("=" * 60)
    print("🔍 波卡网络端点管理系统本地验证")
    print("=" * 60)
    
    tests = [
        ("模块导入", test_imports),
        ("配置功能", test_configuration),
        ("健康检查", test_health_checker),
        ("负载均衡", test_load_balancer),
        ("监控功能", test_monitor),
        ("数据结构", test_data_structures),
        ("端点管理", test_endpoint_management),
        ("文件操作", test_file_operations),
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
        print("\n📋 系统功能清单:")
        print("  ✅ 多网络端点配置 (Polkadot, Kusama, Rococo, Westend)")
        print("  ✅ 智能负载均衡 (6种策略)")
        print("  ✅ 实时健康检查")
        print("  ✅ 连接状态监控")
        print("  ✅ 告警系统")
        print("  ✅ 配置管理")
        print("  ✅ 文件导入导出")
        print("  ✅ 端点动态管理")
        return True
    else:
        print(f"\n⚠️  {failed} 个测试失败，请检查相关功能")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
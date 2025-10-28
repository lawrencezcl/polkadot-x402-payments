#!/usr/bin/env python3
"""
波卡网络端点管理系统测试套件
"""

import asyncio
import unittest
import json
import tempfile
import os
from unittest.mock import Mock, patch, AsyncMock

from polkadot_network.endpoints.config import (
    EndpointConfig, NetworkType, Protocol, EndpointConfigManager
)
from polkadot_network.endpoints.health_check import HealthChecker, HealthStatus
from polkadot_network.endpoints.load_balancer import (
    LoadBalancer, LoadBalancingStrategy, ConnectionPool
)
from polkadot_network.endpoints.monitor import ConnectionMonitor, AlertLevel
from polkadot_network.endpoints import PolkadotEndpointManager

class TestEndpointConfig(unittest.TestCase):
    """测试端点配置功能"""
    
    def setUp(self):
        self.config_manager = EndpointConfigManager()
    
    def test_default_config_loading(self):
        """测试默认配置加载"""
        # 检查是否加载了所有网络
        self.assertIn(NetworkType.POLKADOT, self.config_manager.networks)
        self.assertIn(NetworkType.KUSAMA, self.config_manager.networks)
        self.assertIn(NetworkType.ROCOCO, self.config_manager.networks)
        self.assertIn(NetworkType.WESTEND, self.config_manager.networks)
    
    def test_network_config_retrieval(self):
        """测试网络配置获取"""
        polkadot_config = self.config_manager.get_network_config(NetworkType.POLKADOT)
        self.assertIsNotNone(polkadot_config)
        self.assertEqual(polkadot_config.network, NetworkType.POLKADOT)
        self.assertEqual(polkadot_config.name, "Polkadot")
        self.assertGreater(len(polkadot_config.endpoints), 0)
    
    def test_active_endpoints_filtering(self):
        """测试活跃端点过滤"""
        endpoints = self.config_manager.get_active_endpoints(NetworkType.POLKADOT)
        for endpoint in endpoints:
            self.assertTrue(endpoint.is_active)
    
    def test_protocol_filtering(self):
        """测试协议过滤"""
        wss_endpoints = self.config_manager.get_endpoints_by_protocol(
            NetworkType.POLKADOT, Protocol.WSS
        )
        https_endpoints = self.config_manager.get_endpoints_by_protocol(
            NetworkType.POLKADOT, Protocol.HTTPS
        )
        
        for endpoint in wss_endpoints:
            self.assertEqual(endpoint.protocol, Protocol.WSS)
        
        for endpoint in https_endpoints:
            self.assertEqual(endpoint.protocol, Protocol.HTTPS)
    
    def test_endpoint_management(self):
        """测试端点管理"""
        # 添加端点
        new_endpoint = EndpointConfig(
            url="wss://test.example.com",
            protocol=Protocol.WSS,
            network=NetworkType.POLKADOT,
            provider="Test",
            priority=10
        )
        
        self.config_manager.add_endpoint(NetworkType.POLKADOT, new_endpoint)
        
        # 验证添加成功
        endpoints = self.config_manager.get_active_endpoints(NetworkType.POLKADOT)
        endpoint_urls = [ep.url for ep in endpoints]
        self.assertIn("wss://test.example.com", endpoint_urls)
        
        # 移除端点
        self.config_manager.remove_endpoint(NetworkType.POLKADOT, "wss://test.example.com")
        
        # 验证移除成功
        endpoints = self.config_manager.get_active_endpoints(NetworkType.POLKADOT)
        endpoint_urls = [ep.url for ep in endpoints]
        self.assertNotIn("wss://test.example.com", endpoint_urls)
    
    def test_config_save_load(self):
        """测试配置保存和加载"""
        with tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.json') as f:
            temp_file = f.name
        
        try:
            # 保存配置
            self.config_manager.save_config(temp_file)
            
            # 创建新的配置管理器并加载
            new_config_manager = EndpointConfigManager()
            new_config_manager.load_config(temp_file)
            
            # 验证配置正确加载
            self.assertEqual(
                len(new_config_manager.networks), 
                len(self.config_manager.networks)
            )
            
            # 验证端点数量一致
            for network in NetworkType:
                original_endpoints = len(self.config_manager.networks[network].endpoints)
                loaded_endpoints = len(new_config_manager.networks[network].endpoints)
                self.assertEqual(original_endpoints, loaded_endpoints)
        
        finally:
            if os.path.exists(temp_file):
                os.unlink(temp_file)

class TestHealthChecker(unittest.TestCase):
    """测试健康检查功能"""
    
    def setUp(self):
        self.health_checker = HealthChecker(timeout=10)
    
    def test_health_checker_initialization(self):
        """测试健康检查器初始化"""
        self.assertEqual(self.health_checker.timeout, 10)
        self.assertEqual(self.health_checker.max_retries, 3)
        self.assertEqual(len(self.health_checker.health_status), 0)
    
    @patch('aiohttp.ClientSession.post')
    async def test_http_health_check(self, mock_post):
        """测试HTTP健康检查"""
        # 模拟成功的HTTP响应
        mock_response = Mock()
        mock_response.status = 200
        mock_response.text = AsyncMock(return_value=json.dumps({
            "jsonrpc": "2.0",
            "result": "polkadot-v0.9.43",
            "id": 1
        }))
        
        mock_post.return_value.__aenter__ = AsyncMock(return_value=mock_response)
        mock_post.return_value.__aexit__ = AsyncMock(return_value=None)
        
        # 创建测试端点
        endpoint = EndpointConfig(
            url="https://test.example.com",
            protocol=Protocol.HTTPS,
            network=NetworkType.POLKADOT,
            provider="Test",
            timeout=5
        )
        
        # 执行健康检查
        result = await self.health_checker.check_endpoint(endpoint)
        
        # 验证结果
        self.assertEqual(result.status, HealthStatus.HEALTHY)
        self.assertIsNotNone(result.response_time)
        self.assertEqual(result.endpoint_url, endpoint.url)
    
    def test_health_status_tracking(self):
        """测试健康状态跟踪"""
        # 模拟健康检查结果
        from polkadot_network.endpoints.health_check import HealthCheckResult
        
        result = HealthCheckResult(
            endpoint_url="wss://test.example.com",
            status=HealthStatus.HEALTHY,
            response_time=1.5
        )
        
        self.health_checker._update_health_status(result)
        
        # 验证状态被正确记录
        self.assertIn("wss://test.example.com", self.health_checker.health_status)
        saved_result = self.health_checker.health_status["wss://test.example.com"]
        self.assertEqual(saved_result.status, HealthStatus.HEALTHY)
    
    def test_healthy_endpoints_filtering(self):
        """测试健康端点过滤"""
        # 创建测试端点
        endpoints = [
            EndpointConfig("wss://healthy1.com", Protocol.WSS, NetworkType.POLKADOT, "Test1"),
            EndpointConfig("wss://healthy2.com", Protocol.WSS, NetworkType.POLKADOT, "Test2"),
            EndpointConfig("wss://unhealthy.com", Protocol.WSS, NetworkType.POLKADOT, "Test3")
        ]
        
        # 模拟健康状态
        from polkadot_network.endpoints.health_check import HealthCheckResult
        
        # 健康端点1
        result1 = HealthCheckResult("wss://healthy1.com", HealthStatus.HEALTHY, 1.0)
        self.health_checker._update_health_status(result1)
        
        # 健康端点2
        result2 = HealthCheckResult("wss://healthy2.com", HealthStatus.HEALTHY, 1.5)
        self.health_checker._update_health_status(result2)
        
        # 不健康端点
        result3 = HealthCheckResult("wss://unhealthy.com", HealthStatus.UNHEALTHY, 0.0)
        self.health_checker._update_health_status(result3)
        
        # 过滤健康端点
        healthy = self.health_checker.get_healthy_endpoints(endpoints)
        self.assertEqual(len(healthy), 2)
        
        # 过滤不健康端点
        unhealthy = self.health_checker.get_unhealthy_endpoints(endpoints)
        self.assertEqual(len(unhealthy), 1)

class TestLoadBalancer(unittest.TestCase):
    """测试负载均衡功能"""
    
    def setUp(self):
        self.load_balancer = LoadBalancer()
    
    def test_load_balancer_initialization(self):
        """测试负载均衡器初始化"""
        self.assertEqual(
            self.load_balancer.strategy, 
            LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN
        )
        self.assertEqual(self.load_balancer.stats.total_requests, 0)
    
    def test_connection_pool(self):
        """测试连接池功能"""
        pool = ConnectionPool(max_connections_per_endpoint=5)
        
        # 测试连接池大小
        self.assertEqual(pool.get_pool_size("test.com"), 0)
        
        # 创建连接
        conn1 = pool.create_connection("test.com")
        conn2 = pool.create_connection("test.com")
        
        self.assertEqual(pool.get_pool_size("test.com"), 2)
        self.assertEqual(len(pool.get_active_connections("test.com")), 2)
        
        # 更新连接统计
        pool.update_connection_stats(conn1.connection_id, 1.5, True)
        pool.update_connection_stats(conn2.connection_id, 2.0, False)
        
        # 释放连接
        pool.release_connection(conn1.connection_id)
        self.assertEqual(len(pool.get_active_connections("test.com")), 1)
    
    def test_round_robin_selection(self):
        """测试轮询选择策略"""
        self.load_balancer.set_strategy(LoadBalancingStrategy.ROUND_ROBIN)
        
        endpoints = [
            EndpointConfig("wss://endpoint1.com", Protocol.WSS, NetworkType.POLKADOT, "Test1"),
            EndpointConfig("wss://endpoint2.com", Protocol.WSS, NetworkType.POLKADOT, "Test2"),
            EndpointConfig("wss://endpoint3.com", Protocol.WSS, NetworkType.POLKADOT, "Test3")
        ]
        
        # 模拟健康状态
        from polkadot_network.endpoints.health_check import HealthCheckResult
        for endpoint in endpoints:
            result = HealthCheckResult(endpoint.url, HealthStatus.HEALTHY, 1.0)
            self.load_balancer.health_checker._update_health_status(result)
        
        # 测试轮询选择
        selected = []
        for _ in range(6):  # 选择6次，应该每个端点被选择2次
            endpoint = asyncio.run(self.load_balancer.select_endpoint(endpoints))
            if endpoint:
                selected.append(endpoint.url)
        
        # 验证轮询模式
        self.assertEqual(selected.count("wss://endpoint1.com"), 2)
        self.assertEqual(selected.count("wss://endpoint2.com"), 2)
        self.assertEqual(selected.count("wss://endpoint3.com"), 2)
    
    def test_weighted_selection(self):
        """测试加权选择策略"""
        self.load_balancer.set_strategy(LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN)
        
        endpoints = [
            EndpointConfig("wss://endpoint1.com", Protocol.WSS, NetworkType.POLKADOT, "Test1", weight=1.0),
            EndpointConfig("wss://endpoint2.com", Protocol.WSS, NetworkType.POLKADOT, "Test2", weight=2.0),
            EndpointConfig("wss://endpoint3.com", Protocol.WSS, NetworkType.POLKADOT, "Test3", weight=3.0)
        ]
        
        # 模拟健康状态
        from polkadot_network.endpoints.health_check import HealthCheckResult
        for endpoint in endpoints:
            result = HealthCheckResult(endpoint.url, HealthStatus.HEALTHY, 1.0)
            self.load_balancer.health_checker._update_health_status(result)
        
        # 测试加权选择
        selected = []
        for _ in range(60):  # 选择60次，权重比例约为 1:2:3
            endpoint = asyncio.run(self.load_balancer.select_endpoint(endpoints))
            if endpoint:
                selected.append(endpoint.url)
        
        # 验证权重分布（允许一定误差）
        count1 = selected.count("wss://endpoint1.com")
        count2 = selected.count("wss://endpoint2.com")
        count3 = selected.count("wss://endpoint3.com")
        
        # 权重3的端点应该被选择最多
        self.assertGreater(count3, count2)
        self.assertGreater(count2, count1)

class TestConnectionMonitor(unittest.TestCase):
    """测试连接监控功能"""
    
    def setUp(self):
        self.monitor = ConnectionMonitor()
    
    def test_monitoring_initialization(self):
        """测试监控初始化"""
        self.assertFalse(self.monitor.is_monitoring)
        self.assertEqual(self.monitor.check_interval, 30)
        self.assertEqual(len(self.monitor.events), 0)
        self.assertEqual(len(self.monitor.alerts), 0)
    
    def test_event_recording(self):
        """测试事件记录"""
        self.monitor.record_connection_event(
            endpoint_url="wss://test.com",
            event_type="connection_established",
            connection_id="conn_123",
            message="Connection established successfully"
        )
        
        self.assertEqual(len(self.monitor.events), 1)
        
        event = self.monitor.events[0]
        self.assertEqual(event.endpoint_url, "wss://test.com")
        self.assertEqual(event.event_type, "connection_established")
        self.assertEqual(event.connection_id, "conn_123")
    
    def test_alert_creation(self):
        """测试告警创建"""
        alert_id = self.monitor.create_alert(
            level=AlertLevel.WARNING,
            title="High Latency",
            message="Response time exceeded threshold",
            endpoint_url="wss://test.com"
        )
        
        self.assertIn(alert_id, self.monitor.alerts)
        
        alert = self.monitor.alerts[alert_id]
        self.assertEqual(alert.level, AlertLevel.WARNING)
        self.assertEqual(alert.title, "High Latency")
        self.assertFalse(alert.resolved)
    
    def test_alert_resolution(self):
        """测试告警解决"""
        alert_id = self.monitor.create_alert(
            level=AlertLevel.ERROR,
            title="Connection Failed",
            message="Unable to connect to endpoint"
        )
        
        # 解决告警
        self.monitor.resolve_alert(alert_id)
        
        alert = self.monitor.alerts[alert_id]
        self.assertTrue(alert.resolved)
        self.assertIsNotNone(alert.resolved_at)
    
    def test_metrics_recording(self):
        """测试指标记录"""
        self.monitor.record_metrics(
            endpoint_url="wss://test.com",
            connection_count=10,
            active_connections=8,
            request_rate=5.0,
            error_rate=0.02,
            avg_response_time=1.5,
            availability=0.99,
            uptime=3600.0
        )
        
        metrics = self.monitor.get_metrics("wss://test.com")
        self.assertEqual(len(metrics), 1)
        
        metric = metrics[0]
        self.assertEqual(metric.endpoint_url, "wss://test.com")
        self.assertEqual(metric.connection_count, 10)
        self.assertEqual(metric.active_connections, 8)
        self.assertEqual(metric.request_rate, 5.0)

class TestPolkadotEndpointManager(unittest.TestCase):
    """测试主管理器功能"""
    
    def setUp(self):
        self.manager = PolkadotEndpointManager()
    
    def test_manager_initialization(self):
        """测试管理器初始化"""
        self.assertIsNotNone(self.manager.config_manager)
        self.assertIsNotNone(self.manager.health_checker)
        self.assertIsNotNone(self.manager.monitor)
        
        # 检查是否为每个网络创建了负载均衡器
        self.assertEqual(len(self.manager.load_balancers), len(NetworkType))
        self.assertEqual(len(self.manager.network_clients), len(NetworkType))
    
    def test_network_stats(self):
        """测试网络统计"""
        stats = self.manager.get_network_stats(NetworkType.POLKADOT)
        
        self.assertIn("network", stats)
        self.assertIn("load_balancer", stats)
        self.assertIn("health_status", stats)
        
        network_info = stats["network"]
        self.assertEqual(network_info["type"], "polkadot")
        self.assertEqual(network_info["name"], "Polkadot")
    
    def test_overall_stats(self):
        """测试总体统计"""
        stats = self.manager.get_overall_stats()
        
        self.assertIn("timestamp", stats)
        self.assertIn("config_stats", stats)
        self.assertIn("monitoring_summary", stats)
        self.assertIn("network_stats", stats)
        
        # 检查所有网络都在统计中
        for network_type in NetworkType:
            self.assertIn(network_type.value, stats["network_stats"])
    
    def test_endpoint_management(self):
        """测试端点管理"""
        # 添加端点
        new_endpoint = EndpointConfig(
            url="wss://new-test.com",
            protocol=Protocol.WSS,
            network=NetworkType.POLKADOT,
            provider="TestProvider"
        )
        
        self.manager.add_endpoint(NetworkType.POLKADOT, new_endpoint)
        
        # 验证添加成功
        config = self.config_manager.get_network_config(NetworkType.POLKADOT)
        endpoint_urls = [ep.url for ep in config.endpoints]
        self.assertIn("wss://new-test.com", endpoint_urls)
        
        # 更新端点状态
        self.manager.update_endpoint_status(NetworkType.POLKADOT, "wss://new-test.com", False)
        
        # 验证状态更新
        config = self.config_manager.get_network_config(NetworkType.POLKADOT)
        endpoint = next((ep for ep in config.endpoints if ep.url == "wss://new-test.com"), None)
        self.assertFalse(endpoint.is_active)
        
        # 移除端点
        self.manager.remove_endpoint(NetworkType.POLKADOT, "wss://new-test.com")
        
        # 验证移除成功
        config = self.config_manager.get_network_config(NetworkType.POLKADOT)
        endpoint_urls = [ep.url for ep in config.endpoints]
        self.assertNotIn("wss://new-test.com", endpoint_urls)
    
    def test_alert_management(self):
        """测试告警管理"""
        # 创建告警
        alert_id = self.manager.monitor.create_alert(
            level=AlertLevel.CRITICAL,
            title="Test Alert",
            message="This is a test alert"
        )
        
        # 获取活跃告警
        alerts = self.manager.get_active_alerts()
        self.assertEqual(len(alerts), 1)
        self.assertEqual(alerts[0].alert_id, alert_id)
        
        # 按级别过滤告警
        critical_alerts = self.manager.get_active_alerts(AlertLevel.CRITICAL)
        self.assertEqual(len(critical_alerts), 1)
        
        info_alerts = self.manager.get_active_alerts(AlertLevel.INFO)
        self.assertEqual(len(info_alerts), 0)

def run_async_test(test_func):
    """运行异步测试的辅助函数"""
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        loop.run_until_complete(test_func())
    finally:
        loop.close()

def run_all_tests():
    """运行所有测试"""
    # 创建测试套件
    test_suite = unittest.TestSuite()
    
    # 添加测试类
    test_classes = [
        TestEndpointConfig,
        TestHealthChecker,
        TestLoadBalancer,
        TestConnectionMonitor,
        TestPolkadotEndpointManager
    ]
    
    for test_class in test_classes:
        tests = unittest.TestLoader().loadTestsFromTestCase(test_class)
        test_suite.addTests(tests)
    
    # 运行测试
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(test_suite)
    
    return result.wasSuccessful()

if __name__ == "__main__":
    print("开始运行波卡网络端点管理系统测试套件...")
    print("=" * 60)
    
    success = run_all_tests()
    
    print("=" * 60)
    if success:
        print("✅ 所有测试通过！")
    else:
        print("❌ 部分测试失败！")
        exit(1)
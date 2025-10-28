"""
波卡网络端点管理器 - 主模块
整合所有功能模块，提供统一的接口
"""

import asyncio
import json
import logging
from typing import Dict, List, Optional, Any, Callable
from datetime import datetime, timedelta

from .config import (
    EndpointConfigManager, NetworkType, Protocol, EndpointConfig, 
    NetworkConfig, config_manager
)
from .health_check import (
    HealthChecker, HealthStatus, HealthCheckResult, ContinuousHealthMonitor
)
from .load_balancer import (
    LoadBalancer, LoadBalancingStrategy, ConnectionPool, 
    NetworkClient, LoadBalancerStats
)
from .monitor import (
    ConnectionMonitor, MonitoringDashboard, AlertManager, 
    AlertLevel, ConnectionEvent, MonitoringMetrics
)

# 配置日志
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

class PolkadotEndpointManager:
    """波卡网络端点管理器 - 主类"""
    
    def __init__(self, config_file: Optional[str] = None):
        self.config_manager = EndpointConfigManager(config_file)
        self.health_checker = HealthChecker()
        self.monitor = ConnectionMonitor()
        self.load_balancers: Dict[NetworkType, LoadBalancer] = {}
        self.network_clients: Dict[NetworkType, NetworkClient] = {}
        self.alert_manager = AlertManager(self.monitor)
        self.dashboard = MonitoringDashboard(self.monitor)
        self.logger = logging.getLogger(__name__)
        
        # 设置默认告警规则
        self._setup_default_alert_rules()
        
        # 为每个网络创建负载均衡器
        for network_type in NetworkType:
            self.load_balancers[network_type] = LoadBalancer()
            self.network_clients[network_type] = NetworkClient(network_type)
    
    def _setup_default_alert_rules(self):
        """设置默认告警规则"""
        # 响应时间告警
        self.alert_manager.add_rule({
            "type": "response_time",
            "threshold": 5.0,  # 5秒
            "comparison": ">",
            "level": "warning"
        })
        
        # 错误率告警
        self.alert_manager.add_rule({
            "type": "error_rate",
            "threshold": 0.1,  # 10%
            "comparison": ">",
            "level": "error"
        })
        
        # 可用性告警
        self.alert_manager.add_rule({
            "type": "availability",
            "threshold": 0.95,  # 95%
            "comparison": "<",
            "level": "critical"
        })
        
        # 请求率异常告警
        self.alert_manager.add_rule({
            "type": "request_rate",
            "threshold": 0.1,  # 0.1 req/s
            "comparison": "<",
            "level": "warning"
        })
    
    async def initialize(self):
        """初始化管理器"""
        self.logger.info("Initializing Polkadot Endpoint Manager...")
        
        # 启动监控
        self.monitor.start_monitoring()
        
        # 为每个网络启动健康监控
        for network_type in NetworkType:
            config = self.config_manager.get_network_config(network_type)
            if config:
                # 添加端点到监控
                for endpoint in config.endpoints:
                    self.monitor.add_event_callback(
                        lambda event: self._handle_connection_event(event)
                    )
        
        self.logger.info("Polkadot Endpoint Manager initialized successfully")
    
    async def shutdown(self):
        """关闭管理器"""
        self.logger.info("Shutting down Polkadot Endpoint Manager...")
        
        # 停止监控
        self.monitor.stop_monitoring()
        
        self.logger.info("Polkadot Endpoint Manager shutdown complete")
    
    def _handle_connection_event(self, event: ConnectionEvent):
        """处理连接事件"""
        if event.event_type == "connection_failed":
            self.monitor.create_alert(
                level=AlertLevel.ERROR,
                title="连接失败",
                message=f"连接到 {event.endpoint_url} 失败: {event.message}",
                endpoint_url=event.endpoint_url
            )
        elif event.event_type == "high_error_rate":
            self.monitor.create_alert(
                level=AlertLevel.WARNING,
                title="高错误率",
                message=f"端点 {event.endpoint_url} 错误率过高",
                endpoint_url=event.endpoint_url
            )
    
    async def get_healthy_endpoints(self, network: NetworkType, 
                                  protocol: Optional[Protocol] = None) -> List[EndpointConfig]:
        """获取健康的端点列表"""
        endpoints = self.config_manager.get_active_endpoints(network)
        
        if protocol:
            endpoints = [ep for ep in endpoints if ep.protocol == protocol]
        
        # 执行健康检查
        health_results = await self.health_checker.check_multiple_endpoints(endpoints)
        
        # 返回健康端点
        healthy_endpoints = []
        for endpoint in endpoints:
            health_result = health_results.get(endpoint.url)
            if health_result and health_result.status == HealthStatus.HEALTHY:
                healthy_endpoints.append(endpoint)
        
        return healthy_endpoints
    
    async def execute_rpc_request(self, network: NetworkType, method: str, 
                                params: List = None) -> Dict[str, Any]:
        """执行RPC请求"""
        client = self.network_clients[network]
        return await client.execute_rpc_request(method, params)
    
    async def batch_rpc_requests(self, network: NetworkType, 
                               requests: List[Dict]) -> List[Dict[str, Any]]:
        """批量执行RPC请求"""
        client = self.network_clients[network]
        return await client.batch_rpc_requests(requests)
    
    async def check_all_endpoints_health(self) -> Dict[str, HealthCheckResult]:
        """检查所有端点健康状态"""
        all_endpoints = []
        for network_type in NetworkType:
            endpoints = self.config_manager.get_active_endpoints(network_type)
            all_endpoints.extend(endpoints)
        
        return await self.health_checker.check_multiple_endpoints(all_endpoints)
    
    def get_network_stats(self, network: NetworkType) -> Dict[str, Any]:
        """获取网络统计信息"""
        config = self.config_manager.get_network_config(network)
        if not config:
            return {}
        
        load_balancer = self.load_balancers[network]
        
        return {
            "network": {
                "type": network.value,
                "name": config.name,
                "chain_id": config.chain_id,
                "total_endpoints": len(config.endpoints),
                "active_endpoints": len([ep for ep in config.endpoints if ep.is_active]),
                "default_endpoint": config.default_endpoint
            },
            "load_balancer": load_balancer.get_stats(),
            "health_status": self.health_checker.get_health_summary(),
            "monitoring": self.monitor.get_overall_summary()
        }
    
    def get_overall_stats(self) -> Dict[str, Any]:
        """获取总体统计信息"""
        network_stats = {}
        for network_type in NetworkType:
            network_stats[network_type.value] = self.get_network_stats(network_type)
        
        return {
            "timestamp": datetime.now().isoformat(),
            "config_stats": self.config_manager.get_stats(),
            "monitoring_summary": self.monitor.get_overall_summary(),
            "network_stats": network_stats
        }
    
    def add_endpoint(self, network: NetworkType, endpoint: EndpointConfig):
        """添加端点"""
        self.config_manager.add_endpoint(network, endpoint)
        self.monitor.record_connection_event(
            endpoint_url=endpoint.url,
            event_type="endpoint_added",
            message=f"Endpoint added to {network.value}"
        )
    
    def remove_endpoint(self, network: NetworkType, url: str):
        """移除端点"""
        self.config_manager.remove_endpoint(network, url)
        self.monitor.record_connection_event(
            endpoint_url=url,
            event_type="endpoint_removed",
            message=f"Endpoint removed from {network.value}"
        )
    
    def update_endpoint_status(self, network: NetworkType, url: str, is_active: bool):
        """更新端点状态"""
        self.config_manager.update_endpoint_status(network, url, is_active)
        status = "激活" if is_active else "停用"
        self.monitor.record_connection_event(
            endpoint_url=url,
            event_type="endpoint_status_changed",
            message=f"Endpoint {status}"
        )
    
    def set_load_balancing_strategy(self, network: NetworkType, strategy: LoadBalancingStrategy):
        """设置负载均衡策略"""
        if network in self.load_balancers:
            self.load_balancers[network].set_strategy(strategy)
            self.monitor.record_connection_event(
                endpoint_url="",
                event_type="strategy_changed",
                message=f"Load balancing strategy changed to {strategy.value} for {network.value}"
            )
    
    def get_active_alerts(self, level: Optional[AlertLevel] = None) -> List:
        """获取活跃告警"""
        return self.monitor.get_active_alerts(level)
    
    def get_recent_events(self, endpoint_url: Optional[str] = None, limit: int = 100):
        """获取最近事件"""
        return self.monitor.get_recent_events(endpoint_url, limit)
    
    def get_endpoint_metrics(self, endpoint_url: str, time_range: Optional[timedelta] = None):
        """获取端点指标"""
        return self.monitor.get_metrics(endpoint_url, time_range)
    
    def export_configuration(self, file_path: str):
        """导出配置"""
        self.config_manager.save_config(file_path)
        self.logger.info(f"Configuration exported to {file_path}")
    
    def import_configuration(self, file_path: str):
        """导入配置"""
        self.config_manager.load_config(file_path)
        self.logger.info(f"Configuration imported from {file_path}")
    
    def export_monitoring_data(self, file_path: str):
        """导出监控数据"""
        self.monitor.export_monitoring_data(file_path)
        self.logger.info(f"Monitoring data exported to {file_path}")
    
    def print_dashboard(self):
        """打印监控仪表板"""
        self.dashboard.print_dashboard()
    
    async def test_connectivity(self, network: NetworkType) -> Dict[str, Any]:
        """测试网络连接性"""
        client = self.network_clients[network]
        return await client.test_all_endpoints()
    
    def get_recommendations(self) -> List[str]:
        """获取优化建议"""
        recommendations = []
        
        # 检查健康率
        health_summary = self.health_checker.get_health_summary()
        if health_summary['health_rate'] < 0.8:
            recommendations.append("健康端点比例较低，建议检查网络连接或更换端点")
        
        # 检查错误率
        for network_type, load_balancer in self.load_balancers.items():
            stats = load_balancer.get_stats()
            if stats['success_rate'] < 0.95:
                recommendations.append(f"{network_type.value} 网络成功率较低，建议优化负载均衡策略")
        
        # 检查告警数量
        active_alerts = self.get_active_alerts()
        if len(active_alerts) > 5:
            recommendations.append("活跃告警数量较多，建议及时处理")
        
        return recommendations

# 全局管理器实例
manager = None

async def get_manager(config_file: Optional[str] = None) -> PolkadotEndpointManager:
    """获取全局管理器实例"""
    global manager
    if manager is None:
        manager = PolkadotEndpointManager(config_file)
        await manager.initialize()
    return manager

# 便利函数
async def get_healthy_endpoints(network: NetworkType, protocol: Optional[Protocol] = None) -> List[EndpointConfig]:
    """获取健康端点"""
    mgr = await get_manager()
    return await mgr.get_healthy_endpoints(network, protocol)

async def execute_rpc(network: NetworkType, method: str, params: List = None) -> Dict[str, Any]:
    """执行RPC请求"""
    mgr = await get_manager()
    return await mgr.execute_rpc_request(network, method, params)

def get_network_info(network: NetworkType) -> Dict[str, Any]:
    """获取网络信息"""
    mgr = manager  # 同步获取
    if mgr:
        return mgr.get_network_stats(network)
    return {}

async def main():
    """主函数示例"""
    # 获取管理器实例
    endpoint_manager = await get_manager()
    
    # 打印仪表板
    endpoint_manager.print_dashboard()
    
    # 测试连接性
    print("\n=== 测试波卡主网连接性 ===")
    results = await endpoint_manager.test_connectivity(NetworkType.POLKADOT)
    for url, result in results.items():
        status = "成功" if result["success"] else "失败"
        print(f"{url}: {status}")
        if not result["success"]:
            print(f"  错误: {result['response']}")
    
    # 获取优化建议
    print("\n=== 优化建议 ===")
    recommendations = endpoint_manager.get_recommendations()
    for i, rec in enumerate(recommendations, 1):
        print(f"{i}. {rec}")
    
    # 导出配置和监控数据
    endpoint_manager.export_configuration("polkadot_endpoints_config.json")
    endpoint_manager.export_monitoring_data("polkadot_monitoring_data.json")

if __name__ == "__main__":
    asyncio.run(main())
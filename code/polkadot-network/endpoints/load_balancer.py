"""
波卡网络连接池和负载均衡模块
"""

import asyncio
import time
import random
import json
from typing import Dict, List, Optional, Tuple, Any, Callable
from dataclasses import dataclass, asdict
from enum import Enum
import websockets
import aiohttp
from collections import defaultdict, deque
import logging

from .config import EndpointConfig, NetworkType, Protocol, config_manager
from .health_check import HealthChecker, HealthStatus, HealthCheckResult

class LoadBalancingStrategy(Enum):
    """负载均衡策略枚举"""
    ROUND_ROBIN = "round_robin"
    WEIGHTED_ROUND_ROBIN = "weighted_round_robin"
    LEAST_CONNECTIONS = "least_connections"
    FASTEST_RESPONSE = "fastest_response"
    RANDOM = "random"
    PRIORITY = "priority"

@dataclass
class ConnectionInfo:
    """连接信息"""
    endpoint_url: str
    connection_id: str
    created_at: float
    last_used: float
    is_active: bool = True
    request_count: int = 0
    error_count: int = 0
    avg_response_time: float = 0.0

@dataclass
class LoadBalancerStats:
    """负载均衡器统计信息"""
    total_requests: int = 0
    successful_requests: int = 0
    failed_requests: int = 0
    active_connections: int = 0
    endpoint_usage: Dict[str, int] = None
    response_times: Dict[str, List[float]] = None
    
    def __post_init__(self):
        if self.endpoint_usage is None:
            self.endpoint_usage = defaultdict(int)
        if self.response_times is None:
            self.response_times = defaultdict(list)

class ConnectionPool:
    """连接池管理器"""
    
    def __init__(self, max_connections_per_endpoint: int = 10):
        self.max_connections_per_endpoint = max_connections_per_endpoint
        self.pools: Dict[str, List[ConnectionInfo]] = defaultdict(list)
        self.connection_counter = 0
        self.logger = logging.getLogger(__name__)
    
    def get_pool_size(self, endpoint_url: str) -> int:
        """获取连接池大小"""
        return len(self.pools.get(endpoint_url, []))
    
    def get_active_connections(self, endpoint_url: str) -> List[ConnectionInfo]:
        """获取活跃连接"""
        return [conn for conn in self.pools.get(endpoint_url, []) if conn.is_active]
    
    def can_create_connection(self, endpoint_url: str) -> bool:
        """检查是否可以创建新连接"""
        return self.get_pool_size(endpoint_url) < self.max_connections_per_endpoint
    
    def create_connection(self, endpoint_url: str) -> ConnectionInfo:
        """创建新连接"""
        self.connection_counter += 1
        connection = ConnectionInfo(
            endpoint_url=endpoint_url,
            connection_id=f"conn_{self.connection_counter}",
            created_at=time.time(),
            last_used=time.time()
        )
        
        self.pools[endpoint_url].append(connection)
        self.logger.debug(f"Created connection {connection.connection_id} for {endpoint_url}")
        
        return connection
    
    def release_connection(self, connection_id: str):
        """释放连接"""
        for endpoint_url, connections in self.pools.items():
            for conn in connections:
                if conn.connection_id == connection_id:
                    conn.is_active = False
                    conn.last_used = time.time()
                    self.logger.debug(f"Released connection {connection_id}")
                    break
    
    def remove_connection(self, connection_id: str):
        """移除连接"""
        for endpoint_url, connections in self.pools.items():
            self.pools[endpoint_url] = [
                conn for conn in connections if conn.connection_id != connection_id
            ]
    
    def update_connection_stats(self, connection_id: str, response_time: float, success: bool):
        """更新连接统计信息"""
        for endpoint_url, connections in self.pools.items():
            for conn in connections:
                if conn.connection_id == connection_id:
                    conn.last_used = time.time()
                    conn.request_count += 1
                    if not success:
                        conn.error_count += 1
                    
                    # 更新平均响应时间
                    if conn.request_count == 1:
                        conn.avg_response_time = response_time
                    else:
                        conn.avg_response_time = (
                            (conn.avg_response_time * (conn.request_count - 1) + response_time) 
                            / conn.request_count
                        )
                    break
    
    def get_connection_stats(self) -> Dict:
        """获取连接池统计信息"""
        stats = {}
        for endpoint_url, connections in self.pools.items():
            active_connections = [conn for conn in connections if conn.is_active]
            stats[endpoint_url] = {
                "total_connections": len(connections),
                "active_connections": len(active_connections),
                "inactive_connections": len(connections) - len(active_connections),
                "total_requests": sum(conn.request_count for conn in connections),
                "total_errors": sum(conn.error_count for conn in connections),
                "avg_response_time": sum(conn.avg_response_time for conn in connections) / len(connections) if connections else 0
            }
        return stats

class LoadBalancer:
    """负载均衡器"""
    
    def __init__(self, strategy: LoadBalancingStrategy = LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN):
        self.strategy = strategy
        self.connection_pool = ConnectionPool()
        self.round_robin_index = defaultdict(int)
        self.health_checker = HealthChecker()
        self.stats = LoadBalancerStats()
        self.logger = logging.getLogger(__name__)
    
    async def select_endpoint(self, endpoints: List[EndpointConfig]) -> Optional[EndpointConfig]:
        """根据负载均衡策略选择端点"""
        if not endpoints:
            return None
        
        # 过滤健康端点
        healthy_endpoints = []
        for endpoint in endpoints:
            if endpoint.is_active:
                health_status = self.health_checker.get_endpoint_status(endpoint.url)
                if health_status and health_status.status == HealthStatus.HEALTHY:
                    healthy_endpoints.append(endpoint)
        
        if not healthy_endpoints:
            # 如果没有健康端点，返回所有活跃端点
            healthy_endpoints = [ep for ep in endpoints if ep.is_active]
            if not healthy_endpoints:
                return None
        
        selected_endpoint = None
        
        if self.strategy == LoadBalancingStrategy.ROUND_ROBIN:
            selected_endpoint = self._round_robin_select(healthy_endpoints)
        elif self.strategy == LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN:
            selected_endpoint = self._weighted_round_robin_select(healthy_endpoints)
        elif self.strategy == LoadBalancingStrategy.LEAST_CONNECTIONS:
            selected_endpoint = self._least_connections_select(healthy_endpoints)
        elif self.strategy == LoadBalancingStrategy.FASTEST_RESPONSE:
            selected_endpoint = self._fastest_response_select(healthy_endpoints)
        elif self.strategy == LoadBalancingStrategy.RANDOM:
            selected_endpoint = self._random_select(healthy_endpoints)
        elif self.strategy == LoadBalancingStrategy.PRIORITY:
            selected_endpoint = self._priority_select(healthy_endpoints)
        
        return selected_endpoint
    
    def _round_robin_select(self, endpoints: List[EndpointConfig]) -> EndpointConfig:
        """轮询选择"""
        network_key = endpoints[0].network.value
        index = self.round_robin_index[network_key]
        selected = endpoints[index % len(endpoints)]
        self.round_robin_index[network_key] = (index + 1) % len(endpoints)
        return selected
    
    def _weighted_round_robin_select(self, endpoints: List[EndpointConfig]) -> EndpointConfig:
        """加权轮询选择"""
        total_weight = sum(ep.weight for ep in endpoints)
        if total_weight == 0:
            return random.choice(endpoints)
        
        random_weight = random.uniform(0, total_weight)
        current_weight = 0
        
        for endpoint in endpoints:
            current_weight += endpoint.weight
            if random_weight <= current_weight:
                return endpoint
        
        return endpoints[-1]
    
    def _least_connections_select(self, endpoints: List[EndpointConfig]) -> EndpointConfig:
        """最少连接选择"""
        min_connections = float('inf')
        selected = endpoints[0]
        
        for endpoint in endpoints:
            active_connections = len(self.connection_pool.get_active_connections(endpoint.url))
            if active_connections < min_connections:
                min_connections = active_connections
                selected = endpoint
        
        return selected
    
    def _fastest_response_select(self, endpoints: List[EndpointConfig]) -> EndpointConfig:
        """最快响应选择"""
        fastest_endpoint = endpoints[0]
        fastest_time = float('inf')
        
        for endpoint in endpoints:
            health_status = self.health_checker.get_endpoint_status(endpoint.url)
            if health_status and health_status.response_time < fastest_time:
                fastest_time = health_status.response_time
                fastest_endpoint = endpoint
        
        return fastest_endpoint
    
    def _random_select(self, endpoints: List[EndpointConfig]) -> EndpointConfig:
        """随机选择"""
        return random.choice(endpoints)
    
    def _priority_select(self, endpoints: List[EndpointConfig]) -> EndpointConfig:
        """优先级选择"""
        return min(endpoints, key=lambda x: x.priority)
    
    async def get_connection(self, endpoint: EndpointConfig) -> Optional[ConnectionInfo]:
        """获取连接"""
        # 检查是否可以创建新连接
        if not self.connection_pool.can_create_connection(endpoint.url):
            # 如果连接池已满，尝试获取现有连接
            active_connections = self.connection_pool.get_active_connections(endpoint.url)
            if active_connections:
                return random.choice(active_connections)
            else:
                return None
        
        # 创建新连接
        connection = self.connection_pool.create_connection(endpoint.url)
        return connection
    
    async def execute_request(self, endpoint: EndpointConfig, request_data: Dict) -> Tuple[bool, Any, float]:
        """执行请求"""
        start_time = time.time()
        connection = None
        success = False
        response = None
        
        try:
            # 获取连接
            connection = await self.get_connection(endpoint)
            if not connection:
                raise Exception("No available connection")
            
            # 执行请求
            if endpoint.protocol == Protocol.WSS:
                success, response = await self._execute_websocket_request(endpoint, request_data, connection)
            elif endpoint.protocol == Protocol.HTTPS:
                success, response = await self._execute_http_request(endpoint, request_data, connection)
            else:
                raise Exception(f"Unsupported protocol: {endpoint.protocol}")
        
        except Exception as e:
            self.logger.error(f"Request failed for {endpoint.url}: {e}")
            success = False
            response = str(e)
        
        finally:
            # 更新统计信息
            response_time = time.time() - start_time
            if connection:
                self.connection_pool.update_connection_stats(
                    connection.connection_id, response_time, success
                )
            
            self._update_stats(endpoint.url, success, response_time)
        
        return success, response, response_time
    
    async def _execute_websocket_request(self, endpoint: EndpointConfig, request_data: Dict, connection: ConnectionInfo) -> Tuple[bool, Any]:
        """执行WebSocket请求"""
        try:
            uri = endpoint.url.replace('wss://', 'wss://').replace('ws://', 'ws://')
            
            async with websockets.connect(
                uri,
                timeout=endpoint.timeout,
                max_size=2**20
            ) as websocket:
                await websocket.send(json.dumps(request_data))
                response = await websocket.recv()
                return True, json.loads(response)
        
        except Exception as e:
            return False, str(e)
    
    async def _execute_http_request(self, endpoint: EndpointConfig, request_data: Dict, connection: ConnectionInfo) -> Tuple[bool, Any]:
        """执行HTTP请求"""
        try:
            headers = {
                "Content-Type": "application/json",
                "User-Agent": "Polkadot-Client/1.0"
            }
            
            async with aiohttp.ClientSession(
                timeout=aiohttp.ClientTimeout(total=endpoint.timeout)
            ) as session:
                async with session.post(
                    endpoint.url,
                    json=request_data,
                    headers=headers
                ) as response:
                    response_text = await response.text()
                    if response.status == 200:
                        return True, json.loads(response_text)
                    else:
                        return False, f"HTTP {response.status}: {response_text}"
        
        except Exception as e:
            return False, str(e)
    
    def _update_stats(self, endpoint_url: str, success: bool, response_time: float):
        """更新统计信息"""
        self.stats.total_requests += 1
        if success:
            self.stats.successful_requests += 1
        else:
            self.stats.failed_requests += 1
        
        self.stats.endpoint_usage[endpoint_url] += 1
        self.stats.response_times[endpoint_url].append(response_time)
        
        # 保持响应时间记录在合理范围内
        if len(self.stats.response_times[endpoint_url]) > 100:
            self.stats.response_times[endpoint_url] = self.stats.response_times[endpoint_url][-100:]
    
    async def health_check_all_endpoints(self, endpoints: List[EndpointConfig]):
        """对所有端点进行健康检查"""
        await self.health_checker.check_multiple_endpoints(endpoints)
    
    def get_stats(self) -> Dict:
        """获取负载均衡器统计信息"""
        endpoint_stats = self.connection_pool.get_connection_stats()
        
        return {
            "strategy": self.strategy.value,
            "total_requests": self.stats.total_requests,
            "successful_requests": self.stats.successful_requests,
            "failed_requests": self.stats.failed_requests,
            "success_rate": self.stats.successful_requests / self.stats.total_requests if self.stats.total_requests > 0 else 0,
            "active_connections": sum(len(conns) for conns in self.connection_pool.pools.values()),
            "endpoint_usage": dict(self.stats.endpoint_usage),
            "avg_response_times": {
                url: sum(times) / len(times) if times else 0
                for url, times in self.stats.response_times.items()
            },
            "connection_pool_stats": endpoint_stats,
            "health_summary": self.health_checker.get_health_summary()
        }
    
    def set_strategy(self, strategy: LoadBalancingStrategy):
        """设置负载均衡策略"""
        self.strategy = strategy
        self.logger.info(f"Load balancing strategy changed to: {strategy.value}")
    
    def reset_stats(self):
        """重置统计信息"""
        self.stats = LoadBalancerStats()
        self.logger.info("Load balancer stats reset")

class NetworkClient:
    """网络客户端 - 整合所有功能"""
    
    def __init__(self, network: NetworkType, strategy: LoadBalancingStrategy = LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN):
        self.network = network
        self.load_balancer = LoadBalancer(strategy)
        self.config_manager = config_manager
        self.logger = logging.getLogger(__name__)
    
    async def get_healthy_endpoints(self) -> List[EndpointConfig]:
        """获取健康的端点列表"""
        endpoints = self.config_manager.get_active_endpoints(self.network)
        
        # 执行健康检查
        await self.load_balancer.health_check_all_endpoints(endpoints)
        
        # 返回健康端点
        return self.load_balancer.health_checker.get_healthy_endpoints(endpoints)
    
    async def execute_rpc_request(self, method: str, params: List = None) -> Tuple[bool, Any]:
        """执行RPC请求"""
        if params is None:
            params = []
        
        endpoints = await self.get_healthy_endpoints()
        
        if not endpoints:
            return False, "No healthy endpoints available"
        
        # 选择端点
        selected_endpoint = await self.load_balancer.select_endpoint(endpoints)
        if not selected_endpoint:
            return False, "No endpoint selected"
        
        # 准备请求数据
        request_data = {
            "jsonrpc": "2.0",
            "method": method,
            "params": params,
            "id": int(time.time())
        }
        
        # 执行请求
        success, response, response_time = await self.load_balancer.execute_request(
            selected_endpoint, request_data
        )
        
        if success:
            self.logger.info(f"RPC request {method} successful via {selected_endpoint.url} in {response_time:.3f}s")
        else:
            self.logger.warning(f"RPC request {method} failed via {selected_endpoint.url}: {response}")
        
        return success, response
    
    async def batch_rpc_requests(self, requests: List[Dict]) -> List[Tuple[bool, Any]]:
        """批量执行RPC请求"""
        results = []
        
        for request in requests:
            success, response = await self.execute_rpc_request(
                request.get("method"),
                request.get("params", [])
            )
            results.append((success, response))
        
        return results
    
    def get_client_stats(self) -> Dict:
        """获取客户端统计信息"""
        return {
            "network": self.network.value,
            "load_balancer_stats": self.load_balancer.get_stats(),
            "config_stats": self.config_manager.get_stats()
        }
    
    async def test_all_endpoints(self) -> Dict:
        """测试所有端点"""
        endpoints = self.config_manager.get_active_endpoints(self.network)
        results = {}
        
        for endpoint in endpoints:
            success, response = await self.execute_rpc_request("system_version")
            results[endpoint.url] = {
                "success": success,
                "response": response,
                "endpoint": endpoint
            }
        
        return results
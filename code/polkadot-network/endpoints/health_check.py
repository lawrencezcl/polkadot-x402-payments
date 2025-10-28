"""
波卡网络端点健康检查模块
"""

import asyncio
import time
import json
from typing import Dict, List, Optional, Tuple, Callable
from dataclasses import dataclass, asdict
from enum import Enum
import aiohttp
import websockets
from websockets.exceptions import ConnectionClosed, InvalidStatusCode
import logging

from .config import EndpointConfig, NetworkType, Protocol

class HealthStatus(Enum):
    """健康状态枚举"""
    HEALTHY = "healthy"
    UNHEALTHY = "unhealthy"
    UNKNOWN = "unknown"
    TIMEOUT = "timeout"
    ERROR = "error"

@dataclass
class HealthCheckResult:
    """健康检查结果"""
    endpoint_url: str
    status: HealthStatus
    response_time: float
    error_message: Optional[str] = None
    last_check: Optional[float] = None
    consecutive_failures: int = 0
    metadata: Optional[Dict] = None

class HealthChecker:
    """端点健康检查器"""
    
    def __init__(self, timeout: int = 30, max_retries: int = 3):
        self.timeout = timeout
        self.max_retries = max_retries
        self.health_status: Dict[str, HealthCheckResult] = {}
        self.check_history: Dict[str, List[HealthCheckResult]] = {}
        self.logger = logging.getLogger(__name__)
    
    async def check_endpoint(self, endpoint: EndpointConfig) -> HealthCheckResult:
        """检查单个端点健康状态"""
        start_time = time.time()
        result = HealthCheckResult(
            endpoint_url=endpoint.url,
            status=HealthStatus.UNKNOWN,
            response_time=0.0,
            last_check=start_time
        )
        
        try:
            if endpoint.protocol == Protocol.WSS:
                result = await self._check_websocket_endpoint(endpoint)
            elif endpoint.protocol == Protocol.HTTPS:
                result = await self._check_http_endpoint(endpoint)
            else:
                result.status = HealthStatus.ERROR
                result.error_message = f"Unsupported protocol: {endpoint.protocol}"
        
        except Exception as e:
            result.status = HealthStatus.ERROR
            result.error_message = str(e)
            self.logger.error(f"Health check failed for {endpoint.url}: {e}")
        
        result.response_time = time.time() - start_time
        
        # 更新状态记录
        self._update_health_status(result)
        
        return result
    
    async def _check_websocket_endpoint(self, endpoint: EndpointConfig) -> HealthCheckResult:
        """检查WebSocket端点"""
        result = HealthCheckResult(
            endpoint_url=endpoint.url,
            status=HealthStatus.UNKNOWN,
            response_time=0.0,
            last_check=time.time()
        )
        
        try:
            # 尝试建立WebSocket连接并发送基本查询
            uri = endpoint.url.replace('wss://', 'wss://').replace('ws://', 'ws://')
            
            async with websockets.connect(
                uri,
                timeout=endpoint.timeout,
                max_size=2**20,  # 1MB max message size
                compression=None
            ) as websocket:
                # 发送系统版本查询
                request = {
                    "id": 1,
                    "jsonrpc": "2.0",
                    "method": "system_version"
                }
                
                await websocket.send(json.dumps(request))
                
                # 等待响应，设置超时
                try:
                    response = await asyncio.wait_for(
                        websocket.recv(),
                        timeout=endpoint.timeout
                    )
                    
                    response_data = json.loads(response)
                    
                    # 检查响应是否有效
                    if "result" in response_data:
                        result.status = HealthStatus.HEALTHY
                        result.metadata = {
                            "version": response_data.get("result"),
                            "connection_established": True
                        }
                    else:
                        result.status = HealthStatus.UNHEALTHY
                        result.error_message = "Invalid response format"
                
                except asyncio.TimeoutError:
                    result.status = HealthStatus.TIMEOUT
                    result.error_message = "Request timeout"
        
        except ConnectionClosed:
            result.status = HealthStatus.UNHEALTHY
            result.error_message = "Connection closed"
        except InvalidStatusCode as e:
            result.status = HealthStatus.UNHEALTHY
            result.error_message = f"Invalid status code: {e.code}"
        except Exception as e:
            result.status = HealthStatus.ERROR
            result.error_message = str(e)
        
        return result
    
    async def _check_http_endpoint(self, endpoint: EndpointConfig) -> HealthCheckResult:
        """检查HTTP端点"""
        result = HealthCheckResult(
            endpoint_url=endpoint.url,
            status=HealthStatus.UNKNOWN,
            response_time=0.0,
            last_check=time.time()
        )
        
        try:
            # 准备RPC请求
            request_data = {
                "jsonrpc": "2.0",
                "method": "system_version",
                "params": [],
                "id": 1
            }
            
            headers = {
                "Content-Type": "application/json",
                "User-Agent": "Polkadot-HealthChecker/1.0"
            }
            
            async with aiohttp.ClientSession(
                timeout=aiohttp.ClientTimeout(total=endpoint.timeout)
            ) as session:
                
                async with session.post(
                    endpoint.url,
                    json=request_data,
                    headers=headers
                ) as response:
                    
                    if response.status == 200:
                        response_text = await response.text()
                        response_data = json.loads(response_text)
                        
                        if "result" in response_data:
                            result.status = HealthStatus.HEALTHY
                            result.metadata = {
                                "version": response_data.get("result"),
                                "status_code": response.status
                            }
                        else:
                            result.status = HealthStatus.UNHEALTHY
                            result.error_message = "Invalid response format"
                    else:
                        result.status = HealthStatus.UNHEALTHY
                        result.error_message = f"HTTP {response.status}"
        
        except asyncio.TimeoutError:
            result.status = HealthStatus.TIMEOUT
            result.error_message = "Request timeout"
        except Exception as e:
            result.status = HealthStatus.ERROR
            result.error_message = str(e)
        
        return result
    
    def _update_health_status(self, result: HealthCheckResult):
        """更新健康状态记录"""
        endpoint_url = result.endpoint_url
        
        # 更新当前状态
        self.health_status[endpoint_url] = result
        
        # 更新历史记录
        if endpoint_url not in self.check_history:
            self.check_history[endpoint_url] = []
        
        self.check_history[endpoint_url].append(result)
        
        # 保持历史记录在合理范围内
        if len(self.check_history[endpoint_url]) > 100:
            self.check_history[endpoint_url] = self.check_history[endpoint_url][-100:]
    
    async def check_multiple_endpoints(self, endpoints: List[EndpointConfig]) -> Dict[str, HealthCheckResult]:
        """批量检查端点健康状态"""
        tasks = [self.check_endpoint(endpoint) for endpoint in endpoints]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        health_results = {}
        for i, result in enumerate(results):
            if isinstance(result, Exception):
                endpoint_url = endpoints[i].url
                health_results[endpoint_url] = HealthCheckResult(
                    endpoint_url=endpoint_url,
                    status=HealthStatus.ERROR,
                    response_time=0.0,
                    error_message=str(result),
                    last_check=time.time()
                )
            else:
                health_results[result.endpoint_url] = result
        
        return health_results
    
    def get_endpoint_status(self, endpoint_url: str) -> Optional[HealthCheckResult]:
        """获取端点状态"""
        return self.health_status.get(endpoint_url)
    
    def get_healthy_endpoints(self, endpoints: List[EndpointConfig]) -> List[EndpointConfig]:
        """获取健康的端点列表"""
        healthy_endpoints = []
        for endpoint in endpoints:
            status = self.get_endpoint_status(endpoint.url)
            if status and status.status == HealthStatus.HEALTHY:
                healthy_endpoints.append(endpoint)
        return healthy_endpoints
    
    def get_unhealthy_endpoints(self, endpoints: List[EndpointConfig]) -> List[EndpointConfig]:
        """获取不健康的端点列表"""
        unhealthy_endpoints = []
        for endpoint in endpoints:
            status = self.get_endpoint_status(endpoint.url)
            if status and status.status != HealthStatus.HEALTHY:
                unhealthy_endpoints.append(endpoint)
        return unhealthy_endpoints
    
    def get_consecutive_failures(self, endpoint_url: str) -> int:
        """获取连续失败次数"""
        status = self.get_endpoint_status(endpoint_url)
        return status.consecutive_failures if status else 0
    
    def is_endpoint_healthy(self, endpoint_url: str) -> bool:
        """判断端点是否健康"""
        status = self.get_endpoint_status(endpoint_url)
        return status is not None and status.status == HealthStatus.HEALTHY
    
    def get_health_summary(self) -> Dict:
        """获取健康状态摘要"""
        total_endpoints = len(self.health_status)
        healthy_count = sum(1 for status in self.health_status.values() 
                          if status.status == HealthStatus.HEALTHY)
        unhealthy_count = sum(1 for status in self.health_status.values() 
                            if status.status == HealthStatus.UNHEALTHY)
        error_count = sum(1 for status in self.health_status.values() 
                        if status.status == HealthStatus.ERROR)
        timeout_count = sum(1 for status in self.health_status.values() 
                          if status.status == HealthStatus.TIMEOUT)
        
        return {
            "total_endpoints": total_endpoints,
            "healthy": healthy_count,
            "unhealthy": unhealthy_count,
            "errors": error_count,
            "timeouts": timeout_count,
            "health_rate": healthy_count / total_endpoints if total_endpoints > 0 else 0.0,
            "status_details": {
                url: {
                    "status": status.status.value,
                    "response_time": status.response_time,
                    "last_check": status.last_check,
                    "error_message": status.error_message
                }
                for url, status in self.health_status.items()
            }
        }
    
    def clear_history(self, endpoint_url: Optional[str] = None):
        """清除历史记录"""
        if endpoint_url:
            if endpoint_url in self.check_history:
                del self.check_history[endpoint_url]
            if endpoint_url in self.health_status:
                del self.health_status[endpoint_url]
        else:
            self.check_history.clear()
            self.health_status.clear()
    
    def export_health_report(self, file_path: str):
        """导出健康检查报告"""
        report = {
            "timestamp": time.time(),
            "summary": self.get_health_summary(),
            "detailed_results": {
                url: asdict(status) for url, status in self.health_status.items()
            }
        }
        
        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(report, f, indent=2, ensure_ascii=False, default=str)

class ContinuousHealthMonitor:
    """连续健康监控器"""
    
    def __init__(self, health_checker: HealthChecker, check_interval: int = 60):
        self.health_checker = health_checker
        self.check_interval = check_interval
        self.is_running = False
        self.monitor_task: Optional[asyncio.Task] = None
        self.endpoints_to_monitor: List[EndpointConfig] = []
        self.callbacks: List[Callable] = []
        self.logger = logging.getLogger(__name__)
    
    def add_endpoint(self, endpoint: EndpointConfig):
        """添加监控端点"""
        if endpoint not in self.endpoints_to_monitor:
            self.endpoints_to_monitor.append(endpoint)
    
    def remove_endpoint(self, endpoint: EndpointConfig):
        """移除监控端点"""
        if endpoint in self.endpoints_to_monitor:
            self.endpoints_to_monitor.remove(endpoint)
    
    def add_callback(self, callback: Callable):
        """添加状态变化回调"""
        self.callbacks.append(callback)
    
    async def _check_loop(self):
        """健康检查循环"""
        while self.is_running:
            try:
                if self.endpoints_to_monitor:
                    results = await self.health_checker.check_multiple_endpoints(
                        self.endpoints_to_monitor
                    )
                    
                    # 触发回调
                    for callback in self.callbacks:
                        try:
                            await callback(results)
                        except Exception as e:
                            self.logger.error(f"Callback error: {e}")
                
                await asyncio.sleep(self.check_interval)
            
            except Exception as e:
                self.logger.error(f"Health check loop error: {e}")
                await asyncio.sleep(self.check_interval)
    
    async def start(self):
        """开始监控"""
        if not self.is_running:
            self.is_running = True
            self.monitor_task = asyncio.create_task(self._check_loop())
            self.logger.info("Health monitoring started")
    
    async def stop(self):
        """停止监控"""
        if self.is_running:
            self.is_running = False
            if self.monitor_task:
                self.monitor_task.cancel()
                try:
                    await self.monitor_task
                except asyncio.CancelledError:
                    pass
            self.logger.info("Health monitoring stopped")
    
    def get_monitoring_stats(self) -> Dict:
        """获取监控统计信息"""
        return {
            "is_running": self.is_running,
            "monitored_endpoints": len(self.endpoints_to_monitor),
            "check_interval": self.check_interval,
            "callbacks_count": len(self.callbacks),
            "health_summary": self.health_checker.get_health_summary()
        }
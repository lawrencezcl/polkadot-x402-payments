"""
波卡网络连接状态监控模块
"""

import asyncio
import time
import json
from typing import Dict, List, Optional, Callable, Any
from dataclasses import dataclass, asdict
from enum import Enum
from collections import defaultdict, deque
import logging
import threading
from datetime import datetime, timedelta

from .config import EndpointConfig, NetworkType, Protocol, config_manager
from .health_check import HealthChecker, HealthStatus, HealthCheckResult
from .load_balancer import LoadBalancer, ConnectionInfo

class ConnectionState(Enum):
    """连接状态枚举"""
    CONNECTING = "connecting"
    CONNECTED = "connected"
    DISCONNECTED = "disconnected"
    RECONNECTING = "reconnecting"
    FAILED = "failed"
    CLOSED = "closed"

class AlertLevel(Enum):
    """告警级别枚举"""
    INFO = "info"
    WARNING = "warning"
    ERROR = "error"
    CRITICAL = "critical"

@dataclass
class ConnectionEvent:
    """连接事件"""
    event_id: str
    timestamp: float
    endpoint_url: str
    connection_id: Optional[str]
    event_type: str
    state: Optional[ConnectionState]
    message: str
    metadata: Optional[Dict] = None

@dataclass
class Alert:
    """告警信息"""
    alert_id: str
    timestamp: float
    level: AlertLevel
    title: str
    message: str
    endpoint_url: Optional[str] = None
    resolved: bool = False
    resolved_at: Optional[float] = None

@dataclass
class MonitoringMetrics:
    """监控指标"""
    endpoint_url: str
    timestamp: float
    connection_count: int
    active_connections: int
    request_rate: float
    error_rate: float
    avg_response_time: float
    availability: float
    uptime: float

class ConnectionMonitor:
    """连接状态监控器"""
    
    def __init__(self, check_interval: int = 30, retention_period: int = 3600):
        self.check_interval = check_interval
        self.retention_period = retention_period
        self.connection_states: Dict[str, ConnectionState] = {}
        self.connection_history: Dict[str, deque] = defaultdict(lambda: deque(maxlen=1000))
        self.events: deque = deque(maxlen=10000)
        self.alerts: Dict[str, Alert] = {}
        self.metrics: Dict[str, deque] = defaultdict(lambda: deque(maxlen=2880))  # 24小时数据
        self.is_monitoring = False
        self.monitor_task: Optional[asyncio.Task] = None
        self.alert_callbacks: List[Callable] = []
        self.event_callbacks: List[Callable] = []
        self.logger = logging.getLogger(__name__)
        self.lock = threading.Lock()
    
    def start_monitoring(self):
        """开始监控"""
        if not self.is_monitoring:
            self.is_monitoring = True
            self.monitor_task = asyncio.create_task(self._monitoring_loop())
            self.logger.info("Connection monitoring started")
    
    def stop_monitoring(self):
        """停止监控"""
        if self.is_monitoring:
            self.is_monitoring = False
            if self.monitor_task:
                self.monitor_task.cancel()
                try:
                    asyncio.get_event_loop().run_until_complete(self.monitor_task)
                except asyncio.CancelledError:
                    pass
            self.logger.info("Connection monitoring stopped")
    
    async def _monitoring_loop(self):
        """监控循环"""
        while self.is_monitoring:
            try:
                await self._check_all_connections()
                await self._cleanup_old_data()
                await asyncio.sleep(self.check_interval)
            except asyncio.CancelledError:
                break
            except Exception as e:
                self.logger.error(f"Monitoring loop error: {e}")
                await asyncio.sleep(self.check_interval)
    
    async def _check_all_connections(self):
        """检查所有连接状态"""
        # 这里可以集成健康检查器和负载均衡器来获取连接状态
        # 暂时模拟检查逻辑
        pass
    
    async def _cleanup_old_data(self):
        """清理过期数据"""
        current_time = time.time()
        cutoff_time = current_time - self.retention_period
        
        # 清理过期事件
        while self.events and self.events[0].timestamp < cutoff_time:
            self.events.popleft()
        
        # 清理过期告警
        expired_alerts = [
            alert_id for alert_id, alert in self.alerts.items()
            if alert.timestamp < cutoff_time and alert.resolved
        ]
        for alert_id in expired_alerts:
            del self.alerts[alert_id]
        
        # 清理过期指标
        for endpoint_url, metrics_list in self.metrics.items():
            while metrics_list and metrics_list[0].timestamp < cutoff_time:
                metrics_list.popleft()
    
    def record_connection_event(self, endpoint_url: str, event_type: str, 
                               connection_id: Optional[str] = None,
                               state: Optional[ConnectionState] = None,
                               message: str = "",
                               metadata: Optional[Dict] = None):
        """记录连接事件"""
        event = ConnectionEvent(
            event_id=f"evt_{int(time.time() * 1000000)}",
            timestamp=time.time(),
            endpoint_url=endpoint_url,
            connection_id=connection_id,
            event_type=event_type,
            state=state,
            message=message,
            metadata=metadata
        )
        
        with self.lock:
            self.events.append(event)
            
            # 更新连接状态
            if connection_id:
                connection_key = f"{endpoint_url}:{connection_id}"
                if state:
                    self.connection_states[connection_key] = state
            
            # 添加到历史记录
            self.connection_history[endpoint_url].append(event)
        
        # 触发事件回调
        for callback in self.event_callbacks:
            try:
                callback(event)
            except Exception as e:
                self.logger.error(f"Event callback error: {e}")
    
    def create_alert(self, level: AlertLevel, title: str, message: str, 
                    endpoint_url: Optional[str] = None, metadata: Optional[Dict] = None) -> str:
        """创建告警"""
        alert = Alert(
            alert_id=f"alert_{int(time.time() * 1000000)}",
            timestamp=time.time(),
            level=level,
            title=title,
            message=message,
            endpoint_url=endpoint_url,
            metadata=metadata
        )
        
        with self.lock:
            self.alerts[alert.alert_id] = alert
        
        # 触发告警回调
        for callback in self.alert_callbacks:
            try:
                callback(alert)
            except Exception as e:
                self.logger.error(f"Alert callback error: {e}")
        
        self.logger.warning(f"Alert created: {title} - {message}")
        return alert.alert_id
    
    def resolve_alert(self, alert_id: str):
        """解决告警"""
        if alert_id in self.alerts:
            with self.lock:
                self.alerts[alert_id].resolved = True
                self.alerts[alert_id].resolved_at = time.time()
            
            self.logger.info(f"Alert resolved: {alert_id}")
    
    def record_metrics(self, endpoint_url: str, connection_count: int, 
                      active_connections: int, request_rate: float,
                      error_rate: float, avg_response_time: float,
                      availability: float, uptime: float):
        """记录监控指标"""
        metrics = MonitoringMetrics(
            endpoint_url=endpoint_url,
            timestamp=time.time(),
            connection_count=connection_count,
            active_connections=active_connections,
            request_rate=request_rate,
            error_rate=error_rate,
            avg_response_time=avg_response_time,
            availability=availability,
            uptime=uptime
        )
        
        with self.lock:
            self.metrics[endpoint_url].append(metrics)
    
    def add_alert_callback(self, callback: Callable):
        """添加告警回调"""
        self.alert_callbacks.append(callback)
    
    def add_event_callback(self, callback: Callable):
        """添加事件回调"""
        self.event_callbacks.append(callback)
    
    def get_connection_state(self, endpoint_url: str, connection_id: str) -> Optional[ConnectionState]:
        """获取连接状态"""
        connection_key = f"{endpoint_url}:{connection_id}"
        return self.connection_states.get(connection_key)
    
    def get_recent_events(self, endpoint_url: Optional[str] = None, limit: int = 100) -> List[ConnectionEvent]:
        """获取最近事件"""
        with self.lock:
            if endpoint_url:
                events = list(self.connection_history.get(endpoint_url, []))
                return sorted(events, key=lambda x: x.timestamp, reverse=True)[:limit]
            else:
                events = list(self.events)
                return sorted(events, key=lambda x: x.timestamp, reverse=True)[:limit]
    
    def get_active_alerts(self, level: Optional[AlertLevel] = None) -> List[Alert]:
        """获取活跃告警"""
        with self.lock:
            alerts = [alert for alert in self.alerts.values() if not alert.resolved]
            if level:
                alerts = [alert for alert in alerts if alert.level == level]
            return sorted(alerts, key=lambda x: x.timestamp, reverse=True)
    
    def get_metrics(self, endpoint_url: str, time_range: Optional[timedelta] = None) -> List[MonitoringMetrics]:
        """获取监控指标"""
        with self.lock:
            metrics = list(self.metrics.get(endpoint_url, []))
            
            if time_range:
                cutoff_time = time.time() - time_range.total_seconds()
                metrics = [m for m in metrics if m.timestamp > cutoff_time]
            
            return sorted(metrics, key=lambda x: x.timestamp)
    
    def get_endpoint_summary(self, endpoint_url: str) -> Dict:
        """获取端点摘要"""
        with self.lock:
            recent_events = self.get_recent_events(endpoint_url, 10)
            recent_metrics = self.get_metrics(endpoint_url, timedelta(hours=1))
            active_alerts = [alert for alert in self.alerts.values() 
                           if not alert.resolved and alert.endpoint_url == endpoint_url]
            
            # 计算统计信息
            total_events = len(self.connection_history.get(endpoint_url, []))
            avg_response_time = 0
            availability = 0
            
            if recent_metrics:
                avg_response_time = sum(m.avg_response_time for m in recent_metrics) / len(recent_metrics)
                availability = sum(m.availability for m in recent_metrics) / len(recent_metrics)
            
            return {
                "endpoint_url": endpoint_url,
                "total_events": total_events,
                "recent_events": len(recent_events),
                "active_alerts": len(active_alerts),
                "avg_response_time": avg_response_time,
                "availability": availability,
                "last_event": recent_events[0].timestamp if recent_events else None,
                "connection_states": {
                    conn_id: state.value for conn_id, state in self.connection_states.items()
                    if conn_id.startswith(endpoint_url + ":")
                }
            }
    
    def get_overall_summary(self) -> Dict:
        """获取总体摘要"""
        with self.lock:
            total_events = len(self.events)
            active_alerts = len(self.get_active_alerts())
            endpoints = set()
            
            for event in self.events:
                endpoints.add(event.endpoint_url)
            
            for alert in self.alerts.values():
                if alert.endpoint_url:
                    endpoints.add(alert.endpoint_url)
            
            return {
                "total_endpoints": len(endpoints),
                "total_events": total_events,
                "active_alerts": active_alerts,
                "monitoring_active": self.is_monitoring,
                "check_interval": self.check_interval,
                "retention_period": self.retention_period,
                "timestamp": time.time()
            }
    
    def export_monitoring_data(self, file_path: str):
        """导出监控数据"""
        export_data = {
            "export_timestamp": time.time(),
            "summary": self.get_overall_summary(),
            "events": [asdict(event) for event in self.events],
            "alerts": {alert_id: asdict(alert) for alert_id, alert in self.alerts.items()},
            "metrics": {
                endpoint: [asdict(metric) for metric in metrics]
                for endpoint, metrics in self.metrics.items()
            },
            "connection_states": {
                conn_id: state.value for conn_id, state in self.connection_states.items()
            }
        }
        
        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(export_data, f, indent=2, ensure_ascii=False, default=str)

class AlertManager:
    """告警管理器"""
    
    def __init__(self, monitor: ConnectionMonitor):
        self.monitor = monitor
        self.alert_rules: List[Dict] = []
        self.logger = logging.getLogger(__name__)
    
    def add_rule(self, rule: Dict):
        """添加告警规则"""
        self.alert_rules.append(rule)
    
    def check_alerts(self, endpoint_url: str, metrics: MonitoringMetrics):
        """检查告警规则"""
        for rule in self.alert_rules:
            try:
                self._evaluate_rule(rule, endpoint_url, metrics)
            except Exception as e:
                self.logger.error(f"Rule evaluation error: {e}")
    
    def _evaluate_rule(self, rule: Dict, endpoint_url: str, metrics: MonitoringMetrics):
        """评估告警规则"""
        rule_type = rule.get("type")
        threshold = rule.get("threshold")
        comparison = rule.get("comparison", ">")
        level = AlertLevel(rule.get("level", "warning"))
        
        value = None
        metric_name = ""
        
        if rule_type == "response_time":
            value = metrics.avg_response_time
            metric_name = "平均响应时间"
        elif rule_type == "error_rate":
            value = metrics.error_rate
            metric_name = "错误率"
        elif rule_type == "availability":
            value = metrics.availability
            metric_name = "可用性"
        elif rule_type == "request_rate":
            value = metrics.request_rate
            metric_name = "请求率"
        
        if value is not None:
            triggered = False
            
            if comparison == ">" and value > threshold:
                triggered = True
            elif comparison == "<" and value < threshold:
                triggered = True
            elif comparison == ">=" and value >= threshold:
                triggered = True
            elif comparison == "<=" and value <= threshold:
                triggered = True
            elif comparison == "==" and value == threshold:
                triggered = True
            
            if triggered:
                title = f"{metric_name}告警"
                message = f"{metric_name} {value:.3f} 超过阈值 {threshold}"
                
                self.monitor.create_alert(
                    level=level,
                    title=title,
                    message=message,
                    endpoint_url=endpoint_url,
                    metadata={
                        "rule": rule,
                        "current_value": value,
                        "threshold": threshold
                    }
                )

class MonitoringDashboard:
    """监控仪表板"""
    
    def __init__(self, monitor: ConnectionMonitor):
        self.monitor = monitor
        self.logger = logging.getLogger(__name__)
    
    def get_dashboard_data(self) -> Dict:
        """获取仪表板数据"""
        summary = self.monitor.get_overall_summary()
        
        # 获取各端点摘要
        endpoint_summaries = {}
        for endpoint_url in summary.get("endpoints", set()):
            endpoint_summaries[endpoint_url] = self.monitor.get_endpoint_summary(endpoint_url)
        
        # 获取最近告警
        recent_alerts = self.monitor.get_active_alerts()[:10]
        
        # 获取最近事件
        recent_events = self.monitor.get_recent_events(limit=20)
        
        return {
            "summary": summary,
            "endpoint_summaries": endpoint_summaries,
            "recent_alerts": [asdict(alert) for alert in recent_alerts],
            "recent_events": [asdict(event) for event in recent_events],
            "timestamp": time.time()
        }
    
    def print_dashboard(self):
        """打印仪表板信息"""
        data = self.get_dashboard_data()
        
        print("\n=== 波卡网络连接监控仪表板 ===")
        print(f"监控状态: {'运行中' if data['summary']['monitoring_active'] else '已停止'}")
        print(f"总端点数: {data['summary']['total_endpoints']}")
        print(f"总事件数: {data['summary']['total_events']}")
        print(f"活跃告警: {data['summary']['active_alerts']}")
        
        print("\n=== 端点状态摘要 ===")
        for endpoint_url, summary in data['endpoint_summaries'].items():
            print(f"{endpoint_url}:")
            print(f"  最近事件: {summary['recent_events']}")
            print(f"  活跃告警: {summary['active_alerts']}")
            print(f"  平均响应时间: {summary['avg_response_time']:.3f}s")
            print(f"  可用性: {summary['availability']:.2%}")
        
        print("\n=== 最近告警 ===")
        for alert in data['recent_alerts']:
            print(f"[{alert['level'].upper()}] {alert['title']}: {alert['message']}")
        
        print("\n=== 最近事件 ===")
        for event in data['recent_events']:
            timestamp = datetime.fromtimestamp(event['timestamp']).strftime("%H:%M:%S")
            print(f"[{timestamp}] {event['event_type']}: {event['message']}")
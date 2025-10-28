# 波卡网络端点管理系统 - 快速开始指南

## 🚀 5分钟快速上手

### 1. 安装依赖
```bash
cd code/polkadot-network/endpoints
pip install aiohttp websockets
```

### 2. 运行示例
```bash
python example.py
```

### 3. 基本使用
```python
import asyncio
from polkadot_network.endpoints import get_manager, NetworkType

async def main():
    # 获取管理器
    manager = await get_manager()
    
    # 获取健康端点
    endpoints = await manager.get_healthy_endpoints(NetworkType.POLKADOT)
    print(f"发现 {len(endpoints)} 个健康端点")
    
    # 执行RPC请求
    success, result = await manager.execute_rpc_request(
        NetworkType.POLKADOT, "system_version"
    )
    
    if success:
        print(f"系统版本: {result['result']}")
    
    # 显示仪表板
    manager.print_dashboard()

asyncio.run(main())
```

## 📋 核心功能

### 端点管理
- ✅ 自动收集官方RPC端点
- ✅ 支持WSS和HTTPS协议
- ✅ 动态添加/移除端点
- ✅ 端点状态管理

### 负载均衡
- ✅ 6种负载均衡策略
- ✅ 连接池管理
- ✅ 智能故障转移
- ✅ 性能监控

### 健康检查
- ✅ 实时连接检测
- ✅ 响应时间监控
- ✅ 故障自动识别
- ✅ 连续失败跟踪

### 监控告警
- ✅ 连接状态监控
- ✅ 性能指标收集
- ✅ 智能告警系统
- ✅ 事件日志记录

## 🔧 配置管理

### 查看配置
```python
# 查看网络统计
stats = manager.get_network_stats(NetworkType.POLKADOT)
print(stats)

# 查看总体统计
overall_stats = manager.get_overall_stats()
print(overall_stats)
```

### 导入导出配置
```python
# 导出配置
manager.export_configuration("my_config.json")

# 导入配置
manager.import_configuration("my_config.json")
```

### 自定义端点
```python
from polkadot_network.endpoints import EndpointConfig, Protocol

# 添加自定义端点
custom_endpoint = EndpointConfig(
    url="wss://my-custom-endpoint.com",
    protocol=Protocol.WSS,
    network=NetworkType.POLKADOT,
    provider="MyProvider",
    priority=5,
    weight=0.8
)

manager.add_endpoint(NetworkType.POLKADOT, custom_endpoint)
```

## 🎯 负载均衡策略

### 1. 加权轮询 (推荐)
```python
from polkadot_network.endpoints import LoadBalancingStrategy

manager.set_load_balancing_strategy(
    NetworkType.POLKADOT, 
    LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN
)
```

### 2. 最少连接
```python
manager.set_load_balancing_strategy(
    NetworkType.POLKADOT, 
    LoadBalancingStrategy.LEAST_CONNECTIONS
)
```

### 3. 最快响应
```python
manager.set_load_balancing_strategy(
    NetworkType.POLKADOT, 
    LoadBalancingStrategy.FASTEST_RESPONSE
)
```

## 📊 监控和告警

### 查看告警
```python
# 获取所有活跃告警
alerts = manager.get_active_alerts()
for alert in alerts:
    print(f"[{alert.level}] {alert.title}: {alert.message}")

# 按级别过滤
critical_alerts = manager.get_active_alerts(AlertLevel.CRITICAL)
```

### 查看事件
```python
# 获取最近事件
events = manager.get_recent_events(limit=10)
for event in events:
    print(f"{event.event_type}: {event.message}")
```

### 性能指标
```python
# 获取端点指标
metrics = manager.get_endpoint_metrics("wss://rpc.polkadot.io")
for metric in metrics:
    print(f"响应时间: {metric.avg_response_time:.3f}s")
    print(f"可用性: {metric.availability:.2%}")
```

## 🔍 故障排除

### 常见问题

#### 1. 没有健康端点
```python
# 检查端点状态
health_results = await manager.check_all_endpoints_health()
for url, result in health_results.items():
    print(f"{url}: {result.status} - {result.error_message}")
```

#### 2. 连接超时
```python
# 增加超时时间
endpoint.timeout = 60  # 60秒
```

#### 3. 负载均衡无效
```python
# 检查策略设置
print(f"当前策略: {manager.load_balancers[NetworkType.POLKADOT].strategy}")
```

### 调试模式
```python
import logging
logging.basicConfig(level=logging.DEBUG)
```

## 📈 性能优化

### 1. 选择合适的负载均衡策略
- **高并发**: 使用"最少连接"
- **低延迟**: 使用"最快响应"
- **稳定性**: 使用"加权轮询"

### 2. 优化健康检查
```python
# 调整检查间隔
manager.monitor.check_interval = 30  # 30秒

# 调整超时时间
health_checker = HealthChecker(timeout=15)
```

### 3. 连接池调优
```python
# 调整最大连接数
endpoint.max_connections = 20
```

## 🧪 测试

### 运行完整测试套件
```bash
python test_suite.py
```

### 测试特定功能
```python
# 测试连接性
results = await manager.test_connectivity(NetworkType.POLKADOT)

# 批量RPC测试
requests = [
    {"method": "system_chain", "params": []},
    {"method": "system_name", "params": []},
    {"method": "system_version", "params": []}
]

results = await manager.batch_rpc_requests(NetworkType.POLKADOT, requests)
```

## 📚 更多资源

- [完整API文档](README.md)
- [配置示例](../examples/)
- [故障排除指南](README.md#故障排除)
- [性能优化建议](README.md#性能优化建议)

## 💡 提示

1. **生产环境**: 使用多个不同提供商的端点
2. **开发环境**: 使用测试网 (Westend/Rococo)
3. **监控**: 定期查看告警和性能指标
4. **配置**: 定期备份配置文件
5. **更新**: 关注端点提供商的状态更新

---

开始使用波卡网络端点管理系统，让您的应用获得更稳定、更高效的区块链连接！ 🎉
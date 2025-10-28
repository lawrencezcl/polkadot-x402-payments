# 波卡网络端点管理系统

一个完整的波卡网络端点管理和连接池系统，提供高可用的RPC连接、负载均衡、健康检查和监控功能。

## 功能特性

### 🌐 多网络支持
- **Polkadot 主网**: 官方RPC端点和第三方提供商
- **Kusama 网络**: 测试和开发环境
- **Rococo 测试网**: 平行链测试
- **Westend 测试网**: 通用测试环境

### 🔄 负载均衡
- **轮询 (Round Robin)**: 简单轮询分发
- **加权轮询 (Weighted Round Robin)**: 基于权重的智能分发
- **最少连接 (Least Connections)**: 动态负载均衡
- **最快响应 (Fastest Response)**: 基于响应时间优化
- **随机选择 (Random)**: 随机分发
- **优先级 (Priority)**: 基于优先级选择

### 🏥 健康检查
- **WebSocket 连接检测**: 实时连接状态监控
- **HTTP RPC 检测**: 端点可用性验证
- **响应时间监控**: 性能指标跟踪
- **连续失败检测**: 自动故障识别

### 📊 连接监控
- **实时状态监控**: 连接状态实时跟踪
- **性能指标收集**: 响应时间、成功率等
- **事件日志记录**: 完整的操作历史
- **告警系统**: 智能告警和通知

### ⚙️ 配置管理
- **动态配置**: 运行时配置修改
- **配置文件支持**: JSON格式配置导入导出
- **端点管理**: 添加、删除、启用、禁用端点
- **权重调整**: 动态调整端点权重

## 安装依赖

```bash
pip install aiohttp websockets asyncio
```

## 快速开始

### 基本使用

```python
import asyncio
from polkadot_network.endpoints import get_manager, NetworkType

async def main():
    # 获取管理器实例
    manager = await get_manager()
    
    # 获取健康的波卡主网端点
    endpoints = await manager.get_healthy_endpoints(NetworkType.POLKADOT)
    print(f"发现 {len(endpoints)} 个健康端点")
    
    # 执行RPC请求
    success, result = await manager.execute_rpc_request(
        NetworkType.POLKADOT, 
        "system_version"
    )
    
    if success:
        print(f"系统版本: {result['result']}")
    
    # 打印监控仪表板
    manager.print_dashboard()

asyncio.run(main())
```

### 高级使用

```python
import asyncio
from polkadot_network.endpoints import (
    get_manager, NetworkType, LoadBalancingStrategy, AlertLevel
)

async def advanced_example():
    manager = await get_manager()
    
    # 设置负载均衡策略
    manager.set_load_balancing_strategy(
        NetworkType.POLKADOT, 
        LoadBalancingStrategy.FASTEST_RESPONSE
    )
    
    # 批量RPC请求
    requests = [
        {"method": "system_chain", "params": []},
        {"method": "system_name", "params": []},
        {"method": "system_version", "params": []}
    ]
    
    results = await manager.batch_rpc_requests(NetworkType.POLKADOT, requests)
    
    # 获取活跃告警
    alerts = manager.get_active_alerts()
    for alert in alerts:
        print(f"[{alert.level.upper()}] {alert.title}: {alert.message}")
    
    # 获取优化建议
    recommendations = manager.get_recommendations()
    for rec in recommendations:
        print(f"建议: {rec}")

asyncio.run(advanced_example())
```

## 配置文件格式

### 端点配置 (JSON)

```json
{
  "polkadot": {
    "network": "polkadot",
    "name": "Polkadot",
    "chain_id": 0,
    "endpoints": [
      {
        "url": "wss://rpc.polkadot.io",
        "protocol": "wss",
        "network": "polkadot",
        "provider": "Parity",
        "priority": 1,
        "weight": 1.0,
        "max_connections": 20,
        "timeout": 30,
        "retry_count": 3,
        "is_active": true,
        "metadata": {
          "region": "global",
          "data_center": "primary"
        }
      }
    ],
    "default_endpoint": "wss://rpc.polkadot.io",
    "health_check_interval": 60,
    "connection_timeout": 30
  }
}
```

### 使用配置

```python
# 导入配置
manager.import_configuration("my_config.json")

# 导出配置
manager.export_configuration("backup_config.json")
```

## API 参考

### PolkadotEndpointManager

#### 主要方法

##### `get_healthy_endpoints(network, protocol=None)`
获取指定网络的健康端点列表。

**参数:**
- `network`: NetworkType - 网络类型
- `protocol`: Protocol, 可选 - 协议类型过滤

**返回:** List[EndpointConfig] - 健康端点列表

##### `execute_rpc_request(network, method, params=None)`
执行RPC请求。

**参数:**
- `network`: NetworkType - 网络类型
- `method`: str - RPC方法名
- `params`: List, 可选 - RPC参数

**返回:** Tuple[bool, Any] - (是否成功, 结果)

##### `batch_rpc_requests(network, requests)`
批量执行RPC请求。

**参数:**
- `network`: NetworkType - 网络类型
- `requests`: List[Dict] - 请求列表

**返回:** List[Tuple[bool, Any]] - 结果列表

#### 管理方法

##### `add_endpoint(network, endpoint)`
添加端点。

##### `remove_endpoint(network, url)`
移除端点。

##### `update_endpoint_status(network, url, is_active)`
更新端点状态。

##### `set_load_balancing_strategy(network, strategy)`
设置负载均衡策略。

#### 监控方法

##### `get_network_stats(network)`
获取网络统计信息。

##### `get_active_alerts(level=None)`
获取活跃告警。

##### `get_recent_events(endpoint_url=None, limit=100)`
获取最近事件。

##### `print_dashboard()`
打印监控仪表板。

### 数据类型

#### EndpointConfig
```python
@dataclass
class EndpointConfig:
    url: str                           # 端点URL
    protocol: Protocol                 # 协议类型
    network: NetworkType              # 网络类型
    provider: str                     # 提供商名称
    priority: int = 1                 # 优先级
    weight: float = 1.0               # 权重
    max_connections: int = 10         # 最大连接数
    timeout: int = 30                 # 超时时间
    retry_count: int = 3              # 重试次数
    is_active: bool = True            # 是否激活
    metadata: Optional[Dict] = None   # 元数据
```

#### HealthCheckResult
```python
@dataclass
class HealthCheckResult:
    endpoint_url: str                 # 端点URL
    status: HealthStatus              # 健康状态
    response_time: float              # 响应时间
    error_message: Optional[str] = None
    last_check: Optional[float] = None
    consecutive_failures: int = 0
    metadata: Optional[Dict] = None
```

## 负载均衡策略

### 1. 轮询 (Round Robin)
按顺序依次选择端点，简单高效。

```python
manager.set_load_balancing_strategy(
    NetworkType.POLKADOT, 
    LoadBalancingStrategy.ROUND_ROBIN
)
```

### 2. 加权轮询 (Weighted Round Robin)
根据端点权重进行轮询，权重高的端点获得更多请求。

```python
manager.set_load_balancing_strategy(
    NetworkType.POLKADOT, 
    LoadBalancingStrategy.WEIGHTED_ROUND_ROBIN
)
```

### 3. 最少连接 (Least Connections)
选择当前连接数最少的端点。

```python
manager.set_load_balancing_strategy(
    NetworkType.POLKADOT, 
    LoadBalancingStrategy.LEAST_CONNECTIONS
)
```

### 4. 最快响应 (Fastest Response)
选择响应时间最短的端点。

```python
manager.set_load_balancing_strategy(
    NetworkType.POLKADOT, 
    LoadBalancingStrategy.FASTEST_RESPONSE
)
```

## 健康检查

### 自动健康检查
系统会定期对所有端点进行健康检查：

- **WebSocket 端点**: 建立连接并发送 `system_version` 查询
- **HTTP 端点**: 发送 POST 请求到 RPC 端点
- **检查频率**: 默认60秒（可配置）
- **超时设置**: 默认30秒（可配置）

### 手动健康检查

```python
# 检查所有端点
health_results = await manager.check_all_endpoints_health()

# 检查特定端点
from polkadot_network.endpoints import HealthChecker
checker = HealthChecker()
result = await checker.check_endpoint(endpoint_config)
```

## 监控和告警

### 监控指标
- **连接数**: 活跃连接数、总连接数
- **请求统计**: 总请求数、成功率、错误率
- **响应时间**: 平均响应时间、响应时间分布
- **可用性**: 端点可用性百分比
- **运行时间**: 连续运行时间

### 告警规则
系统内置以下告警规则：

1. **响应时间告警**: > 5秒 (警告级别)
2. **错误率告警**: > 10% (错误级别)
3. **可用性告警**: < 95% (严重级别)
4. **请求率异常**: < 0.1 req/s (警告级别)

### 自定义告警

```python
# 添加自定义告警规则
manager.alert_manager.add_rule({
    "type": "response_time",
    "threshold": 3.0,
    "comparison": ">",
    "level": "warning"
})
```

## 性能优化建议

### 1. 端点选择
- 使用多个不同提供商的端点
- 根据地理位置选择就近端点
- 定期更新和维护端点列表

### 2. 负载均衡
- 根据实际使用情况调整权重
- 监控各端点的性能表现
- 及时停用性能差的端点

### 3. 连接池管理
- 合理设置最大连接数
- 监控连接池使用情况
- 及时清理空闲连接

### 4. 健康检查
- 调整检查频率以平衡性能和准确性
- 设置合理的超时时间
- 关注连续失败次数

## 故障排除

### 常见问题

#### 1. 连接失败
```
错误: No healthy endpoints available
```
**解决方案:**
- 检查网络连接
- 验证端点URL是否正确
- 确认防火墙设置

#### 2. 超时错误
```
错误: Request timeout
```
**解决方案:**
- 增加超时时间设置
- 选择响应更快的端点
- 检查网络延迟

#### 3. 负载均衡无效
**检查项:**
- 确认策略设置正确
- 验证端点权重配置
- 查看监控数据确认策略生效

### 调试模式

```python
import logging
logging.basicConfig(level=logging.DEBUG)

# 现在会输出详细的调试信息
```

## 示例代码

运行完整示例：

```bash
cd code/polkadot-network/endpoints
python example.py
```

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！

## 更新日志

### v1.0.0
- 初始版本发布
- 支持多网络端点管理
- 实现负载均衡功能
- 添加健康检查和监控
- 提供完整的API接口
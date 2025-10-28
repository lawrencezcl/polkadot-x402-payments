"""
波卡网络端点配置管理
"""

import os
import json
from typing import Dict, List, Optional
from dataclasses import dataclass, asdict
from enum import Enum

class NetworkType(Enum):
    """网络类型枚举"""
    POLKADOT = "polkadot"
    KUSAMA = "kusama"
    ROCOCO = "rococo"
    WESTEND = "westend"

class Protocol(Enum):
    """协议类型枚举"""
    HTTPS = "https"
    WSS = "wss"

@dataclass
class EndpointConfig:
    """端点配置"""
    url: str
    protocol: Protocol
    network: NetworkType
    provider: str
    priority: int = 1
    weight: float = 1.0
    max_connections: int = 10
    timeout: int = 30
    retry_count: int = 3
    is_active: bool = True
    metadata: Optional[Dict] = None

@dataclass
class NetworkConfig:
    """网络配置"""
    network: NetworkType
    name: str
    chain_id: int
    endpoints: List[EndpointConfig]
    default_endpoint: Optional[str] = None
    health_check_interval: int = 60
    connection_timeout: int = 30

class EndpointConfigManager:
    """端点配置管理器"""
    
    def __init__(self, config_file: Optional[str] = None):
        self.config_file = config_file or "endpoints_config.json"
        self.networks: Dict[NetworkType, NetworkConfig] = {}
        self._load_default_config()
    
    def _load_default_config(self):
        """加载默认配置"""
        # 波卡主网配置
        polkadot_endpoints = [
            EndpointConfig(
                url="wss://rpc.polkadot.io",
                protocol=Protocol.WSS,
                network=NetworkType.POLKADOT,
                provider="Parity",
                priority=1,
                weight=1.0,
                max_connections=20,
                metadata={"region": "global", "data_center": "primary"}
            ),
            EndpointConfig(
                url="wss://polkadot-rpc.dwellir.com",
                protocol=Protocol.WSS,
                network=NetworkType.POLKADOT,
                provider="Dwellir",
                priority=2,
                weight=0.9,
                max_connections=15,
                metadata={"region": "global", "data_center": "secondary"}
            ),
            EndpointConfig(
                url="wss://polkadot.api.onfinality.io/public-ws",
                protocol=Protocol.WSS,
                network=NetworkType.POLKADOT,
                provider="OnFinality",
                priority=3,
                weight=0.8,
                max_connections=10,
                metadata={"region": "asia", "data_center": "tertiary"}
            ),
            EndpointConfig(
                url="https://polkadot-rpc.publicnode.com",
                protocol=Protocol.HTTPS,
                network=NetworkType.POLKADOT,
                provider="PublicNode",
                priority=4,
                weight=0.7,
                max_connections=10,
                metadata={"region": "global", "data_center": "backup"}
            ),
            EndpointConfig(
                url="wss://1rpc.io/dot",
                protocol=Protocol.WSS,
                network=NetworkType.POLKADOT,
                provider="1RPC",
                priority=5,
                weight=0.6,
                max_connections=8,
                metadata={"region": "global", "data_center": "backup"}
            )
        ]
        
        # Kusama网络配置
        kusama_endpoints = [
            EndpointConfig(
                url="wss://kusama-rpc.polkadot.io",
                protocol=Protocol.WSS,
                network=NetworkType.KUSAMA,
                provider="Parity",
                priority=1,
                weight=1.0,
                max_connections=15,
                metadata={"region": "global", "data_center": "primary"}
            ),
            EndpointConfig(
                url="wss://kusama-rpc.dwellir.com",
                protocol=Protocol.WSS,
                network=NetworkType.KUSAMA,
                provider="Dwellir",
                priority=2,
                weight=0.9,
                max_connections=12,
                metadata={"region": "global", "data_center": "secondary"}
            ),
            EndpointConfig(
                url="wss://kusama.api.onfinality.io/public-ws",
                protocol=Protocol.WSS,
                network=NetworkType.KUSAMA,
                provider="OnFinality",
                priority=3,
                weight=0.8,
                max_connections=10,
                metadata={"region": "asia", "data_center": "tertiary"}
            )
        ]
        
        # Rococo测试网配置
        rococo_endpoints = [
            EndpointConfig(
                url="wss://rococo-rpc.polkadot.io",
                protocol=Protocol.WSS,
                network=NetworkType.ROCOCO,
                provider="Parity",
                priority=1,
                weight=1.0,
                max_connections=10,
                metadata={"region": "global", "data_center": "primary"}
            ),
            EndpointConfig(
                url="wss://rococo-rpc.dwellir.com",
                protocol=Protocol.WSS,
                network=NetworkType.ROCOCO,
                provider="Dwellir",
                priority=2,
                weight=0.9,
                max_connections=8,
                metadata={"region": "global", "data_center": "secondary"}
            )
        ]
        
        # Westend测试网配置
        westend_endpoints = [
            EndpointConfig(
                url="wss://westend-rpc.polkadot.io",
                protocol=Protocol.WSS,
                network=NetworkType.WESTEND,
                provider="Parity",
                priority=1,
                weight=1.0,
                max_connections=10,
                metadata={"region": "global", "data_center": "primary"}
            ),
            EndpointConfig(
                url="wss://westend-rpc.dwellir.com",
                protocol=Protocol.WSS,
                network=NetworkType.WESTEND,
                provider="Dwellir",
                priority=2,
                weight=0.9,
                max_connections=8,
                metadata={"region": "global", "data_center": "secondary"}
            )
        ]
        
        # 创建网络配置
        self.networks[NetworkType.POLKADOT] = NetworkConfig(
            network=NetworkType.POLKADOT,
            name="Polkadot",
            chain_id=0,
            endpoints=polkadot_endpoints,
            default_endpoint="wss://rpc.polkadot.io",
            health_check_interval=60,
            connection_timeout=30
        )
        
        self.networks[NetworkType.KUSAMA] = NetworkConfig(
            network=NetworkType.KUSAMA,
            name="Kusama",
            chain_id=2,
            endpoints=kusama_endpoints,
            default_endpoint="wss://kusama-rpc.polkadot.io",
            health_check_interval=60,
            connection_timeout=30
        )
        
        self.networks[NetworkType.ROCOCO] = NetworkConfig(
            network=NetworkType.ROCOCO,
            name="Rococo",
            chain_id=42,
            endpoints=rococo_endpoints,
            default_endpoint="wss://rococo-rpc.polkadot.io",
            health_check_interval=120,
            connection_timeout=30
        )
        
        self.networks[NetworkType.WESTEND] = NetworkConfig(
            network=NetworkType.WESTEND,
            name="Westend",
            chain_id=42,
            endpoints=westend_endpoints,
            default_endpoint="wss://westend-rpc.polkadot.io",
            health_check_interval=120,
            connection_timeout=30
        )
    
    def get_network_config(self, network: NetworkType) -> Optional[NetworkConfig]:
        """获取网络配置"""
        return self.networks.get(network)
    
    def get_active_endpoints(self, network: NetworkType) -> List[EndpointConfig]:
        """获取活跃端点列表"""
        config = self.get_network_config(network)
        if not config:
            return []
        return [ep for ep in config.endpoints if ep.is_active]
    
    def get_endpoints_by_protocol(self, network: NetworkType, protocol: Protocol) -> List[EndpointConfig]:
        """根据协议获取端点列表"""
        active_endpoints = self.get_active_endpoints(network)
        return [ep for ep in active_endpoints if ep.protocol == protocol]
    
    def get_prioritized_endpoints(self, network: NetworkType) -> List[EndpointConfig]:
        """获取按优先级排序的端点列表"""
        active_endpoints = self.get_active_endpoints(network)
        return sorted(active_endpoints, key=lambda x: (x.priority, -x.weight), reverse=True)
    
    def add_endpoint(self, network: NetworkType, endpoint: EndpointConfig):
        """添加端点"""
        if network in self.networks:
            self.networks[network].endpoints.append(endpoint)
    
    def remove_endpoint(self, network: NetworkType, url: str):
        """移除端点"""
        if network in self.networks:
            self.networks[network].endpoints = [
                ep for ep in self.networks[network].endpoints if ep.url != url
            ]
    
    def update_endpoint_status(self, network: NetworkType, url: str, is_active: bool):
        """更新端点状态"""
        if network in self.networks:
            for endpoint in self.networks[network].endpoints:
                if endpoint.url == url:
                    endpoint.is_active = is_active
                    break
    
    def save_config(self, file_path: Optional[str] = None):
        """保存配置到文件"""
        save_path = file_path or self.config_file
        
        config_data = {}
        for network_type, network_config in self.networks.items():
            config_data[network_type.value] = {
                "network": network_config.network.value,
                "name": network_config.name,
                "chain_id": network_config.chain_id,
                "endpoints": [asdict(ep) for ep in network_config.endpoints],
                "default_endpoint": network_config.default_endpoint,
                "health_check_interval": network_config.health_check_interval,
                "connection_timeout": network_config.connection_timeout
            }
        
        with open(save_path, 'w', encoding='utf-8') as f:
            json.dump(config_data, f, indent=2, ensure_ascii=False)
    
    def load_config(self, file_path: Optional[str] = None):
        """从文件加载配置"""
        load_path = file_path or self.config_file
        
        if not os.path.exists(load_path):
            return
        
        with open(load_path, 'r', encoding='utf-8') as f:
            config_data = json.load(f)
        
        # 重新构建配置对象
        for network_str, network_data in config_data.items():
            network_type = NetworkType(network_str)
            endpoints = []
            
            for ep_data in network_data["endpoints"]:
                endpoint = EndpointConfig(
                    url=ep_data["url"],
                    protocol=Protocol(ep_data["protocol"]),
                    network=NetworkType(ep_data["network"]),
                    provider=ep_data["provider"],
                    priority=ep_data.get("priority", 1),
                    weight=ep_data.get("weight", 1.0),
                    max_connections=ep_data.get("max_connections", 10),
                    timeout=ep_data.get("timeout", 30),
                    retry_count=ep_data.get("retry_count", 3),
                    is_active=ep_data.get("is_active", True),
                    metadata=ep_data.get("metadata")
                )
                endpoints.append(endpoint)
            
            self.networks[network_type] = NetworkConfig(
                network=network_type,
                name=network_data["name"],
                chain_id=network_data["chain_id"],
                endpoints=endpoints,
                default_endpoint=network_data.get("default_endpoint"),
                health_check_interval=network_data.get("health_check_interval", 60),
                connection_timeout=network_data.get("connection_timeout", 30)
            )
    
    def get_stats(self) -> Dict:
        """获取配置统计信息"""
        stats = {
            "total_networks": len(self.networks),
            "networks": {}
        }
        
        for network_type, network_config in self.networks.items():
            active_endpoints = [ep for ep in network_config.endpoints if ep.is_active]
            inactive_endpoints = [ep for ep in network_config.endpoints if not ep.is_active]
            
            stats["networks"][network_type.value] = {
                "name": network_config.name,
                "chain_id": network_config.chain_id,
                "total_endpoints": len(network_config.endpoints),
                "active_endpoints": len(active_endpoints),
                "inactive_endpoints": len(inactive_endpoints),
                "wss_endpoints": len([ep for ep in active_endpoints if ep.protocol == Protocol.WSS]),
                "https_endpoints": len([ep for ep in active_endpoints if ep.protocol == Protocol.HTTPS]),
                "default_endpoint": network_config.default_endpoint
            }
        
        return stats

# 全局配置管理器实例
config_manager = EndpointConfigManager()
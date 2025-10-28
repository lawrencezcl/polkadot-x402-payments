/**
 * 测试网间XCM通道架构设计
 * Westend-Rococo-AssetHub间的XCM通道架构
 */

export interface NetworkConfig {
  networkId: string;
  name: string;
  wsEndpoint: string;
  relayChain: string;
  paraId: number;
  isRelayChain: boolean;
  isAssetHub: boolean;
  description: string;
}

export interface ChannelConfig {
  id: string;
  name: string;
  source: string;
  destination: string;
  status: 'active' | 'inactive' | 'maintenance';
  priority: number;
  maxMessageSize: number;
  timeout: number;
  retryAttempts: number;
  description: string;
}

export interface AssetHubConfig {
  networkId: string;
  supportedAssets: string[];
  feeConfig: {
    assetId: string;
    feeRate: number;
    minFee: string;
  }[];
  trustLevel: 'full' | 'partial' | 'minimal';
}

// 网络配置
export const TESTNET_NETWORKS: Record<string, NetworkConfig> = {
  WESTEND: {
    networkId: 'westend',
    name: 'Westend Testnet',
    wsEndpoint: 'wss://westend-rpc.polkadot.io',
    relayChain: 'polkadot',
    paraId: 0,
    isRelayChain: false,
    isAssetHub: false,
    description: 'Polkadot测试网中继链'
  },
  ROCOCO: {
    networkId: 'rococo',
    name: 'Rococo Testnet',
    wsEndpoint: 'wss://rococo-rpc.polkadot.io',
    relayChain: 'polkadot',
    paraId: 0,
    isRelayChain: true,
    isAssetHub: false,
    description: 'Polkadot测试网中继链'
  },
  ASSET_HUB_ROCOCO: {
    networkId: 'asset-hub-rococo',
    name: 'Asset Hub Rococo',
    wsEndpoint: 'wss://rococo-asset-hub-rpc.polkadot.io',
    relayChain: 'rococo',
    paraId: 1000,
    isRelayChain: false,
    isAssetHub: true,
    description: 'Rococo资产中心'
  },
  ASSET_HUB_WESTEND: {
    networkId: 'asset-hub-westend',
    name: 'Asset Hub Westend',
    wsEndpoint: 'wss://westend-asset-hub-rpc.polkadot.io',
    relayChain: 'westend',
    paraId: 1000,
    isRelayChain: false,
    isAssetHub: true,
    description: 'Westend资产中心'
  }
};

// 通道配置
export const XCM_CHANNELS: Record<string, ChannelConfig> = {
  WESTEND_ROCOCO: {
    id: 'westend-rococo',
    name: 'Westend-Rococo中继通道',
    source: 'westend',
    destination: 'rococo',
    status: 'active',
    priority: 1,
    maxMessageSize: 1024 * 1024, // 1MB
    timeout: 30000, // 30秒
    retryAttempts: 3,
    description: 'Westend与Rococo之间的主要中继通道'
  },
  WESTEND_ASSET_HUB: {
    id: 'westend-asset-hub',
    name: 'Westend-AssetHub通道',
    source: 'westend',
    destination: 'asset-hub-westend',
    status: 'active',
    priority: 2,
    maxMessageSize: 512 * 1024, // 512KB
    timeout: 20000, // 20秒
    retryAttempts: 3,
    description: 'Westend与AssetHub之间的资产转移通道'
  },
  ROCOCO_ASSET_HUB: {
    id: 'rococo-asset-hub',
    name: 'Rococo-AssetHub通道',
    source: 'rococo',
    destination: 'asset-hub-rococo',
    status: 'active',
    priority: 2,
    maxMessageSize: 512 * 1024, // 512KB
    timeout: 20000, // 20秒
    retryAttempts: 3,
    description: 'Rococo与AssetHub之间的资产转移通道'
  },
  CROSS_ASSET_HUB: {
    id: 'cross-asset-hub',
    name: '跨AssetHub通道',
    source: 'asset-hub-westend',
    destination: 'asset-hub-rococo',
    status: 'maintenance',
    priority: 3,
    maxMessageSize: 256 * 1024, // 256KB
    timeout: 25000, // 25秒
    retryAttempts: 2,
    description: '两个AssetHub之间的跨网络资产转移通道'
  }
};

// 资产中心配置
export const ASSET_HUB_CONFIGS: Record<string, AssetHubConfig> = {
  'asset-hub-westend': {
    networkId: 'asset-hub-westend',
    supportedAssets: ['WND', 'DOT', 'USDT', 'USDC'],
    feeConfig: [
      { assetId: 'WND', feeRate: 0.001, minFee: '100000000' },
      { assetId: 'DOT', feeRate: 0.001, minFee: '100000000' },
      { assetId: 'USDT', feeRate: 0.002, minFee: '1000000' },
      { assetId: 'USDC', feeRate: 0.002, minFee: '1000000' }
    ],
    trustLevel: 'full'
  },
  'asset-hub-rococo': {
    networkId: 'asset-hub-rococo',
    supportedAssets: ['ROC', 'DOT', 'USDT', 'USDC'],
    feeConfig: [
      { assetId: 'ROC', feeRate: 0.001, minFee: '100000000' },
      { assetId: 'DOT', feeRate: 0.001, minFee: '100000000' },
      { assetId: 'USDT', feeRate: 0.002, minFee: '1000000' },
      { assetId: 'USDC', feeRate: 0.002, minFee: '1000000' }
    ],
    trustLevel: 'full'
  }
};

// 架构拓扑
export interface NetworkTopology {
  nodes: NetworkConfig[];
  channels: ChannelConfig[];
  relationships: Array<{
    from: string;
    to: string;
    type: 'relay' | 'asset' | 'cross';
    latency: number;
    throughput: number;
  }>;
}

export const TESTNET_TOPOLOGY: NetworkTopology = {
  nodes: Object.values(TESTNET_NETWORKS),
  channels: Object.values(XCM_CHANNELS),
  relationships: [
    {
      from: 'westend',
      to: 'rococo',
      type: 'relay',
      latency: 1000,
      throughput: 100
    },
    {
      from: 'westend',
      to: 'asset-hub-westend',
      type: 'asset',
      latency: 500,
      throughput: 200
    },
    {
      from: 'rococo',
      to: 'asset-hub-rococo',
      type: 'asset',
      latency: 500,
      throughput: 200
    },
    {
      from: 'asset-hub-westend',
      to: 'asset-hub-rococo',
      type: 'cross',
      latency: 1500,
      throughput: 50
    }
  ]
};

export class XCMArchitecture {
  private networks: Map<string, NetworkConfig>;
  private channels: Map<string, ChannelConfig>;
  private assetHubs: Map<string, AssetHubConfig>;

  constructor() {
    this.networks = new Map(Object.entries(TESTNET_NETWORKS));
    this.channels = new Map(Object.entries(XCM_CHANNELS));
    this.assetHubs = new Map(Object.entries(ASSET_HUB_CONFIGS));
  }

  /**
   * 获取网络配置
   */
  getNetwork(networkId: string): NetworkConfig | undefined {
    return this.networks.get(networkId);
  }

  /**
   * 获取所有网络
   */
  getAllNetworks(): NetworkConfig[] {
    return Array.from(this.networks.values());
  }

  /**
   * 获取通道配置
   */
  getChannel(channelId: string): ChannelConfig | undefined {
    return this.channels.get(channelId);
  }

  /**
   * 获取所有通道
   */
  getAllChannels(): ChannelConfig[] {
    return Array.from(this.channels.values());
  }

  /**
   * 获取资产中心配置
   */
  getAssetHub(assetHubId: string): AssetHubConfig | undefined {
    return this.assetHubs.get(assetHubId);
  }

  /**
   * 获取网络间的路由路径
   */
  getRoute(from: string, to: string): string[] {
    // 简化的路由算法
    if (from === to) return [from];
    
    // 直接通道检查
    const directChannel = Array.from(this.channels.values()).find(
      ch => (ch.source === from && ch.destination === to) ||
             (ch.source === to && ch.destination === from)
    );
    
    if (directChannel) {
      return [from, to];
    }
    
    // 通过中继链路由
    const fromNetwork = this.getNetwork(from);
    const toNetwork = this.getNetwork(to);
    
    if (fromNetwork && toNetwork) {
      if (fromNetwork.relayChain === toNetwork.relayChain) {
        // 同一中继链
        return [from, fromNetwork.relayChain, to];
      } else {
        // 跨中继链路由
        return [from, fromNetwork.relayChain, toNetwork.relayChain, to];
      }
    }
    
    return [from, to]; // 默认直接连接
  }

  /**
   * 检查通道是否活跃
   */
  isChannelActive(channelId: string): boolean {
    const channel = this.getChannel(channelId);
    return channel?.status === 'active';
  }

  /**
   * 获取可用的通道
   */
  getActiveChannels(): ChannelConfig[] {
    return this.getAllChannels().filter(ch => ch.status === 'active');
  }

  /**
   * 计算通道权重
   */
  calculateChannelWeight(channelId: string): number {
    const channel = this.getChannel(channelId);
    if (!channel || !this.isChannelActive(channelId)) {
      return 0;
    }
    
    return channel.priority * (1000 / channel.timeout) * (channel.maxMessageSize / 1024);
  }

  /**
   * 获取网络拓扑
   */
  getTopology(): NetworkTopology {
    return TESTNET_TOPOLOGY;
  }
}

export default XCMArchitecture;
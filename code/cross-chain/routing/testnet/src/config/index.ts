/**
 * 路由系统配置文件
 */
import { RoutingConfig } from '../types';

export const routingConfig: RoutingConfig = {
  algorithms: [
    {
      name: 'shortest-path',
      version: '1.0.0',
      description: '最短路径算法 - 优先选择跳数最少的路径',
      parameters: {
        maxHops: 5,
        preferDirect: true
      },
      enabled: true,
      weight: 0.3
    },
    {
      name: 'lowest-cost',
      version: '1.0.0',
      description: '最低成本算法 - 优先选择交易费用最低的路径',
      parameters: {
        maxCost: 0.1, // ETH
        costWeight: 0.4
      },
      enabled: true,
      weight: 0.25
    },
    {
      name: 'fastest-route',
      version: '1.0.0',
      description: '最快路径算法 - 优先选择延迟最低的路径',
      parameters: {
        maxLatency: 30000, // 30秒
        latencyWeight: 0.3
      },
      enabled: true,
      weight: 0.2
    },
    {
      name: 'most-reliable',
      version: '1.0.0',
      description: '最可靠路径算法 - 优先选择成功率最高的路径',
      parameters: {
        minSuccessRate: 0.95,
        reliabilityWeight: 0.25
      },
      enabled: true,
      weight: 0.15
    },
    {
      name: 'load-balanced',
      version: '1.0.0',
      description: '负载均衡算法 - 优先选择负载最低的路径',
      parameters: {
        maxLoad: 0.8,
        loadWeight: 0.1
      },
      enabled: true,
      weight: 0.1
    }
  ],
  loadBalancing: {
    type: 'weighted',
    weights: {
      'shortest-path': 0.3,
      'lowest-cost': 0.25,
      'fastest-route': 0.2,
      'most-reliable': 0.15,
      'load-balanced': 0.1
    },
    enabled: true
  },
  failover: {
    enabled: true,
    primaryPath: '',
    backupPaths: [],
    healthCheckInterval: 30000, // 30秒
    failureThreshold: 3,
    recoveryThreshold: 2,
    timeout: 60000, // 60秒
    retryAttempts: 3
  },
  performance: {
    maxPaths: 10,
    cacheTTL: 300000, // 5分钟
    healthCheckInterval: 60000, // 1分钟
    metricsRetention: 86400000 // 24小时
  },
  limits: {
    maxLatency: 300000, // 5分钟
    maxCost: 1.0, // 1 ETH
    maxRetries: 5,
    concurrentRoutes: 100
  },
  monitoring: {
    enabled: true,
    metricsInterval: 10000, // 10秒
    alertThresholds: {
      latency: 60000, // 1分钟
      errorRate: 0.05, // 5%
      cost: 0.5 // 0.5 ETH
    }
  }
};

// Testnet网络配置
export const testnetConfig = {
  chains: {
    polkadot: {
      id: 'polkadot-testnet',
      name: 'Polkadot Testnet',
      type: 'polkadot' as const,
      endpoint: 'wss://westend-rpc.polkadot.io',
      chainId: 420420420,
      nativeCurrency: {
        name: 'Westend',
        symbol: 'WND',
        decimals: 18
      },
      blockTime: 6000,
      status: 'active' as const,
      health: 95,
      lastBlock: 0,
      throughput: 1000
    },
    ethereum: {
      id: 'sepolia',
      name: 'Ethereum Sepolia',
      type: 'ethereum' as const,
      endpoint: 'https://sepolia.infura.io/v3/YOUR_PROJECT_ID',
      chainId: 11155111,
      nativeCurrency: {
        name: 'Sepolia Ether',
        symbol: 'ETH',
        decimals: 18
      },
      blockTime: 12000,
      status: 'active' as const,
      health: 92,
      lastBlock: 0,
      gasPrice: 20,
      throughput: 30
    },
    arbitrum: {
      id: 'arbitrum-sepolia',
      name: 'Arbitrum Sepolia',
      type: 'ethereum' as const,
      endpoint: 'https://sepolia-rollup.arbitrum.io/rpc',
      chainId: 421614,
      nativeCurrency: {
        name: 'Ethereum',
        symbol: 'ETH',
        decimals: 18
      },
      blockTime: 2000,
      status: 'active' as const,
      health: 88,
      lastBlock: 0,
      gasPrice: 1,
      throughput: 4000
    },
    optimism: {
      id: 'optimism-sepolia',
      name: 'Optimism Sepolia',
      type: 'ethereum' as const,
      endpoint: 'https://sepolia.optimism.io',
      chainId: 11155420,
      nativeCurrency: {
        name: 'Ethereum',
        symbol: 'ETH',
        decimals: 18
      },
      blockTime: 2000,
      status: 'active' as const,
      health: 85,
      lastBlock: 0,
      gasPrice: 0.001,
      throughput: 2000
    }
  },
  routeNodes: [
    {
      id: 'polkadot-relay-1',
      chainId: 'polkadot-testnet',
      type: 'relay' as const,
      endpoint: 'wss://westend-rpc.polkadot.io',
      status: 'online' as const,
      health: 95,
      latency: 150,
      throughput: 1000,
      load: 0.3,
      capacity: 1000,
      cost: 0.001,
      reliability: 0.98,
      lastUpdate: Date.now()
    },
    {
      id: 'ethereum-bridge-1',
      chainId: 'sepolia',
      type: 'bridge' as const,
      endpoint: 'https://sepolia.bridge.example.com',
      status: 'online' as const,
      health: 92,
      latency: 200,
      throughput: 30,
      load: 0.4,
      capacity: 30,
      cost: 0.01,
      reliability: 0.95,
      lastUpdate: Date.now()
    },
    {
      id: 'arbitrum-gateway-1',
      chainId: 'arbitrum-sepolia',
      type: 'gateway' as const,
      endpoint: 'https://sepolia-rollup.arbitrum.io/rpc',
      status: 'online' as const,
      health: 88,
      latency: 100,
      throughput: 4000,
      load: 0.2,
      capacity: 4000,
      cost: 0.001,
      reliability: 0.93,
      lastUpdate: Date.now()
    },
    {
      id: 'optimism-bridge-1',
      chainId: 'optimism-sepolia',
      type: 'bridge' as const,
      endpoint: 'https://sepolia.optimism.io',
      status: 'online' as const,
      health: 85,
      latency: 120,
      throughput: 2000,
      load: 0.25,
      capacity: 2000,
      cost: 0.002,
      reliability: 0.92,
      lastUpdate: Date.now()
    }
  ]
};

// 环境变量配置
export const envConfig = {
  PORT: process.env.PORT || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  DATABASE_URL: process.env.DATABASE_URL || 'sqlite:./routing.db',
  API_KEY: process.env.API_KEY || 'default-api-key',
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET || 'default-webhook-secret'
};
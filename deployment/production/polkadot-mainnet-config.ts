/**
 * 波卡主网完整配置
 * 包含详细的网络参数、RPC端点、WebSocket配置和连接设置
 */

import { NetworkConfig, ConnectionOptions, NetworkSwitchOptions } from '../../code/polkadot-network/src/types';

// 波卡主网基础配置
export const POLKADOT_MAINNET_BASE_CONFIG: NetworkConfig = {
  name: 'polkadot',
  displayName: 'Polkadot 主网',
  network: 'polkadot',
  endpoint: 'https://rpc.polkadot.io',
  wsEndpoint: 'wss://rpc.polkadot.io',
  decimals: 10,
  token: 'DOT',
  tokenSymbol: 'DOT',
  prefix: 0,
  genesisHash: '0x91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1eb49219da7a70ce90c3',
  blockExplorerUrl: 'https://polkadot.subscan.io',
  metadata: {
    networkId: 0,
    chainType: 'Live',
    ss58Format: 0,
    tokenDecimals: 10,
    tokenSymbol: ['DOT'],
    prefix: 0,
    isTestnet: false,
    color: '#E6007A',
    logo: 'https://polkadot.network/assets/img/logo-polkadot.svg',
    description: 'Polkadot主网 - 去中心化的多链区块链平台'
  }
};

// 波卡主网RPC端点配置（多个端点用于故障转移和负载均衡）
export const POLKADOT_MAINNET_RPC_ENDPOINTS = {
  // 官方端点 - 最高优先级
  official: {
    http: 'https://rpc.polkadot.io',
    ws: 'wss://rpc.polkadot.io',
    name: 'Polkadot官方',
    priority: 1,
    region: 'global',
    provider: 'Parity',
    rateLimit: {
      requestsPerSecond: 100,
      burstLimit: 200
    }
  },
  
  // Dwellir端点
  dwellir: {
    http: 'https://polkadot-rpc.dwellir.com',
    ws: 'wss://polkadot-rpc.dwellir.com',
    name: 'Dwellir',
    priority: 2,
    region: 'global',
    provider: 'Dwellir',
    rateLimit: {
      requestsPerSecond: 50,
      burstLimit: 100
    }
  },
  
  // OnFinality端点
  onfinality: {
    http: 'https://polkadot.api.onfinality.io/public-http',
    ws: 'wss://polkadot.api.onfinality.io/public-ws',
    name: 'OnFinality',
    priority: 3,
    region: 'global',
    provider: 'OnFinality',
    rateLimit: {
      requestsPerSecond: 30,
      burstLimit: 60
    }
  },
  
  // PublicNode端点
  publicnode: {
    http: 'https://polkadot.publicnode.com',
    ws: 'wss://polkadot.publicnode.com',
    name: 'PublicNode',
    priority: 4,
    region: 'global',
    provider: 'PublicNode',
    rateLimit: {
      requestsPerSecond: 20,
      burstLimit: 40
    }
  },
  
  // Automata端点
  automata: {
    http: 'https://polkadot.automata.network/api/v1/chain/rpc',
    ws: 'wss://polkadot.automata.network/api/v1/chain/ws',
    name: 'Automata',
    priority: 5,
    region: 'asia',
    provider: 'Automata',
    rateLimit: {
      requestsPerSecond: 40,
      burstLimit: 80
    }
  },
  
  // 备用端点
  backup: {
    http: 'https://polkadot-rpc.gateway.fm',
    ws: 'wss://polkadot-rpc.gateway.fm',
    name: 'Gateway.fm',
    priority: 6,
    region: 'europe',
    provider: 'Gateway.fm',
    rateLimit: {
      requestsPerSecond: 25,
      burstLimit: 50
    }
  }
};

// WebSocket连接配置
export const POLKADOT_MAINNET_WEBSOCKET_CONFIG = {
  // 连接超时设置
  connectionTimeout: 15000, // 15秒
  
  // 重连配置
  reconnect: {
    enabled: true,
    maxAttempts: 10,
    delay: 3000, // 3秒
    backoffMultiplier: 1.5,
    maxDelay: 60000 // 60秒
  },
  
  // 心跳配置
  heartbeat: {
    enabled: true,
    interval: 20000, // 20秒
    timeout: 8000   // 8秒
  },
  
  // 队列配置
  queue: {
    maxSize: 2000,
    flushInterval: 500,
    priorityQueue: true
  },
  
  // 压缩配置
  compression: {
    enabled: true,
    threshold: 2048 // 2KB
  },
  
  // 连接池配置
  connectionPool: {
    maxConnections: 5,
    minConnections: 2,
    healthCheckInterval: 30000,
    idleTimeout: 300000 // 5分钟
  }
};

// 主网特定参数
export const POLKADOT_MAINNET_NETWORK_PARAMS = {
  // 区块生产参数
  blockTime: 6000, // 6秒
  epochDuration: 3600, // 6小时 (3600 * 6秒)
  sessionDuration: 360, // 36分钟 (360 * 6秒)
  
  // 质押参数
  staking: {
    minValidatorStake: '100000000000', // 100 DOT
    minNominatorStake: '10000000000',  // 10 DOT
    maxValidatorsPerSession: 1000,
    maxNominatorsPerValidator: 256,
    maxNominators: 50000,
    maxValidators: 2000
  },
  
  // 治理参数
  governance: {
    proposalDeposit: '1000000000000', // 1000 DOT
    votingPeriod: 100800, // 7天 (100800 * 6秒)
    enactmentPeriod: 28800, // 2天 (28800 * 6秒)
    cooloffPeriod: 21600, // 1.5天 (21660 * 6秒)
    fastTrackVotingPeriod: 7200 // 12小时 (7200 * 6秒)
  },
  
  // 转账参数
  transfer: {
    baseFee: '100000000', // 0.1 DOT
    byteFee: '10000000',  // 0.01 DOT
    existentialDeposit: '1000000000', // 1 DOT
    maxTransferAmount: '1000000000000000000000000000' // 1B DOT
  },
  
  // 拍卖参数
  auctions: {
    minAuctionIncrement: '10000000000', // 10 DOT
    auctionDuration: 14400, // 1天 (14400 * 6秒)
    leasePeriodsPerSlot: 4,
    maxNumberOfAuctions: 5
  },
  
  // 智能合约参数
  contracts: {
    codeUploadCost: '100000000000', // 100 DOT
    creationCost: '10000000000',    // 10 DOT
    maxCodeSize: 65536,             // 64KB
    maxStorageBytes: 1024 * 1024 * 16 // 16MB
  }
};

// 连接测试配置
export const POLKADOT_MAINNET_CONNECTION_TEST = {
  // 测试超时
  timeout: 20000, // 20秒
  
  // 重试配置
  retry: {
    attempts: 5,
    delay: 3000
  },
  
  // 健康检查配置
  healthCheck: {
    interval: 20000, // 20秒
    timeout: 8000,   // 8秒
    endpoints: [
      'chain_getBlock',
      'system_health',
      'system_properties',
      'state_getMetadata'
    ]
  },
  
  // 性能测试配置
  performanceTest: {
    duration: 60000, // 60秒
    requestCount: 200,
    concurrentRequests: 20
  },
  
  // 压力测试配置
  stressTest: {
    duration: 300000, // 5分钟
    maxConcurrentConnections: 10,
    rampUpTime: 30000 // 30秒
  }
};

// 网络切换配置
export const POLKADOT_MAINNET_SWITCH_CONFIG: NetworkSwitchOptions = {
  preserveState: true,
  reconnectTimeout: 15000,
  fallbackEndpoints: [
    POLKADOT_MAINNET_RPC_ENDPOINTS.dwellir.ws,
    POLKADOT_MAINNET_RPC_ENDPOINTS.onfinality.ws,
    POLKADOT_MAINNET_RPC_ENDPOINTS.publicnode.ws,
    POLKADOT_MAINNET_RPC_ENDPOINTS.automata.ws,
    POLKADOT_MAINNET_RPC_ENDPOINTS.backup.ws
  ],
  validateConnection: true,
  notifyOnSwitch: true,
  preflightChecks: true,
  connectionValidationTimeout: 10000
};

// 连接选项配置
export const POLKADOT_MAINNET_CONNECTION_OPTIONS: ConnectionOptions = {
  timeout: 20000,
  retryAttempts: 8,
  retryDelay: 3000,
  enableAutoConnect: true,
  maxConnections: 5,
  enableConnectionPool: true,
  enableHealthChecks: true,
  enableMetrics: true
};

// 缓存配置
export const POLKADOT_MAINNET_CACHE_CONFIG = {
  // 缓存TTL配置（毫秒）
  ttl: {
    balance: 15000,      // 15秒
    block: 30000,        // 30秒
    metadata: 3600000,   // 1小时
    transaction: 60000,  // 1分钟
    networkInfo: 300000, // 5分钟
    constants: 86400000  // 24小时
  },
  
  // 缓存大小限制
  maxSize: {
    balance: 2000,
    block: 1000,
    metadata: 20,
    transaction: 5000,
    networkInfo: 200,
    constants: 50
  },
  
  // 压缩配置
  compression: {
    enabled: true,
    threshold: 2048
  },
  
  // 预热配置
  prewarm: {
    enabled: true,
    keys: ['system_properties', 'state_getMetadata', 'chain_getBlockHash']
  }
};

// 监控配置
export const POLKADOT_MAINNET_MONITORING_CONFIG = {
  // 指标收集间隔
  metricsInterval: 20000, // 20秒
  
  // 日志配置
  logging: {
    level: 'info',
    includeMetadata: true,
    includePerformance: true,
    includeConnectionInfo: true
  },
  
  // 告警配置
  alerts: {
    latencyThreshold: 3000,    // 3秒
    errorRateThreshold: 0.05,  // 5%
    connectionTimeout: 45000,  // 45秒
    blockDelayThreshold: 180000, // 3分钟
    memoryUsageThreshold: 0.8, // 80%
    cpuUsageThreshold: 0.8     // 80%
  },
  
  // 性能阈值
  performanceThresholds: {
    excellent: 500,   // < 0.5秒
    good: 2000,       // < 2秒
    acceptable: 5000, // < 5秒
    poor: 10000       // < 10秒
  },
  
  // 监控指标
  metrics: {
    enableLatencyTracking: true,
    enableErrorTracking: true,
    enableThroughputTracking: true,
    enableResourceTracking: true
  }
};

// 安全配置
export const POLKADOT_MAINNET_SECURITY_CONFIG = {
  // TLS配置
  tls: {
    enabled: true,
    verifyCertificate: true,
    minVersion: 'TLSv1.2',
    ciphers: [
      'TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384',
      'TLS_ECDHE_RSA_WITH_CHACHA20_POLY1305',
      'TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256'
    ]
  },
  
  // 速率限制
  rateLimit: {
    enabled: true,
    requestsPerMinute: 1000,
    burstLimit: 100,
    whitelist: [],
    blacklist: []
  },
  
  // 访问控制
  accessControl: {
    allowedOrigins: ['*'],
    allowedMethods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }
};

// 完整配置对象
export const POLKADOT_MAINNET_CONFIG = {
  ...POLKADOT_MAINNET_BASE_CONFIG,
  rpcEndpoints: POLKADOT_MAINNET_RPC_ENDPOINTS,
  websocketConfig: POLKADOT_MAINNET_WEBSOCKET_CONFIG,
  networkParams: POLKADOT_MAINNET_NETWORK_PARAMS,
  connectionTest: POLKADOT_MAINNET_CONNECTION_TEST,
  switchConfig: POLKADOT_MAINNET_SWITCH_CONFIG,
  connectionOptions: POLKADOT_MAINNET_CONNECTION_OPTIONS,
  cacheConfig: POLKADOT_MAINNET_CACHE_CONFIG,
  monitoringConfig: POLKADOT_MAINNET_MONITORING_CONFIG,
  securityConfig: POLKADOT_MAINNET_SECURITY_CONFIG
};

// 辅助函数
export const getMainnetEndpoint = (type: 'http' | 'ws' = 'ws'): string => {
  return POLKADOT_MAINNET_RPC_ENDPOINTS.official[type];
};

export const getMainnetBackupEndpoints = (type: 'http' | 'ws' = 'ws'): string[] => {
  return Object.values(POLKADOT_MAINNET_RPC_ENDPOINTS)
    .filter(endpoint => endpoint.priority > 1)
    .map(endpoint => endpoint[type]);
};

export const getMainnetEndpointByPriority = (priority: number, type: 'http' | 'ws' = 'ws'): string | null => {
  const endpoint = Object.values(POLKADOT_MAINNET_RPC_ENDPOINTS)
    .find(ep => ep.priority === priority);
  return endpoint ? endpoint[type] : null;
};

export const isMainnetHealthy = async (endpoint?: string): Promise<boolean> => {
  try {
    const testEndpoint = endpoint || getMainnetEndpoint();
    const response = await fetch(testEndpoint.replace('wss://', 'https://'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'chain_getBlock',
        params: [],
        id: 1
      })
    });
    return response.ok;
  } catch (error) {
    console.error('Polkadot主网健康检查失败:', error);
    return false;
  }
};

export const getMainnetNetworkInfo = () => {
  return {
    name: POLKADOT_MAINNET_BASE_CONFIG.name,
    displayName: POLKADOT_MAINNET_BASE_CONFIG.displayName,
    tokenSymbol: POLKADOT_MAINNET_BASE_CONFIG.tokenSymbol,
    decimals: POLKADOT_MAINNET_BASE_CONFIG.decimals,
    isTestnet: POLKADOT_MAINNET_BASE_CONFIG.metadata.isTestnet,
    genesisHash: POLKADOT_MAINNET_BASE_CONFIG.genesisHash,
    blockExplorerUrl: POLKADOT_MAINNET_BASE_CONFIG.blockExplorerUrl,
    networkId: POLKADOT_MAINNET_BASE_CONFIG.metadata.networkId,
    ss58Format: POLKADOT_MAINNET_BASE_CONFIG.metadata.ss58Format
  };
};

export const getMainnetEndpointsByRegion = (region: string, type: 'http' | 'ws' = 'ws'): string[] => {
  return Object.values(POLKADOT_MAINNET_RPC_ENDPOINTS)
    .filter(endpoint => endpoint.region === region)
    .map(endpoint => endpoint[type]);
};

export const getMainnetEndpointsByProvider = (provider: string, type: 'http' | 'ws' = 'ws'): string[] => {
  return Object.values(POLKADOT_MAINNET_RPC_ENDPOINTS)
    .filter(endpoint => endpoint.provider === provider)
    .map(endpoint => endpoint[type]);
};

export default POLKADOT_MAINNET_CONFIG;
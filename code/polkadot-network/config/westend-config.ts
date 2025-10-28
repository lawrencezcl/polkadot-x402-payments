/**
 * Westend测试网完整配置
 * 包含详细的网络参数、RPC端点、WebSocket配置和连接设置
 */

import { NetworkConfig, ConnectionOptions, NetworkSwitchOptions } from '../src/types';

// Westend测试网基础配置
export const WESTEND_BASE_CONFIG: NetworkConfig = {
  name: 'westend',
  displayName: 'Westend 测试网',
  network: 'westend',
  endpoint: 'https://westend-rpc.polkadot.io',
  wsEndpoint: 'wss://westend-rpc.polkadot.io',
  decimals: 12,
  token: 'WND',
  tokenSymbol: 'WND',
  prefix: 42,
  genesisHash: '0xe143f23803ac50e8f6f8e62695d1ce9e4e1d68aa36c1cd2cfd15340213f3423e',
  blockExplorerUrl: 'https://westend.subscan.io',
  metadata: {
    networkId: 42,
    chainType: 'Test',
    ss58Format: 42,
    tokenDecimals: 12,
    tokenSymbol: ['WND'],
    prefix: 42,
    isTestnet: true,
    faucetUrl: 'https://faucet.polkadot.io/westend',
    color: '#5744FF',
    logo: 'https://polkadot.network/assets/img/logo-polkadot.svg',
    description: 'Polkadot官方测试网，用于开发和测试'
  }
};

// Westend RPC端点配置（多个端点用于故障转移和负载均衡）
export const WESTEND_RPC_ENDPOINTS = {
  // 官方端点
  primary: {
    http: 'https://westend-rpc.polkadot.io',
    ws: 'wss://westend-rpc.polkadot.io',
    name: 'Polkadot官方',
    priority: 1
  },
  
  // Dwellir端点
  dwellir: {
    http: 'https://westend-rpc.dwellir.com',
    ws: 'wss://westend-rpc.dwellir.com',
    name: 'Dwellir',
    priority: 2
  },
  
  // OnFinality端点
  onfinality: {
    http: 'https://westend.api.onfinality.io/public-http',
    ws: 'wss://westend.api.onfinality.io/public-ws',
    name: 'OnFinality',
    priority: 3
  },
  
  // PublicNode端点
  publicnode: {
    http: 'https://westend.publicnode.com',
    ws: 'wss://westend.publicnode.com',
    name: 'PublicNode',
    priority: 4
  },
  
  // 备用端点
  backup: {
    http: 'https://rpc.westend2.io',
    ws: 'wss://rpc.westend2.io',
    name: 'Westend2',
    priority: 5
  }
};

// WebSocket连接配置
export const WESTEND_WEBSOCKET_CONFIG = {
  // 连接超时设置
  connectionTimeout: 10000, // 10秒
  
  // 重连配置
  reconnect: {
    enabled: true,
    maxAttempts: 5,
    delay: 2000, // 2秒
    backoffMultiplier: 1.5,
    maxDelay: 30000 // 30秒
  },
  
  // 心跳配置
  heartbeat: {
    enabled: true,
    interval: 30000, // 30秒
    timeout: 5000   // 5秒
  },
  
  // 队列配置
  queue: {
    maxSize: 1000,
    flushInterval: 1000
  },
  
  // 压缩配置
  compression: {
    enabled: true,
    threshold: 1024 // 1KB
  }
};

// 测试网特定参数
export const WESTEND_NETWORK_PARAMS = {
  // 区块生产参数
  blockTime: 6000, // 6秒
  epochDuration: 2400, // 4小时 (2400 * 6秒)
  sessionDuration: 600, // 1小时 (600 * 6秒)
  
  // 质押参数
  staking: {
    minValidatorStake: '1000000000000', // 1 WND
    minNominatorStake: '100000000000',  // 0.1 WND
    maxValidatorsPerSession: 1000,
    maxNominatorsPerValidator: 256
  },
  
  // 治理参数
  governance: {
    proposalDeposit: '10000000000000', // 10 WND
    votingPeriod: 50400, // 3.5天 (50400 * 6秒)
    enactmentPeriod: 28800, // 2天 (28800 * 6秒)
    cooloffPeriod: 21600 // 1.5天 (21600 * 6秒)
  },
  
  // 转账参数
  transfer: {
    baseFee: '1000000000', // 1 Gwei
    byteFee: '1000000',    // 1 Mwei
    existentialDeposit: '100000000000', // 0.1 WND
    maxTransferAmount: '1000000000000000000000000' // 1M WND
  },
  
  // 智能合约参数
  contracts: {
    codeUploadCost: '1000000000000', // 1 WND
    creationCost: '100000000000',    // 0.1 WND
    maxCodeSize: 65536,              // 64KB
    maxStorageBytes: 1024 * 1024     // 1MB
  }
};

// 连接测试配置
export const WESTEND_CONNECTION_TEST = {
  // 测试超时
  timeout: 15000, // 15秒
  
  // 重试配置
  retry: {
    attempts: 3,
    delay: 2000
  },
  
  // 健康检查配置
  healthCheck: {
    interval: 30000, // 30秒
    timeout: 5000,   // 5秒
    endpoints: [
      'chain_getBlock',
      'system_health',
      'system_properties'
    ]
  },
  
  // 性能测试配置
  performanceTest: {
    duration: 30000, // 30秒
    requestCount: 100,
    concurrentRequests: 10
  }
};

// 网络切换配置
export const WESTEND_SWITCH_CONFIG: NetworkSwitchOptions = {
  preserveState: true,
  reconnectTimeout: 10000,
  fallbackEndpoints: [
    WESTEND_RPC_ENDPOINTS.dwellir.ws,
    WESTEND_RPC_ENDPOINTS.onfinality.ws,
    WESTEND_RPC_ENDPOINTS.publicnode.ws
  ],
  validateConnection: true,
  notifyOnSwitch: true
};

// 连接选项配置
export const WESTEND_CONNECTION_OPTIONS: ConnectionOptions = {
  timeout: 15000,
  retryAttempts: 5,
  retryDelay: 2000,
  enableAutoConnect: true,
  maxConnections: 3
};

// 缓存配置
export const WESTEND_CACHE_CONFIG = {
  // 缓存TTL配置（毫秒）
  ttl: {
    balance: 30000,      // 30秒
    block: 60000,        // 1分钟
    metadata: 3600000,   // 1小时
    transaction: 120000, // 2分钟
    networkInfo: 300000  // 5分钟
  },
  
  // 缓存大小限制
  maxSize: {
    balance: 1000,
    block: 500,
    metadata: 10,
    transaction: 2000,
    networkInfo: 100
  },
  
  // 压缩配置
  compression: {
    enabled: true,
    threshold: 1024
  }
};

// 监控配置
export const WESTEND_MONITORING_CONFIG = {
  // 指标收集间隔
  metricsInterval: 30000, // 30秒
  
  // 日志配置
  logging: {
    level: 'info',
    includeMetadata: true,
    includePerformance: true
  },
  
  // 告警配置
  alerts: {
    latencyThreshold: 5000,    // 5秒
    errorRateThreshold: 0.1,   // 10%
    connectionTimeout: 30000,  // 30秒
    blockDelayThreshold: 120000 // 2分钟
  },
  
  // 性能阈值
  performanceThresholds: {
    excellent: 1000,  // < 1秒
    good: 3000,       // < 3秒
    acceptable: 5000, // < 5秒
    poor: 10000       // < 10秒
  }
};

// 完整配置对象
export const WESTEND_CONFIG = {
  ...WESTEND_BASE_CONFIG,
  rpcEndpoints: WESTEND_RPC_ENDPOINTS,
  websocketConfig: WESTEND_WEBSOCKET_CONFIG,
  networkParams: WESTEND_NETWORK_PARAMS,
  connectionTest: WESTEND_CONNECTION_TEST,
  switchConfig: WESTEND_SWITCH_CONFIG,
  connectionOptions: WESTEND_CONNECTION_OPTIONS,
  cacheConfig: WESTEND_CACHE_CONFIG,
  monitoringConfig: WESTEND_MONITORING_CONFIG
};

// 辅助函数
export const getWestendEndpoint = (type: 'http' | 'ws' = 'ws'): string => {
  return WESTEND_RPC_ENDPOINTS.primary[type];
};

export const getWestendBackupEndpoints = (type: 'http' | 'ws' = 'ws'): string[] => {
  return Object.values(WESTEND_RPC_ENDPOINTS)
    .filter(endpoint => endpoint.priority > 1)
    .map(endpoint => endpoint[type]);
};

export const isWestendHealthy = async (): Promise<boolean> => {
  try {
    const endpoint = getWestendEndpoint();
    const response = await fetch(endpoint.replace('wss://', 'https://'), {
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
    console.error('Westend健康检查失败:', error);
    return false;
  }
};

export const getWestendNetworkInfo = () => {
  return {
    name: WESTEND_BASE_CONFIG.name,
    displayName: WESTEND_BASE_CONFIG.displayName,
    tokenSymbol: WESTEND_BASE_CONFIG.tokenSymbol,
    decimals: WESTEND_BASE_CONFIG.decimals,
    isTestnet: WESTEND_BASE_CONFIG.metadata.isTestnet,
    genesisHash: WESTEND_BASE_CONFIG.genesisHash,
    faucetUrl: WESTEND_BASE_CONFIG.metadata.faucetUrl,
    blockExplorerUrl: WESTEND_BASE_CONFIG.blockExplorerUrl
  };
};

export default WESTEND_CONFIG;
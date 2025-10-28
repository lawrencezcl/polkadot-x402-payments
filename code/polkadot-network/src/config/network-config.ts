/**
 * 波卡网络配置文件
 * 支持主网、Kusama、Paseo测试网、Westend测试网和AssetHub
 */

import { NetworkConfig } from '../types';

// 主网配置
export const POLKADOT_MAINNET: NetworkConfig = {
  name: 'polkadot',
  displayName: 'Polkadot 主网',
  network: 'polkadot',
  endpoint: 'https://rpc.polkadot.io',
  wsEndpoint: 'wss://rpc.polkadot.io',
  decimals: 10,
  token: 'DOT',
  tokenSymbol: 'DOT',
  prefix: 0,
  genesisHash: '0x91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1c492800da843e8764b',
  blockExplorerUrl: 'https://polkadot.subscan.io',
  metadata: {
    networkId: 0,
    chainType: 'Live',
    ss58Format: 0,
    tokenDecimals: 10,
    tokenSymbol: ['DOT'],
    prefix: 0,
    isTestnet: false
  }
};

// Kusama 金丝雀网络配置
export const KUSAMA_NETWORK: NetworkConfig = {
  name: 'kusama',
  displayName: 'Kusama 金丝雀网络',
  network: 'kusama',
  endpoint: 'https://rpc.kusama.io',
  wsEndpoint: 'wss://rpc.kusama.io',
  decimals: 12,
  token: 'KSM',
  tokenSymbol: 'KSM',
  prefix: 2,
  genesisHash: '0xb0a8d493285c2df73290dfb7e61f870f17b41801197a149ca93695469c2bd72d',
  blockExplorerUrl: 'https://kusama.subscan.io',
  metadata: {
    networkId: 2,
    chainType: 'Live',
    ss58Format: 2,
    tokenDecimals: 12,
    tokenSymbol: ['KSM'],
    prefix: 2,
    isTestnet: false
  }
};

// Paseo 测试网配置（取代Rococo）
export const PASEO_TESTNET: NetworkConfig = {
  name: 'paseo',
  displayName: 'Paseo 测试网',
  network: 'paseo',
  endpoint: 'https://paseo-rpc.dwellir.com',
  wsEndpoint: 'wss://paseo-rpc.dwellir.com',
  decimals: 10,
  token: 'PAS',
  tokenSymbol: 'PAS',
  prefix: 42,
  genesisHash: '0x1bf2a2ecb4a868de66ea8610f2ce7c8c5c0650b26d2d67a4e47bb37983cc5b9c',
  blockExplorerUrl: 'https://paseo.subscan.io',
  metadata: {
    networkId: 42,
    chainType: 'Test',
    ss58Format: 42,
    tokenDecimals: 10,
    tokenSymbol: ['PAS'],
    prefix: 42,
    isTestnet: true,
    faucetUrl: 'https://faucet.polkadot.io/'
  }
};

// Westend 测试网配置
export const WESTEND_TESTNET: NetworkConfig = {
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
    faucetUrl: 'https://faucet.polkadot.io/westend'
  }
};

// AssetHub 配置
export const ASSETHUB_NETWORK: NetworkConfig = {
  name: 'assethub',
  displayName: 'AssetHub 资产中心',
  network: 'assethub',
  endpoint: 'https://assethub-polkadot-rpc.dwellir.com',
  wsEndpoint: 'wss://assethub-polkadot-rpc.dwellir.com',
  decimals: 10,
  token: 'DOT',
  tokenSymbol: 'DOT',
  prefix: 0,
  genesisHash: '0x68d56f15f85d3136970ec16946040bc1752654e906147f7e40382168328bfc7e',
  blockExplorerUrl: 'https://assethub.subscan.io',
  metadata: {
    networkId: 1000,
    chainType: 'Live',
    ss58Format: 0,
    tokenDecimals: 10,
    tokenSymbol: ['DOT'],
    prefix: 0,
    isTestnet: false,
    isParachain: true,
    relayChain: 'polkadot'
  }
};

// 所有网络配置集合
export const POLKADOT_NETWORKS: Record<string, NetworkConfig> = {
  polkadot: POLKADOT_MAINNET,
  kusama: KUSAMA_NETWORK,
  paseo: PASEO_TESTNET,
  westend: WESTEND_TESTNET,
  assethub: ASSETHUB_NETWORK
};

// RPC 端点配置（多个端点用于故障转移）
export const NETWORK_ENDPOINTS = {
  polkadot: [
    'wss://rpc.polkadot.io',
    'wss://polkadot-rpc.dwellir.com',
    'wss://polkadot.api.onfinality.io/public-ws',
    'wss://polkadot.publicnode.com',
    'wss://polkadot-mainnet-rpc.itrocket.net'
  ],
  kusama: [
    'wss://rpc.kusama.io',
    'wss://kusama-rpc.dwellir.com',
    'wss://kusama.api.onfinality.io/public-ws',
    'wss://kusama.publicnode.com'
  ],
  paseo: [
    'wss://paseo-rpc.dwellir.com',
    'wss://paseo.api.onfinality.io/public-ws',
    'wss://paseo.publicnode.com'
  ],
  westend: [
    'wss://westend-rpc.polkadot.io',
    'wss://westend-rpc.dwellir.com',
    'wss://westend.api.onfinality.io/public-ws',
    'wss://westend.publicnode.com'
  ],
  assethub: [
    'wss://assethub-polkadot-rpc.dwellir.com',
    'wss://assethub.api.onfinality.io/public-ws',
    'wss://assethub.publicnode.com'
  ]
};

// 网络组配置
export const NETWORK_GROUPS = {
  // 主网组
  mainnet: ['polkadot', 'kusama', 'assethub'],
  
  // 测试网组
  testnet: ['paseo', 'westend'],
  
  // 平行链组
  parachains: ['assethub'],
  
  // 所有网络
  all: ['polkadot', 'kusama', 'paseo', 'westend', 'assethub']
};

// 默认网络配置
export const DEFAULT_NETWORK = 'polkadot';

// 网络元数据配置
export const NETWORK_METADATA = {
  // 链类型
  CHAIN_TYPES: {
    LIVE: 'Live',
    TEST: 'Test',
    DEV: 'Development'
  },
  
  // 网络状态
  NETWORK_STATUS: {
    ACTIVE: 'active',
    DEPRECATED: 'deprecated',
    MAINTENANCE: 'maintenance'
  },
  
  // 区块浏览器
  EXPLORERS: {
    subscan: 'https://{network}.subscan.io',
    polkadotjs: 'https://polkadot.js.org/apps/?rpc={endpoint}#/explorer',
    statescan: 'https://{network}.statescan.io'
  }
};

// 连接配置
export const CONNECTION_CONFIG = {
  // 超时设置
  TIMEOUT: {
    SHORT: 5000,    // 5秒
    MEDIUM: 10000,  // 10秒
    LONG: 15000     // 15秒
  },
  
  // 重试配置
  RETRY: {
    ATTEMPTS: 3,
    DELAY: 2000,        // 2秒
    EXPONENTIAL_BASE: 2 // 指数退避基数
  },
  
  // 缓存配置
  CACHE: {
    BALANCE_TTL: 30000,      // 30秒
    BLOCK_TTL: 60000,        // 1分钟
    METADATA_TTL: 3600000,   // 1小时
    TRANSACTION_TTL: 120000  // 2分钟
  }
};

// 性能阈值配置
export const PERFORMANCE_THRESHOLDS = {
  // 响应时间阈值（毫秒）
  RESPONSE_TIME: {
    EXCELLENT: 1000,   // < 1秒
    GOOD: 3000,        // < 3秒
    ACCEPTABLE: 5000,  // < 5秒
    POOR: 10000        // < 10秒
  },
  
  // 错误率阈值
  ERROR_RATE: {
    EXCELLENT: 0.01,   // < 1%
    GOOD: 0.05,        // < 5%
    ACCEPTABLE: 0.10,  // < 10%
    POOR: 0.20         // < 20%
  },
  
  // 健康分数阈值
  HEALTH_SCORE: {
    EXCELLENT: 0.9,    // > 90%
    GOOD: 0.7,         // > 70%
    ACCEPTABLE: 0.5,   // > 50%
    POOR: 0.3          // > 30%
  }
};

// 网络特性配置
export const NETWORK_FEATURES = {
  // 支持的功能
  FEATURES: {
    SMART_CONTRACTS: 'smart-contracts',
    XCM: 'xcm',
    STAKING: 'staking',
    GOVERNANCE: 'governance',
    PARACHAINS: 'parachains'
  },
  
  // 网络功能支持矩阵
  SUPPORT_MATRIX: {
    polkadot: ['staking', 'governance', 'parachains'],
    kusama: ['staking', 'governance', 'parachains'],
    paseo: ['smart-contracts', 'xcm'],
    westend: ['smart-contracts', 'xcm'],
    assethub: ['smart-contracts', 'xcm']
  }
};

// 导出配置函数
export const getNetworkConfig = (networkName: string): NetworkConfig | null => {
  return POLKADOT_NETWORKS[networkName] || null;
};

export const getNetworkEndpoints = (networkName: string): string[] => {
  return NETWORK_ENDPOINTS[networkName] || [];
};

export const isTestnet = (networkName: string): boolean => {
  const config = getNetworkConfig(networkName);
  return config?.metadata.isTestnet || false;
};

export const isMainnet = (networkName: string): boolean => {
  return !isTestnet(networkName);
};

export const getNetworkDisplayName = (networkName: string): string => {
  const config = getNetworkConfig(networkName);
  return config?.displayName || networkName;
};

export const getTokenSymbol = (networkName: string): string => {
  const config = getNetworkConfig(networkName);
  return config?.tokenSymbol || 'UNKNOWN';
};

export const getDecimals = (networkName: string): number => {
  const config = getNetworkConfig(networkName);
  return config?.decimals || 10;
};

export const getNetworkGroup = (networkName: string): string | null => {
  for (const [groupName, networks] of Object.entries(NETWORK_GROUPS)) {
    if (networks.includes(networkName)) {
      return groupName;
    }
  }
  return null;
};

// 网络切换选项
export interface NetworkSwitchOptions {
  preserveState?: boolean;
  reconnectTimeout?: number;
  fallbackEndpoints?: string[];
  validateConnection?: boolean;
  notifyOnSwitch?: boolean;
}

// 网络验证配置
export const NETWORK_VALIDATION = {
  // 必需字段
  REQUIRED_FIELDS: [
    'name',
    'displayName',
    'wsEndpoint',
    'tokenSymbol',
    'decimals',
    'prefix'
  ],
  
  // 验证规则
  VALIDATION_RULES: {
    name: {
      pattern: /^[a-z0-9-]+$/,
      minLength: 1,
      maxLength: 50
    },
    wsEndpoint: {
      pattern: /^wss?:\/\/.+/,
      required: true
    },
    decimals: {
      min: 0,
      max: 18
    },
    prefix: {
      min: 0,
      max: 255
    }
  }
};

export default {
  POLKADOT_NETWORKS,
  NETWORK_ENDPOINTS,
  NETWORK_GROUPS,
  DEFAULT_NETWORK,
  CONNECTION_CONFIG,
  PERFORMANCE_THRESHOLDS,
  NETWORK_FEATURES,
  getNetworkConfig,
  getNetworkEndpoints,
  isTestnet,
  isMainnet,
  getNetworkDisplayName,
  getTokenSymbol,
  getDecimals,
  getNetworkGroup
};
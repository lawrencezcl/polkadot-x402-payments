/**
 * Rococo测试网连接配置
 * 波卡平行链测试网配置，支持平行链开发和测试
 */

import { NetworkConfig } from '../src/types';

// Rococo测试网基础配置
export const ROCOCO_TESTNET: NetworkConfig = {
  name: 'rococo',
  displayName: 'Rococo 平行链测试网',
  network: 'rococo',
  endpoint: 'https://rococo-rpc.polkadot.io',
  wsEndpoint: 'wss://rococo-rpc.polkadot.io',
  decimals: 12,
  token: 'ROC',
  tokenSymbol: 'ROC',
  prefix: 42,
  genesisHash: '0xe1bbc7a9b15cf3b1e93fc31c6219c86d7b967680c1976ebd27a6c0b71cfddce8',
  blockExplorerUrl: 'https://rococo.subscan.io',
  metadata: {
    networkId: 42,
    chainType: 'Test',
    ss58Format: 42,
    tokenDecimals: 12,
    tokenSymbol: ['ROC'],
    prefix: 42,
    isTestnet: true,
    faucetUrl: 'https://faucet.polkadot.io/rococo',
    isParachain: true,
    relayChain: 'rococo',
    // 平行链相关配置
    parachainConfig: {
      enabled: true,
      requireRegistration: false,
      maxParachains: 100
    }
  }
};

// Rococo RPC端点配置（多个端点用于故障转移）
export const ROCOCO_ENDPOINTS = [
  'wss://rococo-rpc.polkadot.io',
  'wss://rococo.api.onfinality.io/public-ws',
  'wss://rococo.publicnode.com',
  'wss://rococo-rpc.dwellir.com',
  'wss://rococo-mainnet-rpc.itrocket.net'
];

// 平行链配置
export const PARACHAIN_CONFIGS = {
  // Rococo上运行的常用平行链
  rococoParachains: {
    // Statemint - 资产平行链
    statemint: {
      id: 1000,
      name: 'Statemint',
      displayName: 'Statemint 资产平行链',
      wsEndpoint: 'wss://statemint-rococo-rpc.paritytech.net',
      isActive: true,
      description: '资产平行链，用于发行和管理资产',
      features: ['assets', 'nfts', 'uniques']
    },
    
    // Statemine - 测试资产平行链
    statemine: {
      id: 1000,
      name: 'Statemine',
      displayName: 'Statemine 测试资产平行链',
      wsEndpoint: 'wss://statemine-rococo-rpc.paritytech.net',
      isActive: true,
      description: '测试资产平行链，用于测试资产功能',
      features: ['assets', 'nfts', 'uniques']
    },
    
    // Contracts - 智能合约平行链
    contracts: {
      id: 1002,
      name: 'Contracts',
      displayName: 'Rococo Contracts 平行链',
      wsEndpoint: 'wss://contracts-rococo.para.subspace.io',
      isActive: true,
      description: '智能合约平行链，支持WebAssembly合约',
      features: ['contracts', 'evm']
    },
    
    // Tick - 测试平行链
    tick: {
      id: 100,
      name: 'Tick',
      displayName: 'Tick 测试平行链',
      wsEndpoint: 'wss://tick-rococo-rpc.paritytech.net',
      isActive: true,
      description: '基础测试平行链',
      features: ['basic']
    },
    
    // Trick - 测试平行链
    trick: {
      id: 110,
      name: 'Trick',
      displayName: 'Trick 测试平行链',
      wsEndpoint: 'wss://trick-rococo-rpc.paritytech.net',
      isActive: true,
      description: '基础测试平行链',
      features: ['basic']
    },
    
    // Track - 测试平行链
    track: {
      id: 120,
      name: 'Track',
      displayName: 'Track 测试平行链',
      wsEndpoint: 'wss://track-rococo-rpc.paritytech.net',
      isActive: true,
      description: '基础测试平行链',
      features: ['basic']
    },
    
    // Mandala - Acala测试网
    mandala: {
      id: 1000,
      name: 'Mandala',
      displayName: 'Mandala Acala测试网',
      wsEndpoint: 'wss://mandala.polkafoundry.com',
      isActive: true,
      description: 'Acala网络测试环境',
      features: ['defi', 'staking']
    },
    
    // Karura - Acala金丝雀网络
    karura: {
      id: 2000,
      name: 'Karura',
      displayName: 'Karura Acala金丝雀网络',
      wsEndpoint: 'wss://karura-rococo-rpc.aca-staging.network',
      isActive: true,
      description: 'Acala金丝雀网络测试环境',
      features: ['defi', 'staking', 'liquidStaking']
    }
  }
};

// 平行链状态监控配置
export const PARACHAIN_MONITORING = {
  // 监控间隔（毫秒）
  monitoringInterval: 30000, // 30秒
  
  // 健康检查阈值
  healthThresholds: {
    responseTime: 5000,      // 5秒响应时间阈值
    blockProductionTime: 60000, // 1分钟区块生产时间阈值
    errorRate: 0.1           // 10%错误率阈值
  },
  
  // 告警配置
  alerts: {
    connectionFailure: true,
    slowResponse: true,
    blockProductionDelay: true,
    highErrorRate: true
  }
};

// XCM配置
export const XCM_CONFIG = {
  // XCM版本
  versions: ['v2', 'v3'],
  
  // 跨链消息配置
  messaging: {
    enabled: true,
    maxMessageSize: 1024 * 1024, // 1MB
    maxMessageCount: 100
  },
  
  // 跨链资产配置
  assets: {
    roc: {
      symbol: 'ROC',
      decimals: 12,
      minBalance: 1,
      existentialDeposit: 1000000000000 // 1 ROC
    }
  }
};

// 连接配置
export const ROCOCO_CONNECTION_CONFIG = {
  // 超时设置
  TIMEOUT: {
    SHORT: 5000,    // 5秒
    MEDIUM: 10000,  // 10秒
    LONG: 15000     // 15秒
  },
  
  // 重试配置
  RETRY: {
    ATTEMPTS: 3,
    DELAY: 2000,
    EXPONENTIAL_BASE: 2
  },
  
  // 缓存配置
  CACHE: {
    BALANCE_TTL: 30000,      // 30秒
    BLOCK_TTL: 60000,        // 1分钟
    METADATA_TTL: 3600000,   // 1小时
    TRANSACTION_TTL: 120000, // 2分钟
    PARACHAIN_TTL: 300000    // 5分钟
  }
};

// 性能监控配置
export const ROCOCO_MONITORING_CONFIG = {
  // 性能指标收集间隔
  metricsInterval: 60000, // 1分钟
  
  // 性能阈值
  thresholds: {
    responseTime: {
      excellent: 1000,   // < 1秒
      good: 3000,        // < 3秒
      acceptable: 5000,  // < 5秒
      poor: 10000        // < 10秒
    },
    errorRate: {
      excellent: 0.01,   // < 1%
      good: 0.05,        // < 5%
      acceptable: 0.10,  // < 10%
      poor: 0.20         // < 20%
    },
    healthScore: {
      excellent: 0.9,    // > 90%
      good: 0.7,         // > 70%
      acceptable: 0.5,   // > 50%
      poor: 0.3          // > 30%
    }
  }
};

// 网络特性配置
export const ROCOCO_FEATURES = {
  // 支持的功能
  FEATURES: {
    SMART_CONTRACTS: 'smart-contracts',
    XCM: 'xcm',
    STAKING: 'staking',
    GOVERNANCE: 'governance',
    PARACHAINS: 'parachains',
    ASSETS: 'assets',
    NFTs: 'nfts',
    UNIQUES: 'uniques',
    EVM: 'evm',
    DEFI: 'defi',
    LIQUID_STAKING: 'liquidStaking'
  },
  
  // 网络功能支持矩阵
  SUPPORT_MATRIX: {
    rococo: [
      'smart-contracts',
      'xcm',
      'parachains',
      'assets',
      'nfts',
      'uniques'
    ],
    statemint: ['assets', 'nfts', 'uniques'],
    statemine: ['assets', 'nfts', 'uniques'],
    contracts: ['contracts', 'evm'],
    tick: ['basic'],
    trick: ['basic'],
    track: ['basic'],
    mandala: ['defi', 'staking'],
    karura: ['defi', 'staking', 'liquidStaking']
  }
};

// 验证配置
export const ROCOCO_VALIDATION = {
  // 必需字段
  REQUIRED_FIELDS: [
    'name',
    'displayName',
    'wsEndpoint',
    'tokenSymbol',
    'decimals',
    'prefix',
    'genesisHash'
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
    },
    genesisHash: {
      pattern: /^0x[a-fA-F0-9]{64}$/,
      required: true
    }
  }
};

// 辅助函数
export const getRococoConfig = (): NetworkConfig => {
  return ROCOCO_TESTNET;
};

export const getRococoEndpoints = (): string[] => {
  return ROCOCO_ENDPOINTS;
};

export const getParachainConfig = (parachainName?: string) => {
  if (!parachainName) {
    return PARACHAIN_CONFIGS.rococoParachains;
  }
  return PARACHAIN_CONFIGS.rococoParachains[parachainName] || null;
};

export const isParachainActive = (parachainName: string): boolean => {
  const config = getParachainConfig(parachainName);
  return config?.isActive || false;
};

export const getParachainFeatures = (parachainName: string): string[] => {
  const config = getParachainConfig(parachainName);
  return config?.features || [];
};

export const getActiveParachains = (): string[] => {
  return Object.entries(PARACHAIN_CONFIGS.rococoParachains)
    .filter(([_, config]) => config.isActive)
    .map(([name, _]) => name);
};

export const validateRococoConfig = (config: any): boolean => {
  if (!config) return false;
  
  return ROCOCO_VALIDATION.REQUIRED_FIELDS.every(field => {
    return config.hasOwnProperty(field) && config[field] !== null && config[field] !== undefined;
  });
};

export const getRococoHealthStatus = async (endpoint: string) => {
  const startTime = Date.now();
  
  try {
    // 这里应该实现实际的健康检查逻辑
    // 暂时返回模拟数据
    const responseTime = Date.now() - startTime;
    
    return {
      endpoint,
      isHealthy: responseTime < 5000,
      responseTime,
      lastCheck: Date.now(),
      error: null
    };
  } catch (error) {
    return {
      endpoint,
      isHealthy: false,
      responseTime: Date.now() - startTime,
      lastCheck: Date.now(),
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
};

export default {
  ROCOCO_TESTNET,
  ROCOCO_ENDPOINTS,
  PARACHAIN_CONFIGS,
  PARACHAIN_MONITORING,
  XCM_CONFIG,
  ROCOCO_CONNECTION_CONFIG,
  ROCOCO_MONITORING_CONFIG,
  ROCOCO_FEATURES,
  ROCOCO_VALIDATION,
  getRococoConfig,
  getRococoEndpoints,
  getParachainConfig,
  isParachainActive,
  getParachainFeatures,
  getActiveParachains,
  validateRococoConfig,
  getRococoHealthStatus
};
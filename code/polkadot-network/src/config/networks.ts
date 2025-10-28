import { NetworkConfig } from '../types';

export const NETWORKS: Record<string, NetworkConfig> = {
  polkadot: {
    name: 'polkadot',
    displayName: 'Polkadot',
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
      prefix: 0
    }
  },
  
  kusama: {
    name: 'kusama',
    displayName: 'Kusama',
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
      prefix: 2
    }
  },

  westend: {
    name: 'westend',
    displayName: 'Westend',
    network: 'westend',
    endpoint: 'https://rpc-westend.near.org',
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
      prefix: 42
    }
  },

  rococo: {
    name: 'rococo',
    displayName: 'Rococo',
    network: 'rococo',
    endpoint: 'https://rococo-rpc.polkadot.io',
    wsEndpoint: 'wss://rococo-rpc.polkadot.io',
    decimals: 12,
    token: 'ROC',
    tokenSymbol: 'ROC',
    prefix: 42,
    genesisHash: '0x6408c77353a166db62a284e6c05de68d2133c6c15b3eb7e46b4c4b8f64cd6212',
    blockExplorerUrl: 'https://rococo.subscan.io',
    metadata: {
      networkId: 42,
      chainType: 'Test',
      ss58Format: 42,
      tokenDecimals: 12,
      tokenSymbol: ['ROC'],
      prefix: 42
    }
  },

  statemine: {
    name: 'statemine',
    displayName: 'Statemine',
    network: 'statemine',
    endpoint: 'https://statemine-rpc.polkadot.io',
    wsEndpoint: 'wss://statemine-rpc.polkadot.io',
    decimals: 12,
    token: 'KSM',
    tokenSymbol: 'KSM',
    prefix: 2,
    genesisHash: '0x48239ef139d4e36ac9ff934fddb58bd309bd6920804a129f20b496c54c00d77e',
    blockExplorerUrl: 'https://statemine.subscan.io',
    metadata: {
      networkId: 2,
      chainType: 'Live',
      ss58Format: 2,
      tokenDecimals: 12,
      tokenSymbol: ['KSM'],
      prefix: 2
    }
  },

  assethub: {
    name: 'assethub',
    displayName: 'AssetHub Testnet',
    network: 'assethub',
    endpoint: 'https://assethub-tnet-rpc.polkadot.io',
    wsEndpoint: 'wss://assethub-tnet-rpc.polkadot.io',
    decimals: 12,
    token: 'DOT',
    tokenSymbol: 'DOT',
    prefix: 42,
    genesisHash: '0x46ee89cc65e40c3ec5d070b9c3eb239753dc5b11c32c077bdf784a469ccf3a6e',
    blockExplorerUrl: 'https://assethub.subscan.io',
    metadata: {
      networkId: 42,
      chainType: 'Test',
      ss58Format: 42,
      tokenDecimals: 12,
      tokenSymbol: ['DOT'],
      prefix: 42,
      paraId: 1000,
      relayChain: 'westend'
    }
  }
};

export const DEFAULT_NETWORK = 'polkadot';

export const NETWORK_ENDPOINTS = {
  polkadot: [
    'wss://rpc.polkadot.io',
    'wss://polkadot-rpc.dwellir.com',
    'wss://polkadot.api.onfinality.io/public-ws',
    'wss://polkadot.publicnode.com'
  ],
  kusama: [
    'wss://rpc.kusama.io',
    'wss://kusama-rpc.dwellir.com',
    'wss://kusama.api.onfinality.io/public-ws',
    'wss://kusama.publicnode.com'
  ],
  westend: [
    'wss://westend-rpc.polkadot.io',
    'wss://westend-rpc.dwellir.com',
    'wss://westend.api.onfinality.io/public-ws'
  ],
  rococo: [
    'wss://rococo-rpc.polkadot.io',
    'wss://rococo.api.onfinality.io/public-ws'
  ],
  statemine: [
    'wss://statemine-rpc.polkadot.io',
    'wss://statemine-rpc.dwellir.com'
  ],
  assethub: [
    'wss://assethub-tnet-rpc.polkadot.io',
    'wss://westend-assethub-rpc.polkadot.io',
    'wss://assethub.api.onfinality.io/public-ws',
    'wss://assethub-rpc.dwellir.com'
  ]
};

export const NETWORK_HEALTH_CHECK_INTERVAL = 30000; // 30秒
export const CONNECTION_TIMEOUT = 10000; // 10秒
export const RETRY_ATTEMPTS = 3;
export const RETRY_DELAY = 2000; // 2秒

export const CACHE_CONFIG = {
  ttl: 300000, // 5分钟
  maxSize: 1000,
  enableCompression: true
};

export const BALANCE_CACHE_TTL = 30000; // 30秒
export const BLOCK_CACHE_TTL = 60000; // 1分钟
export const TRANSACTION_CACHE_TTL = 120000; // 2分钟

export const PERFORMANCE_THRESHOLDS = {
  responseTime: 5000, // 5秒
  errorRate: 0.05, // 5%
  minHealthScore: 0.7 // 70%
};
/**
 * 测试网络配置
 */

export interface TestnetConfig {
  chainId: number;
  name: string;
  rpcUrl: string;
  wsUrl: string;
  bridgeContract: string;
  tokenContract: string;
  confirmations: number;
  blockTime: number;
  nativeCurrency: string;
  explorerUrl: string;
  gasPrice: string;
  gasLimit: number;
}

export const TESTNET_NETWORKS: Record<string, TestnetConfig> = {
  // Polkadot测试网
  polkadot: {
    chainId: 0,
    name: 'Polkadot Testnet',
    rpcUrl: 'wss://westend-rpc.polkadot.io',
    wsUrl: 'wss://westend-rpc.polkadot.io',
    bridgeContract: '0x1234567890123456789012345678901234567890',
    tokenContract: '0x0987654321098765432109876543210987654321',
    confirmations: 6,
    blockTime: 6000,
    nativeCurrency: 'DOT',
    explorerUrl: 'https://westend.subscan.io',
    gasPrice: '1000000000',
    gasLimit: 21000
  },
  
  // Rococo测试网
  rococo: {
    chainId: 1,
    name: 'Rococo Testnet',
    rpcUrl: 'wss://rococo-rpc.polkadot.io',
    wsUrl: 'wss://rococo-rpc.polkadot.io',
    bridgeContract: '0x1234567890123456789012345678901234567891',
    tokenContract: '0x0987654321098765432109876543210987654322',
    confirmations: 6,
    blockTime: 6000,
    nativeCurrency: 'ROC',
    explorerUrl: 'https://rococo.subscan.io',
    gasPrice: '1000000000',
    gasLimit: 21000
  },
  
  // 以太坊测试网
  ethereum: {
    chainId: 5,
    name: 'Goerli Testnet',
    rpcUrl: 'https://goerli.infura.io/v3/YOUR_INFURA_KEY',
    wsUrl: 'wss://goerli.infura.io/ws/v3/YOUR_INFURA_KEY',
    bridgeContract: '0x1234567890123456789012345678901234567892',
    tokenContract: '0x0987654321098765432109876543210987654323',
    confirmations: 12,
    blockTime: 12000,
    nativeCurrency: 'ETH',
    explorerUrl: 'https://goerli.etherscan.io',
    gasPrice: '20000000000',
    gasLimit: 21000
  }
};

export const TESTNET_ASSETS = {
  DOT: {
    symbol: 'DOT',
    name: 'Polkadot',
    decimals: 10,
    contractAddress: '0x1234567890123456789012345678901234567890',
    chainId: 0,
    minAmount: '1000000000', // 0.1 DOT
    maxAmount: '1000000000000000000', // 100 DOT
    feeRate: 0.001, // 0.1%
    exchangeRate: '1.0'
  },
  
  ROC: {
    symbol: 'ROC',
    name: 'Rococo',
    decimals: 18,
    contractAddress: '0x0987654321098765432109876543210987654321',
    chainId: 1,
    minAmount: '100000000000000000', // 0.1 ROC
    maxAmount: '1000000000000000000000', // 1000 ROC
    feeRate: 0.001, // 0.1%
    exchangeRate: '1.0'
  },
  
  USDT: {
    symbol: 'USDT',
    name: 'Tether USD',
    decimals: 6,
    contractAddress: '0x1234567890123456789012345678901234567893',
    chainId: 5,
    minAmount: '1000000', // 1 USDT
    maxAmount: '1000000000000', // 1M USDT
    feeRate: 0.0005, // 0.05%
    exchangeRate: '1.0'
  },
  
  ETH: {
    symbol: 'ETH',
    name: 'Ethereum',
    decimals: 18,
    contractAddress: null,
    chainId: 5,
    minAmount: '100000000000000000', // 0.1 ETH
    maxAmount: '100000000000000000000', // 100 ETH
    feeRate: 0.002, // 0.2%
    exchangeRate: '3000.0'
  }
};

export const CROSS_CHAIN_ROUTES = [
  {
    fromChain: 0, // Polkadot
    toChain: 1,   // Rococo
    supportedAssets: ['DOT', 'ROC'],
    fee: '0.001',
    estimatedTime: 300 // 5 minutes
  },
  {
    fromChain: 0, // Polkadot
    toChain: 5,   // Ethereum
    supportedAssets: ['DOT', 'USDT'],
    fee: '0.002',
    estimatedTime: 600 // 10 minutes
  },
  {
    fromChain: 1, // Rococo
    toChain: 5,   // Ethereum
    supportedAssets: ['ROC', 'USDT'],
    fee: '0.0015',
    estimatedTime: 450 // 7.5 minutes
  }
];

export const TESTNET_LIMITS = {
  maxTransferAmount: '1000000000000000000000', // 1000 tokens
  minTransferAmount: '1000000000000000', // 0.001 tokens
  maxTransfersPerDay: 1000,
  maxTransfersPerHour: 100,
  maxTransfersPerMinute: 10,
  dailyVolumeLimit: '10000000000000000000000', // 10,000 tokens
  hourlyVolumeLimit: '1000000000000000000000', // 1,000 tokens
  minuteVolumeLimit: '100000000000000000000' // 100 tokens
};

export const TESTNET_TIMEOUTS = {
  transferLockTimeout: 1800000, // 30 minutes
  transferUnlockTimeout: 3600000, // 1 hour
  transferCompletionTimeout: 7200000, // 2 hours
  verificationTimeout: 300000, // 5 minutes
  bridgeTimeout: 900000 // 15 minutes
};

export const TESTNET_MONITORING = {
  alertThresholds: {
    failedTransfersPercentage: 5, // 5%
    averageTransferTime: 600000, // 10 minutes
    networkLatency: 5000, // 5 seconds
    gasPriceSpike: 2.0 // 2x normal
  },
  metricsRetention: 7 * 24 * 60 * 60 * 1000, // 7 days
  healthCheckInterval: 30000, // 30 seconds
  monitoringInterval: 60000 // 1 minute
};
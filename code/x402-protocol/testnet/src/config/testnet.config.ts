/**
 * 测试网配置文件
 * 包含Westend、Rococo和AssetHub测试网的配置参数
 */

export interface TestnetConfig {
  network: 'westend' | 'rococo' | 'assethub';
  name: string;
  rpcUrl: string;
  wsUrl: string;
  ss58Format: number;
  decimals: number;
  tokenSymbol: string;
  blockTime: number;
  blockExplorer: string;
  faucetUrl?: string;
  x402: {
    facilitatorAddress: string;
    merchantAddress: string;
    protocolFee: number;
    minAmount: string;
    maxAmount: string;
    timeoutBlocks: number;
    confirmations: number;
  };
  http402: {
    port: number;
    corsOrigins: string[];
    rateLimit: {
      windowMs: number;
      max: number;
    };
    timeout: number;
  };
  monitoring: {
    healthCheckInterval: number;
    metricsInterval: number;
    alertThresholds: {
      blockTime: number;
      failedTransactions: number;
      latency: number;
    };
  };
}

export const TESTNET_CONFIGS: Record<string, TestnetConfig> = {
  westend: {
    network: 'westend',
    name: 'Westend Testnet',
    rpcUrl: 'https://westend-rpc.polkadot.io',
    wsUrl: 'wss://westend-rpc.polkadot.io',
    ss58Format: 42,
    decimals: 12,
    tokenSymbol: 'WND',
    blockTime: 6000,
    blockExplorer: 'https://westend.subscan.io',
    faucetUrl: 'https://westend-faucet.paritytech.info',
    x402: {
      facilitatorAddress: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      merchantAddress: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
      protocolFee: 1000000000000, // 1 WND in smallest unit
      minAmount: '1000000000000', // 1 WND
      maxAmount: '100000000000000000', // 100 WND
      timeoutBlocks: 50,
      confirmations: 2,
    },
    http402: {
      port: 3001,
      corsOrigins: ['http://localhost:3000', 'http://localhost:5173'],
      rateLimit: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 100, // limit each IP to 100 requests per windowMs
      },
      timeout: 30000,
    },
    monitoring: {
      healthCheckInterval: 30000, // 30 seconds
      metricsInterval: 60000, // 1 minute
      alertThresholds: {
        blockTime: 12000, // 12 seconds
        failedTransactions: 10,
        latency: 5000, // 5 seconds
      },
    },
  },
  rococo: {
    network: 'rococo',
    name: 'Rococo Testnet',
    rpcUrl: 'https://rococo-rpc.polkadot.io',
    wsUrl: 'wss://rococo-rpc.polkadot.io',
    ss58Format: 42,
    decimals: 12,
    tokenSymbol: 'ROC',
    blockTime: 6000,
    blockExplorer: 'https://rococo.subscan.io',
    faucetUrl: 'https://rococo-faucet.paritytech.info',
    x402: {
      facilitatorAddress: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      merchantAddress: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
      protocolFee: 500000000000, // 0.5 ROC
      minAmount: '500000000000', // 0.5 ROC
      maxAmount: '50000000000000000', // 50 ROC
      timeoutBlocks: 30,
      confirmations: 1,
    },
    http402: {
      port: 3002,
      corsOrigins: ['http://localhost:3000', 'http://localhost:5173'],
      rateLimit: {
        windowMs: 15 * 60 * 1000,
        max: 150,
      },
      timeout: 25000,
    },
    monitoring: {
      healthCheckInterval: 25000,
      metricsInterval: 50000,
      alertThresholds: {
        blockTime: 10000,
        failedTransactions: 15,
        latency: 4000,
      },
    },
  },
  assethub: {
    network: 'assethub',
    name: 'AssetHub Testnet',
    rpcUrl: 'https://assethub-rococo-rpc.polkadot.io',
    wsUrl: 'wss://assethub-rococo-rpc.polkadot.io',
    ss58Format: 42,
    decimals: 12,
    tokenSymbol: 'ACA',
    blockTime: 12000,
    blockExplorer: 'https://assethub-rococo.subscan.io',
    faucetUrl: 'https://assethub-faucet.paritytech.info',
    x402: {
      facilitatorAddress: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      merchantAddress: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
      protocolFee: 200000000000, // 0.2 ACA
      minAmount: '200000000000', // 0.2 ACA
      maxAmount: '20000000000000000', // 20 ACA
      timeoutBlocks: 20,
      confirmations: 3,
    },
    http402: {
      port: 3003,
      corsOrigins: ['http://localhost:3000', 'http://localhost:5173'],
      rateLimit: {
        windowMs: 15 * 60 * 1000,
        max: 200,
      },
      timeout: 20000,
    },
    monitoring: {
      healthCheckInterval: 20000,
      metricsInterval: 30000,
      alertThresholds: {
        blockTime: 18000,
        failedTransactions: 5,
        latency: 3000,
      },
    },
  },
};

export function getTestnetConfig(network?: string): TestnetConfig {
  const config = network || process.env.TESTNET_NETWORK || 'westend';
  
  if (!TESTNET_CONFIGS[config]) {
    throw new Error(`Unknown testnet configuration: ${config}`);
  }
  
  return TESTNET_CONFIGS[config];
}

export function getAllTestnetConfigs(): TestnetConfig[] {
  return Object.values(TESTNET_CONFIGS);
}
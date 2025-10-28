import { NetworkConfig, ContractConfig } from './types';

// 网络配置
export const NETWORK_CONFIGS: { [key: string]: NetworkConfig } = {
  development: {
    name: 'Development',
    rpcUrl: 'ws://localhost:9944',
    chainId: 0,
    decimals: 12,
    symbol: 'DEV'
  },
  rococo: {
    name: 'Rococo',
    rpcUrl: 'wss://rococo-rpc.polkadot.io',
    chainId: 21,
    decimals: 12,
    symbol: 'ROC'
  },
  kusama: {
    name: 'Kusama',
    rpcUrl: 'wss://kusama-rpc.polkadot.io',
    chainId: 2,
    decimals: 12,
    symbol: 'KSM'
  },
  polkadot: {
    name: 'Polkadot',
    rpcUrl: 'wss://rpc.polkadot.io',
    chainId: 0,
    decimals: 10,
    symbol: 'DOT'
  }
};

// 合约配置
export const CONTRACT_CONFIGS: { [key: string]: ContractConfig } = {
  development: {
    address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
    abi: {
      messages: {
        createPayment: {
          args: [
            { name: 'recipient', type: 'AccountId' },
            { name: 'amount', type: 'Balance' },
            { name: 'expiry', type: 'u64' },
            { name: 'description', type: 'String' },
            { name: 'paymentType', type: 'PaymentType' },
            { name: 'metadata', type: 'String' }
          ]
        },
        executePayment: {
          args: [{ name: 'paymentId', type: 'Hash' }]
        },
        cancelPayment: {
          args: [{ name: 'paymentId', type: 'Hash' }]
        },
        getPayment: {
          args: [{ name: 'paymentId', type: 'Hash' }]
        },
        deposit: {
          args: [{ name: 'amount', type: 'Balance' }]
        },
        withdraw: {
          args: [{ name: 'amount', type: 'Balance' }]
        },
        getContractInfo: {
          args: []
        },
        getBalance: {
          args: [{ name: 'account', type: 'AccountId' }]
        }
      }
    },
    network: 'development'
  },
  rococo: {
    address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
    abi: {
      messages: {
        createPayment: {
          args: [
            { name: 'recipient', type: 'AccountId' },
            { name: 'amount', type: 'Balance' },
            { name: 'expiry', type: 'u64' },
            { name: 'description', type: 'String' },
            { name: 'paymentType', type: 'PaymentType' },
            { name: 'metadata', type: 'String' }
          ]
        },
        executePayment: {
          args: [{ name: 'paymentId', type: 'Hash' }]
        },
        cancelPayment: {
          args: [{ name: 'paymentId', type: 'Hash' }]
        },
        getPayment: {
          args: [{ name: 'paymentId', type: 'Hash' }]
        },
        deposit: {
          args: [{ name: 'amount', type: 'Balance' }]
        },
        withdraw: {
          args: [{ name: 'amount', type: 'Balance' }]
        },
        getContractInfo: {
          args: []
        },
        getBalance: {
          args: [{ name: 'account', type: 'AccountId' }]
        }
      }
    },
    network: 'rococo'
  }
};

// SDK配置选项
export interface SDKConfig {
  network: string;
  contract: string;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
  gasLimitMultiplier: number;
  enableLogging: boolean;
  enableMetrics: boolean;
  eventPollingInterval: number;
  transactionTimeout: number;
}

export const DEFAULT_SDK_CONFIG: SDKConfig = {
  network: 'development',
  contract: 'development',
  timeout: 30000,
  retryAttempts: 3,
  retryDelay: 1000,
  gasLimitMultiplier: 1.2,
  enableLogging: true,
  enableMetrics: true,
  eventPollingInterval: 5000,
  transactionTimeout: 60000
};

// Gas配置
export interface GasConfig {
  createPayment: { refTime: number; proofSize: number };
  executePayment: { refTime: number; proofSize: number };
  cancelPayment: { refTime: number; proofSize: number };
  deposit: { refTime: number; proofSize: number };
  withdraw: { refTime: number; proofSize: number };
  pauseContract: { refTime: number; proofSize: number };
  unpauseContract: { refTime: number; proofSize: number };
}

export const DEFAULT_GAS_CONFIG: GasConfig = {
  createPayment: { refTime: 1000000000, proofSize: 200000 },
  executePayment: { refTime: 800000000, proofSize: 150000 },
  cancelPayment: { refTime: 600000000, proofSize: 100000 },
  deposit: { refTime: 500000000, proofSize: 100000 },
  withdraw: { refTime: 500000000, proofSize: 100000 },
  pauseContract: { refTime: 300000000, proofSize: 50000 },
  unpauseContract: { refTime: 300000000, proofSize: 50000 }
};

// 事件配置
export interface EventConfig {
  paymentCreated: boolean;
  paymentExecuted: boolean;
  paymentCancelled: boolean;
  paymentCompleted: boolean;
  depositCompleted: boolean;
  withdrawCompleted: boolean;
  contractPaused: boolean;
  contractUnpaused: boolean;
  error: boolean;
}

export const DEFAULT_EVENT_CONFIG: EventConfig = {
  paymentCreated: true,
  paymentExecuted: true,
  paymentCancelled: true,
  paymentCompleted: true,
  depositCompleted: true,
  withdrawCompleted: true,
  contractPaused: true,
  contractUnpaused: true,
  error: true
};

export function getNetworkConfig(network: string): NetworkConfig {
  const config = NETWORK_CONFIGS[network];
  if (!config) {
    throw new Error(`网络配置不存在: ${network}`);
  }
  return config;
}

export function getContractConfig(contract: string): ContractConfig {
  const config = CONTRACT_CONFIGS[contract];
  if (!config) {
    throw new Error(`合约配置不存在: ${contract}`);
  }
  return config;
}

export function createSDKConfig(overrides: Partial<SDKConfig> = {}): SDKConfig {
  return { ...DEFAULT_SDK_CONFIG, ...overrides };
}
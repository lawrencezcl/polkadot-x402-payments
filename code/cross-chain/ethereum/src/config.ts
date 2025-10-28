import { BridgeConfig } from './types';
import * as dotenv from 'dotenv';

dotenv.config();

export const ETHEREUM_CONFIGS = {
  MAINNET: {
    networkId: 1,
    rpcUrl: process.env.ETHEREUM_MAINNET_RPC || 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
    wsUrl: process.env.ETHEREUM_MAINNET_WS || 'wss://mainnet.infura.io/ws/v3/YOUR_PROJECT_ID',
    privateKey: process.env.ETHEREUM_PRIVATE_KEY,
    gasPrice: 20000000000, // 20 gwei
    gasLimit: 21000,
    confirmations: 12,
    timeout: 300000 // 5 minutes
  },
  GOERLI: {
    networkId: 5,
    rpcUrl: process.env.ETHEREUM_GOERLI_RPC || 'https://goerli.infura.io/v3/YOUR_PROJECT_ID',
    wsUrl: process.env.ETHEREUM_GOERLI_WS || 'wss://goerli.infura.io/ws/v3/YOUR_PROJECT_ID',
    privateKey: process.env.ETHEREUM_PRIVATE_KEY,
    gasPrice: 1000000000, // 1 gwei
    gasLimit: 21000,
    confirmations: 5,
    timeout: 180000 // 3 minutes
  },
  SEPOLIA: {
    networkId: 11155111,
    rpcUrl: process.env.ETHEREUM_SEPOLIA_RPC || 'https://sepolia.infura.io/v3/YOUR_PROJECT_ID',
    wsUrl: process.env.ETHEREUM_SEPOLIA_WS || 'wss://sepolia.infura.io/ws/v3/YOUR_PROJECT_ID',
    privateKey: process.env.ETHEREUM_PRIVATE_KEY,
    gasPrice: 2000000000, // 2 gwei
    gasLimit: 21000,
    confirmations: 3,
    timeout: 120000 // 2 minutes
  }
};

export const BRIDGE_CONFIGS: { [key: string]: BridgeConfig } = {
  MAINNET: {
    ethereum: ETHEREUM_CONFIGS.MAINNET,
    contractAddress: process.env.BRIDGE_CONTRACT_MAINNET || '0x...',
    minAmount: '0.001',
    maxAmount: '1000',
    feeRate: 0.001 // 0.1%
  },
  GOERLI: {
    ethereum: ETHEREUM_CONFIGS.GOERLI,
    contractAddress: process.env.BRIDGE_CONTRACT_GOERLI || '0x...',
    minAmount: '0.001',
    maxAmount: '100',
    feeRate: 0.001
  },
  SEPOLIA: {
    ethereum: ETHEREUM_CONFIGS.SEPOLIA,
    contractAddress: process.env.BRIDGE_CONTRACT_SEPOLIA || '0x...',
    minAmount: '0.001',
    maxAmount: '10',
    feeRate: 0.001
  }
};

export const DEFAULT_CONFIG = BRIDGE_CONFIGS.SEPOLIA;

export const CONTRACT_ABI = [
  // 资产锁定事件
  {
    "anonymous": false,
    "inputs": [
      {"indexed": true, "internalType": "bytes32", "name": "transactionId", "type": "bytes32"},
      {"indexed": true, "internalType": "address", "name": "sender", "type": "address"},
      {"indexed": false, "internalType": "uint256", "name": "amount", "type": "uint256"},
      {"indexed": false, "internalType": "address", "name": "tokenAddress", "type": "address"},
      {"indexed": false, "internalType": "string", "name": "targetChain", "type": "string"}
    ],
    "name": "AssetLocked",
    "type": "event"
  },
  // 资产解锁事件
  {
    "anonymous": false,
    "inputs": [
      {"indexed": true, "internalType": "bytes32", "name": "transactionId", "type": "bytes32"},
      {"indexed": true, "internalType": "address", "name": "recipient", "type": "address"},
      {"indexed": false, "internalType": "uint256", "name": "amount", "type": "uint256"},
      {"indexed": false, "internalType": "address", "name": "tokenAddress", "type": "address"}
    ],
    "name": "AssetUnlocked",
    "type": "event"
  },
  // 交易状态更新事件
  {
    "anonymous": false,
    "inputs": [
      {"indexed": true, "internalType": "bytes32", "name": "transactionId", "type": "bytes32"},
      {"indexed": false, "internalType": "uint8", "name": "status", "type": "uint8"},
      {"indexed": false, "internalType": "uint256", "name": "blockNumber", "type": "uint256"}
    ],
    "name": "TransactionStatusUpdated",
    "type": "event"
  },
  // 锁定资产方法
  {
    "inputs": [
      {"internalType": "bytes32", "name": "transactionId", "type": "bytes32"},
      {"internalType": "string", "name": "targetChain", "type": "string"},
      {"internalType": "address", "name": "recipient", "type": "address"},
      {"internalType": "address", "name": "tokenAddress", "type": "address"},
      {"internalType": "uint256", "name": "amount", "type": "uint256"}
    ],
    "name": "lockAsset",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  // 解锁资产方法
  {
    "inputs": [
      {"internalType": "bytes32", "name": "transactionId", "type": "bytes32"},
      {"internalType": "address", "name": "recipient", "type": "address"},
      {"internalType": "address", "name": "tokenAddress", "type": "address"},
      {"internalType": "uint256", "name": "amount", "type": "uint256"}
    ],
    "name": "unlockAsset",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  // 获取锁定资产
  {
    "inputs": [{"internalType": "address", "name": "user", "type": "address"}],
    "name": "getLockedAssets",
    "outputs": [
      {
        "components": [
          {"internalType": "bytes32", "name": "transactionId", "type": "bytes32"},
          {"internalType": "uint256", "name": "amount", "type": "uint256"},
          {"internalType": "address", "name": "tokenAddress", "type": "address"},
          {"internalType": "uint256", "name": "lockedAt", "type": "uint256"},
          {"internalType": "uint256", "name": "expiresAt", "type": "uint256"},
          {"internalType": "bool", "name": "isReleased", "type": "bool"}
        ],
        "internalType": "struct BridgeAsset[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  // 获取交易状态
  {
    "inputs": [{"internalType": "bytes32", "name": "transactionId", "type": "bytes32"}],
    "name": "getTransactionStatus",
    "outputs": [
      {"internalType": "uint8", "name": "status", "type": "uint8"},
      {"internalType": "uint256", "name": "confirmations", "type": "uint256"},
      {"internalType": "uint256", "name": "blockNumber", "type": "uint256"}
    ],
    "stateMutability": "view",
    "type": "function"
  },
  // 获取桥接费用
  {
    "inputs": [{"internalType": "uint256", "name": "amount", "type": "uint256"}],
    "name": "getBridgeFee",
    "outputs": [{"internalType": "uint256", "name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  }
];

export const TOKEN_CONFIGS = {
  ETH: {
    address: '0x0000000000000000000000000000000000000000',
    decimals: 18,
    symbol: 'ETH',
    name: 'Ethereum'
  },
  USDC: {
    address: '0xA0b86a33E6441E6C31EdaE3Fe9BFD8c5D7d4e6d2',
    decimals: 6,
    symbol: 'USDC',
    name: 'USD Coin'
  },
  USDT: {
    address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    decimals: 6,
    symbol: 'USDT',
    name: 'Tether USD'
  }
};

export const MONITORING_CONFIG = {
  healthCheckInterval: 30000, // 30秒
  metricsInterval: 60000, // 1分钟
  alertThresholds: {
    gasPrice: 100000000000, // 100 gwei
    blockTime: 30000, // 30秒
    failedTransactions: 10,
    networkLatency: 5000 // 5秒
  }
};

export const LOG_CONFIG = {
  level: process.env.LOG_LEVEL || 'info',
  format: 'combined',
  transports: [
    {
      type: 'console',
      colorize: true
    },
    {
      type: 'file',
      filename: 'logs/ethereum-bridge.log',
      maxsize: 10485760, // 10MB
      maxFiles: 5
    }
  ]
};
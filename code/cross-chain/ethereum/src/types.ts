/**
 * 以太坊桥接相关类型定义
 */

export interface EthereumConfig {
  networkId: number;
  rpcUrl: string;
  wsUrl: string;
  privateKey?: string;
  gasPrice: number;
  gasLimit: number;
  confirmations: number;
  timeout: number;
}

export interface BridgeConfig {
  ethereum: EthereumConfig;
  contractAddress: string;
  minAmount: string;
  maxAmount: string;
  feeRate: number;
}

export interface CrossChainTransaction {
  id: string;
  fromChain: string;
  toChain: string;
  fromAddress: string;
  toAddress: string;
  amount: string;
  tokenAddress?: string;
  txHash: string;
  status: TransactionStatus;
  timestamp: number;
  confirmations: number;
  requiredConfirmations: number;
  blockNumber?: number;
  gasUsed?: string;
  fee?: string;
  events?: BridgeEvent[];
}

export enum TransactionStatus {
  PENDING = 'pending',
  CONFIRMING = 'confirming',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export interface BridgeEvent {
  event: string;
  data: any;
  transactionHash: string;
  blockNumber: number;
  logIndex: number;
}

export interface AssetLock {
  transactionId: string;
  assetType: 'ETH' | 'ERC20';
  amount: string;
  tokenAddress?: string;
  lockedAt: number;
  expiresAt: number;
  status: 'locked' | 'released' | 'expired';
}

export interface AssetUnlock {
  transactionId: string;
  assetType: 'ETH' | 'ERC20';
  amount: string;
  tokenAddress?: string;
  unlockedAt: number;
  status: 'unlocked' | 'failed';
}

export interface NetworkStatus {
  isConnected: boolean;
  blockNumber: number;
  gasPrice: string;
  peerCount: number;
  networkId: number;
  lastUpdate: number;
  latency?: number;
}

export interface BridgeMetrics {
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  totalVolume: string;
  averageGasUsed: string;
  averageConfirmationTime: number;
  uptime: number;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  transaction?: CrossChainTransaction;
}

export interface VerificationOptions {
  requireConfirmations: boolean;
  checkBalance: boolean;
  checkAllowance?: boolean;
  timeout: number;
}

export interface Web3Provider {
  web3: any;
  ethersProvider: any;
  isConnected: boolean;
  networkId: number;
}

export interface ContractInteraction {
  method: string;
  params: any[];
  value?: string;
  gasLimit?: string;
  gasPrice?: string;
}

export interface BridgeContract {
  address: string;
  abi: any[];
  methods: {
    lockAsset: (params: any) => any;
    unlockAsset: (params: any) => any;
    getLockedAssets: (address: string) => any;
    getTransactionStatus: (txId: string) => any;
    getBridgeFee: (amount: string) => any;
  };
}
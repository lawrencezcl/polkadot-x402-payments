import { ApiPromise, WsProvider } from '@polkadot/api';

export interface NetworkConfig {
  name: string;
  displayName: string;
  network: string;
  endpoint: string;
  wsEndpoint: string;
  decimals: number;
  token: string;
  tokenSymbol: string;
  prefix: number;
  genesisHash: string;
  blockExplorerUrl?: string;
  metadata: any;
}

export interface NetworkStatus {
  isConnected: boolean;
  isConnecting: boolean;
  lastBlockNumber?: number;
  lastBlockHash?: string;
  networkVersion?: string;
  peerCount?: number;
  syncing?: boolean;
  healthScore: number;
  latency?: number;
  error?: string;
}

export interface AccountInfo {
  address: string;
  publicKey: string;
  balance: string;
  nonce: number;
  isVesting?: boolean;
  vestingEndBlock?: number;
  vestingLocked?: string;
  vestingPerBlock?: string;
  vestingStartBlock?: number;
}

export interface TransactionInfo {
  hash: string;
  blockHash?: string;
  blockNumber?: number;
  from: string;
  to?: string;
  value: string;
  nonce: number;
  status: 'pending' | 'finalized' | 'error';
  timestamp: number;
  events?: any[];
}

export interface WalletConfig {
  type: 'extension' | 'ledger' | 'parity-signer' | 'custom';
  name: string;
  supportedNetworks: string[];
  icon?: string;
  isAvailable: boolean;
  isConnected: boolean;
}

export interface CacheConfig {
  ttl: number;
  maxSize: number;
  enableCompression: boolean;
}

export interface PerformanceMetrics {
  responseTime: number;
  throughput: number;
  errorRate: number;
  successRate: number;
  lastUpdate: number;
}

export interface NetworkHealthCheck {
  endpoint: string;
  isHealthy: boolean;
  responseTime: number;
  lastCheck: number;
  error?: string;
}

export interface SubstrateClientOptions {
  provider?: WsProvider | string;
  types?: any;
  rpc?: any;
  metadata?: any;
  signedExtensions?: any;
  noInitWarn?: boolean;
}

export interface ConnectionOptions {
  timeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  enableAutoConnect?: boolean;
  maxConnections?: number;
}

export interface EventData {
  type: string;
  data: any;
  timestamp: number;
  network?: string;
}

export interface NetworkSwitchOptions {
  preserveState?: boolean;
  reconnectTimeout?: number;
  fallbackEndpoints?: string[];
}

export interface BalanceUpdate {
  address: string;
  balance: string;
  network: string;
  timestamp: number;
}

export interface NetworkMetrics {
  totalBlocks: number;
  averageBlockTime: number;
  totalTransactions: number;
  activeValidators: number;
  totalStaked: string;
  participationRate: number;
}
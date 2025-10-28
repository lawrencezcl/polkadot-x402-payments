import { KeyringPair } from '@polkadot/keyring/types';

// 基础类型定义
export interface NetworkConfig {
  name: string;
  rpcUrl: string;
  chainId?: number;
  decimals?: number;
  symbol?: string;
}

export interface ContractConfig {
  address: string;
  abi: any;
  network: string;
}

// 支付相关类型
export interface PaymentRequest {
  recipient: string;
  amount: string;
  expiry: number;
  description: string;
  paymentType?: 'Regular' | 'Subscription' | 'Installment' | 'Escrow';
  metadata?: string;
}

export interface Payment {
  paymentId: string;
  payer: string;
  recipient: string;
  amount: string;
  paidAmount: string;
  timestamp: number;
  status: 'Pending' | 'Completed' | 'Cancelled' | 'Expired' | 'Partial' | 'Refunding';
  expiry: number;
  description: string;
  paymentType: string;
  metadata: string;
  fee: string;
}

export interface BatchPaymentRequest {
  payments: PaymentRequest[];
  batchId?: string;
}

export interface BatchPaymentResult {
  batchId: string;
  paymentIds: string[];
  totalAmount: string;
  successCount: number;
  failedCount: number;
  errors?: string[];
}

// 账户和余额类型
export interface BalanceInfo {
  account: string;
  balance: string;
  freeBalance: string;
  reservedBalance: string;
  availableBalance: string;
}

export interface AccountInfo {
  address: string;
  publicKey: string;
  mnemonic?: string;
  isLoaded: boolean;
  balance?: BalanceInfo;
}

// 交易相关类型
export interface TransactionResult {
  hash: string;
  status: 'pending' | 'success' | 'error' | 'finalized';
  blockNumber?: number;
  blockHash?: string;
  error?: string;
  gasUsed?: string;
  fee?: string;
  timestamp?: number;
}

export interface TransactionOptions {
  gasLimit?: { refTime: number; proofSize: number };
  value?: string;
  nonce?: number;
  mortality?: 'immortal' | 'mortal';
}

export interface TransactionReceipt {
  hash: string;
  status: boolean;
  blockNumber: number;
  blockHash: string;
  transactionIndex: number;
  gasUsed: string;
  cumulativeGasUsed: string;
  contractAddress?: string;
  logs: ContractEvent[];
}

export interface ContractEvent {
  event: string;
  data: any[];
  blockNumber: number;
  blockHash: string;
  transactionHash: string;
  logIndex: number;
  removed: boolean;
}

// 合约信息类型
export interface ContractInfo {
  version: number;
  admin: string;
  paused: boolean;
  paymentCount: number;
  feeRate: number;
  totalVolume: string;
  totalFees: string;
  minPaymentAmount: string;
  maxPaymentAmount: string;
  supportedPaymentTypes: string[];
}

// 事件监听类型
export interface EventSubscription {
  id: string;
  eventName: string;
  callback: (event: ContractEvent) => void;
  filter?: any;
  once?: boolean;
}

export interface EventData {
  type: string;
  data: any;
  blockNumber: number;
  timestamp: number;
  transactionHash?: string;
}

// 错误处理类型
export interface SDKError {
  code: string;
  message: string;
  details?: any;
  timestamp: number;
  retryable: boolean;
}

export interface RetryOptions {
  maxAttempts: number;
  delay: number;
  backoffMultiplier: number;
  maxDelay: number;
  retryableErrors?: string[];
}

// 日志类型
export interface LogLevel {
  DEBUG: 'debug';
  INFO: 'info';
  WARN: 'warn';
  ERROR: 'error';
}

export interface LogEntry {
  level: keyof LogLevel;
  message: string;
  data?: any;
  timestamp: number;
  module?: string;
}

// 性能监控类型
export interface PerformanceMetrics {
  responseTime: number;
  gasUsed: number;
  blockTime: number;
  networkLatency: number;
  success: boolean;
  error?: string;
}

export interface SDKMetrics {
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  totalGasUsed: number;
  averageResponseTime: number;
  networkUptime: number;
  lastBlockNumber: number;
}

// 配置类型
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

export interface GasConfig {
  createPayment: { refTime: number; proofSize: number };
  executePayment: { refTime: number; proofSize: number };
  cancelPayment: { refTime: number; proofSize: number };
  deposit: { refTime: number; proofSize: number };
  withdraw: { refTime: number; proofSize: number };
  pauseContract: { refTime: number; proofSize: number };
  unpauseContract: { refTime: number; proofSize: number };
}

// 合约方法调用类型
export interface ContractCall {
  method: string;
  args: any[];
  options?: TransactionOptions;
  value?: string;
}

export interface ContractQuery {
  method: string;
  args: any[];
  at?: string | number;
}

export interface ContractResponse {
  result: any;
  gasConsumed?: string;
  gasRequired?: string;
  output?: any;
  success: boolean;
  error?: string;
}

// 批量操作类型
export interface BatchOperation {
  id: string;
  type: 'transaction' | 'query';
  call: ContractCall | ContractQuery;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  result?: ContractResponse;
  error?: string;
  retryCount: number;
}

export interface BatchOperationResult {
  batchId: string;
  operations: BatchOperation[];
  successCount: number;
  failedCount: number;
  totalGasUsed: string;
  executionTime: number;
}

// WebSocket连接类型
export interface ConnectionStatus {
  connected: boolean;
  connecting: boolean;
  disconnected: boolean;
  error?: string;
  lastConnected?: number;
  reconnectAttempts: number;
}

export interface WebSocketConfig {
  url: string;
  protocols?: string[];
  reconnectInterval: number;
  maxReconnectAttempts: number;
  heartbeatInterval: number;
  timeout: number;
}

// 状态管理类型
export interface SDKState {
  initialized: boolean;
  connected: boolean;
  currentAccount: KeyringPair | null;
  networkConfig: NetworkConfig | null;
  contractConfig: ContractConfig | null;
  lastBlockNumber: number;
  connectionStatus: ConnectionStatus;
}

// 插件系统类型
export interface SDKPlugin {
  name: string;
  version: string;
  initialize: (sdk: any) => Promise<void>;
  destroy?: () => Promise<void>;
  hooks?: {
    beforeTransaction?: (call: ContractCall) => ContractCall | Promise<ContractCall>;
    afterTransaction?: (result: TransactionResult) => void | Promise<void>;
    onError?: (error: SDKError) => void | Promise<void>;
  };
}

// 工具类型
export type EventCallback = (event: EventData) => void;
export type ErrorCallback = (error: SDKError) => void;
export type LogCallback = (entry: LogEntry) => void;
export type MetricCallback = (metrics: PerformanceMetrics) => void;

// 导出主要类型
export * from './config';
export * from './errors';
export * from './events';
export * from './metrics';
export * from './plugins';
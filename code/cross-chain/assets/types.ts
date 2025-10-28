/**
 * 跨链资产转移类型定义
 */

export interface AssetInfo {
  symbol: string;
  decimals: number;
  contractAddress?: string;
  chainId: number;
  minAmount: string;
  maxAmount: string;
}

export interface CrossChainTransfer {
  id: string;
  fromChain: number;
  toChain: number;
  asset: AssetInfo;
  amount: string;
  sender: string;
  recipient: string;
  timestamp: number;
  status: TransferStatus;
  txHash?: string;
  lockTxHash?: string;
  unlockTxHash?: string;
  metadata?: Record<string, any>;
}

export enum TransferStatus {
  PENDING = 'pending',
  LOCKED = 'locked',
  VERIFIED = 'verified',
  BRIDGING = 'bridging',
  UNLOCKED = 'unlocked',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  TIMEOUT = 'timeout'
}

export interface LockRequest {
  transferId: string;
  asset: AssetInfo;
  amount: string;
  sender: string;
  recipient: string;
  toChain: number;
  nonce: string;
  signature: string;
}

export interface UnlockRequest {
  transferId: string;
  amount: string;
  recipient: string;
  proof: string[];
  signature: string;
}

export interface TransferValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  estimatedTime?: number;
  fees?: {
    bridgeFee: string;
    gasFee: string;
    total: string;
  };
}

export interface FailureRecovery {
  transferId: string;
  failureType: FailureType;
  recoveryAction: RecoveryAction;
  attempts: number;
  lastAttempt: number;
  nextRetry: number;
  status: RecoveryStatus;
}

export enum FailureType {
  NETWORK_ERROR = 'network_error',
  INSUFFICIENT_FUNDS = 'insufficient_funds',
  TIMEOUT = 'timeout',
  INVALID_SIGNATURE = 'invalid_signature',
  REPLAY_ATTACK = 'replay_attack',
  BRIDGE_ERROR = 'bridge_error',
  UNKNOWN = 'unknown'
}

export enum RecoveryAction {
  RETRY = 'retry',
  REFUND = 'refund',
  ESCALATE = 'escalate',
  IGNORE = 'ignore'
}

export enum RecoveryStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export interface TransferMetrics {
  totalTransfers: number;
  successfulTransfers: number;
  failedTransfers: number;
  pendingTransfers: number;
  averageTime: number;
  volume24h: string;
  fees24h: string;
  activeTransfers: number;
}

export interface ChainConfig {
  chainId: number;
  name: string;
  rpcUrl: string;
  bridgeContract: string;
  tokenContract: string;
  confirmations: number;
  blockTime: number;
  nativeCurrency: string;
}

export interface X402Payment {
  paymentId: string;
  amount: string;
  currency: string;
  chainId: number;
  contractAddress: string;
  timestamp: number;
  expiresAt: number;
  metadata?: Record<string, any>;
}
/**
 * X402 支付验证系统类型定义
 */

export interface Transaction {
  id: string;
  hash: string;
  from: string;
  to: string;
  value: string;
  gasUsed: string;
  gasPrice: string;
  blockNumber: number;
  confirmations: number;
  status: 'pending' | 'confirmed' | 'failed';
  timestamp: number;
  data?: string;
}

export interface PaymentRequest {
  id: string;
  amount: string;
  currency: string;
  from: string;
  to: string;
  timestamp: number;
  expiresAt?: number;
  metadata?: Record<string, any>;
  signatures?: string[];
}

export interface VerificationResult {
  isValid: boolean;
  transaction?: Transaction;
  confirmations: number;
  requiredConfirmations: number;
  errors?: string[];
  warnings?: string[];
}

export interface MultiSigConfig {
  requiredSignatures: number;
  totalSigners: number;
  signers: string[];
  threshold: number;
}

export interface Signature {
  signer: string;
  signature: string;
  timestamp: number;
  message: string;
}

export interface TimeoutConfig {
  transactionTimeout: number; // 毫秒
  confirmationTimeout: number; // 毫秒
  maxRetries: number;
  retryInterval: number; // 毫秒
}

export interface DeduplicationConfig {
  ttl: number; // 时间生存期，毫秒
  maxCacheSize: number;
  cleanupInterval: number; // 毫秒
}

export interface PaymentCache {
  transactionHash: string;
  paymentId: string;
  status: 'pending' | 'confirmed' | 'failed';
  createdAt: number;
  lastChecked: number;
  confirmations: number;
}

export interface VerificationContext {
  paymentRequest: PaymentRequest;
  transaction?: Transaction;
  signatures?: Signature[];
  config: {
    network: string;
    requiredConfirmations: number;
    timeout: TimeoutConfig;
    multisig?: MultiSigConfig;
    deduplication: DeduplicationConfig;
  };
}

export interface BlockchainAdapter {
  getTransaction(hash: string): Promise<Transaction | null>;
  getTransactionReceipt(hash: string): Promise<any>;
  getBlockNumber(): Promise<number>;
  getConfirmations(transactionHash: string): Promise<number>;
  validateTransaction(transaction: Transaction, paymentRequest: PaymentRequest): Promise<VerificationResult>;
}

export interface EventEmitter {
  on(event: string, callback: Function): void;
  off(event: string, callback: Function): void;
  emit(event: string, data?: any): void;
}
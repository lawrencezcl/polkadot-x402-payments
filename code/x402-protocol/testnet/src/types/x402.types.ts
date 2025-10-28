/**
 * X402协议类型定义
 */

export interface X402PaymentRequest {
  id: string;
  merchantId: string;
  amount: string;
  currency: string;
  description: string;
  callbackUrl: string;
  metadata?: Record<string, any>;
  expiresAt: number;
  createdAt: number;
}

export interface X402PaymentResponse {
  success: boolean;
  paymentId?: string;
  transactionHash?: string;
  facilitatorAddress?: string;
  protocolFee?: string;
  totalAmount?: string;
  expiresAt?: number;
  error?: string;
  errorCode?: string;
}

export interface X402Transaction {
  id: string;
  paymentRequestId: string;
  from: string;
  to: string;
  amount: string;
  currency: string;
  status: 'pending' | 'confirmed' | 'failed' | 'timeout';
  transactionHash?: string;
  blockNumber?: number;
  confirmations: number;
  requiredConfirmations: number;
  createdAt: number;
  confirmedAt?: number;
  timeoutAt: number;
}

export interface X402FacilitatorConfig {
  address: string;
  privateKey: string;
  network: string;
  rpcUrl: string;
  wsUrl: string;
  minConfirmations: number;
  timeoutBlocks: number;
}

export interface X402MerchantConfig {
  address: string;
  merchantId: string;
  callbackUrl: string;
  supportedCurrencies: string[];
  feeStructure: {
    protocolFee: string;
    networkFee: string;
  };
}

export interface X402NetworkAdapter {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  getBalance(address: string): Promise<string>;
  getTransactionStatus(txHash: string): Promise<X402TransactionStatus>;
  sendTransaction(tx: X402Transaction): Promise<string>;
  subscribeToBlocks(callback: (blockNumber: number) => void): Promise<void>;
  unsubscribeFromBlocks(): Promise<void>;
}

export interface X402TransactionStatus {
  status: 'pending' | 'confirmed' | 'failed';
  blockNumber?: number;
  confirmations: number;
  gasUsed?: string;
  gasPrice?: string;
}

export interface X402Error {
  code: string;
  message: string;
  details?: any;
}

export interface X402Metrics {
  totalRequests: number;
  successfulPayments: number;
  failedPayments: number;
  averageConfirmationTime: number;
  activeConnections: number;
  networkLatency: number;
  lastBlockNumber: number;
  timestamp: number;
}

export interface X402HealthStatus {
  network: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  lastBlockNumber: number;
  lastBlockTime: number;
  latency: number;
  activeTransactions: number;
  errorRate: number;
  uptime: number;
  timestamp: number;
}
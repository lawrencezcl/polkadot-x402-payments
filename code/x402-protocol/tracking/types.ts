/**
 * X402支付状态追踪系统 - 类型定义
 */

export enum PaymentStatus {
  PENDING = 'PENDING',
  INITIATED = 'INITIATED',
  PROCESSING = 'PROCESSING',
  CONFIRMED = 'CONFIRMED',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  TIMEOUT = 'TIMEOUT',
  REFUNDED = 'REFUNDED'
}

export enum EventType {
  STATUS_CHANGED = 'STATUS_CHANGED',
  TRANSACTION_DETECTED = 'TRANSACTION_DETECTED',
  CONFIRMATION_RECEIVED = 'CONFIRMATION_RECEIVED',
  ERROR_OCCURRED = 'ERROR_OCCURRED',
  TIMEOUT_OCCURRED = 'TIMEOUT_OCCURRED',
  REFUND_PROCESSED = 'REFUND_PROCESSED'
}

export interface PaymentState {
  paymentId: string;
  status: PaymentStatus;
  amount: string;
  currency: string;
  recipient: string;
  sender?: string;
  transactionHash?: string;
  blockNumber?: number;
  confirmations: number;
  requiredConfirmations: number;
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, any>;
  error?: string;
}

export interface StatusChangeEvent {
  id: string;
  type: EventType;
  paymentId: string;
  timestamp: Date;
  fromStatus?: PaymentStatus;
  toStatus: PaymentStatus;
  data?: Record<string, any>;
  metadata?: Record<string, any>;
}

export interface PaymentMetrics {
  totalPayments: number;
  successfulPayments: number;
  failedPayments: number;
  pendingPayments: number;
  averageConfirmationTime: number;
  statusDistribution: Record<PaymentStatus, number>;
  recentActivity: StatusChangeEvent[];
}

export interface QueryFilter {
  status?: PaymentStatus[];
  dateFrom?: Date;
  dateTo?: Date;
  amountMin?: string;
  amountMax?: string;
  recipient?: string;
  sender?: string;
}

export interface PaginationOptions {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface QueryResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface WebSocketMessage {
  type: 'status_update' | 'event' | 'metrics' | 'error';
  data: any;
  timestamp: Date;
}

export interface StorageConfig {
  type: 'memory' | 'redis' | 'database';
  connection?: string;
  options?: Record<string, any>;
}

export interface EventEmitterConfig {
  maxListeners?: number;
  timeout?: number;
  retryAttempts?: number;
}

export interface StateMachineConfig {
  timeoutMs?: number;
  maxRetries?: number;
  autoTransition?: boolean;
  validationRules?: Record<PaymentStatus, PaymentStatus[]>;
}
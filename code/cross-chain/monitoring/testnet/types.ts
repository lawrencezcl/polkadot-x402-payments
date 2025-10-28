/**
 * 跨链交易状态监控系统类型定义
 */

export interface TransactionStatus {
  id: string;
  hash: string;
  fromChain: string;
  toChain: string;
  status: TransactionState;
  amount: string;
  asset: string;
  sender: string;
  recipient: string;
  timestamp: number;
  confirmations: number;
  requiredConfirmations: number;
  blockNumber?: number;
  gasUsed?: string;
  gasPrice?: string;
  error?: string;
  retryCount: number;
  lastRetryTime?: number;
  timeout?: number;
  metadata?: Record<string, any>;
}

export enum TransactionState {
  PENDING = 'pending',
  CONFIRMING = 'confirming',
  COMPLETED = 'completed',
  FAILED = 'failed',
  TIMEOUT = 'timeout',
  REVERTED = 'reverted'
}

export interface MonitoringConfig {
  chains: ChainConfig[];
  timeout: TimeoutConfig;
  retry: RetryConfig;
  alert: AlertConfig;
  database: DatabaseConfig;
  api: ApiConfig;
  dashboard: DashboardConfig;
}

export interface ChainConfig {
  name: string;
  type: 'polkadot' | 'ethereum' | 'other';
  endpoint: string;
  confirmations: number;
  blockTime: number;
  enabled: boolean;
}

export interface TimeoutConfig {
  transactionTimeout: number;
  confirmationTimeout: number;
  checkInterval: number;
  maxTimeout: number;
}

export interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  retryableStates: TransactionState[];
}

export interface AlertConfig {
  enabled: boolean;
  channels: AlertChannel[];
  thresholds: AlertThresholds;
  cooldown: number;
}

export interface AlertChannel {
  type: 'email' | 'webhook' | 'slack' | 'telegram';
  config: Record<string, any>;
  enabled: boolean;
}

export interface AlertThresholds {
  failedTransactionRate: number;
  averageConfirmationTime: number;
  pendingTransactionCount: number;
  errorRate: number;
}

export interface DatabaseConfig {
  type: 'sqlite' | 'postgresql' | 'mysql';
  connection: string;
  maxConnections: number;
  retentionDays: number;
}

export interface ApiConfig {
  port: number;
  host: string;
  cors: boolean;
  rateLimit: RateLimitConfig;
}

export interface RateLimitConfig {
  enabled: boolean;
  windowMs: number;
  maxRequests: number;
}

export interface DashboardConfig {
  enabled: boolean;
  port: number;
  host: string;
  refreshInterval: number;
}

export interface TransactionStats {
  total: number;
  pending: number;
  completed: number;
  failed: number;
  timeout: number;
  averageConfirmationTime: number;
  successRate: number;
  volume: string;
}

export interface ChainStats {
  name: string;
  transactions: TransactionStats;
  blocks: {
    current: number;
    averageTime: number;
    syncStatus: 'synced' | 'syncing' | 'behind';
  };
  health: {
    status: 'healthy' | 'degraded' | 'unhealthy';
    latency: number;
    lastBlockTime: number;
  };
}

export interface Alert {
  id: string;
  type: 'transaction_failed' | 'timeout' | 'chain_disconnected' | 'high_error_rate';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  timestamp: number;
  resolved: boolean;
  transactionId?: string;
  chain?: string;
  metadata?: Record<string, any>;
}

export interface HealthCheck {
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: {
    database: boolean;
    chains: boolean;
    monitoring: boolean;
    alerts: boolean;
  };
  details: string[];
  timestamp: number;
}

export interface MonitoringMetrics {
  timestamp: number;
  transactions: TransactionStats;
  chains: ChainStats[];
  system: {
    cpuUsage: number;
    memoryUsage: number;
    uptime: number;
  };
  alerts: {
    active: number;
    resolved: number;
    lastAlert?: Alert;
  };
}

export interface DashboardData {
  overview: {
    totalTransactions: number;
    activeTransactions: number;
    successRate: number;
    averageTime: number;
  };
  charts: {
    transactionVolume: ChartData[];
    successRate: ChartData[];
    chainHealth: ChartData[];
    confirmationTime: ChartData[];
  };
  tables: {
    recentTransactions: TransactionStatus[];
    activeAlerts: Alert[];
    chainStatus: ChainStats[];
  };
}

export interface ChartData {
  timestamp: number;
  value: number;
  label?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: number;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface TransactionQuery extends PaginationParams {
  status?: TransactionState;
  fromChain?: string;
  toChain?: string;
  address?: string;
  startDate?: number;
  endDate?: number;
}

export interface RetryPolicy {
  shouldRetry: (transaction: TransactionStatus, error: Error) => boolean;
  getDelay: (retryCount: number) => number;
  maxRetries: number;
}

export interface EventEmitter {
  on(event: string, listener: (...args: any[]) => void): void;
  off(event: string, listener: (...args: any[]) => void): void;
  emit(event: string, ...args: any[]): void;
}
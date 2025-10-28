/**
 * X402 HTTP Handlers 类型定义
 * 定义HTTP 402状态码处理相关的接口和类型
 */

export interface PaymentRequest {
  amount: string;
  currency: string;
  recipient: string;
  network: string;
  paymentId?: string;
  metadata?: Record<string, any>;
  timestamp: number;
}

export interface PaymentResponse {
  status: 'pending' | 'completed' | 'failed' | 'expired';
  transactionHash?: string;
  paymentId: string;
  amount: string;
  currency: string;
  timestamp: number;
  expiresAt?: number;
}

export interface HTTP402Response {
  status: 402;
  statusText: 'Payment Required';
  headers: Record<string, string>;
  body: {
    error: string;
    code: string;
    message: string;
    paymentRequest: PaymentRequest;
    retryAfter?: number;
    paymentUrl?: string;
  };
}

export interface RetryConfig {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  retryCondition?: (error: Error) => boolean;
}

export interface InterceptorConfig {
  enabled: boolean;
  whitelist: string[];
  blacklist: string[];
  requireAuth: boolean;
  rateLimit?: {
    requests: number;
    window: number;
  };
}

export interface MiddlewareContext {
  request: any;
  response: any;
  next: () => void;
  paymentRequest?: PaymentRequest;
  isPaymentRequired: boolean;
}

export interface ErrorLog {
  timestamp: number;
  level: 'error' | 'warn' | 'info';
  message: string;
  code?: string;
  details?: Record<string, any>;
  stack?: string;
}

export interface PaymentValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  paymentRequest?: PaymentRequest;
}

export interface NetworkConfig {
  chainId: number;
  rpcUrl: string;
  contractAddress: string;
  explorerUrl: string;
  nativeCurrency: string;
  minConfirmations: number;
}

export interface X402HandlerOptions {
  network: NetworkConfig;
  retry: RetryConfig;
  interceptor: InterceptorConfig;
  logging: {
    enabled: boolean;
    level: 'debug' | 'info' | 'warn' | 'error';
    output: 'console' | 'file' | 'both';
  };
  security: {
    requireSignature: boolean;
    allowedNetworks: number[];
    maxAmount?: string;
  };
}
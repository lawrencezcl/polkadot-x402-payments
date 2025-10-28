/**
 * X402协议类型定义
 * 基于技术规范定义所有核心类型
 */

export interface X402PaymentRequest {
  /** 支付金额（原子单位） */
  amount: string;
  /** 资产标识（代币合约地址或符号） */
  asset: string;
  /** 目标链标识 */
  network: string;
  /** 授权方案 */
  scheme: 'transferWithAuthorization' | 'permit' | 'exact';
  /** 授权签名 */
  signature: string;
  /** 付款方地址 */
  payer: string;
  /** 收款方地址 */
  payee: string;
  /** 授权生效时间 */
  validAfter?: string;
  /** 授权失效时间 */
  validBefore?: string;
  /** 一次性随机数 */
  nonce: string;
  /** 链ID */
  chainId: number;
  /** 域分隔符（EIP-712） */
  domain?: string;
  /** 扩展字段 */
  metadata?: Record<string, any>;
}

export interface X402PaymentResponse {
  /** 验证状态 */
  status: 'pending' | 'confirmed' | 'failed';
  /** 交易哈希 */
  transactionHash?: string;
  /** 错误信息 */
  error?: string;
  /** 验证摘要 */
  verificationSummary: string;
  /** 结算信息 */
  settlement?: {
    amount: string;
    asset: string;
    network: string;
    timestamp: string;
  };
  /** 扩展字段 */
  metadata?: Record<string, any>;
}

export interface X402PaymentOffer {
  /** 支付金额 */
  amount: string;
  /** 资产标识 */
  asset: string;
  /** 目标链 */
  network: string;
  /** 收款方地址 */
  payee: string;
  /** 计价货币 */
  currency: string;
  /** 支付说明 */
  description?: string;
  /** 过期时间 */
  expiresAt: string;
  /** 最小确认数 */
  minConfirmations?: number;
  /** 扩展字段 */
  metadata?: Record<string, any>;
}

export interface X402Config {
  /** 默认网络 */
  defaultNetwork: string;
  /** 默认资产 */
  defaultAsset: string;
  /** 收款方地址 */
  payeeAddress: string;
  /** 促进器端点 */
  facilitatorEndpoints: string[];
  /** 支付超时时间（毫秒） */
  paymentTimeout: number;
  /** 最大重试次数 */
  maxRetries: number;
  /** 是否启用延迟支付 */
  enableDelayedPayment: boolean;
  /** 安全配置 */
  security: {
    /** 最小授权时间窗口（秒） */
    minValidAfter: number;
    /** 最大授权时间窗口（秒） */
    maxValidBefore: number;
    /** 启用nonce检查 */
    enableNonceCheck: boolean;
    /** 启用链ID绑定 */
    enableChainIdBinding: boolean;
  };
}

export interface X402Headers {
  /** 支付载荷头 */
  'X-PAYMENT'?: string;
  /** 支付响应头 */
  'X-PAYMENT-RESPONSE'?: string;
  /** 支付要约头 */
  'X-PAYMENT-OFFER'?: string;
  /** 签名输入头 */
  'Signature-Input'?: string;
  /** 签名头 */
  'Signature'?: string;
  /** WWW认证头 */
  'WWW-Authenticate'?: string;
}

export interface X402Context {
  /** 请求ID */
  requestId: string;
  /** 用户ID */
  userId?: string;
  /** 客户端信息 */
  clientInfo: {
    ip: string;
    userAgent: string;
    timestamp: number;
  };
  /** 支付信息 */
  paymentInfo?: {
    offer: X402PaymentOffer;
    request?: X402PaymentRequest;
    response?: X402PaymentResponse;
  };
  /** 状态信息 */
  state: {
    stage: 'initial' | 'offered' | 'processing' | 'completed' | 'failed';
    retryCount: number;
    lastError?: string;
  };
}

export interface X402ValidationResult {
  /** 验证是否通过 */
  valid: boolean;
  /** 错误信息 */
  errors: string[];
  /** 警告信息 */
  warnings: string[];
  /** 验证详情 */
  details?: Record<string, any>;
}

export interface X402FacilitatorResponse {
  /** 验证结果 */
  verification: {
    valid: boolean;
    signature: string;
    authorization: any;
    timestamp: string;
  };
  /** 结算结果 */
  settlement?: {
    transactionHash: string;
    blockNumber: number;
    confirmations: number;
    status: 'pending' | 'confirmed' | 'failed';
  };
  /** 错误信息 */
  error?: string;
}

export interface X402DelayedPayment {
  /** 承诺ID */
  commitmentId: string;
  /** 客户端签名 */
  clientSignature: string;
  /** JWK公钥 */
  jwkPublicKey: string;
  /** 支付承诺 */
  paymentCommitment: {
    amount: string;
    asset: string;
    network: string;
    payer: string;
    payee: string;
  };
  /** 结算周期 */
  settlementCycle: {
    frequency: 'daily' | 'weekly' | 'monthly';
    nextSettlement: string;
  };
  /** 状态 */
  status: 'active' | 'settled' | 'expired' | 'revoked';
}

export interface X402SecurityContext {
  /** 防重放nonce集合 */
  usedNonces: Set<string>;
  /** 授权时间窗口 */
  validTimeWindows: Map<string, { validAfter: number; validBefore: number }>;
  /** 链绑定检查 */
  chainBindings: Map<string, number>;
  /** 签名验证缓存 */
  signatureCache: Map<string, { valid: boolean; timestamp: number }>;
}

/**
 * 授权类型枚举
 */
export enum AuthorizationType {
  TRANSFER_WITH_AUTHORIZATION = 'transferWithAuthorization',
  PERMIT = 'permit',
  EXACT = 'exact'
}

/**
 * 支付状态枚举
 */
export enum PaymentStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  FAILED = 'failed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled'
}

/**
 * 网络类型枚举
 */
export enum NetworkType {
  EVM = 'evm',
  SVM = 'svm',
  COSMOS = 'cosmos'
}

/**
 * 错误类型枚举
 */
export enum X402ErrorType {
  INVALID_SIGNATURE = 'INVALID_SIGNATURE',
  INSUFFICIENT_BALANCE = 'INSUFFICIENT_BALANCE',
  AUTHORIZATION_EXPIRED = 'AUTHORIZATION_EXPIRED',
  AUTHORIZATION_NOT_YET_VALID = 'AUTHORIZATION_NOT_YET_VALID',
  INVALID_NONCE = 'INVALID_NONCE',
  CHAIN_ID_MISMATCH = 'CHAIN_ID_MISMATCH',
  PAYMENT_TIMEOUT = 'PAYMENT_TIMEOUT',
  FACILITATOR_ERROR = 'FACILITATOR_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  INVALID_REQUEST = 'INVALID_REQUEST'
}
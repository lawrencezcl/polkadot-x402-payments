/**
 * X402 Payment Protocol TypeScript Type Definitions
 */

/**
 * 区块链网络类型
 */
export type NetworkType = 'EVM' | 'SVM' | 'Polkadot'

/**
 * 授权模式
 */
export type AuthorizationMode = 'TransferWithAuthorization' | 'permit' | 'exact'

/**
 * 交易状态
 */
export type TransactionStatus = 
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'refunded'

/**
 * 区块链网络配置
 */
export interface BlockchainNetwork {
  id: string
  networkName: string
  chainId: string
  networkType: NetworkType
  rpcEndpoint?: string
  status: 'active' | 'inactive' | 'maintenance'
  blockHeight?: number
  latencyMs?: number
  metadata?: Record<string, any>
  createdAt: Date
  updatedAt: Date
}

/**
 * 支付设置
 */
export interface PaymentSettings {
  id: string
  userId: string
  chainId: string
  usdcAddress?: string
  rpcEndpoint?: string
  authorizationMode: AuthorizationMode
  paymentTimeout: number
  gasLimit?: number
  facilitatorEndpoint?: string
  facilitatorApiKey?: string
  nonceManagement: boolean
  validAfter?: number
  validBefore?: number
  createdAt: Date
  updatedAt: Date
}

/**
 * 支付请求
 */
export interface PaymentRequest {
  amount: number
  recipientAddress: string
  assetType: string
  network: string
  description?: string
  metadata?: Record<string, any>
}

/**
 * 支付要约 (Payment Offer)
 */
export interface PaymentOffer {
  transactionId: string
  amount: string
  asset: string
  network: string
  payee: string
  validBefore: number
  validAfter: number
  nonce: string
  chainId: string
  facilitatorUrl?: string
  metadata?: Record<string, any>
}

/**
 * 签名数据
 */
export interface SignatureData {
  signature: string
  fromAddress: string
  toAddress: string
  value: string
  validAfter: number
  validBefore: number
  nonce: string
  authorizationMode: AuthorizationMode
  r?: string
  s?: string
  v?: number
}

/**
 * 交易记录
 */
export interface Transaction {
  id: string
  transactionId: string
  userId: string
  amount: number
  assetType: string
  network: string
  status: TransactionStatus
  blockchainHash?: string
  facilitatorUrl?: string
  paymentPayload?: Record<string, any>
  signature?: string
  verified: boolean
  createdAt: Date
  updatedAt: Date
}

/**
 * 验证响应
 */
export interface VerifyResponse {
  success: boolean
  verified: boolean
  transaction?: Transaction
  error?: string
  metadata?: Record<string, any>
}

/**
 * 结算响应
 */
export interface SettlementResponse {
  success: boolean
  transaction?: Transaction
  blockchainHash?: string
  settlementTime?: Date
  error?: string
  metadata?: Record<string, any>
}

/**
 * 支付执行结果
 */
export interface PaymentExecutionResult {
  success: boolean
  transaction?: Transaction
  blockchainHash?: string
  settlementTime?: Date
  error?: string
  metadata?: Record<string, any>
}

/**
 * 客户端配置
 */
export interface ClientConfig {
  apiUrl: string
  apiKey?: string
  timeout?: number
  retryAttempts?: number
  retryDelay?: number
  facilitatorUrl?: string
  defaultNetwork?: string
  defaultAsset?: string
  enableLogging?: boolean
}

/**
 * 重试配置
 */
export interface RetryConfig {
  attempts: number
  delay: number
  backoffFactor: number
  maxDelay: number
  retryableStatuses: number[]
  retryableErrors: string[]
}

/**
 * 错误类型
 */
export class X402Error extends Error {
  public readonly code: string
  public readonly statusCode?: number
  public readonly details?: Record<string, any>

  constructor(
    message: string,
    code: string,
    statusCode?: number,
    details?: Record<string, any>
  ) {
    super(message)
    this.name = 'X402Error'
    this.code = code
    this.statusCode = statusCode
    this.details = details
  }
}

/**
 * 网络错误
 */
export class NetworkError extends X402Error {
  constructor(message: string, statusCode?: number, details?: Record<string, any>) {
    super(message, 'NETWORK_ERROR', statusCode, details)
    this.name = 'NetworkError'
  }
}

/**
 * 验证错误
 */
export class VerificationError extends X402Error {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'VERIFICATION_ERROR', undefined, details)
    this.name = 'VerificationError'
  }
}

/**
 * 签名错误
 */
export class SignatureError extends X402Error {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'SIGNATURE_ERROR', undefined, details)
    this.name = 'SignatureError'
  }
}

/**
 * 授权错误
 */
export class AuthorizationError extends X402Error {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'AUTHORIZATION_ERROR', undefined, details)
    this.name = 'AuthorizationError'
  }
}

/**
 * 配置错误
 */
export class ConfigurationError extends X402Error {
  constructor(message: string, details?: Record<string, any>) {
    super(message, 'CONFIGURATION_ERROR', undefined, details)
    this.name = 'ConfigurationError'
  }
}

/**
 * Web3提供者接口
 */
export interface Web3Provider {
  getAddress(): Promise<string>
  signMessage(message: string): Promise<string>
  signTypedData(domain: any, types: any, value: any): Promise<string>
  sendTransaction(transaction: any): Promise<string>
  getBalance(address?: string): Promise<string>
  getNetwork(): Promise<{ chainId: number; name: string }>
}

/**
 * 事件监听器
 */
export interface EventListener {
  onPaymentCreated?: (payment: PaymentOffer) => void
  onPaymentSigned?: (signature: SignatureData) => void
  onPaymentVerified?: (result: VerifyResponse) => void
  onPaymentSettled?: (result: SettlementResponse) => void
  onTransactionStatusChanged?: (transaction: Transaction) => void
  onError?: (error: X402Error) => void
}

/**
 * 支付选项
 */
export interface PaymentOptions {
  timeout?: number
  facilitatorUrl?: string
  metadata?: Record<string, any>
  skipVerification?: boolean
  eventListeners?: EventListener
}

/**
 * 查询选项
 */
export interface QueryOptions {
  limit?: number
  offset?: number
  status?: TransactionStatus[]
  network?: string
  assetType?: string
  dateFrom?: Date
  dateTo?: Date
}

/**
 * 分页响应
 */
export interface PaginatedResponse<T> {
  data: T[]
  total: number
  limit: number
  offset: number
  hasMore: boolean
}

/**
 * API响应
 */
export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  metadata?: Record<string, any>
}
/**
 * X402 Error Handling Module
 */

import {
  X402Error,
  NetworkError,
  VerificationError,
  SignatureError,
  AuthorizationError,
  ConfigurationError
} from './types'

/**
 * 错误代码常量
 */
export const ERROR_CODES = {
  // 通用错误
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
  INVALID_CONFIGURATION: 'INVALID_CONFIGURATION',
  MISSING_CREDENTIALS: 'MISSING_CREDENTIALS',
  
  // 网络错误
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT_ERROR: 'TIMEOUT_ERROR',
  CONNECTION_ERROR: 'CONNECTION_ERROR',
  SERVER_ERROR: 'SERVER_ERROR',
  
  // 支付错误
  PAYMENT_CREATION_FAILED: 'PAYMENT_CREATION_FAILED',
  INSUFFICIENT_FUNDS: 'INSUFFICIENT_FUNDS',
  INVALID_AMOUNT: 'INVALID_AMOUNT',
  INVALID_RECIPIENT: 'INVALID_RECIPIENT',
  
  // 签名错误
  SIGNATURE_FAILED: 'SIGNATURE_FAILED',
  INVALID_SIGNATURE: 'INVALID_SIGNATURE',
  SIGNATURE_CANCELLED: 'SIGNATURE_CANCELLED',
  
  // 验证错误
  VERIFICATION_FAILED: 'VERIFICATION_FAILED',
  INVALID_PAYLOAD: 'INVALID_PAYLOAD',
  EXPIRED_PAYMENT: 'EXPIRED_PAYMENT',
  REPLAY_ATTACK: 'REPLAY_ATTACK',
  
  // 授权错误
  AUTHORIZATION_FAILED: 'AUTHORIZATION_FAILED',
  INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',
  UNAUTHORIZED: 'UNAUTHORIZED',
  
  // 区块链错误
  BLOCKCHAIN_ERROR: 'BLOCKCHAIN_ERROR',
  TRANSACTION_FAILED: 'TRANSACTION_FAILED',
  INSUFFICIENT_GAS: 'INSUFFICIENT_GAS',
  NETWORK_MISMATCH: 'NETWORK_MISMATCH',
  
  // 交易错误
  TRANSACTION_NOT_FOUND: 'TRANSACTION_NOT_FOUND',
  TRANSACTION_TIMEOUT: 'TRANSACTION_TIMEOUT',
  TRANSACTION_REJECTED: 'TRANSACTION_REJECTED',
  
  // 促进器错误
  FACILITATOR_ERROR: 'FACILITATOR_ERROR',
  FACILITATOR_UNAVAILABLE: 'FACILITATOR_UNAVAILABLE',
  FACILITATOR_TIMEOUT: 'FACILITATOR_TIMEOUT'
} as const

/**
 * HTTP状态码映射
 */
export const HTTP_STATUS_CODES = {
  OK: 200,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504
} as const

/**
 * 创建错误实例的工厂函数
 */
export class ErrorFactory {
  /**
   * 从HTTP响应创建错误
   */
  static fromHttpResponse(response: any): X402Error {
    const { status, data, message } = response
    
    switch (status) {
      case HTTP_STATUS_CODES.BAD_REQUEST:
        return new X402Error(
          data?.message || message || '请求参数错误',
          ERROR_CODES.INVALID_CONFIGURATION,
          status,
          data
        )
      
      case HTTP_STATUS_CODES.UNAUTHORIZED:
        return new AuthorizationError(
          data?.message || message || '未授权访问',
          data
        )
      
      case HTTP_STATUS_CODES.FORBIDDEN:
        return new AuthorizationError(
          data?.message || message || '权限不足',
          data
        )
      
      case HTTP_STATUS_CODES.NOT_FOUND:
        return new X402Error(
          data?.message || message || '资源未找到',
          ERROR_CODES.TRANSACTION_NOT_FOUND,
          status,
          data
        )
      
      case HTTP_STATUS_CODES.CONFLICT:
        return new X402Error(
          data?.message || message || '资源冲突',
          ERROR_CODES.REPLAY_ATTACK,
          status,
          data
        )
      
      case HTTP_STATUS_CODES.UNPROCESSABLE_ENTITY:
        return new VerificationError(
          data?.message || message || '支付验证失败',
          data
        )
      
      case HTTP_STATUS_CODES.TOO_MANY_REQUESTS:
        return new NetworkError(
          data?.message || message || '请求过于频繁',
          status,
          data
        )
      
      case HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR:
      case HTTP_STATUS_CODES.BAD_GATEWAY:
      case HTTP_STATUS_CODES.SERVICE_UNAVAILABLE:
      case HTTP_STATUS_CODES.GATEWAY_TIMEOUT:
        return new NetworkError(
          data?.message || message || '服务器错误',
          status,
          data
        )
      
      default:
        return new X402Error(
          data?.message || message || '未知错误',
          ERROR_CODES.UNKNOWN_ERROR,
          status,
          data
        )
    }
  }

  /**
   * 从网络错误创建错误
   */
  static fromNetworkError(error: any): NetworkError {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new NetworkError(
        '请求超时',
        HTTP_STATUS_CODES.GATEWAY_TIMEOUT,
        { originalError: error }
      )
    }
    
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      return new NetworkError(
        '连接失败',
        HTTP_STATUS_CODES.SERVICE_UNAVAILABLE,
        { originalError: error }
      )
    }
    
    return new NetworkError(
      error.message || '网络错误',
      undefined,
      { originalError: error }
    )
  }

  /**
   * 从签名错误创建错误
   */
  static fromSignatureError(error: any): SignatureError {
    if (error.code === 4001) {
      return new SignatureError(
        '用户取消了签名请求',
        { code: error.code }
      )
    }
    
    if (error.code === -32601) {
      return new SignatureError(
        '签名方法不存在',
        { code: error.code }
      )
    }
    
    return new SignatureError(
      error.message || '签名失败',
      { originalError: error }
    )
  }

  /**
   * 从区块链错误创建错误
   */
  static fromBlockchainError(error: any): X402Error {
    const message = error.message || error.reason || '区块链交易失败'
    
    if (message.includes('insufficient funds')) {
      return new X402Error(
        '余额不足',
        ERROR_CODES.INSUFFICIENT_FUNDS,
        undefined,
        { originalError: error }
      )
    }
    
    if (message.includes('gas')) {
      return new X402Error(
        'Gas费用不足',
        ERROR_CODES.INSUFFICIENT_GAS,
        undefined,
        { originalError: error }
      )
    }
    
    if (message.includes('nonce')) {
      return new X402Error(
        'Nonce错误',
        ERROR_CODES.BLOCKCHAIN_ERROR,
        undefined,
        { originalError: error }
      )
    }
    
    return new X402Error(
      message,
      ERROR_CODES.BLOCKCHAIN_ERROR,
      undefined,
      { originalError: error }
    )
  }

  /**
   * 创建配置错误
   */
  static configuration(message: string, details?: Record<string, any>): ConfigurationError {
    return new ConfigurationError(message, details)
  }

  /**
   * 创建验证错误
   */
  static verification(message: string, details?: Record<string, any>): VerificationError {
    return new VerificationError(message, details)
  }

  /**
   * 创建授权错误
   */
  static authorization(message: string, details?: Record<string, any>): AuthorizationError {
    return new AuthorizationError(message, details)
  }
}

/**
 * 错误处理工具类
 */
export class ErrorHandler {
  /**
   * 检查错误是否可重试
   */
  static isRetryable(error: any): boolean {
    if (error instanceof NetworkError) {
      return [502, 503, 504].includes(error.statusCode || 0)
    }
    
    if (error instanceof X402Error) {
      return [
        ERROR_CODES.NETWORK_ERROR,
        ERROR_CODES.FACILITATOR_TIMEOUT,
        ERROR_CODES.TRANSACTION_TIMEOUT
      ].includes(error.code)
    }
    
    return false
  }

  /**
   * 获取重试延迟时间
   */
  static getRetryDelay(attempt: number, baseDelay: number = 1000, maxDelay: number = 10000): number {
    const delay = baseDelay * Math.pow(2, attempt - 1)
    return Math.min(delay, maxDelay)
  }

  /**
   * 记录错误日志
   */
  static logError(error: any, context?: string): void {
    const timestamp = new Date().toISOString()
    const logMessage = `[${timestamp}] ${context ? `[${context}] ` : ''}${error.name}: ${error.message}`
    
    if (error.details) {
      console.error(logMessage, 'Details:', error.details)
    } else {
      console.error(logMessage)
    }
  }

  /**
   * 格式化错误信息
   */
  static formatError(error: any): string {
    if (error instanceof X402Error) {
      return `${error.name}: ${error.message}`
    }
    
    if (error instanceof Error) {
      return `${error.name}: ${error.message}`
    }
    
    return String(error)
  }
}
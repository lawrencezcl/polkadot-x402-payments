import { SDKError, RetryOptions } from './types';

/**
 * SDK错误类
 */
export class X402SDKError extends Error {
  public readonly code: string;
  public readonly details?: any;
  public readonly timestamp: number;
  public readonly retryable: boolean;

  constructor(
    code: string,
    message: string,
    details?: any,
    retryable: boolean = false
  ) {
    super(message);
    this.name = 'X402SDKError';
    this.code = code;
    this.details = details;
    this.timestamp = Date.now();
    this.retryable = retryable;
  }

  toJSON(): SDKError {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
      timestamp: this.timestamp,
      retryable: this.retryable
    };
  }
}

/**
 * 错误代码常量
 */
export const ERROR_CODES = {
  // 网络相关错误
  NETWORK_CONNECTION_FAILED: 'NETWORK_CONNECTION_FAILED',
  NETWORK_TIMEOUT: 'NETWORK_TIMEOUT',
  NETWORK_DISCONNECTED: 'NETWORK_DISCONNECTED',
  
  // 合约相关错误
  CONTRACT_NOT_INITIALIZED: 'CONTRACT_NOT_INITIALIZED',
  CONTRACT_CALL_FAILED: 'CONTRACT_CALL_FAILED',
  CONTRACT_QUERY_FAILED: 'CONTRACT_QUERY_FAILED',
  CONTRACT_DEPLOYMENT_FAILED: 'CONTRACT_DEPLOYMENT_FAILED',
  
  // 账户相关错误
  ACCOUNT_NOT_LOADED: 'ACCOUNT_NOT_LOADED',
  ACCOUNT_INVALID: 'ACCOUNT_INVALID',
  INSUFFICIENT_BALANCE: 'INSUFFICIENT_BALANCE',
  INVALID_PRIVATE_KEY: 'INVALID_PRIVATE_KEY',
  INVALID_MNEMONIC: 'INVALID_MNEMONIC',
  
  // 交易相关错误
  TRANSACTION_FAILED: 'TRANSACTION_FAILED',
  TRANSACTION_REJECTED: 'TRANSACTION_REJECTED',
  TRANSACTION_TIMEOUT: 'TRANSACTION_TIMEOUT',
  GAS_ESTIMATION_FAILED: 'GAS_ESTIMATION_FAILED',
  INSUFFICIENT_GAS: 'INSUFFICIENT_GAS',
  
  // 配置相关错误
  INVALID_CONFIG: 'INVALID_CONFIG',
  NETWORK_NOT_FOUND: 'NETWORK_NOT_FOUND',
  CONTRACT_NOT_FOUND: 'CONTRACT_NOT_FOUND',
  
  // 验证相关错误
  INVALID_PARAMETERS: 'INVALID_PARAMETERS',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  
  // 事件相关错误
  EVENT_SUBSCRIPTION_FAILED: 'EVENT_SUBSCRIPTION_FAILED',
  EVENT_LISTENER_ERROR: 'EVENT_LISTENER_ERROR',
  
  // 内部错误
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  UNKNOWN_ERROR: 'UNKNOWN_ERROR'
} as const;

/**
 * 创建SDK错误
 */
export function createError(
  code: string,
  message: string,
  details?: any,
  retryable: boolean = false
): X402SDKError {
  return new X402SDKError(code, message, details, retryable);
}

/**
 * 网络错误
 */
export function createNetworkError(message: string, details?: any): X402SDKError {
  return createError(
    ERROR_CODES.NETWORK_CONNECTION_FAILED,
    `网络连接失败: ${message}`,
    details,
    true
  );
}

export function createTimeoutError(operation: string, timeout: number): X402SDKError {
  return createError(
    ERROR_CODES.NETWORK_TIMEOUT,
    `${operation}操作超时 (${timeout}ms)`,
    { operation, timeout },
    true
  );
}

export function createDisconnectionError(reason?: string): X402SDKError {
  return createError(
    ERROR_CODES.NETWORK_DISCONNECTED,
    `网络连接断开${reason ? `: ${reason}` : ''}`,
    { reason },
    true
  );
}

/**
 * 合约错误
 */
export function createContractError(message: string, details?: any): X402SDKError {
  return createError(
    ERROR_CODES.CONTRACT_CALL_FAILED,
    `合约调用失败: ${message}`,
    details,
    false
  );
}

export function createContractNotInitializedError(): X402SDKError {
  return createError(
    ERROR_CODES.CONTRACT_NOT_INITIALIZED,
    '合约未初始化，请先调用initialize()方法',
    {},
    false
  );
}

export function createContractQueryError(message: string, details?: any): X402SDKError {
  return createError(
    ERROR_CODES.CONTRACT_QUERY_FAILED,
    `合约查询失败: ${message}`,
    details,
    false
  );
}

/**
 * 账户错误
 */
export function createAccountError(message: string, details?: any): X402SDKError {
  return createError(
    ERROR_CODES.ACCOUNT_INVALID,
    `账户错误: ${message}`,
    details,
    false
  );
}

export function createAccountNotLoadedError(): X402SDKError {
  return createError(
    ERROR_CODES.ACCOUNT_NOT_LOADED,
    '账户未加载，请先调用loadAccount()方法',
    {},
    false
  );
}

export function createInsufficientBalanceError(
  required: string,
  available: string
): X402SDKError {
  return createError(
    ERROR_CODES.INSUFFICIENT_BALANCE,
    `余额不足: 需要 ${required}，可用 ${available}`,
    { required, available },
    false
  );
}

export function createInvalidPrivateKeyError(): X402SDKError {
  return createError(
    ERROR_CODES.INVALID_PRIVATE_KEY,
    '私钥格式无效',
    {},
    false
  );
}

export function createInvalidMnemonicError(): X402SDKError {
  return createError(
    ERROR_CODES.INVALID_MNEMONIC,
    '助记词格式无效',
    {},
    false
  );
}

/**
 * 交易错误
 */
export function createTransactionError(message: string, details?: any): X402SDKError {
  return createError(
    ERROR_CODES.TRANSACTION_FAILED,
    `交易失败: ${message}`,
    details,
    false
  );
}

export function createTransactionRejectedError(reason?: string): X402SDKError {
  return createError(
    ERROR_CODES.TRANSACTION_REJECTED,
    `交易被拒绝${reason ? `: ${reason}` : ''}`,
    { reason },
    false
  );
}

export function createTransactionTimeoutError(hash: string): X402SDKError {
  return createError(
    ERROR_CODES.TRANSACTION_TIMEOUT,
    `交易超时: ${hash}`,
    { hash },
    true
  );
}

export function createGasEstimationError(message: string): X402SDKError {
  return createError(
    ERROR_CODES.GAS_ESTIMATION_FAILED,
    `Gas估算失败: ${message}`,
    {},
    false
  );
}

export function createInsufficientGasError(
  estimated: string,
  available: string
): X402SDKError {
  return createError(
    ERROR_CODES.INSUFFICIENT_GAS,
    `Gas不足: 估算 ${estimated}，可用 ${available}`,
    { estimated, available },
    false
  );
}

/**
 * 配置错误
 */
export function createConfigError(message: string, details?: any): X402SDKError {
  return createError(
    ERROR_CODES.INVALID_CONFIG,
    `配置错误: ${message}`,
    details,
    false
  );
}

export function createNetworkNotFoundError(network: string): X402SDKError {
  return createError(
    ERROR_CODES.NETWORK_NOT_FOUND,
    `网络配置不存在: ${network}`,
    { network },
    false
  );
}

export function createContractNotFoundError(contract: string): X402SDKError {
  return createError(
    ERROR_CODES.CONTRACT_NOT_FOUND,
    `合约配置不存在: ${contract}`,
    { contract },
    false
  );
}

/**
 * 验证错误
 */
export function createValidationError(message: string, field?: string): X402SDKError {
  return createError(
    ERROR_CODES.INVALID_PARAMETERS,
    `参数验证失败: ${message}`,
    { field, message },
    false
  );
}

/**
 * 事件错误
 */
export function createEventSubscriptionError(message: string): X402SDKError {
  return createError(
    ERROR_CODES.EVENT_SUBSCRIPTION_FAILED,
    `事件订阅失败: ${message}`,
    {},
    false
  );
}

/**
 * 重试机制
 */
export class RetryManager {
  private options: RetryOptions;

  constructor(options: Partial<RetryOptions> = {}) {
    this.options = {
      maxAttempts: 3,
      delay: 1000,
      backoffMultiplier: 2,
      maxDelay: 10000,
      retryableErrors: [
        ERROR_CODES.NETWORK_CONNECTION_FAILED,
        ERROR_CODES.NETWORK_TIMEOUT,
        ERROR_CODES.TRANSACTION_TIMEOUT
      ],
      ...options
    };
  }

  /**
   * 执行带重试的操作
   */
  async execute<T>(
    operation: () => Promise<T>,
    errorFilter?: (error: Error) => boolean
  ): Promise<T> {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= this.options.maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;
        
        // 检查是否应该重试
        const isRetryable = this.isRetryableError(lastError) && 
                          (!errorFilter || errorFilter(lastError)) &&
                          attempt < this.options.maxAttempts;
        
        if (!isRetryable) {
          throw lastError;
        }
        
        // 计算延迟时间
        const delay = Math.min(
          this.options.delay * Math.pow(this.options.backoffMultiplier, attempt - 1),
          this.options.maxDelay
        );
        
        // 等待后重试
        await this.delay(delay);
      }
    }
    
    throw lastError!;
  }

  /**
   * 检查错误是否可重试
   */
  private isRetryableError(error: Error): boolean {
    if (error instanceof X402SDKError) {
      return this.options.retryableErrors?.includes(error.code) || error.retryable;
    }
    
    // 检查错误消息中是否包含可重试的关键词
    const retryableKeywords = [
      'timeout',
      'connection',
      'network',
      'temporary',
      'rate limit'
    ];
    
    const message = error.message.toLowerCase();
    return retryableKeywords.some(keyword => message.includes(keyword));
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 更新重试选项
   */
  updateOptions(options: Partial<RetryOptions>): void {
    this.options = { ...this.options, ...options };
  }
}

/**
 * 错误处理器
 */
export class ErrorHandler {
  private retryManager: RetryManager;
  private errorCallbacks: ((error: X402SDKError) => void)[] = [];

  constructor(retryOptions?: Partial<RetryOptions>) {
    this.retryManager = new RetryManager(retryOptions);
  }

  /**
   * 处理错误
   */
  handle(error: Error | X402SDKError): X402SDKError {
    let sdkError: X402SDKError;

    if (error instanceof X402SDKError) {
      sdkError = error;
    } else {
      sdkError = new X402SDKError(
        ERROR_CODES.UNKNOWN_ERROR,
        error.message,
        { originalError: error },
        false
      );
    }

    // 调用错误回调
    this.errorCallbacks.forEach(callback => {
      try {
        callback(sdkError);
      } catch (callbackError) {
        console.error('错误回调执行失败:', callbackError);
      }
    });

    return sdkError;
  }

  /**
   * 添加错误回调
   */
  addErrorCallback(callback: (error: X402SDKError) => void): void {
    this.errorCallbacks.push(callback);
  }

  /**
   * 移除错误回调
   */
  removeErrorCallback(callback: (error: X402SDKError) => void): void {
    const index = this.errorCallbacks.indexOf(callback);
    if (index > -1) {
      this.errorCallbacks.splice(index, 1);
    }
  }

  /**
   * 获取重试管理器
   */
  getRetryManager(): RetryManager {
    return this.retryManager;
  }
}

// 导出默认实例
export const defaultErrorHandler = new ErrorHandler();
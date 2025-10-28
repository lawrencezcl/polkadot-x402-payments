/**
 * X402 Retry Mechanism Module
 */

import { RetryConfig } from './types'
import { ErrorHandler } from './errors'

/**
 * 默认重试配置
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  attempts: 3,
  delay: 1000,
  backoffFactor: 2,
  maxDelay: 10000,
  retryableStatuses: [408, 429, 500, 502, 503, 504],
  retryableErrors: [
    'NETWORK_ERROR',
    'FACILITATOR_TIMEOUT',
    'TRANSACTION_TIMEOUT',
    'CONNECTION_ERROR'
  ]
}

/**
 * 重试策略接口
 */
export interface RetryStrategy {
  shouldRetry(error: any, attempt: number): boolean
  getDelay(attempt: number): number
  getMaxAttempts(): number
}

/**
 * 指数退避重试策略
 */
export class ExponentialBackoffRetry implements RetryStrategy {
  private config: RetryConfig

  constructor(config: Partial<RetryConfig> = {}) {
    this.config = { ...DEFAULT_RETRY_CONFIG, ...config }
  }

  shouldRetry(error: any, attempt: number): boolean {
    if (attempt >= this.config.attempts) {
      return false
    }

    // 检查HTTP状态码
    if (error.statusCode && this.config.retryableStatuses.includes(error.statusCode)) {
      return true
    }

    // 检查错误类型
    if (error.code && this.config.retryableErrors.includes(error.code)) {
      return true
    }

    // 检查网络错误
    if (error.name === 'NetworkError' || error.name === 'ECONNRESET' || error.name === 'ETIMEDOUT') {
      return true
    }

    return false
  }

  getDelay(attempt: number): number {
    const delay = this.config.delay * Math.pow(this.config.backoffFactor, attempt - 1)
    return Math.min(delay, this.config.maxDelay)
  }

  getMaxAttempts(): number {
    return this.config.attempts
  }
}

/**
 * 固定延迟重试策略
 */
export class FixedDelayRetry implements RetryStrategy {
  private config: RetryConfig

  constructor(config: Partial<RetryConfig> = {}) {
    this.config = { ...DEFAULT_RETRY_CONFIG, ...config }
  }

  shouldRetry(error: any, attempt: number): boolean {
    return attempt < this.config.attempts
  }

  getDelay(attempt: number): number {
    return this.config.delay
  }

  getMaxAttempts(): number {
    return this.config.attempts
  }
}

/**
 * 线性退避重试策略
 */
export class LinearBackoffRetry implements RetryStrategy {
  private config: RetryConfig

  constructor(config: Partial<RetryConfig> = {}) {
    this.config = { ...DEFAULT_RETRY_CONFIG, ...config }
  }

  shouldRetry(error: any, attempt: number): boolean {
    return attempt < this.config.attempts
  }

  getDelay(attempt: number): number {
    const delay = this.config.delay * attempt
    return Math.min(delay, this.config.maxDelay)
  }

  getMaxAttempts(): number {
    return this.config.attempts
  }
}

/**
 * 重试装饰器
 */
export function retryable(
  strategy: RetryStrategy = new ExponentialBackoffRetry(),
  onRetry?: (error: any, attempt: number, delay: number) => void
) {
  return function <T extends (...args: any[]) => Promise<any>>(
    target: any,
    propertyKey: string,
    descriptor: TypedPropertyDescriptor<T>
  ): TypedPropertyDescriptor<T> {
    const originalMethod = descriptor.value!

    descriptor.value = async function (this: any, ...args: any[]) {
      let lastError: any

      for (let attempt = 1; attempt <= strategy.getMaxAttempts(); attempt++) {
        try {
          const result = await originalMethod.apply(this, args)
          
          // 如果成功，重置重试计数
          if (attempt > 1) {
            console.log(`Operation succeeded on attempt ${attempt}`)
          }
          
          return result
        } catch (error) {
          lastError = error

          // 记录重试信息
          ErrorHandler.logError(error, `Retry attempt ${attempt}/${strategy.getMaxAttempts()}`)

          // 检查是否应该重试
          if (!strategy.shouldRetry(error, attempt)) {
            break
          }

          // 计算延迟时间
          const delay = strategy.getDelay(attempt)
          
          // 调用重试回调
          if (onRetry) {
            onRetry(error, attempt, delay)
          }

          // 等待后重试
          if (attempt < strategy.getMaxAttempts()) {
            await new Promise(resolve => setTimeout(resolve, delay))
          }
        }
      }

      // 所有重试都失败了
      throw lastError
    } as T

    return descriptor
  }
}

/**
 * 重试执行器
 */
export class RetryExecutor {
  private strategy: RetryStrategy

  constructor(strategy: RetryStrategy = new ExponentialBackoffRetry()) {
    this.strategy = strategy
  }

  /**
   * 执行带重试的操作
   */
  async execute<T>(
    operation: () => Promise<T>,
    onRetry?: (error: any, attempt: number, delay: number) => void
  ): Promise<T> {
    let lastError: any

    for (let attempt = 1; attempt <= this.strategy.getMaxAttempts(); attempt++) {
      try {
        const result = await operation()
        
        if (attempt > 1) {
          console.log(`Operation succeeded on attempt ${attempt}`)
        }
        
        return result
      } catch (error) {
        lastError = error

        ErrorHandler.logError(error, `Retry attempt ${attempt}/${this.strategy.getMaxAttempts()}`)

        if (!this.strategy.shouldRetry(error, attempt)) {
          break
        }

        const delay = this.strategy.getDelay(attempt)
        
        if (onRetry) {
          onRetry(error, attempt, delay)
        }

        if (attempt < this.strategy.getMaxAttempts()) {
          await new Promise(resolve => setTimeout(resolve, delay))
        }
      }
    }

    throw lastError
  }

  /**
   * 设置重试策略
   */
  setStrategy(strategy: RetryStrategy): void {
    this.strategy = strategy
  }

  /**
   * 获取当前策略
   */
  getStrategy(): RetryStrategy {
    return this.strategy
  }
}

/**
 * 条件重试策略
 */
export class ConditionalRetry implements RetryStrategy {
  private condition: (error: any, attempt: number) => boolean
  private delayCalculator: (attempt: number) => number
  private maxAttempts: number

  constructor(
    condition: (error: any, attempt: number) => boolean,
    delayCalculator: (attempt: number) => number,
    maxAttempts: number = 3
  ) {
    this.condition = condition
    this.delayCalculator = delayCalculator
    this.maxAttempts = maxAttempts
  }

  shouldRetry(error: any, attempt: number): boolean {
    return attempt < this.maxAttempts && this.condition(error, attempt)
  }

  getDelay(attempt: number): number {
    return this.delayCalculator(attempt)
  }

  getMaxAttempts(): number {
    return this.maxAttempts
  }
}

/**
 * 熔断器重试策略
 */
export class CircuitBreakerRetry implements RetryStrategy {
  private failureCount = 0
  private lastFailureTime = 0
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED'
  
  private readonly failureThreshold: number
  private readonly recoveryTimeout: number
  private readonly baseStrategy: RetryStrategy

  constructor(
    failureThreshold: number = 5,
    recoveryTimeout: number = 60000,
    baseStrategy: RetryStrategy = new ExponentialBackoffRetry()
  ) {
    this.failureThreshold = failureThreshold
    this.recoveryTimeout = recoveryTimeout
    this.baseStrategy = baseStrategy
  }

  shouldRetry(error: any, attempt: number): boolean {
    // 检查熔断器状态
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.recoveryTimeout) {
        this.state = 'HALF_OPEN'
      } else {
        return false
      }
    }

    const shouldRetry = this.baseStrategy.shouldRetry(error, attempt)
    
    if (!shouldRetry) {
      this.failureCount++
      
      if (this.failureCount >= this.failureThreshold) {
        this.state = 'OPEN'
        this.lastFailureTime = Date.now()
      }
    } else if (this.state === 'HALF_OPEN') {
      // 半开状态下成功，重置熔断器
      this.reset()
    }

    return shouldRetry
  }

  getDelay(attempt: number): number {
    return this.baseStrategy.getDelay(attempt)
  }

  getMaxAttempts(): number {
    return this.baseStrategy.getMaxAttempts()
  }

  /**
   * 重置熔断器
   */
  reset(): void {
    this.failureCount = 0
    this.state = 'CLOSED'
    this.lastFailureTime = 0
  }

  /**
   * 获取熔断器状态
   */
  getState(): { state: string; failureCount: number; lastFailureTime: number } {
    return {
      state: this.state,
      failureCount: this.failureCount,
      lastFailureTime: this.lastFailureTime
    }
  }
}
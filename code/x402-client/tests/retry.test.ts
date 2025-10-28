/**
 * X402 Retry Mechanism Tests
 */

import {
  ExponentialBackoffRetry,
  FixedDelayRetry,
  LinearBackoffRetry,
  ConditionalRetry,
  CircuitBreakerRetry,
  RetryExecutor,
  retryable,
  DEFAULT_RETRY_CONFIG
} from '../src/retry'
import { ERROR_CODES } from '../src/errors'

describe('ExponentialBackoffRetry', () => {
  let strategy: ExponentialBackoffRetry

  beforeEach(() => {
    strategy = new ExponentialBackoffRetry({
      attempts: 3,
      delay: 1000,
      backoffFactor: 2,
      maxDelay: 5000
    })
  })

  describe('shouldRetry', () => {
    it('should retry when under max attempts', () => {
      expect(strategy.shouldRetry(new Error('test'), 1)).toBe(true)
      expect(strategy.shouldRetry(new Error('test'), 2)).toBe(true)
      expect(strategy.shouldRetry(new Error('test'), 3)).toBe(true)
    })

    it('should not retry when at max attempts', () => {
      expect(strategy.shouldRetry(new Error('test'), 4)).toBe(false)
    })

    it('should retry for retryable status codes', () => {
      const error = { statusCode: 500 }
      expect(strategy.shouldRetry(error, 1)).toBe(true)
    })

    it('should retry for retryable error codes', () => {
      const error = { code: ERROR_CODES.NETWORK_ERROR }
      expect(strategy.shouldRetry(error, 1)).toBe(true)
    })

    it('should not retry for non-retryable errors', () => {
      const error = { code: 'VALIDATION_ERROR' }
      expect(strategy.shouldRetry(error, 1)).toBe(false)
    })
  })

  describe('getDelay', () => {
    it('should calculate exponential delay', () => {
      expect(strategy.getDelay(1)).toBe(1000)
      expect(strategy.getDelay(2)).toBe(2000)
      expect(strategy.getDelay(3)).toBe(4000)
    })

    it('should respect max delay', () => {
      expect(strategy.getDelay(10)).toBe(5000)
    })
  })

  describe('getMaxAttempts', () => {
    it('should return max attempts', () => {
      expect(strategy.getMaxAttempts()).toBe(3)
    })
  })
})

describe('FixedDelayRetry', () => {
  let strategy: FixedDelayRetry

  beforeEach(() => {
    strategy = new FixedDelayRetry({
      attempts: 5,
      delay: 2000
    })
  })

  describe('shouldRetry', () => {
    it('should retry when under max attempts', () => {
      expect(strategy.shouldRetry(new Error('test'), 1)).toBe(true)
      expect(strategy.shouldRetry(new Error('test'), 4)).toBe(true)
      expect(strategy.shouldRetry(new Error('test'), 5)).toBe(true)
    })

    it('should not retry when at max attempts', () => {
      expect(strategy.shouldRetry(new Error('test'), 6)).toBe(false)
    })
  })

  describe('getDelay', () => {
    it('should return fixed delay', () => {
      expect(strategy.getDelay(1)).toBe(2000)
      expect(strategy.getDelay(5)).toBe(2000)
    })
  })
})

describe('LinearBackoffRetry', () => {
  let strategy: LinearBackoffRetry

  beforeEach(() => {
    strategy = new LinearBackoffRetry({
      attempts: 4,
      delay: 1000,
      maxDelay: 5000
    })
  })

  describe('shouldRetry', () => {
    it('should retry when under max attempts', () => {
      expect(strategy.shouldRetry(new Error('test'), 1)).toBe(true)
      expect(strategy.shouldRetry(new Error('test'), 3)).toBe(true)
      expect(strategy.shouldRetry(new Error('test'), 4)).toBe(true)
    })

    it('should not retry when at max attempts', () => {
      expect(strategy.shouldRetry(new Error('test'), 5)).toBe(false)
    })
  })

  describe('getDelay', () => {
    it('should calculate linear delay', () => {
      expect(strategy.getDelay(1)).toBe(1000)
      expect(strategy.getDelay(2)).toBe(2000)
      expect(strategy.getDelay(3)).toBe(3000)
      expect(strategy.getDelay(4)).toBe(4000)
    })

    it('should respect max delay', () => {
      expect(strategy.getDelay(10)).toBe(5000)
    })
  })
})

describe('ConditionalRetry', () => {
  let strategy: ConditionalRetry

  beforeEach(() => {
    strategy = new ConditionalRetry(
      (error, attempt) => error.code === 'NETWORK_ERROR' && attempt < 3,
      (attempt) => 1000 * attempt,
      5
    )
  })

  describe('shouldRetry', () => {
    it('should retry when condition is met', () => {
      expect(strategy.shouldRetry({ code: 'NETWORK_ERROR' }, 1)).toBe(true)
      expect(strategy.shouldRetry({ code: 'NETWORK_ERROR' }, 2)).toBe(true)
    })

    it('should not retry when condition is not met', () => {
      expect(strategy.shouldRetry({ code: 'VALIDATION_ERROR' }, 1)).toBe(false)
      expect(strategy.shouldRetry({ code: 'NETWORK_ERROR' }, 3)).toBe(false)
      expect(strategy.shouldRetry({ code: 'NETWORK_ERROR' }, 6)).toBe(false)
    })
  })

  describe('getDelay', () => {
    it('should use custom delay calculator', () => {
      expect(strategy.getDelay(1)).toBe(1000)
      expect(strategy.getDelay(2)).toBe(2000)
      expect(strategy.getDelay(3)).toBe(3000)
    })
  })
})

describe('CircuitBreakerRetry', () => {
  let strategy: CircuitBreakerRetry

  beforeEach(() => {
    strategy = new CircuitBreakerRetry(3, 1000)
  })

  describe('shouldRetry', () => {
    it('should retry when circuit is closed', () => {
      expect(strategy.shouldRetry(new Error('test'), 1)).toBe(true)
    })

    it('should open circuit after threshold', () => {
      strategy.shouldRetry(new Error('test'), 1)
      strategy.shouldRetry(new Error('test'), 2)
      strategy.shouldRetry(new Error('test'), 3)
      
      // Next attempt should not retry (circuit is open)
      expect(strategy.shouldRetry(new Error('test'), 4)).toBe(false)
    })

    it('should transition to half-open after timeout', async () => {
      // Open the circuit
      strategy.shouldRetry(new Error('test'), 1)
      strategy.shouldRetry(new Error('test'), 2)
      strategy.shouldRetry(new Error('test'), 3)
      
      // Wait for recovery timeout
      await new Promise(resolve => setTimeout(resolve, 1100))
      
      // Should allow one retry attempt (half-open)
      expect(strategy.shouldRetry(new Error('test'), 4)).toBe(true)
    })
  })

  describe('getDelay', () => {
    it('should use base strategy delay', () => {
      expect(strategy.getDelay(1)).toBe(1000) // Default base strategy delay
    })
  })

  describe('getMaxAttempts', () => {
    it('should return base strategy max attempts', () => {
      expect(strategy.getMaxAttempts()).toBe(3) // Default base strategy attempts
    })
  })

  describe('reset', () => {
    it('should reset circuit breaker state', () => {
      // Open the circuit
      strategy.shouldRetry(new Error('test'), 1)
      strategy.shouldRetry(new Error('test'), 2)
      strategy.shouldRetry(new Error('test'), 3)
      
      // Reset
      strategy.reset()
      
      const state = strategy.getState()
      expect(state.state).toBe('CLOSED')
      expect(state.failureCount).toBe(0)
    })
  })

  describe('getState', () => {
    it('should return current state', () => {
      const state = strategy.getState()
      expect(state).toEqual({
        state: 'CLOSED',
        failureCount: 0,
        lastFailureTime: 0
      })
    })
  })
})

describe('RetryExecutor', () => {
  let executor: RetryExecutor

  beforeEach(() => {
    executor = new RetryExecutor(new ExponentialBackoffRetry({ attempts: 3, delay: 100 }))
  })

  describe('execute', () => {
    it('should execute operation successfully on first attempt', async () => {
      const operation = jest.fn().mockResolvedValue('success')
      
      const result = await executor.execute(operation)
      
      expect(result).toBe('success')
      expect(operation).toHaveBeenCalledTimes(1)
    })

    it('should retry and eventually succeed', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('temporary error'))
        .mockRejectedValueOnce(new Error('temporary error'))
        .mockResolvedValue('success')
      
      const result = await executor.execute(operation)
      
      expect(result).toBe('success')
      expect(operation).toHaveBeenCalledTimes(3)
    })

    it('should fail after max attempts', async () => {
      const error = new Error('permanent error')
      const operation = jest.fn().mockRejectedValue(error)
      
      await expect(executor.execute(operation)).rejects.toThrow('permanent error')
      expect(operation).toHaveBeenCalledTimes(3)
    })

    it('should call onRetry callback', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('error 1'))
        .mockRejectedValueOnce(new Error('error 2'))
        .mockResolvedValue('success')
      
      const onRetry = jest.fn()
      
      await executor.execute(operation, onRetry)
      
      expect(onRetry).toHaveBeenCalledTimes(2)
      expect(onRetry).toHaveBeenNthCalledWith(1, expect.any(Error), 1, 1000)
      expect(onRetry).toHaveBeenNthCalledWith(2, expect.any(Error), 2, 2000)
    })
  })

  describe('setStrategy', () => {
    it('should update retry strategy', () => {
      const newStrategy = new FixedDelayRetry({ attempts: 5, delay: 2000 })
      executor.setStrategy(newStrategy)
      
      expect(executor.getStrategy()).toBe(newStrategy)
    })
  })

  describe('getStrategy', () => {
    it('should return current strategy', () => {
      const strategy = executor.getStrategy()
      expect(strategy).toBeInstanceOf(ExponentialBackoffRetry)
    })
  })
})

describe('retryable decorator', () => {
  class TestClass {
    @retryable(new ExponentialBackoffRetry({ attempts: 2, delay: 100 }))
    async method(): Promise<string> {
      return 'success'
    }

    @retryable(
      new ExponentialBackoffRetry({ attempts: 2, delay: 100 }),
      (error, attempt, delay) => console.log(`Retry ${attempt} in ${delay}ms`)
    )
    async methodWithCallback(): Promise<string> {
      return 'success'
    }
  }

  it('should retry decorated method', async () => {
    const instance = new TestClass()
    const methodSpy = jest.spyOn(instance, 'method')
      .mockRejectedValueOnce(new Error('error'))
      .mockResolvedValue('success')
    
    const result = await instance.method()
    
    expect(result).toBe('success')
    expect(methodSpy).toHaveBeenCalledTimes(2)
  })

  it('should call retry callback', async () => {
    const instance = new TestClass()
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation()
    
    const methodSpy = jest.spyOn(instance, 'methodWithCallback')
      .mockRejectedValueOnce(new Error('error'))
      .mockResolvedValue('success')
    
    await instance.methodWithCallback()
    
    expect(consoleSpy).toHaveBeenCalledWith('Retry 1 in 1000ms')
    
    consoleSpy.mockRestore()
  })

  it('should fail after max attempts', async () => {
    const instance = new TestClass()
    const methodSpy = jest.spyOn(instance, 'method')
      .mockRejectedValue(new Error('error'))
    
    await expect(instance.method()).rejects.toThrow('error')
    expect(methodSpy).toHaveBeenCalledTimes(2)
  })
})

describe('DEFAULT_RETRY_CONFIG', () => {
  it('should have correct default values', () => {
    expect(DEFAULT_RETRY_CONFIG.attempts).toBe(3)
    expect(DEFAULT_RETRY_CONFIG.delay).toBe(1000)
    expect(DEFAULT_RETRY_CONFIG.backoffFactor).toBe(2)
    expect(DEFAULT_RETRY_CONFIG.maxDelay).toBe(10000)
    expect(DEFAULT_RETRY_CONFIG.retryableStatuses).toEqual([408, 429, 500, 502, 503, 504])
    expect(DEFAULT_RETRY_CONFIG.retryableErrors).toContain('NETWORK_ERROR')
  })
})
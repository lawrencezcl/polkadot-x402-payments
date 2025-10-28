/**
 * X402 Error Handling Tests
 */

import {
  ErrorFactory,
  ErrorHandler,
  ERROR_CODES,
  HTTP_STATUS_CODES
} from '../src/errors'
import {
  X402Error,
  NetworkError,
  VerificationError,
  SignatureError,
  AuthorizationError,
  ConfigurationError
} from '../src/types'

describe('ErrorFactory', () => {
  describe('fromHttpResponse', () => {
    it('should create X402Error for BAD_REQUEST', () => {
      const response = {
        status: 400,
        data: { message: 'Invalid request' }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(X402Error)
      expect(error.code).toBe(ERROR_CODES.INVALID_CONFIGURATION)
      expect(error.statusCode).toBe(400)
      expect(error.message).toBe('Invalid request')
    })

    it('should create AuthorizationError for UNAUTHORIZED', () => {
      const response = {
        status: 401,
        data: { message: 'Unauthorized access' }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(AuthorizationError)
      expect(error.code).toBe(ERROR_CODES.UNAUTHORIZED)
      expect(error.statusCode).toBe(401)
      expect(error.message).toBe('Unauthorized access')
    })

    it('should create AuthorizationError for FORBIDDEN', () => {
      const response = {
        status: 403,
        data: { message: 'Access forbidden' }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(AuthorizationError)
      expect(error.code).toBe(ERROR_CODES.INSUFFICIENT_PERMISSIONS)
      expect(error.statusCode).toBe(403)
      expect(error.message).toBe('Access forbidden')
    })

    it('should create X402Error for NOT_FOUND', () => {
      const response = {
        status: 404,
        data: { message: 'Resource not found' }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(X402Error)
      expect(error.code).toBe(ERROR_CODES.TRANSACTION_NOT_FOUND)
      expect(error.statusCode).toBe(404)
      expect(error.message).toBe('Resource not found')
    })

    it('should create X402Error for CONFLICT', () => {
      const response = {
        status: 409,
        data: { message: 'Resource conflict' }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(X402Error)
      expect(error.code).toBe(ERROR_CODES.REPLAY_ATTACK)
      expect(error.statusCode).toBe(409)
      expect(error.message).toBe('Resource conflict')
    })

    it('should create VerificationError for UNPROCESSABLE_ENTITY', () => {
      const response = {
        status: 422,
        data: { message: 'Payment verification failed' }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(VerificationError)
      expect(error.code).toBe(ERROR_CODES.VERIFICATION_FAILED)
      expect(error.statusCode).toBe(422)
      expect(error.message).toBe('Payment verification failed')
    })

    it('should create NetworkError for TOO_MANY_REQUESTS', () => {
      const response = {
        status: 429,
        data: { message: 'Rate limit exceeded' }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(NetworkError)
      expect(error.code).toBe(ERROR_CODES.NETWORK_ERROR)
      expect(error.statusCode).toBe(429)
      expect(error.message).toBe('Rate limit exceeded')
    })

    it('should create NetworkError for server errors', () => {
      const response = {
        status: 500,
        data: { message: 'Internal server error' }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(NetworkError)
      expect(error.code).toBe(ERROR_CODES.NETWORK_ERROR)
      expect(error.statusCode).toBe(500)
      expect(error.message).toBe('Internal server error')
    })

    it('should handle unknown status codes', () => {
      const response = {
        status: 418,
        data: { message: "I'm a teapot" }
      }

      const error = ErrorFactory.fromHttpResponse(response)

      expect(error).toBeInstanceOf(X402Error)
      expect(error.code).toBe(ERROR_CODES.UNKNOWN_ERROR)
      expect(error.statusCode).toBe(418)
      expect(error.message).toBe("I'm a teapot")
    })
  })

  describe('fromNetworkError', () => {
    it('should create NetworkError for timeout errors', () => {
      const error = {
        code: 'ECONNABORTED',
        message: 'Request timeout'
      }

      const networkError = ErrorFactory.fromNetworkError(error)

      expect(networkError).toBeInstanceOf(NetworkError)
      expect(networkError.message).toBe('请求超时')
      expect(networkError.statusCode).toBe(HTTP_STATUS_CODES.GATEWAY_TIMEOUT)
    })

    it('should create NetworkError for connection errors', () => {
      const error = {
        code: 'ECONNREFUSED',
        message: 'Connection refused'
      }

      const networkError = ErrorFactory.fromNetworkError(error)

      expect(networkError).toBeInstanceOf(NetworkError)
      expect(networkError.message).toBe('连接失败')
      expect(networkError.statusCode).toBe(HTTP_STATUS_CODES.SERVICE_UNAVAILABLE)
    })

    it('should create generic NetworkError for other errors', () => {
      const error = {
        message: 'Generic network error'
      }

      const networkError = ErrorFactory.fromNetworkError(error)

      expect(networkError).toBeInstanceOf(NetworkError)
      expect(networkError.message).toBe('Generic network error')
    })
  })

  describe('fromSignatureError', () => {
    it('should create SignatureError for user cancellation', () => {
      const error = {
        code: 4001,
        message: 'User rejected the request'
      }

      const signatureError = ErrorFactory.fromSignatureError(error)

      expect(signatureError).toBeInstanceOf(SignatureError)
      expect(signatureError.message).toBe('用户取消了签名请求')
    })

    it('should create SignatureError for method not found', () => {
      const error = {
        code: -32601,
        message: 'Method not found'
      }

      const signatureError = ErrorFactory.fromSignatureError(error)

      expect(signatureError).toBeInstanceOf(SignatureError)
      expect(signatureError.message).toBe('签名方法不存在')
    })

    it('should create generic SignatureError for other errors', () => {
      const error = {
        message: 'Generic signature error'
      }

      const signatureError = ErrorFactory.fromSignatureError(error)

      expect(signatureError).toBeInstanceOf(SignatureError)
      expect(signatureError.message).toBe('Generic signature error')
    })
  })

  describe('fromBlockchainError', () => {
    it('should create X402Error for insufficient funds', () => {
      const error = {
        message: 'insufficient funds for gas'
      }

      const blockchainError = ErrorFactory.fromBlockchainError(error)

      expect(blockchainError).toBeInstanceOf(X402Error)
      expect(blockchainError.code).toBe(ERROR_CODES.INSUFFICIENT_FUNDS)
      expect(blockchainError.message).toBe('余额不足')
    })

    it('should create X402Error for gas errors', () => {
      const error = {
        message: 'gas required exceeds allowance'
      }

      const blockchainError = ErrorFactory.fromBlockchainError(error)

      expect(blockchainError).toBeInstanceOf(X402Error)
      expect(blockchainError.code).toBe(ERROR_CODES.INSUFFICIENT_GAS)
      expect(blockchainError.message).toBe('Gas费用不足')
    })

    it('should create X402Error for nonce errors', () => {
      const error = {
        message: 'nonce too low'
      }

      const blockchainError = ErrorFactory.fromBlockchainError(error)

      expect(blockchainError).toBeInstanceOf(X402Error)
      expect(blockchainError.code).toBe(ERROR_CODES.BLOCKCHAIN_ERROR)
      expect(blockchainError.message).toBe('Nonce错误')
    })

    it('should create generic X402Error for other blockchain errors', () => {
      const error = {
        message: 'Generic blockchain error'
      }

      const blockchainError = ErrorFactory.fromBlockchainError(error)

      expect(blockchainError).toBeInstanceOf(X402Error)
      expect(blockchainError.code).toBe(ERROR_CODES.BLOCKCHAIN_ERROR)
      expect(blockchainError.message).toBe('Generic blockchain error')
    })
  })

  describe('configuration', () => {
    it('should create ConfigurationError', () => {
      const error = ErrorFactory.configuration('Invalid configuration', { key: 'value' })

      expect(error).toBeInstanceOf(ConfigurationError)
      expect(error.message).toBe('Invalid configuration')
      expect(error.details).toEqual({ key: 'value' })
    })
  })

  describe('verification', () => {
    it('should create VerificationError', () => {
      const error = ErrorFactory.verification('Verification failed', { field: 'signature' })

      expect(error).toBeInstanceOf(VerificationError)
      expect(error.message).toBe('Verification failed')
      expect(error.details).toEqual({ field: 'signature' })
    })
  })

  describe('authorization', () => {
    it('should create AuthorizationError', () => {
      const error = ErrorFactory.authorization('Unauthorized', { action: 'sign' })

      expect(error).toBeInstanceOf(AuthorizationError)
      expect(error.message).toBe('Unauthorized')
      expect(error.details).toEqual({ action: 'sign' })
    })
  })
})

describe('ErrorHandler', () => {
  describe('isRetryable', () => {
    it('should return true for retryable network errors', () => {
      const networkError = new NetworkError('Service unavailable', 503)
      expect(ErrorHandler.isRetryable(networkError)).toBe(true)
    })

    it('should return true for retryable X402 errors', () => {
      const x402Error = new X402Error('Network error', ERROR_CODES.NETWORK_ERROR)
      expect(ErrorHandler.isRetryable(x402Error)).toBe(true)
    })

    it('should return false for non-retryable errors', () => {
      const verificationError = new VerificationError('Invalid signature')
      expect(ErrorHandler.isRetryable(verificationError)).toBe(false)
    })
  })

  describe('getRetryDelay', () => {
    it('should calculate exponential backoff delay', () => {
      expect(ErrorHandler.getRetryDelay(1, 1000)).toBe(1000)
      expect(ErrorHandler.getRetryDelay(2, 1000)).toBe(2000)
      expect(ErrorHandler.getRetryDelay(3, 1000)).toBe(4000)
    })

    it('should respect max delay', () => {
      expect(ErrorHandler.getRetryDelay(10, 1000, 5000)).toBe(5000)
    })
  })

  describe('formatError', () => {
    it('should format X402Error', () => {
      const error = new X402Error('Test error', 'TEST_ERROR')
      expect(ErrorHandler.formatError(error)).toBe('X402Error: Test error')
    })

    it('should format generic Error', () => {
      const error = new Error('Generic error')
      expect(ErrorHandler.formatError(error)).toBe('Error: Generic error')
    })

    it('should format string error', () => {
      expect(ErrorHandler.formatError('String error')).toBe('String error')
    })
  })

  describe('logError', () => {
    it('should log error with context', () => {
      const error = new Error('Test error')
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()

      ErrorHandler.logError(error, 'Test context')

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[Test context]'),
        'Test error'
      )

      consoleSpy.mockRestore()
    })

    it('should log error with details', () => {
      const error = new X402Error('Test error', 'TEST_ERROR', 400, { key: 'value' })
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()

      ErrorHandler.logError(error)

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('X402Error: Test error'),
        'Details:',
        { key: 'value' }
      )

      consoleSpy.mockRestore()
    })
  })
})

describe('Error Classes', () => {
  describe('X402Error', () => {
    it('should create X402Error with all properties', () => {
      const error = new X402Error('Test message', 'TEST_CODE', 400, { key: 'value' })

      expect(error.name).toBe('X402Error')
      expect(error.message).toBe('Test message')
      expect(error.code).toBe('TEST_CODE')
      expect(error.statusCode).toBe(400)
      expect(error.details).toEqual({ key: 'value' })
    })
  })

  describe('NetworkError', () => {
    it('should create NetworkError', () => {
      const error = new NetworkError('Network error', 500, { url: 'test.com' })

      expect(error.name).toBe('NetworkError')
      expect(error.code).toBe('NETWORK_ERROR')
      expect(error.statusCode).toBe(500)
      expect(error.details).toEqual({ url: 'test.com' })
    })
  })

  describe('VerificationError', () => {
    it('should create VerificationError', () => {
      const error = new VerificationError('Verification failed', { field: 'signature' })

      expect(error.name).toBe('VerificationError')
      expect(error.code).toBe('VERIFICATION_ERROR')
      expect(error.details).toEqual({ field: 'signature' })
    })
  })

  describe('SignatureError', () => {
    it('should create SignatureError', () => {
      const error = new SignatureError('Signature failed', { method: 'signTypedData' })

      expect(error.name).toBe('SignatureError')
      expect(error.code).toBe('SIGNATURE_ERROR')
      expect(error.details).toEqual({ method: 'signTypedData' })
    })
  })

  describe('AuthorizationError', () => {
    it('should create AuthorizationError', () => {
      const error = new AuthorizationError('Unauthorized', { action: 'sign' })

      expect(error.name).toBe('AuthorizationError')
      expect(error.code).toBe('AUTHORIZATION_ERROR')
      expect(error.details).toEqual({ action: 'sign' })
    })
  })

  describe('ConfigurationError', () => {
    it('should create ConfigurationError', () => {
      const error = new ConfigurationError('Invalid config', { key: 'missing' })

      expect(error.name).toBe('ConfigurationError')
      expect(error.code).toBe('CONFIGURATION_ERROR')
      expect(error.details).toEqual({ key: 'missing' })
    })
  })
})
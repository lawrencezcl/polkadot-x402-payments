/**
 * X402 Client Tests
 */

import { X402Client, X402ClientFactory } from '../src/client'
import { SignatureManager } from '../src/signature'
import { 
  PaymentRequest, 
  PaymentOffer, 
  SignatureData,
  ClientConfig,
  EventListener 
} from '../src/types'
import { ErrorFactory } from '../src/errors'

// Mock axios
const mockAxios = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn()
}

jest.mock('axios', () => ({
  create: jest.fn(() => ({
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() }
    },
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn()
  }))
}))

describe('X402Client', () => {
  let client: X402Client
  let config: ClientConfig

  beforeEach(() => {
    config = {
      apiUrl: 'https://api.example.com',
      apiKey: 'test-api-key',
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      defaultNetwork: 'Base Sepolia',
      defaultAsset: 'USDC',
      enableLogging: false
    }
    
    client = new X402Client(config)
  })

  afterEach(() => {
    client.destroy()
    jest.clearAllMocks()
  })

  describe('constructor', () => {
    it('should create client with default config', () => {
      const defaultClient = new X402Client({ apiUrl: 'https://api.example.com' })
      expect(defaultClient).toBeInstanceOf(X402Client)
    })

    it('should create client with custom config', () => {
      expect(client.getConfig()).toEqual(config)
    })
  })

  describe('createPayment', () => {
    const mockPaymentRequest: PaymentRequest = {
      amount: 1.0,
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'USDC',
      network: 'Base Sepolia',
      description: 'Test payment'
    }

    const mockPaymentOffer: PaymentOffer = {
      transactionId: 'mock-tx-123',
      amount: '1000000',
      asset: 'USDC',
      network: 'Base Sepolia',
      payee: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      validBefore: Date.now() + 300000,
      validAfter: Date.now(),
      nonce: 'mock-nonce-123',
      chainId: '84532'
    }

    it('should create payment successfully', async () => {
      const mockResponse = {
        data: { data: mockPaymentOffer }
      }

      mockAxios.post.mockResolvedValue(mockResponse)

      const result = await client.createPayment(mockPaymentRequest)

      expect(result).toEqual(mockPaymentOffer)
      expect(mockAxios.post).toHaveBeenCalledWith('/payments', {
        ...mockPaymentRequest,
        metadata: expect.objectContaining({
          clientVersion: '1.0.0',
          timestamp: expect.any(Number)
        })
      })
    })

    it('should handle payment creation error', async () => {
      const error = new Error('API Error')
      mockAxios.post.mockRejectedValue(error)

      await expect(client.createPayment(mockPaymentRequest))
        .rejects
        .toThrow('创建支付失败')
    })
  })

  describe('signPayment', () => {
    const mockPaymentOffer: PaymentOffer = {
      transactionId: 'mock-tx-123',
      amount: '1000000',
      asset: 'USDC',
      network: 'Base Sepolia',
      payee: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      validBefore: Date.now() + 300000,
      validAfter: Date.now(),
      nonce: 'mock-nonce-123',
      chainId: '84532'
    }

    it('should sign payment successfully', async () => {
      const mockSignatureManager = {
        getSignerAddress: jest.fn().mockResolvedValue('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'),
        createGenericSignature: jest.fn().mockResolvedValue({
          signature: '0x1234567890abcdef',
          fromAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
          toAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
          value: '1000000',
          validAfter: Date.now(),
          validBefore: Date.now() + 300000,
          nonce: 'mock-nonce-123',
          authorizationMode: 'TransferWithAuthorization'
        })
      }

      client.setSignatureManager(mockSignatureManager as any)

      const result = await client.signPayment(mockPaymentOffer)

      expect(result).toEqual(expect.objectContaining({
        signature: '0x1234567890abcdef',
        authorizationMode: 'TransferWithAuthorization'
      }))
    })

    it('should throw error when signature manager not set', async () => {
      await expect(client.signPayment(mockPaymentOffer))
        .rejects
        .toThrow('未设置签名管理器')
    })
  })

  describe('executePayment', () => {
    const mockPaymentRequest: PaymentRequest = {
      amount: 1.0,
      recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      assetType: 'USDC',
      network: 'Base Sepolia',
      description: 'Test payment'
    }

    const mockPaymentOffer: PaymentOffer = {
      transactionId: 'mock-tx-123',
      amount: '1000000',
      asset: 'USDC',
      network: 'Base Sepolia',
      payee: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      validBefore: Date.now() + 300000,
      validAfter: Date.now(),
      nonce: 'mock-nonce-123',
      chainId: '84532'
    }

    const mockSignatureData: SignatureData = {
      signature: '0x1234567890abcdef',
      fromAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      toAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
      value: '1000000',
      validAfter: Date.now(),
      validBefore: Date.now() + 300000,
      nonce: 'mock-nonce-123',
      authorizationMode: 'TransferWithAuthorization'
    }

    it('should execute payment successfully', async () => {
      const mockSignatureManager = {
        getSignerAddress: jest.fn().mockResolvedValue('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'),
        createGenericSignature: jest.fn().mockResolvedValue(mockSignatureData)
      }

      client.setSignatureManager(mockSignatureManager as any)

      // Mock the internal methods
      jest.spyOn(client as any, 'createPayment').mockResolvedValue(mockPaymentOffer)
      jest.spyOn(client as any, 'verifyPayment').mockResolvedValue({
        success: true,
        verified: true,
        transaction: { id: 'mock-tx-123' }
      })
      jest.spyOn(client as any, 'processPayment').mockResolvedValue({
        success: true,
        transaction: { id: 'mock-tx-123' },
        blockchainHash: '0x1234567890abcdef',
        settlementTime: new Date()
      })

      const result = await client.executePayment(mockPaymentRequest)

      expect(result.success).toBe(true)
      expect(result.blockchainHash).toBe('0x1234567890abcdef')
      expect(result.metadata).toEqual(expect.objectContaining({
        paymentOffer: mockPaymentOffer,
        signatureData: mockSignatureData
      }))
    })

    it('should handle payment execution failure', async () => {
      const mockSignatureManager = {
        getSignerAddress: jest.fn().mockResolvedValue('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'),
        createGenericSignature: jest.fn().mockRejectedValue(new Error('Signature failed'))
      }

      client.setSignatureManager(mockSignatureManager as any)

      const result = await client.executePayment(mockPaymentRequest)

      expect(result.success).toBe(false)
      expect(result.error).toContain('Signature failed')
    })
  })

  describe('getTransaction', () => {
    it('should get transaction successfully', async () => {
      const mockTransaction = {
        id: 'mock-tx-123',
        transactionId: 'mock-tx-123',
        status: 'completed'
      }

      mockAxios.get.mockResolvedValue({ data: { data: mockTransaction } })

      const result = await client.getTransaction('mock-tx-123')

      expect(result).toEqual(mockTransaction)
      expect(mockAxios.get).toHaveBeenCalledWith('/transactions/mock-tx-123')
    })

    it('should handle get transaction error', async () => {
      mockAxios.get.mockRejectedValue(new Error('API Error'))

      await expect(client.getTransaction('mock-tx-123'))
        .rejects
        .toThrow('查询交易失败')
    })
  })

  describe('getTransactions', () => {
    it('should get transactions list with options', async () => {
      const mockResponse = {
        data: {
          data: [],
          total: 0,
          limit: 10,
          offset: 0,
          hasMore: false
        }
      }

      mockAxios.get.mockResolvedValue(mockResponse)

      const result = await client.getTransactions({
        limit: 10,
        offset: 0,
        status: ['completed'],
        network: 'Base Sepolia'
      })

      expect(result).toEqual(mockResponse.data)
      expect(mockAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('limit=10&offset=0&status=completed&network=Base%20Sepolia')
      )
    })
  })

  describe('event listeners', () => {
    it('should set and trigger event listeners', async () => {
      const mockPaymentOffer: PaymentOffer = {
        transactionId: 'mock-tx-123',
        amount: '1000000',
        asset: 'USDC',
        network: 'Base Sepolia',
        payee: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        validBefore: Date.now() + 300000,
        validAfter: Date.now(),
        nonce: 'mock-nonce-123',
        chainId: '84532'
      }

      const listeners: EventListener = {
        onPaymentCreated: jest.fn(),
        onPaymentSigned: jest.fn(),
        onPaymentVerified: jest.fn(),
        onPaymentSettled: jest.fn()
      }

      client.setEventListeners(listeners)

      // Mock createPayment to trigger the event
      jest.spyOn(client as any, 'createPayment').mockResolvedValue(mockPaymentOffer)
      
      await client.createPayment({
        amount: 1.0,
        recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        assetType: 'USDC',
        network: 'Base Sepolia'
      })

      expect(listeners.onPaymentCreated).toHaveBeenCalledWith(mockPaymentOffer)
    })
  })

  describe('healthCheck', () => {
    it('should return true for healthy service', async () => {
      mockAxios.get.mockResolvedValue({ status: 200 })

      const result = await client.healthCheck()

      expect(result).toBe(true)
    })

    it('should return false for unhealthy service', async () => {
      mockAxios.get.mockRejectedValue(new Error('Service unavailable'))

      const result = await client.healthCheck()

      expect(result).toBe(false)
    })
  })

  describe('configuration', () => {
    it('should update configuration', () => {
      const newConfig = {
        timeout: 60000,
        enableLogging: true
      }

      client.updateConfig(newConfig)

      const updatedConfig = client.getConfig()
      expect(updatedConfig.timeout).toBe(60000)
      expect(updatedConfig.enableLogging).toBe(true)
      expect(updatedConfig.apiUrl).toBe(config.apiUrl) // unchanged
    })
  })
})

describe('X402ClientFactory', () => {
  describe('create', () => {
    it('should create client with basic config', () => {
      const config = {
        apiUrl: 'https://api.example.com',
        apiKey: 'test-key'
      }

      const client = X402ClientFactory.create(config)

      expect(client).toBeInstanceOf(X402Client)
    })
  })

  describe('createFromEnvironment', () => {
    it('should create client from environment variables', () => {
      process.env.X402_API_URL = 'https://env.example.com'
      process.env.X402_API_KEY = 'env-api-key'
      process.env.X402_FACILITATOR_URL = 'https://facilitator.example.com'
      process.env.X402_DEBUG = 'true'

      const client = X402ClientFactory.createFromEnvironment()

      expect(client).toBeInstanceOf(X402Client)
      expect(client.getConfig().apiUrl).toBe('https://env.example.com')
      expect(client.getConfig().apiKey).toBe('env-api-key')
      expect(client.getConfig().facilitatorUrl).toBe('https://facilitator.example.com')
      expect(client.getConfig().enableLogging).toBe(true)

      // Clean up
      delete process.env.X402_API_URL
      delete process.env.X402_API_KEY
      delete process.env.X402_FACILITATOR_URL
      delete process.env.X402_DEBUG
    })
  })
})
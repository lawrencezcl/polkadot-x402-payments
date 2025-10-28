/**
 * X402 Payment Protocol JavaScript/TypeScript Client Library
 * 
 * This is the main entry point for the X402 client library.
 * It provides a comprehensive API for interacting with X402 payment endpoints.
 */

// Core exports
export { X402Client, X402ClientFactory } from './client'
export { 
  ErrorFactory, 
  ErrorHandler, 
  ERROR_CODES, 
  HTTP_STATUS_CODES 
} from './errors'
export { 
  RetryExecutor, 
  ExponentialBackoffRetry, 
  FixedDelayRetry, 
  LinearBackoffRetry,
  ConditionalRetry,
  CircuitBreakerRetry,
  retryable 
} from './retry'
export { 
  NetworkManagerFactory, 
  EVMNetworkManager, 
  SVMNetworkManager, 
  PolkadotNetworkManager,
  PREDEFINED_NETWORKS 
} from './networks'
export { 
  SignatureManager, 
  SignatureProviderFactory,
  EVMSignatureProvider,
  SVMSignatureProvider,
  PolkadotSignatureProvider,
  SignatureValidator 
} from './signature'

// Type exports
export type {
  // Core types
  ClientConfig,
  PaymentRequest,
  PaymentOffer,
  SignatureData,
  Transaction,
  PaymentExecutionResult,
  VerifyResponse,
  SettlementResponse,
  ApiResponse,
  
  // Network types
  NetworkType,
  BlockchainNetwork,
  PaymentSettings,
  
  // Error types
  X402Error,
  NetworkError,
  VerificationError,
  SignatureError,
  AuthorizationError,
  ConfigurationError,
  
  // Utility types
  RetryConfig,
  PaymentOptions,
  QueryOptions,
  PaginatedResponse,
  EventListener,
  Web3Provider,
  AuthorizationMode,
  TransactionStatus
} from './types'

// Version info
export const VERSION = '1.0.0'
export const LIBRARY_NAME = 'x402-client'

// Default configurations
export const DEFAULT_CONFIG = {
  timeout: 30000,
  retryAttempts: 3,
  retryDelay: 1000,
  defaultNetwork: 'Base Sepolia',
  defaultAsset: 'USDC',
  enableLogging: false
} as const

// Utility functions
export const utils = {
  /**
   * Create a basic X402 client with minimal configuration
   */
  createClient: (apiUrl: string, apiKey?: string) => {
    return new X402Client({
      apiUrl,
      apiKey,
      ...DEFAULT_CONFIG
    })
  },

  /**
   * Create a client with EVM network support
   */
  createEVMClient: (config: {
    apiUrl: string
    apiKey?: string
    rpcUrl: string
    privateKey: string
  }) => {
    const client = new X402Client({
      apiUrl: config.apiUrl,
      apiKey: config.apiKey,
      ...DEFAULT_CONFIG
    })

    // Create EVM signature provider
    const { ethers } = require('ethers')
    const provider = new ethers.JsonRpcProvider(config.rpcUrl)
    const wallet = new ethers.Wallet(config.privateKey)
    const signatureProvider = SignatureProviderFactory.createEVMProvider(provider, wallet)
    const signatureManager = new SignatureManager(signatureProvider, 'EVM')
    
    client.setSignatureManager(signatureManager)
    return client
  },

  /**
   * Create a client with SVM network support
   */
  createSVMClient: (config: {
    apiUrl: string
    apiKey?: string
    rpcUrl: string
    privateKey: string
  }) => {
    const client = new X402Client({
      apiUrl: config.apiUrl,
      apiKey: config.apiKey,
      ...DEFAULT_CONFIG
    })

    // Create SVM signature provider
    const { Keypair } = require('@solana/web3.js')
    const keypair = Keypair.fromSecretKey(
      Buffer.from(config.privateKey, 'base64')
    )
    const signatureProvider = SignatureProviderFactory.createSVMProvider(keypair)
    const signatureManager = new SignatureManager(signatureProvider, 'SVM')
    
    client.setSignatureManager(signatureManager)
    return client
  },

  /**
   * Create a client with Polkadot network support
   */
  createPolkadotClient: (config: {
    apiUrl: string
    apiKey?: string
    wsUrl: string
    privateKey: string
  }) => {
    const client = new X402Client({
      apiUrl: config.apiUrl,
      apiKey: config.apiKey,
      ...DEFAULT_CONFIG
    })

    // Create Polkadot signature provider
    const { Keyring } = require('@polkadot/keyring')
    const keyring = new Keyring({ type: 'sr25519' })
    const pair = keyring.addFromSeed(Buffer.from(config.privateKey, 'base64'))
    const signatureProvider = SignatureProviderFactory.createPolkadotProvider(keyring, pair)
    const signatureManager = new SignatureManager(signatureProvider, 'Polkadot')
    
    client.setSignatureManager(signatureManager)
    return client
  },

  /**
   * Get predefined network configurations
   */
  getNetworks: () => {
    return NetworkManagerFactory.listPredefinedNetworks()
  },

  /**
   * Validate payment request
   */
  validatePaymentRequest: (request: PaymentRequest): boolean => {
    return !!(
      request.amount &&
      request.recipientAddress &&
      request.assetType &&
      request.network &&
      request.amount > 0
    )
  },

  /**
   * Format amount for display
   */
  formatAmount: (amount: number | string, decimals: number = 6): string => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount
    return num.toFixed(decimals)
  },

  /**
   * Generate unique nonce
   */
  generateNonce: (): string => {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15)
  },

  /**
   * Check if signature is valid format
   */
  isValidSignature: (signature: string): boolean => {
    return SignatureValidator.isValidSignature(signature)
  }
}

// Quick start guide
export const quickStart = {
  /**
   * Minimal payment example
   */
  paymentExample: `
import { X402Client, utils } from 'x402-client'

// Create client
const client = utils.createClient('https://api.example.com', 'your-api-key')

// Create and execute payment
const payment = await client.executePayment({
  amount: 0.001,
  recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
  assetType: 'USDC',
  network: 'Base Sepolia',
  description: 'API usage payment'
})

if (payment.success) {
  console.log('Payment successful:', payment.blockchainHash)
} else {
  console.error('Payment failed:', payment.error)
}
  `,

  /**
   * EVM payment example
   */
  evmExample: `
import { utils } from 'x402-client'

// Create EVM client with wallet
const client = utils.createEVMClient({
  apiUrl: 'https://api.example.com',
  apiKey: 'your-api-key',
  rpcUrl: 'https://sepolia.base.org',
  privateKey: 'your-private-key'
})

// Execute payment with automatic signing
const result = await client.executePayment({
  amount: 0.001,
  recipientAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
  assetType: 'USDC',
  network: 'Base Sepolia'
})
  `
}

// Library information
export const info = {
  name: LIBRARY_NAME,
  version: VERSION,
  description: 'X402 Payment Protocol JavaScript/TypeScript Client Library',
  repository: 'https://github.com/x402/x402-client',
  documentation: 'https://github.com/x402/x402-client#readme',
  support: 'https://github.com/x402/x402-client/issues'
}
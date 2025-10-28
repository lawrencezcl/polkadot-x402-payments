/**
 * Jest Test Setup
 */

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}

// Mock axios
jest.mock('axios', () => ({
  default: jest.fn(() => Promise.resolve({ data: {} })),
  create: jest.fn(() => ({
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() }
    },
    get: jest.fn(() => Promise.resolve({ data: {} })),
    post: jest.fn(() => Promise.resolve({ data: {} })),
    put: jest.fn(() => Promise.resolve({ data: {} })),
    delete: jest.fn(() => Promise.resolve({ data: {} }))
  }))
}))

// Mock uuid
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'mock-uuid-1234')
}))

// Mock ethers
jest.mock('ethers', () => ({
  JsonRpcProvider: jest.fn(),
  Wallet: jest.fn(),
  Contract: jest.fn(),
  formatEther: jest.fn((val) => val.toString()),
  formatUnits: jest.fn((val, decimals) => val.toString()),
  verifyMessage: jest.fn(() => '0xmocked-address'),
  verifyTypedData: jest.fn(() => '0xmocked-address')
}))

// Mock @solana/web3.js
jest.mock('@solana/web3.js', () => ({
  Connection: jest.fn(),
  PublicKey: jest.fn(),
  Transaction: jest.fn(),
  Keypair: {
    fromSecretKey: jest.fn(() => ({
      sign: jest.fn(() => Buffer.from('mock-signature')),
      publicKey: {
        toBase58: jest.fn(() => 'mock-solana-address')
      }
    }))
  }
}))

// Mock @polkadot/api
jest.mock('@polkadot/api', () => ({
  ApiPromise: {
    create: jest.fn(() => Promise.resolve({
      isReady: Promise.resolve(),
      getVersion: jest.fn(() => Promise.resolve({})),
      query: { system: { account: jest.fn() } },
      tx: jest.fn(() => ({ signAndSend: jest.fn() })),
      rpc: { chain: { getHeader: jest.fn() } },
      registry: { getChainProperties: jest.fn() }
    }))
  },
  WsProvider: jest.fn()
}))

// Mock @polkadot/keyring
jest.mock('@polkadot/keyring', () => ({
  Keyring: jest.fn(() => ({
    addFromAddress: jest.fn(() => ({
      address: 'mock-polkadot-address'
    })),
    addFromSeed: jest.fn(() => ({
      address: 'mock-polkadot-address',
      sign: jest.fn(() => Buffer.from('mock-signature'))
    }))
  }))
}))

// Global test utilities
global.testUtils = {
  mockPaymentOffer: {
    transactionId: 'mock-tx-123',
    amount: '1000000',
    asset: 'USDC',
    network: 'Base Sepolia',
    payee: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
    validBefore: Date.now() + 300000,
    validAfter: Date.now(),
    nonce: 'mock-nonce-123',
    chainId: '84532'
  },
  
  mockSignatureData: {
    signature: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    fromAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
    toAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
    value: '1000000',
    validAfter: Date.now(),
    validBefore: Date.now() + 300000,
    nonce: 'mock-nonce-123',
    authorizationMode: 'TransferWithAuthorization' as const
  },
  
  mockTransaction: {
    id: 'mock-id-123',
    transactionId: 'mock-tx-123',
    userId: 'mock-user-123',
    amount: 1.0,
    assetType: 'USDC',
    network: 'Base Sepolia',
    status: 'completed' as const,
    blockchainHash: '0x1234567890abcdef',
    verified: true,
    createdAt: new Date(),
    updatedAt: new Date()
  }
}

// Cleanup after each test
afterEach(() => {
  jest.clearAllMocks()
})
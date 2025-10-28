/**
 * X402 Signature Module Tests
 */

import {
  SignatureManager,
  SignatureProviderFactory,
  EVMSignatureProvider,
  SVMSignatureProvider,
  PolkadotSignatureProvider,
  SignatureValidator
} from '../src/signature'
import { PaymentOffer, AuthorizationMode } from '../src/types'
import { ErrorFactory } from '../src/errors'

// Mock ethers
jest.mock('ethers', () => ({
  Wallet: jest.fn().mockImplementation(() => ({
    signMessage: jest.fn().mockResolvedValue('0x1234567890abcdef'),
    signTypedData: jest.fn().mockResolvedValue('0x1234567890abcdef'),
    getAddress: jest.fn().mockResolvedValue('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb')
  })),
  JsonRpcProvider: jest.fn(),
  Contract: jest.fn(),
  formatEther: jest.fn(),
  formatUnits: jest.fn(),
  verifyMessage: jest.fn(() => '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'),
  verifyTypedData: jest.fn(() => '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb')
}))

// Mock @solana/web3.js
jest.mock('@solana/web3.js', () => ({
  Keypair: {
    fromSecretKey: jest.fn(() => ({
      sign: jest.fn(() => Buffer.from('mock-solana-signature')),
      publicKey: {
        toBase58: jest.fn(() => 'mock-solana-address')
      }
    }))
  }
}))

// Mock @polkadot/keyring
jest.mock('@polkadot/keyring', () => ({
  Keyring: jest.fn().mockImplementation(() => ({
    addFromSeed: jest.fn(() => ({
      address: 'mock-polkadot-address',
      sign: jest.fn(() => Buffer.from('mock-polkadot-signature'))
    }))
  }))
}))

describe('EVMSignatureProvider', () => {
  let provider: EVMSignatureProvider
  let mockSigner: any

  beforeEach(() => {
    const { ethers } = require('ethers')
    const mockProvider = {}
    mockSigner = new ethers.Wallet('0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef')
    provider = new EVMSignatureProvider(mockProvider, mockSigner)
  })

  describe('signMessage', () => {
    it('should sign message successfully', async () => {
      const message = 'Hello, X402!'
      const signature = await provider.signMessage(message)
      
      expect(signature).toBe('0x1234567890abcdef')
      expect(mockSigner.signMessage).toHaveBeenCalledWith(message)
    })

    it('should handle signing error', async () => {
      mockSigner.signMessage.mockRejectedValue(new Error('User rejected'))
      
      await expect(provider.signMessage('test'))
        .rejects
        .toThrow('用户取消了签名请求')
    })
  })

  describe('signTypedData', () => {
    it('should sign typed data successfully', async () => {
      const domain = { name: 'X402', version: '1', chainId: 1 }
      const types = { Test: [{ name: 'value', type: 'string' }] }
      const value = { value: 'test' }
      
      const signature = await provider.signTypedData(domain, types, value)
      
      expect(signature).toBe('0x1234567890abcdef')
      expect(mockSigner.signTypedData).toHaveBeenCalledWith(domain, types, value)
    })
  })

  describe('getAddress', () => {
    it('should return signer address', async () => {
      const address = await provider.getAddress()
      
      expect(address).toBe('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb')
      expect(mockSigner.getAddress).toHaveBeenCalled()
    })
  })
})

describe('SVMSignatureProvider', () => {
  let provider: SVMSignatureProvider
  let mockKeypair: any

  beforeEach(() => {
    const { Keypair } = require('@solana/web3.js')
    mockKeypair = Keypair.fromSecretKey(Buffer.from('mock-private-key'))
    provider = new SVMSignatureProvider(mockKeypair)
  })

  describe('signMessage', () => {
    it('should sign message successfully', async () => {
      const message = 'Hello, Solana!'
      const signature = await provider.signMessage(message)
      
      expect(signature).toBe('bW9jay1zb2xhbmEtc2lnbmF0dXJl') // base64 encoded 'mock-solana-signature'
    })

    it('should handle signing error', async () => {
      mockKeypair.sign.mockRejectedValue(new Error('Signing failed'))
      
      await expect(provider.signMessage('test'))
        .rejects
        .toThrow('Signing failed')
    })
  })

  describe('signTypedData', () => {
    it('should sign typed data as message', async () => {
      const domain = { name: 'X402', version: '1' }
      const types = { Test: [{ name: 'value', type: 'string' }] }
      const value = { value: 'test' }
      
      const signature = await provider.signTypedData(domain, types, value)
      
      expect(signature).toBe('bW9jay1zb2xhbmEtc2lnbmF0dXJl')
    })
  })

  describe('getAddress', () => {
    it('should return public key', async () => {
      const address = await provider.getAddress()
      
      expect(address).toBe('mock-solana-address')
      expect(mockKeypair.publicKey.toBase58).toHaveBeenCalled()
    })
  })
})

describe('PolkadotSignatureProvider', () => {
  let provider: PolkadotSignatureProvider
  let mockKeyring: any
  let mockPair: any

  beforeEach(() => {
    const { Keyring } = require('@polkadot/keyring')
    mockKeyring = new Keyring({ type: 'sr25519' })
    mockPair = mockKeyring.addFromSeed(Buffer.from('mock-private-key'))
    provider = new PolkadotSignatureProvider(mockKeyring, mockPair)
  })

  describe('signMessage', () => {
    it('should sign message successfully', async () => {
      const message = 'Hello, Polkadot!'
      const signature = await provider.signMessage(message)
      
      expect(signature).toBe('bW9jay1wb2xrYWRvdC1zaWduYXR1cmU=') // base64 encoded 'mock-polkadot-signature'
    })
  })

  describe('signTypedData', () => {
    it('should sign typed data as message', async () => {
      const domain = { name: 'X402', version: '1' }
      const types = { Test: [{ name: 'value', type: 'string' }] }
      const value = { value: 'test' }
      
      const signature = await provider.signTypedData(domain, types, value)
      
      expect(signature).toBe('bW9jay1wb2xrYWRvdC1zaWduYXR1cmU=')
    })
  })

  describe('getAddress', () => {
    it('should return pair address', async () => {
      const address = await provider.getAddress()
      
      expect(address).toBe('mock-polkadot-address')
    })
  })
})

describe('SignatureManager', () => {
  let manager: SignatureManager
  let mockProvider: any

  beforeEach(() => {
    mockProvider = {
      signMessage: jest.fn().mockResolvedValue('0x1234567890abcdef'),
      signTypedData: jest.fn().mockResolvedValue('0x1234567890abcdef'),
      getAddress: jest.fn().mockResolvedValue('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb')
    }
    
    manager = new SignatureManager(mockProvider, 'EVM')
  })

  describe('createTransferWithAuthorization', () => {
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

    it('should create TransferWithAuthorization signature', async () => {
      const signatureData = await manager.createTransferWithAuthorization(
        mockPaymentOffer,
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
      )
      
      expect(signatureData).toEqual(expect.objectContaining({
        signature: '0x1234567890abcdef',
        fromAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        toAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        value: '1000000',
        authorizationMode: 'TransferWithAuthorization'
      }))
    })

    it('should throw error for non-EVM network', async () => {
      const nonEVMManager = new SignatureManager(mockProvider, 'SVM')
      
      await expect(nonEVMManager.createTransferWithAuthorization(
        mockPaymentOffer,
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
      )).rejects.toThrow('TransferWithAuthorization仅支持EVM网络')
    })

    it('should handle signing error', async () => {
      mockProvider.signTypedData.mockRejectedValue(new Error('Signing failed'))
      
      await expect(manager.createTransferWithAuthorization(
        mockPaymentOffer,
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
      )).rejects.toThrow('创建TransferWithAuthorization签名失败')
    })
  })

  describe('createPermit', () => {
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

    it('should create permit signature', async () => {
      const signatureData = await manager.createPermit(
        mockPaymentOffer,
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        1
      )
      
      expect(signatureData).toEqual(expect.objectContaining({
        signature: '0x1234567890abcdef',
        fromAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        toAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        value: '1000000',
        authorizationMode: 'permit'
      }))
    })

    it('should throw error for non-EVM network', async () => {
      const nonEVMManager = new SignatureManager(mockProvider, 'SVM')
      
      await expect(nonEVMManager.createPermit(
        mockPaymentOffer,
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        1
      )).rejects.toThrow('Permit签名仅支持EVM网络')
    })
  })

  describe('createExact', () => {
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

    it('should create exact signature for SVM', async () => {
      const svmManager = new SignatureManager(mockProvider, 'SVM')
      const signatureData = await svmManager.createExact(
        mockPaymentOffer,
        'mock-address'
      )
      
      expect(signatureData).toEqual(expect.objectContaining({
        signature: '0x1234567890abcdef',
        fromAddress: 'mock-address',
        toAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        value: '1000000',
        authorizationMode: 'exact'
      }))
    })

    it('should create exact signature for Polkadot', async () => {
      const polkadotManager = new SignatureManager(mockProvider, 'Polkadot')
      const signatureData = await polkadotManager.createExact(
        mockPaymentOffer,
        'mock-address'
      )
      
      expect(signatureData).toEqual(expect.objectContaining({
        signature: '0x1234567890abcdef',
        fromAddress: 'mock-address',
        toAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        value: '1000000',
        authorizationMode: 'exact'
      }))
    })
  })

  describe('createGenericSignature', () => {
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

    it('should create TransferWithAuthorization signature', async () => {
      const signatureData = await manager.createGenericSignature(
        mockPaymentOffer,
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        'TransferWithAuthorization'
      )
      
      expect(signatureData.authorizationMode).toBe('TransferWithAuthorization')
    })

    it('should create permit signature', async () => {
      const signatureData = await manager.createGenericSignature(
        mockPaymentOffer,
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        'permit',
        { nonce: 1, spender: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb' }
      )
      
      expect(signatureData.authorizationMode).toBe('permit')
    })

    it('should create exact signature', async () => {
      const svmManager = new SignatureManager(mockProvider, 'SVM')
      const signatureData = await svmManager.createGenericSignature(
        mockPaymentOffer,
        'mock-address',
        'exact'
      )
      
      expect(signatureData.authorizationMode).toBe('exact')
    })

    it('should throw error for unsupported authorization mode', async () => {
      await expect(manager.createGenericSignature(
        mockPaymentOffer,
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb',
        'UNKNOWN' as AuthorizationMode
      )).rejects.toThrow('不支持的授权模式')
    })
  })

  describe('verifySignature', () => {
    it('should verify signature successfully', async () => {
      mockProvider.signMessage.mockResolvedValue('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb')
      
      const isValid = await manager.verifySignature(
        'test message',
        '0x1234567890abcdef',
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
      )
      
      expect(isValid).toBe(true)
    })

    it('should return false for invalid signature', async () => {
      mockProvider.signMessage.mockResolvedValue('0xdifferent-address')
      
      const isValid = await manager.verifySignature(
        'test message',
        '0x1234567890abcdef',
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
      )
      
      expect(isValid).toBe(false)
    })
  })

  describe('getSignerAddress', () => {
    it('should return signer address', async () => {
      const address = await manager.getSignerAddress()
      
      expect(address).toBe('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb')
    })
  })
})

describe('SignatureProviderFactory', () => {
  describe('createEVMProvider', () => {
    it('should create EVM signature provider', () => {
      const { ethers } = require('ethers')
      const mockProvider = {}
      const mockSigner = new ethers.Wallet('0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef')
      
      const provider = SignatureProviderFactory.createEVMProvider(mockProvider, mockSigner)
      
      expect(provider).toBeInstanceOf(EVMSignatureProvider)
    })
  })

  describe('createSVMProvider', () => {
    it('should create SVM signature provider', () => {
      const { Keypair } = require('@solana/web3.js')
      const mockKeypair = Keypair.fromSecretKey(Buffer.from('mock-private-key'))
      
      const provider = SignatureProviderFactory.createSVMProvider(mockKeypair)
      
      expect(provider).toBeInstanceOf(SVMSignatureProvider)
    })
  })

  describe('createPolkadotProvider', () => {
    it('should create Polkadot signature provider', () => {
      const { Keyring } = require('@polkadot/keyring')
      const mockKeyring = new Keyring({ type: 'sr25519' })
      const mockPair = mockKeyring.addFromSeed(Buffer.from('mock-private-key'))
      
      const provider = SignatureProviderFactory.createPolkadotProvider(mockKeyring, mockPair)
      
      expect(provider).toBeInstanceOf(PolkadotSignatureProvider)
    })
  })

  describe('createFromPrivateKey', () => {
    it('should create EVM provider from private key', () => {
      const privateKey = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef'
      
      const provider = SignatureProviderFactory.createFromPrivateKey('EVM', privateKey)
      
      expect(provider).toBeInstanceOf(EVMSignatureProvider)
    })

    it('should create SVM provider from private key', () => {
      const privateKey = Buffer.from('mock-private-key').toString('base64')
      
      const provider = SignatureProviderFactory.createFromPrivateKey('SVM', privateKey)
      
      expect(provider).toBeInstanceOf(SVMSignatureProvider)
    })

    it('should create Polkadot provider from private key', () => {
      const privateKey = Buffer.from('mock-private-key').toString('base64')
      
      const provider = SignatureProviderFactory.createFromPrivateKey('Polkadot', privateKey)
      
      expect(provider).toBeInstanceOf(PolkadotSignatureProvider)
    })

    it('should throw error for unsupported network type', () => {
      expect(() => {
        SignatureProviderFactory.createFromPrivateKey('UNKNOWN' as any, 'test')
      }).toThrow('不支持的网络类型')
    })
  })
})

describe('SignatureValidator', () => {
  describe('verifyEVM', () => {
    it('should verify EVM signature', async () => {
      const { ethers } = require('ethers')
      const mockProvider = {}
      
      const isValid = await SignatureValidator.verifyEVM(
        mockProvider,
        'test message',
        '0x1234567890abcdef',
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
      )
      
      expect(isValid).toBe(true)
      expect(ethers.verifyMessage).toHaveBeenCalledWith('test message', '0x1234567890abcdef')
    })
  })

  describe('verifyTypedData', () => {
    it('should verify typed data signature', async () => {
      const { ethers } = require('ethers')
      const mockProvider = {}
      const domain = { name: 'X402', version: '1' }
      const types = { Test: [{ name: 'value', type: 'string' }] }
      const value = { value: 'test' }
      
      const isValid = await SignatureValidator.verifyTypedData(
        mockProvider,
        domain,
        types,
        value,
        '0x1234567890abcdef',
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
      )
      
      expect(isValid).toBe(true)
      expect(ethers.verifyTypedData).toHaveBeenCalledWith(domain, types, value, '0x1234567890abcdef')
    })
  })

  describe('isValidSignature', () => {
    it('should validate hex signature format', () => {
      const validHex = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef'
      
      expect(SignatureValidator.isValidSignature(validHex)).toBe(true)
    })

    it('should validate base64 signature format', () => {
      const validBase64 = Buffer.from('a'.repeat(64)).toString('base64')
      
      expect(SignatureValidator.isValidSignature(validBase64)).toBe(true)
    })

    it('should reject invalid signatures', () => {
      expect(SignatureValidator.isValidSignature('')).toBe(false)
      expect(SignatureValidator.isValidSignature('invalid')).toBe(false)
      expect(SignatureValidator.isValidSignature('0x123')).toBe(false)
      expect(SignatureValidator.isValidSignature('invalid-base64!')).toBe(false)
    })
  })
})
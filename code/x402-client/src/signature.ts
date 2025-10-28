/**
 * X402 Signature Module
 */

import { ethers } from 'ethers'
import { Transaction, Keypair } from '@solana/web3.js'
import { ApiPromise } from '@polkadot/api'
import { Keyring } from '@polkadot/keyring'
import {
  AuthorizationMode,
  SignatureData,
  Web3Provider,
  PaymentOffer
} from './types'
import { ErrorFactory, ErrorHandler } from './errors'

/**
 * EIP-712 域分隔符
 */
const EIP712_DOMAIN = {
  name: 'X402 Payment',
  version: '1',
  chainId: 1,
  verifyingContract: '0x0000000000000000000000000000000000000000'
} as const

/**
 * EIP-712 类型定义
 */
const EIP712_TYPES = {
  TransferWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' }
  ],
  Permit: [
    { name: 'owner', type: 'address' },
    { name: 'spender', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'nonce', type: 'uint256' },
    { name: 'deadline', type: 'uint256' }
  ]
}

/**
 * 签名提供者接口
 */
export interface SignatureProvider {
  signMessage(message: string): Promise<string>
  signTypedData(domain: any, types: any, value: any): Promise<string>
  getAddress(): Promise<string>
}

/**
 * EVM签名提供者
 */
export class EVMSignatureProvider implements SignatureProvider {
  private provider: ethers.Provider
  private signer: ethers.Signer

  constructor(provider: ethers.Provider, signer: ethers.Signer) {
    this.provider = provider
    this.signer = signer
  }

  async signMessage(message: string): Promise<string> {
    try {
      return await this.signer.signMessage(message)
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }

  async signTypedData(domain: any, types: any, value: any): Promise<string> {
    try {
      return await this.signer.signTypedData(domain, types, value)
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }

  async getAddress(): Promise<string> {
    try {
      return await this.signer.getAddress()
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }
}

/**
 * SVM签名提供者
 */
export class SVMSignatureProvider implements SignatureProvider {
  private keypair: Keypair

  constructor(keypair: Keypair) {
    this.keypair = keypair
  }

  async signMessage(message: string): Promise<string> {
    try {
      const messageBytes = new TextEncoder().encode(message)
      const signature = await this.keypair.sign(messageBytes)
      return Buffer.from(signature).toString('base64')
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }

  async signTypedData(domain: any, types: any, value: any): Promise<string> {
    try {
      // SVM目前使用简单消息签名
      const message = JSON.stringify({ domain, types, value })
      return await this.signMessage(message)
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }

  async getAddress(): Promise<string> {
    try {
      return this.keypair.publicKey.toBase58()
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }
}

/**
 * 波卡签名提供者
 */
export class PolkadotSignatureProvider implements SignatureProvider {
  private keyring: Keyring
  private pair: any

  constructor(keyring: Keyring, pair: any) {
    this.keyring = keyring
    this.pair = pair
  }

  async signMessage(message: string): Promise<string> {
    try {
      const messageBytes = new TextEncoder().encode(message)
      const signature = this.pair.sign(messageBytes)
      return Buffer.from(signature).toString('base64')
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }

  async signTypedData(domain: any, types: any, value: any): Promise<string> {
    try {
      // 波卡目前使用简单消息签名
      const message = JSON.stringify({ domain, types, value })
      return await this.signMessage(message)
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }

  async getAddress(): Promise<string> {
    try {
      return this.pair.address
    } catch (error) {
      throw ErrorFactory.fromSignatureError(error)
    }
  }
}

/**
 * 签名管理器
 */
export class SignatureManager {
  private provider: SignatureProvider
  private networkType: 'EVM' | 'SVM' | 'Polkadot'

  constructor(provider: SignatureProvider, networkType: 'EVM' | 'SVM' | 'Polkadot') {
    this.provider = provider
    this.networkType = networkType
  }

  /**
   * 创建TransferWithAuthorization签名
   */
  async createTransferWithAuthorization(
    paymentOffer: PaymentOffer,
    fromAddress: string
  ): Promise<SignatureData> {
    if (this.networkType !== 'EVM') {
      throw ErrorFactory.configuration('TransferWithAuthorization仅支持EVM网络')
    }

    try {
      const domain = {
        ...EIP712_DOMAIN,
        chainId: parseInt(paymentOffer.chainId)
      }

      const value = {
        from: fromAddress,
        to: paymentOffer.payee,
        value: paymentOffer.amount,
        validAfter: paymentOffer.validAfter,
        validBefore: paymentOffer.validBefore,
        nonce: paymentOffer.nonce
      }

      const signature = await this.provider.signTypedData(
        domain,
        EIP712_TYPES.TransferWithAuthorization,
        value
      )

      // 解析签名组件
      const { r, s, v } = this.parseSignature(signature)

      return {
        signature,
        fromAddress,
        toAddress: paymentOffer.payee,
        value: paymentOffer.amount,
        validAfter: paymentOffer.validAfter,
        validBefore: paymentOffer.validBefore,
        nonce: paymentOffer.nonce,
        authorizationMode: 'TransferWithAuthorization',
        r,
        s,
        v
      }
    } catch (error) {
      throw ErrorFactory.signature('创建TransferWithAuthorization签名失败', { error })
    }
  }

  /**
   * 创建Permit签名
   */
  async createPermit(
    paymentOffer: PaymentOffer,
    ownerAddress: string,
    spenderAddress: string,
    nonce: number
  ): Promise<SignatureData> {
    if (this.networkType !== 'EVM') {
      throw ErrorFactory.configuration('Permit签名仅支持EVM网络')
    }

    try {
      const domain = {
        ...EIP712_DOMAIN,
        chainId: parseInt(paymentOffer.chainId)
      }

      const value = {
        owner: ownerAddress,
        spender: spenderAddress,
        value: paymentOffer.amount,
        nonce,
        deadline: paymentOffer.validBefore
      }

      const signature = await this.provider.signTypedData(
        domain,
        EIP712_TYPES.Permit,
        value
      )

      // 解析签名组件
      const { r, s, v } = this.parseSignature(signature)

      return {
        signature,
        fromAddress: ownerAddress,
        toAddress: spenderAddress,
        value: paymentOffer.amount,
        validAfter: paymentOffer.validAfter,
        validBefore: paymentOffer.validBefore,
        nonce: nonce.toString(),
        authorizationMode: 'permit',
        r,
        s,
        v
      }
    } catch (error) {
      throw ErrorFactory.signature('创建Permit签名失败', { error })
    }
  }

  /**
   * 创建Exact签名 (SVM/Polkadot)
   */
  async createExact(
    paymentOffer: PaymentOffer,
    fromAddress: string
  ): Promise<SignatureData> {
    try {
      const message = JSON.stringify({
        transactionId: paymentOffer.transactionId,
        amount: paymentOffer.amount,
        from: fromAddress,
        to: paymentOffer.payee,
        validAfter: paymentOffer.validAfter,
        validBefore: paymentOffer.validBefore,
        nonce: paymentOffer.nonce
      })

      const signature = await this.provider.signMessage(message)

      return {
        signature,
        fromAddress,
        toAddress: paymentOffer.payee,
        value: paymentOffer.amount,
        validAfter: paymentOffer.validAfter,
        validBefore: paymentOffer.validBefore,
        nonce: paymentOffer.nonce,
        authorizationMode: 'exact'
      }
    } catch (error) {
      throw ErrorFactory.signature('创建Exact签名失败', { error })
    }
  }

  /**
   * 解析签名组件
   */
  private parseSignature(signature: string): { r: string; s: string; v: number } {
    try {
      // 对于以太坊签名，签名格式为: 0x + 65字节 (r: 32字节, s: 32字节, v: 1字节)
      if (signature.startsWith('0x') && signature.length === 132) {
        const r = signature.slice(2, 66)
        const s = signature.slice(66, 130)
        const v = parseInt(signature.slice(130, 132), 16)
        
        return { r: `0x${r}`, s: `0x${s}`, v }
      }
      
      // 对于其他格式，返回默认值
      return { r: '', s: '', v: 0 }
    } catch (error) {
      ErrorHandler.logError(error, '解析签名失败')
      return { r: '', s: '', v: 0 }
    }
  }

  /**
   * 验证签名
   */
  async verifySignature(
    message: string,
    signature: string,
    expectedAddress: string
  ): Promise<boolean> {
    try {
      const recoveredAddress = await this.provider.signMessage(message)
      return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase()
    } catch (error) {
      ErrorHandler.logError(error, '验证签名失败')
      return false
    }
  }

  /**
   * 获取签名者地址
   */
  async getSignerAddress(): Promise<string> {
    return await this.provider.getAddress()
  }

  /**
   * 创建通用签名
   */
  async createGenericSignature(
    paymentOffer: PaymentOffer,
    fromAddress: string,
    authorizationMode: AuthorizationMode,
    additionalData?: Record<string, any>
  ): Promise<SignatureData> {
    switch (authorizationMode) {
      case 'TransferWithAuthorization':
        return await this.createTransferWithAuthorization(paymentOffer, fromAddress)
      
      case 'permit':
        const nonce = additionalData?.nonce || 0
        const spender = additionalData?.spender || paymentOffer.payee
        return await this.createPermit(paymentOffer, fromAddress, spender, nonce)
      
      case 'exact':
        return await this.createExact(paymentOffer, fromAddress)
      
      default:
        throw ErrorFactory.configuration(`不支持的授权模式: ${authorizationMode}`)
    }
  }
}

/**
 * 签名提供者工厂
 */
export class SignatureProviderFactory {
  /**
   * 创建EVM签名提供者
   */
  static createEVMProvider(
    provider: ethers.Provider,
    signer: ethers.Signer
  ): EVMSignatureProvider {
    return new EVMSignatureProvider(provider, signer)
  }

  /**
   * 创建SVM签名提供者
   */
  static createSVMProvider(keypair: Keypair): SVMSignatureProvider {
    return new SVMSignatureProvider(keypair)
  }

  /**
   * 创建波卡签名提供者
   */
  static createPolkadotProvider(
    keyring: Keyring,
    pair: any
  ): PolkadotSignatureProvider {
    return new PolkadotSignatureProvider(keyring, pair)
  }

  /**
   * 从私钥创建签名提供者
   */
  static createFromPrivateKey(
    networkType: 'EVM' | 'SVM' | 'Polkadot',
    privateKey: string
  ): SignatureProvider {
    switch (networkType) {
      case 'EVM': {
        const wallet = new ethers.Wallet(privateKey)
        return new EVMSignatureProvider(wallet, wallet)
      }
      
      case 'SVM': {
        const keypair = Keypair.fromSecretKey(
          Buffer.from(privateKey, 'base64')
        )
        return new SVMSignatureProvider(keypair)
      }
      
      case 'Polkadot': {
        const keyring = new Keyring({ type: 'sr25519' })
        const pair = keyring.addFromSeed(Buffer.from(privateKey, 'base64'))
        return new PolkadotSignatureProvider(keyring, pair)
      }
      
      default:
        throw ErrorFactory.configuration(`不支持的网络类型: ${networkType}`)
    }
  }
}

/**
 * 签名验证工具
 */
export class SignatureValidator {
  /**
   * 验证EVM签名
   */
  static async verifyEVM(
    provider: ethers.Provider,
    message: string,
    signature: string,
    expectedAddress: string
  ): Promise<boolean> {
    try {
      const recoveredAddress = ethers.verifyMessage(message, signature)
      return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase()
    } catch (error) {
      ErrorHandler.logError(error, 'EVM签名验证失败')
      return false
    }
  }

  /**
   * 验证TypedData签名
   */
  static async verifyTypedData(
    provider: ethers.Provider,
    domain: any,
    types: any,
    value: any,
    signature: string,
    expectedAddress: string
  ): Promise<boolean> {
    try {
      const recoveredAddress = ethers.verifyTypedData(domain, types, value, signature)
      return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase()
    } catch (error) {
      ErrorHandler.logError(error, 'TypedData签名验证失败')
      return false
    }
  }

  /**
   * 检查签名有效性
   */
  static isValidSignature(signature: string): boolean {
    if (!signature) return false
    
    // 检查签名格式
    if (signature.startsWith('0x')) {
      return signature.length === 132 // 0x + 130字符
    }
    
    // Base64格式
    try {
      const decoded = Buffer.from(signature, 'base64')
      return decoded.length === 64 // 64字节签名
    } catch {
      return false
    }
  }
}
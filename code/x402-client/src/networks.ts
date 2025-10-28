/**
 * X402 Blockchain Network Support Module
 */

import { ethers } from 'ethers'
import { Connection, PublicKey, Transaction, Keypair } from '@solana/web3.js'
import { ApiPromise, WsProvider, Keyring } from '@polkadot/api'
import { NetworkType, BlockchainNetwork, Web3Provider } from './types'
import { ErrorFactory, ErrorHandler } from './errors'

/**
 * EVM网络配置
 */
export interface EVMNetworkConfig {
  chainId: number
  name: string
  rpcUrl: string
  blockExplorerUrl: string
  nativeCurrency: {
    name: string
    symbol: string
    decimals: number
  }
  usdcAddress?: string
}

/**
 * SVM网络配置
 */
export interface SVMNetworkConfig {
  name: string
  rpcUrl: string
  blockExplorerUrl: string
  commitment: string
  wsUrl?: string
}

/**
 * 波卡网络配置
 */
export interface PolkadotNetworkConfig {
  name: string
  wsUrl: string
  rpcUrl?: string
  ss58Format: number
  blockExplorerUrl?: string
}

/**
 * 预定义网络配置
 */
export const PREDEFINED_NETWORKS = {
  // EVM Networks
  ETHEREUM_MAINNET: {
    chainId: 1,
    name: 'Ethereum Mainnet',
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
    blockExplorerUrl: 'https://etherscan.io',
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18
    }
  } as EVMNetworkConfig,

  ETHEREUM_SEPOLIA: {
    chainId: 11155111,
    name: 'Ethereum Sepolia',
    rpcUrl: 'https://sepolia.infura.io/v3/YOUR_INFURA_KEY',
    blockExplorerUrl: 'https://sepolia.etherscan.io',
    nativeCurrency: {
      name: 'Sepolia Ether',
      symbol: 'ETH',
      decimals: 18
    }
  } as EVMNetworkConfig,

  BASE_MAINNET: {
    chainId: 8453,
    name: 'Base Mainnet',
    rpcUrl: 'https://mainnet.base.org',
    blockExplorerUrl: 'https://basescan.org',
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18
    },
    usdcAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
  } as EVMNetworkConfig,

  BASE_SEPOLIA: {
    chainId: 84532,
    name: 'Base Sepolia',
    rpcUrl: 'https://sepolia.base.org',
    blockExplorerUrl: 'https://sepolia.basescan.org',
    nativeCurrency: {
      name: 'Sepolia Ether',
      symbol: 'ETH',
      decimals: 18
    },
    usdcAddress: '0x036CbD53842c5426634e7929541eC2318f3dCF7e'
  } as EVMNetworkConfig,

  AVALANCHE_MAINNET: {
    chainId: 43114,
    name: 'Avalanche Mainnet',
    rpcUrl: 'https://api.avax.network/ext/bc/C/rpc',
    blockExplorerUrl: 'https://snowtrace.io',
    nativeCurrency: {
      name: 'Avalanche',
      symbol: 'AVAX',
      decimals: 18
    },
    usdcAddress: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E'
  } as EVMNetworkConfig,

  AVALANCHE_FUJI: {
    chainId: 43113,
    name: 'Avalanche Fuji',
    rpcUrl: 'https://api.avax-test.network/ext/bc/C/rpc',
    blockExplorerUrl: 'https://testnet.snowtrace.io',
    nativeCurrency: {
      name: 'Fuji Avalanche',
      symbol: 'AVAX',
      decimals: 18
    },
    usdcAddress: '0x5425890298aed601595a70AB815c96711a31Bc65'
  } as EVMNetworkConfig,

  // SVM Networks
  SOLANA_MAINNET: {
    name: 'Solana Mainnet',
    rpcUrl: 'https://api.mainnet-beta.solana.com',
    blockExplorerUrl: 'https://solscan.io',
    commitment: 'confirmed',
    wsUrl: 'wss://api.mainnet-beta.solana.com'
  } as SVMNetworkConfig,

  SOLANA_DEVNET: {
    name: 'Solana Devnet',
    rpcUrl: 'https://api.devnet.solana.com',
    blockExplorerUrl: 'https://explorer.solana.com/?cluster=devnet',
    commitment: 'confirmed',
    wsUrl: 'wss://api.devnet.solana.com'
  } as SVMNetworkConfig,

  // Polkadot Networks
  POLKADOT_MAINNET: {
    name: 'Polkadot Mainnet',
    wsUrl: 'wss://rpc.polkadot.io',
    ss58Format: 0,
    blockExplorerUrl: 'https://polkascan.io/polkadot'
  } as PolkadotNetworkConfig,

  KUSAMA_MAINNET: {
    name: 'Kusama Mainnet',
    wsUrl: 'wss://kusama-rpc.polkadot.io',
    ss58Format: 2,
    blockExplorerUrl: 'https://polkascan.io/kusama'
  } as PolkadotNetworkConfig
}

/**
 * EVM网络管理器
 */
export class EVMNetworkManager {
  private provider: ethers.JsonRpcProvider | null = null
  private config: EVMNetworkConfig

  constructor(config: EVMNetworkConfig) {
    this.config = config
  }

  /**
   * 初始化网络连接
   */
  async initialize(): Promise<void> {
    try {
      this.provider = new ethers.JsonRpcProvider(this.config.rpcUrl)
      await this.provider.getNetwork()
    } catch (error) {
      throw ErrorFactory.configuration(`无法连接到EVM网络 ${this.config.name}`, {
        network: this.config.name,
        rpcUrl: this.config.rpcUrl,
        error
      })
    }
  }

  /**
   * 获取网络信息
   */
  async getNetworkInfo(): Promise<{ chainId: number; name: string }> {
    if (!this.provider) {
      await this.initialize()
    }

    const network = await this.provider!.getNetwork()
    return {
      chainId: Number(network.chainId),
      name: network.name
    }
  }

  /**
   * 获取余额
   */
  async getBalance(address: string): Promise<string> {
    if (!this.provider) {
      await this.initialize()
    }

    const balance = await this.provider!.getBalance(address)
    return ethers.formatEther(balance)
  }

  /**
   * 获取代币余额
   */
  async getTokenBalance(
    tokenAddress: string,
    walletAddress: string
  ): Promise<string> {
    if (!this.provider) {
      await this.initialize()
    }

    const tokenContract = new ethers.Contract(
      tokenAddress,
      [
        'function balanceOf(address owner) view returns (uint256)',
        'function decimals() view returns (uint8)',
        'function symbol() view returns (string)'
      ],
      this.provider!
    )

    const [balance, decimals] = await Promise.all([
      tokenContract.balanceOf(walletAddress),
      tokenContract.decimals()
    ])

    return ethers.formatUnits(balance, decimals)
  }

  /**
   * 估算Gas费用
   */
  async estimateGas(transaction: any): Promise<string> {
    if (!this.provider) {
      await this.initialize()
    }

    const gasEstimate = await this.provider!.estimateGas(transaction)
    return gasEstimate.toString()
  }

  /**
   * 发送交易
   */
  async sendTransaction(transaction: any): Promise<string> {
    if (!this.provider) {
      await this.initialize()
    }

    const tx = await this.provider!.sendTransaction(transaction)
    return tx.hash
  }

  /**
   * 获取交易收据
   */
  async getTransactionReceipt(txHash: string): Promise<any> {
    if (!this.provider) {
      await this.initialize()
    }

    return await this.provider!.getTransactionReceipt(txHash)
  }

  /**
   * 等待交易确认
   */
  async waitForTransaction(
    txHash: string,
    confirmations: number = 1
  ): Promise<any> {
    if (!this.provider) {
      await this.initialize()
    }

    return await this.provider!.waitForTransaction(txHash, confirmations)
  }

  /**
   * 获取当前Gas价格
   */
  async getGasPrice(): Promise<string> {
    if (!this.provider) {
      await this.initialize()
    }

    const gasPrice = await this.provider!.getFeeData()
    return gasPrice.gasPrice?.toString() || '0'
  }

  /**
   * 获取块高度
   */
  async getBlockNumber(): Promise<number> {
    if (!this.provider) {
      await this.initialize()
    }

    return await this.provider!.getBlockNumber()
  }

  /**
   * 获取提供者实例
   */
  getProvider(): ethers.JsonRpcProvider {
    if (!this.provider) {
      throw ErrorFactory.configuration('网络未初始化', { network: this.config.name })
    }
    return this.provider
  }
}

/**
 * SVM网络管理器
 */
export class SVMNetworkManager {
  private connection: Connection | null = null
  private config: SVMNetworkConfig

  constructor(config: SVMNetworkConfig) {
    this.config = config
  }

  /**
   * 初始化网络连接
   */
  async initialize(): Promise<void> {
    try {
      this.connection = new Connection(this.config.rpcUrl, this.config.commitment)
      await this.connection.getVersion()
    } catch (error) {
      throw ErrorFactory.configuration(`无法连接到SVM网络 ${this.config.name}`, {
        network: this.config.name,
        rpcUrl: this.config.rpcUrl,
        error
      })
    }
  }

  /**
   * 获取网络信息
   */
  async getNetworkInfo(): Promise<{ name: string; commitment: string }> {
    if (!this.connection) {
      await this.initialize()
    }

    const version = await this.connection!.getVersion()
    return {
      name: this.config.name,
      commitment: this.config.commitment
    }
  }

  /**
   * 获取余额
   */
  async getBalance(address: string): Promise<string> {
    if (!this.connection) {
      await this.initialize()
    }

    const publicKey = new PublicKey(address)
    const balance = await this.connection!.getBalance(publicKey)
    return (balance / 1e9).toString() // 转换为SOL
  }

  /**
   * 获取代币余额
   */
  async getTokenBalance(
    mintAddress: string,
    walletAddress: string
  ): Promise<string> {
    if (!this.connection) {
      await this.initialize()
    }

    // 这里需要实现SPL代币余额查询逻辑
    // 暂时返回模拟数据
    return '0'
  }

  /**
   * 发送交易
   */
  async sendTransaction(transaction: Transaction): Promise<string> {
    if (!this.connection) {
      await this.initialize()
    }

    const signature = await this.connection!.sendTransaction(transaction, [])
    return signature
  }

  /**
   * 确认交易
   */
  async confirmTransaction(signature: string): Promise<boolean> {
    if (!this.connection) {
      await this.initialize()
    }

    const confirmation = await this.connection!.confirmTransaction(signature)
    return confirmation.value.err === null
  }

  /**
   * 获取交易状态
   */
  async getTransaction(signature: string): Promise<any> {
    if (!this.connection) {
      await this.initialize()
    }

    return await this.connection!.getTransaction(signature, {
      maxSupportedTransactionVersion: 0
    })
  }

  /**
   * 获取当前slot
   */
  async getSlot(): Promise<number> {
    if (!this.connection) {
      await this.initialize()
    }

    return await this.connection!.getSlot()
  }

  /**
   * 获取连接实例
   */
  getConnection(): Connection {
    if (!this.connection) {
      throw ErrorFactory.configuration('网络未初始化', { network: this.config.name })
    }
    return this.connection
  }
}

/**
 * 波卡网络管理器
 */
export class PolkadotNetworkManager {
  private api: ApiPromise | null = null
  private config: PolkadotNetworkConfig

  constructor(config: PolkadotNetworkConfig) {
    this.config = config
  }

  /**
   * 初始化网络连接
   */
  async initialize(): Promise<void> {
    try {
      const provider = new WsProvider(this.config.wsUrl)
      this.api = await ApiPromise.create({ provider })
      await this.api.isReady
    } catch (error) {
      throw ErrorFactory.configuration(`无法连接到波卡网络 ${this.config.name}`, {
        network: this.config.name,
        wsUrl: this.config.wsUrl,
        error
      })
    }
  }

  /**
   * 获取网络信息
   */
  async getNetworkInfo(): Promise<{ name: string; ss58Format: number }> {
    if (!this.api) {
      await this.initialize()
    }

    const chain = await this.api!.registry.getChainProperties()
    return {
      name: this.config.name,
      ss58Format: this.config.ss58Format
    }
  }

  /**
   * 获取余额
   */
  async getBalance(address: string): Promise<string> {
    if (!this.api) {
      await this.initialize()
    }

    const keyring = new Keyring({ type: 'sr25519', ss58Format: this.config.ss58Format })
    const account = keyring.addFromAddress(address)
    
    const balance = await this.api!.query.system.account(account.address)
    const freeBalance = (balance.data as any).free.toString()
    return freeBalance
  }

  /**
   * 发送交易
   */
  async sendTransaction(transaction: any): Promise<string> {
    if (!this.api) {
      await this.initialize()
    }

    const hash = await this.api!.tx(transaction).signAndSend(this.config.name)
    return hash.toString()
  }

  /**
   * 获取交易状态
   */
  async getTransaction(hash: string): Promise<any> {
    if (!this.api) {
      await this.initialize()
    }

    return await this.api!.query.system.events.at(hash)
  }

  /**
   * 获取当前块高度
   */
  async getBlockNumber(): Promise<number> {
    if (!this.api) {
      await this.initialize()
    }

    const header = await this.api!.rpc.chain.getHeader()
    return header.number.toNumber()
  }

  /**
   * 获取API实例
   */
  getApi(): ApiPromise {
    if (!this.api) {
      throw ErrorFactory.configuration('网络未初始化', { network: this.config.name })
    }
    return this.api
  }
}

/**
 * 通用网络管理器工厂
 */
export class NetworkManagerFactory {
  /**
   * 创建网络管理器
   */
  static create(
    networkType: NetworkType,
    config: EVMNetworkConfig | SVMNetworkConfig | PolkadotNetworkConfig
  ): EVMNetworkManager | SVMNetworkManager | PolkadotNetworkManager {
    switch (networkType) {
      case 'EVM':
        return new EVMNetworkManager(config as EVMNetworkConfig)
      case 'SVM':
        return new SVMNetworkManager(config as SVMNetworkConfig)
      case 'Polkadot':
        return new PolkadotNetworkManager(config as PolkadotNetworkConfig)
      default:
        throw ErrorFactory.configuration(`不支持的网络类型: ${networkType}`)
    }
  }

  /**
   * 获取预定义网络配置
   */
  static getPredefinedNetwork(networkName: string): any {
    const networks = Object.values(PREDEFINED_NETWORKS)
    const network = networks.find(n => n.name === networkName)
    
    if (!network) {
      throw ErrorFactory.configuration(`未找到预定义网络: ${networkName}`)
    }
    
    return network
  }

  /**
   * 列出所有预定义网络
   */
  static listPredefinedNetworks(): Array<{ name: string; type: NetworkType }> {
    const networks: Array<{ name: string; type: NetworkType }> = []

    // EVM Networks
    networks.push(
      { name: 'Ethereum Mainnet', type: 'EVM' },
      { name: 'Ethereum Sepolia', type: 'EVM' },
      { name: 'Base Mainnet', type: 'EVM' },
      { name: 'Base Sepolia', type: 'EVM' },
      { name: 'Avalanche Mainnet', type: 'EVM' },
      { name: 'Avalanche Fuji', type: 'EVM' }
    )

    // SVM Networks
    networks.push(
      { name: 'Solana Mainnet', type: 'SVM' },
      { name: 'Solana Devnet', type: 'SVM' }
    )

    // Polkadot Networks
    networks.push(
      { name: 'Polkadot Mainnet', type: 'Polkadot' },
      { name: 'Kusama Mainnet', type: 'Polkadot' }
    )

    return networks
  }
}
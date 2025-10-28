/**
 * X402 Network Management Tests
 */

import {
  NetworkManagerFactory,
  EVMNetworkManager,
  SVMNetworkManager,
  PolkadotNetworkManager,
  PREDEFINED_NETWORKS
} from '../src/networks'
import { EVMNetworkConfig, SVMNetworkConfig, PolkadotNetworkConfig } from '../src/networks'

// Mock ethers
jest.mock('ethers', () => ({
  JsonRpcProvider: jest.fn().mockImplementation(() => ({
    getNetwork: jest.fn().mockResolvedValue({ chainId: 1n, name: 'test' }),
    getBalance: jest.fn().mockResolvedValue(BigInt('1000000000000000000')),
    getFeeData: jest.fn().mockResolvedValue({ gasPrice: BigInt('20000000000') }),
    getBlockNumber: jest.fn().mockResolvedValue(12345),
    estimateGas: jest.fn().mockResolvedValue(BigInt('21000')),
    sendTransaction: jest.fn().mockResolvedValue({ hash: '0x123' }),
    getTransactionReceipt: jest.fn().mockResolvedValue({ status: 1 }),
    waitForTransaction: jest.fn().mockResolvedValue({ status: 1 })
  })),
  Contract: jest.fn().mockImplementation(() => ({
    balanceOf: jest.fn().mockResolvedValue(BigInt('1000000')),
    decimals: jest.fn().mockResolvedValue(6)
  })),
  formatEther: jest.fn((val) => val.toString()),
  formatUnits: jest.fn((val, decimals) => val.toString())
}))

// Mock @solana/web3.js
jest.mock('@solana/web3.js', () => ({
  Connection: jest.fn().mockImplementation(() => ({
    getVersion: jest.fn().mockResolvedValue({ 'solana-core': '1.14.0' }),
    getBalance: jest.fn().mockResolvedValue(1000000000), // 1 SOL in lamports
    sendTransaction: jest.fn().mockResolvedValue('mock-signature'),
    confirmTransaction: jest.fn().mockResolvedValue({ value: { err: null } }),
    getTransaction: jest.fn().mockResolvedValue(null),
    getSlot: jest.fn().mockResolvedValue(12345)
  })),
  PublicKey: jest.fn().mockImplementation(() => ({
    toBase58: jest.fn(() => 'mock-public-key')
  })),
  Transaction: jest.fn().mockImplementation(() => ({})),
  Keypair: {
    fromSecretKey: jest.fn(() => ({
      sign: jest.fn(() => Buffer.from('mock-signature')),
      publicKey: {
        toBase58: jest.fn(() => 'mock-public-key')
      }
    }))
  }
}))

// Mock @polkadot/api
jest.mock('@polkadot/api', () => ({
  ApiPromise: {
    create: jest.fn().mockImplementation(() => Promise.resolve({
      isReady: Promise.resolve(),
      getVersion: jest.fn().mockResolvedValue({}),
      query: { 
        system: { 
          account: jest.fn().mockResolvedValue({
            data: { free: { toString: () => '1000000000000' } }
          })
        } 
      },
      tx: jest.fn(() => ({ signAndSend: jest.fn().mockResolvedValue('mock-hash') })),
      rpc: { chain: { getHeader: jest.fn().mockResolvedValue({ number: { toNumber: () => 12345 } }) } },
      registry: { getChainProperties: jest.fn().mockResolvedValue({}) }
    }))
  },
  WsProvider: jest.fn()
}))

// Mock @polkadot/keyring
jest.mock('@polkadot/keyring', () => ({
  Keyring: jest.fn().mockImplementation(() => ({
    addFromAddress: jest.fn(() => ({
      address: 'mock-polkadot-address'
    })),
    addFromSeed: jest.fn(() => ({
      address: 'mock-polkadot-address',
      sign: jest.fn(() => Buffer.from('mock-signature'))
    }))
  }))
}))

describe('EVMNetworkManager', () => {
  let manager: EVMNetworkManager
  let config: EVMNetworkConfig

  beforeEach(() => {
    config = {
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
    }
    
    manager = new EVMNetworkManager(config)
  })

  describe('initialize', () => {
    it('should initialize successfully', async () => {
      await expect(manager.initialize()).resolves.not.toThrow()
    })

    it('should throw error for invalid RPC URL', async () => {
      const invalidConfig = { ...config, rpcUrl: 'invalid-url' }
      const invalidManager = new EVMNetworkManager(invalidConfig)
      
      await expect(invalidManager.initialize()).rejects.toThrow()
    })
  })

  describe('getNetworkInfo', () => {
    it('should return network information', async () => {
      await manager.initialize()
      const info = await manager.getNetworkInfo()
      
      expect(info).toEqual({
        chainId: 1,
        name: 'test'
      })
    })
  })

  describe('getBalance', () => {
    it('should return balance', async () => {
      await manager.initialize()
      const balance = await manager.getBalance('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb')
      
      expect(balance).toBe('1000000000000000000')
    })
  })

  describe('getTokenBalance', () => {
    it('should return token balance', async () => {
      await manager.initialize()
      const balance = await manager.getTokenBalance(
        '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
        '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb'
      )
      
      expect(balance).toBe('1000000')
    })
  })

  describe('estimateGas', () => {
    it('should estimate gas', async () => {
      await manager.initialize()
      const gasEstimate = await manager.estimateGas({ to: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb' })
      
      expect(gasEstimate).toBe('21000')
    })
  })

  describe('sendTransaction', () => {
    it('should send transaction', async () => {
      await manager.initialize()
      const txHash = await manager.sendTransaction({ to: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb' })
      
      expect(txHash).toBe('0x123')
    })
  })

  describe('getGasPrice', () => {
    it('should return gas price', async () => {
      await manager.initialize()
      const gasPrice = await manager.getGasPrice()
      
      expect(gasPrice).toBe('20000000000')
    })
  })

  describe('getBlockNumber', () => {
    it('should return block number', async () => {
      await manager.initialize()
      const blockNumber = await manager.getBlockNumber()
      
      expect(blockNumber).toBe(12345)
    })
  })
})

describe('SVMNetworkManager', () => {
  let manager: SVMNetworkManager
  let config: SVMNetworkConfig

  beforeEach(() => {
    config = {
      name: 'Solana Devnet',
      rpcUrl: 'https://api.devnet.solana.com',
      blockExplorerUrl: 'https://explorer.solana.com/?cluster=devnet',
      commitment: 'confirmed',
      wsUrl: 'wss://api.devnet.solana.com'
    }
    
    manager = new SVMNetworkManager(config)
  })

  describe('initialize', () => {
    it('should initialize successfully', async () => {
      await expect(manager.initialize()).resolves.not.toThrow()
    })
  })

  describe('getNetworkInfo', () => {
    it('should return network information', async () => {
      await manager.initialize()
      const info = await manager.getNetworkInfo()
      
      expect(info).toEqual({
        name: 'Solana Devnet',
        commitment: 'confirmed'
      })
    })
  })

  describe('getBalance', () => {
    it('should return balance', async () => {
      await manager.initialize()
      const balance = await manager.getBalance('mock-address')
      
      expect(balance).toBe('1') // 1 SOL
    })
  })

  describe('sendTransaction', () => {
    it('should send transaction', async () => {
      await manager.initialize()
      const signature = await manager.sendTransaction({} as any)
      
      expect(signature).toBe('mock-signature')
    })
  })

  describe('confirmTransaction', () => {
    it('should confirm transaction', async () => {
      await manager.initialize()
      const confirmed = await manager.confirmTransaction('mock-signature')
      
      expect(confirmed).toBe(true)
    })
  })

  describe('getSlot', () => {
    it('should return current slot', async () => {
      await manager.initialize()
      const slot = await manager.getSlot()
      
      expect(slot).toBe(12345)
    })
  })
})

describe('PolkadotNetworkManager', () => {
  let manager: PolkadotNetworkManager
  let config: PolkadotNetworkConfig

  beforeEach(() => {
    config = {
      name: 'Kusama Mainnet',
      wsUrl: 'wss://kusama-rpc.polkadot.io',
      ss58Format: 2,
      blockExplorerUrl: 'https://polkascan.io/kusama'
    }
    
    manager = new PolkadotNetworkManager(config)
  })

  describe('initialize', () => {
    it('should initialize successfully', async () => {
      await expect(manager.initialize()).resolves.not.toThrow()
    })
  })

  describe('getNetworkInfo', () => {
    it('should return network information', async () => {
      await manager.initialize()
      const info = await manager.getNetworkInfo()
      
      expect(info).toEqual({
        name: 'Kusama Mainnet',
        ss58Format: 2
      })
    })
  })

  describe('getBalance', () => {
    it('should return balance', async () => {
      await manager.initialize()
      const balance = await manager.getBalance('mock-address')
      
      expect(balance).toBe('1000000000000')
    })
  })

  describe('sendTransaction', () => {
    it('should send transaction', async () => {
      await manager.initialize()
      const hash = await manager.sendTransaction({})
      
      expect(hash).toBe('mock-hash')
    })
  })

  describe('getBlockNumber', () => {
    it('should return block number', async () => {
      await manager.initialize()
      const blockNumber = await manager.getBlockNumber()
      
      expect(blockNumber).toBe(12345)
    })
  })
})

describe('NetworkManagerFactory', () => {
  describe('create', () => {
    it('should create EVM network manager', () => {
      const config = {
        chainId: 84532,
        name: 'Base Sepolia',
        rpcUrl: 'https://sepolia.base.org',
        blockExplorerUrl: 'https://sepolia.basescan.org',
        nativeCurrency: {
          name: 'Sepolia Ether',
          symbol: 'ETH',
          decimals: 18
        }
      }
      
      const manager = NetworkManagerFactory.create('EVM', config)
      
      expect(manager).toBeInstanceOf(EVMNetworkManager)
    })

    it('should create SVM network manager', () => {
      const config = {
        name: 'Solana Devnet',
        rpcUrl: 'https://api.devnet.solana.com',
        blockExplorerUrl: 'https://explorer.solana.com/?cluster=devnet',
        commitment: 'confirmed'
      }
      
      const manager = NetworkManagerFactory.create('SVM', config)
      
      expect(manager).toBeInstanceOf(SVMNetworkManager)
    })

    it('should create Polkadot network manager', () => {
      const config = {
        name: 'Kusama Mainnet',
        wsUrl: 'wss://kusama-rpc.polkadot.io',
        ss58Format: 2
      }
      
      const manager = NetworkManagerFactory.create('Polkadot', config)
      
      expect(manager).toBeInstanceOf(PolkadotNetworkManager)
    })

    it('should throw error for unsupported network type', () => {
      expect(() => {
        NetworkManagerFactory.create('UNKNOWN' as any, {} as any)
      }).toThrow('不支持的网络类型')
    })
  })

  describe('getPredefinedNetwork', () => {
    it('should return predefined network', () => {
      const network = NetworkManagerFactory.getPredefinedNetwork('Base Sepolia')
      
      expect(network).toEqual(PREDEFINED_NETWORKS.BASE_SEPOLIA)
    })

    it('should throw error for unknown network', () => {
      expect(() => {
        NetworkManagerFactory.getPredefinedNetwork('Unknown Network')
      }).toThrow('未找到预定义网络')
    })
  })

  describe('listPredefinedNetworks', () => {
    it('should return all predefined networks', () => {
      const networks = NetworkManagerFactory.listPredefinedNetworks()
      
      expect(networks).toEqual([
        { name: 'Ethereum Mainnet', type: 'EVM' },
        { name: 'Ethereum Sepolia', type: 'EVM' },
        { name: 'Base Mainnet', type: 'EVM' },
        { name: 'Base Sepolia', type: 'EVM' },
        { name: 'Avalanche Mainnet', type: 'EVM' },
        { name: 'Avalanche Fuji', type: 'EVM' },
        { name: 'Solana Mainnet', type: 'SVM' },
        { name: 'Solana Devnet', type: 'SVM' },
        { name: 'Polkadot Mainnet', type: 'Polkadot' },
        { name: 'Kusama Mainnet', type: 'Polkadot' }
      ])
    })
  })
})

describe('PREDEFINED_NETWORKS', () => {
  it('should contain EVM networks', () => {
    expect(PREDEFINED_NETWORKS.ETHEREUM_MAINNET).toBeDefined()
    expect(PREDEFINED_NETWORKS.BASE_SEPOLIA).toBeDefined()
    expect(PREDEFINED_NETWORKS.AVALANCHE_FUJI).toBeDefined()
  })

  it('should contain SVM networks', () => {
    expect(PREDEFINED_NETWORKS.SOLANA_MAINNET).toBeDefined()
    expect(PREDEFINED_NETWORKS.SOLANA_DEVNET).toBeDefined()
  })

  it('should contain Polkadot networks', () => {
    expect(PREDEFINED_NETWORKS.POLKADOT_MAINNET).toBeDefined()
    expect(PREDEFINED_NETWORKS.KUSAMA_MAINNET).toBeDefined()
  })

  it('should have correct network properties', () => {
    const baseSepolia = PREDEFINED_NETWORKS.BASE_SEPOLIA
    
    expect(baseSepolia.chainId).toBe(84532)
    expect(baseSepolia.name).toBe('Base Sepolia')
    expect(baseSepolia.rpcUrl).toBe('https://sepolia.base.org')
    expect(baseSepolia.usdcAddress).toBe('0x036CbD53842c5426634e7929541eC2318f3dCF7e')
  })
})
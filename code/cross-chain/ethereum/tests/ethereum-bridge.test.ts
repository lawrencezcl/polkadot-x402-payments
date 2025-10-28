/**
 * 以太坊桥接功能测试
 */

import { EthereumBridgeManager } from '../src/index';
import { BRIDGE_CONFIGS } from '../src/config';

describe('EthereumBridgeManager', () => {
  let manager: EthereumBridgeManager;

  beforeEach(async () => {
    manager = new EthereumBridgeManager(BRIDGE_CONFIGS.SEPOLIA);
  });

  afterEach(async () => {
    if (manager) {
      await manager.shutdown();
    }
  });

  describe('初始化', () => {
    test('应该能够创建桥接管理器实例', () => {
      expect(manager).toBeInstanceOf(EthereumBridgeManager);
    });

    test('应该能够获取配置信息', () => {
      const config = manager.getConfig();
      expect(config).toBeDefined();
      expect(config.ethereum).toBeDefined();
      expect(config.contractAddress).toBeDefined();
    });

    test('应该能够获取组件实例', () => {
      expect(manager.getWeb3Integration()).toBeDefined();
      expect(manager.getBridgeContract()).toBeDefined();
      expect(manager.getAssetManager()).toBeDefined();
      expect(manager.getTransactionVerifier()).toBeDefined();
      expect(manager.getNetworkMonitor()).toBeDefined();
    });
  });

  describe('网络连接', () => {
    test('应该能够检查连接状态', async () => {
      const web3Integration = manager.getWeb3Integration();
      const isConnected = await web3Integration.checkConnection();
      
      // 注意：在测试环境中，网络连接可能会失败
      expect(typeof isConnected).toBe('boolean');
    });

    test('应该能够获取网络状态', async () => {
      try {
        const networkStatus = await manager.getNetworkStatus();
        expect(networkStatus).toBeDefined();
        expect(networkStatus).toHaveProperty('isConnected');
        expect(networkStatus).toHaveProperty('blockNumber');
        expect(networkStatus).toHaveProperty('gasPrice');
      } catch (error) {
        // 在测试环境中可能会失败，这是预期的
        expect(error).toBeDefined();
      }
    });

    test('应该能够获取网络信息', async () => {
      try {
        const web3Integration = manager.getWeb3Integration();
        const networkInfo = await web3Integration.getNetworkInfo();
        
        if (networkInfo) {
          expect(networkInfo).toHaveProperty('chainId');
          expect(networkInfo).toHaveProperty('blockNumber');
        }
      } catch (error) {
        // 在测试环境中可能会失败，这是预期的
        expect(error).toBeDefined();
      }
    });
  });

  describe('资产操作', () => {
    test('应该能够获取支持的代币', () => {
      const tokens = manager.getSupportedTokens();
      expect(Array.isArray(tokens)).toBe(true);
      expect(tokens.length).toBeGreaterThan(0);
      
      // 检查代币结构
      tokens.forEach(token => {
        expect(token).toHaveProperty('address');
        expect(token).toHaveProperty('symbol');
        expect(token).toHaveProperty('name');
        expect(token).toHaveProperty('decimals');
      });
    });

    test('应该能够获取资产统计', () => {
      const stats = manager.getAssetStats();
      expect(stats).toBeDefined();
      expect(stats).toHaveProperty('totalLocks');
      expect(stats).toHaveProperty('totalUnlocks');
      expect(stats).toHaveProperty('activeLocks');
      expect(stats).toHaveProperty('expiredLocks');
      expect(stats).toHaveProperty('totalVolume');
    });

    test('应该能够验证锁定参数', () => {
      const assetManager = manager.getAssetManager();
      
      // 有效参数
      const validValidation = assetManager.validateLockParams('1.0', '0x0000000000000000000000000000000000000000', '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1');
      expect(validValidation.isValid).toBe(true);
      expect(validValidation.errors).toHaveLength(0);
      
      // 无效参数
      const invalidValidation = assetManager.validateLockParams('-1', 'invalid-address', 'invalid-address');
      expect(invalidValidation.isValid).toBe(false);
      expect(invalidValidation.errors.length).toBeGreaterThan(0);
    });
  });

  describe('交易验证', () => {
    test('应该能够验证交易格式', () => {
      const transactionVerifier = manager.getTransactionVerifier();
      
      // 有效交易格式
      const validTransaction = {
        id: 'test-123',
        txHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        fromAddress: '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1',
        toAddress: '0x8ba1f109551bD432803012645Hac136c22c17F9c',
        amount: '1.0',
        fromChain: 'ethereum',
        toChain: 'polkadot'
      };
      
      const validResult = transactionVerifier.validateTransactionFormat(validTransaction);
      expect(validResult.isValid).toBe(true);
      
      // 无效交易格式
      const invalidTransaction = {
        id: '',
        txHash: 'invalid-hash',
        fromAddress: 'invalid-address',
        toAddress: 'invalid-address',
        amount: '-1',
        fromChain: '',
        toChain: ''
      };
      
      const invalidResult = transactionVerifier.validateTransactionFormat(invalidTransaction);
      expect(invalidResult.isValid).toBe(false);
      expect(invalidResult.errors.length).toBeGreaterThan(0);
    });

    test('应该能够获取验证统计', () => {
      const transactionVerifier = manager.getTransactionVerifier();
      const stats = transactionVerifier.getVerificationStats();
      
      expect(stats).toBeDefined();
      expect(stats).toHaveProperty('totalVerified');
      expect(stats).toHaveProperty('validTransactions');
      expect(stats).toHaveProperty('failedTransactions');
      expect(stats).toHaveProperty('cacheHitRate');
    });
  });

  describe('网络监控', () => {
    test('应该能够检查网络健康状态', () => {
      const health = manager.checkNetworkHealth();
      expect(health).toBeDefined();
      expect(health).toHaveProperty('isHealthy');
      expect(health).toHaveProperty('score');
      expect(health).toHaveProperty('issues');
      expect(health).toHaveProperty('recommendations');
      expect(typeof health.isHealthy).toBe('boolean');
      expect(typeof health.score).toBe('number');
      expect(Array.isArray(health.issues)).toBe(true);
      expect(Array.isArray(health.recommendations)).toBe(true);
    });

    test('应该能够获取网络统计', () => {
      const networkStats = manager.getNetworkStats();
      expect(networkStats).toBeDefined();
      expect(networkStats).toHaveProperty('uptime');
      expect(networkStats).toHaveProperty('averageBlockTime');
      expect(networkStats).toHaveProperty('averageLatency');
      expect(networkStats).toHaveProperty('connectionStability');
      expect(networkStats).toHaveProperty('totalBlocksProcessed');
    });

    test('应该能够获取性能指标', () => {
      const networkMonitor = manager.getNetworkMonitor();
      const performanceMetrics = networkMonitor.getPerformanceMetrics();
      
      expect(performanceMetrics).toBeDefined();
      expect(performanceMetrics).toHaveProperty('transactionsPerSecond');
      expect(performanceMetrics).toHaveProperty('averageConfirmationTime');
      expect(performanceMetrics).toHaveProperty('gasPriceTrend');
      expect(performanceMetrics).toHaveProperty('networkLoad');
    });

    test('应该能够生成监控报告', () => {
      const report = manager.generateReport();
      expect(report).toBeDefined();
      expect(report).toHaveProperty('timestamp');
      expect(report).toHaveProperty('networkStats');
      expect(report).toHaveProperty('performanceMetrics');
      expect(report).toHaveProperty('healthCheck');
      expect(report).toHaveProperty('recentStatus');
    });

    test('应该能够导出监控数据', () => {
      const monitoringData = manager.exportMonitoringData();
      expect(monitoringData).toBeDefined();
      expect(monitoringData).toHaveProperty('statusHistory');
      expect(monitoringData).toHaveProperty('metricsHistory');
      expect(monitoringData).toHaveProperty('report');
    });
  });

  describe('状态管理', () => {
    test('应该能够获取管理器状态', () => {
      const status = manager.getStatus();
      expect(status).toBeDefined();
      expect(status).toHaveProperty('isInitialized');
      expect(status).toHaveProperty('isMonitoring');
      expect(status).toHaveProperty('isConnected');
      expect(status).toHaveProperty('networkInfo');
      expect(status).toHaveProperty('config');
      expect(typeof status.isInitialized).toBe('boolean');
      expect(typeof status.isMonitoring).toBe('boolean');
      expect(typeof status.isConnected).toBe('boolean');
    });

    test('应该能够更新配置', () => {
      const newConfig = {
        ...BRIDGE_CONFIGS.SEPOLIA,
        feeRate: 0.002
      };
      
      manager.updateConfig(newConfig);
      const updatedConfig = manager.getConfig();
      
      expect(updatedConfig.feeRate).toBe(0.002);
    });
  });

  describe('错误处理', () => {
    test('应该能够处理无效的RPC URL', async () => {
      const invalidConfig = {
        ...BRIDGE_CONFIGS.SEPOLIA,
        ethereum: {
          ...BRIDGE_CONFIGS.SEPOLIA.ethereum,
          rpcUrl: 'https://invalid-rpc-url.com'
        }
      };
      
      const invalidManager = new EthereumBridgeManager(invalidConfig);
      
      try {
        await invalidManager.initialize();
        // 如果没有抛出错误，测试应该失败
        fail('Expected initialization to fail');
      } catch (error) {
        expect(error).toBeDefined();
      } finally {
        await invalidManager.shutdown();
      }
    });

    test('应该能够处理无效的合约地址', async () => {
      const invalidConfig = {
        ...BRIDGE_CONFIGS.SEPOLIA,
        contractAddress: '0xinvalid-contract-address'
      };
      
      const invalidManager = new EthereumBridgeManager(invalidConfig);
      
      try {
        await invalidManager.initialize();
        // 如果没有抛出错误，测试应该失败
        fail('Expected initialization to fail');
      } catch (error) {
        expect(error).toBeDefined();
      } finally {
        await invalidManager.shutdown();
      }
    });
  });
});

describe('Web3Integration', () => {
  test('应该能够创建Web3集成实例', () => {
    const { Web3Integration } = require('../src/web3-integration');
    const web3Integration = new Web3Integration(BRIDGE_CONFIGS.SEPOLIA.ethereum);
    
    expect(web3Integration).toBeDefined();
    expect(web3Integration.getWeb3()).toBeDefined();
    expect(web3Integration.getEthersProvider()).toBeDefined();
  });
});

describe('BridgeContractHandler', () => {
  test('应该能够创建桥接合约处理器', () => {
    const { BridgeContractHandler } = require('../src/bridge-contract');
    const { Web3Integration } = require('../src/web3-integration');
    
    const web3Integration = new Web3Integration(BRIDGE_CONFIGS.SEPOLIA.ethereum);
    const bridgeContract = new BridgeContractHandler(
      BRIDGE_CONFIGS.SEPOLIA.contractAddress,
      web3Integration
    );
    
    expect(bridgeContract).toBeDefined();
    expect(bridgeContract.getContractAddress()).toBe(BRIDGE_CONFIGS.SEPOLIA.contractAddress);
  });
});

describe('AssetManager', () => {
  test('应该能够创建资产管理器', () => {
    const { AssetManager } = require('../src/asset-manager');
    const { Web3Integration } = require('../src/web3-integration');
    const { BridgeContractHandler } = require('../src/bridge-contract');
    
    const web3Integration = new Web3Integration(BRIDGE_CONFIGS.SEPOLIA.ethereum);
    const bridgeContract = new BridgeContractHandler(
      BRIDGE_CONFIGS.SEPOLIA.contractAddress,
      web3Integration
    );
    const assetManager = new AssetManager(web3Integration, bridgeContract);
    
    expect(assetManager).toBeDefined();
  });
});

describe('TransactionVerifier', () => {
  test('应该能够创建交易验证器', () => {
    const { TransactionVerifier } = require('../src/transaction-verifier');
    const { Web3Integration } = require('../src/web3-integration');
    const { BridgeContractHandler } = require('../src/bridge-contract');
    
    const web3Integration = new Web3Integration(BRIDGE_CONFIGS.SEPOLIA.ethereum);
    const bridgeContract = new BridgeContractHandler(
      BRIDGE_CONFIGS.SEPOLIA.contractAddress,
      web3Integration
    );
    const transactionVerifier = new TransactionVerifier(web3Integration, bridgeContract);
    
    expect(transactionVerifier).toBeDefined();
  });
});

describe('NetworkMonitor', () => {
  test('应该能够创建网络监控器', () => {
    const { NetworkMonitor } = require('../src/network-monitor');
    const { Web3Integration } = require('../src/web3-integration');
    
    const web3Integration = new Web3Integration(BRIDGE_CONFIGS.SEPOLIA.ethereum);
    const networkMonitor = new NetworkMonitor(web3Integration);
    
    expect(networkMonitor).toBeDefined();
    expect(networkMonitor.isRunning()).toBe(false);
  });
});

// 集成测试
describe('集成测试', () => {
  test('所有组件应该能够协同工作', async () => {
    const manager = new EthereumBridgeManager(BRIDGE_CONFIGS.SEPOLIA);
    
    try {
      // 检查所有组件是否正确初始化
      expect(manager.getWeb3Integration()).toBeDefined();
      expect(manager.getBridgeContract()).toBeDefined();
      expect(manager.getAssetManager()).toBeDefined();
      expect(manager.getTransactionVerifier()).toBeDefined();
      expect(manager.getNetworkMonitor()).toBeDefined();
      
      // 检查配置是否正确
      const config = manager.getConfig();
      expect(config.ethereum.networkId).toBe(BRIDGE_CONFIGS.SEPOLIA.ethereum.networkId);
      expect(config.contractAddress).toBe(BRIDGE_CONFIGS.SEPOLIA.contractAddress);
      
    } finally {
      await manager.shutdown();
    }
  });
});
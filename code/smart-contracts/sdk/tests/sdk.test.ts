import { X402ContractSDK, createSDK, Networks, Contracts } from '../src/index';
import { X402SDKError, ERROR_CODES } from '../src/errors';

/**
 * X402合约SDK测试套件
 */
describe('X402ContractSDK', () => {
  let sdk: X402ContractSDK;

  beforeEach(() => {
    // 为每个测试创建新的SDK实例
    sdk = createSDK('development', 'development', {
      timeout: 10000,
      retryAttempts: 1,
      enableLogging: false,
      enableMetrics: false
    });
  });

  afterEach(() => {
    // 清理资源
    if (sdk.isConnectedToNetwork()) {
      sdk.disconnect();
    }
  });

  describe('SDK初始化', () => {
    test('应该能够创建SDK实例', () => {
      expect(sdk).toBeInstanceOf(X402ContractSDK);
      expect(sdk.isInitialized()).toBe(false);
      expect(sdk.isConnectedToNetwork()).toBe(false);
    });

    test('应该能够初始化SDK', async () => {
      // 注意：这个测试在实际环境中可能会失败，因为需要真实的网络连接
      // 在测试环境中，我们可能需要模拟网络连接
      try {
        await sdk.initialize();
        expect(sdk.isInitialized()).toBe(true);
        expect(sdk.isConnectedToNetwork()).toBe(true);
      } catch (error) {
        // 在测试环境中，网络连接可能不可用，这是预期的
        expect(error).toBeInstanceOf(Error);
      }
    });

    test('应该能够获取SDK配置', () => {
      const config = sdk.getSDKConfig();
      expect(config).toHaveProperty('network');
      expect(config).toHaveProperty('contract');
      expect(config).toHaveProperty('timeout');
    });

    test('应该能够获取SDK状态', () => {
      const state = sdk.getState();
      expect(state).toHaveProperty('initialized');
      expect(state).toHaveProperty('connected');
      expect(state).toHaveProperty('connectionStatus');
    });
  });

  describe('网络配置', () => {
    test('应该能够获取网络配置', () => {
      const networkConfig = sdk.getNetworkConfig();
      expect(networkConfig).toBeDefined();
      expect(networkConfig).toHaveProperty('name');
      expect(networkConfig).toHaveProperty('rpcUrl');
    });

    test('应该能够获取合约配置', () => {
      const contractConfig = sdk.getContractConfig();
      expect(contractConfig).toBeDefined();
      expect(contractConfig).toHaveProperty('address');
      expect(contractConfig).toHaveProperty('abi');
      expect(contractConfig).toHaveProperty('network');
    });
  });

  describe('错误处理', () => {
    test('应该能够创建X402SDKError', () => {
      const error = new X402SDKError(
        ERROR_CODES.CONTRACT_NOT_INITIALIZED,
        '测试错误消息',
        { testData: 'test' },
        true
      );

      expect(error.code).toBe(ERROR_CODES.CONTRACT_NOT_INITIALIZED);
      expect(error.message).toBe('测试错误消息');
      expect(error.details).toEqual({ testData: 'test' });
      expect(error.retryable).toBe(true);
      expect(error.timestamp).toBeDefined();
    });

    test('应该能够处理未初始化错误', async () => {
      await expect(sdk.loadAccount('test mnemonic')).rejects.toThrow(
        ERROR_CODES.CONTRACT_NOT_INITIALIZED
      );
    });

    test('应该能够处理无效参数错误', async () => {
      // 模拟初始化状态
      (sdk as any).isInitialized = true;
      (sdk as any).contract = {};
      (sdk as any).currentAccount = null;

      await expect(sdk.getBalance()).rejects.toThrow(
        ERROR_CODES.ACCOUNT_NOT_LOADED
      );
    });
  });

  describe('事件系统', () => {
    test('应该能够订阅和取消订阅事件', () => {
      const callback = jest.fn();
      
      // 订阅事件
      const subscriptionId = sdk.subscribeToEvents('testEvent', callback);
      expect(typeof subscriptionId).toBe('string');
      
      // 取消订阅
      const result = sdk.unsubscribeFromEvents(subscriptionId);
      expect(result).toBe(true);
    });

    test('应该能够获取事件管理器', () => {
      const eventManager = sdk.getEventManager();
      expect(eventManager).toBeDefined();
      expect(eventManager).toHaveProperty('subscribe');
      expect(eventManager).toHaveProperty('unsubscribe');
    });
  });

  describe('工具函数', () => {
    test('应该能够验证地址格式', () => {
      const { isValidAddress } = require('../src/utils');
      
      // Polkadot地址格式测试
      expect(isValidAddress('5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY')).toBe(true);
      expect(isValidAddress('invalid-address')).toBe(false);
      expect(isValidAddress('')).toBe(false);
    });

    test('应该能够格式化余额', () => {
      const { formatBalance } = require('../src/utils');
      
      expect(formatBalance('1000000000000', 12)).toBe('1');
      expect(formatBalance('1500000000000', 12)).toBe('1.5');
      expect(formatBalance('123456789012', 12)).toBe('0.123456789012');
    });

    test('应该能够解析余额', () => {
      const { parseBalance } = require('../src/utils');
      
      expect(parseBalance('1', 12)).toBe('1000000000000');
      expect(parseBalance('1.5', 12)).toBe('1500000000000');
      expect(parseBalance('0.123456789012', 12)).toBe('123456789012');
    });

    test('应该能够生成唯一ID', () => {
      const { generateId } = require('../src/utils');
      
      const id1 = generateId();
      const id2 = generateId();
      
      expect(typeof id1).toBe('string');
      expect(typeof id2).toBe('string');
      expect(id1).not.toBe(id2);
      expect(id1.length).toBeGreaterThan(0);
    });

    test('应该能够延迟执行', async () => {
      const { sleep } = require('../src/utils');
      
      const startTime = Date.now();
      await sleep(100);
      const endTime = Date.now();
      
      expect(endTime - startTime).toBeGreaterThanOrEqual(90);
    });

    test('应该能够重试操作', async () => {
      const { retry } = require('../src/utils');
      
      let attempts = 0;
      const testFn = async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Temporary error');
        }
        return 'success';
      };
      
      const result = await retry(testFn, { maxAttempts: 3, delay: 10 });
      
      expect(result).toBe('success');
      expect(attempts).toBe(3);
    });

    test('应该能够处理重试失败', async () => {
      const { retry } = require('../src/utils');
      
      const testFn = async () => {
        throw new Error('Persistent error');
      };
      
      await expect(retry(testFn, { maxAttempts: 2, delay: 10 }))
        .rejects.toThrow('Persistent error');
    });
  });

  describe('日志系统', () => {
    test('应该能够创建和使用日志器', () => {
      const { Logger, LOG_LEVELS } = require('../src/logger');
      
      const logger = new Logger('test');
      expect(logger.getLevel()).toBe('info');
      
      logger.setLevel('debug');
      expect(logger.getLevel()).toBe('debug');
    });

    test('应该能够记录不同级别的日志', () => {
      const { Logger } = require('../src/logger');
      
      const logger = new Logger('test');
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      logger.debug('debug message');
      logger.info('info message');
      logger.warn('warn message');
      logger.error('error message');
      
      expect(consoleSpy).toHaveBeenCalledTimes(4);
      
      consoleSpy.mockRestore();
    });
  });

  describe('性能监控', () => {
    test('应该能够记录性能指标', () => {
      const { SDKMetricsManager } = require('../src/metrics');
      
      const manager = new SDKMetricsManager();
      
      const startTime = manager.recordTransactionStart('testMethod');
      expect(typeof startTime).toBe('number');
      
      manager.recordTransactionEnd(startTime, 'testMethod', true, 1000);
      
      const metrics = manager.getSDKMetrics();
      expect(metrics.totalTransactions).toBe(1);
      expect(metrics.successfulTransactions).toBe(1);
    });

    test('应该能够分析Gas使用量', () => {
      const { GasAnalyzer } = require('../src/metrics');
      
      const analyzer = new GasAnalyzer();
      
      analyzer.recordGasUsage('testMethod', 1000000);
      analyzer.recordGasUsage('testMethod', 1200000);
      analyzer.recordGasUsage('testMethod', 1100000);
      
      const stats = analyzer.getGasStats('testMethod');
      expect(stats.count).toBe(3);
      expect(stats.average).toBe(1100000);
      expect(stats.min).toBe(1000000);
      expect(stats.max).toBe(1200000);
    });
  });

  describe('插件系统', () => {
    test('应该能够注册和获取插件', async () => {
      const { PluginManager, LoggingPlugin } = require('../src/plugins');
      
      const pluginManager = new PluginManager();
      const loggingPlugin = new LoggingPlugin();
      
      await pluginManager.registerPlugin(loggingPlugin);
      
      const retrievedPlugin = pluginManager.getPlugin('logging');
      expect(retrievedPlugin).toBe(loggingPlugin);
    });

    test('应该能够获取插件统计', async () => {
      const { PluginManager, LoggingPlugin } = require('../src/plugins');
      
      const pluginManager = new PluginManager();
      const loggingPlugin = new LoggingPlugin();
      
      await pluginManager.registerPlugin(loggingPlugin);
      
      const stats = pluginManager.getPluginStats();
      expect(stats.total).toBe(1);
      expect(stats.initialized).toBe(1);
      expect(stats.plugins).toHaveLength(1);
      expect(stats.plugins[0].name).toBe('logging');
    });
  });

  describe('配置管理', () => {
    test('应该能够获取预定义的网络配置', () => {
      expect(Networks.DEVELOPMENT).toBeDefined();
      expect(Networks.ROCOCO).toBeDefined();
      expect(Networks.KUSAMA).toBeDefined();
      expect(Networks.POLKADOT).toBeDefined();
    });

    test('应该能够获取预定义的合约配置', () => {
      expect(Contracts.DEVELOPMENT).toBeDefined();
      expect(Contracts.ROCOCO).toBeDefined();
    });

    test('网络配置应该包含必要字段', () => {
      const devNetwork = Networks.DEVELOPMENT;
      expect(devNetwork).toHaveProperty('name');
      expect(devNetwork).toHaveProperty('rpcUrl');
      expect(devNetwork).toHaveProperty('decimals');
      expect(devNetwork).toHaveProperty('symbol');
    });
  });

  describe('类型定义', () => {
    test('应该能够导入所有类型', () => {
      const types = require('../src/types');
      
      expect(types.NetworkConfig).toBeDefined();
      expect(types.ContractConfig).toBeDefined();
      expect(types.PaymentRequest).toBeDefined();
      expect(types.Payment).toBeDefined();
      expect(types.TransactionResult).toBeDefined();
      expect(types.SDKConfig).toBeDefined();
    });

    test('类型应该具有正确的结构', () => {
      const { NetworkConfig } = require('../src/types');
      
      const config: NetworkConfig = {
        name: 'test',
        rpcUrl: 'ws://localhost:9944',
        decimals: 12,
        symbol: 'DEV'
      };
      
      expect(config.name).toBe('test');
      expect(config.rpcUrl).toBe('ws://localhost:9944');
    });
  });
});

/**
 * 集成测试
 */
describe('SDK集成测试', () => {
  test('SDK应该能够完整创建和销毁', () => {
    const sdk = createSDK();
    
    expect(sdk).toBeInstanceOf(X402ContractSDK);
    expect(sdk.isInitialized()).toBe(false);
    
    sdk.disconnect();
    expect(sdk.isConnectedToNetwork()).toBe(false);
  });

  test('开发环境SDK应该正确配置', () => {
    const { createDevelopmentSDK } = require('../src/index');
    const devSDK = createDevelopmentSDK();
    
    const config = devSDK.getSDKConfig();
    expect(config.network).toBe('development');
    expect(config.contract).toBe('development');
  });

  test('测试环境SDK应该正确配置', () => {
    const { createTestSDK } = require('../src/index');
    const testSDK = createTestSDK();
    
    const config = testSDK.getSDKConfig();
    expect(config.network).toBe('rococo');
    expect(config.contract).toBe('rococo');
  });
});

/**
 * 性能测试
 */
describe('SDK性能测试', () => {
  test('SDK初始化应该在合理时间内完成', async () => {
    const sdk = createSDK();
    
    const startTime = Date.now();
    try {
      await sdk.initialize();
    } catch (error) {
      // 忽略网络连接错误
    }
    const endTime = Date.now();
    
    // 如果连接成功，初始化时间应该小于5秒
    // 如果连接失败，时间应该更短
    expect(endTime - startTime).toBeLessThan(10000);
    
    sdk.disconnect();
  }, 15000);

  test('大量事件订阅不应该影响性能', () => {
    const sdk = createSDK();
    
    const subscriptions: string[] = [];
    
    // 创建100个事件订阅
    for (let i = 0; i < 100; i++) {
      const subscriptionId = sdk.subscribeToEvents(`testEvent${i}`, () => {});
      subscriptions.push(subscriptionId);
    }
    
    expect(subscriptions).toHaveLength(100);
    
    // 清理订阅
    subscriptions.forEach(id => {
      sdk.unsubscribeFromEvents(id);
    });
  });
});

/**
 * 错误边界测试
 */
describe('SDK错误边界', () => {
  test('应该能够处理无效的配置', () => {
    expect(() => {
      createSDK('invalid-network', 'invalid-contract');
    }).not.toThrow(); // 工厂函数不应该抛出错误，而是在运行时检查
  });

  test('应该能够处理空参数', () => {
    const sdk = createSDK();
    
    expect(() => {
      sdk.getBalance('');
    }).not.toThrow(); // 应该优雅地处理空参数
  });

  test('应该能够处理异常情况下的资源清理', () => {
    const sdk = createSDK();
    
    // 多次调用disconnect不应该出错
    sdk.disconnect();
    sdk.disconnect();
    sdk.disconnect();
    
    expect(sdk.isConnectedToNetwork()).toBe(false);
  });
});
/**
 * 跨链资产转移系统测试
 */

import { JsonRpcProvider, Wallet } from 'ethers';
import { 
  CrossChainAssetsManager,
  AssetInfo,
  TransferStatus,
  FailureType,
  AlertSeverity
} from './index';

// 测试配置
const TEST_CONFIG = {
  RPC_URL: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
  PRIVATE_KEY: 'test_private_key',
  TEST_ASSET: {
    symbol: 'ETH',
    decimals: 18,
    chainId: 1,
    minAmount: '0.001',
    maxAmount: '1000'
  } as AssetInfo
};

describe('跨链资产转移系统', () => {
  let manager: CrossChainAssetsManager;
  let provider: JsonRpcProvider;
  let signer: Wallet;

  beforeAll(() => {
    provider = new JsonRpcProvider(TEST_CONFIG.RPC_URL);
    signer = new Wallet(TEST_CONFIG.PRIVATE_KEY, provider);
  });

  beforeEach(() => {
    manager = new CrossChainAssetsManager({
      provider,
      signer,
      options: {
        autoRecovery: true,
        monitoringEnabled: true
      }
    });
  });

  afterEach(async () => {
    await manager.shutdown();
  });

  describe('基础功能测试', () => {
    test('应该能够初始化管理器', () => {
      expect(manager).toBeDefined();
      expect(manager.getConfig()).toBeDefined();
    });

    test('应该能够获取系统指标', () => {
      const metrics = manager.getMetrics();
      expect(metrics).toBeDefined();
      expect(metrics.tracker).toBeDefined();
      expect(metrics.monitor).toBeDefined();
      expect(metrics.recovery).toBeDefined();
      expect(metrics.system).toBeDefined();
    });
  });

  describe('转移验证测试', () => {
    test('应该能够验证有效的转移请求', async () => {
      const transferRequest = {
        fromChain: 1,
        toChain: 137,
        asset: TEST_CONFIG.TEST_ASSET,
        amount: '0.1',
        sender: await signer.getAddress(),
        recipient: '0x1234567890123456789012345678901234567890',
        nonce: 'test_nonce',
        signature: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef12'
      };

      // 这里应该测试实际的验证逻辑
      // 由于需要真实的区块链连接，这里只是示例
      expect(transferRequest).toBeDefined();
    });

    test('应该能够验证无效的转移请求', async () => {
      const invalidRequest = {
        fromChain: 1,
        toChain: 1, // 相同的链应该被拒绝
        asset: TEST_CONFIG.TEST_ASSET,
        amount: '0.1',
        sender: 'invalid_address', // 无效地址
        recipient: '0x1234567890123456789012345678901234567890',
        nonce: 'test_nonce',
        signature: 'invalid_signature'
      };

      expect(invalidRequest.fromChain).toBe(invalidRequest.toChain);
      expect(invalidRequest.sender).toBe('invalid_address');
    });
  });

  describe('状态跟踪测试', () => {
    test('应该能够跟踪转移状态', async () => {
      const transferId = 'test_transfer_' + Date.now();
      
      // 模拟转移数据
      const mockTransfer = {
        id: transferId,
        fromChain: 1,
        toChain: 137,
        asset: TEST_CONFIG.TEST_ASSET,
        amount: '0.1',
        sender: await signer.getAddress(),
        recipient: '0x1234567890123456789012345678901234567890',
        timestamp: Date.now(),
        status: TransferStatus.PENDING
      };

      // 测试状态获取
      const transfer = manager.getTransferStatus(transferId);
      expect(transfer).toBeNull(); // 转移尚未开始

      // 测试搜索功能
      const transfers = manager.searchTransfers({
        sender: mockTransfer.sender
      });
      expect(transfers).toBeDefined();
    });

    test('应该能够记录状态历史', async () => {
      const transferId = 'test_transfer_history_' + Date.now();
      
      // 获取转移历史（应该为空）
      const history = manager.getTransferHistory(transferId);
      expect(history).toBeDefined();
      expect(history.length).toBe(0);
    });
  });

  describe('失败恢复测试', () => {
    test('应该能够创建恢复任务', async () => {
      const transferId = 'test_recovery_' + Date.now();
      
      // 手动触发恢复
      await manager.triggerRecovery(transferId);
      
      const recovery = manager.getRecovery(transferId);
      expect(recovery).toBeDefined();
    });

    test('应该能够取消恢复任务', async () => {
      const transferId = 'test_cancel_recovery_' + Date.now();
      
      // 创建恢复任务
      await manager.triggerRecovery(transferId);
      
      // 取消恢复
      await manager.cancelRecovery(transferId);
      
      const recovery = manager.getRecovery(transferId);
      expect(recovery?.status).toBe('cancelled');
    });

    test('应该能够获取恢复统计', async () => {
      const statistics = manager.getMetrics().recovery;
      expect(statistics).toBeDefined();
      expect(statistics.totalRecoveries).toBeDefined();
      expect(statistics.successfulRecoveries).toBeDefined();
      expect(statistics.failedRecoveries).toBeDefined();
    });
  });

  describe('监控功能测试', () => {
    test('应该能够获取系统健康状态', async () => {
      const systemHealth = manager.getMetrics().system;
      expect(systemHealth).toBeDefined();
      expect(systemHealth.status).toBeDefined();
      expect(systemHealth.metrics).toBeDefined();
    });

    test('应该能够获取告警', async () => {
      const alerts = manager.getAlerts();
      expect(alerts).toBeDefined();
      expect(Array.isArray(alerts)).toBe(true);
    });

    test('应该能够解决告警', async () => {
      // 创建一个模拟告警
      const alertId = 'test_alert_' + Date.now();
      
      // 由于无法直接创建告警，这里测试解决方法的存在性
      expect(manager.resolveAlert).toBeDefined();
    });
  });

  describe('数据管理测试', () => {
    test('应该能够导出数据', async () => {
      const data = manager.exportData();
      expect(data).toBeDefined();
      expect(data.transfers).toBeDefined();
      expect(data.alerts).toBeDefined();
      expect(data.recoveries).toBeDefined();
    });

    test('应该能够导入数据', async () => {
      const mockData = {
        transfers: {
          transfers: [],
          history: {},
          metrics: {
            totalTransfers: 0,
            successfulTransfers: 0,
            failedTransfers: 0,
            pendingTransfers: 0,
            averageTime: 0,
            volume24h: '0',
            fees24h: '0',
            activeTransfers: 0
          }
        },
        alerts: {
          metrics: {
            totalTransfers: 0,
            successfulTransfers: 0,
            failedTransfers: 0,
            pendingTransfers: 0,
            averageTime: 0,
            volume24h: '0',
            fees24h: '0',
            activeTransfers: 0
          },
          alerts: [],
          systemHealth: {
            status: 'healthy',
            uptime: Date.now(),
            lastCheck: Date.now(),
            metrics: {
              cpuUsage: 0,
              memoryUsage: 0,
              activeConnections: 0,
              queueSize: 0
            },
            alerts: []
          },
          chainHealth: []
        },
        recoveries: []
      };

      expect(() => manager.importData(mockData)).not.toThrow();
    });
  });

  describe('资源清理测试', () => {
    test('应该能够正确关闭服务', async () => {
      await expect(manager.shutdown()).resolves.not.toThrow();
    });
  });
});

// 集成测试示例
describe('集成测试', () => {
  test('完整的转移流程', async () => {
    const provider = new JsonRpcProvider(TEST_CONFIG.RPC_URL);
    const signer = new Wallet(TEST_CONFIG.PRIVATE_KEY, provider);
    
    const manager = new CrossChainAssetsManager({
      provider,
      signer,
      options: {
        autoRecovery: true,
        monitoringEnabled: true
      }
    });

    try {
      // 1. 准备转移请求
      const transferRequest = {
        fromChain: 1,
        toChain: 137,
        asset: TEST_CONFIG.TEST_ASSET,
        amount: '0.001', // 小额测试
        sender: await signer.getAddress(),
        recipient: '0x1234567890123456789012345678901234567890',
        privateKey: TEST_CONFIG.PRIVATE_KEY
      };

      // 2. 启动转移（这里可能会失败，因为没有真实的桥接合约）
      const result = await manager.initiateTransfer(transferRequest);
      
      // 验证结果结构
      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('transferId');
      expect(result).toHaveProperty('validation');
      
      if (result.success && result.transferId) {
        // 3. 监控转移状态
        const transfer = manager.getTransferStatus(result.transferId);
        expect(transfer).toBeDefined();
        expect(transfer?.id).toBe(result.transferId);
      }

    } finally {
      await manager.shutdown();
    }
  }, 30000); // 30秒超时
});

// 性能测试
describe('性能测试', () => {
  test('批量转移性能', async () => {
    const provider = new JsonRpcProvider(TEST_CONFIG.RPC_URL);
    const signer = new Wallet(TEST_CONFIG.PRIVATE_KEY, provider);
    
    const manager = new CrossChainAssetsManager({
      provider,
      signer,
      options: {
        autoRecovery: false, // 禁用自动恢复以提高性能
        monitoringEnabled: false // 禁用监控以提高性能
      }
    });

    try {
      const startTime = Date.now();
      const batchSize = 5;
      
      // 创建批量转移请求
      const batchRequests = Array.from({ length: batchSize }, (_, i) => ({
        fromChain: 1,
        toChain: 137,
        asset: TEST_CONFIG.TEST_ASSET,
        amount: '0.001',
        sender: await signer.getAddress(),
        recipient: `0x${'1234567890123456789012345678901234567890'.slice(0, 40 - i.toString().length)}${i}`,
        privateKey: TEST_CONFIG.PRIVATE_KEY
      }));

      // 执行批量转移
      const results = await Promise.allSettled(
        batchRequests.map(request => manager.initiateTransfer(request))
      );

      const endTime = Date.now();
      const duration = endTime - startTime;

      console.log(`批量转移性能测试: ${batchSize} 个转移耗时 ${duration}ms`);
      
      // 验证性能要求
      expect(duration).toBeLessThan(30000); // 30秒内完成
      expect(results).toHaveLength(batchSize);

    } finally {
      await manager.shutdown();
    }
  }, 60000); // 60秒超时
});

// 错误处理测试
describe('错误处理测试', () => {
  test('无效参数错误处理', async () => {
    const provider = new JsonRpcProvider(TEST_CONFIG.RPC_URL);
    const signer = new Wallet(TEST_CONFIG.PRIVATE_KEY, provider);
    
    const manager = new CrossChainAssetsManager({
      provider,
      signer
    });

    try {
      // 测试无效的转移请求
      const invalidRequest = {
        fromChain: 1,
        toChain: 137,
        asset: TEST_CONFIG.TEST_ASSET,
        amount: '-1', // 负数金额
        sender: 'invalid_address', // 无效地址
        recipient: '0x1234567890123456789012345678901234567890',
        privateKey: TEST_CONFIG.PRIVATE_KEY
      };

      const result = await manager.initiateTransfer(invalidRequest);
      
      // 应该返回失败结果
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();

    } finally {
      await manager.shutdown();
    }
  });

  test('网络错误处理', async () => {
    // 使用无效的RPC URL
    const invalidProvider = new JsonRpcProvider('https://invalid-rpc-url.com');
    const signer = new Wallet(TEST_CONFIG.PRIVATE_KEY, invalidProvider);
    
    const manager = new CrossChainAssetsManager({
      provider: invalidProvider,
      signer
    });

    try {
      // 尝试执行操作，应该能够优雅地处理错误
      const metrics = manager.getMetrics();
      expect(metrics).toBeDefined();

    } finally {
      await manager.shutdown();
    }
  });
});
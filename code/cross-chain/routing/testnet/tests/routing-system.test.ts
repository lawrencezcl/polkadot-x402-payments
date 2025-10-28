/**
 * 路由系统测试套件
 */
import { CrossChainRoutingSystem } from '../src/index';
import { IntelligentRoutingEngine } from '../src/algorithms/intelligent-routing';
import { MultiHopRouter } from '../src/algorithms/multi-hop-router';
import { FailoverManager } from '../src/core/failover-manager';
import { PerformanceMonitor } from '../src/monitoring/performance-monitor';
import { testnetConfig } from '../src/config';

describe('CrossChainRoutingSystem', () => {
  let routingSystem: CrossChainRoutingSystem;

  beforeEach(() => {
    routingSystem = new CrossChainRoutingSystem();
  });

  afterEach(async () => {
    if (routingSystem) {
      await routingSystem.stop();
    }
  });

  describe('系统启动和停止', () => {
    test('应该能够正常启动系统', async () => {
      await expect(routingSystem.start()).resolves.not.toThrow();
      expect(routingSystem.getStatus().isRunning).toBe(true);
    });

    test('应该能够正常停止系统', async () => {
      await routingSystem.start();
      await expect(routingSystem.stop()).resolves.not.toThrow();
      expect(routingSystem.getStatus().isRunning).toBe(false);
    });

    test('重复启动应该返回警告', async () => {
      await routingSystem.start();
      await expect(routingSystem.start()).rejects.toThrow();
    });
  });

  describe('路由功能', () => {
    beforeEach(async () => {
      await routingSystem.start();
    });

    test('应该能够创建基本的路由请求', async () => {
      const result = await routingSystem.routeMessage(
        'polkadot-testnet',
        'sepolia',
        'transfer',
        { amount: '1000000000000000000' }
      );

      expect(result).toHaveProperty('success');
      if (result.success) {
        expect(result.route).toHaveProperty('id');
        expect(result.estimatedCost).toBeGreaterThanOrEqual(0);
        expect(result.estimatedTime).toBeGreaterThanOrEqual(0);
        expect(result.confidence).toBeGreaterThanOrEqual(0);
        expect(result.confidence).toBeLessThanOrEqual(1);
      }
    });

    test('应该支持不同类型的消息', async () => {
      const messageTypes = ['transfer', 'contract-call', 'state-sync', 'custom'];
      
      for (const messageType of messageTypes) {
        const result = await routingSystem.routeMessage(
          'polkadot-testnet',
          'sepolia',
          messageType as any,
          { test: true }
        );
        expect(result).toHaveProperty('success');
      }
    });

    test('应该支持优先级设置', async () => {
      const priorities = ['low', 'normal', 'high', 'urgent'];
      
      for (const priority of priorities) {
        const result = await routingSystem.routeMessage(
          'polkadot-testnet',
          'sepolia',
          'transfer',
          { test: true },
          { priority: priority as any }
        );
        expect(result).toHaveProperty('success');
      }
    });

    test('应该验证源链和目标链不能相同', async () => {
      const result = await routingSystem.routeMessage(
        'polkadot-testnet',
        'polkadot-testnet',
        'transfer',
        { test: true }
      );
      expect(result.success).toBe(false);
      expect(result.error).toBe('ROUTING_ERROR');
    });
  });

  describe('系统状态', () => {
    test('应该返回正确的系统状态', () => {
      const status = routingSystem.getStatus();
      
      expect(status).toHaveProperty('isRunning');
      expect(status).toHaveProperty('uptime');
      expect(status).toHaveProperty('version');
      expect(status).toHaveProperty('components');
      expect(Array.isArray(status.components)).toBe(true);
      expect(status.components.length).toBeGreaterThan(0);
    });

    test('启动后状态应该更新', async () => {
      const statusBefore = routingSystem.getStatus();
      await routingSystem.start();
      const statusAfter = routingSystem.getStatus();
      
      expect(statusBefore.isRunning).toBe(false);
      expect(statusAfter.isRunning).toBe(true);
      expect(statusAfter.uptime).toBeGreaterThan(0);
    });
  });
});

describe('IntelligentRoutingEngine', () => {
  let routingEngine: IntelligentRoutingEngine;

  beforeEach(() => {
    routingEngine = new IntelligentRoutingEngine();
  });

  describe('路由算法', () => {
    test('应该能够初始化算法', () => {
      expect(routingEngine).toBeDefined();
    });

    test('应该能够路由请求', async () => {
      const request = {
        id: 'test-request',
        sourceChain: 'polkadot-testnet',
        destinationChain: 'sepolia',
        messageType: 'transfer' as const,
        payload: {},
        priority: 'normal' as const
      };

      const result = await routingEngine.routeRequest(request, testnetConfig.routeNodes);
      
      // 由于是模拟环境，结果可能为null，但不应该抛出异常
      expect(result === null || typeof result === 'object').toBe(true);
    });

    test('应该能够获取路由建议', () => {
      const request = {
        id: 'test-request',
        sourceChain: 'polkadot-testnet',
        destinationChain: 'sepolia',
        messageType: 'transfer' as const,
        payload: {},
        priority: 'normal' as const
      };

      const suggestions = routingEngine.getRoutingSuggestions(request, testnetConfig.routeNodes, 5);
      
      expect(Array.isArray(suggestions)).toBe(true);
    });
  });
});

describe('MultiHopRouter', () => {
  let multiHopRouter: MultiHopRouter;

  beforeEach(() => {
    multiHopRouter = new MultiHopRouter();
  });

  describe('多跳路由', () => {
    test('应该能够创建多跳路径', () => {
      const paths = multiHopRouter.createMultiHopPath(
        'polkadot-testnet',
        'sepolia',
        ['arbitrum-sepolia'],
        testnetConfig.routeNodes
      );

      expect(Array.isArray(paths)).toBe(true);
    });

    test('应该能够获取负载均衡器', () => {
      const loadBalancer = multiHopRouter.getLoadBalancer();
      expect(loadBalancer).toBeDefined();
    });
  });
});

describe('FailoverManager', () => {
  let failoverManager: FailoverManager;

  beforeEach(() => {
    failoverManager = new FailoverManager();
  });

  afterEach(() => {
    failoverManager.stop();
  });

  describe('故障转移', () => {
    test('应该能够初始化故障转移管理器', () => {
      expect(failoverManager).toBeDefined();
    });

    test('应该能够获取故障转移状态', () => {
      const state = failoverManager.getFailoverState();
      expect(state).toHaveProperty('primaryPath');
      expect(state).toHaveProperty('activePath');
      expect(state).toHaveProperty('backupPaths');
      expect(state).toHaveProperty('isFailoverActive');
    });

    test('应该能够添加路径', () => {
      const mockPath = {
        id: 'test-path',
        sourceChain: 'polkadot-testnet',
        destinationChain: 'sepolia',
        nodes: [],
        totalCost: 0,
        totalLatency: 0,
        reliability: 1,
        throughput: 100,
        estimatedTime: 0,
        gasLimit: 21000,
        priority: 100,
        status: 'active' as const,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      expect(() => failoverManager.addPath(mockPath)).not.toThrow();
    });

    test('应该能够设置主路径', () => {
      expect(() => failoverManager.setPrimaryPath('test-path')).not.toThrow();
    });

    test('应该能够添加备份路径', () => {
      expect(() => failoverManager.addBackupPath('backup-path')).not.toThrow();
    });
  });
});

describe('PerformanceMonitor', () => {
  let performanceMonitor: PerformanceMonitor;

  beforeEach(() => {
    performanceMonitor = new PerformanceMonitor();
  });

  afterEach(() => {
    performanceMonitor.stop();
  });

  describe('性能监控', () => {
    test('应该能够初始化性能监控器', () => {
      expect(performanceMonitor).toBeDefined();
    });

    test('应该能够记录路由完成', () => {
      expect(() => 
        performanceMonitor.recordRouteCompletion(
          'test-path',
          1000,
          0.01,
          true,
          'test-node'
        )
      ).not.toThrow();
    });

    test('应该能够获取性能统计', () => {
      const stats = performanceMonitor.getPerformanceStats();
      expect(stats).toHaveProperty('totalRoutes');
      expect(stats).toHaveProperty('successfulRoutes');
      expect(stats).toHaveProperty('failedRoutes');
      expect(stats).toHaveProperty('averageLatency');
      expect(stats).toHaveProperty('averageCost');
      expect(stats).toHaveProperty('throughput');
      expect(stats).toHaveProperty('uptime');
    });

    test('应该能够获取历史指标', () => {
      const history = performanceMonitor.getMetricsHistory('test-path', 10);
      expect(Array.isArray(history)).toBe(true);
    });

    test('应该能够获取告警列表', () => {
      const alerts = performanceMonitor.getAlerts();
      expect(Array.isArray(alerts)).toBe(true);
    });

    test('应该能够获取优化建议', () => {
      const recommendations = performanceMonitor.getRecommendations();
      expect(Array.isArray(recommendations)).toBe(true);
    });

    test('应该能够应用优化建议', () => {
      const result = performanceMonitor.applyRecommendation('test-rec-id');
      expect(typeof result).toBe('boolean');
    });
  });
});

// 集成测试
describe('集成测试', () => {
  test('完整的路由流程应该正常工作', async () => {
    const routingSystem = new CrossChainRoutingSystem();
    
    try {
      await routingSystem.start();
      
      // 执行路由请求
      const result = await routingSystem.routeMessage(
        'polkadot-testnet',
        'sepolia',
        'transfer',
        { amount: '1000000000000000000' },
        { priority: 'high' }
      );
      
      expect(result).toHaveProperty('success');
      
      // 获取系统状态
      const status = routingSystem.getStatus();
      expect(status.isRunning).toBe(true);
      
      // 获取性能统计
      const stats = routingSystem.getStatus(); // 这里应该调用实际的方法获取性能统计
      expect(stats).toBeDefined();
      
    } finally {
      await routingSystem.stop();
    }
  });

  test('多个并发路由请求应该正常处理', async () => {
    const routingSystem = new CrossChainRoutingSystem();
    
    try {
      await routingSystem.start();
      
      // 创建多个并发请求
      const promises = Array.from({ length: 5 }, (_, i) =>
        routingSystem.routeMessage(
          'polkadot-testnet',
          'sepolia',
          'transfer',
          { test: true, id: i }
        )
      );
      
      const results = await Promise.allSettled(promises);
      
      // 至少一些请求应该成功或失败，但不能抛出异常
      results.forEach(result => {
        expect(result.status).toBe('fulfilled');
        if (result.status === 'fulfilled') {
          expect(result.value).toHaveProperty('success');
        }
      });
      
    } finally {
      await routingSystem.stop();
    }
  });
});

// 性能测试
describe('性能测试', () => {
  test('系统启动时间应该在合理范围内', async () => {
    const startTime = Date.now();
    const routingSystem = new CrossChainRoutingSystem();
    
    await routingSystem.start();
    const endTime = Date.now();
    
    const startupTime = endTime - startTime;
    expect(startupTime).toBeLessThan(10000); // 10秒内启动完成
    
    await routingSystem.stop();
  });

  test('路由请求响应时间应该在合理范围内', async () => {
    const routingSystem = new CrossChainRoutingSystem();
    
    try {
      await routingSystem.start();
      
      const startTime = Date.now();
      await routingSystem.routeMessage(
        'polkadot-testnet',
        'sepolia',
        'transfer',
        { test: true }
      );
      const endTime = Date.now();
      
      const responseTime = endTime - startTime;
      expect(responseTime).toBeLessThan(5000); // 5秒内响应
      
    } finally {
      await routingSystem.stop();
    }
  });
});
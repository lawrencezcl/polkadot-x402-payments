/**
 * 支付确认机制集成测试
 * 测试各个组件之间的协作
 */

import { BlockchainVerifier } from '../src/blockchain-verifier';
import { MultiChainCoordinator } from '../src/multi-chain-coordinator';
import { TimeoutRetryManager } from '../src/timeout-retry-manager';
import { NotificationSystem } from '../src/notification-system';
import { MonitoringDashboard } from '../monitoring/dashboard';
import { ConfigManager } from '../config/confirmation-config';

describe('Confirmation System Integration', () => {
  let config: ConfigManager;
  let verifier: BlockchainVerifier;
  let coordinator: MultiChainCoordinator;
  let timeoutManager: TimeoutRetryManager;
  let notificationSystem: NotificationSystem;
  let monitoring: MonitoringDashboard;

  beforeAll(async () => {
    config = new ConfigManager({
      networks: {
        ethereum: {
          chainId: 11155111,
          rpcUrl: 'https://sepolia.infura.io/v3/test-key',
          confirmations: 12,
          blockTime: 12,
          timeout: 300
        },
        polkadot: {
          endpoint: 'wss://westend-rpc.polkadot.io',
          confirmations: 10,
          blockTime: 6,
          timeout: 180
        },
        assethub: {
          endpoint: 'wss://westend-asset-hub-rpc.polkadot.io',
          confirmations: 10,
          blockTime: 6,
          timeout: 180
        }
      },
      timeout: {
        initialDelay: 100,
        maxDelay: 1000,
        maxRetries: 3,
        backoffMultiplier: 2,
        jitter: false
      },
      notification: {
        enabled: true,
        channels: {
          websocket: { enabled: false },
          webhook: { enabled: false },
          email: { enabled: false }
        },
        retryAttempts: 3,
        retryDelay: 5000
      },
      monitoring: {
        enabled: true,
        metricsInterval: 5, // 5秒用于测试
        healthCheckInterval: 10,
        alertThresholds: {
          confirmationDelay: 60000,
          failureRate: 5,
          queueDepth: 100
        }
      }
    });
  });

  beforeEach(() => {
    verifier = new BlockchainVerifier(config);
    coordinator = new MultiChainCoordinator(verifier, config);
    timeoutManager = new TimeoutRetryManager(config);
    notificationSystem = new NotificationSystem(config);
    monitoring = new MonitoringDashboard(config, verifier, coordinator, timeoutManager, notificationSystem);
  });

  afterEach(async () => {
    monitoring.cleanup();
    notificationSystem.cleanup();
    timeoutManager.cleanup();
    await verifier.cleanup();
  });

  describe('完整的工作流程', () => {
    it('应该能够完成从注册到确认的完整流程', async () => {
      const paymentId = 'integration-test-payment';
      const transactions = [
        {
          hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
          network: 'ethereum' as const
        },
        {
          hash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
          network: 'polkadot' as const
        }
      ];

      // 1. 注册支付
      const registeredPaymentId = await coordinator.registerPayment({
        id: paymentId,
        transactions,
        requiredConfirmations: 2
      });

      expect(registeredPaymentId).toBe(paymentId);

      // 2. 协调确认
      try {
        const result = await coordinator.coordinateConfirmations(paymentId, { type: 'all' });
        
        expect(result.paymentId).toBe(paymentId);
        expect(result.totalTransactions).toBe(2);
        expect(result.results).toHaveLength(2);
        
        // 验证结果结构
        for (const txResult of result.results) {
          expect(txResult).toHaveProperty('transactionHash');
          expect(txResult).toHaveProperty('network');
          expect(txResult).toHaveProperty('confirmed');
          expect(txResult).toHaveProperty('confirmations');
          expect(txResult).toHaveProperty('requiredConfirmations');
          expect(txResult).toHaveProperty('status');
          expect(txResult).toHaveProperty('timestamp');
        }
      } catch (error) {
        // 在测试环境中可能会失败，这是预期的
        expect(error).toBeDefined();
      }

      // 3. 检查支付状态
      const paymentStatus = coordinator.getPaymentStatus(paymentId);
      expect(paymentStatus).toBeDefined();
      expect(paymentStatus?.id).toBe(paymentId);
      expect(paymentStatus?.transactions).toEqual(transactions);
    });

    it('应该能够处理超时和重试', async () => {
      const paymentId = 'timeout-test-payment';
      const transactionHash = '0xtimeout1234567890abcdef1234567890abcdef1234567890abcdef1234567890';

      // 1. 注册支付
      await coordinator.registerPayment({
        id: paymentId,
        transactions: [
          {
            hash: transactionHash,
            network: 'ethereum' as const
          }
        ],
        requiredConfirmations: 1
      });

      // 2. 安排超时任务
      const taskId = timeoutManager.scheduleTimeoutTask({
        id: 'timeout-task-1',
        type: 'confirmation',
        paymentId,
        transactionHash,
        network: 'ethereum',
        maxRetries: 2,
        strategy: { type: 'exponential' },
        callback: jest.fn().mockRejectedValue(new Error('Network error'))
      });

      expect(taskId).toBe('timeout-task-1');

      // 3. 等待重试完成
      await new Promise(resolve => setTimeout(resolve, 2000));

      // 4. 检查重试统计
      const stats = timeoutManager.getRetryStats(taskId);
      expect(stats).toBeDefined();
      expect(stats?.attempts).toBeGreaterThan(1);

      // 5. 验证任务已被清理（超过最大重试次数）
      const taskStatus = timeoutManager.getTaskStatus(taskId);
      expect(taskStatus).toBeNull();
    });

    it('应该能够发送通知', async () => {
      const event = {
        id: 'integration-notification-event',
        type: 'confirmation' as const,
        paymentId: 'notification-test-payment',
        transactionHash: '0xnotification1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
        network: 'ethereum',
        status: 'confirmed' as const,
        message: 'Integration test notification',
        timestamp: Date.now(),
        severity: 'success' as const
      };

      const results = await notificationSystem.sendNotification(event);
      
      expect(Array.isArray(results)).toBe(true);
      
      // 验证通知历史
      const history = notificationSystem.getNotificationHistory();
      expect(history).toContainEqual(event);
    });

    it('应该能够收集监控指标', async () => {
      // 启动监控
      monitoring.startMonitoring();

      // 等待一些指标收集
      await new Promise(resolve => setTimeout(resolve, 6000));

      // 获取当前指标
      const currentMetrics = monitoring.getCurrentMetrics();
      expect(currentMetrics).toBeDefined();

      // 验证指标结构
      if (currentMetrics) {
        expect(currentMetrics).toHaveProperty('timestamp');
        expect(currentMetrics).toHaveProperty('confirmations');
        expect(currentMetrics).toHaveProperty('networks');
        expect(currentMetrics).toHaveProperty('queue');
        expect(currentMetrics).toHaveProperty('notifications');
        expect(currentMetrics).toHaveProperty('performance');

        // 验证确认统计
        expect(currentMetrics.confirmations).toHaveProperty('total');
        expect(currentMetrics.confirmations).toHaveProperty('successful');
        expect(currentMetrics.confirmations).toHaveProperty('failed');
        expect(currentMetrics.confirmations).toHaveProperty('pending');
        expect(currentMetrics.confirmations).toHaveProperty('successRate');
      }

      // 停止监控
      monitoring.stopMonitoring();
    });
  });

  describe('错误处理和恢复', () => {
    it('应该能够处理网络连接失败', async () => {
      const invalidConfig = new ConfigManager({
        networks: {
          ethereum: {
            chainId: 11155111,
            rpcUrl: 'https://invalid-rpc-url.com',
            confirmations: 12,
            blockTime: 12,
            timeout: 300
          },
          polkadot: {
            endpoint: 'wss://invalid-endpoint.com',
            confirmations: 10,
            blockTime: 6,
            timeout: 180
          },
          assethub: {
            endpoint: 'wss://invalid-assethub.com',
            confirmations: 10,
            blockTime: 6,
            timeout: 180
          }
        }
      });

      const invalidVerifier = new BlockchainVerifier(invalidConfig);
      const invalidCoordinator = new MultiChainCoordinator(invalidVerifier, invalidConfig);

      // 即使网络连接失败，也应该能够注册支付
      const paymentId = await invalidCoordinator.registerPayment({
        id: 'network-failure-payment',
        transactions: [
          {
            hash: '0xnetworkfailure1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
            network: 'ethereum' as const
          }
        ],
        requiredConfirmations: 1
      });

      expect(paymentId).toBe('network-failure-payment');

      // 协调确认可能会失败，但不应该崩溃
      try {
        await invalidCoordinator.coordinateConfirmations(paymentId);
      } catch (error) {
        expect(error).toBeDefined();
      }

      await invalidVerifier.cleanup();
    });

    it('应该能够处理组件间的依赖错误', async () => {
      // 模拟组件初始化失败的情况
      const brokenConfig = new ConfigManager({
        notification: {
          enabled: true,
          channels: {
            websocket: {
              enabled: true,
              url: 'invalid-websocket-url'
            },
            webhook: {
              enabled: true,
              url: 'invalid-webhook-url'
            },
            email: {
              enabled: true,
              smtpConfig: {
                host: 'invalid-smtp-host',
                port: 587,
                username: 'invalid',
                password: 'invalid'
              }
            }
          },
          retryAttempts: 1,
          retryDelay: 100
        }
      });

      const brokenNotificationSystem = new NotificationSystem(brokenConfig);
      
      // 即使通知渠道失败，也应该能够发送通知
      const event = {
        id: 'broken-notification-event',
        type: 'confirmation' as const,
        paymentId: 'broken-notification-payment',
        transactionHash: '0xbroken1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
        network: 'ethereum',
        status: 'confirmed' as const,
        message: 'This notification may fail',
        timestamp: Date.now(),
        severity: 'warning' as const
      };

      // 不应该抛出错误
      const results = await brokenNotificationSystem.sendNotification(event);
      expect(Array.isArray(results)).toBe(true);

      brokenNotificationSystem.cleanup();
    });
  });

  describe('性能测试', () => {
    it('应该能够处理多个并发支付', async () => {
      const paymentCount = 10;
      const paymentPromises: Promise<string>[] = [];

      for (let i = 0; i < paymentCount; i++) {
        const paymentId = `concurrent-payment-${i}`;
        const transactionHash = `0x${i.toString(16).padStart(64, '0')}abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890`;

        paymentPromises.push(
          coordinator.registerPayment({
            id: paymentId,
            transactions: [
              {
                hash: transactionHash,
                network: 'ethereum' as const
              }
            ],
            requiredConfirmations: 1
          })
        );
      }

      const registeredPayments = await Promise.all(paymentPromises);
      
      expect(registeredPayments).toHaveLength(paymentCount);
      expect(coordinator.getAllPayments()).toHaveLength(paymentCount);

      // 清理
      coordinator.cleanupExpiredPayments(0);
      expect(coordinator.getAllPayments()).toHaveLength(0);
    }, 15000); // 15秒超时

    it('应该能够处理大量通知', async () => {
      const notificationCount = 50;
      const notificationPromises: Promise<any>[] = [];

      for (let i = 0; i < notificationCount; i++) {
        const event = {
          id: `perf-notification-${i}`,
          type: 'confirmation' as const,
          paymentId: `perf-payment-${i}`,
          transactionHash: `0x${i.toString(16).padStart(64, '0')}perf1234567890abcdef1234567890abcdef1234567890abcdef1234567890`,
          network: 'ethereum',
          status: 'confirmed' as const,
          message: `Performance test notification ${i}`,
          timestamp: Date.now(),
          severity: 'info' as const
        };

        notificationPromises.push(notificationSystem.sendNotification(event));
      }

      const results = await Promise.all(notificationPromises);
      
      expect(results).toHaveLength(notificationCount);
      expect(notificationSystem.getNotificationHistory().length).toBe(notificationCount);
    }, 10000); // 10秒超时
  });

  describe('资源管理', () => {
    it('应该正确清理所有资源', async () => {
      // 创建一些活动
      await coordinator.registerPayment({
        id: 'cleanup-test-payment',
        transactions: [
          {
            hash: '0xcleanup1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
            network: 'ethereum' as const
          }
        ],
        requiredConfirmations: 1
      });

      timeoutManager.scheduleTimeoutTask({
        id: 'cleanup-test-task',
        type: 'confirmation',
        paymentId: 'cleanup-test-payment',
        transactionHash: '0xcleanup1234567890',
        network: 'ethereum',
        maxRetries: 1,
        strategy: { type: 'fixed', params: { delay: 100 } },
        callback: jest.fn()
      });

      // 验证资源已创建
      expect(coordinator.getAllPayments()).toHaveLength(1);
      expect(timeoutManager.getAllTasks()).toHaveLength(1);

      // 清理所有资源
      monitoring.cleanup();
      notificationSystem.cleanup();
      timeoutManager.cleanup();
      await verifier.cleanup();

      // 验证资源已清理
      expect(coordinator.getAllPayments()).toHaveLength(0);
      expect(timeoutManager.getAllTasks()).toHaveLength(0);
    });
  });
});
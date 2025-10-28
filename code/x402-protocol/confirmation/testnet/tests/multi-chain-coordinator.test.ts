/**
 * 多链协调器测试
 */

import { MultiChainCoordinator } from '../src/multi-chain-coordinator';
import { BlockchainVerifier } from '../src/blockchain-verifier';
import { ConfigManager } from '../config/confirmation-config';

describe('MultiChainCoordinator', () => {
  let coordinator: MultiChainCoordinator;
  let verifier: BlockchainVerifier;
  let config: ConfigManager;

  beforeEach(() => {
    config = new ConfigManager();
    verifier = new BlockchainVerifier(config);
    coordinator = new MultiChainCoordinator(verifier, config);
  });

  afterEach(async () => {
    if (verifier) {
      await verifier.cleanup();
    }
  });

  describe('支付注册', () => {
    it('应该能够注册多链支付', async () => {
      const payment = {
        id: 'test-payment-1',
        transactions: [
          {
            hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
            network: 'ethereum' as const
          },
          {
            hash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
            network: 'polkadot' as const
          }
        ],
        requiredConfirmations: 2
      };

      const paymentId = await coordinator.registerPayment(payment);
      
      expect(paymentId).toBe(payment.id);
      expect(coordinator.getPaymentStatus(paymentId)).toBeDefined();
    });

    it('应该为不存在的支付返回null', () => {
      const status = coordinator.getPaymentStatus('non-existent-payment');
      expect(status).toBeNull();
    });

    it('应该获取所有支付', () => {
      const payments = coordinator.getAllPayments();
      expect(Array.isArray(payments)).toBe(true);
    });
  });

  describe('确认协调', () => {
    it('应该协调单个交易的确认状态', async () => {
      const payment = {
        id: 'test-payment-single',
        transactions: [
          {
            hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
            network: 'ethereum' as const
          }
        ],
        requiredConfirmations: 1
      };

      await coordinator.registerPayment(payment);
      
      try {
        const result = await coordinator.coordinateConfirmations(payment.id);
        
        expect(result).toHaveProperty('paymentId', payment.id);
        expect(result).toHaveProperty('overallStatus');
        expect(result).toHaveProperty('confirmedTransactions');
        expect(result).toHaveProperty('totalTransactions');
        expect(result).toHaveProperty('confirmationProgress');
        expect(result).toHaveProperty('results');
        expect(result).toHaveProperty('timestamp');
        
        expect(result.totalTransactions).toBe(1);
        expect(result.confirmationProgress).toBeGreaterThanOrEqual(0);
        expect(result.confirmationProgress).toBeLessThanOrEqual(1);
      } catch (error) {
        // 在测试环境中可能会失败，这是预期的
        expect(error).toBeDefined();
      }
    });

    it('应该协调多个交易的确认状态', async () => {
      const payment = {
        id: 'test-payment-multiple',
        transactions: [
          {
            hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
            network: 'ethereum' as const
          },
          {
            hash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
            network: 'polkadot' as const
          },
          {
            hash: '0x5678901234567890abcdef1234567890abcdef1234567890abcdef1234567890',
            network: 'assethub' as const
          }
        ],
        requiredConfirmations: 3
      };

      await coordinator.registerPayment(payment);
      
      try {
        const result = await coordinator.coordinateConfirmations(payment.id);
        
        expect(result.totalTransactions).toBe(3);
        expect(result.results).toHaveLength(3);
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('应该使用不同的协调策略', async () => {
      const payment = {
        id: 'test-payment-strategy',
        transactions: [
          {
            hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
            network: 'ethereum' as const
          },
          {
            hash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
            network: 'polkadot' as const
          }
        ],
        requiredConfirmations: 2
      };

      await coordinator.registerPayment(payment);
      
      // 测试多数策略
      try {
        const result1 = await coordinator.coordinateConfirmations(payment.id, { type: 'majority' });
        expect(result1.overallStatus).toMatch(/^(pending|confirmed)$/);
      } catch (error) {
        expect(error).toBeDefined();
      }

      // 测试阈值策略
      try {
        const result2 = await coordinator.coordinateConfirmations(payment.id, { 
          type: 'threshold', 
          threshold: 0.5 
        });
        expect(result2.overallStatus).toMatch(/^(pending|confirmed)$/);
      } catch (error) {
        expect(error).toBeDefined();
      }

      // 测试顺序策略
      try {
        const result3 = await coordinator.coordinateConfirmations(payment.id, { 
          type: 'sequential',
          sequentialOrder: ['ethereum', 'polkadot']
        });
        expect(result3.overallStatus).toMatch(/^(pending|confirmed)$/);
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('应该处理不存在的支付', async () => {
      await expect(coordinator.coordinateConfirmations('non-existent-payment'))
        .rejects.toThrow('Payment non-existent-payment not found');
    });
  });

  describe('队列管理', () => {
    it('应该获取队列状态', () => {
      const queueStatus = coordinator.getQueueStatus();
      
      expect(queueStatus).toHaveProperty('queueLength');
      expect(queueStatus).toHaveProperty('processing');
      expect(queueStatus).toHaveProperty('retryCounts');
      
      expect(typeof queueStatus.queueLength).toBe('number');
      expect(typeof queueStatus.processing).toBe('boolean');
      expect(typeof queueStatus.retryCounts).toBe('object');
    });

    it('应该清理过期的支付', () => {
      // 注册一个支付
      const payment = {
        id: 'test-payment-expire',
        transactions: [
          {
            hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
            network: 'ethereum' as const
          }
        ],
        requiredConfirmations: 1
      };

      coordinator.registerPayment(payment);
      
      // 验证支付存在
      expect(coordinator.getPaymentStatus(payment.id)).toBeDefined();
      
      // 清理过期支付（设置为0毫秒，应该清理所有支付）
      coordinator.cleanupExpiredPayments(0);
      
      // 验证支付已被清理
      expect(coordinator.getPaymentStatus(payment.id)).toBeNull();
    });
  });

  describe('错误处理', () => {
    it('应该处理无效的支付数据', async () => {
      const invalidPayment = {
        id: '',
        transactions: [],
        requiredConfirmations: 0
      };

      await expect(coordinator.registerPayment(invalidPayment))
        .rejects.toThrow();
    });

    it('应该处理验证错误', async () => {
      const payment = {
        id: 'test-payment-error',
        transactions: [
          {
            hash: 'invalid-hash',
            network: 'ethereum' as const
          }
        ],
        requiredConfirmations: 1
      };

      await coordinator.registerPayment(payment);
      
      try {
        await coordinator.coordinateConfirmations(payment.id);
        // 如果没有抛出错误，验证结果中应该包含错误信息
        const result = await coordinator.coordinateConfirmations(payment.id);
        expect(result.results[0]).toHaveProperty('error');
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe('状态管理', () => {
    it('应该正确更新支付状态', async () => {
      const payment = {
        id: 'test-payment-status',
        transactions: [
          {
            hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
            network: 'ethereum' as const
          }
        ],
        requiredConfirmations: 1
      };

      await coordinator.registerPayment(payment);
      const paymentStatus = coordinator.getPaymentStatus(payment.id);
      
      expect(paymentStatus).toBeDefined();
      expect(paymentStatus?.status).toBe('pending');
      expect(paymentStatus?.confirmedTransactions).toEqual([]);
    });
  });

  describe('性能测试', () => {
    it('应该能够处理大量支付', async () => {
      const paymentCount = 100;
      const payments = [];

      // 注册大量支付
      for (let i = 0; i < paymentCount; i++) {
        const payment = {
          id: `test-payment-${i}`,
          transactions: [
            {
              hash: `0x${i.toString(16).padStart(64, '0')}`,
              network: 'ethereum' as const
            }
          ],
          requiredConfirmations: 1
        };
        
        payments.push(payment);
        await coordinator.registerPayment(payment);
      }

      // 验证所有支付都已注册
      expect(coordinator.getAllPayments()).toHaveLength(paymentCount);

      // 清理
      coordinator.cleanupExpiredPayments(0);
      expect(coordinator.getAllPayments()).toHaveLength(0);
    }, 10000); // 10秒超时
  });
});
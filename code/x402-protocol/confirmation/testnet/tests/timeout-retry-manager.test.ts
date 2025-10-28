/**
 * 超时重试管理器测试
 */

import { TimeoutRetryManager } from '../src/timeout-retry-manager';
import { ConfigManager } from '../config/confirmation-config';

describe('TimeoutRetryManager', () => {
  let manager: TimeoutRetryManager;
  let config: ConfigManager;

  beforeEach(() => {
    config = new ConfigManager({
      timeout: {
        initialDelay: 100,
        maxDelay: 1000,
        maxRetries: 3,
        backoffMultiplier: 2,
        jitter: false
      }
    });
    manager = new TimeoutRetryManager(config);
  });

  afterEach(() => {
    manager.cleanup();
  });

  describe('任务调度', () => {
    it('应该能够安排超时任务', () => {
      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-1',
        type: 'confirmation',
        paymentId: 'payment-1',
        transactionHash: '0x1234567890abcdef',
        network: 'ethereum',
        maxRetries: 3,
        strategy: { type: 'fixed', params: { delay: 100 } },
        callback: jest.fn()
      });

      expect(taskId).toBe('test-task-1');
      expect(manager.getTaskStatus(taskId)).toBeDefined();
    });

    it('应该能够获取任务状态', () => {
      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-2',
        type: 'verification',
        paymentId: 'payment-2',
        transactionHash: '0xabcdef1234567890',
        network: 'polkadot',
        maxRetries: 2,
        strategy: { type: 'exponential' },
        callback: jest.fn()
      });

      const status = manager.getTaskStatus(taskId);
      expect(status).toBeDefined();
      expect(status?.id).toBe(taskId);
      expect(status?.retryCount).toBe(0);
    });

    it('应该能够取消任务', () => {
      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-3',
        type: 'notification',
        paymentId: 'payment-3',
        transactionHash: '0x5678901234567890',
        network: 'assethub',
        maxRetries: 1,
        strategy: { type: 'fixed', params: { delay: 50 } },
        callback: jest.fn()
      });

      expect(manager.getTaskStatus(taskId)).toBeDefined();
      
      const cancelled = manager.cancelTimeoutTask(taskId);
      expect(cancelled).toBe(true);
      expect(manager.getTaskStatus(taskId)).toBeNull();
    });

    it('应该返回取消不存在任务的结果', () => {
      const cancelled = manager.cancelTimeoutTask('non-existent-task');
      expect(cancelled).toBe(false);
    });
  });

  describe('重试策略', () => {
    it('应该使用固定延迟策略', (done) => {
      let callCount = 0;
      const callback = jest.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          throw new Error('First attempt fails');
        }
        // 第二次应该成功
        done();
      });

      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-fixed',
        type: 'confirmation',
        paymentId: 'payment-fixed',
        transactionHash: '0xfixed1234567890',
        network: 'ethereum',
        maxRetries: 2,
        strategy: { type: 'fixed', params: { delay: 50 } },
        callback
      });

      // 等待足够的时间让重试完成
      setTimeout(() => {
        expect(callback).toHaveBeenCalledTimes(2);
        expect(manager.getTaskStatus(taskId)).toBeNull(); // 任务应该已完成
      }, 200);
    });

    it('应该使用指数退避策略', (done) => {
      let callCount = 0;
      const callback = jest.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          throw new Error('First attempt fails');
        }
        // 第二次应该成功
        done();
      });

      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-exponential',
        type: 'verification',
        paymentId: 'payment-exponential',
        transactionHash: '0xexponential123456',
        network: 'polkadot',
        maxRetries: 2,
        strategy: { type: 'exponential' },
        callback
      });

      setTimeout(() => {
        expect(callback).toHaveBeenCalledTimes(2);
        expect(manager.getTaskStatus(taskId)).toBeNull();
      }, 300);
    });

    it('应该使用线性延迟策略', (done) => {
      let callCount = 0;
      const callback = jest.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          throw new Error('First attempt fails');
        }
        done();
      });

      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-linear',
        type: 'notification',
        paymentId: 'payment-linear',
        transactionHash: '0xlinear1234567890',
        network: 'assethub',
        maxRetries: 2,
        strategy: { type: 'linear', params: { increment: 50 } },
        callback
      });

      setTimeout(() => {
        expect(callback).toHaveBeenCalledTimes(2);
        expect(manager.getTaskStatus(taskId)).toBeNull();
      }, 300);
    });

    it('应该使用自定义策略', (done) => {
      let callCount = 0;
      const callback = jest.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          throw new Error('First attempt fails');
        }
        done();
      });

      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-custom',
        type: 'confirmation',
        paymentId: 'payment-custom',
        transactionHash: '0xcustom1234567890',
        network: 'ethereum',
        maxRetries: 2,
        strategy: { type: 'custom', params: { delay: 75 } },
        callback
      });

      setTimeout(() => {
        expect(callback).toHaveBeenCalledTimes(2);
        expect(manager.getTaskStatus(taskId)).toBeNull();
      }, 300);
    });
  });

  describe('重试统计', () => {
    it('应该记录成功尝试的统计', (done) => {
      const callback = jest.fn().mockResolvedValue(undefined);
      
      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-success',
        type: 'confirmation',
        paymentId: 'payment-success',
        transactionHash: '0xsuccess1234567890',
        network: 'ethereum',
        maxRetries: 3,
        strategy: { type: 'fixed', params: { delay: 50 } },
        callback
      });

      setTimeout(() => {
        const stats = manager.getRetryStats(taskId);
        expect(stats).toBeDefined();
        expect(stats?.attempts).toBe(1);
        expect(stats?.successes).toBe(1);
        expect(stats?.failures).toBe(0);
        expect(stats?.successRate).toBe(1);
        done();
      }, 200);
    });

    it('应该记录失败尝试的统计', (done) => {
      const callback = jest.fn().mockRejectedValue(new Error('Always fails'));
      
      const taskId = manager.scheduleTimeoutTask({
        id: 'test-task-failure',
        type: 'confirmation',
        paymentId: 'payment-failure',
        transactionHash: '0xfailure1234567890',
        network: 'polkadot',
        maxRetries: 2,
        strategy: { type: 'fixed', params: { delay: 50 } },
        callback
      });

      setTimeout(() => {
        const stats = manager.getRetryStats(taskId);
        expect(stats).toBeDefined();
        expect(stats?.attempts).toBe(3); // 初始尝试 + 2次重试
        expect(stats?.successes).toBe(0);
        expect(stats?.failures).toBe(3);
        expect(stats?.successRate).toBe(0);
        done();
      }, 300);
    });

    it('应该获取所有重试统计', () => {
      const callback1 = jest.fn().mockResolvedValue(undefined);
      const callback2 = jest.fn().mockRejectedValue(new Error('Fails'));

      manager.scheduleTimeoutTask({
        id: 'test-task-stats-1',
        type: 'confirmation',
        paymentId: 'payment-stats-1',
        transactionHash: '0xstats11234567890',
        network: 'ethereum',
        maxRetries: 1,
        strategy: { type: 'fixed', params: { delay: 50 } },
        callback: callback1
      });

      manager.scheduleTimeoutTask({
        id: 'test-task-stats-2',
        type: 'verification',
        paymentId: 'payment-stats-2',
        transactionHash: '0xstats21234567890',
        network: 'polkadot',
        maxRetries: 1,
        strategy: { type: 'fixed', params: { delay: 50 } },
        callback: callback2
      });

      const allStats = manager.getAllRetryStats();
      expect(Object.keys(allStats).length).toBeGreaterThan(0);
    });
  });

  describe('性能指标', () => {
    it('应该提供性能指标', () => {
      const metrics = manager.getPerformanceMetrics();
      
      expect(metrics).toHaveProperty('activeTasks');
      expect(metrics).toHaveProperty('totalAttempts');
      expect(metrics).toHaveProperty('totalSuccesses');
      expect(metrics).toHaveProperty('totalFailures');
      expect(metrics).toHaveProperty('overallSuccessRate');
      expect(metrics).toHaveProperty('averageDelay');
      
      expect(typeof metrics.activeTasks).toBe('number');
      expect(typeof metrics.totalAttempts).toBe('number');
      expect(typeof metrics.overallSuccessRate).toBe('number');
      expect(typeof metrics.averageDelay).toBe('number');
    });
  });

  describe('批量操作', () => {
    it('应该能够批量取消任务', () => {
      const paymentId = 'batch-payment';
      
      // 注册多个任务
      for (let i = 0; i < 5; i++) {
        manager.scheduleTimeoutTask({
          id: `batch-task-${i}`,
          type: 'confirmation',
          paymentId,
          transactionHash: `0xbatch${i}1234567890`,
          network: 'ethereum',
          maxRetries: 1,
          strategy: { type: 'fixed', params: { delay: 100 } },
          callback: jest.fn()
        });
      }

      const cancelledCount = manager.cancelTasksByPaymentId(paymentId);
      expect(cancelledCount).toBe(5);

      // 验证所有任务都被取消
      const allTasks = manager.getAllTasks();
      const remainingTasks = allTasks.filter(task => task.paymentId === paymentId);
      expect(remainingTasks).toHaveLength(0);
    });
  });

  describe('清理功能', () => {
    it('应该清理过期任务', () => {
      const callback = jest.fn();
      
      // 注册一个任务
      manager.scheduleTimeoutTask({
        id: 'expire-task',
        type: 'confirmation',
        paymentId: 'expire-payment',
        transactionHash: '0xexpire1234567890',
        network: 'ethereum',
        maxRetries: 1,
        strategy: { type: 'fixed', params: { delay: 100 } },
        callback
      });

      expect(manager.getAllTasks()).toHaveLength(1);

      // 清理过期任务（设置为0毫秒，应该清理所有任务）
      manager.cleanupExpiredTasks(0);

      expect(manager.getAllTasks()).toHaveLength(0);
    });

    it('应该重置统计', () => {
      const callback = jest.fn().mockRejectedValue(new Error('Fails'));
      
      manager.scheduleTimeoutTask({
        id: 'reset-task',
        type: 'confirmation',
        paymentId: 'reset-payment',
        transactionHash: '0xreset1234567890',
        network: 'polkadot',
        maxRetries: 1,
        strategy: { type: 'fixed', params: { delay: 50 } },
        callback
      });

      manager.resetStats();
      
      const allStats = manager.getAllRetryStats();
      expect(Object.keys(allStats)).toHaveLength(0);
    });
  });

  describe('资源清理', () => {
    it('应该正确清理所有资源', () => {
      const callback = jest.fn();
      
      // 注册一些任务
      for (let i = 0; i < 3; i++) {
        manager.scheduleTimeoutTask({
          id: `cleanup-task-${i}`,
          type: 'confirmation',
          paymentId: 'cleanup-payment',
          transactionHash: `0xcleanup${i}1234567890`,
          network: 'ethereum',
          maxRetries: 1,
          strategy: { type: 'fixed', params: { delay: 100 } },
          callback
        });
      }

      manager.cleanup();

      expect(manager.getAllTasks()).toHaveLength(0);
      expect(manager.getPerformanceMetrics().activeTasks).toBe(0);
    });
  });
});
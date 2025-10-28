/**
 * X402支付状态追踪系统测试
 */

import { 
  PaymentTrackingSystem, 
  PaymentStatus, 
  createTrackingSystem,
  PaymentStateMachine,
  StatusEventSystem,
  MemoryStorage
} from './index.js';

describe('X402支付状态追踪系统', () => {
  let trackingSystem: PaymentTrackingSystem;

  beforeEach(async () => {
    trackingSystem = createTrackingSystem({
      storage: { type: 'memory' },
      api: { port: 3001 }
    });
    await trackingSystem.start();
  });

  afterEach(async () => {
    if (trackingSystem) {
      await trackingSystem.stop();
    }
  });

  describe('PaymentStateMachine', () => {
    let stateMachine: PaymentStateMachine;

    beforeEach(() => {
      stateMachine = new PaymentStateMachine();
    });

    test('应该验证有效的状态转换', () => {
      expect(stateMachine.canTransition(PaymentStatus.PENDING, PaymentStatus.INITIATED)).toBe(true);
      expect(stateMachine.canTransition(PaymentStatus.PENDING, PaymentStatus.COMPLETED)).toBe(false);
    });

    test('应该执行状态转换', () => {
      const state = {
        paymentId: 'test',
        status: PaymentStatus.PENDING,
        amount: '1000',
        currency: 'ETH',
        recipient: '0x123',
        confirmations: 0,
        requiredConfirmations: 12,
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: {}
      };

      const newState = stateMachine.transition(state, PaymentStatus.INITIATED);
      expect(newState.status).toBe(PaymentStatus.INITIATED);
    });

    test('应该检测最终状态', () => {
      expect(stateMachine.isFinalStatus(PaymentStatus.COMPLETED)).toBe(true);
      expect(stateMachine.isFinalStatus(PaymentStatus.PENDING)).toBe(false);
    });
  });

  describe('StatusEventSystem', () => {
    let eventSystem: StatusEventSystem;

    beforeEach(() => {
      eventSystem = new StatusEventSystem();
    });

    test('应该触发状态变更事件', (done) => {
      eventSystem.subscribeToAll((event) => {
        expect(event.type).toBe('STATUS_CHANGED');
        expect(event.paymentId).toBe('test-payment');
        done();
      });

      eventSystem.emitStatusChange('test-payment', PaymentStatus.PENDING, PaymentStatus.INITIATED);
    });

    test('应该存储和检索事件', () => {
      eventSystem.emitStatusChange('test-payment', PaymentStatus.PENDING, PaymentStatus.INITIATED);
      
      const events = eventSystem.getPaymentEvents('test-payment');
      expect(events).toHaveLength(1);
      expect(events[0].paymentId).toBe('test-payment');
    });
  });

  describe('MemoryStorage', () => {
    let storage: MemoryStorage;

    beforeEach(() => {
      storage = new MemoryStorage();
    });

    test('应该保存和获取支付', async () => {
      const payment = {
        paymentId: 'test-payment',
        status: PaymentStatus.PENDING,
        amount: '1000',
        currency: 'ETH',
        recipient: '0x123',
        confirmations: 0,
        requiredConfirmations: 12,
        createdAt: new Date(),
        updatedAt: new Date(),
        metadata: {}
      };

      await storage.savePayment(payment);
      const retrieved = await storage.getPayment('test-payment');
      
      expect(retrieved).not.toBeNull();
      expect(retrieved!.paymentId).toBe('test-payment');
    });

    test('应该查询支付', async () => {
      // 创建测试数据
      for (let i = 0; i < 5; i++) {
        await storage.savePayment({
          paymentId: `payment-${i}`,
          status: i % 2 === 0 ? PaymentStatus.COMPLETED : PaymentStatus.FAILED,
          amount: '1000',
          currency: 'ETH',
          recipient: '0x123',
          confirmations: 0,
          requiredConfirmations: 12,
          createdAt: new Date(),
          updatedAt: new Date(),
          metadata: {}
        });
      }

      const result = await storage.queryPayments({
        status: [PaymentStatus.COMPLETED]
      });

      expect(result.total).toBe(3); // payment-0, payment-2, payment-4
    });
  });

  describe('PaymentTrackingSystem', () => {
    test('应该创建支付追踪', async () => {
      const payment = await trackingSystem.createPaymentTracking({
        paymentId: 'test-payment-1',
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x1234567890123456789012345678901234567890'
      });

      expect(payment.paymentId).toBe('test-payment-1');
      expect(payment.status).toBe(PaymentStatus.PENDING);
    });

    test('应该更新支付状态', async () => {
      await trackingSystem.createPaymentTracking({
        paymentId: 'test-payment-2',
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x1234567890123456789012345678901234567890'
      });

      const updated = await trackingSystem.updatePaymentStatus(
        'test-payment-2',
        PaymentStatus.INITIATED,
        { transactionHash: '0xabc123' }
      );

      expect(updated.status).toBe(PaymentStatus.INITIATED);
      expect(updated.metadata?.transactionHash).toBe('0xabc123');
    });

    test('应该处理交易检测', async () => {
      await trackingSystem.createPaymentTracking({
        paymentId: 'test-payment-3',
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x1234567890123456789012345678901234567890'
      });

      await trackingSystem.handleTransactionDetected(
        'test-payment-3',
        '0xtransaction123',
        12345
      );

      const payment = await trackingSystem.getPaymentStatus('test-payment-3');
      expect(payment?.status).toBe(PaymentStatus.INITIATED);
      expect(payment?.transactionHash).toBe('0xtransaction123');
    });

    test('应该处理确认接收', async () => {
      await trackingSystem.createPaymentTracking({
        paymentId: 'test-payment-4',
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x1234567890123456789012345678901234567890',
        requiredConfirmations: 6
      });

      await trackingSystem.updatePaymentStatus('test-payment-4', PaymentStatus.CONFIRMED);
      await trackingSystem.handleConfirmationReceived('test-payment-4', 6);

      const payment = await trackingSystem.getPaymentStatus('test-payment-4');
      expect(payment?.status).toBe(PaymentStatus.COMPLETED);
      expect(payment?.confirmations).toBe(6);
    });

    test('应该处理错误', async () => {
      await trackingSystem.createPaymentTracking({
        paymentId: 'test-payment-5',
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x1234567890123456789012345678901234567890'
      });

      await trackingSystem.handleError('test-payment-5', '交易失败', {
        reason: 'insufficient_funds'
      });

      const payment = await trackingSystem.getPaymentStatus('test-payment-5');
      expect(payment?.status).toBe(PaymentStatus.FAILED);
      expect(payment?.error).toBe('交易失败');
    });

    test('应该获取系统指标', async () => {
      // 创建测试数据
      await trackingSystem.createPaymentTracking({
        paymentId: 'metric-test-1',
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x123'
      });

      await trackingSystem.createPaymentTracking({
        paymentId: 'metric-test-2',
        amount: '2000000000000000000',
        currency: 'ETH',
        recipient: '0x456'
      });

      await trackingSystem.updatePaymentStatus('metric-test-1', PaymentStatus.COMPLETED);

      const metrics = await trackingSystem.getSystemMetrics();
      
      expect(metrics.totalPayments).toBe(2);
      expect(metrics.successfulPayments).toBe(1);
      expect(metrics.pendingPayments).toBe(1);
    });

    test('应该获取事件历史', async () {
      await trackingSystem.createPaymentTracking({
        paymentId: 'event-test',
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x123'
      });

      await trackingSystem.updatePaymentStatus('event-test', PaymentStatus.INITIATED);
      await trackingSystem.updatePaymentStatus('event-test', PaymentStatus.COMPLETED);

      const events = trackingSystem.getPaymentEvents('event-test');
      expect(events.length).toBeGreaterThan(0);
      expect(events[events.length - 1].toStatus).toBe(PaymentStatus.COMPLETED);
    });

    test('应该验证无效状态转换', async () => {
      await trackingSystem.createPaymentTracking({
        paymentId: 'invalid-test',
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x123'
      });

      await expect(
        trackingSystem.updatePaymentStatus('invalid-test', PaymentStatus.COMPLETED)
      ).rejects.toThrow();
    });

    test('应该获取系统状态', () => {
      const status = trackingSystem.getSystemStatus();
      
      expect(status.isRunning).toBe(true);
      expect(status.components).toBeDefined();
      expect(status.stats).toBeDefined();
    });
  });

  describe('集成测试', () => {
    test('完整的支付流程', async () => {
      const paymentId = 'integration-test';
      
      // 1. 创建支付
      const payment = await trackingSystem.createPaymentTracking({
        paymentId,
        amount: '1000000000000000000',
        currency: 'ETH',
        recipient: '0x1234567890123456789012345678901234567890',
        requiredConfirmations: 3
      });

      expect(payment.status).toBe(PaymentStatus.PENDING);

      // 2. 检测到交易
      await trackingSystem.handleTransactionDetected(
        paymentId,
        '0xintegration123',
        1000000
      );

      let currentPayment = await trackingSystem.getPaymentStatus(paymentId);
      expect(currentPayment?.status).toBe(PaymentStatus.INITIATED);

      // 3. 接收确认
      await trackingSystem.handleConfirmationReceived(paymentId, 1);
      currentPayment = await trackingSystem.getPaymentStatus(paymentId);
      expect(currentPayment?.status).toBe(PaymentStatus.PROCESSING);

      // 4. 更多确认
      await trackingSystem.handleConfirmationReceived(paymentId, 2);
      currentPayment = await trackingSystem.getPaymentStatus(paymentId);
      expect(currentPayment?.status).toBe(PaymentStatus.CONFIRMED);

      // 5. 完成支付
      await trackingSystem.handleConfirmationReceived(paymentId, 3);
      currentPayment = await trackingSystem.getPaymentStatus(paymentId);
      expect(currentPayment?.status).toBe(PaymentStatus.COMPLETED);

      // 6. 验证事件历史
      const events = trackingSystem.getPaymentEvents(paymentId);
      expect(events.length).toBe(5); // 创建 + 4个状态变更

      // 7. 验证指标
      const metrics = await trackingSystem.getSystemMetrics();
      expect(metrics.successfulPayments).toBe(1);
    });
  });
});
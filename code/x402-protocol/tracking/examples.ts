/**
 * X402支付状态追踪系统使用示例
 */

import { 
  PaymentTrackingSystem, 
  PaymentStatus, 
  createTrackingSystem,
  quickStart 
} from './index.js';

async function basicUsageExample() {
  console.log('=== 基本使用示例 ===\n');

  // 创建追踪系统
  const trackingSystem = createTrackingSystem({
    storage: { type: 'memory' },
    api: { port: 3001 },
    realtime: { port: 8081 }
  });

  // 启动系统
  await trackingSystem.start();
  console.log('✓ 追踪系统启动成功');

  // 创建支付追踪
  const payment = await trackingSystem.createPaymentTracking({
    paymentId: 'payment_001',
    amount: '1000000000000000000', // 1 ETH
    currency: 'ETH',
    recipient: '0x1234567890123456789012345678901234567890',
    sender: '0x0987654321098765432109876543210987654321',
    requiredConfirmations: 12,
    metadata: {
      description: '示例支付',
      category: 'test'
    }
  });
  console.log('✓ 创建支付追踪:', payment.paymentId, payment.status);

  // 模拟状态变更
  setTimeout(async () => {
    await trackingSystem.updatePaymentStatus('payment_001', PaymentStatus.INITIATED, {
      transactionHash: '0xabcdef...',
      blockNumber: 12345
    });
    console.log('✓ 状态更新为: 已发起');
  }, 1000);

  setTimeout(async () => {
    await trackingSystem.updatePaymentStatus('payment_001', PaymentStatus.PROCESSING);
    console.log('✓ 状态更新为: 处理中');
  }, 2000);

  setTimeout(async () => {
    await trackingSystem.updatePaymentStatus('payment_001', PaymentStatus.CONFIRMED, {
      confirmations: 6
    });
    console.log('✓ 状态更新为: 已确认');
  }, 3000);

  setTimeout(async () => {
    await trackingSystem.updatePaymentStatus('payment_001', PaymentStatus.COMPLETED, {
      confirmations: 12
    });
    console.log('✓ 状态更新为: 已完成');
  }, 4000);

  // 获取系统指标
  setTimeout(async () => {
    const metrics = await trackingSystem.getSystemMetrics();
    console.log('\n📊 系统指标:');
    console.log(`  总支付数: ${metrics.totalPayments}`);
    console.log(`  成功支付: ${metrics.successfulPayments}`);
    console.log(`  失败支付: ${metrics.failedPayments}`);
    console.log(`  待处理: ${metrics.pendingPayments}`);
  }, 5000);

  // 停止系统
  setTimeout(async () => {
    await trackingSystem.stop();
    console.log('\n✓ 系统已停止');
  }, 6000);
}

async function eventSystemExample() {
  console.log('\n=== 事件系统示例 ===\n');

  const trackingSystem = createTrackingSystem({
    storage: { type: 'memory' },
    api: { port: 3002 }
  });

  await trackingSystem.start();

  // 订阅所有状态变更事件
  const unsubscribe = trackingSystem['eventSystem'].subscribeToAll((event) => {
    console.log(`📢 事件: ${event.type} - 支付 ${event.paymentId} ${event.fromStatus} -> ${event.toStatus}`);
  });

  // 创建支付并观察事件
  await trackingSystem.createPaymentTracking({
    paymentId: 'payment_002',
    amount: '500000000000000000',
    currency: 'ETH',
    recipient: '0xabcdef...'
  });

  // 模拟各种事件
  setTimeout(async () => {
    await trackingSystem.handleTransactionDetected(
      'payment_002',
      '0xtransaction123',
      12346
    );
  }, 500);

  setTimeout(async () => {
    await trackingSystem.handleConfirmationReceived('payment_002', 3);
  }, 1000);

  setTimeout(async () => {
    await trackingSystem.handleError('payment_002', '网络连接失败');
  }, 1500);

  setTimeout(async () => {
    unsubscribe(); // 取消订阅
    console.log('🔇 已取消事件订阅');
    await trackingSystem.stop();
  }, 2000);
}

async function realTimeUpdatesExample() {
  console.log('\n=== 实时更新示例 ===\n');

  const trackingSystem = createTrackingSystem({
    storage: { type: 'memory' },
    api: { port: 3003 },
    realtime: { port: 8083 }
  });

  await trackingSystem.start();

  // 模拟WebSocket客户端连接
  console.log('模拟WebSocket客户端连接到 ws://localhost:8083/ws');
  
  // 创建多个支付并观察实时更新
  for (let i = 0; i < 5; i++) {
    setTimeout(async () => {
      const paymentId = `payment_realtime_${i}`;
      await trackingSystem.createPaymentTracking({
        paymentId,
        amount: `${(i + 1) * 1000000000000000000}`,
        currency: 'ETH',
        recipient: `0x${i.toString().padStart(40, '0')}`
      });

      // 模拟快速状态变更
      setTimeout(async () => {
        await trackingSystem.updatePaymentStatus(paymentId, PaymentStatus.INITIATED);
      }, 100);

      setTimeout(async () => {
        await trackingSystem.updatePaymentStatus(paymentId, PaymentStatus.COMPLETED);
      }, 200);
    }, i * 300);
  }

  setTimeout(async () => {
    const status = trackingSystem.getSystemStatus();
    console.log('\n📡 连接统计:');
    console.log(`  活跃连接: ${status.stats.activeConnections}`);
    console.log(`  总事件数: ${status.stats.totalEvents}`);
    
    await trackingSystem.stop();
  }, 2000);
}

async function errorHandlingExample() {
  console.log('\n=== 错误处理示例 ===\n');

  const trackingSystem = createTrackingSystem({
    storage: { type: 'memory' },
    api: { port: 3004 }
  });

  await trackingSystem.start();

  // 创建支付
  await trackingSystem.createPaymentTracking({
    paymentId: 'payment_error_001',
    amount: '2000000000000000000',
    currency: 'ETH',
    recipient: '0xerror...'
  });

  // 模拟各种错误情况
  setTimeout(async () => {
    try {
      // 尝试无效的状态转换
      await trackingSystem.updatePaymentStatus('payment_error_001', PaymentStatus.COMPLETED);
    } catch (error) {
      console.log('✅ 捕获到预期的状态转换错误:', error.message);
    }
  }, 500);

  setTimeout(async () => {
    await trackingSystem.handleError('payment_error_001', '交易被拒绝', {
      reason: 'insufficient_funds',
      gasPrice: '20000000000'
    });
    console.log('✅ 错误处理完成');
  }, 1000);

  setTimeout(async () => {
    await trackingSystem.handleTimeout('payment_error_001', 300000);
    console.log('✅ 超时处理完成');
  }, 1500);

  setTimeout(async () => {
    await trackingSystem.handleRefund('payment_error_001', '0xrefund123');
    console.log('✅ 退款处理完成');
  }, 2000);

  setTimeout(async () => {
    const payment = await trackingSystem.getPaymentStatus('payment_error_001');
    console.log('\n📋 最终支付状态:', payment?.status);
    await trackingSystem.stop();
  }, 2500);
}

async function metricsAndReportingExample() {
  console.log('\n=== 指标和报告示例 ===\n');

  const trackingSystem = createTrackingSystem({
    storage: { type: 'memory' },
    api: { port: 3005 }
  });

  await trackingSystem.start();

  // 创建多个支付用于测试
  const paymentIds = [];
  for (let i = 0; i < 10; i++) {
    const paymentId = `payment_metric_${i}`;
    paymentIds.push(paymentId);
    
    await trackingSystem.createPaymentTracking({
      paymentId,
      amount: `${(i + 1) * 100000000000000000}`,
      currency: 'ETH',
      recipient: `0x${i.toString().padStart(40, '0')}`
    });

    // 随机设置状态
    const statuses = [
      PaymentStatus.COMPLETED,
      PaymentStatus.FAILED,
      PaymentStatus.PROCESSING,
      PaymentStatus.PENDING
    ];
    const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];
    
    setTimeout(async () => {
      await trackingSystem.updatePaymentStatus(paymentId, randomStatus);
    }, Math.random() * 2000);
  }

  setTimeout(async () => {
    // 获取详细指标
    const metrics = await trackingSystem.getSystemMetrics();
    console.log('📊 详细系统指标:');
    console.log(JSON.stringify(metrics, null, 2));

    // 获取事件历史
    const events = trackingSystem.getPaymentEvents('payment_metric_0');
    console.log(`\n📜 支付 payment_metric_0 的事件历史 (${events.length} 个事件):`);
    events.forEach(event => {
      console.log(`  ${event.timestamp.toISOString()} - ${event.type}`);
    });

    await trackingSystem.stop();
  }, 3000);
}

async function main() {
  console.log('🚀 X402支付状态追踪系统示例\n');

  try {
    // 运行所有示例
    await basicUsageExample();
    await new Promise(resolve => setTimeout(resolve, 7000));

    await eventSystemExample();
    await new Promise(resolve => setTimeout(resolve, 3000));

    await realTimeUpdatesExample();
    await new Promise(resolve => setTimeout(resolve, 3000));

    await errorHandlingExample();
    await new Promise(resolve => setTimeout(resolve, 3000));

    await metricsAndReportingExample();

    console.log('\n🎉 所有示例运行完成!');
  } catch (error) {
    console.error('❌ 示例运行失败:', error);
  }
}

// 如果直接运行此文件
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}
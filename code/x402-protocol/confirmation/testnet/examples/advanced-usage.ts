/**
 * 支付确认机制高级使用示例
 * 演示复杂场景和高级功能
 */

import { ConfigManager } from '../config/confirmation-config';
import { BlockchainVerifier } from '../src/blockchain-verifier';
import { MultiChainCoordinator } from '../src/multi-chain-coordinator';
import { TimeoutRetryManager } from '../src/timeout-retry-manager';
import { NotificationSystem, NotificationEvent } from '../src/notification-system';
import { MonitoringDashboard } from '../monitoring/dashboard';

interface AdvancedPaymentScenario {
  id: string;
  amount: string;
  currency: string;
  sender: string;
  receiver: string;
  deadline: number;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  metadata?: Record<string, any>;
}

async function advancedUsageExample() {
  console.log('=== X402 协议支付确认机制高级使用示例 ===\n');

  try {
    // 1. 创建高级配置
    console.log('1. 创建高级配置...');
    const config = new ConfigManager({
      networks: {
        ethereum: {
          chainId: 11155111,
          rpcUrl: process.env.ETHEREUM_RPC_URL || 'https://sepolia.infura.io/v3/YOUR_KEY',
          confirmations: 12,
          blockTime: 12,
          timeout: 300
        },
        polkadot: {
          endpoint: process.env.POLKADOT_ENDPOINT || 'wss://westend-rpc.polkadot.io',
          confirmations: 10,
          blockTime: 6,
          timeout: 180
        },
        assethub: {
          endpoint: process.env.ASSETHUB_ENDPOINT || 'wss://westend-asset-hub-rpc.polkadot.io',
          confirmations: 10,
          blockTime: 6,
          timeout: 180
        }
      },
      timeout: {
        initialDelay: 500,
        maxDelay: 15000,
        maxRetries: 5,
        backoffMultiplier: 1.5,
        jitter: true
      },
      confirmation: {
        minConfirmations: 3,
        maxConfirmations: 20,
        confirmationThreshold: 0.8,
        finalityThreshold: 0.95
      },
      notification: {
        enabled: true,
        channels: {
          websocket: {
            enabled: true,
            url: 'ws://localhost:8080'
          },
          webhook: {
            enabled: true,
            url: process.env.WEBHOOK_URL || 'https://hooks.slack.com/services/YOUR/WEBHOOK/URL',
            headers: {
              'Authorization': 'Bearer YOUR_TOKEN',
              'Content-Type': 'application/json'
            }
          },
          email: {
            enabled: true,
            smtpConfig: {
              host: process.env.SMTP_HOST || 'smtp.gmail.com',
              port: 587,
              username: process.env.SMTP_USERNAME || 'your-email@gmail.com',
              password: process.env.SMTP_PASSWORD || 'your-app-password'
            }
          }
        },
        retryAttempts: 3,
        retryDelay: 5000
      },
      monitoring: {
        enabled: true,
        metricsInterval: 10, // 10秒用于演示
        healthCheckInterval: 30,
        alertThresholds: {
          confirmationDelay: 30000, // 30秒
          failureRate: 3, // 3%
          queueDepth: 50
        }
      },
      security: {
        signatureVerification: true,
        nonceValidation: true,
        rateLimiting: {
          enabled: true,
          maxRequests: 500,
          windowMs: 60000
        }
      }
    });

    console.log('✓ 高级配置已创建\n');

    // 2. 初始化组件
    console.log('2. 初始化组件...');
    const verifier = new BlockchainVerifier(config);
    const coordinator = new MultiChainCoordinator(verifier, config);
    const timeoutManager = new TimeoutRetryManager(config);
    const notificationSystem = new NotificationSystem(config);
    const monitoring = new MonitoringDashboard(config, verifier, coordinator, timeoutManager, notificationSystem);

    // 3. 注册自定义告警
    console.log('3. 注册自定义告警...');
    
    // 高优先级支付告警
    monitoring.addAlert({
      name: 'High Priority Payment Timeout',
      condition: 'confirmations.pending > 0 && queue.pendingTasks > 20',
      threshold: 1,
      severity: 'critical',
      enabled: true,
      channels: ['email', 'webhook', 'websocket'],
      cooldown: 60000
    });

    // 网络状态告警
    monitoring.addAlert({
      name: 'Network Degradation',
      condition: 'networks.*.status == "degraded"',
      threshold: 1,
      severity: 'high',
      enabled: true,
      channels: ['webhook', 'websocket'],
      cooldown: 30000
    });

    // 性能告警
    monitoring.addAlert({
      name: 'High Memory Usage',
      condition: 'performance.memoryUsage > 85',
      threshold: 85,
      severity: 'medium',
      enabled: true,
      channels: ['webhook'],
      cooldown: 120000
    });

    console.log('✓ 自定义告警已注册\n');

    // 4. 注册告警回调
    console.log('4. 注册告警回调...');
    monitoring.registerAlertCallback('high_priority_payment_timeout', async (alert, data) => {
      console.log(`🚨 告警触发: ${alert.name}`);
      console.log(`   严重级别: ${alert.severity}`);
      console.log(`   条件: ${alert.condition}`);
      console.log(`   当前数据:`, data);
      
      // 发送紧急通知
      const emergencyEvent: NotificationEvent = {
        id: 'emergency-alert-' + Date.now(),
        type: 'timeout',
        paymentId: 'system-alert',
        transactionHash: '0xemergency',
        network: 'ethereum',
        status: 'failed',
        message: `紧急告警: ${alert.name}`,
        timestamp: Date.now(),
        severity: 'error',
        data: { alert, metrics: data }
      };
      
      await notificationSystem.sendNotification(emergencyEvent);
    });

    console.log('✓ 告警回调已注册\n');

    // 5. 启动监控
    console.log('5. 启动监控...');
    monitoring.startMonitoring();

    // 6. 创建复杂支付场景
    console.log('6. 创建复杂支付场景...\n');

    const scenarios: AdvancedPaymentScenario[] = [
      {
        id: 'urgent-payment-001',
        amount: '1000.00',
        currency: 'ETH',
        sender: '0x1234567890123456789012345678901234567890',
        receiver: '0x0987654321098765432109876543210987654321',
        deadline: Date.now() + 300000, // 5分钟
        priority: 'urgent',
        metadata: { category: 'gas', fee: '0.01' }
      },
      {
        id: 'high-priority-payment-002',
        amount: '500.00',
        currency: 'DOT',
        sender: '51234567890123456789012345678901234567890123456789012',
        receiver: '50987654321098765432109876543210987654321098765432109',
        deadline: Date.now() + 600000, // 10分钟
        priority: 'high',
        metadata: { category: 'transfer', fee: '0.001' }
      },
      {
        id: 'normal-payment-003',
        amount: '100.00',
        currency: 'USDC',
        sender: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdef',
        receiver: '0x1234561234561234561234561234561234561234',
        deadline: Date.now() + 1800000, // 30分钟
        priority: 'normal',
        metadata: { category: 'payment', fee: '0.0001' }
      }
    ];

    // 7. 处理每个支付场景
    for (const scenario of scenarios) {
      console.log(`处理支付场景: ${scenario.id}`);
      console.log(`  金额: ${scenario.amount} ${scenario.currency}`);
      console.log(`  优先级: ${scenario.priority}`);
      console.log(`  截止时间: ${new Date(scenario.deadline).toLocaleString()}`);

      // 根据优先级设置不同的确认策略
      let strategy;
      switch (scenario.priority) {
        case 'urgent':
          strategy = { type: 'all' }; // 需要所有交易都确认
          break;
        case 'high':
          strategy = { type: 'majority' }; // 多数确认即可
          break;
        case 'normal':
          strategy = { type: 'threshold', threshold: 0.6 }; // 60%确认即可
          break;
        default:
          strategy = { type: 'threshold', threshold: 0.8 };
      }

      // 创建多链交易
      const transactions = [
        {
          hash: `0x${scenario.id.replace(/-/g, '').padEnd(64, '0')}`,
          network: 'ethereum' as const
        },
        {
          hash: `0x${scenario.id.replace(/-/g, '').padEnd(64, '0').split('').reverse().join('')}`,
          network: 'polkadot' as const
        },
        {
          hash: `0x${scenario.id.replace(/-/g, '').padEnd(64, '0').split('').sort().join('')}`,
          network: 'assethub' as const
        }
      ];

      // 注册支付
      const paymentId = await coordinator.registerPayment({
        id: scenario.id,
        transactions,
        requiredConfirmations: scenario.priority === 'urgent' ? 3 : 2
      });

      console.log(`  ✓ 支付已注册: ${paymentId}`);

      // 安排超时检查
      const timeoutTaskId = timeoutManager.scheduleTimeoutTask({
        id: `timeout-${scenario.id}`,
        type: 'confirmation',
        paymentId,
        transactionHash: transactions[0].hash,
        network: transactions[0].network,
        maxRetries: scenario.priority === 'urgent' ? 5 : 3,
        strategy: { type: 'exponential' },
        callback: async (task) => {
          console.log(`  ⏰ 超时检查: ${task.id}`);
          
          // 检查支付状态
          const paymentStatus = coordinator.getPaymentStatus(task.paymentId);
          if (paymentStatus && paymentStatus.status === 'pending') {
            console.log(`    ⚠️ 支付 ${task.paymentId} 确认超时`);
            
            // 发送超时通知
            const timeoutEvent: NotificationEvent = {
              id: 'timeout-notification-' + Date.now(),
              type: 'timeout',
              paymentId: task.paymentId,
              transactionHash: task.transactionHash,
              network: task.network,
              status: 'failed',
              message: `支付确认超时: ${task.paymentId}`,
              timestamp: Date.now(),
              severity: scenario.priority === 'urgent' ? 'error' : 'warning',
              data: { scenario, task }
            };
            
            await notificationSystem.sendNotification(timeoutEvent);
          }
        }
      });

      console.log(`  ✓ 超时任务已安排: ${timeoutTaskId}`);

      // 协调确认
      try {
        const result = await coordinator.coordinateConfirmations(paymentId, strategy);
        console.log(`  ✓ 确认结果: ${result.overallStatus} (${result.confirmedTransactions}/${result.totalTransactions})`);
        
        // 根据结果发送通知
        if (result.overallStatus === 'confirmed') {
          const successEvent: NotificationEvent = {
            id: 'success-notification-' + Date.now(),
            type: 'success',
            paymentId,
            transactionHash: transactions[0].hash,
            network: transactions[0].network,
            status: 'confirmed',
            message: `支付确认成功: ${scenario.id}`,
            timestamp: Date.now(),
            severity: 'success',
            data: { scenario, result }
          };
          
          await notificationSystem.sendNotification(successEvent);
        }
      } catch (error) {
        console.log(`  ✗ 确认过程中出现错误: ${error}`);
      }

      console.log();
    }

    // 8. 监控数据收集
    console.log('8. 收集监控数据...');
    await new Promise(resolve => setTimeout(resolve, 15000)); // 等待15秒收集数据

    // 获取详细指标
    const currentMetrics = monitoring.getCurrentMetrics();
    const metricsHistory = monitoring.getMetricsHistory(5);
    const alertStats = monitoring.getAlertStats();

    console.log('当前监控指标:');
    if (currentMetrics) {
      console.log(`  确认统计: ${currentMetrics.confirmations.successful}/${currentMetrics.confirmations.total} 成功 (${(currentMetrics.confirmations.successRate * 100).toFixed(1)}%)`);
      console.log(`  网络状态:`);
      for (const [network, status] of Object.entries(currentMetrics.networks)) {
        console.log(`    ${network}: ${status.status} (区块高度: ${status.blockHeight})`);
      }
      console.log(`  队列状态: ${currentMetrics.queue.pendingTasks} 待处理, ${currentMetrics.queue.processingTasks} 处理中`);
      console.log(`  通知统计: ${currentMetrics.notifications.sent} 发送, ${currentMetrics.notifications.failed} 失败`);
      console.log(`  性能指标: CPU ${currentMetrics.performance.cpuUsage.toFixed(1)}%, 内存 ${currentMetrics.performance.memoryUsage.toFixed(1)}%`);
    }

    console.log(`\n告警统计:`);
    console.log(`  总告警: ${alertStats.total}, 启用: ${alertStats.enabled}, 禁用: ${alertStats.disabled}`);
    console.log(`  按严重级别:`, alertStats.bySeverity);

    // 9. 性能分析
    console.log('\n9. 性能分析...');
    const retryMetrics = timeoutManager.getPerformanceMetrics();
    console.log(`超时重试性能:`);
    console.log(`  活跃任务: ${retryMetrics.activeTasks}`);
    console.log(`  总尝试次数: ${retryMetrics.totalAttempts}`);
    console.log(`  成功率: ${(retryMetrics.overallSuccessRate * 100).toFixed(1)}%`);
    console.log(`  平均延迟: ${retryMetrics.averageDelay.toFixed(0)}ms`);

    // 10. 导出完整数据
    console.log('\n10. 导出完整监控数据...');
    const exportData = monitoring.exportData();
    console.log(`✓ 已导出:`);
    console.log(`  监控记录: ${exportData.metrics.length} 条`);
    console.log(`  告警配置: ${exportData.alerts.length} 个`);
    console.log(`  收集时间: ${((exportData.summary.endTime - exportData.summary.startTime) / 1000).toFixed(1)} 秒`);

    // 11. 清理过期数据
    console.log('\n11. 清理过期数据...');
    coordinator.cleanupExpiredPayments(300000); // 清理5分钟前的支付
    timeoutManager.cleanupExpiredTasks(300000); // 清理5分钟前的任务
    
    const queueStatus = coordinator.getQueueStatus();
    console.log(`✓ 清理后队列状态: ${queueStatus.queueLength} 个待处理任务`);

    // 12. 停止监控并清理
    console.log('\n12. 停止监控并清理资源...');
    monitoring.stopMonitoring();
    monitoring.cleanup();
    notificationSystem.cleanup();
    timeoutManager.cleanup();
    await verifier.cleanup();
    console.log('✓ 所有资源已清理');

    console.log('\n=== 高级示例完成 ===');
    console.log('\n总结:');
    console.log('- 演示了复杂支付场景的处理');
    console.log('- 展示了自定义告警和回调机制');
    console.log('- 验证了多优先级支付策略');
    console.log('- 提供了完整的监控和性能分析');
    console.log('- 展示了资源管理和清理机制');

  } catch (error) {
    console.error('高级示例执行过程中出现错误:', error);
  }
}

// 运行示例
if (require.main === module) {
  advancedUsageExample().catch(console.error);
}

export { advancedUsageExample };
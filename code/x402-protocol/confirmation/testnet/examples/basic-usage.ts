/**
 * 支付确认机制基本使用示例
 * 演示如何使用各个组件进行支付确认
 */

import { ConfigManager } from '../config/confirmation-config';
import { BlockchainVerifier } from '../src/blockchain-verifier';
import { MultiChainCoordinator } from '../src/multi-chain-coordinator';
import { TimeoutRetryManager } from '../src/timeout-retry-manager';
import { NotificationSystem } from '../src/notification-system';
import { MonitoringDashboard } from '../monitoring/dashboard';

async function basicUsageExample() {
  console.log('=== X402 协议支付确认机制基本使用示例 ===\n');

  try {
    // 1. 创建配置管理器
    console.log('1. 初始化配置...');
    const config = new ConfigManager({
      networks: {
        ethereum: {
          chainId: 11155111, // Sepolia testnet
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
        initialDelay: 1000,
        maxDelay: 30000,
        maxRetries: 5,
        backoffMultiplier: 2,
        jitter: true
      },
      notification: {
        enabled: true,
        channels: {
          websocket: {
            enabled: true,
            url: 'ws://localhost:8080'
          },
          webhook: {
            enabled: false
          },
          email: {
            enabled: false
          }
        },
        retryAttempts: 3,
        retryDelay: 5000
      },
      monitoring: {
        enabled: true,
        metricsInterval: 30,
        healthCheckInterval: 60,
        alertThresholds: {
          confirmationDelay: 60000,
          failureRate: 5,
          queueDepth: 100
        }
      }
    });

    // 验证配置
    const validation = config.validateConfig();
    if (!validation.valid) {
      console.error('配置验证失败:', validation.errors);
      return;
    }
    console.log('✓ 配置验证通过\n');

    // 2. 初始化区块链验证器
    console.log('2. 初始化区块链验证器...');
    const verifier = new BlockchainVerifier(config);
    
    // 检查连接状态
    const connectionStatus = verifier.getConnectionStatus();
    console.log('连接状态:');
    for (const [network, status] of connectionStatus) {
      console.log(`  ${network}: ${status ? '在线' : '离线'}`);
    }
    console.log();

    // 3. 初始化多链协调器
    console.log('3. 初始化多链协调器...');
    const coordinator = new MultiChainCoordinator(verifier, config);

    // 4. 初始化超时重试管理器
    console.log('4. 初始化超时重试管理器...');
    const timeoutManager = new TimeoutRetryManager(config);

    // 5. 初始化通知系统
    console.log('5. 初始化通知系统...');
    const notificationSystem = new NotificationSystem(config);

    // 6. 初始化监控仪表板
    console.log('6. 初始化监控仪表板...');
    const monitoring = new MonitoringDashboard(config, verifier, coordinator, timeoutManager, notificationSystem);

    // 7. 启动监控
    console.log('7. 启动监控数据收集...');
    monitoring.startMonitoring();

    // 8. 创建示例支付
    console.log('\n8. 创建示例多链支付...');
    const paymentId = 'demo-payment-' + Date.now();
    const transactions = [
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
    ];

    const registeredPaymentId = await coordinator.registerPayment({
      id: paymentId,
      transactions,
      requiredConfirmations: 3
    });
    console.log(`✓ 支付已注册: ${registeredPaymentId}`);
    console.log(`  交易数量: ${transactions.length}`);
    console.log(`  所需确认数: 3\n`);

    // 9. 协调确认状态
    console.log('9. 协调确认状态...');
    try {
      const result = await coordinator.coordinateConfirmations(paymentId, { type: 'majority' });
      
      console.log('确认结果:');
      console.log(`  整体状态: ${result.overallStatus}`);
      console.log(`  已确认交易: ${result.confirmedTransactions}/${result.totalTransactions}`);
      console.log(`  确认进度: ${(result.confirmationProgress * 100).toFixed(1)}%`);
      console.log('  详细结果:');
      
      for (const txResult of result.results) {
        console.log(`    ${txResult.network}: ${txResult.confirmed ? '✓' : '✗'} (${txResult.confirmations}/${txResult.requiredConfirmations} 确认)`);
        if (txResult.error) {
          console.log(`      错误: ${txResult.error}`);
        }
      }
    } catch (error) {
      console.log(`确认过程中出现错误: ${error}`);
    }
    console.log();

    // 10. 发送通知
    console.log('10. 发送通知...');
    const notificationEvent = {
      id: 'demo-notification-' + Date.now(),
      type: 'confirmation' as const,
      paymentId,
      transactionHash: transactions[0].hash,
      network: transactions[0].network,
      status: 'confirmed' as const,
      message: '支付确认示例通知',
      timestamp: Date.now(),
      severity: 'success' as const
    };

    const notificationResults = await notificationSystem.sendNotification(notificationEvent);
    console.log(`✓ 通知已发送，通过 ${notificationResults.length} 个渠道`);

    // 11. 安排超时任务
    console.log('\n11. 安排超时任务...');
    const taskId = timeoutManager.scheduleTimeoutTask({
      id: 'demo-timeout-task',
      type: 'confirmation',
      paymentId,
      transactionHash: transactions[0].hash,
      network: transactions[0].network,
      maxRetries: 3,
      strategy: { type: 'exponential' },
      callback: async (task) => {
        console.log(`超时任务执行: ${task.id}`);
        // 模拟异步操作
        await new Promise(resolve => setTimeout(resolve, 100));
        console.log('✓ 超时任务完成');
      }
    });
    console.log(`✓ 超时任务已安排: ${taskId}`);

    // 12. 获取监控指标
    console.log('\n12. 获取监控指标...');
    await new Promise(resolve => setTimeout(resolve, 2000)); // 等待一些数据收集
    
    const currentMetrics = monitoring.getCurrentMetrics();
    if (currentMetrics) {
      console.log('当前监控指标:');
      console.log(`  确认统计: ${currentMetrics.confirmations.successful}/${currentMetrics.confirmations.total} 成功`);
      console.log(`  队列状态: ${currentMetrics.queue.pendingTasks} 个待处理任务`);
      console.log(`  通知统计: ${currentMetrics.notifications.sent} 已发送`);
      console.log(`  系统运行时间: ${(currentMetrics.performance.uptime / 1000 / 60).toFixed(1)} 分钟`);
    }

    // 13. 导出监控数据
    console.log('\n13. 导出监控数据...');
    const exportData = monitoring.exportData();
    console.log(`✓ 已导出 ${exportData.metrics.length} 条监控记录`);

    // 14. 获取性能统计
    console.log('\n14. 性能统计:');
    const retryStats = timeoutManager.getAllRetryStats();
    console.log(`  活跃任务: ${timeoutManager.getPerformanceMetrics().activeTasks}`);
    console.log(`  重试统计: ${Object.keys(retryStats).length} 个任务`);

    const notificationStats = notificationSystem.getChannelStats();
    console.log('  通知渠道统计:');
    for (const [channel, stats] of Object.entries(notificationStats)) {
      if (stats) {
        console.log(`    ${channel}: ${stats.sent} 成功, ${stats.failed} 失败`);
      }
    }

    // 15. 清理资源
    console.log('\n15. 清理资源...');
    monitoring.stopMonitoring();
    monitoring.cleanup();
    notificationSystem.cleanup();
    timeoutManager.cleanup();
    await verifier.cleanup();
    console.log('✓ 所有资源已清理');

    console.log('\n=== 示例完成 ===');

  } catch (error) {
    console.error('示例执行过程中出现错误:', error);
  }
}

// 运行示例
if (require.main === module) {
  basicUsageExample().catch(console.error);
}

export { basicUsageExample };
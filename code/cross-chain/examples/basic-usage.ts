/**
 * 跨链支付系统使用示例
 * 展示如何初始化和使用跨链支付功能
 */

import { CrossChainPaymentSystem, createCrossChainSystem } from '../index';
import { getEnvironmentConfig } from '../config';

/**
 * 基础使用示例
 */
async function basicUsageExample() {
  console.log('=== 基础使用示例 ===');

  try {
    // 1. 创建跨链支付系统实例
    const crossChain = createCrossChainSystem();

    // 2. 启动系统
    await crossChain.start();
    console.log('系统启动成功');

    // 3. 检查系统状态
    const status = crossChain.getSystemStatus();
    console.log('系统状态:', status.system.status);

    // 4. 获取支持的资产
    const assets = await crossChain.getSupportedAssets();
    console.log('支持的资产:', assets);

    // 5. 执行跨链转移
    const transferRequest = {
      fromChain: 'polkadot',
      toChain: 'ethereum',
      asset: 'DOT',
      amount: '10.5',
      recipient: '0x1234567890123456789012345678901234567890',
      memo: '测试跨链转移'
    };

    const transferId = await crossChain.transferAssets(transferRequest);
    console.log('转移已提交:', transferId);

    // 6. 检查转移状态
    const transferStatus = crossChain.getTransferStatus(transferId);
    console.log('转移状态:', transferStatus);

    // 7. 获取系统指标
    const metrics = crossChain.getMetrics();
    console.log('系统指标:', metrics);

    // 8. 清理资源
    await crossChain.cleanup();

  } catch (error) {
    console.error('基础使用示例失败:', error);
  }
}

/**
 * 高级配置示例
 */
async function advancedConfigExample() {
  console.log('=== 高级配置示例 ===');

  try {
    // 自定义配置
    const customConfig = {
      system: {
        name: 'My Cross-Chain System',
        version: '2.0.0',
        environment: 'production',
        debug: false
      },
      security: {
        maxTransferAmount: '500000',
        minConfirmations: 5,
        emergencyStopEnabled: true,
        rateLimiting: {
          enabled: true,
          maxTransfersPerHour: 50,
          maxAmountPerHour: '50000'
        }
      },
      performance: {
        batchSize: 20,
        retryAttempts: 5,
        timeoutMs: 45000
      },
      monitoring: {
        alerts: {
          enabled: true,
          thresholds: {
            errorRate: 0.02,
            responseTime: 3000
          }
        }
      }
    };

    const crossChain = createCrossChainSystem(customConfig);
    await crossChain.start();

    console.log('高级配置系统启动成功');
    console.log('系统配置:', crossChain.getConfig().system);

    await crossChain.cleanup();

  } catch (error) {
    console.error('高级配置示例失败:', error);
  }
}

/**
 * 批量转移示例
 */
async function batchTransferExample() {
  console.log('=== 批量转移示例 ===');

  try {
    const crossChain = createCrossChainSystem();
    await crossChain.start();

    // 准备批量转移
    const transfers = [
      {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '1.0',
        recipient: '0x1111111111111111111111111111111111111111'
      },
      {
        fromChain: 'ethereum',
        toChain: 'polkadot',
        asset: 'ETH',
        amount: '0.5',
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      },
      {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '2.5',
        recipient: '0x2222222222222222222222222222222222222222'
      }
    ];

    // 并行执行转移
    const transferPromises = transfers.map(transfer => 
      crossChain.transferAssets(transfer)
    );

    const transferIds = await Promise.all(transferPromises);
    console.log('批量转移已提交:', transferIds);

    // 监控转移状态
    for (const transferId of transferIds) {
      const status = crossChain.getTransferStatus(transferId);
      console.log(`转移 ${transferId} 状态:`, status.status);
    }

    await crossChain.cleanup();

  } catch (error) {
    console.error('批量转移示例失败:', error);
  }
}

/**
 * 监控和告警示例
 */
async function monitoringExample() {
  console.log('=== 监控和告警示例 ===');

  try {
    const crossChain = createCrossChainSystem({
      monitoring: {
        alerts: {
          enabled: true,
          thresholds: {
            errorRate: 0.01,
            responseTime: 2000,
            memoryUsage: 0.7
          }
        }
      }
    });

    await crossChain.start();

    // 定期检查系统状态
    const statusInterval = setInterval(async () => {
      try {
        const healthCheck = await crossChain.getHealthCheck();
        const metrics = crossChain.getMetrics();
        
        console.log('健康检查:', healthCheck.status);
        console.log('错误率:', metrics.system.performance.errorRate);
        console.log('平均响应时间:', metrics.system.performance.averageResponseTime);
        
        // 检查告警
        const alerts = crossChain.getAlerts();
        if (alerts.length > 0) {
          console.log('活跃告警:', alerts.length);
          alerts.forEach(alert => {
            if (!alert.resolved) {
              console.log(`告警: ${alert.title} - ${alert.message}`);
            }
          });
        }

      } catch (error) {
        console.error('监控检查失败:', error);
      }
    }, 10000); // 每10秒检查一次

    // 运行30秒后停止
    setTimeout(async () => {
      clearInterval(statusInterval);
      await crossChain.cleanup();
    }, 30000);

  } catch (error) {
    console.error('监控示例失败:', error);
  }
}

/**
 * 错误处理示例
 */
async function errorHandlingExample() {
  console.log('=== 错误处理示例 ===');

  try {
    const crossChain = createCrossChainSystem();
    await crossChain.start();

    // 测试各种错误情况
    const errorCases = [
      {
        name: '无效地址',
        request: {
          fromChain: 'polkadot',
          toChain: 'ethereum',
          asset: 'DOT',
          amount: '1.0',
          recipient: 'invalid_address'
        }
      },
      {
        name: '无效金额',
        request: {
          fromChain: 'polkadot',
          toChain: 'ethereum',
          asset: 'DOT',
          amount: '-1.0',
          recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        }
      },
      {
        name: '超过限额',
        request: {
          fromChain: 'polkadot',
          toChain: 'ethereum',
          asset: 'DOT',
          amount: '999999999',
          recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        }
      }
    ];

    for (const testCase of errorCases) {
      try {
        console.log(`测试: ${testCase.name}`);
        const transferId = await crossChain.transferAssets(testCase.request);
        console.log(`意外成功: ${transferId}`);
      } catch (error) {
        console.log(`预期错误: ${error.message}`);
      }
    }

    await crossChain.cleanup();

  } catch (error) {
    console.error('错误处理示例失败:', error);
  }
}

/**
 * 性能测试示例
 */
async function performanceTestExample() {
  console.log('=== 性能测试示例 ===');

  try {
    const crossChain = createCrossChainSystem({
      performance: {
        batchSize: 10,
        concurrencyLimit: 5,
        timeoutMs: 30000
      }
    });

    await crossChain.start();

    const startTime = Date.now();
    const testCount = 100;

    // 并发测试
    const testPromises = Array(testCount).fill(null).map(async (_, index) => {
      const request = {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '0.1',
        recipient: `5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY${index}`
      };

      return crossChain.transferAssets(request);
    });

    const results = await Promise.allSettled(testPromises);
    const endTime = Date.now();

    const successCount = results.filter(r => r.status === 'fulfilled').length;
    const failureCount = results.filter(r => r.status === 'rejected').length;

    console.log(`性能测试完成:`);
    console.log(`总请求数: ${testCount}`);
    console.log(`成功: ${successCount}`);
    console.log(`失败: ${failureCount}`);
    console.log(`总耗时: ${endTime - startTime}ms`);
    console.log(`平均响应时间: ${(endTime - startTime) / testCount}ms`);
    console.log(`QPS: ${testCount / ((endTime - startTime) / 1000)}`);

    await crossChain.cleanup();

  } catch (error) {
    console.error('性能测试示例失败:', error);
  }
}

/**
 * 主函数 - 运行所有示例
 */
async function main() {
  console.log('跨链支付系统示例程序');
  console.log('========================');

  const examples = [
    { name: '基础使用', func: basicUsageExample },
    { name: '高级配置', func: advancedConfigExample },
    { name: '批量转移', func: batchTransferExample },
    { name: '监控告警', func: monitoringExample },
    { name: '错误处理', func: errorHandlingExample },
    { name: '性能测试', func: performanceTestExample }
  ];

  for (const example of examples) {
    console.log(`\n运行示例: ${example.name}`);
    console.log('------------------------');
    
    try {
      await example.func();
      console.log(`示例 ${example.name} 完成`);
    } catch (error) {
      console.error(`示例 ${example.name} 失败:`, error);
    }

    // 等待一秒再运行下一个示例
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  console.log('\n所有示例程序运行完成');
}

// 如果直接运行此文件，则执行主函数
if (require.main === module) {
  main().catch(error => {
    console.error('示例程序运行失败:', error);
    process.exit(1);
  });
}

export {
  basicUsageExample,
  advancedConfigExample,
  batchTransferExample,
  monitoringExample,
  errorHandlingExample,
  performanceTestExample
};
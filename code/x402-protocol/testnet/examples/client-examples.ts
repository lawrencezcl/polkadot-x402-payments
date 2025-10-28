/**
 * X402协议客户端使用示例
 */

import { X402Client } from '../src/client/x402.client';
import { Logger } from '../src/utils/logger';

const logger = new Logger('X402ClientExample');

/**
 * 基础客户端示例
 */
async function basicClientExample() {
  logger.info('Starting basic client example');

  // 创建客户端配置
  const clientConfig = {
    serverUrl: 'http://localhost:3001', // Westend测试网
    merchantId: 'example-merchant-001',
    merchantPrivateKey: 'example-private-key',
    timeout: 30000,
    retries: 3,
    retryDelay: 1000,
  };

  // 初始化客户端
  const client = new X402Client(clientConfig);

  try {
    // 1. 健康检查
    logger.info('Performing health check...');
    const isHealthy = await client.healthCheck();
    logger.info(`Server health: ${isHealthy ? 'healthy' : 'unhealthy'}`);

    if (!isHealthy) {
      logger.error('Server is not healthy, skipping examples');
      return;
    }

    // 2. 获取协议信息
    logger.info('Getting protocol info...');
    const protocolInfo = await client.getProtocolInfo();
    logger.info('Protocol info:', protocolInfo);

    // 3. 获取网络状态
    logger.info('Getting network status...');
    const networkStatus = await client.getNetworkStatus();
    logger.info('Network status:', networkStatus);

    // 4. 创建支付请求
    logger.info('Creating payment request...');
    const paymentRequest = await client.createPaymentRequest({
      amount: '1000000000000', // 1 WND
      currency: 'WND',
      description: '示例支付 - 测试X402协议',
      callbackUrl: 'https://example.com/payment/callback',
      metadata: {
        orderId: 'ORDER-12345',
        customerId: 'CUSTOMER-67890',
        items: [
          { id: 'item1', name: '测试商品1', price: '500000000000' },
          { id: 'item2', name: '测试商品2', price: '500000000000' }
        ]
      }
    });

    logger.info('Payment request created:', paymentRequest);

    // 5. 查询支付状态
    if (paymentRequest.paymentId) {
      logger.info('Getting payment status...');
      const paymentStatus = await client.getPaymentStatus(paymentRequest.paymentId);
      logger.info('Payment status:', paymentStatus);
    }

  } catch (error) {
    logger.error('Basic client example failed', error);
  }
}

/**
 * 完整支付流程示例
 */
async function completePaymentExample() {
  logger.info('Starting complete payment example');

  const client = new X402Client({
    serverUrl: 'http://localhost:3002', // Rococo测试网
    merchantId: 'complete-merchant-001',
    merchantPrivateKey: 'complete-private-key',
    timeout: 30000,
    retries: 3,
    retryDelay: 1000,
  });

  try {
    // 执行完整支付流程
    const paymentResult = await client.processPayment({
      amount: '500000000000', // 0.5 ROC
      currency: 'ROC',
      description: '完整支付流程测试',
      callbackUrl: 'https://example.com/complete-callback',
      metadata: {
        paymentType: 'complete_flow',
        timestamp: Date.now().toString(),
      }
    });

    logger.info('Complete payment result:', paymentResult);

    // 输出支付详情
    console.log('\n=== 支付详情 ===');
    console.log(`支付ID: ${paymentResult.paymentRequest.paymentId}`);
    console.log(`交易ID: ${paymentResult.transaction.id}`);
    console.log(`状态: ${paymentResult.transaction.status}`);
    console.log(`金额: ${paymentResult.transaction.amount} ${paymentResult.transaction.currency}`);
    console.log(`确认: ${paymentResult.confirmation ? '成功' : '失败'}`);

  } catch (error) {
    logger.error('Complete payment example failed', error);
  }
}

/**
 * 批量支付示例
 */
async function batchPaymentExample() {
  logger.info('Starting batch payment example');

  const client = new X402Client({
    serverUrl: 'http://localhost:3003', // AssetHub测试网
    merchantId: 'batch-merchant-001',
    merchantPrivateKey: 'batch-private-key',
    timeout: 30000,
    retries: 3,
    retryDelay: 1000,
  });

  // 准备批量支付
  const payments = [
    {
      amount: '200000000000', // 0.2 ACA
      currency: 'ACA',
      description: '批量支付1 - 商品A',
      callbackUrl: 'https://example.com/batch-callback',
      metadata: { batchId: 'BATCH-001', itemId: 'ITEM-A' }
    },
    {
      amount: '300000000000', // 0.3 ACA
      currency: 'ACA',
      description: '批量支付2 - 商品B',
      callbackUrl: 'https://example.com/batch-callback',
      metadata: { batchId: 'BATCH-001', itemId: 'ITEM-B' }
    },
    {
      amount: '500000000000', // 0.5 ACA
      currency: 'ACA',
      description: '批量支付3 - 商品C',
      callbackUrl: 'https://example.com/batch-callback',
      metadata: { batchId: 'BATCH-001', itemId: 'ITEM-C' }
    }
  ];

  try {
    logger.info('Processing batch payments...');
    const batchResults = await client.processBatchPayments(payments);

    logger.info('Batch payment results:', batchResults);

    // 统计结果
    const successful = batchResults.filter(r => r.confirmation).length;
    const failed = batchResults.length - successful;

    console.log('\n=== 批量支付统计 ===');
    console.log(`总支付数: ${batchResults.length}`);
    console.log(`成功: ${successful}`);
    console.log(`失败: ${failed}`);
    console.log(`成功率: ${((successful / batchResults.length) * 100).toFixed(2)}%`);

  } catch (error) {
    logger.error('Batch payment example failed', error);
  }
}

/**
 * 错误处理示例
 */
async function errorHandlingExample() {
  logger.info('Starting error handling example');

  const client = new X402Client({
    serverUrl: 'http://localhost:3001',
    merchantId: 'error-merchant-001',
    merchantPrivateKey: 'error-private-key',
    timeout: 5000, // 短超时时间
    retries: 1,
    retryDelay: 500,
  });

  try {
    // 测试无效金额
    logger.info('Testing invalid amount...');
    try {
      await client.createPaymentRequest({
        amount: 'invalid-amount',
        currency: 'WND',
        description: '测试无效金额',
      });
    } catch (error) {
      logger.info('Caught expected error for invalid amount:', error.message);
    }

    // 测试无效货币
    logger.info('Testing invalid currency...');
    try {
      await client.createPaymentRequest({
        amount: '1000000000000',
        currency: 'INVALID',
        description: '测试无效货币',
      });
    } catch (error) {
      logger.info('Caught expected error for invalid currency:', error.message);
    }

    // 测试超时
    logger.info('Testing timeout...');
    try {
      await client.createPaymentRequest({
        amount: '1000000000000',
        currency: 'WND',
        description: '测试超时',
      });
    } catch (error) {
      logger.info('Caught expected timeout error:', error.message);
    }

  } catch (error) {
    logger.error('Error handling example failed', error);
  }
}

/**
 * 监控示例
 */
async function monitoringExample() {
  logger.info('Starting monitoring example');

  const client = new X402Client({
    serverUrl: 'http://localhost:3001',
    merchantId: 'monitor-merchant-001',
    merchantPrivateKey: 'monitor-private-key',
    timeout: 30000,
    retries: 3,
    retryDelay: 1000,
  });

  try {
    // 连续监控服务器状态
    logger.info('Starting continuous monitoring...');
    
    for (let i = 0; i < 10; i++) {
      const isHealthy = await client.healthCheck();
      const stats = client.getStats();
      
      console.log(`\n=== 监控检查 ${i + 1} ===`);
      console.log(`时间: ${new Date().toISOString()}`);
      console.log(`服务器健康: ${isHealthy ? '✓' : '✗'}`);
      console.log(`运行时间: ${Math.floor(stats.uptime)}秒`);
      console.log(`内存使用: ${Math.round(stats.memory.heapUsed / 1024 / 1024)}MB`);
      
      // 获取网络状态
      try {
        const networkStatus = await client.getNetworkStatus();
        console.log(`网络状态: ${networkStatus.status}`);
        console.log(`最后区块: ${networkStatus.lastBlockNumber}`);
      } catch (error) {
        console.log(`网络状态: 不可用 (${error.message})`);
      }
      
      // 等待10秒
      await new Promise(resolve => setTimeout(resolve, 10000));
    }

    logger.info('Monitoring example completed');

  } catch (error) {
    logger.error('Monitoring example failed', error);
  }
}

/**
 * 多网络示例
 */
async function multiNetworkExample() {
  logger.info('Starting multi-network example');

  // 创建不同网络的客户端
  const networks = [
    { name: 'Westend', config: { serverUrl: 'http://localhost:3001', merchantId: 'westend-merchant' } },
    { name: 'Rococo', config: { serverUrl: 'http://localhost:3002', merchantId: 'rococo-merchant' } },
    { name: 'AssetHub', config: { serverUrl: 'http://localhost:3003', merchantId: 'assethub-merchant' } },
  ];

  const clients = networks.map(network => new X402Client({
    ...network.config,
    merchantPrivateKey: 'multi-private-key',
    timeout: 10000,
    retries: 2,
    retryDelay: 1000,
  }));

  try {
    // 并行检查所有网络
    logger.info('Checking all networks...');
    
    const healthChecks = await Promise.allSettled(
      clients.map((client, index) => client.healthCheck())
    );

    console.log('\n=== 网络健康检查 ===');
    networks.forEach((network, index) => {
      const result = healthChecks[index];
      const status = result.status === 'fulfilled' && result.value ? '✓ 健康' : '✗ 异常';
      console.log(`${network.name}: ${status}`);
    });

    // 在健康的网络上创建支付
    const successfulClients = clients.filter((_, index) => 
      healthChecks[index].status === 'fulfilled' && healthChecks[index].value
    );

    if (successfulClients.length > 0) {
      logger.info(`Creating payment on ${successfulClients.length} healthy networks...`);
      
      const paymentPromises = successfulClients.map((client, index) => 
        client.createPaymentRequest({
          amount: '1000000000000',
          currency: index === 0 ? 'WND' : index === 1 ? 'ROC' : 'ACA',
          description: `多网络支付测试 - ${networks[index].name}`,
        })
      );

      const paymentResults = await Promise.allSettled(paymentPromises);
      
      console.log('\n=== 支付创建结果 ===');
      paymentResults.forEach((result, index) => {
        const networkName = networks[index].name;
        if (result.status === 'fulfilled') {
          console.log(`${networkName}: ✓ 成功 (ID: ${result.value.paymentId})`);
        } else {
          console.log(`${networkName}: ✗ 失败 (${result.reason.message})`);
        }
      });
    }

  } catch (error) {
    logger.error('Multi-network example failed', error);
  }
}

/**
 * 主函数
 */
async function main() {
  console.log('\n🚀 X402协议客户端示例\n');

  try {
    // 运行所有示例
    await basicClientExample();
    console.log('\n' + '='.repeat(50) + '\n');

    await completePaymentExample();
    console.log('\n' + '='.repeat(50) + '\n');

    await batchPaymentExample();
    console.log('\n' + '='.repeat(50) + '\n');

    await errorHandlingExample();
    console.log('\n' + '='.repeat(50) + '\n');

    // 监控示例只运行一次（可选）
    // await monitoringExample();
    // console.log('\n' + '='.repeat(50) + '\n');

    await multiNetworkExample();

    console.log('\n✅ 所有示例运行完成\n');

  } catch (error) {
    logger.error('Main example function failed', error);
    console.error('\n❌ 示例运行失败\n');
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

export {
  basicClientExample,
  completePaymentExample,
  batchPaymentExample,
  errorHandlingExample,
  monitoringExample,
  multiNetworkExample,
};
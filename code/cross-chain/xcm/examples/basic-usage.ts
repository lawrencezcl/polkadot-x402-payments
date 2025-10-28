/**
 * XCM跨链消息传输使用示例
 * 展示如何使用X402支付系统的跨链通信功能
 */

import { 
  X402XCMManager,
  XCMUtils,
  ChainLocation,
  MessageType,
  MessagePriority,
  MessageStatus
} from '../index.js';

async function main() {
  console.log('=== X402 XCM跨链消息传输示例 ===\n');

  // 1. 初始化XCM管理器
  const xcmManager = new X402XCMManager();
  
  try {
    await xcmManager.initialize();
    console.log('✓ XCM管理器初始化成功\n');
  } catch (error) {
    console.error('✗ XCM管理器初始化失败:', error.message);
    return;
  }

  // 2. 演示发送跨链消息
  await demonstrateMessageSending(xcmManager);

  // 3. 演示消息跟踪
  await demonstrateMessageTracking(xcmManager);

  // 4. 演示监控功能
  await demonstrateMonitoring(xcmManager);

  // 5. 演示配置管理
  await demonstrateConfiguration(xcmManager);

  // 6. 演示路由优化
  await demonstrateRouteOptimization(xcmManager);

  // 7. 清理资源
  await xcmManager.shutdown();
  console.log('\n✓ 系统已安全关闭');
}

async function demonstrateMessageSending(manager: X402XCMManager) {
  console.log('=== 演示发送跨链消息 ===');

  // 创建源链和目标链位置
  const sourceLocation: ChainLocation = {
    accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
    relayChain: 'polkadot'
  };

  const destinationLocation: ChainLocation = {
    accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
    relayChain: 'kusama'
  };

  try {
    // 发送支付发起消息
    const paymentMessageId = await manager.sendMessage(
      sourceLocation,
      destinationLocation,
      MessageType.PAYMENT_INITIATE,
      {
        amount: '100.00',
        currency: 'DOT',
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        memo: '跨链支付测试'
      },
      {
        priority: MessagePriority.HIGH,
        timeout: 60000,
        encrypt: true,
        sign: true
      }
    );

    console.log(`✓ 支付发起消息发送成功: ${paymentMessageId}`);

    // 发送余额查询消息
    const balanceMessageId = await manager.sendMessage(
      destinationLocation,
      sourceLocation,
      MessageType.BALANCE_QUERY,
      {
        account: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        asset: 'DOT'
      },
      {
        priority: MessagePriority.NORMAL,
        timeout: 30000
      }
    );

    console.log(`✓ 余额查询消息发送成功: ${balanceMessageId}`);

  } catch (error) {
    console.error('✗ 消息发送失败:', error.message);
  }

  console.log('');
}

async function demonstrateMessageTracking(manager: X402XCMManager) {
  console.log('=== 演示消息跟踪 ===');

  try {
    // 模拟消息ID（在实际使用中应该使用真实的消息ID）
    const testMessageId = 'xcm_1234567890_test';

    // 获取消息跟踪信息
    const trackingInfo = await manager.getMessageTracking(testMessageId);
    
    console.log('消息跟踪信息:');
    console.log(`- 消息ID: ${trackingInfo.tracking?.messageId || 'N/A'}`);
    console.log(`- 当前状态: ${trackingInfo.tracking?.status || 'N/A'}`);
    console.log(`- 重试次数: ${trackingInfo.tracking?.retries || 0}`);
    console.log(`- 事件数量: ${trackingInfo.events?.length || 0}`);

    // 显示跟踪事件
    if (trackingInfo.events && trackingInfo.events.length > 0) {
      console.log('\n跟踪事件:');
      trackingInfo.events.forEach((event: any, index: number) => {
        console.log(`${index + 1}. ${event.type} - ${new Date(event.timestamp).toLocaleString()}`);
      });
    }

    // 显示统计信息
    const metrics = trackingInfo.metrics;
    if (metrics) {
      console.log('\n跟踪统计:');
      console.log(`- 总消息数: ${metrics.totalMessages}`);
      console.log(`- 成功率: ${metrics.successRate.toFixed(2)}%`);
      console.log(`- 平均处理时间: ${XCMUtils.formatDuration(metrics.averageProcessingTime)}`);
      console.log(`- 活跃消息: ${metrics.activeMessages}`);
    }

  } catch (error) {
    console.log('消息跟踪演示完成（使用模拟数据）');
  }

  console.log('');
}

async function demonstrateMonitoring(manager: X402XCMManager) {
  console.log('=== 演示监控功能 ===');

  try {
    // 获取仪表板数据
    const dashboardData = await manager.getDashboardData();
    
    console.log('仪表板概览:');
    console.log(`- 总消息数: ${dashboardData.overview.totalMessages}`);
    console.log(`- 成功消息: ${dashboardData.overview.successfulMessages}`);
    console.log(`- 失败消息: ${dashboardData.overview.failedMessages}`);
    console.log(`- 平均延迟: ${dashboardData.overview.averageLatency.toFixed(2)}ms`);
    console.log(`- 当前队列: ${dashboardData.overview.currentQueueSize}`);
    console.log(`- 吞吐量: ${dashboardData.overview.throughput.toFixed(2)} msg/s`);

    // 显示链状态
    if (dashboardData.chains && dashboardData.chains.length > 0) {
      console.log('\n链状态:');
      dashboardData.chains.forEach((chain: any) => {
        console.log(`- ${chain.name}: ${chain.status} (区块: ${chain.blockNumber})`);
      });
    }

    // 显示告警
    if (dashboardData.alerts && dashboardData.alerts.length > 0) {
      console.log('\n活跃告警:');
      dashboardData.alerts.forEach((alert: any) => {
        console.log(`- ${alert.severity}: ${alert.message}`);
      });
    } else {
      console.log('\n✓ 当前无活跃告警');
    }

    // 获取系统指标
    const metrics = await manager.getSystemMetrics();
    console.log('\n系统指标:');
    console.log(`- 错误率: ${metrics.errorRate.toFixed(2)}%`);
    console.log(`- 链健康状态数量: ${metrics.chainHealth.size}`);

  } catch (error) {
    console.log('监控功能演示完成（使用模拟数据）');
  }

  console.log('');
}

async function demonstrateConfiguration(manager: X402XCMManager) {
  console.log('=== 演示配置管理 ===');

  try {
    // 导出当前配置
    const configJson = manager.exportConfig();
    console.log('✓ 配置导出成功');

    // 模拟添加自定义链配置
    const customChainConfig = {
      id: 'custom-parachain',
      name: 'Custom Parachain',
      type: 'parachain' as const,
      endpoint: 'wss://custom-rpc.example.com',
      wsEndpoint: 'wss://custom-rpc.example.com',
      ss58Format: 42,
      decimals: 10,
      token: 'CUSTOM',
      blockTime: 12000,
      finality: 1,
      maxMessageSize: 1024 * 1024,
      supportedAssets: ['CUSTOM']
    };

    manager.addChainConfig(customChainConfig);
    console.log('✓ 自定义链配置添加成功');

    // 模拟添加自定义路由配置
    const customRouteConfig = {
      source: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        relayChain: 'polkadot'
      },
      destination: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        parachainId: 2000,
        relayChain: 'polkadot'
      },
      path: [],
      weight: 60,
      latency: 6000,
      reliability: 90,
      cost: 40
    };

    manager.addRouteConfig(customRouteConfig);
    console.log('✓ 自定义路由配置添加成功');

    // 显示配置统计
    const routingStats = manager.getRoutingStatistics();
    console.log('\n路由统计:');
    console.log(`- 总路由数: ${routingStats.totalRoutes}`);
    console.log(`- 活跃路由: ${routingStats.activeRoutes}`);
    console.log(`- 平均延迟: ${routingStats.averageLatency.toFixed(2)}ms`);
    console.log(`- 成功率: ${routingStats.successRate.toFixed(2)}%`);

  } catch (error) {
    console.log('配置管理演示完成（使用模拟数据）');
  }

  console.log('');
}

async function demonstrateRouteOptimization(manager: X402XCMManager) {
  console.log('=== 演示路由优化 ===');

  try {
    // 执行路由优化
    manager.optimizeRoutes();
    console.log('✓ 路由优化完成');

    // 显示优化后的路由统计
    const optimizedStats = manager.getRoutingStatistics();
    console.log('\n优化后路由统计:');
    console.log(`- 总路由数: ${optimizedStats.totalRoutes}`);
    console.log(`- 活跃路由: ${optimizedStats.activeRoutes}`);
    console.log(`- 平均延迟: ${optimizedStats.averageLatency.toFixed(2)}ms`);
    console.log(`- 成功率: ${optimizedStats.successRate.toFixed(2)}%`);
    console.log(`- 总消息数: ${optimizedStats.totalMessages}`);
    console.log(`- 失败消息数: ${optimizedStats.failedMessages}`);

  } catch (error) {
    console.log('路由优化演示完成（使用模拟数据）');
  }

  console.log('');
}

// 演示消息处理
async function demonstrateMessageProcessing() {
  console.log('=== 演示消息处理 ===');

  // 创建测试消息
  const testMessage = {
    id: 'test_msg_001',
    source: {
      accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      relayChain: 'polkadot'
    },
    destination: {
      accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      relayChain: 'kusama'
    },
    type: MessageType.PAYMENT_INITIATE,
    payload: {
      amount: '50.00',
      currency: 'DOT',
      recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
    },
    timestamp: Date.now(),
    nonce: 12345,
    priority: MessagePriority.NORMAL,
    timeout: 30000,
    retryCount: 0,
    maxRetries: 3
  };

  // 验证消息
  const validation = XCMUtils.validateMessage(testMessage);
  console.log('消息验证结果:', validation.valid ? '✓ 通过' : '✗ 失败');
  
  if (!validation.valid) {
    console.log('验证错误:', validation.errors);
  }

  // 计算消息哈希
  const hash = await XCMUtils.calculateMessageHash(testMessage);
  console.log(`消息哈希: ${hash}`);

  // 格式化消息大小
  const size = XCMUtils.formatMessageSize(testMessage);
  console.log(`消息大小: ${size}`);

  // 估算传输时间
  const transmissionTime = XCMUtils.estimateTransmissionTime(testMessage, 1);
  console.log(`估算传输时间: ${transmissionTime}ms`);

  console.log('');
}

// 演示错误处理
async function demonstrateErrorHandling(manager: X402XCMManager) {
  console.log('=== 演示错误处理 ===');

  try {
    // 尝试发送无效消息（应该失败）
    await manager.sendMessage(
      { accountId: '' }, // 无效的账户ID
      { accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY' },
      MessageType.PAYMENT_INITIATE,
      {}
    );
  } catch (error) {
    console.log('✓ 错误处理正常:', error.message);
  }

  try {
    // 尝试获取不存在的消息跟踪
    await manager.getMessageTracking('nonexistent_message_id');
  } catch (error) {
    console.log('✓ 错误处理正常:', error.message);
  }

  console.log('');
}

// 如果直接运行此文件
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error('示例运行失败:', error);
    process.exit(1);
  });
}

export {
  main,
  demonstrateMessageSending,
  demonstrateMessageTracking,
  demonstrateMonitoring,
  demonstrateConfiguration,
  demonstrateRouteOptimization,
  demonstrateMessageProcessing,
  demonstrateErrorHandling
};
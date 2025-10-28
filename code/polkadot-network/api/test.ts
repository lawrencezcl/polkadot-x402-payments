/**
 * Polkadot API管理器测试
 */

import { createPolkadotApiManager } from './api-manager';
import { NetworkConfig } from './types';

// 测试配置
const TEST_CONFIG: NetworkConfig = {
  network: 'westend',
  wsUrl: 'wss://westend-rpc.polkadot.io',
  wsOptions: {
    autoConnect: true,
    connectTimeout: 30000,
  },
  apiOptions: {
    timeout: 30000,
  },
  timeout: 30000,
  retryAttempts: 3,
  retryDelay: 1000,
};

async function testBasicConnection() {
  console.log('🧪 测试基础连接...');
  
  try {
    const apiManager = createPolkadotApiManager(TEST_CONFIG);
    
    // 设置事件监听
    apiManager.on('initialized', () => {
      console.log('✅ API初始化完成');
    });
    
    apiManager.on('connected', () => {
      console.log('✅ 连接成功');
    });
    
    apiManager.on('disconnected', () => {
      console.log('⚠️ 连接断开');
    });
    
    apiManager.on('connectionError', (error) => {
      console.error('❌ 连接错误:', error.message);
    });
    
    // 初始化API
    const api = await apiManager.initialize();
    console.log('✅ API初始化成功');
    
    // 检查连接状态
    const isConnected = apiManager.isConnected();
    console.log(`✅ 连接状态: ${isConnected ? '已连接' : '未连接'}`);
    
    // 获取网络信息
    const networkInfo = await apiManager.getNetworkInfo();
    console.log('✅ 网络信息:', networkInfo);
    
    // 清理资源
    await apiManager.destroy();
    console.log('✅ 资源清理完成');
    
    return true;
  } catch (error) {
    console.error('❌ 测试失败:', error);
    return false;
  }
}

async function testAccountInfo() {
  console.log('\n🧪 测试账户信息获取...');
  
  try {
    const apiManager = createPolkadotApiManager(TEST_CONFIG);
    await apiManager.initialize();
    
    // Westend测试网示例账户
    const testAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
    
    const accountInfo = await apiManager.getAccountInfo(testAddress);
    console.log('✅ 账户信息获取成功:', accountInfo);
    
    await apiManager.destroy();
    return true;
  } catch (error) {
    console.error('❌ 账户信息测试失败:', error);
    return false;
  }
}

async function testSubscription() {
  console.log('\n🧪 测试订阅功能...');
  
  try {
    const apiManager = createPolkadotApiManager(TEST_CONFIG);
    await apiManager.initialize();
    
    let blockCount = 0;
    
    // 订阅新区块
    const unsubscribe = apiManager.subscribeNewBlocks((block) => {
      blockCount++;
      console.log(`✅ 收到新区块: #${block.number}`);
      
      if (blockCount >= 3) {
        console.log('✅ 订阅测试完成');
        unsubscribe();
      }
    });
    
    // 等待订阅完成
    await new Promise(resolve => setTimeout(resolve, 15000));
    
    await apiManager.destroy();
    return blockCount > 0;
  } catch (error) {
    console.error('❌ 订阅测试失败:', error);
    return false;
  }
}

async function testErrorHandling() {
  console.log('\n🧪 测试错误处理...');
  
  try {
    // 使用无效配置
    const invalidConfig: NetworkConfig = {
      network: 'invalid',
      wsUrl: 'ws://invalid-websocket-url',
    };
    
    const apiManager = createPolkadotApiManager(invalidConfig);
    
    let errorCount = 0;
    
    apiManager.on('connectionError', () => {
      errorCount++;
    });
    
    try {
      await apiManager.initialize();
    } catch (error) {
      console.log('✅ 捕获到预期的连接错误');
    }
    
    // 检查错误处理
    const errorHandler = (apiManager as any).errorHandler;
    if (errorHandler) {
      const stats = errorHandler.getErrorStats();
      console.log('✅ 错误统计:', stats);
    }
    
    await apiManager.destroy();
    return errorCount > 0;
  } catch (error) {
    console.error('❌ 错误处理测试失败:', error);
    return false;
  }
}

async function testReconnection() {
  console.log('\n🧪 测试重连机制...');
  
  try {
    const apiManager = createPolkadotApiManager(TEST_CONFIG);
    
    let reconnectAttempts = 0;
    
    apiManager.on('reconnectAttempt', (attempt) => {
      reconnectAttempts++;
      console.log(`✅ 重连尝试 ${attempt}`);
    });
    
    // 初始化连接
    await apiManager.initialize();
    console.log('✅ 初始连接成功');
    
    // 模拟断开连接
    await apiManager.disconnect();
    console.log('✅ 模拟断开连接');
    
    // 手动重连
    await apiManager.reconnect();
    console.log('✅ 手动重连完成');
    
    await apiManager.destroy();
    return true;
  } catch (error) {
    console.error('❌ 重连测试失败:', error);
    return false;
  }
}

async function runAllTests() {
  console.log('🚀 开始运行Polkadot API测试\n');
  
  const tests = [
    { name: '基础连接', fn: testBasicConnection },
    { name: '账户信息', fn: testAccountInfo },
    { name: '订阅功能', fn: testSubscription },
    { name: '错误处理', fn: testErrorHandling },
    { name: '重连机制', fn: testReconnection },
  ];
  
  const results = [];
  
  for (const test of tests) {
    try {
      const result = await test.fn();
      results.push({ name: test.name, success: result });
    } catch (error) {
      results.push({ name: test.name, success: false, error: error.message });
    }
  }
  
  console.log('\n📊 测试结果汇总:');
  console.log('='.repeat(50));
  
  let passed = 0;
  let failed = 0;
  
  for (const result of results) {
    const status = result.success ? '✅ 通过' : '❌ 失败';
    console.log(`${result.name}: ${status}`);
    
    if (result.success) {
      passed++;
    } else {
      failed++;
      if (result.error) {
        console.log(`  错误: ${result.error}`);
      }
    }
  }
  
  console.log('='.repeat(50));
  console.log(`总计: ${tests.length} 个测试`);
  console.log(`通过: ${passed} 个`);
  console.log(`失败: ${failed} 个`);
  console.log(`成功率: ${((passed / tests.length) * 100).toFixed(1)}%`);
  
  if (failed === 0) {
    console.log('\n🎉 所有测试通过！');
  } else {
    console.log('\n⚠️ 部分测试失败，请检查错误信息');
  }
}

// 如果直接运行此文件，则执行测试
if (require.main === module) {
  runAllTests().catch(console.error);
}

export {
  testBasicConnection,
  testAccountInfo,
  testSubscription,
  testErrorHandling,
  testReconnection,
  runAllTests,
};
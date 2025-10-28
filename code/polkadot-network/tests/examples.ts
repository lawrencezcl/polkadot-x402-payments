/**
 * 波卡网络测试示例
 * 演示如何使用测试系统
 */

import { NetworkTestRunner } from './test-runner';
import { getEnvironmentConfig, loadTestConfig } from './test-config';
import { polkadotNetworkManager } from '../src';

async function basicConnectionTest() {
  console.log('🔌 基本连接测试示例\n');
  
  try {
    // 初始化网络管理器
    await polkadotNetworkManager.initialize({
      timeout: 15000,
      retryAttempts: 2
    });
    
    console.log('✅ 网络管理器初始化成功');
    
    // 测试基本连接
    const client = polkadotNetworkManager.getClient();
    console.log('✅ 客户端获取成功');
    
    // 获取网络状态
    const status = polkadotNetworkManager.getNetworkStatus();
    console.log('📊 网络状态:', status);
    
    // 获取性能指标
    const metrics = polkadotNetworkManager.getPerformanceMetrics();
    console.log('⚡ 性能指标:', metrics);
    
    // 测试API调用
    const blockNumber = await client.getLatestBlockNumber();
    console.log(`📦 最新区块号: ${blockNumber}`);
    
    const health = await client.getHealthStatus();
    console.log(`💚 健康状态:`, health);
    
    // 清理
    await polkadotNetworkManager.disconnect();
    console.log('✅ 清理完成\n');
    
  } catch (error) {
    console.error('❌ 基本连接测试失败:', error);
  }
}

async function networkSwitchingExample() {
  console.log('🔄 网络切换示例\n');
  
  try {
    await polkadotNetworkManager.initialize();
    
    const networks = ['polkadot', 'kusama', 'westend'];
    
    for (const networkName of networks) {
      console.log(`切换到 ${networkName}...`);
      
      await polkadotNetworkManager.switchNetwork(networkName);
      
      const currentNetwork = polkadotNetworkManager.getCurrentNetwork();
      console.log(`✅ 当前网络: ${currentNetwork?.name}`);
      
      // 测试基本API
      const client = polkadotNetworkManager.getClient();
      const blockNumber = await client.getLatestBlockNumber();
      console.log(`📦 ${networkName} 最新区块: ${blockNumber}`);
      
      // 等待一下
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    await polkadotNetworkManager.disconnect();
    console.log('✅ 网络切换测试完成\n');
    
  } catch (error) {
    console.error('❌ 网络切换测试失败:', error);
  }
}

async function performanceTestExample() {
  console.log('⚡ 性能测试示例\n');
  
  try {
    await polkadotNetworkManager.initialize();
    await polkadotNetworkManager.switchNetwork('polkadot');
    
    const client = polkadotNetworkManager.getClient();
    const responseTimes: number[] = [];
    
    console.log('进行5次API调用性能测试...');
    
    for (let i = 0; i < 5; i++) {
      const startTime = Date.now();
      
      try {
        await client.getLatestBlockNumber();
        const duration = Date.now() - startTime;
        responseTimes.push(duration);
        console.log(`  调用 ${i + 1}: ${duration}ms ✅`);
      } catch (error) {
        console.log(`  调用 ${i + 1}: 失败 ❌ - ${error.message}`);
      }
    }
    
    if (responseTimes.length > 0) {
      const avgTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      const minTime = Math.min(...responseTimes);
      const maxTime = Math.max(...responseTimes);
      
      console.log(`\n📊 性能统计:`);
      console.log(`   平均响应时间: ${avgTime.toFixed(2)}ms`);
      console.log(`   最快响应时间: ${minTime}ms`);
      console.log(`   最慢响应时间: ${maxTime}ms`);
      console.log(`   成功率: ${(responseTimes.length / 5 * 100).toFixed(1)}%`);
    }
    
    await polkadotNetworkManager.disconnect();
    console.log('✅ 性能测试完成\n');
    
  } catch (error) {
    console.error('❌ 性能测试失败:', error);
  }
}

async function customTestRunnerExample() {
  console.log('🏃 自定义测试运行器示例\n');
  
  try {
    // 创建自定义配置
    const config = getEnvironmentConfig('quick');
    console.log('📋 使用快速测试配置');
    console.log(`   启用网络: ${config.networks.enabled.join(', ')}`);
    console.log(`   超时时间: ${config.timeout}ms`);
    console.log(`   性能测试: ${config.performance.enabled ? '启用' : '禁用'}`);
    
    // 创建测试运行器
    const runner = new NetworkTestRunner();
    
    // 运行测试（这里只演示配置，实际运行会执行完整测试）
    console.log('🚀 开始执行测试...');
    
    // 注意：这里不实际运行完整测试，只演示配置过程
    console.log('✅ 测试配置完成（演示模式）\n');
    
  } catch (error) {
    console.error('❌ 自定义测试运行器失败:', error);
  }
}

async function errorHandlingExample() {
  console.log('🚨 错误处理示例\n');
  
  try {
    await polkadotNetworkManager.initialize();
    
    // 测试无效网络切换
    console.log('测试无效网络切换...');
    try {
      await polkadotNetworkManager.switchNetwork('invalid-network');
      console.log('❌ 应该抛出错误但没有');
    } catch (error) {
      console.log('✅ 正确捕获无效网络错误:', error.message);
    }
    
    // 测试无效地址余额查询
    console.log('\n测试无效地址余额查询...');
    try {
      const client = polkadotNetworkManager.getClient();
      await client.getBalance('invalid-address');
      console.log('❌ 应该抛出错误但没有');
    } catch (error) {
      console.log('✅ 正确捕获无效地址错误:', error.message);
    }
    
    // 测试API未初始化时的调用
    console.log('\n测试API未初始化时的调用...');
    const tempClient = new (require('../src/client/substrate-client').SubstrateClient)();
    try {
      await tempClient.getLatestBlockNumber();
      console.log('❌ 应该抛出错误但没有');
    } catch (error) {
      console.log('✅ 正确捕获API未初始化错误:', error.message);
    }
    
    await polkadotNetworkManager.disconnect();
    console.log('\n✅ 错误处理测试完成\n');
    
  } catch (error) {
    console.error('❌ 错误处理测试失败:', error);
  }
}

async function monitoringExample() {
  console.log('📊 监控示例\n');
  
  try {
    await polkadotNetworkManager.initialize();
    await polkadotNetworkManager.switchNetwork('polkadot');
    
    // 获取详细统计信息
    const stats = polkadotNetworkManager.getNetworkStats();
    console.log('📈 网络统计信息:');
    console.log(`   当前网络: ${stats.currentNetwork}`);
    console.log(`   连接状态: ${stats.isConnected ? '已连接' : '未连接'}`);
    console.log(`   网络状态: ${stats.networkStatus}`);
    console.log(`   钱包统计: ${JSON.stringify(stats.walletStats, null, 2)}`);
    
    // 获取性能指标
    const metrics = polkadotNetworkManager.getPerformanceMetrics();
    console.log('\n⚡ 性能指标:');
    console.log(`   响应时间: ${metrics.responseTime}ms`);
    console.log(`   吞吐量: ${metrics.throughput}`);
    console.log(`   错误率: ${(metrics.errorRate * 100).toFixed(2)}%`);
    console.log(`   成功率: ${(metrics.successRate * 100).toFixed(2)}%`);
    
    // 执行健康检查
    const health = await polkadotNetworkManager.healthCheck();
    console.log('\n💚 健康检查结果:');
    console.log(`   整体状态: ${health.overall}`);
    console.log(`   网络状态: ${health.network}`);
    console.log(`   性能状态: ${health.performance}`);
    console.log(`   客户端状态: ${health.client}`);
    
    await polkadotNetworkManager.disconnect();
    console.log('\n✅ 监控示例完成\n');
    
  } catch (error) {
    console.error('❌ 监控示例失败:', error);
  }
}

async function main() {
  console.log('🎯 波卡网络测试示例\n');
  console.log('=' * 50);
  
  try {
    // 运行各种示例
    await basicConnectionTest();
    await new Promise(resolve => setTimeout(resolve, 2000)); // 等待2秒
    
    await networkSwitchingExample();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await performanceTestExample();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await customTestRunnerExample();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await errorHandlingExample();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await monitoringExample();
    
    console.log('🎉 所有示例执行完成！');
    console.log('\n💡 提示:');
    console.log('   - 使用 "node tests/run-tests.js --env quick" 运行快速测试');
    console.log('   - 使用 "node tests/run-tests.js --env testing" 运行完整测试');
    console.log('   - 查看 "tests/README.md" 了解更多使用方法');
    
  } catch (error) {
    console.error('💥 示例执行失败:', error);
  }
}

// 如果直接运行此文件，则执行示例
if (require.main === module) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export {
  basicConnectionTest,
  networkSwitchingExample,
  performanceTestExample,
  customTestRunnerExample,
  errorHandlingExample,
  monitoringExample,
  main
};
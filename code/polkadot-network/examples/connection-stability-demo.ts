/**
 * 网络连接稳定性测试套件演示脚本
 * 展示如何使用网络健康检查工具和测试套件
 */

import { NetworkHealthChecker, NetworkStabilityTester, TestReportGenerator } from '../utils/network-health';
import { NETWORKS } from '../src/config/networks';
import { NetworkConfig } from '../src/types';

/**
 * 演示网络健康检查功能
 */
async function demonstrateHealthCheck() {
  console.log('\n=== 连接健康检查演示 ===');
  
  const healthChecker = new NetworkHealthChecker();
  const config = NETWORKS.westend;
  
  try {
    console.log(`检查网络: ${config.name}`);
    console.log(`端点: ${config.wsEndpoint}`);
    
    const healthCheck = await healthChecker.performHealthCheck(config, {
      timeout: 10000,
      retryAttempts: 1
    });
    
    console.log('\n健康检查结果:');
    console.log(`  状态: ${healthCheck.isHealthy ? '✅ 健康' : '❌ 不健康'}`);
    console.log(`  响应时间: ${healthCheck.responseTime}ms`);
    console.log(`  最后检查: ${new Date(healthCheck.lastCheck).toLocaleString()}`);
    
    if (healthCheck.error) {
      console.log(`  错误: ${healthCheck.error}`);
    }
    
  } catch (error) {
    console.error('健康检查失败:', error);
  }
}

/**
 * 演示延迟监控功能
 */
async function demonstrateLatencyMonitoring() {
  console.log('\n=== 网络延迟监控演示 ===');
  
  const healthChecker = new NetworkHealthChecker();
  const config = NETWORKS.westend;
  
  try {
    console.log(`监控网络延迟: ${config.name}`);
    console.log('监控持续时间: 10秒, 间隔: 2秒');
    
    const latencies = await healthChecker.monitorLatency(config, 10000, 2000);
    
    console.log('\n延迟监控结果:');
    console.log(`  总测量次数: ${latencies.length}`);
    
    const validLatencies = latencies.filter(l => l > 0);
    const failedLatencies = latencies.filter(l => l === -1);
    
    if (validLatencies.length > 0) {
      const avgLatency = validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length;
      const minLatency = Math.min(...validLatencies);
      const maxLatency = Math.max(...validLatencies);
      
      console.log(`  成功测量: ${validLatencies.length} 次`);
      console.log(`  失败测量: ${failedLatencies.length} 次`);
      console.log(`  平均延迟: ${avgLatency.toFixed(2)}ms`);
      console.log(`  最小延迟: ${minLatency}ms`);
      console.log(`  最大延迟: ${maxLatency}ms`);
      
      // 延迟分布
      const ranges = [
        { name: '< 500ms', count: 0 },
        { name: '500-1000ms', count: 0 },
        { name: '1000-2000ms', count: 0 },
        { name: '> 2000ms', count: 0 }
      ];
      
      validLatencies.forEach(latency => {
        if (latency < 500) ranges[0].count++;
        else if (latency < 1000) ranges[1].count++;
        else if (latency < 2000) ranges[2].count++;
        else ranges[3].count++;
      });
      
      console.log('\n  延迟分布:');
      ranges.forEach(range => {
        console.log(`    ${range.name}: ${range.count} 次`);
      });
    } else {
      console.log('  所有延迟测量都失败了');
    }
    
  } catch (error) {
    console.error('延迟监控失败:', error);
  }
}

/**
 * 演示重连机制测试
 */
async function demonstrateReconnection() {
  console.log('\n=== 断线重连机制演示 ===');
  
  const healthChecker = new NetworkHealthChecker();
  const config = NETWORKS.westend;
  
  const reconnectConfig = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 5000,
    backoffMultiplier: 2,
    jitterFactor: 0.1
  };
  
  try {
    console.log(`测试重连机制: ${config.name}`);
    console.log(`最大尝试次数: ${reconnectConfig.maxAttempts}`);
    console.log(`基础延迟: ${reconnectConfig.baseDelay}ms`);
    console.log(`最大延迟: ${reconnectConfig.maxDelay}ms`);
    
    const result = await healthChecker.testReconnection(config, reconnectConfig);
    
    console.log('\n重连测试结果:');
    console.log(`  结果: ${result.success ? '✅ 成功' : '❌ 失败'}`);
    console.log(`  尝试次数: ${result.attempts}`);
    console.log(`  总耗时: ${result.totalTime}ms`);
    
    if (result.errors.length > 0) {
      console.log('\n  错误信息:');
      result.errors.forEach((error, index) => {
        console.log(`    ${index + 1}. ${error}`);
      });
    }
    
    // 显示重连延迟序列
    console.log('\n  重连延迟序列:');
    for (let i = 0; i < reconnectConfig.maxAttempts; i++) {
      const delay = reconnectConfig.baseDelay * Math.pow(reconnectConfig.backoffMultiplier, i);
      const maxDelay = Math.min(delay, reconnectConfig.maxDelay);
      const jitter = maxDelay * reconnectConfig.jitterFactor * Math.random();
      const finalDelay = Math.floor(maxDelay + jitter);
      console.log(`    尝试 ${i + 1}: ${finalDelay}ms`);
    }
    
  } catch (error) {
    console.error('重连测试失败:', error);
  }
}

/**
 * 演示并发连接测试
 */
async function demonstrateConcurrentConnections() {
  console.log('\n=== 多网络并发连接演示 ===');
  
  const healthChecker = new NetworkHealthChecker();
  const configs = [NETWORKS.westend, NETWORKS.kusama].filter(Boolean);
  
  if (configs.length === 0) {
    console.log('没有可用的测试网络配置');
    return;
  }
  
  try {
    console.log(`测试 ${configs.length} 个网络的并发连接`);
    console.log(`最大并发数: 2`);
    
    const results = await healthChecker.testConcurrentConnections(configs, 2);
    
    console.log('\n并发连接结果:');
    
    results.forEach((result, index) => {
      console.log(`\n  网络 ${index + 1}: ${configs[index].name}`);
      console.log(`    端点: ${result.endpoint}`);
      console.log(`    成功连接: ${result.successCount}`);
      console.log(`    失败连接: ${result.failureCount}`);
      console.log(`    平均延迟: ${result.averageLatency}ms`);
      
      if (result.errors.length > 0) {
        console.log(`    错误: ${result.errors.join(', ')}`);
      }
    });
    
    // 统计总体结果
    const totalSuccess = results.reduce((sum, r) => sum + r.successCount, 0);
    const totalFailure = results.reduce((sum, r) => sum + r.failureCount, 0);
    const avgLatency = results
      .filter(r => r.averageLatency > 0)
      .reduce((sum, r, _, arr) => sum + r.averageLatency / arr.length, 0);
    
    console.log('\n  总体统计:');
    console.log(`    总成功连接: ${totalSuccess}`);
    console.log(`    总失败连接: ${totalFailure}`);
    console.log(`    平均延迟: ${avgLatency.toFixed(2)}ms`);
    console.log(`    成功率: ${((totalSuccess / (totalSuccess + totalFailure)) * 100).toFixed(1)}%`);
    
  } catch (error) {
    console.error('并发连接测试失败:', error);
  }
}

/**
 * 演示质量报告生成
 */
async function demonstrateQualityReport() {
  console.log('\n=== 连接质量报告演示 ===');
  
  const healthChecker = new NetworkHealthChecker();
  const config = NETWORKS.westend;
  
  try {
    console.log(`生成质量报告: ${config.name}`);
    
    // 执行多次健康检查以生成数据
    console.log('执行健康检查以收集数据...');
    for (let i = 0; i < 3; i++) {
      await healthChecker.performHealthCheck(config);
      console.log(`  完成检查 ${i + 1}/3`);
    }
    
    const report = healthChecker.generateQualityReport(config.wsEndpoint);
    
    console.log('\n连接质量报告:');
    console.log(`  生成时间: ${new Date(report.timestamp).toLocaleString()}`);
    console.log(`  端点: ${report.endpoint}`);
    console.log(`  总体质量: ${report.quality.overall.toUpperCase()}`);
    console.log(`  质量评分: ${report.quality.score}/100`);
    
    console.log('\n  详细指标:');
    const metrics = report.quality.metrics;
    console.log(`    连接成功率: ${(metrics.connectivity * 100).toFixed(1)}%`);
    console.log(`    平均延迟: ${metrics.latency.toFixed(0)}ms`);
    console.log(`    可用性: ${(metrics.availability * 100).toFixed(1)}%`);
    console.log(`    稳定性: ${(metrics.stability * 100).toFixed(1)}%`);
    console.log(`    错误率: ${(metrics.errorRate * 100).toFixed(1)}%`);
    
    console.log('\n  优化建议:');
    report.recommendations.forEach((rec, index) => {
      console.log(`    ${index + 1}. ${rec}`);
    });
    
    console.log('\n  测试结果摘要:');
    console.log(`    连接测试: ${report.testResults.connectivity ? '✅ 通过' : '❌ 失败'}`);
    console.log(`    延迟测试: ${report.testResults.latency}ms`);
    console.log(`    重连测试: ${report.testResults.reconnection ? '✅ 通过' : '❌ 失败'}`);
    
    console.log('\n  元数据:');
    console.log(`    测试持续时间: ${report.metadata.testDuration}ms`);
    console.log(`    总测试次数: ${report.metadata.totalTests}`);
    console.log(`    通过测试次数: ${report.metadata.passedTests}`);
    
  } catch (error) {
    console.error('质量报告生成失败:', error);
  }
}

/**
 * 演示持续监控功能
 */
async function demonstrateContinuousMonitoring() {
  console.log('\n=== 持续监控演示 ===');
  
  const healthChecker = new NetworkHealthChecker();
  const configs = [NETWORKS.westend].filter(Boolean);
  
  if (configs.length === 0) {
    console.log('没有可用的测试网络配置');
    return;
  }
  
  try {
    console.log(`开始持续监控: ${configs.length} 个网络`);
    console.log('监控间隔: 3秒');
    console.log('演示持续时间: 10秒');
    
    // 开始监控
    healthChecker.startMonitoring(configs, 3000);
    
    // 等待10秒
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    // 停止监控
    healthChecker.stopMonitoring();
    
    // 显示监控结果
    const history = healthChecker.getHealthHistory(configs[0].wsEndpoint);
    
    console.log('\n监控结果:');
    console.log(`  监控周期数: ${history.length}`);
    
    if (history.length > 0) {
      const successfulChecks = history.filter(h => h.connectivity > 0).length;
      const avgLatency = history
        .filter(h => h.latency > 0)
        .reduce((sum, h) => sum + h.latency, 0) / history.filter(h => h.latency > 0).length;
      
      console.log(`  成功检查: ${successfulChecks}/${history.length}`);
      console.log(`  平均延迟: ${avgLatency.toFixed(2)}ms`);
      console.log(`  成功率: ${((successfulChecks / history.length) * 100).toFixed(1)}%`);
    }
    
  } catch (error) {
    console.error('持续监控演示失败:', error);
  }
}

/**
 * 演示完整测试套件
 */
async function demonstrateFullTestSuite() {
  console.log('\n=== 完整测试套件演示 ===');
  
  const tester = new NetworkStabilityTester();
  const configs = [NETWORKS.westend].filter(Boolean);
  
  if (configs.length === 0) {
    console.log('没有可用的测试网络配置');
    return;
  }
  
  try {
    console.log(`运行完整测试套件: ${configs.length} 个网络`);
    console.log('这将包括健康检查、延迟监控、重连测试等...');
    
    const reports = await tester.runFullTestSuite(configs);
    
    console.log('\n完整测试套件结果:');
    
    reports.forEach((report, index) => {
      console.log(`\n  网络 ${index + 1}: ${configs[index].name}`);
      console.log(`    质量评分: ${report.quality.score}/100`);
      console.log(`    质量等级: ${report.quality.overall.toUpperCase()}`);
      console.log(`    连接测试: ${report.testResults.connectivity ? '✅' : '❌'}`);
      console.log(`    重连测试: ${report.testResults.reconnection ? '✅' : '❌'}`);
      console.log(`    建议数量: ${report.recommendations.length}`);
    });
    
    // 生成测试报告
    console.log('\n生成测试报告...');
    const htmlReport = TestReportGenerator.generateHTMLReport(reports);
    const jsonReport = TestReportGenerator.generateJSONReport(reports);
    
    console.log('  HTML报告长度:', htmlReport.length, '字符');
    console.log('  JSON报告长度:', jsonReport.length, '字符');
    
  } catch (error) {
    console.error('完整测试套件演示失败:', error);
  }
}

/**
 * 主函数 - 运行所有演示
 */
async function main() {
  console.log('网络连接稳定性测试套件演示');
  console.log('=====================================');
  
  try {
    await demonstrateHealthCheck();
    await demonstrateLatencyMonitoring();
    await demonstrateReconnection();
    await demonstrateConcurrentConnections();
    await demonstrateQualityReport();
    await demonstrateContinuousMonitoring();
    await demonstrateFullTestSuite();
    
    console.log('\n=====================================');
    console.log('演示完成！');
    console.log('\n要运行实际的测试套件，请执行:');
    console.log('  npm test -- connection-stability-tests.ts');
    console.log('\n或运行特定测试:');
    console.log('  npm test -- --testNamePattern="连接健康检查测试"');
    
  } catch (error) {
    console.error('演示过程中发生错误:', error);
  }
}

// 如果直接运行此文件，则执行演示
if (require.main === module) {
  main().catch(console.error);
}

export {
  demonstrateHealthCheck,
  demonstrateLatencyMonitoring,
  demonstrateReconnection,
  demonstrateConcurrentConnections,
  demonstrateQualityReport,
  demonstrateContinuousMonitoring,
  demonstrateFullTestSuite,
  main
};
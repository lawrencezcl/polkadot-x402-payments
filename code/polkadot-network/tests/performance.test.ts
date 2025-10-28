/**
 * 网络性能测试
 * 测试网络的响应时间、吞吐量和稳定性
 */

import { polkadotNetworkManager } from '../src';
import { NETWORKS } from '../src/config/networks';

interface PerformanceMetrics {
  network: string;
  endpoint: string;
  responseTime: number;
  successRate: number;
  errorRate: number;
  throughput: number;
  healthScore: number;
  timestamp: Date;
}

describe('网络性能测试', () => {
  const testTimeout = 60000; // 60秒超时
  const performanceResults: PerformanceMetrics[] = [];

  beforeAll(async () => {
    await polkadotNetworkManager.initialize({
      timeout: 15000,
      retryAttempts: 2
    });
  });

  afterAll(async () => {
    await polkadotNetworkManager.disconnect();
    
    // 生成性能报告
    generatePerformanceReport();
  });

  describe('连接性能测试', () => {
    const testNetworks = ['polkadot', 'kusama', 'westend'];

    testNetworks.forEach(networkName => {
      test(
        `${networkName} 网络连接性能测试`,
        async () => {
          console.log(`\n=== ${networkName} 网络性能测试 ===`);
          
          const networkConfig = NETWORKS[networkName];
          const responseTimes: number[] = [];
          let successCount = 0;
          let errorCount = 0;
          
          // 进行10次连接测试
          for (let i = 0; i < 10; i++) {
            const client = new (require('../src/client/substrate-client').SubstrateClient)();
            const startTime = Date.now();
            
            try {
              await client.connect(networkConfig, {}, {
                timeout: 10000,
                retryAttempts: 0
              });
              
              const responseTime = Date.now() - startTime;
              responseTimes.push(responseTime);
              successCount++;
              
              // 验证连接质量
              const health = await client.getHealthStatus();
              expect(health.isConnected).toBe(true);
              
              console.log(`连接 ${i + 1}: ${responseTime}ms ✅`);
              
              await client.disconnect();
            } catch (error) {
              errorCount++;
              const responseTime = Date.now() - startTime;
              responseTimes.push(responseTime);
              console.log(`连接 ${i + 1}: ${responseTime}ms ❌ - ${error.message}`);
            }
          }
          
          // 计算性能指标
          const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
          const minResponseTime = Math.min(...responseTimes);
          const maxResponseTime = Math.max(...responseTimes);
          const successRate = successCount / (successCount + errorCount);
          const errorRate = errorCount / (successCount + errorCount);
          
          // 性能评估
          const healthScore = calculateHealthScore(avgResponseTime, successRate);
          
          const metrics: PerformanceMetrics = {
            network: networkName,
            endpoint: networkConfig.wsEndpoint,
            responseTime: avgResponseTime,
            successRate,
            errorRate,
            throughput: successCount / 10, // 每秒成功连接数
            healthScore,
            timestamp: new Date()
          };
          
          performanceResults.push(metrics);
          
          // 性能断言
          expect(avgResponseTime).toBeLessThan(10000); // 平均响应时间 < 10秒
          expect(successRate).toBeGreaterThan(0.8); // 成功率 > 80%
          expect(healthScore).toBeGreaterThan(0.6); // 健康分数 > 60%
          
          console.log(`${networkName} 性能结果:`, {
            avgResponseTime: `${avgResponseTime.toFixed(2)}ms`,
            minResponseTime: `${minResponseTime}ms`,
            maxResponseTime: `${maxResponseTime}ms`,
            successRate: `${(successRate * 100).toFixed(1)}%`,
            errorRate: `${(errorRate * 100).toFixed(1)}%`,
            healthScore: `${(healthScore * 100).toFixed(1)}%`
          });
        },
        testTimeout
      );
    });
  });

  describe('API响应性能测试', () => {
    const testNetworks = ['polkadot', 'kusama'];

    testNetworks.forEach(networkName => {
      test(
        `${networkName} API响应性能测试`,
        async () => {
          await polkadotNetworkManager.switchNetwork(networkName);
          
          const client = polkadotNetworkManager.getClient();
          const apiOperations = [
            { name: 'getLatestBlockNumber', operation: () => client.getLatestBlockNumber() },
            { name: 'getBlock', operation: () => client.getBlock() },
            { name: 'getHealthStatus', operation: () => client.getHealthStatus() },
            { name: 'getNetworkInfo', operation: () => client.getNetworkInfo() }
          ];
          
          for (const apiOp of apiOperations) {
            const responseTimes: number[] = [];
            const successCount = 5; // 测试5次
            
            for (let i = 0; i < successCount; i++) {
              const startTime = Date.now();
              
              try {
                await apiOp.operation();
                const responseTime = Date.now() - startTime;
                responseTimes.push(responseTime);
              } catch (error) {
                console.error(`${networkName} ${apiOp.name} 第${i + 1}次调用失败:`, error.message);
              }
            }
            
            if (responseTimes.length > 0) {
              const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
              const minResponseTime = Math.min(...responseTimes);
              const maxResponseTime = Math.max(...responseTimes);
              
              console.log(`${networkName} ${apiOp.name}:`, {
                avg: `${avgResponseTime.toFixed(2)}ms`,
                min: `${minResponseTime}ms`,
                max: `${maxResponseTime}ms`,
                samples: responseTimes.length
              });
              
              // 性能断言
              expect(avgResponseTime).toBeLessThan(5000); // 平均响应时间 < 5秒
            }
          }
        },
        testTimeout
      );
    });
  });

  describe('并发性能测试', () => {
    test('应该能够处理并发API调用', async () => {
      await polkadotNetworkManager.switchNetwork('polkadot');
      const client = polkadotNetworkManager.getClient();
      
      const concurrentCalls = 10;
      const startTime = Date.now();
      
      const promises = Array.from({ length: concurrentCalls }, (_, i) => 
        client.getLatestBlockNumber().then(result => ({
          index: i,
          result,
          time: Date.now() - startTime
        })).catch(error => ({
          index: i,
          error: error.message,
          time: Date.now() - startTime
        }))
      );
      
      const results = await Promise.all(promises);
      const totalTime = Date.now() - startTime;
      
      const successCount = results.filter(r => !r.error).length;
      const successRate = successCount / concurrentCalls;
      
      console.log('并发性能测试结果:', {
        totalTime: `${totalTime}ms`,
        concurrentCalls,
        successCount,
        successRate: `${(successRate * 100).toFixed(1)}%`,
        avgTimePerCall: `${(totalTime / concurrentCalls).toFixed(2)}ms`
      });
      
      // 性能断言
      expect(successRate).toBeGreaterThan(0.8); // 成功率 > 80%
      expect(totalTime).toBeLessThan(30000); // 总时间 < 30秒
    });
  });

  describe('稳定性测试', () => {
    test('网络连接应该保持稳定', async () => {
      await polkadotNetworkManager.switchNetwork('westend');
      
      const testDuration = 30000; // 30秒测试
      const checkInterval = 5000; // 每5秒检查一次
      const checks = Math.floor(testDuration / checkInterval);
      
      let stableConnections = 0;
      
      for (let i = 0; i < checks; i++) {
        await new Promise(resolve => setTimeout(resolve, checkInterval));
        
        const isConnected = polkadotNetworkManager.isConnected();
        const status = polkadotNetworkManager.getNetworkStatus();
        
        if (isConnected && status.isConnected) {
          stableConnections++;
        }
        
        console.log(`稳定性检查 ${i + 1}/${checks}: ${isConnected ? '✅' : '❌'}`);
      }
      
      const stabilityRate = stableConnections / checks;
      
      console.log(`稳定性测试结果: ${(stabilityRate * 100).toFixed(1)}% (${stableConnections}/${checks})`);
      
      // 稳定性断言
      expect(stabilityRate).toBeGreaterThan(0.9); // 稳定性 > 90%
    });
  });

  describe('内存使用测试', () => {
    test('内存使用应该在合理范围内', async () => {
      if (typeof process !== 'undefined' && process.memoryUsage) {
        const initialMemory = process.memoryUsage();
        
        // 执行一系列操作
        await polkadotNetworkManager.switchNetwork('polkadot');
        const client = polkadotNetworkManager.getClient();
        
        for (let i = 0; i < 10; i++) {
          await client.getLatestBlockNumber();
          await client.getBlock();
          await client.getHealthStatus();
        }
        
        // 强制垃圾回收（如果可用）
        if (global.gc) {
          global.gc();
        }
        
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const finalMemory = process.memoryUsage();
        const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
        
        console.log('内存使用情况:', {
          initial: `${(initialMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
          final: `${(finalMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
          increase: `${(memoryIncrease / 1024 / 1024).toFixed(2)}MB`
        });
        
        // 内存增长应该在合理范围内（< 100MB）
        expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024);
      } else {
        console.log('内存使用测试跳过（环境不支持）');
      }
    });
  });

  /**
   * 计算健康分数
   */
  function calculateHealthScore(avgResponseTime: number, successRate: number): number {
    // 响应时间分数 (0-1)
    const responseScore = Math.max(0, 1 - (avgResponseTime / 10000));
    
    // 成功率分数 (0-1)
    const successScore = successRate;
    
    // 综合分数
    return (responseScore * 0.4 + successScore * 0.6);
  }

  /**
   * 生成性能报告
   */
  function generatePerformanceReport(): void {
    console.log('\n=== 网络性能测试报告 ===');
    
    if (performanceResults.length === 0) {
      console.log('没有性能测试结果');
      return;
    }
    
    // 按网络分组
    const networkGroups = performanceResults.reduce((groups, result) => {
      if (!groups[result.network]) {
        groups[result.network] = [];
      }
      groups[result.network].push(result);
      return groups;
    }, {} as Record<string, PerformanceMetrics[]>);
    
    Object.entries(networkGroups).forEach(([network, results]) => {
      console.log(`\n${network.toUpperCase()} 网络:`);
      
      results.forEach((result, index) => {
        console.log(`  端点 ${index + 1}: ${result.endpoint}`);
        console.log(`    平均响应时间: ${result.responseTime.toFixed(2)}ms`);
        console.log(`    成功率: ${(result.successRate * 100).toFixed(1)}%`);
        console.log(`    健康分数: ${(result.healthScore * 100).toFixed(1)}%`);
        console.log(`    吞吐量: ${result.throughput.toFixed(2)} ops/sec`);
      });
      
      // 计算网络平均性能
      const avgResponseTime = results.reduce((sum, r) => sum + r.responseTime, 0) / results.length;
      const avgSuccessRate = results.reduce((sum, r) => sum + r.successRate, 0) / results.length;
      const avgHealthScore = results.reduce((sum, r) => sum + r.healthScore, 0) / results.length;
      
      console.log(`  网络平均性能:`);
      console.log(`    平均响应时间: ${avgResponseTime.toFixed(2)}ms`);
      console.log(`    平均成功率: ${(avgSuccessRate * 100).toFixed(1)}%`);
      console.log(`    平均健康分数: ${(avgHealthScore * 100).toFixed(1)}%`);
    });
    
    // 整体性能评估
    const overallAvgResponseTime = performanceResults.reduce((sum, r) => sum + r.responseTime, 0) / performanceResults.length;
    const overallAvgSuccessRate = performanceResults.reduce((sum, r) => sum + r.successRate, 0) / performanceResults.length;
    const overallAvgHealthScore = performanceResults.reduce((sum, r) => sum + r.healthScore, 0) / performanceResults.length;
    
    console.log(`\n整体性能评估:`);
    console.log(`  平均响应时间: ${overallAvgResponseTime.toFixed(2)}ms`);
    console.log(`  平均成功率: ${(overallAvgSuccessRate * 100).toFixed(1)}%`);
    console.log(`  平均健康分数: ${(overallAvgHealthScore * 100).toFixed(1)}%`);
    
    // 性能等级评估
    let performanceGrade = 'F';
    if (overallAvgHealthScore >= 0.9) performanceGrade = 'A';
    else if (overallAvgHealthScore >= 0.8) performanceGrade = 'B';
    else if (overallAvgHealthScore >= 0.7) performanceGrade = 'C';
    else if (overallAvgHealthScore >= 0.6) performanceGrade = 'D';
    
    console.log(`  性能等级: ${performanceGrade}`);
  }
});
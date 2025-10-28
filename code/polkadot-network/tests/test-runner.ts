/**
 * 波卡网络测试运行器
 * 执行所有网络测试并生成综合报告
 */

import { polkadotNetworkManager } from '../src';
import { NETWORKS, NETWORK_ENDPOINTS } from '../src/config/networks';
import * as fs from 'fs';
import * as path from 'path';

interface TestResult {
  testSuite: string;
  testName: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
  network?: string;
}

interface TestReport {
  timestamp: Date;
  summary: {
    totalTests: number;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
  };
  networkTests: {
    [networkName: string]: {
      endpoints: number;
      workingEndpoints: number;
      averageResponseTime: number;
      successRate: number;
    };
  };
  performanceMetrics: {
    [networkName: string]: {
      avgResponseTime: number;
      successRate: number;
      healthScore: number;
      throughput: number;
    };
  };
  testResults: TestResult[];
  recommendations: string[];
}

class NetworkTestRunner {
  private results: TestResult[] = [];
  private startTime: number = 0;

  async runAllTests(): Promise<TestReport> {
    console.log('🚀 开始波卡网络连接测试...\n');
    this.startTime = Date.now();

    try {
      // 初始化网络管理器
      await this.initializeTests();

      // 执行各类测试
      await this.runConnectionTests();
      await this.runSwitchingTests();
      await this.runAPITests();
      await this.runPerformanceTests();

      // 生成报告
      const report = await this.generateReport();
      
      // 保存报告
      await this.saveReport(report);
      
      console.log('\n✅ 所有测试完成！');
      return report;

    } catch (error) {
      console.error('❌ 测试执行失败:', error);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  private async initializeTests(): Promise<void> {
    console.log('📋 初始化测试环境...');
    
    try {
      await polkadotNetworkManager.initialize({
        timeout: 15000,
        retryAttempts: 2
      });
      
      console.log('✅ 网络管理器初始化成功\n');
    } catch (error) {
      console.error('❌ 网络管理器初始化失败:', error);
      throw error;
    }
  }

  private async runConnectionTests(): Promise<void> {
    console.log('🔌 执行网络连接测试...');
    
    const testNetworks = ['polkadot', 'kusama', 'westend'];
    
    for (const networkName of testNetworks) {
      const endpoints = NETWORK_ENDPOINTS[networkName] || [];
      console.log(`\n测试 ${networkName} 网络 (${endpoints.length} 个端点)`);
      
      for (let i = 0; i < endpoints.length; i++) {
        const endpoint = endpoints[i];
        const testStartTime = Date.now();
        
        try {
          await this.testEndpoint(networkName, endpoint);
          const duration = Date.now() - testStartTime;
          
          this.results.push({
            testSuite: 'Connection Tests',
            testName: `${networkName} endpoint ${i + 1}`,
            status: 'passed',
            duration,
            network: networkName
          });
          
          console.log(`  ✅ 端点 ${i + 1}: ${endpoint} (${duration}ms)`);
        } catch (error) {
          const duration = Date.now() - testStartTime;
          
          this.results.push({
            testSuite: 'Connection Tests',
            testName: `${networkName} endpoint ${i + 1}`,
            status: 'failed',
            duration,
            error: error.message,
            network: networkName
          });
          
          console.log(`  ❌ 端点 ${i + 1}: ${endpoint} (${duration}ms) - ${error.message}`);
        }
      }
    }
    
    console.log('✅ 网络连接测试完成\n');
  }

  private async runSwitchingTests(): Promise<void> {
    console.log('🔄 执行网络切换测试...');
    
    const networks = ['polkadot', 'kusama', 'westend', 'rococo'];
    
    for (const networkName of networks) {
      const testStartTime = Date.now();
      
      try {
        await polkadotNetworkManager.switchNetwork(networkName);
        
        // 验证切换成功
        const currentNetwork = polkadotNetworkManager.getCurrentNetwork();
        if (currentNetwork?.name !== networkName) {
          throw new Error(`网络切换失败，期望: ${networkName}, 实际: ${currentNetwork?.name}`);
        }
        
        // 验证连接状态
        if (!polkadotNetworkManager.isConnected()) {
          throw new Error('网络切换后连接断开');
        }
        
        // 测试基本API功能
        const client = polkadotNetworkManager.getClient();
        await client.getLatestBlockNumber();
        
        const duration = Date.now() - testStartTime;
        
        this.results.push({
          testSuite: 'Network Switching Tests',
          testName: `Switch to ${networkName}`,
          status: 'passed',
          duration,
          network: networkName
        });
        
        console.log(`  ✅ 切换到 ${networkName} (${duration}ms)`);
      } catch (error) {
        const duration = Date.now() - testStartTime;
        
        this.results.push({
          testSuite: 'Network Switching Tests',
          testName: `Switch to ${networkName}`,
          status: 'failed',
          duration,
          error: error.message,
          network: networkName
        });
        
        console.log(`  ❌ 切换到 ${networkName} (${duration}ms) - ${error.message}`);
      }
    }
    
    console.log('✅ 网络切换测试完成\n');
  }

  private async runAPITests(): Promise<void> {
    console.log('🔧 执行API功能测试...');
    
    const testNetworks = ['polkadot', 'kusama', 'westend'];
    const apiOperations = [
      'getLatestBlockNumber',
      'getBlock',
      'getHealthStatus',
      'getNetworkInfo'
    ];
    
    for (const networkName of testNetworks) {
      console.log(`\n测试 ${networkName} 网络API功能`);
      
      try {
        await polkadotNetworkManager.switchNetwork(networkName);
        const client = polkadotNetworkManager.getClient();
        
        for (const operation of apiOperations) {
          const testStartTime = Date.now();
          
          try {
            switch (operation) {
              case 'getLatestBlockNumber':
                await client.getLatestBlockNumber();
                break;
              case 'getBlock':
                await client.getBlock();
                break;
              case 'getHealthStatus':
                await client.getHealthStatus();
                break;
              case 'getNetworkInfo':
                await client.getNetworkInfo();
                break;
            }
            
            const duration = Date.now() - testStartTime;
            
            this.results.push({
              testSuite: 'API Functionality Tests',
              testName: `${networkName} ${operation}`,
              status: 'passed',
              duration,
              network: networkName
            });
            
            console.log(`    ✅ ${operation} (${duration}ms)`);
          } catch (error) {
            const duration = Date.now() - testStartTime;
            
            this.results.push({
              testSuite: 'API Functionality Tests',
              testName: `${networkName} ${operation}`,
              status: 'failed',
              duration,
              error: error.message,
              network: networkName
            });
            
            console.log(`    ❌ ${operation} (${duration}ms) - ${error.message}`);
          }
        }
      } catch (error) {
        console.log(`  ❌ ${networkName} 网络切换失败: ${error.message}`);
      }
    }
    
    console.log('✅ API功能测试完成\n');
  }

  private async runPerformanceTests(): Promise<void> {
    console.log('⚡ 执行性能测试...');
    
    const testNetworks = ['polkadot', 'kusama'];
    
    for (const networkName of testNetworks) {
      console.log(`\n测试 ${networkName} 网络性能`);
      
      try {
        await polkadotNetworkManager.switchNetwork(networkName);
        const client = polkadotNetworkManager.getClient();
        
        // 响应时间测试
        const responseTimes: number[] = [];
        const successCount = 5;
        
        for (let i = 0; i < successCount; i++) {
          const testStartTime = Date.now();
          
          try {
            await client.getLatestBlockNumber();
            const duration = Date.now() - testStartTime;
            responseTimes.push(duration);
          } catch (error) {
            console.log(`  ❌ 性能测试 ${i + 1} 失败: ${error.message}`);
          }
        }
        
        if (responseTimes.length > 0) {
          const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
          const successRate = responseTimes.length / successCount;
          
          this.results.push({
            testSuite: 'Performance Tests',
            testName: `${networkName} performance`,
            status: 'passed',
            duration: avgResponseTime,
            network: networkName
          });
          
          console.log(`  ✅ ${networkName} 平均响应时间: ${avgResponseTime.toFixed(2)}ms, 成功率: ${(successRate * 100).toFixed(1)}%`);
        } else {
          this.results.push({
            testSuite: 'Performance Tests',
            testName: `${networkName} performance`,
            status: 'failed',
            duration: 0,
            error: 'No successful tests',
            network: networkName
          });
          
          console.log(`  ❌ ${networkName} 性能测试失败`);
        }
      } catch (error) {
        console.log(`  ❌ ${networkName} 性能测试失败: ${error.message}`);
      }
    }
    
    console.log('✅ 性能测试完成\n');
  }

  private async testEndpoint(networkName: string, endpoint: string): Promise<void> {
    const networkConfig = NETWORKS[networkName];
    if (!networkConfig) {
      throw new Error(`网络配置不存在: ${networkName}`);
    }

    const client = new (require('../src/client/substrate-client').SubstrateClient)();
    
    try {
      await client.connect(networkConfig, {}, {
        timeout: 10000,
        retryAttempts: 1
      });
      
      // 验证连接
      if (!client.isConnected()) {
        throw new Error('连接未建立');
      }
      
      // 测试基本API调用
      await client.getLatestBlockNumber();
      await client.getHealthStatus();
      
    } finally {
      if (client.isConnected()) {
        await client.disconnect();
      }
    }
  }

  private async generateReport(): Promise<TestReport> {
    const totalDuration = Date.now() - this.startTime;
    
    // 统计测试结果
    const passed = this.results.filter(r => r.status === 'passed').length;
    const failed = this.results.filter(r => r.status === 'failed').length;
    const skipped = this.results.filter(r => r.status === 'skipped').length;
    
    // 网络测试统计
    const networkTests: TestReport['networkTests'] = {};
    Object.keys(NETWORKS).forEach(networkName => {
      const networkResults = this.results.filter(r => r.network === networkName);
      const connectionResults = networkResults.filter(r => r.testSuite === 'Connection Tests');
      
      networkTests[networkName] = {
        endpoints: connectionResults.length,
        workingEndpoints: connectionResults.filter(r => r.status === 'passed').length,
        averageResponseTime: connectionResults.length > 0 
          ? connectionResults.reduce((sum, r) => sum + r.duration, 0) / connectionResults.length 
          : 0,
        successRate: connectionResults.length > 0
          ? connectionResults.filter(r => r.status === 'passed').length / connectionResults.length
          : 0
      };
    });
    
    // 性能指标
    const performanceMetrics: TestReport['performanceMetrics'] = {};
    Object.keys(NETWORKS).forEach(networkName => {
      const perfResults = this.results.filter(r => 
        r.network === networkName && r.testSuite === 'Performance Tests'
      );
      
      if (perfResults.length > 0) {
        performanceMetrics[networkName] = {
          avgResponseTime: perfResults.reduce((sum, r) => sum + r.duration, 0) / perfResults.length,
          successRate: perfResults.filter(r => r.status === 'passed').length / perfResults.length,
          healthScore: 0.8, // 简化计算
          throughput: 1 / (perfResults.reduce((sum, r) => sum + r.duration, 0) / perfResults.length / 1000)
        };
      }
    });
    
    // 生成建议
    const recommendations = this.generateRecommendations(this.results, networkTests);
    
    return {
      timestamp: new Date(),
      summary: {
        totalTests: this.results.length,
        passed,
        failed,
        skipped,
        duration: totalDuration
      },
      networkTests,
      performanceMetrics,
      testResults: this.results,
      recommendations
    };
  }

  private generateRecommendations(results: TestResult[], networkTests: TestReport['networkTests']): string[] {
    const recommendations: string[] = [];
    
    // 检查失败率
    const failedRate = results.filter(r => r.status === 'failed').length / results.length;
    if (failedRate > 0.2) {
      recommendations.push('检测到较高的测试失败率，建议检查网络连接和端点配置');
    }
    
    // 检查响应时间
    const slowTests = results.filter(r => r.duration > 10000);
    if (slowTests.length > 0) {
      recommendations.push(`发现 ${slowTests.length} 个测试响应时间超过10秒，建议优化网络配置`);
    }
    
    // 检查网络覆盖
    Object.entries(networkTests).forEach(([networkName, stats]) => {
      if (stats.successRate < 0.8) {
        recommendations.push(`${networkName} 网络成功率较低 (${(stats.successRate * 100).toFixed(1)}%)，建议检查端点配置`);
      }
      if (stats.workingEndpoints === 0) {
        recommendations.push(`${networkName} 网络没有可用的端点，需要重新配置`);
      }
    });
    
    // 性能建议
    const avgResponseTime = results.reduce((sum, r) => sum + r.duration, 0) / results.length;
    if (avgResponseTime > 5000) {
      recommendations.push('平均响应时间较长，建议优化网络配置或使用更快的端点');
    }
    
    if (recommendations.length === 0) {
      recommendations.push('所有测试通过，网络连接状况良好');
    }
    
    return recommendations;
  }

  private async saveReport(report: TestReport): Promise<void> {
    const reportsDir = path.join(__dirname, 'reports');
    
    // 确保目录存在
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }
    
    // 保存JSON报告
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const jsonFile = path.join(reportsDir, `network-test-report-${timestamp}.json`);
    fs.writeFileSync(jsonFile, JSON.stringify(report, null, 2));
    
    // 生成Markdown报告
    const markdownFile = path.join(reportsDir, `network-test-report-${timestamp}.md`);
    const markdown = this.generateMarkdownReport(report);
    fs.writeFileSync(markdownFile, markdown);
    
    console.log(`📊 测试报告已保存:`);
    console.log(`   JSON: ${jsonFile}`);
    console.log(`   Markdown: ${markdownFile}`);
  }

  private generateMarkdownReport(report: TestReport): string {
    const { summary, networkTests, performanceMetrics, recommendations } = report;
    
    let markdown = `# 波卡网络连接测试报告\n\n`;
    markdown += `**测试时间**: ${report.timestamp.toLocaleString()}\n\n`;
    markdown += `**测试持续时间**: ${(summary.duration / 1000).toFixed(2)}秒\n\n`;
    
    // 总体摘要
    markdown += `## 总体摘要\n\n`;
    markdown += `| 指标 | 数值 |\n`;
    markdown += `|------|------|\n`;
    markdown += `| 总测试数 | ${summary.totalTests} |\n`;
    markdown += `| 通过 | ${summary.passed} |\n`;
    markdown += `| 失败 | ${summary.failed} |\n`;
    markdown += `| 跳过 | ${summary.skipped} |\n`;
    markdown += `| 成功率 | ${((summary.passed / summary.totalTests) * 100).toFixed(1)}% |\n\n`;
    
    // 网络测试结果
    markdown += `## 网络测试结果\n\n`;
    markdown += `| 网络 | 端点数 | 可用端点 | 平均响应时间 | 成功率 |\n`;
    markdown += `|------|--------|----------|--------------|--------|\n`;
    
    Object.entries(networkTests).forEach(([networkName, stats]) => {
      markdown += `| ${networkName} | ${stats.endpoints} | ${stats.workingEndpoints} | ${stats.averageResponseTime.toFixed(2)}ms | ${(stats.successRate * 100).toFixed(1)}% |\n`;
    });
    
    markdown += `\n`;
    
    // 性能指标
    if (Object.keys(performanceMetrics).length > 0) {
      markdown += `## 性能指标\n\n`;
      markdown += `| 网络 | 平均响应时间 | 成功率 | 健康分数 | 吞吐量 |\n`;
      markdown += `|------|--------------|--------|----------|--------|\n`;
      
      Object.entries(performanceMetrics).forEach(([networkName, metrics]) => {
        markdown += `| ${networkName} | ${metrics.avgResponseTime.toFixed(2)}ms | ${(metrics.successRate * 100).toFixed(1)}% | ${(metrics.healthScore * 100).toFixed(1)}% | ${metrics.throughput.toFixed(2)} ops/sec |\n`;
      });
      
      markdown += `\n`;
    }
    
    // 建议
    markdown += `## 建议\n\n`;
    recommendations.forEach((rec, index) => {
      markdown += `${index + 1}. ${rec}\n`;
    });
    markdown += `\n`;
    
    // 详细测试结果
    markdown += `## 详细测试结果\n\n`;
    
    const testSuites = [...new Set(report.testResults.map(r => r.testSuite))];
    testSuites.forEach(suite => {
      markdown += `### ${suite}\n\n`;
      const suiteResults = report.testResults.filter(r => r.testSuite === suite);
      
      suiteResults.forEach(result => {
        const status = result.status === 'passed' ? '✅' : result.status === 'failed' ? '❌' : '⏭️';
        markdown += `- ${status} ${result.testName} (${result.duration}ms)`;
        if (result.error) {
          markdown += ` - ${result.error}`;
        }
        markdown += `\n`;
      });
      
      markdown += `\n`;
    });
    
    return markdown;
  }

  private async cleanup(): Promise<void> {
    try {
      await polkadotNetworkManager.disconnect();
      console.log('🔧 测试环境清理完成');
    } catch (error) {
      console.warn('⚠️ 清理过程中出现警告:', error.message);
    }
  }
}

// 导出测试运行器
export { NetworkTestRunner };

// 如果直接运行此文件，则执行测试
if (require.main === module) {
  const runner = new NetworkTestRunner();
  
  runner.runAllTests()
    .then(report => {
      console.log('\n🎉 测试完成!');
      console.log(`总体成功率: ${((report.summary.passed / report.summary.totalTests) * 100).toFixed(1)}%`);
      
      if (report.summary.failed > 0) {
        console.log(`❌ 失败的测试: ${report.summary.failed}`);
        process.exit(1);
      } else {
        console.log('✅ 所有测试通过!');
        process.exit(0);
      }
    })
    .catch(error => {
      console.error('💥 测试执行失败:', error);
      process.exit(1);
    });
}
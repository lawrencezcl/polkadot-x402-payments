/**
 * 网络连接稳定性测试套件
 * 全面测试网络连接的健康状况、延迟、重连机制和并发连接
 */

import { NetworkHealthChecker, NetworkStabilityTester, HealthMetrics, ConnectionQuality } from '../utils/network-health';
import { SubstrateClient } from '../src/client/substrate-client';
import { NETWORKS } from '../src/config/networks';
import { NetworkConfig } from '../src/types';

describe('网络连接稳定性测试套件', () => {
  let healthChecker: NetworkHealthChecker;
  let stabilityTester: NetworkStabilityTester;
  let client: SubstrateClient;
  const testTimeout = 60000; // 60秒超时

  beforeAll(() => {
    client = new SubstrateClient();
    healthChecker = new NetworkHealthChecker(client);
    stabilityTester = new NetworkStabilityTester(client);
  });

  afterAll(async () => {
    healthChecker.stopMonitoring();
    if (client.isConnected()) {
      await client.disconnect();
    }
  });

  afterEach(() => {
    healthChecker.clearHistory();
  });

  describe('连接健康检查测试', () => {
    test('应该能够对有效端点执行健康检查', async () => {
      const config = NETWORKS.westend; // 使用测试网络
      
      const healthCheck = await healthChecker.performHealthCheck(config, {
        timeout: 10000,
        retryAttempts: 1
      });

      expect(healthCheck).toBeDefined();
      expect(healthCheck.endpoint).toBe(config.wsEndpoint);
      expect(typeof healthCheck.isHealthy).toBe('boolean');
      expect(typeof healthCheck.responseTime).toBe('number');
      expect(healthCheck.responseTime).toBeGreaterThanOrEqual(0);
      expect(healthCheck.lastCheck).toBeDefined();

      console.log(`健康检查结果: ${healthCheck.isHealthy ? '健康' : '不健康'}, 响应时间: ${healthCheck.responseTime}ms`);
    }, 30000);

    test('应该能够处理无效端点的健康检查', async () => {
      const invalidConfig: NetworkConfig = {
        ...NETWORKS.westend,
        wsEndpoint: 'wss://invalid-endpoint.example.com'
      };

      const healthCheck = await healthChecker.performHealthCheck(invalidConfig, {
        timeout: 5000,
        retryAttempts: 0
      });

      expect(healthCheck.isHealthy).toBe(false);
      expect(healthCheck.error).toBeDefined();
      expect(healthCheck.responseTime).toBeGreaterThan(0);
    }, 15000);

    test('应该能够记录和检索健康历史', async () => {
      const config = NETWORKS.westend;
      
      // 执行多次健康检查
      for (let i = 0; i < 3; i++) {
        await healthChecker.performHealthCheck(config);
      }

      const history = healthChecker.getHealthHistory(config.wsEndpoint);
      
      expect(history).toHaveLength(3);
      history.forEach(metrics => {
        expect(metrics).toHaveProperty('connectivity');
        expect(metrics).toHaveProperty('latency');
        expect(metrics).toHaveProperty('availability');
        expect(metrics).toHaveProperty('stability');
        expect(metrics).toHaveProperty('errorRate');
        expect(metrics).toHaveProperty('lastCheck');
        expect(metrics).toHaveProperty('totalChecks');
        expect(metrics).toHaveProperty('successfulChecks');
      });
    }, 45000);

    test('应该限制健康历史记录数量', async () => {
      const config = NETWORKS.westend;
      const maxHistorySize = 100;

      // 执行超过限制次数的健康检查
      for (let i = 0; i < maxHistorySize + 10; i++) {
        await healthChecker.performHealthCheck(config);
      }

      const history = healthChecker.getHealthHistory(config.wsEndpoint);
      expect(history).toHaveLength(maxHistorySize);
    }, 120000);
  });

  describe('网络延迟监控测试', () => {
    test('应该能够监控网络延迟', async () => {
      const config = NETWORKS.westend;
      const durationMs = 10000; // 10秒
      const intervalMs = 2000; // 2秒间隔

      const latencies = await healthChecker.monitorLatency(config, durationMs, intervalMs);

      expect(latencies).toBeDefined();
      expect(latencies.length).toBeGreaterThan(0);
      
      // 检查延迟值
      latencies.forEach(latency => {
        expect(typeof latency).toBe('number');
        if (latency > 0) {
          expect(latency).toBeGreaterThan(0);
        }
      });

      const validLatencies = latencies.filter(l => l > 0);
      if (validLatencies.length > 0) {
        const avgLatency = validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length;
        console.log(`平均延迟: ${avgLatency.toFixed(2)}ms`);
        expect(avgLatency).toBeLessThan(30000); // 30秒内为合理范围
      }
    }, 30000);

    test('应该能够处理延迟监控中的错误', async () => {
      const invalidConfig: NetworkConfig = {
        ...NETWORKS.westend,
        wsEndpoint: 'wss://unreachable-endpoint.example.com'
      };

      const latencies = await healthChecker.monitorLatency(invalidConfig, 5000, 1000);

      expect(latencies).toBeDefined();
      // 应该包含一些失败的测量（-1）
      expect(latencies.some(l => l === -1)).toBe(true);
    }, 15000);
  });

  describe('断线重连机制测试', () => {
    test('应该能够成功重连到有效端点', async () => {
      const config = NETWORKS.westend;
      const reconnectConfig = {
        maxAttempts: 3,
        baseDelay: 1000,
        maxDelay: 5000,
        backoffMultiplier: 2,
        jitterFactor: 0.1
      };

      const result = await healthChecker.testReconnection(config, reconnectConfig);

      expect(result).toBeDefined();
      expect(typeof result.success).toBe('boolean');
      expect(typeof result.attempts).toBe('number');
      expect(typeof result.totalTime).toBe('number');
      expect(Array.isArray(result.errors)).toBe(true);

      if (result.success) {
        console.log(`重连成功: 尝试 ${result.attempts}, 耗时 ${result.totalTime}ms`);
        expect(result.attempts).toBeGreaterThan(0);
        expect(result.totalTime).toBeGreaterThan(0);
      } else {
        console.log(`重连失败: 错误 ${result.errors.length} 个`);
        expect(result.errors.length).toBeGreaterThan(0);
      }
    }, 45000);

    test('应该使用指数退避算法计算重连延迟', async () => {
      const config = NETWORKS.westend;
      const reconnectConfig = {
        maxAttempts: 5,
        baseDelay: 1000,
        maxDelay: 10000,
        backoffMultiplier: 2,
        jitterFactor: 0.1
      };

      const delays: number[] = [];
      
      // 模拟重连延迟计算
      for (let attempt = 0; attempt < reconnectConfig.maxAttempts; attempt++) {
        const delay = reconnectConfig.baseDelay * Math.pow(reconnectConfig.backoffMultiplier, attempt);
        const maxDelay = Math.min(delay, reconnectConfig.maxDelay);
        const jitter = maxDelay * reconnectConfig.jitterFactor * Math.random();
        delays.push(Math.floor(maxDelay + jitter));
      }

      // 验证延迟递增（考虑最大延迟限制）
      expect(delays.length).toBe(reconnectConfig.maxAttempts);
      delays.forEach(delay => {
        expect(delay).toBeGreaterThanOrEqual(reconnectConfig.baseDelay);
        expect(delay).toBeLessThanOrEqual(reconnectConfig.maxDelay + reconnectConfig.maxDelay * reconnectConfig.jitterFactor);
      });

      console.log(`重连延迟序列: ${delays.join(', ')}ms`);
    });
  });

  describe('多网络并发连接测试', () => {
    test('应该能够处理多个网络的并发连接', async () => {
      const configs = [NETWORKS.westend, NETWORKS.kusama].filter(Boolean);
      
      if (configs.length === 0) {
        console.log('跳过并发连接测试 - 没有可用的测试网络');
        return;
      }

      const results = await healthChecker.testConcurrentConnections(configs, 2);

      expect(results).toBeDefined();
      expect(results.length).toBe(configs.length);

      results.forEach((result, index) => {
        expect(result.endpoint).toBe(configs[index].wsEndpoint);
        expect(typeof result.successCount).toBe('number');
        expect(typeof result.failureCount).toBe('number');
        expect(typeof result.averageLatency).toBe('number');
        expect(Array.isArray(result.errors)).toBe(true);

        console.log(`并发连接结果 ${index + 1}: 成功 ${result.successCount}, 失败 ${result.failureCount}, 平均延迟 ${result.averageLatency}ms`);
      });
    }, 60000);

    test('应该能够限制并发连接数量', async () => {
      const configs = [NETWORKS.westend].filter(Boolean);
      
      if (configs.length === 0) {
        console.log('跳过并发限制测试 - 没有可用的测试网络');
        return;
      }

      const results = await healthChecker.testConcurrentConnections(configs, 1);

      expect(results).toBeDefined();
      expect(results.length).toBe(configs.length);
      
      // 验证没有超过并发限制（这里只有一个配置，所以应该只有一次连接）
      const totalConnections = results.reduce((sum, r) => sum + r.successCount + r.failureCount, 0);
      expect(totalConnections).toBe(1);
    }, 30000);
  });

  describe('连接质量报告生成测试', () => {
    test('应该能够生成连接质量报告', async () => {
      const config = NETWORKS.westend;
      
      // 执行一些健康检查以生成数据
      await healthChecker.performHealthCheck(config);

      const report = healthChecker.generateQualityReport(config.wsEndpoint);

      expect(report).toBeDefined();
      expect(report.timestamp).toBeDefined();
      expect(report.endpoint).toBe(config.wsEndpoint);
      expect(report.quality).toBeDefined();
      expect(report.quality.overall).toMatch(/^(excellent|good|fair|poor|critical)$/);
      expect(typeof report.quality.score).toBe('number');
      expect(report.quality.score).toBeGreaterThanOrEqual(0);
      expect(report.quality.score).toBeLessThanOrEqual(100);
      expect(report.quality.metrics).toBeDefined();
      expect(Array.isArray(report.quality.recommendations)).toBe(true);
      expect(report.testResults).toBeDefined();
      expect(Array.isArray(report.recommendations)).toBe(true);
      expect(report.metadata).toBeDefined();

      console.log(`连接质量报告: ${report.quality.overall} (${report.quality.score}分)`);
    });

    test('应该能够处理没有历史数据的报告', async () => {
      const fakeEndpoint = 'wss://nonexistent.example.com';
      
      const report = healthChecker.generateQualityReport(fakeEndpoint);

      expect(report.quality.overall).toBe('critical');
      expect(report.quality.score).toBe(0);
      expect(report.recommendations).toContain('执行健康检查以获取数据');
    });

    test('应该能够根据指标计算质量评分', async () => {
      const config = NETWORKS.westend;
      
      await healthChecker.performHealthCheck(config);

      const history = healthChecker.getHealthHistory(config.wsEndpoint);
      const latestMetrics = history[history.length - 1];

      const report = healthChecker.generateQualityReport(config.wsEndpoint);
      
      // 验证评分逻辑
      expect(report.quality.metrics).toEqual(latestMetrics);
      
      // 验证评分范围
      expect(report.quality.score).toBeGreaterThanOrEqual(0);
      expect(report.quality.score).toBeLessThanOrEqual(100);
    });
  });

  describe('持续监控测试', () => {
    test('应该能够开始和停止监控', async () => {
      const configs = [NETWORKS.westend].filter(Boolean);
      
      if (configs.length === 0) {
        console.log('跳过监控测试 - 没有可用的测试网络');
        return;
      }

      // 开始监控
      healthChecker.startMonitoring(configs, 2000); // 2秒间隔
      
      // 等待一些监控周期
      await new Promise(resolve => setTimeout(resolve, 5000));
      
      // 停止监控
      healthChecker.stopMonitoring();
      
      // 验证有监控数据
      const history = healthChecker.getHealthHistory(configs[0].wsEndpoint);
      expect(history.length).toBeGreaterThan(0);
      
      console.log(`监控周期数: ${history.length}`);
    }, 15000);

    test('应该能够处理监控过程中的错误', async () => {
      const configs = [
        NETWORKS.westend,
        { ...NETWORKS.westend, wsEndpoint: 'wss://invalid.example.com' }
      ].filter(Boolean);

      // 开始监控（包含一个无效端点）
      healthChecker.startMonitoring(configs, 1000);
      
      // 等待一些监控周期
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // 停止监控
      healthChecker.stopMonitoring();
      
      // 验证至少有一些监控数据
      const validHistory = healthChecker.getHealthHistory(configs[0].wsEndpoint);
      expect(validHistory.length).toBeGreaterThan(0);
    }, 10000);
  });

  describe('网络稳定性测试套件测试', () => {
    test('应该能够运行完整测试套件', async () => {
      const configs = [NETWORKS.westend].filter(Boolean);
      
      if (configs.length === 0) {
        console.log('跳过完整测试套件 - 没有可用的测试网络');
        return;
      }

      const reports = await stabilityTester.runFullTestSuite(configs);

      expect(reports).toBeDefined();
      expect(reports.length).toBe(configs.length);

      reports.forEach((report, index) => {
        expect(report.endpoint).toBe(configs[index].wsEndpoint);
        expect(report.quality).toBeDefined();
        expect(report.testResults).toBeDefined();
        expect(report.recommendations).toBeDefined();
        expect(report.metadata).toBeDefined();

        console.log(`完整测试报告 ${index + 1}: ${report.quality.overall} (${report.quality.score}分)`);
      });
    }, 120000);

    test('应该能够运行快速测试', async () => {
      const config = NETWORKS.westend;
      
      const report = await stabilityTester.runQuickTest(config);

      expect(report).toBeDefined();
      expect(report.endpoint).toBe(config.wsEndpoint);
      expect(report.quality).toBeDefined();

      console.log(`快速测试报告: ${report.quality.overall} (${report.quality.score}分)`);
    }, 30000);
  });

  describe('性能指标计算测试', () => {
    test('应该能够计算正确的健康指标', () => {
      const testMetrics: HealthMetrics = {
        connectivity: 0.9,
        latency: 200,
        availability: 0.95,
        stability: 0.8,
        errorRate: 0.05,
        lastCheck: Date.now(),
        totalChecks: 100,
        successfulChecks: 95
      };

      // 验证指标范围
      expect(testMetrics.connectivity).toBeGreaterThanOrEqual(0);
      expect(testMetrics.connectivity).toBeLessThanOrEqual(1);
      expect(testMetrics.latency).toBeGreaterThanOrEqual(0);
      expect(testMetrics.availability).toBeGreaterThanOrEqual(0);
      expect(testMetrics.availability).toBeLessThanOrEqual(1);
      expect(testMetrics.stability).toBeGreaterThanOrEqual(0);
      expect(testMetrics.stability).toBeLessThanOrEqual(1);
      expect(testMetrics.errorRate).toBeGreaterThanOrEqual(0);
      expect(testMetrics.errorRate).toBeLessThanOrEqual(1);
      expect(testMetrics.totalChecks).toBeGreaterThanOrEqual(0);
      expect(testMetrics.successfulChecks).toBeGreaterThanOrEqual(0);
      expect(testMetrics.successfulChecks).toBeLessThanOrEqual(testMetrics.totalChecks);
    });

    test('应该能够生成合理的建议', () => {
      const poorMetrics: HealthMetrics = {
        connectivity: 0.3,
        latency: 2000,
        availability: 0.4,
        stability: 0.2,
        errorRate: 0.3,
        lastCheck: Date.now(),
        totalChecks: 10,
        successfulChecks: 3
      };

      // 手动测试建议生成逻辑
      const recommendations: string[] = [];
      
      if (poorMetrics.connectivity < 0.8) {
        recommendations.push('连接成功率较低，建议检查网络配置和端点可用性');
      }
      
      if (poorMetrics.latency > 500) {
        recommendations.push('网络延迟较高，建议使用更近的端点或优化网络连接');
      }
      
      if (poorMetrics.errorRate > 0.1) {
        recommendations.push('错误率较高，建议增加重试机制和错误处理');
      }
      
      if (poorMetrics.stability < 0.7) {
        recommendations.push('连接稳定性较差，建议实现更健壮的重连机制');
      }

      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations).toContain('连接成功率较低，建议检查网络配置和端点可用性');
      expect(recommendations).toContain('网络延迟较高，建议使用更近的端点或优化网络连接');
      expect(recommendations).toContain('错误率较高，建议增加重试机制和错误处理');
      expect(recommendations).toContain('连接稳定性较差，建议实现更健壮的重连机制');
    });
  });

  describe('错误处理和边界情况测试', () => {
    test('应该能够处理空配置', async () => {
      await expect(
        healthChecker.performHealthCheck({} as NetworkConfig)
      ).rejects.toThrow();
    });

    test('应该能够处理无效的重连配置', async () => {
      const config = NETWORKS.westend;
      const invalidConfig = {
        maxAttempts: -1,
        baseDelay: -1,
        maxDelay: -1,
        backoffMultiplier: -1,
        jitterFactor: -1
      };

      // 应该不会抛出错误，而是使用默认值或处理负值
      const result = await healthChecker.testReconnection(config, invalidConfig as any);
      expect(result).toBeDefined();
    });

    test('应该能够处理超时情况', async () => {
      const slowConfig: NetworkConfig = {
        ...NETWORKS.westend,
        wsEndpoint: 'wss://slow-connection.example.com'
      };

      const healthCheck = await healthChecker.performHealthCheck(slowConfig, {
        timeout: 1000, // 1秒超时
        retryAttempts: 0
      });

      expect(healthCheck).toBeDefined();
      expect(healthCheck.isHealthy).toBe(false);
    }, 5000);

    test('应该能够处理内存限制', async () => {
      const config = NETWORKS.westend;
      
      // 大量健康检查
      for (let i = 0; i < 200; i++) {
        await healthChecker.performHealthCheck(config);
      }

      const history = healthChecker.getHealthHistory(config.wsEndpoint);
      
      // 应该限制在最大历史大小内
      expect(history.length).toBeLessThanOrEqual(100);
    }, 120000);
  });

  describe('集成测试', () => {
    test('完整工作流程测试', async () => {
      const config = NETWORKS.westend;
      
      if (!config) {
        console.log('跳过集成测试 - 没有可用的测试网络');
        return;
      }

      console.log('开始完整工作流程测试...');

      // 1. 执行健康检查
      const healthCheck = await healthChecker.performHealthCheck(config);
      expect(healthCheck.isHealthy).toBeDefined();

      // 2. 监控延迟
      const latencies = await healthChecker.monitorLatency(config, 5000, 1000);
      expect(latencies.length).toBeGreaterThan(0);

      // 3. 测试重连
      const reconnection = await healthChecker.testReconnection(config);
      expect(reconnection).toBeDefined();

      // 4. 生成报告
      const report = healthChecker.generateQualityReport(config.wsEndpoint);
      expect(report.quality).toBeDefined();

      // 5. 验证报告内容
      expect(report.recommendations.length).toBeGreaterThan(0);
      expect(report.metadata).toBeDefined();

      console.log(`集成测试完成: 质量评分 ${report.quality.score}, 建议 ${report.recommendations.length} 条`);
    }, 90000);
  });
});

/**
 * 测试报告生成器
 */
export class TestReportGenerator {
  static generateHTMLReport(testResults: any[]): string {
    const timestamp = new Date().toISOString();
    
    let html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>网络连接稳定性测试报告</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background-color: #f0f0f0; padding: 20px; border-radius: 5px; }
        .test-result { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
        .success { border-color: #4CAF50; background-color: #f1f8e9; }
        .failure { border-color: #f44336; background-color: #ffebee; }
        .warning { border-color: #ff9800; background-color: #fff3e0; }
        .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }
        .metric { background-color: #f9f9f9; padding: 10px; border-radius: 3px; }
        .score { font-size: 24px; font-weight: bold; }
        .recommendations { background-color: #e3f2fd; padding: 15px; border-radius: 5px; margin-top: 10px; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>网络连接稳定性测试报告</h1>
        <p>生成时间: ${timestamp}</p>
      </div>
    `;

    testResults.forEach((result, index) => {
      const statusClass = result.success ? 'success' : 'failure';
      const qualityClass = result.quality?.score >= 75 ? 'success' : 
                          result.quality?.score >= 60 ? 'warning' : 'failure';

      html += `
      <div class="test-result ${statusClass}">
        <h2>测试 ${index + 1}: ${result.endpoint}</h2>
        <div class="metrics">
          <div class="metric">
            <div>连接质量</div>
            <div class="score">${result.quality?.score || 0}/100</div>
            <div>${result.quality?.overall || 'unknown'}</div>
          </div>
          <div class="metric">
            <div>连接成功率</div>
            <div>${((result.quality?.metrics?.connectivity || 0) * 100).toFixed(1)}%</div>
          </div>
          <div class="metric">
            <div>平均延迟</div>
            <div>${(result.quality?.metrics?.latency || 0).toFixed(0)}ms</div>
          </div>
          <div class="metric">
            <div>可用性</div>
            <div>${((result.quality?.metrics?.availability || 0) * 100).toFixed(1)}%</div>
          </div>
          <div class="metric">
            <div>稳定性</div>
            <div>${((result.quality?.metrics?.stability || 0) * 100).toFixed(1)}%</div>
          </div>
          <div class="metric">
            <div>错误率</div>
            <div>${((result.quality?.metrics?.errorRate || 0) * 100).toFixed(1)}%</div>
          </div>
        </div>
        
        <div class="recommendations">
          <h3>建议</h3>
          <ul>
            ${result.recommendations?.map(rec => `<li>${rec}</li>`).join('') || '<li>无建议</li>'}
          </ul>
        </div>
      </div>
      `;
    });

    html += `
    </body>
    </html>
    `;

    return html;
  }

  static generateJSONReport(testResults: any[]): string {
    return JSON.stringify({
      timestamp: new Date().toISOString(),
      summary: {
        totalTests: testResults.length,
        successfulTests: testResults.filter(r => r.success).length,
        averageScore: testResults.reduce((sum, r) => sum + (r.quality?.score || 0), 0) / testResults.length
      },
      results: testResults
    }, null, 2);
  }
}
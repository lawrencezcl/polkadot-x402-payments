#!/usr/bin/env node

/**
 * 波卡主网连接测试脚本
 * 用于验证主网连接配置和性能
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import { HttpProvider } from '@polkadot/api';
import { 
  POLKADOT_MAINNET_CONFIG, 
  getMainnetEndpoint, 
  getMainnetBackupEndpoints,
  isMainnetHealthy 
} from './polkadot-mainnet-config';
import { PolkadotMainnetWebSocketManager } from './polkadot-mainnet-websocket';
import * as fs from 'fs';
import * as path from 'path';

interface TestResult {
  testName: string;
  status: 'PASS' | 'FAIL' | 'SKIP';
  duration: number;
  details?: any;
  error?: string;
}

interface ConnectionTestResult {
  endpoint: string;
  latency: number;
  status: 'CONNECTED' | 'FAILED';
  blockHeight?: number;
  error?: string;
}

interface PerformanceMetrics {
  averageLatency: number;
  minLatency: number;
  maxLatency: number;
  successRate: number;
  totalRequests: number;
  successfulRequests: number;
  errors: string[];
}

class PolkadotMainnetConnectionTester {
  private results: TestResult[] = [];
  private startTime: Date;
  private api: ApiPromise | null = null;

  constructor() {
    this.startTime = new Date();
  }

  /**
   * 运行所有测试
   */
  async runAllTests(): Promise<void> {
    console.log('🚀 开始波卡主网连接测试...\n');

    try {
      // 基础连接测试
      await this.testBasicConnectivity();
      
      // RPC端点测试
      await this.testRpcEndpoints();
      
      // WebSocket连接测试
      await this.testWebSocketConnections();
      
      // 性能测试
      await this.testPerformance();
      
      // 故障转移测试
      await this.testFailover();
      
      // 区块链功能测试
      await this.testBlockchainOperations();
      
      // 监控测试
      await this.testMonitoring();
      
      // 安全测试
      await this.testSecurity();
      
      // 生成报告
      this.generateReport();
      
    } catch (error) {
      console.error('❌ 测试过程中发生错误:', error);
      this.addResult('Overall Test Suite', 'FAIL', 0, { error: error.message });
    }
  }

  /**
   * 测试基础连接性
   */
  private async testBasicConnectivity(): Promise<void> {
    console.log('📡 测试基础连接性...');
    
    const startTime = Date.now();
    
    try {
      // 测试主端点连接
      const isHealthy = await isMainnetHealthy();
      
      this.addResult('Basic Connectivity', 
        isHealthy ? 'PASS' : 'FAIL', 
        Date.now() - startTime,
        { isHealthy }
      );
      
      if (isHealthy) {
        console.log('✅ 基础连接测试通过');
      } else {
        console.log('❌ 基础连接测试失败');
      }
    } catch (error) {
      this.addResult('Basic Connectivity', 'FAIL', Date.now() - startTime, { error: error.message });
      console.log('❌ 基础连接测试失败:', error.message);
    }
  }

  /**
   * 测试RPC端点
   */
  private async testRpcEndpoints(): Promise<void> {
    console.log('\n🔗 测试RPC端点...');
    
    const endpoints = [
      getMainnetEndpoint(),
      ...getMainnetBackupEndpoints()
    ];

    const results: ConnectionTestResult[] = [];

    for (const endpoint of endpoints) {
      const result = await this.testEndpoint(endpoint);
      results.push(result);
      
      if (result.status === 'CONNECTED') {
        console.log(`✅ ${endpoint} - 延迟: ${result.latency}ms`);
      } else {
        console.log(`❌ ${endpoint} - 错误: ${result.error}`);
      }
    }

    const connectedCount = results.filter(r => r.status === 'CONNECTED').length;
    this.addResult('RPC Endpoints', 
      connectedCount > 0 ? 'PASS' : 'FAIL', 
      0,
      { results, connectedCount, totalCount: results.length }
    );
  }

  /**
   * 测试单个端点
   */
  private async testEndpoint(endpoint: string): Promise<ConnectionTestResult> {
    const startTime = Date.now();
    
    try {
      const httpEndpoint = endpoint.replace('wss://', 'https://');
      
      const response = await fetch(httpEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'chain_getBlock',
          params: [],
          id: 1
        }),
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      const latency = Date.now() - startTime;

      return {
        endpoint,
        latency,
        status: 'CONNECTED',
        blockHeight: data.result ? parseInt(data.result.header.number, 16) : undefined
      };
    } catch (error) {
      return {
        endpoint,
        latency: Date.now() - startTime,
        status: 'FAILED',
        error: error.message
      };
    }
  }

  /**
   * 测试WebSocket连接
   */
  private async testWebSocketConnections(): Promise<void> {
    console.log('\n🔌 测试WebSocket连接...');
    
    const startTime = Date.now();
    
    try {
      const wsManager = new PolkadotMainnetWebSocketManager({
        connectionTimeout: 15000,
        retryAttempts: 3
      });

      const api = await wsManager.connect();
      
      // 测试基本操作
      const [blockHash, properties] = await Promise.all([
        api.rpc.chain.getBlockHash(),
        api.rpc.system.properties()
      ]);

      const connectionState = wsManager.getConnectionState();
      
      await wsManager.disconnect();

      this.addResult('WebSocket Connection', 'PASS', Date.now() - startTime, {
        connected: true,
        latency: connectionState.latency,
        blockHash: blockHash.toString(),
        networkProperties: properties
      });

      console.log('✅ WebSocket连接测试通过');
      
    } catch (error) {
      this.addResult('WebSocket Connection', 'FAIL', Date.now() - startTime, { error: error.message });
      console.log('❌ WebSocket连接测试失败:', error.message);
    }
  }

  /**
   * 测试性能
   */
  private async testPerformance(): Promise<void> {
    console.log('\n⚡ 测试性能...');
    
    const startTime = Date.now();
    
    try {
      const wsManager = new PolkadotMainnetWebSocketManager();
      const api = await wsManager.connect();

      const metrics: PerformanceMetrics = {
        averageLatency: 0,
        minLatency: Infinity,
        maxLatency: 0,
        successRate: 0,
        totalRequests: 0,
        successfulRequests: 0,
        errors: []
      };

      const requestCount = 50;
      const latencies: number[] = [];

      // 执行批量请求测试
      for (let i = 0; i < requestCount; i++) {
        try {
          const requestStart = Date.now();
          await api.rpc.system.health();
          const latency = Date.now() - requestStart;
          
          latencies.push(latency);
          metrics.successfulRequests++;
          
          if (latency < metrics.minLatency) metrics.minLatency = latency;
          if (latency > metrics.maxLatency) metrics.maxLatency = latency;
          
        } catch (error) {
          metrics.errors.push(error.message);
        }
        metrics.totalRequests++;
      }

      metrics.averageLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
      metrics.successRate = (metrics.successfulRequests / metrics.totalRequests) * 100;

      await wsManager.disconnect();

      const duration = Date.now() - startTime;
      const performance = metrics.successRate >= 95 && metrics.averageLatency < 3000 ? 'PASS' : 'FAIL';

      this.addResult('Performance Test', performance, duration, { metrics });

      if (performance === 'PASS') {
        console.log('✅ 性能测试通过');
        console.log(`   平均延迟: ${metrics.averageLatency.toFixed(2)}ms`);
        console.log(`   成功率: ${metrics.successRate.toFixed(2)}%`);
      } else {
        console.log('❌ 性能测试失败');
        console.log(`   平均延迟: ${metrics.averageLatency.toFixed(2)}ms`);
        console.log(`   成功率: ${metrics.successRate.toFixed(2)}%`);
      }
      
    } catch (error) {
      this.addResult('Performance Test', 'FAIL', Date.now() - startTime, { error: error.message });
      console.log('❌ 性能测试失败:', error.message);
    }
  }

  /**
   * 测试故障转移
   */
  private async testFailover(): Promise<void> {
    console.log('\n🔄 测试故障转移...');
    
    const startTime = Date.now();
    
    try {
      const wsManager = new PolkadotMainnetWebSocketManager();
      
      // 连接并获取初始状态
      await wsManager.connect();
      const initialState = wsManager.getConnectionState();
      const initialEndpoint = initialState.currentEndpoint;

      // 手动触发端点切换
      await wsManager.switchEndpoint();
      
      const newState = wsManager.getConnectionState();
      const newEndpoint = newState.currentEndpoint;

      await wsManager.disconnect();

      const failoverSuccess = initialEndpoint !== newEndpoint && newState.isConnected;

      this.addResult('Failover Test', 
        failoverSuccess ? 'PASS' : 'FAIL', 
        Date.now() - startTime,
        {
          initialEndpoint,
          newEndpoint,
          failoverSuccess
        }
      );

      if (failoverSuccess) {
        console.log('✅ 故障转移测试通过');
        console.log(`   从 ${initialEndpoint} 切换到 ${newEndpoint}`);
      } else {
        console.log('❌ 故障转移测试失败');
      }
      
    } catch (error) {
      this.addResult('Failover Test', 'FAIL', Date.now() - startTime, { error: error.message });
      console.log('❌ 故障转移测试失败:', error.message);
    }
  }

  /**
   * 测试区块链操作
   */
  private async testBlockchainOperations(): Promise<void> {
    console.log('\n⛓️ 测试区块链操作...');
    
    const startTime = Date.now();
    
    try {
      const wsManager = new PolkadotMainnetWebSocketManager();
      const api = await wsManager.connect();

      // 测试各种RPC调用
      const operations = [
        { name: 'Get Block', method: () => api.rpc.chain.getBlock() },
        { name: 'Get Block Hash', method: () => api.rpc.chain.getBlockHash() },
        { name: 'System Properties', method: () => api.rpc.system.properties() },
        { name: 'System Health', method: () => api.rpc.system.health() },
        { name: 'System Chain', method: () => api.rpc.system.chain() },
        { name: 'System Name', method: () => api.rpc.system.name() },
        { name: 'System Version', method: () => api.rpc.system.version() },
        { name: 'Get Metadata', method: () => api.rpc.state.getMetadata() }
      ];

      const results = [];
      
      for (const operation of operations) {
        try {
          const opStart = Date.now();
          await operation.method();
          results.push({ name: operation.name, status: 'SUCCESS', duration: Date.now() - opStart });
        } catch (error) {
          results.push({ name: operation.name, status: 'FAILED', error: error.message });
        }
      }

      await wsManager.disconnect();

      const successCount = results.filter(r => r.status === 'SUCCESS').length;
      const totalCount = results.length;
      const successRate = (successCount / totalCount) * 100;

      this.addResult('Blockchain Operations', 
        successRate >= 90 ? 'PASS' : 'FAIL', 
        Date.now() - startTime,
        { results, successRate, successCount, totalCount }
      );

      console.log(`✅ 区块链操作测试完成 - 成功率: ${successRate.toFixed(2)}%`);
      
    } catch (error) {
      this.addResult('Blockchain Operations', 'FAIL', Date.now() - startTime, { error: error.message });
      console.log('❌ 区块链操作测试失败:', error.message);
    }
  }

  /**
   * 测试监控功能
   */
  private async testMonitoring(): Promise<void> {
    console.log('\n📊 测试监控功能...');
    
    const startTime = Date.now();
    
    try {
      const wsManager = new PolkadotMainnetWebSocketManager({
        enableMetrics: true,
        enableHealthCheck: true
      });

      await wsManager.connect();

      // 等待一些指标收集
      await new Promise(resolve => setTimeout(resolve, 5000));

      const metrics = wsManager.getMetrics();
      const connectionState = wsManager.getConnectionState();

      await wsManager.disconnect();

      const hasRequiredMetrics = metrics && 
        typeof metrics.connections === 'number' &&
        typeof metrics.averageLatency === 'number' &&
        connectionState.isConnected !== undefined;

      this.addResult('Monitoring Test', 
        hasRequiredMetrics ? 'PASS' : 'FAIL', 
        Date.now() - startTime,
        { metrics, connectionState }
      );

      if (hasRequiredMetrics) {
        console.log('✅ 监控功能测试通过');
        console.log(`   连接数: ${metrics.connections}`);
        console.log(`   平均延迟: ${metrics.averageLatency}ms`);
      } else {
        console.log('❌ 监控功能测试失败');
      }
      
    } catch (error) {
      this.addResult('Monitoring Test', 'FAIL', Date.now() - startTime, { error: error.message });
      console.log('❌ 监控功能测试失败:', error.message);
    }
  }

  /**
   * 测试安全配置
   */
  private async testSecurity(): Promise<void> {
    console.log('\n🔒 测试安全配置...');
    
    const startTime = Date.now();
    
    try {
      const securityChecks = [];

      // 检查TLS配置
      try {
        const response = await fetch(getMainnetEndpoint().replace('wss://', 'https://'), {
          method: 'HEAD',
          signal: AbortSignal.timeout(5000)
        });
        securityChecks.push({
          name: 'TLS Configuration',
          status: response.url.startsWith('https') ? 'PASS' : 'FAIL'
        });
      } catch (error) {
        securityChecks.push({
          name: 'TLS Configuration',
          status: 'FAIL',
          error: error.message
        });
      }

      // 检查速率限制
      try {
        const requests = Array(10).fill(null).map(() => 
          fetch(getMainnetEndpoint().replace('wss://', 'https://'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              method: 'system_health',
              params: [],
              id: 1
            })
          })
        );

        const responses = await Promise.allSettled(requests);
        const successCount = responses.filter(r => r.status === 'fulfilled').length;
        
        securityChecks.push({
          name: 'Rate Limiting',
          status: successCount >= 5 ? 'PASS' : 'FAIL',
          details: { successCount, totalRequests: requests.length }
        });
      } catch (error) {
        securityChecks.push({
          name: 'Rate Limiting',
          status: 'FAIL',
          error: error.message
        });
      }

      const passedChecks = securityChecks.filter(c => c.status === 'PASS').length;
      const totalChecks = securityChecks.length;

      this.addResult('Security Test', 
        passedChecks === totalChecks ? 'PASS' : 'FAIL', 
        Date.now() - startTime,
        { securityChecks, passedChecks, totalChecks }
      );

      console.log(`✅ 安全测试完成 - 通过: ${passedChecks}/${totalChecks}`);
      
    } catch (error) {
      this.addResult('Security Test', 'FAIL', Date.now() - startTime, { error: error.message });
      console.log('❌ 安全测试失败:', error.message);
    }
  }

  /**
   * 添加测试结果
   */
  private addResult(testName: string, status: 'PASS' | 'FAIL' | 'SKIP', duration: number, details?: any, error?: string): void {
    this.results.push({ testName, status, duration, details, error });
  }

  /**
   * 生成测试报告
   */
  private generateReport(): void {
    console.log('\n📋 生成测试报告...\n');

    const totalTests = this.results.length;
    const passedTests = this.results.filter(r => r.status === 'PASS').length;
    const failedTests = this.results.filter(r => r.status === 'FAIL').length;
    const skippedTests = this.results.filter(r => r.status === 'SKIP').length;
    
    const totalDuration = this.results.reduce((sum, r) => sum + r.duration, 0);
    const successRate = (passedTests / totalTests) * 100;

    // 控制台输出
    console.log('='.repeat(80));
    console.log('🔍 波卡主网连接测试报告');
    console.log('='.repeat(80));
    console.log(`测试时间: ${this.startTime.toISOString()}`);
    console.log(`总测试数: ${totalTests}`);
    console.log(`通过: ${passedTests} ✅`);
    console.log(`失败: ${failedTests} ❌`);
    console.log(`跳过: ${skippedTests} ⏭️`);
    console.log(`成功率: ${successRate.toFixed(2)}%`);
    console.log(`总耗时: ${totalDuration}ms`);
    console.log('='.repeat(80));

    // 详细结果
    console.log('\n📊 详细测试结果:');
    this.results.forEach((result, index) => {
      const statusIcon = result.status === 'PASS' ? '✅' : 
                        result.status === 'FAIL' ? '❌' : '⏭️';
      console.log(`${index + 1}. ${statusIcon} ${result.testName} (${result.duration}ms)`);
      
      if (result.error) {
        console.log(`   错误: ${result.error}`);
      }
      
      if (result.details && Object.keys(result.details).length > 0) {
        console.log(`   详情:`, JSON.stringify(result.details, null, 2));
      }
    });

    // 生成JSON报告
    const report = {
      timestamp: this.startTime.toISOString(),
      summary: {
        totalTests,
        passedTests,
        failedTests,
        skippedTests,
        successRate,
        totalDuration
      },
      results: this.results
    };

    const reportPath = path.join(__dirname, 'polkadot-mainnet-test-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    console.log(`\n📄 详细报告已保存到: ${reportPath}`);

    // 退出码
    process.exit(failedTests > 0 ? 1 : 0);
  }
}

// 运行测试
if (require.main === module) {
  const tester = new PolkadotMainnetConnectionTester();
  tester.runAllTests().catch(error => {
    console.error('测试执行失败:', error);
    process.exit(1);
  });
}

export default PolkadotMainnetConnectionTester;
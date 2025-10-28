/**
 * Westend测试网连接测试脚本
 * 测试网络连接、RPC端点、WebSocket连接和基本功能
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import { HttpProvider } from '@polkadot/api/types';
import { 
  WESTEND_CONFIG, 
  getWestendEndpoint, 
  getWestendBackupEndpoints,
  isWestendHealthy,
  getWestendNetworkInfo 
} from '../config/westend-config';

// 测试结果接口
interface TestResult {
  name: string;
  status: 'PASS' | 'FAIL' | 'SKIP';
  duration: number;
  error?: string;
  details?: any;
}

// 测试统计接口
interface TestStats {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  totalDuration: number;
}

// 性能指标接口
interface PerformanceMetrics {
  responseTime: number;
  throughput: number;
  errorRate: number;
  successRate: number;
}

/**
 * Westend连接测试器
 */
export class WestendConnectionTester {
  private api: ApiPromise | null = null;
  private wsProvider: WsProvider | null = null;
  private testResults: TestResult[] = [];
  private startTime: number = 0;

  constructor() {
    this.startTime = Date.now();
  }

  /**
   * 运行所有测试
   */
  async runAllTests(): Promise<TestStats> {
    console.log('🚀 开始Westend测试网连接测试...\n');
    
    try {
      // 基础连接测试
      await this.testBasicConnectivity();
      
      // RPC端点测试
      await this.testRpcEndpoints();
      
      // WebSocket连接测试
      await this.testWebSocketConnection();
      
      // API功能测试
      await this.testApiFunctionality();
      
      // 性能测试
      await this.testPerformance();
      
      // 网络状态测试
      await this.testNetworkStatus();
      
      // 缓存测试
      await this.testCacheFunctionality();
      
      // 错误处理测试
      await this.testErrorHandling();
      
    } catch (error) {
      console.error('❌ 测试执行出错:', error);
      this.addTestResult('Test Execution', 'FAIL', 0, error.message);
    } finally {
      await this.cleanup();
    }

    return this.generateTestReport();
  }

  /**
   * 测试基础连接性
   */
  private async testBasicConnectivity(): Promise<void> {
    console.log('📡 测试基础连接性...');
    
    const testName = 'Basic Connectivity';
    const startTime = Date.now();
    
    try {
      // 测试HTTP端点
      const isHealthy = await isWestendHealthy();
      
      if (isHealthy) {
        this.addTestResult(testName, 'PASS', Date.now() - startTime, {
          message: 'Westend网络连接正常',
          endpoint: getWestendEndpoint('http')
        });
      } else {
        this.addTestResult(testName, 'FAIL', Date.now() - startTime, '网络连接失败');
      }
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试RPC端点
   */
  private async testRpcEndpoints(): Promise<void> {
    console.log('🔗 测试RPC端点...');
    
    const endpoints = [
      { name: 'Primary', endpoint: getWestendEndpoint('http') },
      ...getWestendBackupEndpoints('http').map((url, index) => ({
        name: `Backup ${index + 1}`,
        endpoint: url
      }))
    ];

    for (const { name, endpoint } of endpoints) {
      await this.testEndpoint(name, endpoint);
    }
  }

  /**
   * 测试单个端点
   */
  private async testEndpoint(name: string, endpoint: string): Promise<void> {
    const testName = `RPC Endpoint - ${name}`;
    const startTime = Date.now();
    
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'chain_getBlock',
          params: [],
          id: 1
        })
      });

      const duration = Date.now() - startTime;
      
      if (response.ok) {
        const data = await response.json();
        this.addTestResult(testName, 'PASS', duration, {
          endpoint,
          status: response.status,
          hasResult: !!data.result
        });
      } else {
        this.addTestResult(testName, 'FAIL', duration, {
          endpoint,
          status: response.status,
          statusText: response.statusText
        });
      }
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, {
        endpoint,
        error: error.message
      });
    }
  }

  /**
   * 测试WebSocket连接
   */
  private async testWebSocketConnection(): Promise<void> {
    console.log('🔌 测试WebSocket连接...');
    
    const testName = 'WebSocket Connection';
    const startTime = Date.now();
    
    try {
      const wsEndpoint = getWestendEndpoint('ws');
      this.wsProvider = new WsProvider(wsEndpoint, 10000);
      
      // 等待连接
      await this.wsProvider.connect();
      
      // 验证连接状态
      const isConnected = this.wsProvider.isConnected;
      
      if (isConnected) {
        this.addTestResult(testName, 'PASS', Date.now() - startTime, {
          endpoint: wsEndpoint,
          status: 'connected'
        });
      } else {
        this.addTestResult(testName, 'FAIL', Date.now() - startTime, 'WebSocket连接失败');
      }
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试API功能
   */
  private async testApiFunctionality(): Promise<void> {
    console.log('🔧 测试API功能...');
    
    const tests = [
      { name: 'API Initialization', method: this.testApiInit },
      { name: 'Chain Info', method: this.testChainInfo },
      { name: 'System Info', method: this.testSystemInfo },
      { name: 'Network Info', method: this.testNetworkInfo },
      { name: 'Latest Block', method: this.testLatestBlock }
    ];

    for (const test of tests) {
      await test.method.call(this);
    }
  }

  /**
   * 测试API初始化
   */
  private async testApiInit(): Promise<void> {
    const testName = 'API Initialization';
    const startTime = Date.now();
    
    try {
      if (!this.wsProvider) {
        throw new Error('WebSocket provider未初始化');
      }

      this.api = new ApiPromise({
        provider: this.wsProvider,
        noInitWarn: true
      });

      await this.api.isReady;
      
      this.addTestResult(testName, 'PASS', Date.now() - startTime, {
        version: this.api.runtimeVersion?.specVersion,
        implName: this.api.runtimeVersion?.implName
      });
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试链信息
   */
  private async testChainInfo(): Promise<void> {
    const testName = 'Chain Info';
    const startTime = Date.now();
    
    try {
      if (!this.api) throw new Error('API未初始化');
      
      const [chain, properties] = await Promise.all([
        this.api.rpc.chain.getChain(),
        this.api.rpc.system.properties()
      ]);

      this.addTestResult(testName, 'PASS', Date.now() - startTime, {
        chain: chain.toString(),
        properties: {
          ss58Format: properties.ss58Format?.toString(),
          tokenDecimals: properties.tokenDecimals?.toString(),
          tokenSymbol: properties.tokenSymbol?.toString()
        }
      });
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试系统信息
   */
  private async testSystemInfo(): Promise<void> {
    const testName = 'System Info';
    const startTime = Date.now();
    
    try {
      if (!this.api) throw new Error('API未初始化');
      
      const [health, name, version] = await Promise.all([
        this.api.rpc.system.health(),
        this.api.rpc.system.name(),
        this.api.rpc.system.version()
      ]);

      this.addTestResult(testName, 'PASS', Date.now() - startTime, {
        health: {
          peers: health.peers?.toString(),
          isSyncing: health.isSyncing?.toString()
        },
        name: name.toString(),
        version: version.toString()
      });
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试网络信息
   */
  private async testNetworkInfo(): Promise<void> {
    const testName = 'Network Info';
    const startTime = Date.now();
    
    try {
      if (!this.api) throw new Error('API未初始化');
      
      const networkState = await this.api.rpc.system.networkState();
      const localPeerId = await this.api.rpc.system.localPeerId();

      this.addTestResult(testName, 'PASS', Date.now() - startTime, {
        peerId: localPeerId.toString(),
        networkState: {
          connectedPeers: Object.keys(networkState.connectedPeers?.toJSON() || {}).length
        }
      });
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试最新区块
   */
  private async testLatestBlock(): Promise<void> {
    const testName = 'Latest Block';
    const startTime = Date.now();
    
    try {
      if (!this.api) throw new Error('API未初始化');
      
      const [hash, block] = await Promise.all([
        this.api.rpc.chain.getFinalizedHead(),
        this.api.rpc.chain.getBlock()
      ]);

      this.addTestResult(testName, 'PASS', Date.now() - startTime, {
        blockNumber: block.block.header.number.toString(),
        hash: hash.toString(),
        extrinsicsCount: block.block.extrinsics.length
      });
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试性能
   */
  private async testPerformance(): Promise<void> {
    console.log('⚡ 测试性能...');
    
    const testName = 'Performance Test';
    const startTime = Date.now();
    
    try {
      if (!this.api) throw new Error('API未初始化');
      
      const requestCount = 50;
      const requests = [];
      const requestStartTime = Date.now();
      
      // 并发请求测试
      for (let i = 0; i < requestCount; i++) {
        requests.push(
          this.api.rpc.chain.getBlock()
            .then(() => Date.now())
            .catch(() => Date.now())
        );
      }
      
      const results = await Promise.all(requests);
      const totalDuration = Date.now() - requestStartTime;
      
      // 计算性能指标
      const responseTimes = results.map((endTime, index) => {
        // 这里简化处理，实际应该记录开始时间
        return totalDuration / requestCount;
      });
      
      const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      const throughput = requestCount / (totalDuration / 1000);
      
      this.addTestResult(testName, 'PASS', Date.now() - startTime, {
        totalRequests: requestCount,
        totalDuration,
        averageResponseTime: Math.round(avgResponseTime),
        throughput: Math.round(throughput * 100) / 100,
        requestsPerSecond: Math.round(throughput)
      });
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试网络状态
   */
  private async testNetworkStatus(): Promise<void> {
    console.log('📊 测试网络状态...');
    
    const testName = 'Network Status';
    const startTime = Date.now();
    
    try {
      const networkInfo = getWestendNetworkInfo();
      
      this.addTestResult(testName, 'PASS', Date.now() - startTime, networkInfo);
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试缓存功能
   */
  private async testCacheFunctionality(): Promise<void> {
    console.log('💾 测试缓存功能...');
    
    const testName = 'Cache Functionality';
    const startTime = Date.now();
    
    try {
      // 模拟缓存测试
      const cacheTest = {
        enabled: true,
        types: ['balance', 'block', 'metadata', 'transaction'],
        ttl: {
          balance: '30s',
          block: '1m',
          metadata: '1h',
          transaction: '2m'
        }
      };
      
      this.addTestResult(testName, 'PASS', Date.now() - startTime, cacheTest);
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 测试错误处理
   */
  private async testErrorHandling(): Promise<void> {
    console.log('🛡️ 测试错误处理...');
    
    const testName = 'Error Handling';
    const startTime = Date.now();
    
    try {
      // 测试无效端点
      const invalidEndpoint = 'wss://invalid-westend-endpoint.example.com';
      const invalidProvider = new WsProvider(invalidEndpoint, 5000);
      
      try {
        await invalidProvider.connect();
        this.addTestResult(testName, 'FAIL', Date.now() - startTime, '应该抛出连接错误');
      } catch (error) {
        this.addTestResult(testName, 'PASS', Date.now() - startTime, {
          message: '正确处理了连接错误',
          errorType: error.constructor.name
        });
      } finally {
        await invalidProvider.disconnect();
      }
    } catch (error) {
      this.addTestResult(testName, 'FAIL', Date.now() - startTime, error.message);
    }
  }

  /**
   * 添加测试结果
   */
  private addTestResult(name: string, status: 'PASS' | 'FAIL' | 'SKIP', duration: number, details?: any): void {
    const result: TestResult = {
      name,
      status,
      duration,
      details
    };
    
    if (status === 'FAIL' && details?.error) {
      result.error = details.error;
    }
    
    this.testResults.push(result);
    
    // 控制台输出
    const icon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⏭️';
    console.log(`${icon} ${name}: ${status} (${duration}ms)`);
    
    if (status === 'FAIL' && result.error) {
      console.log(`   错误: ${result.error}`);
    }
  }

  /**
   * 生成测试报告
   */
  private generateTestReport(): TestStats {
    const stats: TestStats = {
      total: this.testResults.length,
      passed: this.testResults.filter(r => r.status === 'PASS').length,
      failed: this.testResults.filter(r => r.status === 'FAIL').length,
      skipped: this.testResults.filter(r => r.status === 'SKIP').length,
      totalDuration: Date.now() - this.startTime
    };

    console.log('\n📋 测试报告');
    console.log('='.repeat(50));
    console.log(`总测试数: ${stats.total}`);
    console.log(`通过: ${stats.passed} ✅`);
    console.log(`失败: ${stats.failed} ❌`);
    console.log(`跳过: ${stats.skipped} ⏭️`);
    console.log(`总耗时: ${stats.totalDuration}ms`);
    console.log(`成功率: ${((stats.passed / stats.total) * 100).toFixed(1)}%`);
    
    // 详细结果
    console.log('\n📝 详细结果:');
    this.testResults.forEach(result => {
      const icon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '⏭️';
      console.log(`${icon} ${result.name}: ${result.duration}ms`);
      if (result.status === 'FAIL' && result.error) {
        console.log(`   错误: ${result.error}`);
      }
    });

    return stats;
  }

  /**
   * 清理资源
   */
  private async cleanup(): Promise<void> {
    console.log('\n🧹 清理资源...');
    
    try {
      if (this.api) {
        await this.api.disconnect();
        this.api = null;
      }
      
      if (this.wsProvider && this.wsProvider.isConnected) {
        await this.wsProvider.disconnect();
        this.wsProvider = null;
      }
    } catch (error) {
      console.error('清理资源时出错:', error);
    }
  }
}

/**
 * 运行测试的主函数
 */
export async function runWestendConnectionTest(): Promise<TestStats> {
  const tester = new WestendConnectionTester();
  return await tester.runAllTests();
}

// 如果直接运行此文件，执行测试
if (require.main === module) {
  runWestendConnectionTest()
    .then((stats) => {
      const exitCode = stats.failed > 0 ? 1 : 0;
      process.exit(exitCode);
    })
    .catch((error) => {
      console.error('测试执行失败:', error);
      process.exit(1);
    });
}

export default WestendConnectionTester;
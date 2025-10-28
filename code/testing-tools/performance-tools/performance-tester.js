const axios = require('axios');
const WebSocket = require('ws');
const chalk = require('chalk');
const Table = require('cli-table3');
const { createWriteStream } = require('fs');
const { performance } = require('perf_hooks');

class PerformanceTester {
  constructor(baseUrl = 'http://localhost:3001') {
    this.baseUrl = baseUrl;
    this.results = [];
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      totalResponseTime: 0,
      minResponseTime: Infinity,
      maxResponseTime: 0,
      errorCount: {}
    };
  }

  // 单个请求测试
  async singleRequest(endpoint, method = 'GET', data = null, options = {}) {
    const startTime = performance.now();
    const startMemory = process.memoryUsage();
    
    try {
      const config = {
        method,
        url: `${this.baseUrl}${endpoint}`,
        timeout: options.timeout || 10000,
        validateStatus: () => true
      };
      
      if (data && (method === 'POST' || method === 'PUT')) {
        config.data = data;
      }
      
      const response = await axios(config);
      const endTime = performance.now();
      const endMemory = process.memoryUsage();
      const responseTime = endTime - startTime;
      
      const result = {
        endpoint,
        method,
        statusCode: response.status,
        responseTime,
        success: response.status < 400,
        timestamp: Date.now(),
        memoryDelta: {
          heapUsed: endMemory.heapUsed - startMemory.heapUsed,
          heapTotal: endMemory.heapTotal - startMemory.heapTotal,
          external: endMemory.external - startMemory.external
        }
      };
      
      this.recordResult(result);
      return result;
    } catch (error) {
      const endTime = performance.now();
      const responseTime = endTime - startTime;
      
      const result = {
        endpoint,
        method,
        statusCode: 0,
        responseTime,
        success: false,
        error: error.message,
        timestamp: Date.now()
      };
      
      this.recordResult(result);
      return result;
    }
  }

  // 并发请求测试
  async concurrentRequests(endpoint, method = 'GET', data = null, concurrency = 10, duration = 10000) {
    console.log(chalk.blue(`开始并发测试: ${concurrency} 并发, 持续 ${duration}ms`));
    
    const startTime = Date.now();
    const endTime = startTime + duration;
    const workers = [];
    
    // 创建工作进程
    for (let i = 0; i < concurrency; i++) {
      workers.push(this.worker(endpoint, method, data, startTime, endTime));
    }
    
    await Promise.all(workers);
    this.printResults();
  }

  // 工作进程
  async worker(endpoint, method, data, startTime, endTime) {
    while (Date.now() < endTime) {
      await this.singleRequest(endpoint, method, data);
      // 随机延迟，避免同步
      await this.sleep(Math.random() * 100);
    }
  }

  // 负载测试
  async loadTest(config) {
    const {
      endpoint,
      method = 'GET',
      data = null,
      concurrency = 10,
      duration = 30000,
      rampUp = 5000,
      name = '负载测试'
    } = config;
    
    console.log(chalk.green(`开始${name}`));
    console.log(chalk.gray(`配置: ${concurrency} 并发, 持续 ${duration}ms, 预热 ${rampUp}ms`));
    
    const startTime = performance.now();
    const workers = [];
    
    // 预热阶段
    console.log(chalk.yellow('预热阶段...'));
    await this.sleep(rampUp);
    
    // 负载测试
    console.log(chalk.yellow('负载测试阶段...'));
    for (let i = 0; i < concurrency; i++) {
      workers.push(this.loadTestWorker(endpoint, method, data, duration));
    }
    
    await Promise.all(workers);
    
    const endTime = performance.now();
    const totalTime = endTime - startTime;
    
    console.log(chalk.green(`\n${name}完成，总耗时: ${totalTime.toFixed(2)}ms`));
    this.printDetailedResults(name);
  }

  // 负载测试工作进程
  async loadTestWorker(endpoint, method, data, duration) {
    const startTime = Date.now();
    const endTime = startTime + duration;
    
    while (Date.now() < endTime) {
      await this.singleRequest(endpoint, method, data);
      await this.sleep(Math.random() * 50); // 最小延迟
    }
  }

  // 压力测试
  async stressTest(config) {
    const {
      endpoints,
      maxConcurrency = 100,
      stepSize = 10,
      stepInterval = 5000,
      name = '压力测试'
    } = config;
    
    console.log(chalk.red(`开始${name}`));
    console.log(chalk.gray(`最大并发: ${maxConcurrency}, 步长: ${stepSize}, 间隔: ${stepInterval}ms`));
    
    for (let concurrency = stepSize; concurrency <= maxConcurrency; concurrency += stepSize) {
      console.log(chalk.yellow(`\n测试并发级别: ${concurrency}`));
      
      const promises = [];
      for (let i = 0; i < concurrency; i++) {
        const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
        promises.push(this.singleRequest(endpoint));
      }
      
      const results = await Promise.allSettled(promises);
      const successCount = results.filter(r => r.status === 'fulfilled').length;
      const errorRate = ((concurrency - successCount) / concurrency * 100).toFixed(2);
      
      console.log(chalk.gray(`成功率: ${successCount}/${concurrency} (${errorRate}% 错误率)`));
      
      if (successCount / concurrency < 0.8) {
        console.log(chalk.red(`错误率过高，停止压力测试`));
        break;
      }
      
      await this.sleep(stepInterval);
    }
  }

  // 持久性测试
  async enduranceTest(config) {
    const {
      endpoint,
      method = 'GET',
      data = null,
      duration = 300000, // 5分钟
      interval = 1000,
      name = '持久性测试'
    } = config;
    
    console.log(chalk.blue(`开始${name}`));
    console.log(chalk.gray(`持续时间: ${duration}ms, 间隔: ${interval}ms`));
    
    const startTime = Date.now();
    const endTime = startTime + duration;
    const metrics = {
      requests: 0,
      errors: 0,
      responseTimes: [],
      timestamps: []
    };
    
    while (Date.now() < endTime) {
      const result = await this.singleRequest(endpoint, method, data);
      metrics.requests++;
      metrics.responseTimes.push(result.responseTime);
      metrics.timestamps.push(Date.now());
      
      if (!result.success) {
        metrics.errors++;
      }
      
      if (metrics.requests % 100 === 0) {
        const avgResponseTime = metrics.responseTimes.slice(-100).reduce((a, b) => a + b, 0) / 100;
        const errorRate = (metrics.errors / metrics.requests * 100).toFixed(2);
        console.log(chalk.gray(`进度: ${metrics.requests} 请求, 平均响应时间: ${avgResponseTime.toFixed(2)}ms, 错误率: ${errorRate}%`));
      }
      
      await this.sleep(interval);
    }
    
    this.printEnduranceResults(metrics, name);
  }

  // WebSocket性能测试
  async websocketTest(url, duration = 10000) {
    console.log(chalk.magenta('开始WebSocket性能测试'));
    
    const startTime = Date.now();
    const endTime = startTime + duration;
    const metrics = {
      connections: 0,
      messagesSent: 0,
      messagesReceived: 0,
      errors: 0
    };
    
    const connections = [];
    
    while (Date.now() < endTime) {
      try {
        const ws = new WebSocket(url);
        
        ws.on('open', () => {
          metrics.connections++;
          connections.push(ws);
          
          // 发送测试消息
          ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
          metrics.messagesSent++;
        });
        
        ws.on('message', (data) => {
          metrics.messagesReceived++;
        });
        
        ws.on('error', () => {
          metrics.errors++;
        });
        
        ws.on('close', () => {
          const index = connections.indexOf(ws);
          if (index > -1) {
            connections.splice(index, 1);
          }
        });
        
        // 随机延迟
        await this.sleep(Math.random() * 500);
      } catch (error) {
        metrics.errors++;
      }
    }
    
    // 关闭所有连接
    connections.forEach(ws => ws.close());
    
    console.log(chalk.magenta('\nWebSocket测试结果:'));
    console.log(chalk.gray(`连接数: ${metrics.connections}`));
    console.log(chalk.gray(`发送消息: ${metrics.messagesSent}`));
    console.log(chalk.gray(`接收消息: ${metrics.messagesReceived}`));
    console.log(chalk.gray(`错误数: ${metrics.errors}`));
  }

  // 记录结果
  recordResult(result) {
    this.results.push(result);
    this.updateMetrics(result);
  }

  // 更新指标
  updateMetrics(result) {
    this.metrics.totalRequests++;
    
    if (result.success) {
      this.metrics.successfulRequests++;
    } else {
      this.metrics.failedRequests++;
    }
    
    this.metrics.totalResponseTime += result.responseTime;
    this.metrics.minResponseTime = Math.min(this.metrics.minResponseTime, result.responseTime);
    this.metrics.maxResponseTime = Math.max(this.metrics.maxResponseTime, result.responseTime);
    
    if (result.error) {
      this.metrics.errorCount[result.error] = (this.metrics.errorCount[result.error] || 0) + 1;
    }
  }

  // 打印结果
  printResults() {
    const table = new Table({
      head: ['指标', '值'],
      colWidths: [30, 20]
    });
    
    table.push(
      ['总请求数', this.metrics.totalRequests],
      ['成功请求数', this.metrics.successfulRequests],
      ['失败请求数', this.metrics.failedRequests],
      ['成功率', `${(this.metrics.successfulRequests / this.metrics.totalRequests * 100).toFixed(2)}%`],
      ['平均响应时间', `${(this.metrics.totalResponseTime / this.metrics.totalRequests).toFixed(2)}ms`],
      ['最小响应时间', `${this.metrics.minResponseTime.toFixed(2)}ms`],
      ['最大响应时间', `${this.metrics.maxResponseTime.toFixed(2)}ms`]
    );
    
    console.log(table.toString());
  }

  // 打印详细结果
  printDetailedResults(testName) {
    console.log(chalk.green(`\n=== ${testName} 详细报告 ===`));
    
    const successRate = (this.metrics.successfulRequests / this.metrics.totalRequests * 100).toFixed(2);
    const avgResponseTime = (this.metrics.totalResponseTime / this.metrics.totalRequests).toFixed(2);
    const throughput = (this.metrics.totalRequests / (Date.now() - this.results[0].timestamp) * 1000).toFixed(2);
    
    console.log(chalk.cyan(`成功率: ${successRate}%`));
    console.log(chalk.cyan(`平均响应时间: ${avgResponseTime}ms`));
    console.log(chalk.cyan(`吞吐量: ${throughput} 请求/秒`));
    
    if (Object.keys(this.metrics.errorCount).length > 0) {
      console.log(chalk.red('\n错误统计:'));
      Object.entries(this.metrics.errorCount).forEach(([error, count]) => {
        console.log(chalk.red(`  ${error}: ${count}`));
      });
    }
    
    // 响应时间分布
    const responseTimes = this.results.map(r => r.responseTime).sort((a, b) => a - b);
    const p50 = responseTimes[Math.floor(responseTimes.length * 0.5)];
    const p95 = responseTimes[Math.floor(responseTimes.length * 0.95)];
    const p99 = responseTimes[Math.floor(responseTimes.length * 0.99)];
    
    console.log(chalk.cyan('\n响应时间分布:'));
    console.log(chalk.gray(`  P50: ${p50.toFixed(2)}ms`));
    console.log(chalk.gray(`  P95: ${p95.toFixed(2)}ms`));
    console.log(chalk.gray(`  P99: ${p99.toFixed(2)}ms`));
  }

  // 打印持久性测试结果
  printEnduranceResults(metrics, testName) {
    console.log(chalk.green(`\n=== ${testName} 报告 ===`));
    
    const avgResponseTime = metrics.responseTimes.reduce((a, b) => a + b, 0) / metrics.responseTimes.length;
    const errorRate = (metrics.errors / metrics.requests * 100).toFixed(2);
    const throughput = (metrics.requests / (metrics.timestamps[metrics.timestamps.length - 1] - metrics.timestamps[0]) * 1000).toFixed(2);
    
    console.log(chalk.cyan(`总请求数: ${metrics.requests}`));
    console.log(chalk.cyan(`错误数: ${metrics.errors}`));
    console.log(chalk.cyan(`错误率: ${errorRate}%`));
    console.log(chalk.cyan(`平均响应时间: ${avgResponseTime.toFixed(2)}ms`));
    console.log(chalk.cyan(`吞吐量: ${throughput} 请求/秒`));
    
    // 保存结果到CSV
    this.saveToCSV(metrics, testName);
  }

  // 保存结果到CSV
  saveToCSV(metrics, testName) {
    const filename = `${testName.replace(/\s+/g, '_')}_${Date.now()}.csv`;
    const csvStream = createWriteStream(filename);
    
    csvStream.write('timestamp,response_time,success\n');
    metrics.timestamps.forEach((timestamp, index) => {
      csvStream.write(`${timestamp},${metrics.responseTimes[index]},true\n`);
    });
    
    csvStream.end();
    console.log(chalk.gray(`结果已保存到: ${filename}`));
  }

  // 工具函数
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 重置指标
  resetMetrics() {
    this.results = [];
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      totalResponseTime: 0,
      minResponseTime: Infinity,
      maxResponseTime: 0,
      errorCount: {}
    };
  }
}

// 预定义测试场景
const testScenarios = {
  // API基础功能测试
  basicAPI: {
    name: 'API基础功能测试',
    tests: [
      { endpoint: '/api/health', method: 'GET' },
      { endpoint: '/api/wallets', method: 'GET' },
      { endpoint: '/api/transactions', method: 'GET' },
      { endpoint: '/api/blockchain', method: 'GET' }
    ]
  },

  // 钱包操作测试
  walletOperations: {
    name: '钱包操作测试',
    tests: [
      { endpoint: '/api/wallets', method: 'GET' },
      { endpoint: '/api/wallets/wallet_1', method: 'GET' }
    ]
  },

  // 交易操作测试
  transactionOperations: {
    name: '交易操作测试',
    tests: [
      { endpoint: '/api/transactions', method: 'GET' },
      { 
        endpoint: '/api/transactions', 
        method: 'POST',
        data: { from: 'wallet_1', to: 'wallet_2', amount: 100 }
      }
    ]
  },

  // X402支付测试
  x402Payment: {
    name: 'X402支付测试',
    tests: [
      { 
        endpoint: '/api/x402/pay', 
        method: 'POST',
        data: { 
          merchantId: 'test_merchant', 
          amount: 99.99, 
          currency: 'USD',
          description: '性能测试支付'
        }
      }
    ]
  }
};

// 主函数
async function main() {
  const tester = new PerformanceTester();
  
  console.log(chalk.bold.blue('\n=== X402性能测试工具 ===\n'));
  
  // 运行基础API测试
  console.log(chalk.yellow('1. 基础API测试'));
  for (const test of testScenarios.basicAPI.tests) {
    await tester.singleRequest(test.endpoint, test.method, test.data);
  }
  tester.printResults();
  tester.resetMetrics();
  
  // 运行负载测试
  console.log(chalk.yellow('\n2. 负载测试'));
  await tester.loadTest({
    endpoint: '/api/health',
    method: 'GET',
    concurrency: 20,
    duration: 30000,
    name: '健康检查负载测试'
  });
  
  // 运行压力测试
  console.log(chalk.yellow('\n3. 压力测试'));
  await tester.stressTest({
    endpoints: ['/api/health', '/api/wallets', '/api/transactions'],
    maxConcurrency: 50,
    stepSize: 5,
    stepInterval: 2000,
    name: 'API压力测试'
  });
  
  // 运行WebSocket测试
  console.log(chalk.yellow('\n4. WebSocket测试'));
  await tester.websocketTest('ws://localhost:3001', 10000);
  
  console.log(chalk.bold.green('\n所有测试完成！'));
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { PerformanceTester, testScenarios };
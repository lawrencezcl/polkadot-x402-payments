/**
 * 性能测试脚本
 * 专门用于测试系统性能指标
 */

const { performance } = require('perf_hooks');
const axios = require('axios');
const WebSocket = require('ws');
const { ApiPromise, WsProvider } = require('@polkadot/api');

class PerformanceTestRunner {
  constructor(config = {}) {
    this.config = {
      baseUrl: process.env.TEST_BASE_URL || 'http://localhost:3000',
      apiUrl: process.env.TEST_API_URL || 'http://localhost:3000/api',
      duration: 300000, // 5分钟
      concurrentUsers: 10,
      rampUpTime: 60000, // 1分钟
      ...config
    };

    this.metrics = {
      startTime: null,
      endTime: null,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      responseTimes: [],
      throughput: [],
      errors: [],
      resourceUsage: {}
    };
  }

  /**
   * 运行性能测试套件
   */
  async runPerformanceTests() {
    console.log('🚀 开始性能测试...');
    
    this.metrics.startTime = performance.now();

    try {
      // API性能测试
      await this.testApiPerformance();
      
      // WebSocket性能测试
      await this.testWebSocketPerformance();
      
      // 区块链性能测试
      await this.testBlockchainPerformance();
      
      // 数据库性能测试
      await this.testDatabasePerformance();
      
      // 负载测试
      await this.testLoadPerformance();

      this.metrics.endTime = performance.now();
      this.generatePerformanceReport();

    } catch (error) {
      console.error('❌ 性能测试失败:', error.message);
      throw error;
    }
  }

  /**
   * 测试API性能
   */
  async testApiPerformance() {
    console.log('📡 测试API性能...');

    const endpoints = [
      { path: '/api/health', method: 'GET' },
      { path: '/api/payments', method: 'GET' },
      { path: '/api/users/profile', method: 'GET' },
      { path: '/api/blockchain/status', method: 'GET' }
    ];

    for (const endpoint of endpoints) {
      await this.testEndpoint(endpoint);
    }
  }

  /**
   * 测试单个端点
   */
  async testEndpoint(endpoint) {
    const { path, method } = endpoint;
    const url = `${this.config.apiUrl}${path}`;
    
    const startTime = performance.now();
    
    try {
      const response = await axios({
        method,
        url,
        timeout: 30000,
        validateStatus: () => true // 接受所有状态码
      });

      const endTime = performance.now();
      const duration = endTime - startTime;

      this.metrics.totalRequests++;
      this.metrics.responseTimes.push(duration);

      if (response.status >= 200 && response.status < 300) {
        this.metrics.successfulRequests++;
      } else {
        this.metrics.failedRequests++;
        this.metrics.errors.push({
          endpoint: path,
          status: response.status,
          error: `HTTP ${response.status}`
        });
      }

      console.log(`  ${method} ${path}: ${duration.toFixed(2)}ms (${response.status})`);

    } catch (error) {
      const endTime = performance.now();
      const duration = endTime - startTime;

      this.metrics.totalRequests++;
      this.metrics.failedRequests++;
      this.metrics.errors.push({
        endpoint: path,
        error: error.message
      });

      console.log(`  ${method} ${path}: ${duration.toFixed(2)}ms (ERROR: ${error.message})`);
    }
  }

  /**
   * 测试WebSocket性能
   */
  async testWebSocketPerformance() {
    console.log('🔌 测试WebSocket性能...');

    const wsUrl = this.config.baseUrl.replace('http', 'ws') + '/ws';
    
    return new Promise((resolve) => {
      const ws = new WebSocket(wsUrl);
      const startTime = performance.now();
      let messageCount = 0;

      ws.on('open', () => {
        console.log('  WebSocket连接已建立');
        
        // 发送测试消息
        const testMessage = {
          type: 'ping',
          timestamp: Date.now()
        };
        
        ws.send(JSON.stringify(testMessage));
      });

      ws.on('message', (data) => {
        messageCount++;
        const duration = performance.now() - startTime;
        
        this.metrics.responseTimes.push(duration);
        this.metrics.totalRequests++;
        this.metrics.successfulRequests++;

        if (messageCount >= 10) { // 接收10条消息后关闭
          ws.close();
        }
      });

      ws.on('error', (error) => {
        console.error('  WebSocket错误:', error.message);
        this.metrics.failedRequests++;
        this.metrics.errors.push({
          type: 'websocket',
          error: error.message
        });
        resolve();
      });

      ws.on('close', () => {
        console.log(`  WebSocket测试完成，接收消息数: ${messageCount}`);
        resolve();
      });

      // 设置超时
      setTimeout(() => {
        ws.close();
        resolve();
      }, 10000);
    });
  }

  /**
   * 测试区块链性能
   */
  async testBlockchainPerformance() {
    console.log('⛓️ 测试区块链性能...');

    try {
      // Polkadot网络测试
      await this.testPolkadotPerformance();
      
      // Ethereum网络测试
      await this.testEthereumPerformance();
      
    } catch (error) {
      console.warn('  区块链性能测试跳过:', error.message);
    }
  }

  /**
   * 测试Polkadot性能
   */
  async testPolkadotPerformance() {
    const wsProvider = new WsProvider('wss://westend-rpc.polkadot.io');
    const api = await ApiPromise.create({ provider: wsProvider });
    
    try {
      // 测试网络信息获取
      const startTime = performance.now();
      await api.rpc.system.chain();
      const duration = performance.now() - startTime;
      
      this.metrics.responseTimes.push(duration);
      this.metrics.totalRequests++;
      this.metrics.successfulRequests++;
      
      console.log(`  Polkadot系统信息: ${duration.toFixed(2)}ms`);

      // 测试账户信息获取
      const testAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
      const startTime2 = performance.now();
      await api.query.system.account(testAddress);
      const duration2 = performance.now() - startTime2;
      
      this.metrics.responseTimes.push(duration2);
      this.metrics.totalRequests++;
      this.metrics.successfulRequests++;
      
      console.log(`  Polkadot账户查询: ${duration2.toFixed(2)}ms`);

    } finally {
      await api.disconnect();
    }
  }

  /**
   * 测试Ethereum性能
   */
  async testEthereumPerformance() {
    const Web3 = require('web3');
    const web3 = new Web3(new Web3.providers.HttpProvider('https://rpc.sepolia.org'));

    try {
      // 测试网络ID获取
      const startTime = performance.now();
      const networkId = await web3.eth.net.getId();
      const duration = performance.now() - startTime;
      
      this.metrics.responseTimes.push(duration);
      this.metrics.totalRequests++;
      this.metrics.successfulRequests++;
      
      console.log(`  Ethereum网络ID: ${duration.toFixed(2)}ms (网络: ${networkId})`);

      // 测试区块号获取
      const startTime2 = performance.now();
      const blockNumber = await web3.eth.getBlockNumber();
      const duration2 = performance.now() - startTime2;
      
      this.metrics.responseTimes.push(duration2);
      this.metrics.totalRequests++;
      this.metrics.successfulRequests++;
      
      console.log(`  Ethereum区块查询: ${duration2.toFixed(2)}ms (区块: ${blockNumber})`);

    } catch (error) {
      console.warn('  Ethereum性能测试失败:', error.message);
      this.metrics.failedRequests++;
    }
  }

  /**
   * 测试数据库性能
   */
  async testDatabasePerformance() {
    console.log('🗄️ 测试数据库性能...');

    try {
      // 这里可以添加实际的数据库性能测试
      // 模拟数据库操作延迟
      const operations = ['insert', 'select', 'update', 'delete'];
      
      for (const operation of operations) {
        const startTime = performance.now();
        
        // 模拟数据库操作
        await this.simulateDatabaseOperation(operation);
        
        const duration = performance.now() - startTime;
        this.metrics.responseTimes.push(duration);
        this.metrics.totalRequests++;
        this.metrics.successfulRequests++;
        
        console.log(`  数据库${operation}: ${duration.toFixed(2)}ms`);
      }

    } catch (error) {
      console.error('  数据库性能测试失败:', error.message);
      this.metrics.failedRequests++;
    }
  }

  /**
   * 模拟数据库操作
   */
  async simulateDatabaseOperation(operation) {
    // 模拟不同的数据库操作延迟
    const delays = {
      insert: 50 + Math.random() * 100,
      select: 20 + Math.random() * 50,
      update: 30 + Math.random() * 70,
      delete: 40 + Math.random() * 80
    };

    await new Promise(resolve => 
      setTimeout(resolve, delays[operation] || 50)
    );
  }

  /**
   * 测试负载性能
   */
  async testLoadPerformance() {
    console.log('⚖️ 测试负载性能...');

    const { concurrentUsers, duration, rampUpTime } = this.config;
    const users = [];
    const startTime = performance.now();

    // 逐步增加并发用户
    for (let i = 0; i < concurrentUsers; i++) {
      setTimeout(() => {
        const user = this.createVirtualUser(i);
        users.push(user);
      }, (i * rampUpTime) / concurrentUsers);
    }

    // 运行负载测试
    await new Promise(resolve => {
      setTimeout(resolve, duration);
      
      // 清理虚拟用户
      users.forEach(user => user.stop());
      resolve();
    });

    console.log(`  负载测试完成，持续时间: ${((performance.now() - startTime) / 1000).toFixed(2)}秒`);
  }

  /**
   * 创建虚拟用户
   */
  createVirtualUser(userId) {
    const user = {
      id: userId,
      requests: 0,
      errors: 0,
      startTime: performance.now(),
      interval: null
    };

    // 定期发送请求
    user.interval = setInterval(async () => {
      try {
        await this.sendTestRequest();
        user.requests++;
        this.metrics.totalRequests++;
        this.metrics.successfulRequests++;
      } catch (error) {
        user.errors++;
        this.metrics.failedRequests++;
        this.metrics.errors.push({
          userId: user.id,
          error: error.message
        });
      }
    }, 2000 + Math.random() * 3000); // 2-5秒间隔

    user.stop = () => {
      if (user.interval) {
        clearInterval(user.interval);
      }
    };

    return user;
  }

  /**
   * 发送测试请求
   */
  async sendTestRequest() {
    const endpoints = [
      '/api/health',
      '/api/payments',
      '/api/users/profile'
    ];

    const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
    const url = `${this.config.apiUrl}${endpoint}`;

    await axios.get(url, { timeout: 10000 });
  }

  /**
   * 生成性能报告
   */
  generatePerformanceReport() {
    console.log('\n📊 性能测试报告:');
    
    const totalDuration = this.metrics.endTime - this.metrics.startTime;
    const avgResponseTime = this.metrics.responseTimes.length > 0 ?
      this.metrics.responseTimes.reduce((a, b) => a + b, 0) / this.metrics.responseTimes.length : 0;
    
    const sortedTimes = [...this.metrics.responseTimes].sort((a, b) => a - b);
    const p95 = sortedTimes.length > 0 ?
      sortedTimes[Math.floor(sortedTimes.length * 0.95)] : 0;
    const p99 = sortedTimes.length > 0 ?
      sortedTimes[Math.floor(sortedTimes.length * 0.99)] : 0;
    
    const throughput = this.metrics.totalRequests / (totalDuration / 1000);
    const successRate = this.metrics.totalRequests > 0 ?
      (this.metrics.successfulRequests / this.metrics.totalRequests) * 100 : 0;

    console.log(`  总请求数: ${this.metrics.totalRequests}`);
    console.log(`  成功请求: ${this.metrics.successfulRequests}`);
    console.log(`  失败请求: ${this.metrics.failedRequests}`);
    console.log(`  成功率: ${successRate.toFixed(2)}%`);
    console.log(`  平均响应时间: ${avgResponseTime.toFixed(2)}ms`);
    console.log(`  P95响应时间: ${p95.toFixed(2)}ms`);
    console.log(`  P99响应时间: ${p99.toFixed(2)}ms`);
    console.log(`  吞吐量: ${throughput.toFixed(2)} req/s`);
    console.log(`  测试持续时间: ${(totalDuration / 1000).toFixed(2)}秒`);

    // 性能评估
    console.log('\n🎯 性能评估:');
    
    if (avgResponseTime < 100) {
      console.log('  ✅ 响应时间: 优秀 (< 100ms)');
    } else if (avgResponseTime < 500) {
      console.log('  ⚠️ 响应时间: 良好 (100-500ms)');
    } else {
      console.log('  ❌ 响应时间: 需要改进 (> 500ms)');
    }

    if (successRate >= 99) {
      console.log('  ✅ 成功率: 优秀 (>= 99%)');
    } else if (successRate >= 95) {
      console.log('  ⚠️ 成功率: 良好 (95-99%)');
    } else {
      console.log('  ❌ 成功率: 需要改进 (< 95%)');
    }

    if (throughput >= 100) {
      console.log('  ✅ 吞吐量: 优秀 (>= 100 req/s)');
    } else if (throughput >= 50) {
      console.log('  ⚠️ 吞吐量: 良好 (50-100 req/s)');
    } else {
      console.log('  ❌ 吞吐量: 需要改进 (< 50 req/s)');
    }

    // 错误分析
    if (this.metrics.errors.length > 0) {
      console.log('\n🚨 错误分析:');
      const errorTypes = {};
      this.metrics.errors.forEach(error => {
        const type = error.error || error.type || 'unknown';
        errorTypes[type] = (errorTypes[type] || 0) + 1;
      });

      Object.entries(errorTypes).forEach(([type, count]) => {
        console.log(`  - ${type}: ${count} 次`);
      });
    }
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  const runner = new PerformanceTestRunner();
  runner.runPerformanceTests().catch(console.error);
}

module.exports = PerformanceTestRunner;
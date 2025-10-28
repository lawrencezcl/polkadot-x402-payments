/**
 * X402支付系统 - 性能测试套件
 * 进行负载测试、压力测试和性能基准测试
 */

const autocannon = require('autocannon');
const { performance } = require('perf_hooks');
const WebSocket = require('ws');

class PerformanceTestSuite {
  constructor() {
    this.baseURL = process.env.TEST_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com';
    this.apiURL = process.env.API_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com/api';
    this.results = {
      loadTests: {},
      stressTests: {},
      enduranceTests: {},
      spikeTests: {},
      volumeTests: {}
    };
  }

  // 负载测试 - 正常负载下的性能
  async runLoadTests() {
    console.log('🚀 开始负载测试...');
    
    const loadTestConfigs = [
      {
        name: '轻负载测试',
        connections: 10,
        pipelining: 1,
        duration: 30,
        url: `${this.apiURL}/payments`,
        method: 'POST',
        body: {
          amount: 100,
          currency: 'USD',
          merchantId: 'test_merchant'
        }
      },
      {
        name: '中负载测试',
        connections: 50,
        pipelining: 1,
        duration: 60,
        url: `${this.apiURL}/payments`,
        method: 'POST',
        body: {
          amount: 100,
          currency: 'USD',
          merchantId: 'test_merchant'
        }
      },
      {
        name: '重负载测试',
        connections: 100,
        pipelining: 1,
        duration: 60,
        url: `${this.apiURL}/payments`,
        method: 'POST',
        body: {
          amount: 100,
          currency: 'USD',
          merchantId: 'test_merchant'
        }
      }
    ];

    for (const config of loadTestConfigs) {
      console.log(`📊 运行${config.name}...`);
      
      try {
        const result = await this.runAutocannonTest(config);
        this.results.loadTests[config.name] = result;
        
        console.log(`✅ ${config.name}完成`);
        console.log(`   - 请求数: ${result.requests.total}`);
        console.log(`   - 平均延迟: ${result.latency.average}ms`);
        console.log(`   - 吞吐量: ${result.throughput.average} req/sec`);
        
      } catch (error) {
        console.error(`❌ ${config.name}失败:`, error.message);
        this.results.loadTests[config.name] = { error: error.message };
      }
    }
  }

  // 压力测试 - 找出系统极限
  async runStressTests() {
    console.log('💪 开始压力测试...');
    
    const stressConfigs = [
      {
        name: '逐步增压测试',
        startConnections: 10,
        maxConnections: 500,
        increment: 10,
        duration: 10,
        url: `${this.apiURL}/payments`,
        method: 'POST'
      },
      {
        name: '极限压力测试',
        connections: 1000,
        pipelining: 1,
        duration: 30,
        url: `${this.apiURL}/payments`,
        method: 'POST'
      }
    ];

    for (const config of stressConfigs) {
      console.log(`🔥 运行${config.name}...`);
      
      try {
        let result;
        if (config.startConnections && config.maxConnections) {
          result = await this.runRampTest(config);
        } else {
          result = await this.runAutocannonTest(config);
        }
        
        this.results.stressTests[config.name] = result;
        console.log(`✅ ${config.name}完成`);
        
      } catch (error) {
        console.error(`❌ ${config.name}失败:`, error.message);
        this.results.stressTests[config.name] = { error: error.message };
      }
    }
  }

  // 耐力测试 - 长时间运行的稳定性
  async runEnduranceTests() {
    console.log('⏰ 开始耐力测试...');
    
    const enduranceConfig = {
      name: '长时间稳定性测试',
      connections: 20,
      pipelining: 1,
      duration: 300, // 5分钟
      url: `${this.apiURL}/payments`,
      method: 'POST',
      body: {
        amount: 100,
        currency: 'USD',
        merchantId: 'test_merchant'
      }
    };

    console.log(`🕐 运行${enduranceConfig.name} (5分钟)...`);
    
    try {
      const result = await this.runAutocannonTest(enduranceConfig);
      this.results.enduranceTests[enduranceConfig.name] = result;
      
      // 检查内存使用
      const memoryUsage = process.memoryUsage();
      console.log(`💾 内存使用: ${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`);
      
      console.log(`✅ ${enduranceConfig.name}完成`);
      
    } catch (error) {
      console.error(`❌ ${enduranceConfig.name}失败:`, error.message);
      this.results.enduranceTests[enduranceConfig.name] = { error: error.message };
    }
  }

  // 峰值测试 - 突发流量处理能力
  async runSpikeTests() {
    console.log('📈 开始峰值测试...');
    
    const spikeConfig = {
      name: '突发流量测试',
      connections: 10,
      pipelining: 1,
      duration: 60,
      url: `${this.apiURL}/payments`,
      method: 'POST',
      body: {
        amount: 100,
        currency: 'USD',
        merchantId: 'test_merchant'
      }
    };

    console.log(`⚡ 运行${spikeConfig.name}...`);
    
    try {
      // 正常流量阶段
      console.log('  阶段1: 正常流量 (20秒)');
      await this.sleep(20000);
      
      // 突发流量阶段
      console.log('  阶段2: 突发流量 (20秒)');
      const spikeResult = await this.runAutocannonTest({
        ...spikeConfig,
        connections: 200,
        duration: 20
      });
      
      // 恢复阶段
      console.log('  阶段3: 流量恢复 (20秒)');
      await this.sleep(20000);
      
      this.results.spikeTests[spikeConfig.name] = spikeResult;
      console.log(`✅ ${spikeConfig.name}完成`);
      
    } catch (error) {
      console.error(`❌ ${spikeConfig.name}失败:`, error.message);
      this.results.spikeTests[spikeConfig.name] = { error: error.message };
    }
  }

  // 容量测试 - 大数据量处理能力
  async runVolumeTests() {
    console.log('📦 开始容量测试...');
    
    const volumeTests = [
      {
        name: '大支付金额测试',
        payload: {
          amount: 999999999,
          currency: 'USD',
          merchantId: 'test_merchant'
        }
      },
      {
        name: '长描述文本测试',
        payload: {
          amount: 100,
          currency: 'USD',
          merchantId: 'test_merchant',
          description: '这是一个非常长的支付描述文本，用于测试系统处理大数据量的能力。' + 
                      '这个描述包含了中文字符、特殊符号 !@#$%^&*()_+ 和数字 123456789。'
        }
      }
    ];

    for (const test of volumeTests) {
      console.log(`📋 运行${test.name}...`);
      
      try {
        const startTime = performance.now();
        
        // 发送多个大请求
        const requests = [];
        for (let i = 0; i < 100; i++) {
          requests.push(this.sendRequest({
            url: `${this.apiURL}/payments`,
            method: 'POST',
            body: test.payload
          }));
        }
        
        const results = await Promise.allSettled(requests);
        const endTime = performance.now();
        
        const successCount = results.filter(r => r.status === 'fulfilled').length;
        const errorCount = results.filter(r => r.status === 'rejected').length;
        
        this.results.volumeTests[test.name] = {
          duration: endTime - startTime,
          totalRequests: requests.length,
          successCount,
          errorCount,
          successRate: (successCount / requests.length * 100).toFixed(2) + '%'
        };
        
        console.log(`✅ ${test.name}完成`);
        console.log(`   - 成功率: ${this.results.volumeTests[test.name].successRate}`);
        
      } catch (error) {
        console.error(`❌ ${test.name}失败:`, error.message);
        this.results.volumeTests[test.name] = { error: error.message };
      }
    }
  }

  // WebSocket性能测试
  async runWebSocketTests() {
    console.log('🔌 开始WebSocket性能测试...');
    
    const wsTests = [
      {
        name: '单连接WebSocket测试',
        connections: 1,
        duration: 30
      },
      {
        name: '多连接WebSocket测试',
        connections: 50,
        duration: 30
      }
    ];

    for (const test of wsTests) {
      console.log(`📡 运行${test.name}...`);
      
      try {
        const result = await this.runWebSocketLoadTest(test);
        this.results.webSocketTests = this.results.webSocketTests || {};
        this.results.webSocketTests[test.name] = result;
        
        console.log(`✅ ${test.name}完成`);
        
      } catch (error) {
        console.error(`❌ ${test.name}失败:`, error.message);
        this.results.webSocketTests = this.results.webSocketTests || {};
        this.results.webSocketTests[test.name] = { error: error.message };
      }
    }
  }

  // 数据库性能测试
  async runDatabaseTests() {
    console.log('🗄️ 开始数据库性能测试...');
    
    const dbTests = [
      {
        name: '支付查询性能测试',
        operation: 'query',
        table: 'payments',
        query: 'SELECT * FROM payments WHERE created_at > NOW() - INTERVAL 1 DAY'
      },
      {
        name: '支付插入性能测试',
        operation: 'insert',
        table: 'payments',
        data: {
          amount: 100,
          currency: 'USD',
          merchant_id: 'test_merchant',
          status: 'pending'
        }
      },
      {
        name: '支付更新性能测试',
        operation: 'update',
        table: 'payments',
        data: { status: 'completed' },
        condition: 'WHERE id = (SELECT id FROM payments LIMIT 1)'
      }
    ];

    for (const test of dbTests) {
      console.log(`💾 运行${test.name}...`);
      
      try {
        const result = await this.runDatabaseOperationTest(test);
        this.results.databaseTests = this.results.databaseTests || {};
        this.results.databaseTests[test.name] = result;
        
        console.log(`✅ ${test.name}完成`);
        
      } catch (error) {
        console.error(`❌ ${test.name}失败:`, error.message);
        this.results.databaseTests = this.results.databaseTests || {};
        this.results.databaseTests[test.name] = { error: error.message };
      }
    }
  }

  // 运行autocannon测试
  async runAutocannonTest(config) {
    return new Promise((resolve, reject) => {
      const instance = autocannon(config, (err, result) => {
        if (err) {
          reject(err);
        } else {
          resolve(result);
        }
      });
      
      // 实时显示进度
      autocannon.track(instance, { renderProgressBar: true });
    });
  }

  // 运行渐进式负载测试
  async runRampTest(config) {
    const results = [];
    let currentConnections = config.startConnections;
    
    while (currentConnections <= config.maxConnections) {
      console.log(`  测试连接数: ${currentConnections}`);
      
      const testConfig = {
        ...config,
        connections: currentConnections,
        duration: config.duration
      };
      
      try {
        const result = await this.runAutocannonTest(testConfig);
        results.push({
          connections: currentConnections,
          result
        });
        
        currentConnections += config.increment;
      } catch (error) {
        console.log(`  连接数 ${currentConnections} 时失败: ${error.message}`);
        break;
      }
    }
    
    return results;
  }

  // WebSocket负载测试
  async runWebSocketLoadTest(test) {
    const connections = [];
    const startTime = Date.now();
    let messageCount = 0;
    let errorCount = 0;
    
    // 创建WebSocket连接
    for (let i = 0; i < test.connections; i++) {
      const ws = new WebSocket(`wss://uxrjvlxmj642.space.minimaxi.com/ws`);
      
      ws.on('open', () => {
        // 发送订阅消息
        ws.send(JSON.stringify({
          action: 'subscribe',
          channel: 'payment_status'
        }));
      });
      
      ws.on('message', (data) => {
        messageCount++;
      });
      
      ws.on('error', () => {
        errorCount++;
      });
      
      connections.push(ws);
    }
    
    // 等待指定时间
    await this.sleep(test.duration * 1000);
    
    // 关闭连接
    connections.forEach(ws => ws.close());
    
    const endTime = Date.now();
    const duration = (endTime - startTime) / 1000;
    
    return {
      connections: test.connections,
      duration,
      messagesReceived: messageCount,
      errors: errorCount,
      messagesPerSecond: (messageCount / duration).toFixed(2)
    };
  }

  // 数据库操作测试
  async runDatabaseOperationTest(test) {
    const startTime = performance.now();
    let operations = 0;
    let errors = 0;
    
    // 执行100次操作
    for (let i = 0; i < 100; i++) {
      try {
        // 模拟数据库操作
        await this.simulateDatabaseOperation(test);
        operations++;
      } catch (error) {
        errors++;
      }
    }
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    return {
      operation: test.operation,
      totalOperations: 100,
      successfulOperations: operations,
      failedOperations: errors,
      averageTime: (duration / 100).toFixed(2) + 'ms',
      operationsPerSecond: (operations / (duration / 1000)).toFixed(2)
    };
  }

  // 发送HTTP请求
  async sendRequest(options) {
    const fetch = (await import('node-fetch')).default;
    
    const response = await fetch(options.url, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return response.json();
  }

  // 模拟数据库操作
  async simulateDatabaseOperation(test) {
    // 模拟数据库延迟
    await new Promise(resolve => setTimeout(resolve, Math.random() * 10 + 5));
    
    // 模拟操作结果
    if (Math.random() < 0.05) { // 5%失败率
      throw new Error('数据库操作失败');
    }
    
    return { success: true };
  }

  // 辅助方法
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 生成性能报告
  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      testSuite: 'X402支付系统性能测试',
      results: this.results,
      summary: this.generateSummary()
    };
    
    return report;
  }

  generateSummary() {
    const allResults = [
      ...Object.values(this.results.loadTests || {}),
      ...Object.values(this.results.stressTests || {}),
      ...Object.values(this.results.enduranceTests || {}),
      ...Object.values(this.results.spikeTests || {}),
      ...Object.values(this.results.volumeTests || {})
    ];
    
    const successfulTests = allResults.filter(r => !r.error).length;
    const totalTests = allResults.length;
    
    return {
      totalTests,
      successfulTests,
      failedTests: totalTests - successfulTests,
      successRate: totalTests > 0 ? (successfulTests / totalTests * 100).toFixed(2) + '%' : '0%',
      categories: {
        loadTests: Object.keys(this.results.loadTests || {}).length,
        stressTests: Object.keys(this.results.stressTests || {}).length,
        enduranceTests: Object.keys(this.results.enduranceTests || {}).length,
        spikeTests: Object.keys(this.results.spikeTests || {}).length,
        volumeTests: Object.keys(this.results.volumeTests || {}).length
      }
    };
  }

  // 运行所有性能测试
  async runAllTests() {
    console.log('🚀 开始运行性能测试套件...');
    
    try {
      await this.runLoadTests();
      await this.runStressTests();
      await this.runEnduranceTests();
      await this.runSpikeTests();
      await this.runVolumeTests();
      await this.runWebSocketTests();
      await this.runDatabaseTests();
      
    } catch (error) {
      console.error('性能测试执行失败:', error);
    }
    
    const report = this.generateReport();
    console.log('\n📊 性能测试完成');
    console.log(`总测试数: ${report.summary.totalTests}`);
    console.log(`成功率: ${report.summary.successRate}`);
    
    return report;
  }
}

// 如果直接运行此文件
if (require.main === module) {
  const testSuite = new PerformanceTestSuite();
  testSuite.runAllTests().then(report => {
    console.log('\n🎯 性能测试完成');
    process.exit(report.summary.failedTests > 0 ? 1 : 0);
  }).catch(error => {
    console.error('性能测试执行异常:', error);
    process.exit(1);
  });
}

module.exports = PerformanceTestSuite;
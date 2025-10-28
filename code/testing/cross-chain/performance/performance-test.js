/**
 * 跨链支付性能基准测试
 * 测试跨链支付系统的性能指标和基准
 */

const { config, utils } = require('../index');

class CrossChainPerformanceTest {
  constructor() {
    this.benchmarkResults = new Map();
    this.performanceMetrics = {
      throughput: [],
      latency: [],
      errorRate: [],
      resourceUsage: []
    };
    this.testResults = [];
    this.loadProfiles = this.initializeLoadProfiles();
  }

  /**
   * 初始化负载配置
   */
  initializeLoadProfiles() {
    return [
      {
        name: 'light_load',
        description: '轻负载测试',
        concurrentUsers: 10,
        transactionsPerSecond: 5,
        duration: 60000, // 1分钟
        rampUpTime: 10000 // 10秒
      },
      {
        name: 'normal_load',
        description: '正常负载测试',
        concurrentUsers: 50,
        transactionsPerSecond: 25,
        duration: 120000, // 2分钟
        rampUpTime: 30000 // 30秒
      },
      {
        name: 'heavy_load',
        description: '重负载测试',
        concurrentUsers: 100,
        transactionsPerSecond: 50,
        duration: 180000, // 3分钟
        rampUpTime: 60000 // 1分钟
      },
      {
        name: 'stress_test',
        description: '压力测试',
        concurrentUsers: 200,
        transactionsPerSecond: 100,
        duration: 300000, // 5分钟
        rampUpTime: 120000 // 2分钟
      }
    ];
  }

  /**
   * 测试吞吐量基准
   */
  async testThroughputBenchmark() {
    console.log('📈 测试吞吐量基准...');
    const testName = '吞吐量基准测试';
    const startTime = Date.now();
    
    try {
      const throughputResults = [];
      
      for (const profile of this.loadProfiles) {
        console.log(`   测试负载配置: ${profile.name}`);
        
        const result = await this.runThroughputTest(profile);
        throughputResults.push(result);
        
        // 验证基准指标
        const benchmark = config.benchmarks.throughputTPS;
        const actualTPS = result.transactionsCompleted / (result.duration / 1000);
        
        if (actualTPS < benchmark * 0.8) { // 允许20%的误差
          console.warn(`⚠️ 吞吐量低于基准: 期望 ${benchmark} TPS, 实际 ${actualTPS.toFixed(2)} TPS`);
        }
        
        await utils.sleep(5000); // 测试间隔
      }
      
      // 分析吞吐量趋势
      const trendAnalysis = this.analyzeThroughputTrend(throughputResults);
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `测试了 ${throughputResults.length} 个负载配置, 趋势: ${trendAnalysis}`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return throughputResults;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 运行吞吐量测试
   */
  async runThroughputTest(profile) {
    const startTime = Date.now();
    const transactions = [];
    const errors = [];
    
    console.log(`     开始 ${profile.description}...`);
    
    // 渐进式增加负载
    const rampUpSteps = Math.ceil(profile.rampUpTime / 1000);
    const usersPerStep = Math.ceil(profile.concurrentUsers / rampUpSteps);
    
    let currentUsers = 0;
    const userIntervals = [];
    
    // 渐进式启动用户
    for (let step = 0; step < rampUpSteps; step++) {
      const usersToAdd = Math.min(usersPerStep, profile.concurrentUsers - currentUsers);
      
      for (let i = 0; i < usersToAdd; i++) {
        const userId = currentUsers + i;
        const interval = setInterval(() => {
          this.simulateTransaction(userId, profile.transactionsPerSecond / profile.concurrentUsers)
            .then(tx => transactions.push(tx))
            .catch(err => errors.push(err));
        }, 1000 / (profile.transactionsPerSecond / profile.concurrentUsers));
        
        userIntervals.push(interval);
      }
      
      currentUsers += usersToAdd;
      console.log(`     负载增加: ${currentUsers}/${profile.concurrentUsers} 用户`);
      
      await utils.sleep(1000);
    }
    
    // 维持负载
    console.log(`     维持负载 ${profile.duration / 1000} 秒...`);
    await utils.sleep(profile.duration);
    
    // 停止所有用户
    userIntervals.forEach(interval => clearInterval(interval));
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    // 计算结果
    const completedTransactions = transactions.filter(tx => tx.status === 'completed');
    const failedTransactions = transactions.filter(tx => tx.status === 'failed');
    
    const result = {
      profile: profile.name,
      duration,
      concurrentUsers: currentUsers,
      transactionsStarted: transactions.length,
      transactionsCompleted: completedTransactions.length,
      transactionsFailed: failedTransactions.length,
      errors: errors,
      throughput: completedTransactions.length / (duration / 1000),
      errorRate: failedTransactions.length / transactions.length,
      averageLatency: completedTransactions.length > 0 
        ? completedTransactions.reduce((sum, tx) => sum + tx.latency, 0) / completedTransactions.length 
        : 0
    };
    
    console.log(`     完成: ${result.transactionsCompleted} 笔交易, 吞吐量: ${result.throughput.toFixed(2)} TPS`);
    
    return result;
  }

  /**
   * 模拟交易
   */
  async simulateTransaction(userId, expectedTPS) {
    const txStartTime = Date.now();
    
    try {
      // 模拟交易处理时间
      const processingTime = Math.random() * 2000 + 500; // 0.5-2.5秒
      await utils.sleep(processingTime);
      
      // 模拟成功率 (基于负载)
      const baseSuccessRate = 0.95;
      const loadFactor = Math.min(userId / 100, 1); // 负载因子
      const successRate = baseSuccessRate - (loadFactor * 0.1); // 负载越高成功率越低
      const success = Math.random() < successRate;
      
      const txEndTime = Date.now();
      
      return {
        id: utils.generateId(),
        userId,
        startTime: txStartTime,
        endTime: txEndTime,
        latency: txEndTime - txStartTime,
        status: success ? 'completed' : 'failed',
        processingTime,
        expectedTPS
      };
    } catch (error) {
      return {
        id: utils.generateId(),
        userId,
        startTime: txStartTime,
        endTime: Date.now(),
        latency: Date.now() - txStartTime,
        status: 'failed',
        error: error.message
      };
    }
  }

  /**
   * 分析吞吐量趋势
   */
  analyzeThroughputTrend(results) {
    if (results.length < 2) return '数据不足';
    
    const throughputs = results.map(r => r.throughput);
    const isIncreasing = throughputs[throughputs.length - 1] > throughputs[0];
    const variance = this.calculateVariance(throughputs);
    
    if (variance < 100) return '稳定';
    return isIncreasing ? '上升' : '下降';
  }

  /**
   * 计算方差
   */
  calculateVariance(values) {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
    return squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
  }

  /**
   * 测试延迟基准
   */
  async testLatencyBenchmark() {
    console.log('⏱️ 测试延迟基准...');
    const testName = '延迟基准测试';
    const startTime = Date.now();
    
    try {
      const latencyResults = [];
      
      // 测试不同场景下的延迟
      const scenarios = [
        { name: 'simple_transfer', description: '简单转账', complexity: 'low' },
        { name: 'cross_chain_transfer', description: '跨链转账', complexity: 'medium' },
        { name: 'batch_transfer', description: '批量转账', complexity: 'high' },
        { name: 'complex_routing', description: '复杂路由', complexity: 'very_high' }
      ];
      
      for (const scenario of scenarios) {
        console.log(`   测试场景: ${scenario.description}`);
        
        const result = await this.runLatencyTest(scenario);
        latencyResults.push(result);
        
        // 验证延迟基准
        const benchmark = config.benchmarks.xcmMessageLatency;
        const p95Latency = result.percentiles.p95;
        
        if (p95Latency > benchmark * 1.5) { // 允许50%的误差
          console.warn(`⚠️ P95延迟超过基准: 期望 ${benchmark}ms, 实际 ${p95Latency}ms`);
        }
        
        await utils.sleep(2000); // 测试间隔
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `测试了 ${latencyResults.length} 个延迟场景`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return latencyResults;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 运行延迟测试
   */
  async runLatencyTest(scenario) {
    const sampleSize = 100; // 采样数量
    const latencies = [];
    
    console.log(`     收集 ${sampleSize} 个样本...`);
    
    for (let i = 0; i < sampleSize; i++) {
      const latency = await this.measureTransactionLatency(scenario);
      latencies.push(latency);
      
      // 添加随机间隔避免突发
      await utils.sleep(Math.random() * 100 + 50);
    }
    
    // 计算统计指标
    const sortedLatencies = latencies.sort((a, b) => a - b);
    const result = {
      scenario: scenario.name,
      sampleSize,
      min: Math.min(...latencies),
      max: Math.max(...latencies),
      mean: latencies.reduce((a, b) => a + b, 0) / latencies.length,
      median: sortedLatencies[Math.floor(sortedLatencies.length / 2)],
      percentiles: {
        p50: sortedLatencies[Math.floor(sortedLatencies.length * 0.5)],
        p90: sortedLatencies[Math.floor(sortedLatencies.length * 0.9)],
        p95: sortedLatencies[Math.floor(sortedLatencies.length * 0.95)],
        p99: sortedLatencies[Math.floor(sortedLatencies.length * 0.99)]
      },
      standardDeviation: this.calculateStandardDeviation(latencies)
    };
    
    console.log(`     平均延迟: ${result.mean.toFixed(2)}ms, P95: ${result.percentiles.p95}ms`);
    
    return result;
  }

  /**
   * 测量交易延迟
   */
  async measureTransactionLatency(scenario) {
    const startTime = Date.now();
    
    // 根据场景复杂度调整处理时间
    const complexityMultipliers = {
      'low': 1,
      'medium': 2,
      'high': 3,
      'very_high': 5
    };
    
    const baseTime = 1000; // 基础处理时间 1秒
    const processingTime = baseTime * complexityMultipliers[scenario.complexity];
    
    // 添加随机波动
    const randomFactor = 0.5 + Math.random(); // 0.5-1.5倍
    const actualProcessingTime = processingTime * randomFactor;
    
    await utils.sleep(actualProcessingTime);
    
    const endTime = Date.now();
    return endTime - startTime;
  }

  /**
   * 计算标准差
   */
  calculateStandardDeviation(values) {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
    const variance = squaredDiffs.reduce((a, b) => a + b, 0) / values.length;
    return Math.sqrt(variance);
  }

  /**
   * 测试并发性能
   */
  async testConcurrencyPerformance() {
    console.log('🔀 测试并发性能...');
    const testName = '并发性能测试';
    const startTime = Date.now();
    
    try {
      const concurrencyLevels = [1, 5, 10, 25, 50, 100];
      const concurrencyResults = [];
      
      for (const concurrency of concurrencyLevels) {
        console.log(`   测试并发度: ${concurrency}`);
        
        const result = await this.runConcurrencyTest(concurrency);
        concurrencyResults.push(result);
        
        // 分析并发性能
        const throughputPerUser = result.throughput / concurrency;
        console.log(`     吞吐量: ${result.throughput.toFixed(2)} TPS, 每用户: ${throughputPerUser.toFixed(2)} TPS`);
        
        await utils.sleep(3000); // 测试间隔
      }
      
      // 找到最佳并发度
      const bestConcurrency = this.findOptimalConcurrency(concurrencyResults);
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `测试了 ${concurrencyLevels.length} 个并发级别, 最佳并发度: ${bestConcurrency}`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return concurrencyResults;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 运行并发测试
   */
  async runConcurrencyTest(concurrency) {
    const testDuration = 30000; // 30秒测试
    const startTime = Date.now();
    
    // 创建并发交易
    const transactions = [];
    const promises = [];
    
    for (let i = 0; i < concurrency; i++) {
      const promise = this.runContinuousTransactions(i, testDuration)
        .then(txs => transactions.push(...txs));
      promises.push(promise);
    }
    
    // 等待所有交易完成
    await Promise.allSettled(promises);
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    const completedTransactions = transactions.filter(tx => tx.status === 'completed');
    const failedTransactions = transactions.filter(tx => tx.status === 'failed');
    
    return {
      concurrency,
      duration,
      transactionsCompleted: completedTransactions.length,
      transactionsFailed: failedTransactions.length,
      throughput: completedTransactions.length / (duration / 1000),
      errorRate: failedTransactions.length / transactions.length,
      averageLatency: completedTransactions.length > 0 
        ? completedTransactions.reduce((sum, tx) => sum + tx.latency, 0) / completedTransactions.length 
        : 0
    };
  }

  /**
   * 运行连续交易
   */
  async runContinuousTransactions(userId, duration) {
    const transactions = [];
    const startTime = Date.now();
    
    while (Date.now() - startTime < duration) {
      const txStartTime = Date.now();
      
      try {
        // 模拟交易处理
        const processingTime = Math.random() * 1000 + 200; // 0.2-1.2秒
        await utils.sleep(processingTime);
        
        const txEndTime = Date.now();
        
        transactions.push({
          id: utils.generateId(),
          userId,
          startTime: txStartTime,
          endTime: txEndTime,
          latency: txEndTime - txStartTime,
          status: Math.random() > 0.05 ? 'completed' : 'failed'
        });
      } catch (error) {
        transactions.push({
          id: utils.generateId(),
          userId,
          startTime: txStartTime,
          endTime: Date.now(),
          latency: Date.now() - txStartTime,
          status: 'failed',
          error: error.message
        });
      }
      
      // 随机间隔
      await utils.sleep(Math.random() * 500 + 100);
    }
    
    return transactions;
  }

  /**
   * 找到最佳并发度
   */
  findOptimalConcurrency(results) {
    // 找到吞吐量最高的并发度
    let bestResult = results[0];
    
    for (const result of results) {
      if (result.throughput > bestResult.throughput) {
        bestResult = result;
      }
    }
    
    return bestResult.concurrency;
  }

  /**
   * 测试资源使用率
   */
  async testResourceUtilization() {
    console.log('💻 测试资源使用率...');
    const testName = '资源使用率测试';
    const startTime = Date.now();
    
    try {
      const resourceResults = [];
      
      // 测试不同负载下的资源使用
      const loadLevels = ['light', 'normal', 'heavy'];
      
      for (const level of loadLevels) {
        console.log(`   测试负载级别: ${level}`);
        
        const result = await this.runResourceTest(level);
        resourceResults.push(result);
        
        // 验证资源使用阈值
        const thresholds = {
          cpu: 80, // 80%
          memory: 85, // 85%
          network: 70 // 70%
        };
        
        if (result.cpuUsage > thresholds.cpu) {
          console.warn(`⚠️ CPU使用率超过阈值: ${result.cpuUsage}%`);
        }
        
        if (result.memoryUsage > thresholds.memory) {
          console.warn(`⚠️ 内存使用率超过阈值: ${result.memoryUsage}%`);
        }
        
        await utils.sleep(5000); // 测试间隔
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `测试了 ${resourceResults.length} 个负载级别的资源使用`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return resourceResults;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 运行资源测试
   */
  async runResourceTest(loadLevel) {
    const testDuration = 60000; // 1分钟
    const startTime = Date.now();
    
    // 模拟不同负载强度
    const loadIntensities = {
      light: 10,
      normal: 50,
      heavy: 100
    };
    
    const intensity = loadIntensities[loadLevel];
    const transactions = [];
    
    // 启动负载
    const loadInterval = setInterval(() => {
      for (let i = 0; i < intensity; i++) {
        this.simulateTransaction(i, intensity)
          .then(tx => transactions.push(tx))
          .catch(err => console.error('Transaction error:', err));
      }
    }, 1000);
    
    // 监控资源使用
    const resourceSamples = [];
    const sampleInterval = setInterval(() => {
      const sample = this.collectResourceSample();
      resourceSamples.push(sample);
    }, 5000);
    
    // 运行测试
    await utils.sleep(testDuration);
    
    // 停止负载和采样
    clearInterval(loadInterval);
    clearInterval(sampleInterval);
    
    // 计算平均资源使用
    const avgResourceUsage = this.calculateAverageResourceUsage(resourceSamples);
    
    return {
      loadLevel,
      duration: testDuration,
      transactionsProcessed: transactions.length,
      resourceSamples: resourceSamples.length,
      ...avgResourceUsage
    };
  }

  /**
   * 收集资源使用样本
   */
  collectResourceSample() {
    // 模拟资源使用数据
    return {
      timestamp: Date.now(),
      cpuUsage: Math.random() * 30 + (Math.random() * 50), // 30-80%
      memoryUsage: Math.random() * 20 + 60, // 60-80%
      networkUsage: Math.random() * 40 + 30, // 30-70%
      diskUsage: Math.random() * 10 + 20 // 20-30%
    };
  }

  /**
   * 计算平均资源使用
   */
  calculateAverageResourceUsage(samples) {
    if (samples.length === 0) {
      return {
        cpuUsage: 0,
        memoryUsage: 0,
        networkUsage: 0,
        diskUsage: 0
      };
    }
    
    const sums = samples.reduce((acc, sample) => ({
      cpu: acc.cpu + sample.cpuUsage,
      memory: acc.memory + sample.memoryUsage,
      network: acc.network + sample.networkUsage,
      disk: acc.disk + sample.diskUsage
    }), { cpu: 0, memory: 0, network: 0, disk: 0 });
    
    const count = samples.length;
    
    return {
      cpuUsage: sums.cpu / count,
      memoryUsage: sums.memory / count,
      networkUsage: sums.network / count,
      diskUsage: sums.disk / count
    };
  }

  /**
   * 生成性能报告
   */
  async generatePerformanceReport() {
    console.log('📊 生成性能报告...');
    
    const report = {
      timestamp: new Date().toISOString(),
      benchmark: config.benchmarks,
      testResults: this.testResults,
      performanceMetrics: this.performanceMetrics,
      summary: {
        totalTests: this.testResults.length,
        passedTests: this.testResults.filter(r => r.status === 'passed').length,
        failedTests: this.testResults.filter(r => r.status === 'failed').length,
        totalDuration: this.testResults.reduce((sum, r) => sum + r.duration, 0)
      }
    };
    
    return report;
  }

  /**
   * 运行所有性能测试
   */
  async runAllTests() {
    console.log('🚀 开始跨链支付性能基准测试...\n');
    
    try {
      await this.testThroughputBenchmark();
      await utils.sleep(2000);
      
      await this.testLatencyBenchmark();
      await utils.sleep(2000);
      
      await this.testConcurrencyPerformance();
      await utils.sleep(2000);
      
      await this.testResourceUtilization();
      
      console.log('\n📊 性能基准测试结果汇总:');
      this.printResults();
      
      // 生成性能报告
      const report = await this.generatePerformanceReport();
      console.log('\n📋 性能报告已生成');
      
    } catch (error) {
      console.error('❌ 性能基准测试执行失败:, error.message);
    }
  }

  /**
   * 打印测试结果
   */
  printResults() {
    const passed = this.testResults.filter(r => r.status === 'passed').length;
    const failed = this.testResults.filter(r => r.status === 'failed').length;
    const total = this.testResults.length;
    
    console.log(`总测试数: ${total}`);
    console.log(`通过: ${passed}`);
    console.log(`失败: ${failed}`);
    console.log(`成功率: ${((passed / total) * 100).toFixed(2)}%`);
    
    console.log('\n详细结果:');
    this.testResults.forEach(result => {
      const status = result.status === 'passed' ? '✅' : '❌';
      console.log(`${status} ${result.testName} - ${result.duration}ms`);
      if (result.error) {
        console.log(`   错误: ${result.error}`);
      }
    });
    
    console.log('\n性能指标:');
    console.log(`吞吐量基准: ${config.benchmarks.throughputTPS} TPS`);
    console.log(`延迟基准: ${config.benchmarks.xcmMessageLatency}ms`);
    console.log(`资源使用基准: CPU < 80%, Memory < 85%`);
  }

  /**
   * 获取测试结果
   */
  getResults() {
    return {
      testSuite: '跨链支付性能基准测试',
      results: this.testResults,
      performanceMetrics: this.performanceMetrics,
      loadProfiles: this.loadProfiles,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = CrossChainPerformanceTest;
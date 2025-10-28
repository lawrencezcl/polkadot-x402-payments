/**
 * X402支付系统 - 简化版性能测试套件
 * 使用Node.js内置功能，无需外部依赖
 */

const http = require('http');
const https = require('https');
const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

class SimplifiedPerformanceTestSuite {
  constructor() {
    this.config = this.loadConfig();
    this.baseURL = this.config.baseURL;
    this.apiURL = this.config.apiURL;
    this.results = {
      loadTests: {},
      stressTests: {},
      enduranceTests: {},
      spikeTests: {},
      volumeTests: {},
      pageLoadTests: {},
      systemMetrics: {}
    };
    this.startTime = null;
  }

  loadConfig() {
    const configPath = path.join(__dirname, '../configs/performance-config.json');
    try {
      return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch (error) {
      console.error('加载配置文件失败，使用默认配置');
      return {
        baseURL: 'https://lwh7x14jvxze.space.minimaxi.com',
        apiURL: 'https://lwh7x14jvxze.space.minimaxi.com/api',
        testConfig: {
          loadTests: {
            light: { connections: 5, duration: 10, warmup: 2 },
            medium: { connections: 10, duration: 15, warmup: 3 },
            heavy: { connections: 20, duration: 20, warmup: 5 }
          }
        },
        thresholds: {
          responseTime: { p95: 2000 },
          throughput: { minimum: 10, target: 50, maximum: 100 },
          errorRate: { maximum: 5 }
        }
      };
    }
  }

  // 负载测试 - 正常负载下的性能
  async runLoadTests() {
    console.log('🚀 开始负载测试...');
    
    const loadTestConfigs = [
      {
        name: '轻负载测试 (5并发)',
        config: this.config.testConfig.loadTests.light,
        testData: { amount: 100, currency: 'USD', merchantId: 'load_test_light' }
      },
      {
        name: '中负载测试 (10并发)',
        config: this.config.testConfig.loadTests.medium,
        testData: { amount: 250, currency: 'USD', merchantId: 'load_test_medium' }
      },
      {
        name: '重负载测试 (20并发)',
        config: this.config.testConfig.loadTests.heavy,
        testData: { amount: 500, currency: 'USD', merchantId: 'load_test_heavy' }
      }
    ];

    for (const test of loadTestConfigs) {
      console.log(`📊 运行${test.name}...`);
      
      try {
        const result = await this.runHttpLoadTest({
          url: `${this.apiURL}/payments`,
          method: 'POST',
          ...test.config,
          body: test.testData
        });
        
        this.results.loadTests[test.name] = {
          ...result,
          testData: test.testData,
          performance: this.analyzePerformance(result)
        };
        
        console.log(`✅ ${test.name}完成`);
        console.log(`   📈 吞吐量: ${result.throughput.average.toFixed(2)} req/sec`);
        console.log(`   ⏱️ 平均延迟: ${result.latency.average.toFixed(2)}ms`);
        console.log(`   📊 P95延迟: ${result.latency.p95.toFixed(2)}ms`);
        console.log(`   ✅ 成功率: ${((result.requests.total - result.requests.errors) / result.requests.total * 100).toFixed(2)}%`);
        
      } catch (error) {
        console.error(`❌ ${test.name}失败:`, error.message);
        this.results.loadTests[test.name] = { error: error.message };
      }
      
      // 测试间隔
      await this.sleep(5000);
    }
  }

  // HTTP负载测试
  async runHttpLoadTest(config) {
    const startTime = performance.now();
    let completedRequests = 0;
    let errorRequests = 0;
    const latencies = [];
    const requestsPerSecond = [];
    
    const endTime = startTime + (config.duration * 1000);
    
    // 创建连接池
    const connections = [];
    for (let i = 0; i < config.connections; i++) {
      connections.push(this.createConnectionWorker(config, latencies, requestsPerSecond, () => {
        completedRequests++;
      }, () => {
        errorRequests++;
      }));
    }
    
    // 预热阶段
    console.log(`   🔥 预热阶段 (${config.warmup}秒)...`);
    await this.sleep(config.warmup * 1000);
    
    // 正式测试阶段
    console.log(`   ⚡ 正式测试 (${config.duration}秒)...`);
    
    // 启动所有连接
    connections.forEach(worker => worker.start());
    
    // 等待测试完成
    await this.sleep(config.duration * 1000);
    
    // 停止所有连接
    connections.forEach(worker => worker.stop());
    
    const actualEndTime = performance.now();
    const totalTime = (actualEndTime - startTime) / 1000;
    
    // 计算统计数据
    const totalRequests = completedRequests + errorRequests;
    const sortedLatencies = latencies.sort((a, b) => a - b);
    
    return {
      requests: {
        total: totalRequests,
        completed: completedRequests,
        errors: errorRequests
      },
      latency: {
        average: latencies.length > 0 ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0,
        min: latencies.length > 0 ? Math.min(...latencies) : 0,
        max: latencies.length > 0 ? Math.max(...latencies) : 0,
        p50: sortedLatencies[Math.floor(sortedLatencies.length * 0.5)] || 0,
        p95: sortedLatencies[Math.floor(sortedLatencies.length * 0.95)] || 0,
        p99: sortedLatencies[Math.floor(sortedLatencies.length * 0.99)] || 0
      },
      throughput: {
        average: totalRequests / totalTime,
        max: requestsPerSecond.length > 0 ? Math.max(...requestsPerSecond) : 0
      },
      duration: totalTime
    };
  }

  // 创建连接工作器
  createConnectionWorker(config, latencies, requestsPerSecond, onSuccess, onError) {
    let isRunning = false;
    let requestCount = 0;
    let lastSecondTime = performance.now();
    let lastSecondCount = 0;
    
    const worker = {
      start() {
        isRunning = true;
        this.loop();
      },
      stop() {
        isRunning = false;
      },
      loop() {
        if (!isRunning) return;
        
        this.makeRequest(config)
          .then(() => {
            const now = performance.now();
            const latency = now - this.requestStartTime;
            latencies.push(latency);
            onSuccess();
            
            requestCount++;
            if (now - lastSecondTime >= 1000) {
              requestsPerSecond.push(requestCount - lastSecondCount);
              lastSecondCount = requestCount;
              lastSecondTime = now;
            }
          })
          .catch(() => {
            onError();
          })
          .finally(() => {
            if (isRunning) {
              // 添加随机延迟避免过度并发
              setTimeout(() => this.loop(), Math.random() * 10);
            }
          });
      },
      makeRequest(config) {
        this.requestStartTime = performance.now();
        return new Promise((resolve, reject) => {
          const url = new URL(config.url);
          const options = {
            hostname: url.hostname,
            port: url.port || (url.protocol === 'https:' ? 443 : 80),
            path: url.pathname + url.search,
            method: config.method || 'GET',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'PerformanceTestBot/1.0',
              ...config.headers
            },
            timeout: 10000
          };
          
          const client = url.protocol === 'https:' ? https : http;
          const req = client.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
              data += chunk;
            });
            res.on('end', () => {
              if (res.statusCode >= 200 && res.statusCode < 300) {
                resolve(data);
              } else {
                reject(new Error(`HTTP ${res.statusCode}`));
              }
            });
          });
          
          req.on('error', reject);
          req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timeout'));
          });
          
          if (config.body) {
            req.write(JSON.stringify(config.body));
          }
          
          req.end();
        });
      }
    };
    
    return worker;
  }

  // 压力测试 - 找出系统极限
  async runStressTests() {
    console.log('💪 开始压力测试...');
    
    const stressConfigs = [
      {
        name: '逐步增压测试',
        startConnections: 5,
        maxConnections: 50,
        increment: 5,
        duration: 5,
        testData: { amount: 100, currency: 'USD', merchantId: 'stress_test' }
      },
      {
        name: '极限压力测试 (30并发)',
        connections: 30,
        duration: 10,
        testData: { amount: 100, currency: 'USD', merchantId: 'extreme_test' }
      }
    ];

    for (const test of stressConfigs) {
      console.log(`🔥 运行${test.name}...`);
      
      try {
        let result;
        if (test.startConnections && test.maxConnections) {
          result = await this.runRampTest({
            url: `${this.apiURL}/payments`,
            method: 'POST',
            ...test,
            body: test.testData
          });
        } else {
          result = await this.runHttpLoadTest({
            url: `${this.apiURL}/payments`,
            method: 'POST',
            ...test,
            body: test.testData
          });
        }
        
        this.results.stressTests[test.name] = {
          ...result,
          testData: test.testData,
          breakingPoint: this.findBreakingPoint(result)
        };
        console.log(`✅ ${test.name}完成`);
        
      } catch (error) {
        console.error(`❌ ${test.name}失败:`, error.message);
        this.results.stressTests[test.name] = { error: error.message };
      }
      
      await this.sleep(10000);
    }
  }

  // 运行渐进式负载测试
  async runRampTest(config) {
    const results = [];
    let currentConnections = config.startConnections;
    
    while (currentConnections <= config.maxConnections) {
      console.log(`  🔄 测试连接数: ${currentConnections}`);
      
      const testConfig = {
        ...config,
        connections: currentConnections,
        duration: config.stepDuration || config.duration
      };
      
      try {
        const result = await this.runHttpLoadTest(testConfig);
        results.push({
          connections: currentConnections,
          result,
          timestamp: new Date().toISOString()
        });
        
        currentConnections += config.increment;
      } catch (error) {
        console.log(`  ⚠️ 连接数 ${currentConnections} 时达到系统极限: ${error.message}`);
        results.push({
          connections: currentConnections,
          error: error.message,
          timestamp: new Date().toISOString()
        });
        break;
      }
    }
    
    return results;
  }

  // 耐力测试 - 长时间运行的稳定性
  async runEnduranceTests() {
    console.log('⏰ 开始耐力测试 (2分钟稳定性测试)...');
    
    const enduranceConfig = {
      connections: 10,
      duration: 120, // 2分钟
      warmup: 10,
      url: `${this.apiURL}/payments`,
      method: 'POST',
      body: {
        amount: 100,
        currency: 'USD',
        merchantId: 'endurance_test'
      }
    };

    console.log(`🕐 运行长时间稳定性测试...`);
    
    try {
      const result = await this.runHttpLoadTest(enduranceConfig);
      
      // 检查系统资源使用
      const memoryUsage = process.memoryUsage();
      const systemMetrics = await this.collectSystemMetrics();
      
      this.results.enduranceTests[enduranceConfig.name || '长时间稳定性测试'] = {
        ...result,
        memoryUsage: {
          heapUsed: (memoryUsage.heapUsed / 1024 / 1024).toFixed(2) + 'MB',
          heapTotal: (memoryUsage.heapTotal / 1024 / 1024).toFixed(2) + 'MB',
          external: (memoryUsage.external / 1024 / 1024).toFixed(2) + 'MB',
          rss: (memoryUsage.rss / 1024 / 1024).toFixed(2) + 'MB'
        },
        systemMetrics,
        stability: this.analyzeStability(result)
      };
      
      console.log(`✅ 耐力测试完成`);
      console.log(`💾 内存使用: ${this.results.enduranceTests[enduranceConfig.name || '长时间稳定性测试'].memoryUsage.heapUsed}`);
      console.log(`📊 系统稳定性: ${this.results.enduranceTests[enduranceConfig.name || '长时间稳定性测试'].stability.score}/100`);
      
    } catch (error) {
      console.error(`❌ 耐力测试失败:`, error.message);
      this.results.enduranceTests['长时间稳定性测试'] = { error: error.message };
    }
  }

  // 峰值测试 - 突发流量处理能力
  async runSpikeTests() {
    console.log('📈 开始峰值测试...');
    
    const spikeConfig = {
      normalConnections: 5,
      spikeConnections: 25,
      normalDuration: 10,
      spikeDuration: 10,
      recoveryDuration: 10
    };
    
    try {
      console.log('  阶段1: 正常流量 (10秒)');
      const normalResult = await this.runHttpLoadTest({
        url: `${this.apiURL}/payments`,
        method: 'POST',
        connections: spikeConfig.normalConnections,
        duration: spikeConfig.normalDuration,
        body: { amount: 100, currency: 'USD', merchantId: 'spike_normal' }
      });
      
      await this.sleep(2000);
      
      console.log('  阶段2: 突发流量 (10秒)');
      const spikeResult = await this.runHttpLoadTest({
        url: `${this.apiURL}/payments`,
        method: 'POST',
        connections: spikeConfig.spikeConnections,
        duration: spikeConfig.spikeDuration,
        body: { amount: 100, currency: 'USD', merchantId: 'spike_burst' }
      });
      
      await this.sleep(2000);
      
      console.log('  阶段3: 流量恢复 (10秒)');
      const recoveryResult = await this.runHttpLoadTest({
        url: `${this.apiURL}/payments`,
        method: 'POST',
        connections: spikeConfig.normalConnections,
        duration: spikeConfig.recoveryDuration,
        body: { amount: 100, currency: 'USD', merchantId: 'spike_recovery' }
      });
      
      this.results.spikeTests['突发流量测试'] = {
        normal: normalResult,
        spike: spikeResult,
        recovery: recoveryResult,
        spikeHandling: this.analyzeSpikeHandling(normalResult, spikeResult, recoveryResult)
      };
      
      console.log(`✅ 峰值测试完成`);
      console.log(`📊 峰值处理能力: ${this.results.spikeTests['突发流量测试'].spikeHandling.score}/100`);
      
    } catch (error) {
      console.error(`❌ 峰值测试失败:`, error.message);
      this.results.spikeTests['突发流量测试'] = { error: error.message };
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
          merchantId: 'volume_large_amount'
        }
      },
      {
        name: '长描述文本测试',
        payload: {
          amount: 100,
          currency: 'USD',
          merchantId: 'volume_long_description',
          description: '这是一个非常长的支付描述文本，用于测试系统处理大数据量的能力。' + 
                      '这个描述包含了中文字符、特殊符号 !@#$%^&*()_+ 和数字 123456789。' +
                      '文本长度测试用于验证系统对大数据包的处理能力和内存管理。'
        }
      }
    ];

    for (const test of volumeTests) {
      console.log(`📋 运行${test.name}...`);
      
      try {
        const startTime = performance.now();
        
        const requests = [];
        for (let i = 0; i < 20; i++) { // 减少请求数量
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
          successRate: (successCount / requests.length * 100).toFixed(2) + '%',
          averageResponseTime: ((endTime - startTime) / requests.length).toFixed(2) + 'ms',
          payloadSize: JSON.stringify(test.payload).length + ' bytes'
        };
        
        console.log(`✅ ${test.name}完成`);
        console.log(`   - 成功率: ${this.results.volumeTests[test.name].successRate}`);
        console.log(`   - 响应时间: ${this.results.volumeTests[test.name].averageResponseTime}`);
        
      } catch (error) {
        console.error(`❌ ${test.name}失败:`, error.message);
        this.results.volumeTests[test.name] = { error: error.message };
      }
      
      await this.sleep(3000);
    }
  }

  // 页面加载性能测试
  async runPageLoadTests() {
    console.log('🌐 开始页面加载性能测试...');
    
    const pages = [
      { name: '首页', path: '/' },
      { name: '支付页面', path: '/payment' }
    ];

    for (const page of pages) {
      console.log(`📄 测试${page.name}加载性能...`);
      
      try {
        const result = await this.testPageLoad(`${this.baseURL}${page.path}`);
        this.results.pageLoadTests = this.results.pageLoadTests || {};
        this.results.pageLoadTests[page.name] = {
          ...result,
          performance: this.analyzePageLoadPerformance(result)
        };
        
        console.log(`✅ ${page.name}加载测试完成`);
        console.log(`   ⏱️ 加载时间: ${result.loadTime}ms`);
        console.log(`   📊 性能评分: ${this.results.pageLoadTests[page.name].performance.score}/100`);
        
      } catch (error) {
        console.error(`❌ ${page.name}加载测试失败:`, error.message);
        this.results.pageLoadTests = this.results.pageLoadTests || {};
        this.results.pageLoadTests[page.name] = { error: error.message };
      }
      
      await this.sleep(3000);
    }
  }

  // 页面加载测试
  async testPageLoad(url) {
    const startTime = performance.now();
    
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: 'GET',
        headers: {
          'User-Agent': 'PerformanceTestBot/1.0'
        },
        timeout: 30000
      };
      
      const client = urlObj.protocol === 'https:' ? https : http;
      const req = client.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          const endTime = performance.now();
          const loadTime = endTime - startTime;
          
          resolve({
            url,
            statusCode: res.statusCode,
            loadTime: loadTime.toFixed(2),
            responseSize: data.length,
            headers: res.headers,
            timestamp: new Date().toISOString()
          });
        });
      });
      
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
      
      req.end();
    });
  }

  // 发送HTTP请求
  async sendRequest(options) {
    return new Promise((resolve, reject) => {
      const url = new URL(options.url);
      const requestOptions = {
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'PerformanceTestBot/1.0',
          ...options.headers
        },
        timeout: 30000
      };
      
      const client = url.protocol === 'https:' ? https : http;
      const req = client.request(requestOptions, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(data));
            } catch (e) {
              resolve(data);
            }
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
          }
        });
      });
      
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
      
      if (options.body) {
        req.write(JSON.stringify(options.body));
      }
      
      req.end();
    });
  }

  // 收集系统指标
  async collectSystemMetrics() {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    return {
      memory: {
        heapUsed: (memUsage.heapUsed / 1024 / 1024).toFixed(2) + 'MB',
        heapTotal: (memUsage.heapTotal / 1024 / 1024).toFixed(2) + 'MB',
        external: (memUsage.external / 1024 / 1024).toFixed(2) + 'MB',
        rss: (memUsage.rss / 1024 / 1024).toFixed(2) + 'MB'
      },
      cpu: {
        user: cpuUsage.user,
        system: cpuUsage.system
      },
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    };
  }

  // 性能分析
  analyzePerformance(result) {
    const score = Math.min(100, Math.max(0, 
      100 - 
      (result.latency.average / this.config.thresholds.responseTime.p95 * 30) -
      ((result.requests.errors / result.requests.total) * 100 * 50) -
      ((1000 / result.throughput.average) * 20)
    ));
    
    return {
      score: score.toFixed(2),
      grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F',
      bottlenecks: this.identifyBottlenecks(result),
      recommendations: this.generateRecommendations(result)
    };
  }

  // 识别性能瓶颈
  identifyBottlenecks(result) {
    const bottlenecks = [];
    
    if (result.latency.average > this.config.thresholds.responseTime.p95) {
      bottlenecks.push('响应时间过长');
    }
    
    if (result.throughput.average < this.config.thresholds.throughput.target) {
      bottlenecks.push('吞吐量不足');
    }
    
    if ((result.requests.errors / result.requests.total) > this.config.thresholds.errorRate) {
      bottlenecks.push('错误率过高');
    }
    
    return bottlenecks;
  }

  // 生成优化建议
  generateRecommendations(result) {
    const recommendations = [];
    
    if (result.latency.average > this.config.thresholds.responseTime.p95) {
      recommendations.push('优化数据库查询，添加索引');
      recommendations.push('启用响应缓存机制');
      recommendations.push('优化API端点实现');
    }
    
    if (result.throughput.average < this.config.thresholds.throughput.target) {
      recommendations.push('增加服务器实例数量');
      recommendations.push('启用负载均衡');
      recommendations.push('优化代码执行效率');
    }
    
    if ((result.requests.errors / result.requests.total) > this.config.thresholds.errorRate) {
      recommendations.push('检查错误日志，修复系统缺陷');
      recommendations.push('增加重试机制');
      recommendations.push('优化异常处理');
    }
    
    return recommendations;
  }

  // 查找系统崩溃点
  findBreakingPoint(results) {
    if (Array.isArray(results)) {
      const failedResult = results.find(r => r.error);
      if (failedResult) {
        return {
          connections: failedResult.connections,
          error: failedResult.error,
          timestamp: failedResult.timestamp
        };
      }
      return null;
    }
    return null;
  }

  // 分析稳定性
  analyzeStability(result) {
    const latencyVariance = result.latency.p99 - result.latency.p50;
    const stabilityScore = Math.max(0, 100 - (latencyVariance / 10));
    
    return {
      score: stabilityScore.toFixed(2),
      latencyVariance: latencyVariance.toFixed(2) + 'ms',
      consistency: stabilityScore > 80 ? '高' : stabilityScore > 60 ? '中' : '低'
    };
  }

  // 分析峰值处理能力
  analyzeSpikeHandling(normal, spike, recovery) {
    const degradation = ((normal.throughput.average - spike.throughput.average) / normal.throughput.average * 100);
    const recoveryRate = ((spike.throughput.average - recovery.throughput.average) / spike.throughput.average * 100);
    
    const score = Math.max(0, 100 - Math.abs(degradation) - Math.abs(recoveryRate));
    
    return {
      score: score.toFixed(2),
      degradation: degradation.toFixed(2) + '%',
      recoveryRate: recoveryRate.toFixed(2) + '%',
      handling: score > 80 ? '优秀' : score > 60 ? '良好' : '需要改进'
    };
  }

  // 分析页面加载性能
  analyzePageLoadPerformance(result) {
    const loadTime = parseFloat(result.loadTime);
    let score = 100;
    
    if (loadTime > 3000) score -= 30;
    else if (loadTime > 2000) score -= 20;
    else if (loadTime > 1000) score -= 10;
    
    return {
      score: score.toFixed(2),
      grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'D',
      loadTime: result.loadTime + 'ms',
      rating: score >= 90 ? '优秀' : score >= 80 ? '良好' : score >= 70 ? '一般' : '较差'
    };
  }

  // 辅助方法
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 生成性能报告
  generateReport() {
    const report = {
      metadata: {
        timestamp: new Date().toISOString(),
        testSuite: 'X402支付系统性能测试',
        version: '2.0',
        environment: 'Production',
        duration: this.startTime ? ((Date.now() - this.startTime) / 1000).toFixed(2) + 's' : 'Unknown'
      },
      summary: this.generateSummary(),
      results: this.results,
      analysis: this.generateAnalysis(),
      recommendations: this.generateOverallRecommendations()
    };
    
    return report;
  }

  generateSummary() {
    const allResults = [
      ...Object.values(this.results.loadTests || {}),
      ...Object.values(this.results.stressTests || {}),
      ...Object.values(this.results.enduranceTests || {}),
      ...Object.values(this.results.spikeTests || {}),
      ...Object.values(this.results.volumeTests || {}),
      ...Object.values(this.results.pageLoadTests || {})
    ];
    
    const successfulTests = allResults.filter(r => !r.error).length;
    const totalTests = allResults.length;
    
    // 计算整体性能评分
    const performanceScores = allResults
      .filter(r => r.performance && r.performance.score)
      .map(r => parseFloat(r.performance.score));
    
    const averageScore = performanceScores.length > 0 
      ? (performanceScores.reduce((a, b) => a + b, 0) / performanceScores.length).toFixed(2)
      : '0';
    
    return {
      totalTests,
      successfulTests,
      failedTests: totalTests - successfulTests,
      successRate: totalTests > 0 ? (successfulTests / totalTests * 100).toFixed(2) + '%' : '0%',
      overallScore: averageScore,
      categories: {
        loadTests: Object.keys(this.results.loadTests || {}).length,
        stressTests: Object.keys(this.results.stressTests || {}).length,
        enduranceTests: Object.keys(this.results.enduranceTests || {}).length,
        spikeTests: Object.keys(this.results.spikeTests || {}).length,
        volumeTests: Object.keys(this.results.volumeTests || {}).length,
        pageLoadTests: Object.keys(this.results.pageLoadTests || {}).length
      }
    };
  }

  generateAnalysis() {
    return {
      strengths: this.identifyStrengths(),
      weaknesses: this.identifyWeaknesses(),
      criticalIssues: this.identifyCriticalIssues(),
      performanceTrends: this.analyzePerformanceTrends()
    };
  }

  identifyStrengths() {
    const strengths = [];
    
    // 分析负载测试结果
    Object.values(this.results.loadTests || {}).forEach(test => {
      if (test.performance && parseFloat(test.performance.score) >= 80) {
        strengths.push(`${test.testData?.merchantId || '负载测试'} 性能良好`);
      }
    });
    
    // 分析稳定性测试
    Object.values(this.results.enduranceTests || {}).forEach(test => {
      if (test.stability && parseFloat(test.stability.score) >= 80) {
        strengths.push('系统稳定性优秀');
      }
    });
    
    return strengths.length > 0 ? strengths : ['系统在测试中表现稳定'];
  }

  identifyWeaknesses() {
    const weaknesses = [];
    
    // 分析性能瓶颈
    Object.values(this.results.loadTests || {}).forEach(test => {
      if (test.performance && test.performance.bottlenecks) {
        test.performance.bottlenecks.forEach(bottleneck => {
          weaknesses.push(bottleneck);
        });
      }
    });
    
    return [...new Set(weaknesses)]; // 去重
  }

  identifyCriticalIssues() {
    const criticalIssues = [];
    
    // 检查错误率
    Object.values(this.results.loadTests || {}).forEach(test => {
      if (test.requests && test.requests.errors / test.requests.total > 0.05) {
        criticalIssues.push('错误率超过5%，需要立即修复');
      }
    });
    
    // 检查响应时间
    Object.values(this.results.loadTests || {}).forEach(test => {
      if (test.latency && test.latency.average > 2000) {
        criticalIssues.push('平均响应时间超过2秒，性能严重下降');
      }
    });
    
    return criticalIssues;
  }

  analyzePerformanceTrends() {
    // 分析不同负载下的性能趋势
    const loadTestResults = Object.values(this.results.loadTests || {});
    if (loadTestResults.length >= 2) {
      const trend = loadTestResults[loadTestResults.length - 1].throughput.average - 
                   loadTestResults[0].throughput.average;
      
      return {
        throughputTrend: trend > 0 ? '上升' : trend < 0 ? '下降' : '稳定',
        trendValue: Math.abs(trend).toFixed(2) + ' req/sec'
      };
    }
    
    return { throughputTrend: '数据不足', trendValue: 'N/A' };
  }

  generateOverallRecommendations() {
    const recommendations = [];
    
    // 基于测试结果生成建议
    Object.values(this.results.loadTests || {}).forEach(test => {
      if (test.performance && test.performance.recommendations) {
        recommendations.push(...test.performance.recommendations);
      }
    });
    
    // 添加通用建议
    recommendations.push('定期进行性能监控和测试');
    recommendations.push('建立性能基准和告警机制');
    recommendations.push('持续优化数据库查询和索引');
    recommendations.push('考虑实施CDN加速静态资源');
    
    return [...new Set(recommendations)]; // 去重
  }

  // 运行所有性能测试
  async runAllTests() {
    this.startTime = Date.now();
    console.log('🚀 开始运行X402支付系统性能测试套件...');
    console.log(`📍 测试目标: ${this.baseURL}`);
    console.log(`⏰ 开始时间: ${new Date().toISOString()}`);
    console.log('='.repeat(60));
    
    try {
      await this.runLoadTests();
      console.log('\n' + '='.repeat(60));
      
      await this.runStressTests();
      console.log('\n' + '='.repeat(60));
      
      await this.runEnduranceTests();
      console.log('\n' + '='.repeat(60));
      
      await this.runSpikeTests();
      console.log('\n' + '='.repeat(60));
      
      await this.runVolumeTests();
      console.log('\n' + '='.repeat(60));
      
      await this.runPageLoadTests();
      
    } catch (error) {
      console.error('❌ 性能测试执行失败:', error);
    }
    
    const report = this.generateReport();
    const endTime = Date.now();
    const totalDuration = ((endTime - this.startTime) / 1000).toFixed(2);
    
    console.log('\n' + '='.repeat(60));
    console.log('🎯 性能测试完成');
    console.log(`⏱️ 总耗时: ${totalDuration}秒`);
    console.log(`📊 总测试数: ${report.summary.totalTests}`);
    console.log(`✅ 成功率: ${report.summary.successRate}`);
    console.log(`🏆 整体评分: ${report.summary.overallScore}/100`);
    console.log('='.repeat(60));
    
    return report;
  }
}

// 如果直接运行此文件
if (require.main === module) {
  const testSuite = new SimplifiedPerformanceTestSuite();
  testSuite.runAllTests().then(report => {
    console.log('\n📋 性能测试报告已生成');
    
    // 保存报告到文件
    const reportPath = path.join(__dirname, '../reports/performance_report_' + Date.now() + '.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`💾 报告已保存: ${reportPath}`);
    
    process.exit(report.summary.failedTests > 0 ? 1 : 0);
  }).catch(error => {
    console.error('❌ 性能测试执行异常:', error);
    process.exit(1);
  });
}

module.exports = SimplifiedPerformanceTestSuite;
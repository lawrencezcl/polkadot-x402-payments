/**
 * 支付流程性能测试脚本
 * 测试支付系统的性能指标和负载能力
 */

const { PaymentTestUtils, logger } = require('../utils/test-utils');
const config = require('../configs/test-config');
const promClient = require('prom-client');

class PerformanceTester {
  constructor() {
    this.testUtils = new PaymentTestUtils(config.test);
    this.metrics = {
      // Prometheus指标
      paymentDuration: new promClient.Histogram({
        name: 'payment_duration_seconds',
        help: '支付处理持续时间',
        labelNames: ['status', 'chain', 'method'],
        buckets: [0.1, 0.5, 1, 2, 5, 10, 30, 60]
      }),
      
      paymentCounter: new promClient.Counter({
        name: 'payment_total',
        help: '支付总数',
        labelNames: ['status', 'chain', 'method']
      }),
      
      concurrentPayments: new promClient.Gauge({
        name: 'concurrent_payments',
        help: '并发支付数量'
      }),
      
      throughput: new promClient.Gauge({
        name: 'payment_throughput_per_second',
        help: '每秒支付处理数'
      })
    };

    this.testResults = {
      payments: [],
      errors: [],
      performance: [],
      summary: {}
    };
  }

  /**
   * 初始化性能测试
   */
  async initialize() {
    await this.testUtils.initialize();
    
    // 注册默认指标
    promClient.register.setDefaultLabels({
      app: 'x402-payment-test',
      version: '1.0.0'
    });
    
    logger.info('性能测试环境初始化完成');
  }

  /**
   * 执行负载测试
   */
  async runLoadTest(options = {}) {
    const {
      totalPayments = 100,
      concurrentPayments = 10,
      rampUpTime = 5000,
      paymentAmount = '0.1',
      duration = null // 持续时间模式
    } = options;

    logger.info('开始负载测试:', options);

    const startTime = Date.now();
    let completedPayments = 0;
    let errorCount = 0;
    const paymentPromises = [];
    const results = [];

    // 创建支付请求
    const createPaymentRequest = (index) => {
      const chains = ['ethereum', 'polkadot'];
      const methods = ['direct', 'escrow'];
      
      return this.testUtils.createPaymentRequest({
        amount: paymentAmount,
        currency: 'ETH',
        description: `负载测试支付 ${index}`,
        chain: chains[index % chains.length],
        method: methods[index % methods.length]
      });
    };

    if (duration) {
      // 持续时间模式
      const endTime = startTime + duration;
      let paymentIndex = 0;

      while (Date.now() < endTime) {
        const batchSize = Math.min(concurrentPayments, endTime - Date.now());
        
        for (let i = 0; i < batchSize; i++) {
          const paymentRequest = createPaymentRequest(paymentIndex++);
          const promise = this.executePaymentWithMetrics(paymentRequest);
          paymentPromises.push(promise);
        }

        // 等待一批完成
        const batchResults = await Promise.allSettled(paymentPromises.splice(0, batchSize));
        this.processBatchResults(batchResults, results);

        completedPayments += batchResults.length;
        errorCount += batchResults.filter(r => r.status === 'rejected').length;

        // 更新指标
        this.metrics.concurrentPayments.set(paymentPromises.length);
        
        // 短暂延迟
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    } else {
      // 固定数量模式
      for (let i = 0; i < totalPayments; i += concurrentPayments) {
        const batchSize = Math.min(concurrentPayments, totalPayments - i);
        
        // 创建一批支付请求
        const batchRequests = Array.from({ length: batchSize }, (_, j) => 
          createPaymentRequest(i + j)
        );

        // 执行并发支付
        const batchPromises = batchRequests.map(req => 
          this.executePaymentWithMetrics(req)
        );

        this.metrics.concurrentPayments.set(batchPromises.length);

        const batchResults = await Promise.allSettled(batchPromises);
        this.processBatchResults(batchResults, results);

        completedPayments += batchResults.length;
        errorCount += batchResults.filter(r => r.status === 'rejected').length;

        // 渐进式加载
        if (rampUpTime > 0 && i === 0) {
          logger.info(`渐进式加载，等待 ${rampUpTime}ms...`);
          await new Promise(resolve => setTimeout(resolve, rampUpTime));
        }
      }
    }

    const totalDuration = Date.now() - startTime;
    const throughput = completedPayments / (totalDuration / 1000);

    // 生成测试报告
    const report = this.generateLoadTestReport({
      totalPayments,
      completedPayments,
      errorCount,
      totalDuration,
      throughput,
      results
    });

    logger.info('负载测试完成:', report.summary);

    return report;
  }

  /**
   * 执行支付并记录指标
   */
  async executePaymentWithMetrics(paymentRequest) {
    const startTime = Date.now();
    let result;

    try {
      // 根据支付方式选择执行方法
      if (paymentRequest.method === 'crossChain') {
        result = await this.testUtils.executeCrossChainPayment(paymentRequest);
      } else {
        result = await this.testUtils.executePayment(paymentRequest);
      }

      const duration = (Date.now() - startTime) / 1000;

      // 记录成功指标
      this.metrics.paymentDuration
        .labels('success', paymentRequest.chain, paymentRequest.method)
        .observe(duration);
      
      this.metrics.paymentCounter
        .labels('success', paymentRequest.chain, paymentRequest.method)
        .inc();

      this.metrics.throughput.inc();

      return {
        ...result,
        duration,
        paymentRequest
      };

    } catch (error) {
      const duration = (Date.now() - startTime) / 1000;

      // 记录错误指标
      this.metrics.paymentDuration
        .labels('error', paymentRequest.chain, paymentRequest.method)
        .observe(duration);
      
      this.metrics.paymentCounter
        .labels('error', paymentRequest.chain, paymentRequest.method)
        .inc();

      throw {
        error: error.message,
        duration,
        paymentRequest
      };
    }
  }

  /**
   * 处理一批测试结果
   */
  processBatchResults(batchResults, allResults) {
    batchResults.forEach(result => {
      if (result.status === 'fulfilled') {
        allResults.push({
          success: result.value.success,
          duration: result.value.duration,
          transactionId: result.value.transactionId,
          chain: result.value.paymentRequest.chain,
          method: result.value.paymentRequest.method,
          error: result.value.error
        });
      } else {
        allResults.push({
          success: false,
          duration: result.reason.duration,
          error: result.reason.error,
          chain: result.reason.paymentRequest.chain,
          method: result.reason.paymentRequest.method
        });
      }
    });
  }

  /**
   * 执行压力测试
   */
  async runStressTest(options = {}) {
    const {
      maxConcurrentPayments = 100,
      stepSize = 10,
      stepDuration = 10000,
      paymentAmount = '0.1'
    } = options;

    logger.info('开始压力测试:', options);

    const results = [];

    for (let concurrent = stepSize; concurrent <= maxConcurrentPayments; concurrent += stepSize) {
      logger.info(`测试并发级别: ${concurrent}`);

      const testResults = await this.runLoadTest({
        totalPayments: concurrent * 2, // 每个级别执行2倍的并发数
        concurrentPayments: concurrent,
        paymentAmount,
        rampUpTime: 0
      });

      results.push({
        concurrent,
        ...testResults.summary
      });

      // 检查是否达到系统极限
      if (testResults.summary.successRate < 80) {
        logger.warn('系统性能开始下降，停止压力测试');
        break;
      }

      // 等待系统恢复
      await new Promise(resolve => setTimeout(resolve, stepDuration));
    }

    return this.generateStressTestReport(results);
  }

  /**
   * 执行容量测试
   */
  async runCapacityTest(options = {}) {
    const {
      duration = 300000, // 5分钟
      targetThroughput = 10, // 每秒10个支付
      paymentAmount = '0.1'
    } = options;

    logger.info('开始容量测试:', options);

    const report = await this.runLoadTest({
      duration,
      concurrentPayments: Math.floor(targetThroughput * 2), // 2倍目标吞吐量
      paymentAmount,
      rampUpTime: 0
    });

    return {
      ...report,
      testType: 'capacity',
      targetThroughput,
      achievedThroughput: report.summary.throughput,
      capacityUtilization: (report.summary.throughput / targetThroughput * 100).toFixed(2) + '%'
    };
  }

  /**
   * 执行稳定性测试
   */
  async runStabilityTest(options = {}) {
    const {
      duration = 3600000, // 1小时
      paymentAmount = '0.1',
      expectedErrorRate = 0.01 // 1%错误率
    } = options;

    logger.info('开始稳定性测试:', options);

    const report = await this.runLoadTest({
      duration,
      concurrentPayments: 5, // 低并发，持续运行
      paymentAmount,
      rampUpTime: 0
    });

    const actualErrorRate = report.summary.errorRate;
    const isStable = actualErrorRate <= expectedErrorRate;

    return {
      ...report,
      testType: 'stability',
      expectedErrorRate: (expectedErrorRate * 100).toFixed(2) + '%',
      actualErrorRate: (actualErrorRate * 100).toFixed(2) + '%',
      isStable
    };
  }

  /**
   * 生成负载测试报告
   */
  generateLoadTestReport(testData) {
    const { totalPayments, completedPayments, errorCount, totalDuration, throughput, results } = testData;
    
    const successfulResults = results.filter(r => r.success);
    const failedResults = results.filter(r => !r.success);
    
    const durations = results.map(r => r.duration);
    const successRate = (completedPayments - errorCount) / completedPayments;
    const errorRate = errorCount / completedPayments;

    // 按链和方法分组统计
    const chainStats = {};
    const methodStats = {};
    
    results.forEach(result => {
      // 链统计
      if (!chainStats[result.chain]) {
        chainStats[result.chain] = { total: 0, success: 0, errors: 0 };
      }
      chainStats[result.chain].total++;
      if (result.success) {
        chainStats[result.chain].success++;
      } else {
        chainStats[result.chain].errors++;
      }

      // 方法统计
      if (!methodStats[result.method]) {
        methodStats[result.method] = { total: 0, success: 0, errors: 0 };
      }
      methodStats[result.method].total++;
      if (result.success) {
        methodStats[result.method].success++;
      } else {
        methodStats[result.method].errors++;
      }
    });

    return {
      testType: 'load',
      summary: {
        totalPayments,
        completedPayments,
        errorCount,
        successRate: (successRate * 100).toFixed(2) + '%',
        errorRate: (errorRate * 100).toFixed(2) + '%',
        totalDuration: totalDuration + 'ms',
        throughput: throughput.toFixed(2) + ' payments/sec',
        averageDuration: (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2) + 's',
        minDuration: Math.min(...durations).toFixed(2) + 's',
        maxDuration: Math.max(...durations).toFixed(2) + 's',
        p95Duration: this.calculatePercentile(durations, 95).toFixed(2) + 's',
        p99Duration: this.calculatePercentile(durations, 99).toFixed(2) + 's'
      },
      chainStats,
      methodStats,
      detailedResults: results.slice(0, 100) // 只保存前100个详细结果
    };
  }

  /**
   * 生成压力测试报告
   */
  generateStressTestReport(results) {
    const maxConcurrent = Math.max(...results.map(r => r.concurrent));
    const bestPerformance = results.reduce((best, current) => 
      current.summary.successRate > best.summary.successRate ? current : best
    );

    return {
      testType: 'stress',
      summary: {
        maxConcurrent,
        totalTestLevels: results.length,
        bestPerformance: {
          concurrent: bestPerformance.concurrent,
          successRate: bestPerformance.summary.successRate,
          throughput: bestPerformance.summary.throughput
        }
      },
      detailedResults: results
    };
  }

  /**
   * 计算百分位数
   */
  calculatePercentile(values, percentile) {
    const sorted = values.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index] || 0;
  }

  /**
   * 获取Prometheus指标
   */
  async getMetrics() {
    return await promClient.register.metrics();
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.testUtils.cleanup();
    logger.info('性能测试资源清理完成');
  }
}

// 主函数
async function main() {
  const tester = new PerformanceTester();
  
  try {
    await tester.initialize();

    // 执行不同类型的性能测试
    const tests = [
      {
        name: '负载测试',
        test: () => tester.runLoadTest({
          totalPayments: 100,
          concurrentPayments: 10,
          paymentAmount: '0.1'
        })
      },
      {
        name: '压力测试',
        test: () => tester.runStressTest({
          maxConcurrentPayments: 50,
          stepSize: 5,
          stepDuration: 5000
        })
      },
      {
        name: '容量测试',
        test: () => tester.runCapacityTest({
          duration: 60000, // 1分钟
          targetThroughput: 5
        })
      },
      {
        name: '稳定性测试',
        test: () => tester.runStabilityTest({
          duration: 120000, // 2分钟
          expectedErrorRate: 0.05
        })
      }
    ];

    const results = {};

    for (const { name, test } of tests) {
      logger.info(`开始执行${name}...`);
      try {
        results[name] = await test();
        logger.info(`${name}完成`);
      } catch (error) {
        logger.error(`${name}失败:`, error);
        results[name] = { error: error.message };
      }
    }

    // 保存测试结果
    const fs = require('fs');
    const path = require('path');
    
    const reportPath = path.join(__dirname, '../reports/performance-test-results.json');
    fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));

    // 获取Prometheus指标
    const metrics = await tester.getMetrics();
    const metricsPath = path.join(__dirname, '../reports/prometheus-metrics.txt');
    fs.writeFileSync(metricsPath, metrics);

    logger.info('性能测试完成，结果已保存到:', {
      reportPath,
      metricsPath
    });

    console.log('\n=== 性能测试报告摘要 ===');
    Object.entries(results).forEach(([testName, result]) => {
      if (result.summary) {
        console.log(`\n${testName}:`);
        console.log(`  成功率: ${result.summary.successRate}`);
        console.log(`  吞吐量: ${result.summary.throughput}`);
        console.log(`  平均延迟: ${result.summary.averageDuration}`);
      } else if (result.error) {
        console.log(`\n${testName}: 失败 - ${result.error}`);
      }
    });

  } catch (error) {
    logger.error('性能测试执行失败:', error);
    process.exit(1);
  } finally {
    await tester.cleanup();
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = PerformanceTester;
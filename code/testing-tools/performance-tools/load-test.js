const { PerformanceTester } = require('./performance-tester');
const chalk = require('chalk');

// Artillary配置文件生成器
class LoadTestGenerator {
  static generateConfig(testConfig) {
    const {
      target,
      phases,
      payload,
      processor,
      plugins
    } = testConfig;

    return {
      config: {
        target: target || 'http://localhost:3001',
        phases: phases || [
          { duration: 60, arrivalRate: 10 },
          { duration: 120, arrivalRate: 20 },
          { duration: 60, arrivalRate: 30 }
        ],
        plugins: plugins || {
          metricsByEndpoint: {}
        }
      },
      scenarios: [
        {
          name: 'X402 API Load Test',
          weight: 100,
          flow: [
            {
              get: {
                url: '/api/health',
                capture: {
                  json: '$.blockHeight',
                  as: 'blockHeight'
                }
              }
            },
            {
              get: {
                url: '/api/wallets',
                capture: {
                  json: '$.length',
                  as: 'walletCount'
                }
              }
            },
            {
              get: {
                url: '/api/transactions',
                capture: {
                  json: '$.total',
                  as: 'transactionCount'
                }
              }
            },
            {
              post: {
                url: '/api/transactions',
                json: {
                  from: 'wallet_1',
                  to: 'wallet_2',
                  amount: '{{ $randomNumber(10, 100) }}',
                  fee: 1,
                  metadata: {
                    test: true,
                    loadTest: true
                  }
                },
                capture: {
                  json: '$.id',
                  as: 'transactionId'
                }
              }
            },
            {
              get: {
                url: '/api/blockchain',
                capture: {
                  json: '$.currentHeight',
                  as: 'blockchainHeight'
                }
              }
            }
          ]
        }
      ]
    };
  }

  static generatePaymentConfig() {
    return {
      config: {
        target: 'http://localhost:3001',
        phases: [
          { duration: 30, arrivalRate: 5 },
          { duration: 60, arrivalRate: 10 },
          { duration: 30, arrivalRate: 15 }
        ],
        plugins: {
          metricsByEndpoint: {},
          expect: {}
        }
      },
      scenarios: [
        {
          name: 'X402 Payment Load Test',
          weight: 100,
          flow: [
            {
              post: {
                url: '/api/x402/pay',
                json: {
                  merchantId: 'load_test_merchant',
                  amount: '{{ $randomNumber(50, 200) }}',
                  currency: 'USD',
                  description: 'Load test payment',
                  returnUrl: 'http://localhost:3000/success'
                },
                capture: {
                  json: '$.id',
                  as: 'paymentId'
                },
                expect: [
                  { statusCode: 201 },
                  { hasProperty: 'id' }
                ]
              }
            },
            {
              get: {
                url: '/api/x402/payment/{{ paymentId }}',
                expect: [
                  { statusCode: 200 },
                  { hasProperty: 'status' }
                ]
              }
            }
          ]
        }
      ]
    };
  }
}

// 负载测试执行器
class LoadTestRunner {
  constructor() {
    this.tester = new PerformanceTester();
    this.results = [];
  }

  // 运行Artillery测试
  async runArtilleryTest(config, outputFile = 'load-test-results.json') {
    console.log(chalk.blue('使用Artillery运行负载测试...'));
    
    const { exec } = require('child_process');
    const fs = require('fs');
    
    // 写入配置文件
    fs.writeFileSync('artillery-config.yml', this.yamlStringify(config));
    
    return new Promise((resolve, reject) => {
      const command = `npx artillery run artillery-config.yml --output ${outputFile}`;
      
      exec(command, (error, stdout, stderr) => {
        if (error) {
          console.error(chalk.red(`执行错误: ${error}`));
          reject(error);
          return;
        }
        
        console.log(chalk.green('Artillery测试完成'));
        console.log(stdout);
        
        if (stderr) {
          console.warn(chalk.yellow(`警告: ${stderr}`));
        }
        
        // 读取结果
        if (fs.existsSync(outputFile)) {
          const results = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
          this.printArtilleryResults(results);
          resolve(results);
        } else {
          resolve(null);
        }
      });
    });
  }

  // 运行自定义负载测试
  async runCustomLoadTest(config) {
    const {
      endpoint,
      method = 'GET',
      data = null,
      concurrency = 10,
      duration = 30000,
      rampUp = 5000,
      name = '负载测试'
    } = config;

    console.log(chalk.blue(`开始自定义负载测试: ${name}`));
    
    const startTime = Date.now();
    const endTime = startTime + duration;
    const workers = [];
    
    // 预热阶段
    console.log(chalk.yellow('预热阶段...'));
    await this.tester.sleep(rampUp);
    
    // 创建工作进程
    for (let i = 0; i < concurrency; i++) {
      workers.push(this.loadTestWorker(endpoint, method, data, startTime, endTime));
    }
    
    await Promise.all(workers);
    
    const totalTime = Date.now() - startTime;
    console.log(chalk.green(`\n负载测试完成，总耗时: ${totalTime}ms`));
    
    this.tester.printDetailedResults(name);
    return this.tester.results;
  }

  // 负载测试工作进程
  async loadTestWorker(endpoint, method, data, startTime, endTime) {
    while (Date.now() < endTime) {
      await this.tester.singleRequest(endpoint, method, data);
      await this.tester.sleep(Math.random() * 100);
    }
  }

  // 梯度负载测试
  async runGradientLoadTest(baseConfig) {
    const {
      endpoint,
      method = 'GET',
      data = null,
      maxConcurrency = 50,
      stepSize = 5,
      stepDuration = 10000,
      name = '梯度负载测试'
    } = baseConfig;

    console.log(chalk.blue(`开始${name}`));
    console.log(chalk.gray(`最大并发: ${maxConcurrency}, 步长: ${stepSize}, 步持续时间: ${stepDuration}ms`));

    const results = [];

    for (let concurrency = stepSize; concurrency <= maxConcurrency; concurrency += stepSize) {
      console.log(chalk.yellow(`\n测试并发级别: ${concurrency}`));
      
      const workerResults = [];
      const workers = [];
      
      // 创建工作进程
      for (let i = 0; i < concurrency; i++) {
        workers.push(this.gradientWorker(endpoint, method, data, stepDuration, workerResults));
      }
      
      await Promise.all(workers);
      
      // 分析结果
      const successfulRequests = workerResults.filter(r => r.success).length;
      const successRate = (successfulRequests / workerResults.length * 100).toFixed(2);
      const avgResponseTime = workerResults
        .filter(r => r.success)
        .reduce((sum, r) => sum + r.responseTime, 0) / successfulRequests || 0;
      
      const result = {
        concurrency,
        totalRequests: workerResults.length,
        successfulRequests,
        successRate: parseFloat(successRate),
        avgResponseTime: parseFloat(avgResponseTime.toFixed(2)),
        throughput: parseFloat((successfulRequests / (stepDuration / 1000)).toFixed(2))
      };
      
      results.push(result);
      
      console.log(chalk.gray(`  成功率: ${successRate}%`));
      console.log(chalk.gray(`  平均响应时间: ${avgResponseTime.toFixed(2)}ms`));
      console.log(chalk.gray(`  吞吐量: ${result.throughput} 请求/秒`));
      
      // 如果成功率过低，停止测试
      if (successRate < 90) {
        console.log(chalk.red(`成功率过低 (${successRate}%)，停止梯度负载测试`));
        break;
      }
    }
    
    this.printGradientResults(results, name);
    return results;
  }

  // 梯度测试工作进程
  async gradientWorker(endpoint, method, data, duration, results) {
    const startTime = Date.now();
    const endTime = startTime + duration;
    
    while (Date.now() < endTime) {
      const result = await this.tester.singleRequest(endpoint, method, data);
      results.push(result);
      await this.tester.sleep(Math.random() * 50);
    }
  }

  // 打印梯度测试结果
  printGradientResults(results, testName) {
    console.log(chalk.green(`\n=== ${testName} 结果汇总 ===`));
    
    const table = new Table({
      head: ['并发数', '总请求', '成功请求', '成功率%', '平均响应时间ms', '吞吐量 req/s'],
      colWidths: [10, 10, 12, 12, 18, 15]
    });
    
    results.forEach(result => {
      table.push([
        result.concurrency,
        result.totalRequests,
        result.successfulRequests,
        result.successRate,
        result.avgResponseTime,
        result.throughput
      ]);
    });
    
    console.log(table.toString());
    
    // 找到最佳并发数
    const bestThroughput = Math.max(...results.map(r => r.throughput));
    const bestResult = results.find(r => r.throughput === bestThroughput);
    
    console.log(chalk.cyan(`\n最佳性能: 并发数 ${bestResult.concurrency}, 吞吐量 ${bestResult.throughput} req/s`));
  }

  // 打印Artillery结果
  printArtilleryResults(results) {
    console.log(chalk.green('\n=== Artillery测试结果 ==='));
    
    if (results.aggregate) {
      const counters = results.aggregate.counters;
      const timings = results.aggregate.summaries;
      
      console.log(chalk.cyan('请求统计:'));
      console.log(chalk.gray(`  总请求数: ${counters['http.request_rate']}`));
      console.log(chalk.gray(`  成功请求: ${counters['http.request_rate']}`));
      console.log(chalk.gray(`  失败请求: ${counters['http.request_rate'] - counters['http.responses']}`));
      
      console.log(chalk.cyan('\n响应时间统计:'));
      console.log(chalk.gray(`  平均: ${timings['http.response_time'].mean}ms`));
      console.log(chalk.gray(`  最小: ${timings['http.response_time'].min}ms`));
      console.log(chalk.gray(`  最大: ${timings['http.response_time'].max}ms`));
      console.log(chalk.gray(`  P50: ${timings['http.response_time'].median}ms`));
      console.log(chalk.gray(`  P95: ${timings['http.response_time'].p95}ms`));
      console.log(chalk.gray(`  P99: ${timings['http.response_time'].p99}ms`));
    }
  }

  // 简单的YAML字符串化（避免依赖额外库）
  yamlStringify(obj, indent = 0) {
    const spaces = '  '.repeat(indent);
    
    if (obj === null) return 'null';
    if (typeof obj === 'boolean') return obj.toString();
    if (typeof obj === 'number') return obj.toString();
    if (typeof obj === 'string') return `"${obj}"`;
    
    if (Array.isArray(obj)) {
      return obj.map(item => `${spaces}- ${this.yamlStringify(item, indent + 1).replace(/^"(.+)"$/, '$1')}`).join('\n');
    }
    
    if (typeof obj === 'object') {
      return Object.entries(obj)
        .map(([key, value]) => {
          const valueStr = this.yamlStringify(value, indent + 1);
          if (valueStr.startsWith('"') || valueStr.startsWith('-') || valueStr === 'null' || !isNaN(valueStr)) {
            return `${spaces}${key}: ${valueStr}`;
          } else {
            return `${spaces}${key}:\n${valueStr}`;
          }
        })
        .join('\n');
    }
    
    return `"${obj.toString()}"`;
  }
}

// 预定义负载测试配置
const loadTestConfigs = {
  // 基础API负载测试
  basicAPI: LoadTestGenerator.generateConfig({
    target: 'http://localhost:3001',
    phases: [
      { duration: 30, arrivalRate: 5 },
      { duration: 60, arrivalRate: 10 },
      { duration: 30, arrivalRate: 15 }
    ]
  }),

  // 支付负载测试
  payment: LoadTestGenerator.generatePaymentConfig(),

  // 高负载测试
  highLoad: LoadTestGenerator.generateConfig({
    target: 'http://localhost:3001',
    phases: [
      { duration: 60, arrivalRate: 20 },
      { duration: 120, arrivalRate: 50 },
      { duration: 60, arrivalRate: 100 }
    ]
  })
};

// 主函数
async function main() {
  const runner = new LoadTestRunner();
  
  console.log(chalk.bold.blue('\n=== X402负载测试工具 ===\n'));
  
  try {
    // 运行基础API负载测试
    console.log(chalk.yellow('1. 基础API负载测试'));
    await runner.runCustomLoadTest({
      endpoint: '/api/health',
      method: 'GET',
      concurrency: 20,
      duration: 30000,
      rampUp: 5000,
      name: '健康检查负载测试'
    });
    
    // 运行梯度负载测试
    console.log(chalk.yellow('\n2. 梯度负载测试'));
    await runner.runGradientLoadTest({
      endpoint: '/api/wallets',
      method: 'GET',
      maxConcurrency: 30,
      stepSize: 5,
      stepDuration: 10000,
      name: '钱包查询梯度测试'
    });
    
    // 运行支付负载测试
    console.log(chalk.yellow('\n3. 支付负载测试'));
    await runner.runCustomLoadTest({
      endpoint: '/api/x402/pay',
      method: 'POST',
      data: {
        merchantId: 'load_test_merchant',
        amount: 99.99,
        currency: 'USD',
        description: 'Load test payment'
      },
      concurrency: 10,
      duration: 20000,
      name: 'X402支付负载测试'
    });
    
    console.log(chalk.bold.green('\n所有负载测试完成！'));
    
  } catch (error) {
    console.error(chalk.red(`负载测试失败: ${error.message}`));
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { LoadTestRunner, LoadTestGenerator, loadTestConfigs };
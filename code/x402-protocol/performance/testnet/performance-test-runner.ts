#!/usr/bin/env node

/**
 * X402协议性能测试主运行脚本
 * 整合所有性能测试组件，提供统一的测试接口
 */

import { BenchmarkRunner } from './benchmarks/benchmark-runner';
import { ConcurrentPaymentTester } from './concurrent-tests/concurrent-payment-tester';
import { PerformanceMonitor } from './monitoring/performance-monitor';
import { NetworkOptimizer } from './optimization/network-optimizer';
import { PerformanceReportGenerator } from './reports/report-generator';
import {
  loadConfig,
  loadBenchmarkConfig,
  loadConcurrentTestConfig,
  loadTestSuiteConfig,
  DEFAULT_CONFIG,
  BENCHMARK_CONFIGS,
  CONCURRENT_TEST_CONFIGS,
  NETWORK_OPTIMIZATION_CONFIG,
  ALERT_CONFIGS
} from './configs/benchmark-config';

import * as fs from 'fs';
import * as path from 'path';

interface TestRunOptions {
  environment?: string;
  benchmarkIndex?: number;
  concurrentTestIndex?: number;
  testSuiteName?: string;
  outputDir?: string;
  enableDetailedLogging?: boolean;
  enableMetricsCollection?: boolean;
  enableAlerting?: boolean;
  reportFormats?: ('html' | 'json' | 'pdf')[];
}

export class X402PerformanceTestRunner {
  private options: TestRunOptions;
  private monitor: PerformanceMonitor;
  private optimizer: NetworkOptimizer;
  private reportGenerator: PerformanceReportGenerator;
  private outputDir: string;

  constructor(options: TestRunOptions = {}) {
    this.options = { ...DEFAULT_CONFIG, ...options };
    this.outputDir = this.options.outputDir || './reports';
    
    // 确保输出目录存在
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }

    this.monitor = new PerformanceMonitor();
    this.optimizer = new NetworkOptimizer(NETWORK_OPTIMIZATION_CONFIG);
    this.reportGenerator = new PerformanceReportGenerator();

    this.setupEventHandlers();
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    // 监控事件
    this.monitor.on('metrics', (metrics) => {
      if (this.options.enableDetailedLogging) {
        console.log(`[监控] CPU: ${metrics.cpuUsage.toFixed(1)}%, 内存: ${(metrics.memoryUsage / 1024 / 1024).toFixed(1)}MB, 响应时间: ${metrics.responseTime.toFixed(1)}ms`);
      }
    });

    this.monitor.on('alert', (alert) => {
      console.warn(`[告警] ${alert.config.message} - 当前值: ${alert.currentValue}, 阈值: ${alert.config.threshold}`);
    });

    this.monitor.on('alertResolved', (alert) => {
      console.info(`[告警解决] ${alert.config.message} - 持续时间: ${alert.resolvedAt!.getTime() - alert.triggeredAt.getTime()}ms`);
    });

    // 优化器事件
    this.optimizer.on('optimization', (metrics) => {
      if (this.options.enableDetailedLogging) {
        console.log(`[优化] 延迟: ${metrics.averageLatency.toFixed(1)}ms, 优化收益: ${metrics.optimizationGain.toFixed(1)}%`);
      }
    });
  }

  /**
   * 运行完整性能测试套件
   */
  async runFullTestSuite(): Promise<void> {
    console.log('=== X402协议性能测试套件开始 ===');
    console.log(`环境: ${this.options.environment}`);
    console.log(`测试套件: ${this.options.testSuiteName}`);
    console.log(`输出目录: ${this.outputDir}`);
    console.log('');

    try {
      const testSuite = loadTestSuiteConfig(this.options.testSuiteName!);
      const environment = loadConfig(this.options.environment);

      if (!testSuite.enabled) {
        throw new Error(`测试套件 "${testSuite.name}" 已禁用`);
      }

      // 启动监控
      if (this.options.enableMetricsCollection) {
        this.monitor.startMonitoring(1000);
      }

      // 配置告警
      if (this.options.enableAlerting) {
        ALERT_CONFIGS.forEach(config => {
          this.monitor.addAlert(config);
        });
      }

      const results = {
        benchmark: [] as any[],
        concurrent: [] as any[],
        optimization: [] as any[],
        performanceMetrics: [] as any[]
      };

      // 运行基准测试
      if (testSuite.tests.benchmark) {
        console.log('\n--- 运行基准测试 ---');
        results.benchmark = await this.runBenchmarkTests();
      }

      // 运行并发测试
      if (testSuite.tests.concurrent) {
        console.log('\n--- 运行并发测试 ---');
        results.concurrent = await this.runConcurrentTests();
      }

      // 运行优化测试
      if (testSuite.tests.optimization) {
        console.log('\n--- 运行优化测试 ---');
        results.optimization = await this.runOptimizationTests();
      }

      // 收集性能指标
      if (this.options.enableMetricsCollection) {
        results.performanceMetrics = this.monitor.getMetricsHistory();
      }

      // 停止监控
      if (this.options.enableMetricsCollection) {
        this.monitor.stopMonitoring();
      }

      // 生成报告
      console.log('\n--- 生成测试报告 ---');
      await this.generateReports(results);

      console.log('\n=== 性能测试套件完成 ===');
      console.log(`报告已保存到: ${this.outputDir}`);

    } catch (error) {
      console.error('测试套件执行失败:', error);
      throw error;
    }
  }

  /**
   * 运行基准测试
   */
  private async runBenchmarkTests(): Promise<any[]> {
    const results = [];
    
    for (let i = 0; i < BENCHMARK_CONFIGS.length; i++) {
      try {
        const config = loadBenchmarkConfig(i);
        console.log(`运行基准测试 ${i + 1}/${BENCHMARK_CONFIGS.length}: ${config.testName}`);
        
        const runner = new BenchmarkRunner(config);
        const testResults = await runner.runBenchmarks();
        
        results.push(...testResults);
        
        // 保存单个测试结果
        await this.saveTestResults(`benchmark-${i + 1}`, testResults);
        
      } catch (error) {
        console.error(`基准测试 ${i + 1} 失败:`, error);
      }
    }
    
    return results;
  }

  /**
   * 运行并发测试
   */
  private async runConcurrentTests(): Promise<any[]> {
    const results = [];
    
    for (let i = 0; i < CONCURRENT_TEST_CONFIGS.length; i++) {
      try {
        const config = loadConcurrentTestConfig(i);
        console.log(`运行并发测试 ${i + 1}/${CONCURRENT_TEST_CONFIGS.length}: ${config.name}`);
        
        const tester = new ConcurrentPaymentTester(config);
        const testResult = await tester.runConcurrentTest();
        
        results.push(testResult);
        
        // 保存单个测试结果
        await this.saveTestResults(`concurrent-${i + 1}`, testResult);
        
      } catch (error) {
        console.error(`并发测试 ${i + 1} 失败:`, error);
      }
    }
    
    return results;
  }

  /**
   * 运行优化测试
   */
  private async runOptimizationTests(): Promise<any[]> {
    const results = [];
    
    try {
      console.log('运行网络优化测试...');
      
      // 测试网络优化效果
      const testUrls = [
        'https://httpbin.org/json',
        'https://httpbin.org/delay/1',
        'https://httpbin.org/status/200'
      ];

      for (const url of testUrls) {
        try {
          const { response, metrics } = await this.optimizer.optimizeRequest(url);
          results.push({
            url,
            success: true,
            metrics,
            responseSize: JSON.stringify(response).length
          });
        } catch (error) {
          results.push({
            url,
            success: false,
            error: error.message
          });
        }
      }

      // 保存优化报告
      const optimizationReport = this.optimizer.generateOptimizationReport();
      await this.saveReport('optimization-report', optimizationReport, 'json');

    } catch (error) {
      console.error('优化测试失败:', error);
    }
    
    return results;
  }

  /**
   * 生成综合报告
   */
  private async generateReports(results: any): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    
    // 生成综合报告
    const comprehensiveReport = this.reportGenerator.generateComprehensiveReport(
      'X402协议性能测试综合报告',
      results.benchmark,
      results.concurrent,
      results.performanceMetrics,
      results.optimization,
      this.options.environment!,
      '1.0.0'
    );

    // 保存不同格式的报告
    for (const format of this.options.reportFormats!) {
      switch (format) {
        case 'json':
          const jsonReport = this.reportGenerator.exportReport(comprehensiveReport);
          await this.saveReport(`comprehensive-report-${timestamp}`, jsonReport, 'json');
          break;
          
        case 'html':
          const htmlReport = this.reportGenerator.exportReportAsHTML(comprehensiveReport);
          await this.saveReport(`comprehensive-report-${timestamp}`, htmlReport, 'html');
          break;
          
        case 'pdf':
          // PDF生成需要额外的库，这里先跳过
          console.log('PDF报告生成需要额外的依赖，建议使用HTML报告');
          break;
      }
    }

    // 生成监控报告
    if (this.options.enableMetricsCollection) {
      const monitoringReport = this.monitor.generatePerformanceReport();
      await this.saveReport(`monitoring-report-${timestamp}`, monitoringReport, 'json');
    }

    // 生成优化报告
    if (results.optimization.length > 0) {
      const optimizationReport = this.optimizer.generateOptimizationReport();
      await this.saveReport(`optimization-report-${timestamp}`, optimizationReport, 'json');
    }
  }

  /**
   * 保存测试结果
   */
  private async saveTestResults(testName: string, results: any): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${testName}-${timestamp}.json`;
    const filepath = path.join(this.outputDir, filename);
    
    const data = {
      testName,
      timestamp: new Date().toISOString(),
      results: Array.isArray(results) ? results : [results]
    };
    
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
    console.log(`测试结果已保存: ${filename}`);
  }

  /**
   * 保存报告
   */
  private async saveReport(reportName: string, content: string, format: string): Promise<void> {
    const filename = `${reportName}.${format}`;
    const filepath = path.join(this.outputDir, filename);
    
    fs.writeFileSync(filepath, content);
    console.log(`报告已保存: ${filename}`);
  }

  /**
   * 运行快速测试
   */
  async runQuickTest(): Promise<void> {
    console.log('=== X402协议快速性能测试 ===');
    
    try {
      // 启动监控
      this.monitor.startMonitoring(500);
      
      // 运行单个基准测试
      const benchmarkConfig = loadBenchmarkConfig(0);
      const runner = new BenchmarkRunner(benchmarkConfig);
      const benchmarkResults = await runner.runBenchmarks();
      
      // 运行单个并发测试
      const concurrentConfig = loadConcurrentTestConfig(0);
      const tester = new ConcurrentPaymentTester(concurrentConfig);
      const concurrentResult = await tester.runConcurrentTest();
      
      // 停止监控
      const metrics = this.monitor.stopMonitoring();
      
      // 生成快速报告
      const report = this.reportGenerator.generateBenchmarkReport(
        'X402协议快速性能测试',
        benchmarkResults
      );
      
      const reportContent = this.reportGenerator.exportReport(report);
      await this.saveReport('quick-test-report', reportContent, 'json');
      
      console.log('\n=== 快速测试完成 ===');
      console.log(`基准测试结果: ${benchmarkResults.length} 项测试`);
      console.log(`并发测试结果: 成功率 ${((1 - concurrentResult.errorRate) * 100).toFixed(1)}%`);
      console.log(`监控指标: CPU ${metrics.cpuUsage.toFixed(1)}%, 内存 ${(metrics.memoryUsage / 1024 / 1024).toFixed(1)}MB`);
      
    } catch (error) {
      console.error('快速测试失败:', error);
      throw error;
    }
  }

  /**
   * 运行压力测试
   */
  async runStressTest(): Promise<void> {
    console.log('=== X402协议压力测试 ===');
    
    try {
      // 启动监控
      this.monitor.startMonitoring(500);
      
      // 运行极限基准测试
      const stressBenchmarkConfig: any = {
        testName: 'X402协议极限压力测试',
        duration: 300000, // 5分钟
        concurrentUsers: 200,
        warmupTime: 60000, // 1分钟预热
        payloadSize: 16384, // 16KB
        iterations: 50000
      };
      
      const runner = new BenchmarkRunner(stressBenchmarkConfig);
      const stressResults = await runner.runBenchmarks();
      
      // 运行超高并发测试
      const stressConcurrentConfig: any = {
        name: '超高并发压力测试',
        concurrentUsers: 500,
        testDuration: 600000, // 10分钟
        rampUpTime: 120000, // 2分钟
        rampDownTime: 120000, // 2分钟
        paymentAmount: '50.0',
        currency: 'USDC',
        thinkTime: 50
      };
      
      const stressTester = new ConcurrentPaymentTester(stressConcurrentConfig);
      const stressConcurrentResult = await stressTester.runConcurrentTest();
      
      // 停止监控
      const metrics = this.monitor.stopMonitoring();
      
      // 生成压力测试报告
      const stressReport = this.reportGenerator.generateComprehensiveReport(
        'X402协议压力测试报告',
        stressResults,
        [stressConcurrentResult],
        this.monitor.getMetricsHistory(),
        [],
        this.options.environment!,
        '1.0.0'
      );
      
      const reportContent = this.reportGenerator.exportReport(stressReport);
      await this.saveReport('stress-test-report', reportContent, 'json');
      
      console.log('\n=== 压力测试完成 ===');
      console.log(`测试持续时间: ${(stressBenchmarkConfig.duration / 1000).toFixed(0)}秒`);
      console.log(`并发用户数: ${stressConcurrentConfig.concurrentUsers}`);
      console.log(`最终成功率: ${((1 - stressConcurrentResult.errorRate) * 100).toFixed(1)}%`);
      console.log(`峰值吞吐量: ${stressConcurrentResult.throughput.toFixed(1)} req/s`);
      console.log(`系统资源使用: CPU ${metrics.cpuUsage.toFixed(1)}%, 内存 ${(metrics.memoryUsage / 1024 / 1024).toFixed(1)}MB`);
      
    } catch (error) {
      console.error('压力测试失败:', error);
      throw error;
    }
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.monitor.stopMonitoring();
    this.optimizer.cleanup();
    console.log('性能测试资源已清理');
  }

  /**
   * 获取测试统计
   */
  getTestStats(): any {
    return {
      monitor: this.monitor.getMonitoringStats(),
      optimizer: this.optimizer.getOptimizationStats(),
      outputDir: this.outputDir,
      options: this.options
    };
  }
}

// 命令行接口
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];
  const options: TestRunOptions = {};

  // 解析命令行参数
  for (let i = 1; i < args.length; i += 2) {
    const key = args[i];
    const value = args[i + 1];
    
    switch (key) {
      case '--environment':
      case '-e':
        options.environment = value;
        break;
      case '--output-dir':
      case '-o':
        options.outputDir = value;
        break;
      case '--benchmark-index':
        options.benchmarkIndex = parseInt(value);
        break;
      case '--concurrent-test-index':
        options.concurrentTestIndex = parseInt(value);
        break;
      case '--test-suite':
        options.testSuiteName = value;
        break;
      case '--enable-logging':
        options.enableDetailedLogging = value === 'true';
        break;
      case '--enable-metrics':
        options.enableMetricsCollection = value === 'true';
        break;
      case '--enable-alerts':
        options.enableAlerting = value === 'true';
        break;
      case '--formats':
        options.reportFormats = value.split(',') as ('html' | 'json' | 'pdf')[];
        break;
    }
  }

  const runner = new X402PerformanceTestRunner(options);

  try {
    switch (command) {
      case 'full':
      case 'suite':
        await runner.runFullTestSuite();
        break;
        
      case 'quick':
      case 'fast':
        await runner.runQuickTest();
        break;
        
      case 'stress':
      case 'load':
        await runner.runStressTest();
        break;
        
      case 'benchmark':
        const benchmarkConfig = loadBenchmarkConfig(options.benchmarkIndex || 0);
        const benchmarkRunner = new BenchmarkRunner(benchmarkConfig);
        await benchmarkRunner.runBenchmarks();
        break;
        
      case 'concurrent':
        const concurrentConfig = loadConcurrentTestIndex(options.concurrentTestIndex || 0);
        const concurrentTester = new ConcurrentPaymentTester(concurrentConfig);
        await concurrentTester.runConcurrentTest();
        break;
        
      case 'stats':
        console.log(JSON.stringify(runner.getTestStats(), null, 2));
        break;
        
      case 'help':
      case '--help':
        printHelp();
        break;
        
      default:
        console.log('未知的命令:', command);
        printHelp();
        process.exit(1);
    }
  } catch (error) {
    console.error('执行失败:', error);
    process.exit(1);
  } finally {
    runner.cleanup();
  }
}

function loadConcurrentTestIndex(index: number): any {
  if (index >= CONCURRENT_TEST_CONFIGS.length) {
    throw new Error(`并发测试配置索引超出范围: ${index}`);
  }
  return CONCURRENT_TEST_CONFIGS[index];
}

function printHelp(): void {
  console.log(`
X402协议性能测试工具

用法:
  node performance-test-runner.js <命令> [选项]

命令:
  full, suite     运行完整性能测试套件
  quick, fast     运行快速性能测试
  stress, load    运行压力测试
  benchmark       运行基准测试
  concurrent      运行并发测试
  stats           显示测试统计信息
  help            显示帮助信息

选项:
  -e, --environment <env>     测试环境 (development, staging, production)
  -o, --output-dir <dir>      输出目录
  --benchmark-index <index>    基准测试配置索引
  --concurrent-test-index <index> 并发测试配置索引
  --test-suite <name>         测试套件名称
  --enable-logging <bool>     启用详细日志
  --enable-metrics <bool>     启用指标收集
  --enable-alerts <bool>      启用告警
  --formats <formats>         报告格式 (html,json,pdf)

示例:
  node performance-test-runner.js quick
  node performance-test-runner.js full -e staging -o ./test-reports
  node performance-test-runner.js stress --enable-metrics true
  node performance-test-runner.js benchmark --benchmark-index 1
`);
}

// 如果直接运行此脚本
if (require.main === module) {
  main().catch(console.error);
}

export { X402PerformanceTestRunner, main };
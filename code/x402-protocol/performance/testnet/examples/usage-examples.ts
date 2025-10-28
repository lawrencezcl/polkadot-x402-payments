/**
 * X402协议性能测试使用示例
 * 演示如何使用性能测试系统的各个组件
 */

import { BenchmarkRunner } from '../benchmarks/benchmark-runner';
import { ConcurrentPaymentTester } from '../concurrent-tests/concurrent-payment-tester';
import { PerformanceMonitor } from '../monitoring/performance-monitor';
import { NetworkOptimizer } from '../optimization/network-optimizer';
import { PerformanceReportGenerator } from '../reports/report-generator';
import {
  BENCHMARK_CONFIGS,
  CONCURRENT_TEST_CONFIGS,
  NETWORK_OPTIMIZATION_CONFIG,
  ALERT_CONFIGS,
  loadConfig
} from '../configs/benchmark-config';
import { loadCustomConfig } from '../configs/example-config';

/**
 * 示例1: 基础性能测试
 */
export async function basicPerformanceTest(): Promise<void> {
  console.log('=== 基础性能测试示例 ===');

  try {
    // 1. 创建基准测试运行器
    const benchmarkConfig = BENCHMARK_CONFIGS[0];
    const runner = new BenchmarkRunner(benchmarkConfig);

    // 2. 运行基准测试
    const benchmarkResults = await runner.runBenchmarks();

    // 3. 创建并发测试器
    const concurrentConfig = CONCURRENT_TEST_CONFIGS[0];
    const tester = new ConcurrentPaymentTester(concurrentConfig);

    // 4. 运行并发测试
    const concurrentResult = await tester.runConcurrentTest();

    // 5. 生成报告
    const reportGenerator = new PerformanceReportGenerator();
    const report = reportGenerator.generateBenchmarkReport(
      '基础性能测试',
      benchmarkResults
    );

    console.log('测试完成!');
    console.log(`基准测试结果: ${benchmarkResults.length} 项`);
    console.log(`并发测试成功率: ${((1 - concurrentResult.errorRate) * 100).toFixed(1)}%`);
    console.log(`总体评分: ${report.summary.overallScore.toFixed(1)}/100`);

  } catch (error) {
    console.error('基础性能测试失败:', error);
  }
}

/**
 * 示例2: 高级性能测试套件
 */
export async function advancedPerformanceTestSuite(): Promise<void> {
  console.log('=== 高级性能测试套件示例 ===');

  try {
    // 1. 初始化组件
    const monitor = new PerformanceMonitor();
    const optimizer = new NetworkOptimizer(NETWORK_OPTIMIZATION_CONFIG);
    const reportGenerator = new PerformanceReportGenerator();

    // 2. 配置告警
    ALERT_CONFIGS.forEach(config => {
      monitor.addAlert(config);
    });

    // 3. 启动监控
    monitor.startMonitoring(1000);

    // 4. 设置事件监听
    monitor.on('metrics', (metrics) => {
      if (metrics.cpuUsage > 80) {
        console.warn(`CPU使用率过高: ${metrics.cpuUsage.toFixed(1)}%`);
      }
    });

    monitor.on('alert', (alert) => {
      console.warn(`性能告警: ${alert.config.message}`);
    });

    // 5. 运行多个基准测试
    const allBenchmarkResults = [];
    for (let i = 0; i < BENCHMARK_CONFIGS.length; i++) {
      const config = BENCHMARK_CONFIGS[i];
      console.log(`运行基准测试 ${i + 1}/${BENCHMARK_CONFIGS.length}: ${config.testName}`);

      const runner = new BenchmarkRunner(config);
      const results = await runner.runBenchmarks();
      allBenchmarkResults.push(...results);
    }

    // 6. 运行多个并发测试
    const allConcurrentResults = [];
    for (let i = 0; i < CONCURRENT_TEST_CONFIGS.length; i++) {
      const config = CONCURRENT_TEST_CONFIGS[i];
      console.log(`运行并发测试 ${i + 1}/${CONCURRENT_TEST_CONFIGS.length}: ${config.name}`);

      const tester = new ConcurrentPaymentTester(config);
      const result = await tester.runConcurrentTest();
      allConcurrentResults.push(result);
    }

    // 7. 测试网络优化
    console.log('测试网络优化效果...');
    const optimizationResults = [];
    const testUrls = [
      'https://httpbin.org/json',
      'https://httpbin.org/delay/1',
      'https://httpbin.org/status/200'
    ];

    for (const url of testUrls) {
      try {
        const { response, metrics } = await optimizer.optimizeRequest(url);
        optimizationResults.push({
          url,
          success: true,
          metrics,
          responseSize: JSON.stringify(response).length
        });
      } catch (error) {
        optimizationResults.push({
          url,
          success: false,
          error: error.message
        });
      }
    }

    // 8. 收集性能指标
    const performanceMetrics = monitor.getMetricsHistory();

    // 9. 停止监控
    const finalMetrics = monitor.stopMonitoring();

    // 10. 生成综合报告
    const comprehensiveReport = reportGenerator.generateComprehensiveReport(
      'X402协议高级性能测试套件',
      allBenchmarkResults,
      allConcurrentResults,
      performanceMetrics,
      optimizationResults,
      'testnet',
      '1.0.0'
    );

    // 11. 输出结果
    console.log('\n=== 测试结果摘要 ===');
    console.log(`基准测试: ${allBenchmarkResults.length} 项`);
    console.log(`并发测试: ${allConcurrentResults.length} 项`);
    console.log(`优化测试: ${optimizationResults.length} 项`);
    console.log(`监控数据点: ${performanceMetrics.length} 个`);
    console.log(`总体评分: ${comprehensiveReport.summary.overallScore.toFixed(1)}/100`);
    console.log(`关键问题: ${comprehensiveReport.summary.criticalIssues.length} 个`);
    console.log(`优化建议: ${comprehensiveReport.summary.recommendations.length} 个`);

    // 12. 保存报告
    const jsonReport = reportGenerator.exportReport(comprehensiveReport);
    console.log('\n报告已生成，可用于进一步分析');

  } catch (error) {
    console.error('高级性能测试套件失败:', error);
  }
}

/**
 * 示例3: 实时监控演示
 */
export async function realTimeMonitoringDemo(): Promise<void> {
  console.log('=== 实时监控演示 ===');

  try {
    const monitor = new PerformanceMonitor();

    // 添加自定义告警
    monitor.addAlert({
      metric: 'cpuUsage',
      threshold: 50,
      operator: 'gt',
      duration: 5000,
      severity: 'low',
      message: 'CPU使用率超过50%'
    });

    // 启动监控
    monitor.startMonitoring(500); // 每500ms采样

    // 模拟一些负载
    console.log('启动模拟负载...');
    const loadSimulation = setInterval(() => {
      // 模拟CPU密集型操作
      const start = Date.now();
      while (Date.now() - start < 100) {
        Math.random() * Math.random();
      }
    }, 1000);

    // 监听指标更新
    let metricsCount = 0;
    monitor.on('metrics', (metrics) => {
      metricsCount++;
      console.log(
        `指标 ${metricsCount}: CPU=${metrics.cpuUsage.toFixed(1)}% | ` +
        `内存=${(metrics.memoryUsage / 1024 / 1024).toFixed(1)}MB | ` +
        `响应=${metrics.responseTime.toFixed(1)}ms | ` +
        `吞吐=${metrics.throughput.toFixed(1)}/s`
      );
    });

    // 监听告警
    monitor.on('alert', (alert) => {
      console.log(`🚨 告警: ${alert.config.message} (值: ${alert.currentValue})`);
    });

    monitor.on('alertResolved', (alert) => {
      const duration = alert.resolvedAt!.getTime() - alert.triggeredAt.getTime();
      console.log(`✅ 告警解决: ${alert.config.message} (持续: ${duration}ms)`);
    });

    // 运行30秒监控
    await new Promise(resolve => setTimeout(resolve, 30000));

    // 清理
    clearInterval(loadSimulation);
    const finalMetrics = monitor.stopMonitoring();

    console.log('\n=== 监控摘要 ===');
    const stats = monitor.getMonitoringStats();
    console.log(`监控时长: ${(stats.duration / 1000).toFixed(1)}秒`);
    console.log(`收集指标: ${stats.metricsCount} 个`);
    console.log(`触发告警: ${stats.alertsCount} 个`);
    console.log(`活跃告警: ${stats.activeAlertsCount} 个`);

  } catch (error) {
    console.error('实时监控演示失败:', error);
  }
}

/**
 * 示例4: 网络优化测试
 */
export async function networkOptimizationTest(): Promise<void> {
  console.log('=== 网络优化测试 ===');

  try {
    const optimizer = new NetworkOptimizer(NETWORK_OPTIMIZATION_CONFIG);

    // 测试不同的URL和场景
    const testScenarios = [
      {
        name: '快速响应API',
        url: 'https://httpbin.org/json',
        method: 'GET'
      },
      {
        name: '延迟响应API',
        url: 'https://httpbin.org/delay/2',
        method: 'GET'
      },
      {
        name: 'POST请求测试',
        url: 'https://httpbin.org/post',
        method: 'POST',
        data: { test: true, timestamp: Date.now() }
      },
      {
        name: '大响应测试',
        url: 'https://httpbin.org/base64/SFRUUCBpcyBhd2Vzb21l', // 生成大响应
        method: 'GET'
      }
    ];

    const results = [];

    for (const scenario of testScenarios) {
      console.log(`测试场景: ${scenario.name}`);
      
      try {
        const startTime = Date.now();
        const { response, metrics } = await optimizer.optimizeRequest(
          scenario.url,
          { method: scenario.method },
          scenario.data
        );
        const duration = Date.now() - startTime;

        results.push({
          scenario: scenario.name,
          success: true,
          duration,
          metrics,
          responseSize: JSON.stringify(response).length
        });

        console.log(`✅ 成功: ${duration}ms, 优化收益: ${metrics.optimizationGain.toFixed(1)}%`);

      } catch (error) {
        results.push({
          scenario: scenario.name,
          success: false,
          error: error.message
        });

        console.log(`❌ 失败: ${error.message}`);
      }
    }

    // 生成优化报告
    const optimizationReport = optimizer.generateOptimizationReport();
    console.log('\n=== 网络优化测试结果 ===');
    console.log(`测试场景: ${testScenarios.length}`);
    console.log(`成功场景: ${results.filter(r => r.success).length}`);
    console.log(`失败场景: ${results.filter(r => !r.success).length}`);

    // 显示优化统计
    const stats = optimizer.getOptimizationStats();
    console.log(`总请求数: ${stats.totalRequests}`);
    console.log(`缓存命中率: ${(stats.cacheHitRate * 100).toFixed(1)}%`);
    console.log(`平均延迟: ${stats.averageLatency.toFixed(1)}ms`);
    console.log(`平均吞吐量: ${stats.throughput.toFixed(1)}/s`);
    console.log(`错误率: ${(stats.errorRate * 100).toFixed(2)}%`);

  } catch (error) {
    console.error('网络优化测试失败:', error);
  }
}

/**
 * 示例5: 自定义配置测试
 */
export async function customConfigTest(): Promise<void> {
  console.log('=== 自定义配置测试 ===');

  try {
    // 加载自定义配置
    const customBenchmarkConfig = loadCustomConfig('benchmark');
    const customConcurrentConfig = loadCustomConfig('concurrent');
    const customOptimizationConfig = loadCustomConfig('optimization');

    console.log('使用自定义配置运行测试...');

    // 运行自定义基准测试
    const runner = new BenchmarkRunner(customBenchmarkConfig);
    const benchmarkResults = await runner.runBenchmarks();

    // 运行自定义并发测试
    const tester = new ConcurrentPaymentTester(customConcurrentConfig);
    const concurrentResult = await tester.runConcurrentTest();

    // 使用自定义优化配置
    const optimizer = new NetworkOptimizer(customOptimizationConfig);
    const { metrics } = await optimizer.optimizeRequest('https://httpbin.org/json');

    console.log('\n=== 自定义配置测试结果 ===');
    console.log(`基准测试: ${benchmarkResults.length} 项结果`);
    console.log(`并发测试成功率: ${((1 - concurrentResult.errorRate) * 100).toFixed(1)}%`);
    console.log(`网络优化收益: ${metrics.optimizationGain.toFixed(1)}%`);

  } catch (error) {
    console.error('自定义配置测试失败:', error);
  }
}

/**
 * 示例6: 完整测试流程演示
 */
export async function fullTestWorkflowDemo(): Promise<void> {
  console.log('=== 完整测试流程演示 ===');

  try {
    // 1. 环境准备
    const environment = loadConfig('development');
    console.log(`测试环境: ${environment.name}`);
    console.log(`基础URL: ${environment.baseUrl}`);

    // 2. 初始化组件
    const monitor = new PerformanceMonitor();
    const optimizer = new NetworkOptimizer(NETWORK_OPTIMIZATION_CONFIG);
    const reportGenerator = new PerformanceReportGenerator();

    // 3. 启动监控
    monitor.startMonitoring(1000);

    // 4. 执行测试序列
    const testSequence = [
      { name: '基准测试', action: () => runBenchmarkSequence() },
      { name: '并发测试', action: () => runConcurrentSequence() },
      { name: '优化测试', action: () => runOptimizationSequence() }
    ];

    const allResults = {
      benchmark: [],
      concurrent: [],
      optimization: [],
      performanceMetrics: []
    };

    for (const step of testSequence) {
      console.log(`\n--- ${step.name} ---`);
      const results = await step.action();
      Object.assign(allResults, results);
    }

    // 5. 收集最终指标
    allResults.performanceMetrics = monitor.getMetricsHistory();

    // 6. 停止监控
    monitor.stopMonitoring();

    // 7. 生成最终报告
    const finalReport = reportGenerator.generateComprehensiveReport(
      'X402协议完整测试流程演示',
      allResults.benchmark,
      allResults.concurrent,
      allResults.performanceMetrics,
      allResults.optimization,
      environment.name,
      '1.0.0'
    );

    // 8. 输出总结
    console.log('\n=== 完整测试流程总结 ===');
    console.log(`测试环境: ${environment.name}`);
    console.log(`基准测试: ${allResults.benchmark.length} 项`);
    console.log(`并发测试: ${allResults.concurrent.length} 项`);
    console.log(`优化测试: ${allResults.optimization.length} 项`);
    console.log(`监控数据: ${allResults.performanceMetrics.length} 个数据点`);
    console.log(`总体评分: ${finalReport.summary.overallScore.toFixed(1)}/100`);
    console.log(`关键问题: ${finalReport.summary.criticalIssues.length} 个`);
    console.log(`优化建议: ${finalReport.summary.recommendations.length} 个`);

    // 9. 显示性能趋势
    if (allResults.performanceMetrics.length > 10) {
      const recent = allResults.performanceMetrics.slice(-10);
      const avgCpu = recent.reduce((sum, m) => sum + m.cpuUsage, 0) / recent.length;
      const avgMemory = recent.reduce((sum, m) => sum + m.memoryUsage, 0) / recent.length / 1024 / 1024;
      const avgResponse = recent.reduce((sum, m) => sum + m.responseTime, 0) / recent.length;

      console.log('\n=== 性能趋势 (最近10个数据点) ===');
      console.log(`平均CPU使用率: ${avgCpu.toFixed(1)}%`);
      console.log(`平均内存使用: ${avgMemory.toFixed(1)}MB`);
      console.log(`平均响应时间: ${avgResponse.toFixed(1)}ms`);
    }

  } catch (error) {
    console.error('完整测试流程演示失败:', error);
  }
}

// 辅助函数
async function runBenchmarkSequence(): Promise<{ benchmark: any[] }> {
  const results = [];
  for (let i = 0; i < 2; i++) { // 只运行前2个基准测试
    const config = BENCHMARK_CONFIGS[i];
    const runner = new BenchmarkRunner(config);
    const testResults = await runner.runBenchmarks();
    results.push(...testResults);
  }
  return { benchmark: results };
}

async function runConcurrentSequence(): Promise<{ concurrent: any[] }> {
  const results = [];
  for (let i = 0; i < 2; i++) { // 只运行前2个并发测试
    const config = CONCURRENT_TEST_CONFIGS[i];
    const tester = new ConcurrentPaymentTester(config);
    const result = await tester.runConcurrentTest();
    results.push(result);
  }
  return { concurrent: results };
}

async function runOptimizationSequence(): Promise<{ optimization: any[] }> {
  const optimizer = new NetworkOptimizer(NETWORK_OPTIMIZATION_CONFIG);
  const results = [];

  const testUrls = ['https://httpbin.org/json', 'https://httpbin.org/delay/1'];
  for (const url of testUrls) {
    try {
      const { metrics } = await optimizer.optimizeRequest(url);
      results.push({ url, success: true, metrics });
    } catch (error) {
      results.push({ url, success: false, error: error.message });
    }
  }

  return { optimization: results };
}

// 主函数 - 运行所有示例
export async function runAllExamples(): Promise<void> {
  console.log('X402协议性能测试系统 - 使用示例\n');

  const examples = [
    { name: '基础性能测试', func: basicPerformanceTest },
    { name: '高级性能测试套件', func: advancedPerformanceTestSuite },
    { name: '实时监控演示', func: realTimeMonitoringDemo },
    { name: '网络优化测试', func: networkOptimizationTest },
    { name: '自定义配置测试', func: customConfigTest },
    { name: '完整测试流程演示', func: fullTestWorkflowDemo }
  ];

  for (let i = 0; i < examples.length; i++) {
    const example = examples[i];
    console.log(`\n${'='.repeat(50)}`);
    console.log(`示例 ${i + 1}/${examples.length}: ${example.name}`);
    console.log('='.repeat(50));

    try {
      await example.func();
      console.log(`✅ ${example.name} 完成`);
    } catch (error) {
      console.error(`❌ ${example.name} 失败:`, error);
    }

    // 示例间隔
    if (i < examples.length - 1) {
      console.log('\n等待5秒后运行下一个示例...');
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  console.log('\n' + '='.repeat(50));
  console.log('所有示例运行完成！');
  console.log('='.repeat(50));
}

// 如果直接运行此文件
if (require.main === module) {
  runAllExamples().catch(console.error);
}
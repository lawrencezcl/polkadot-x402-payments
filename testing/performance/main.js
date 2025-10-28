#!/usr/bin/env node

/**
 * X402支付系统性能测试主入口
 * 整合所有性能测试工具和报告生成
 */

const path = require('path');
const fs = require('fs');

// 导入测试套件
const EnhancedPerformanceTestSuite = require('./tests/performance-test-suite.js');
const PerformanceMonitor = require('./tools/performance-monitor.js');
const PerformanceReportGenerator = require('./tools/report-generator.js');

class PerformanceTestRunner {
  constructor() {
    this.configPath = path.join(__dirname, '../configs/performance-config.json');
    this.outputDir = path.join(__dirname, '../reports');
    this.startTime = null;
    
    // 确保输出目录存在
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  // 运行完整性能测试
  async runFullTestSuite(options = {}) {
    this.startTime = Date.now();
    
    console.log('🚀 X402支付系统性能测试开始');
    console.log('='.repeat(60));
    console.log(`📅 开始时间: ${new Date().toLocaleString('zh-CN')}`);
    console.log(`📁 报告目录: ${this.outputDir}`);
    console.log('='.repeat(60));
    
    try {
      // 1. 初始化测试套件
      const testSuite = new EnhancedPerformanceTestSuite();
      
      // 2. 运行性能测试
      console.log('\n🔍 第一阶段: 执行性能测试');
      const testResults = await testSuite.runAllTests();
      
      // 3. 保存原始测试结果
      const resultsFile = this.saveTestResults(testResults);
      console.log(`💾 测试结果已保存: ${resultsFile}`);
      
      // 4. 生成报告
      console.log('\n📊 第二阶段: 生成测试报告');
      const reportGenerator = new PerformanceReportGenerator();
      const reports = await reportGenerator.generateCompleteReport(testResults);
      
      // 5. 如果启用监控，启动实时监控
      if (options.monitor) {
        console.log('\n📈 第三阶段: 启动性能监控');
        await this.runPerformanceMonitor();
      }
      
      // 6. 显示测试总结
      this.displayTestSummary(testResults, reports);
      
      console.log('\n🎉 性能测试流程完成!');
      console.log(`⏱️ 总耗时: ${((Date.now() - this.startTime) / 1000).toFixed(2)}秒`);
      
      return {
        success: true,
        results: testResults,
        reports,
        duration: (Date.now() - this.startTime) / 1000
      };
      
    } catch (error) {
      console.error('\n❌ 性能测试失败:', error);
      return {
        success: false,
        error: error.message,
        duration: (Date.now() - this.startTime) / 1000
      };
    }
  }

  // 运行快速测试
  async runQuickTest() {
    console.log('⚡ 运行快速性能测试...');
    
    const testSuite = new EnhancedPerformanceTestSuite();
    
    // 只运行轻负载测试和基础功能测试
    try {
      await testSuite.runLoadTests();
      const results = testSuite.generateReport();
      
      // 保存结果
      const resultsFile = this.saveTestResults(results);
      console.log(`✅ 快速测试完成，结果保存至: ${resultsFile}`);
      
      return results;
      
    } catch (error) {
      console.error('❌ 快速测试失败:', error);
      throw error;
    }
  }

  // 运行监控模式
  async runPerformanceMonitor(duration = 300) {
    console.log(`🔍 启动性能监控 (持续${duration}秒)...`);
    
    const monitor = new PerformanceMonitor(this.configPath);
    
    // 启动监控
    await monitor.start();
    
    // 等待指定时间
    await new Promise(resolve => setTimeout(resolve, duration * 1000));
    
    // 停止监控
    monitor.stop();
    
    console.log('✅ 性能监控完成');
  }

  // 保存测试结果
  saveTestResults(results) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `test_results_${timestamp}.json`;
    const filepath = path.join(this.outputDir, filename);
    
    const fullResults = {
      metadata: {
        timestamp: new Date().toISOString(),
        duration: this.startTime ? (Date.now() - this.startTime) / 1000 : 0,
        version: '2.0',
        environment: 'Production'
      },
      results
    };
    
    fs.writeFileSync(filepath, JSON.stringify(fullResults, null, 2));
    return filepath;
  }

  // 显示测试总结
  displayTestSummary(testResults, reports) {
    console.log('\n📋 性能测试总结');
    console.log('='.repeat(60));
    
    // 总体统计
    const summary = testResults.summary;
    console.log(`📊 总体评分: ${summary.overallScore}/100`);
    console.log(`✅ 测试成功率: ${summary.successRate}`);
    console.log(`📈 总测试数: ${summary.totalTests}`);
    console.log(`🔢 通过测试: ${summary.successfulTests}`);
    console.log(`❌ 失败测试: ${summary.failedTests}`);
    
    // 分类统计
    console.log('\n📂 测试分类统计:');
    Object.entries(summary.categories).forEach(([category, count]) => {
      console.log(`   ${category}: ${count}个测试`);
    });
    
    // 关键指标
    console.log('\n🎯 关键性能指标:');
    const loadTests = testResults.results.loadTests;
    if (loadTests) {
      const heavyTest = Object.values(loadTests).find(test => 
        test.testData?.merchantId?.includes('test_merchant_003')
      );
      if (heavyTest) {
        console.log(`   平均响应时间: ${heavyTest.latency?.average || 'N/A'}ms`);
        console.log(`   峰值吞吐量: ${heavyTest.throughput?.average || 'N/A'} req/sec`);
        console.log(`   P95延迟: ${heavyTest.latency?.p95 || 'N/A'}ms`);
      }
    }
    
    // 生成的文件
    console.log('\n📁 生成的文件:');
    if (reports.reports) {
      Object.entries(reports.reports).forEach(([type, path]) => {
        if (path) {
          console.log(`   ${type.toUpperCase()}: ${path}`);
        }
      });
    }
    
    console.log('='.repeat(60));
  }

  // 生成基准测试
  async generateBenchmark() {
    console.log('📏 生成性能基准测试...');
    
    const benchmarkResults = {
      timestamp: new Date().toISOString(),
      baseline: {},
      thresholds: {}
    };
    
    try {
      // 运行基准测试
      const testSuite = new EnhancedPerformanceTestSuite();
      const results = await testSuite.runLoadTests();
      
      // 提取基准值
      const loadTests = results.loadTests;
      if (loadTests) {
        Object.entries(loadTests).forEach(([name, result]) => {
          benchmarkResults.baseline[name] = {
            responseTime: result.latency?.average || 0,
            throughput: result.throughput?.average || 0,
            p95: result.latency?.p95 || 0,
            errorRate: result.requests?.errors && result.requests?.total ? 
              (result.requests.errors / result.requests.total) * 100 : 0
          };
        });
      }
      
      // 设置阈值
      benchmarkResults.thresholds = {
        responseTime: { warning: 500, critical: 1000 },
        throughput: { warning: 100, critical: 50 },
        errorRate: { warning: 1, critical: 5 }
      };
      
      // 保存基准
      const benchmarkFile = path.join(this.outputDir, 'performance_baseline.json');
      fs.writeFileSync(benchmarkFile, JSON.stringify(benchmarkResults, null, 2));
      
      console.log(`✅ 基准测试完成，保存至: ${benchmarkFile}`);
      return benchmarkResults;
      
    } catch (error) {
      console.error('❌ 基准测试失败:', error);
      throw error;
    }
  }

  // 比较基准测试
  compareWithBaseline(currentResults) {
    console.log('📏 比较当前结果与基准...');
    
    const baselineFile = path.join(this.outputDir, 'performance_baseline.json');
    if (!fs.existsSync(baselineFile)) {
      console.log('⚠️ 未找到基准文件，请先运行基准测试');
      return null;
    }
    
    const baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
    const comparison = {
      timestamp: new Date().toISOString(),
      baseline: baseline.baseline,
      current: {},
      deviations: {}
    };
    
    // 比较负载测试结果
    const currentLoadTests = currentResults.results?.loadTests || {};
    Object.entries(currentLoadTests).forEach(([name, result]) => {
      const current = {
        responseTime: result.latency?.average || 0,
        throughput: result.throughput?.average || 0,
        p95: result.latency?.p95 || 0,
        errorRate: result.requests?.errors && result.requests?.total ? 
          (result.requests.errors / result.requests.total) * 100 : 0
      };
      
      comparison.current[name] = current;
      
      // 计算偏差
      const baselineTest = baseline.baseline[name];
      if (baselineTest) {
        comparison.deviations[name] = {
          responseTime: ((current.responseTime - baselineTest.responseTime) / baselineTest.responseTime * 100).toFixed(2) + '%',
          throughput: ((current.throughput - baselineTest.throughput) / baselineTest.throughput * 100).toFixed(2) + '%',
          p95: ((current.p95 - baselineTest.p95) / baselineTest.p95 * 100).toFixed(2) + '%',
          errorRate: (current.errorRate - baselineTest.errorRate).toFixed(2) + '%'
        };
      }
    });
    
    // 保存比较结果
    const comparisonFile = path.join(this.outputDir, 'baseline_comparison.json');
    fs.writeFileSync(comparisonFile, JSON.stringify(comparison, null, 2));
    
    console.log(`✅ 基准比较完成，保存至: ${comparisonFile}`);
    return comparison;
  }
}

// 命令行接口
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0];
  const runner = new PerformanceTestRunner();
  
  async function main() {
    try {
      switch (command) {
        case 'full':
          await runner.runFullTestSuite({ monitor: args.includes('--monitor') });
          break;
          
        case 'quick':
          await runner.runQuickTest();
          break;
          
        case 'monitor':
          const duration = parseInt(args[1]) || 300;
          await runner.runPerformanceMonitor(duration);
          break;
          
        case 'benchmark':
          await runner.generateBenchmark();
          break;
          
        case 'compare':
          const resultsFile = args[1];
          if (!resultsFile) {
            console.log('用法: node main.js compare <results-file>');
            process.exit(1);
          }
          const results = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
          await runner.compareWithBaseline(results);
          break;
          
        default:
          console.log(`
X402支付系统性能测试工具

用法: node main.js <command> [options]

命令:
  full [options]     运行完整性能测试套件
  quick              运行快速性能测试
  monitor [duration] 启动性能监控 (默认300秒)
  benchmark          生成性能基准测试
  compare <file>     与基准测试比较

选项:
  --monitor          在完整测试中启用监控

示例:
  node main.js full --monitor
  node main.js quick
  node main.js monitor 600
  node main.js benchmark
  node main.js compare reports/test_results_2024-01-01.json
          `);
          process.exit(0);
      }
    } catch (error) {
      console.error('❌ 执行失败:', error);
      process.exit(1);
    }
  }
  
  main();
}

module.exports = PerformanceTestRunner;
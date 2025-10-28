/**
 * 跨链支付测试运行器
 * 统一运行所有跨链支付功能测试
 */

const XCMMessageTest = require('./xcm/xcm-message-test');
const AssetTransferIntegrityTest = require('./asset-transfer/asset-integrity-test');
const CrossChainRoutingTest = require('./routing/routing-test');
const CrossChainMonitoringTest = require('./monitoring/monitoring-test');
const CrossChainPerformanceTest = require('./performance/performance-test');
const { TestReporter } = require('./index');

class CrossChainTestRunner {
  constructor() {
    this.testSuites = [];
    this.reporter = new TestReporter();
    this.globalResults = [];
  }

  /**
   * 初始化测试套件
   */
  initializeTestSuites() {
    this.testSuites = [
      {
        name: 'XCM跨链消息传递测试',
        class: XCMMessageTest,
        description: '测试XCM协议的消息传递功能'
      },
      {
        name: '跨链资产转移完整性验证测试',
        class: AssetTransferIntegrityTest,
        description: '测试资产在跨链转移过程中的完整性保证'
      },
      {
        name: '跨链支付路由和负载均衡测试',
        class: CrossChainRoutingTest,
        description: '测试跨链支付的路由选择和负载均衡功能'
      },
      {
        name: '跨链交易监控和告警测试',
        class: CrossChainMonitoringTest,
        description: '测试跨链交易的实时监控和告警功能'
      },
      {
        name: '跨链支付性能基准测试',
        class: CrossChainPerformanceTest,
        description: '测试跨链支付系统的性能指标和基准'
      }
    ];
  }

  /**
   * 运行所有测试
   */
  async runAllTests(options = {}) {
    const {
      testSuites = 'all',
      parallel = false,
      generateReport = true,
      saveResults = true
    } = options;

    console.log('🚀 跨链支付功能测试开始...\n');
    console.log('=' .repeat(80));
    
    const startTime = Date.now();
    
    try {
      this.initializeTestSuites();
      
      // 选择要运行的测试套件
      const suitesToRun = this.selectTestSuites(testSuites);
      
      if (parallel) {
        await this.runTestsInParallel(suitesToRun);
      } else {
        await this.runTestsSequentially(suitesToRun);
      }
      
      const endTime = Date.now();
      const totalDuration = endTime - startTime;
      
      console.log('\n' + '='.repeat(80));
      console.log('🎉 所有测试完成!');
      console.log(`总耗时: ${(totalDuration / 1000).toFixed(2)} 秒`);
      
      // 生成综合报告
      if (generateReport) {
        await this.generateComprehensiveReport();
      }
      
      // 保存结果
      if (saveResults) {
        await this.saveTestResults();
      }
      
      this.printFinalSummary();
      
    } catch (error) {
      console.error('❌ 测试运行失败:', error.message);
      throw error;
    }
  }

  /**
   * 选择测试套件
   */
  selectTestSuites(testSuites) {
    if (testSuites === 'all') {
      return this.testSuites;
    }
    
    if (Array.isArray(testSuites)) {
      return this.testSuites.filter(suite => testSuites.includes(suite.name));
    }
    
    if (typeof testSuites === 'string') {
      return this.testSuites.filter(suite => 
        suite.name.toLowerCase().includes(testSuites.toLowerCase())
      );
    }
    
    return this.testSuites;
  }

  /**
   * 顺序运行测试
   */
  async runTestsSequentially(suitesToRun) {
    for (const suite of suitesToRun) {
      console.log(`\n📋 运行测试套件: ${suite.name}`);
      console.log(`   描述: ${suite.description}`);
      console.log('-'.repeat(60));
      
      try {
        const testInstance = new suite.class();
        await testInstance.runAllTests();
        
        const results = testInstance.getResults();
        this.globalResults.push(results);
        
        console.log(`✅ ${suite.name} 完成`);
        
      } catch (error) {
        console.error(`❌ ${suite.name} 失败:`, error.message);
        this.globalResults.push({
          testSuite: suite.name,
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
      
      console.log('-'.repeat(60));
    }
  }

  /**
   * 并行运行测试
   */
  async runTestsInParallel(suitesToRun) {
    console.log(`\n🔄 并行运行 ${suitesToRun.length} 个测试套件...`);
    
    const promises = suitesToRun.map(async (suite) => {
      console.log(`🚀 启动测试: ${suite.name}`);
      
      try {
        const testInstance = new suite.class();
        await testInstance.runAllTests();
        
        const results = testInstance.getResults();
        console.log(`✅ ${suite.name} 完成`);
        return results;
        
      } catch (error) {
        console.error(`❌ ${suite.name} 失败:`, error.message);
        return {
          testSuite: suite.name,
          error: error.message,
          timestamp: new Date().toISOString()
        };
      }
    });
    
    const results = await Promise.allSettled(promises);
    
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        this.globalResults.push(result.value);
      } else {
        this.globalResults.push({
          testSuite: suitesToRun[index].name,
          error: result.reason.message,
          timestamp: new Date().toISOString()
        });
      }
    });
  }

  /**
   * 运行单个测试套件
   */
  async runSingleTest(suiteName) {
    console.log(`🎯 运行单个测试套件: ${suiteName}`);
    
    const suite = this.testSuites.find(s => s.name === suiteName);
    if (!suite) {
      throw new Error(`未找到测试套件: ${suiteName}`);
    }
    
    try {
      const testInstance = new suite.class();
      await testInstance.runAllTests();
      
      const results = testInstance.getResults();
      this.globalResults.push(results);
      
      console.log(`✅ ${suiteName} 完成`);
      return results;
      
    } catch (error) {
      console.error(`❌ ${suiteName} 失败:`, error.message);
      throw error;
    }
  }

  /**
   * 生成综合报告
   */
  async generateComprehensiveReport() {
    console.log('\n📊 生成综合测试报告...');
    
    const report = {
      title: '跨链支付功能测试综合报告',
      timestamp: new Date().toISOString(),
      summary: this.generateSummary(),
      testSuites: this.globalResults,
      recommendations: this.generateRecommendations(),
      nextSteps: this.generateNextSteps()
    };
    
    // 保存报告到文件
    const reportPath = './reports/cross-chain-test-report.json';
    const fs = require('fs');
    const path = require('path');
    
    // 确保目录存在
    const dir = path.dirname(reportPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`✅ 综合报告已保存到: ${reportPath}`);
    
    return report;
  }

  /**
   * 生成摘要
   */
  generateSummary() {
    let totalTests = 0;
    let passedTests = 0;
    let failedTests = 0;
    let totalDuration = 0;
    
    this.globalResults.forEach(result => {
      if (result.results) {
        totalTests += result.results.length;
        passedTests += result.results.filter(r => r.status === 'passed').length;
        failedTests += result.results.filter(r => r.status === 'failed').length;
        totalDuration += result.results.reduce((sum, r) => sum + r.duration, 0);
      }
    });
    
    const passRate = totalTests > 0 ? (passedTests / totalTests * 100).toFixed(2) : 0;
    
    return {
      totalTestSuites: this.globalResults.length,
      totalTests,
      passedTests,
      failedTests,
      passRate: `${passRate}%`,
      totalDuration: `${(totalDuration / 1000).toFixed(2)} 秒`,
      averageTestDuration: totalTests > 0 ? `${(totalDuration / totalTests).toFixed(2)} 毫秒` : '0 毫秒'
    };
  }

  /**
   * 生成建议
   */
  generateRecommendations() {
    const recommendations = [];
    
    // 分析失败率
    const failedResults = this.globalResults.filter(r => 
      r.results && r.results.some(result => result.status === 'failed')
    );
    
    if (failedResults.length > 0) {
      recommendations.push({
        category: '测试失败',
        priority: 'high',
        description: `有 ${failedResults.length} 个测试套件存在失败用例，需要优先处理`,
        actionItems: failedResults.map(r => `- 检查 ${r.testSuite} 的失败用例`)
      });
    }
    
    // 分析性能问题
    const performanceResults = this.globalResults.find(r => 
      r.testSuite && r.testSuite.includes('性能')
    );
    
    if (performanceResults && performanceResults.results) {
      const slowTests = performanceResults.results.filter(r => 
        r.duration && r.duration > 10000
      );
      
      if (slowTests.length > 0) {
        recommendations.push({
          category: '性能优化',
          priority: 'medium',
          description: `发现 ${slowTests.length} 个测试执行时间较长，可能存在性能瓶颈`,
          actionItems: slowTests.map(r => `- 优化 ${r.testName} 的执行效率`)
        });
      }
    }
    
    // 监控和告警建议
    const monitoringResults = this.globalResults.find(r => 
      r.testSuite && r.testSuite.includes('监控')
    );
    
    if (monitoringResults && monitoringResults.alerts && monitoringResults.alerts.length > 0) {
      recommendations.push({
        category: '监控告警',
        priority: 'medium',
        description: `监控测试产生了 ${monitoringResults.alerts.length} 个告警，建议检查系统状态`,
        actionItems: ['- 检查告警规则配置', '- 验证监控数据准确性']
      });
    }
    
    return recommendations;
  }

  /**
   * 生成后续步骤
   */
  generateNextSteps() {
    return [
      {
        phase: '立即执行',
        tasks: [
          '修复失败的测试用例',
          '分析性能瓶颈并优化',
          '验证监控告警的准确性'
        ]
      },
      {
        phase: '短期优化',
        tasks: [
          '增强测试覆盖率',
          '优化测试执行效率',
          '完善测试文档'
        ]
      },
      {
        phase: '长期规划',
        tasks: [
          '建立自动化测试流水线',
          '实施持续性能监控',
          '扩展跨链测试场景'
        ]
      }
    ];
  }

  /**
   * 保存测试结果
   */
  async saveTestResults() {
    const fs = require('fs');
    const path = require('path');
    
    const resultsPath = './reports/test-results.json';
    const dir = path.dirname(resultsPath);
    
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    const resultsData = {
      timestamp: new Date().toISOString(),
      results: this.globalResults,
      summary: this.generateSummary()
    };
    
    fs.writeFileSync(resultsPath, JSON.stringify(resultsData, null, 2));
    console.log(`✅ 测试结果已保存到: ${resultsPath}`);
  }

  /**
   * 打印最终摘要
   */
  printFinalSummary() {
    const summary = this.generateSummary();
    
    console.log('\n📋 最终测试摘要:');
    console.log(`测试套件总数: ${summary.totalTestSuites}`);
    console.log(`测试用例总数: ${summary.totalTests}`);
    console.log(`通过测试: ${summary.passedTests}`);
    console.log(`失败测试: ${summary.failedTests}`);
    console.log(`成功率: ${summary.passRate}`);
    console.log(`总执行时间: ${summary.totalDuration}`);
    console.log(`平均测试时间: ${summary.averageTestDuration}`);
    
    // 状态指示
    if (summary.failedTests === 0) {
      console.log('\n🎉 所有测试通过！跨链支付功能运行正常。');
    } else if (summary.failedTests < summary.totalTests * 0.1) {
      console.log('\n⚠️ 大部分测试通过，但存在少量失败用例需要处理。');
    } else {
      console.log('\n❌ 存在较多测试失败，需要优先处理系统问题。');
    }
  }

  /**
   * 获取测试结果
   */
  getResults() {
    return {
      timestamp: new Date().toISOString(),
      summary: this.generateSummary(),
      testSuites: this.globalResults,
      recommendations: this.generateRecommendations()
    };
  }
}

// 命令行接口
if (require.main === module) {
  const args = process.argv.slice(2);
  const runner = new CrossChainTestRunner();
  
  const options = {
    testSuites: 'all',
    parallel: false,
    generateReport: true,
    saveResults: true
  };
  
  // 解析命令行参数
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i];
    const value = args[i + 1];
    
    switch (key) {
      case '--suite':
        options.testSuites = value;
        break;
      case '--parallel':
        options.parallel = value === 'true';
        break;
      case '--no-report':
        options.generateReport = false;
        break;
      case '--no-save':
        options.saveResults = false;
        break;
    }
  }
  
  // 运行测试
  runner.runAllTests(options)
    .then(() => {
      console.log('\n✅ 测试运行完成');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ 测试运行失败:', error.message);
      process.exit(1);
    });
}

module.exports = CrossChainTestRunner;
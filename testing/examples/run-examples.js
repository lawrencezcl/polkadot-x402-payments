#!/usr/bin/env node

/**
 * X402支付系统测试运行示例
 * 演示如何运行各种测试类型
 */

const { spawn } = require('child_process');
const path = require('path');

class TestRunnerExample {
  constructor() {
    this.testingDir = path.join(__dirname, '..');
    this.testTypes = [
      'integration',
      'e2e', 
      'performance',
      'blockchain',
      'crosschain',
      'security'
    ];
  }

  async runExample() {
    console.log('🎯 X402支付系统测试运行示例'.bold.blue);
    console.log('=' .repeat(50));
    
    // 示例1: 运行单个测试类型
    console.log('\n📝 示例1: 运行集成测试');
    await this.runTest('integration');
    
    // 示例2: 运行多个测试类型
    console.log('\n📝 示例2: 运行单元测试和集成测试');
    await this.runTests(['unit', 'integration']);
    
    // 示例3: 运行性能测试
    console.log('\n📝 示例3: 运行性能测试');
    await this.runTest('performance');
    
    // 示例4: 运行安全测试
    console.log('\n📝 示例4: 运行安全测试');
    await this.runTest('security');
    
    // 示例5: 运行所有测试
    console.log('\n📝 示例5: 运行所有测试');
    await this.runAllTests();
    
    console.log('\n✅ 测试示例完成！');
  }

  async runTest(testType) {
    return new Promise((resolve, reject) => {
      const script = path.join(this.testingDir, 'scripts', 'run-tests.js');
      const child = spawn('node', [script, testType], {
        cwd: this.testingDir,
        stdio: 'inherit'
      });
      
      child.on('close', (code) => {
        if (code === 0) {
          console.log(`✅ ${testType} 测试完成`);
          resolve();
        } else {
          console.log(`❌ ${testType} 测试失败 (退出码: ${code})`);
          reject(new Error(`Test failed with code ${code}`));
        }
      });
      
      child.on('error', (error) => {
        console.log(`❌ 运行 ${testType} 测试时出错:`, error.message);
        reject(error);
      });
    });
  }

  async runTests(testTypes) {
    return new Promise((resolve, reject) => {
      const script = path.join(this.testingDir, 'scripts', 'run-tests.js');
      const child = spawn('node', [script, ...testTypes], {
        cwd: this.testingDir,
        stdio: 'inherit'
      });
      
      child.on('close', (code) => {
        if (code === 0) {
          console.log(`✅ ${testTypes.join(', ')} 测试完成`);
          resolve();
        } else {
          console.log(`❌ 测试失败 (退出码: ${code})`);
          reject(new Error(`Tests failed with code ${code}`));
        }
      });
    });
  }

  async runAllTests() {
    return new Promise((resolve, reject) => {
      const script = path.join(this.testingDir, 'scripts', 'run-tests.js');
      const child = spawn('node', [script], {
        cwd: this.testingDir,
        stdio: 'inherit'
      });
      
      child.on('close', (code) => {
        if (code === 0) {
          console.log('✅ 所有测试完成');
          resolve();
        } else {
          console.log(`❌ 测试失败 (退出码: ${code})`);
          reject(new Error(`All tests failed with code ${code}`));
        }
      });
    });
  }

  // 演示如何自定义测试配置
  async demonstrateCustomConfig() {
    console.log('\n🔧 自定义测试配置示例');
    console.log('------------------------');
    
    // 设置环境变量
    process.env.TEST_BASE_URL = 'https://uxrjvlxmj642.space.minimaxi.com';
    process.env.TEST_TIMEOUT = '60000';
    process.env.TEST_PARALLEL = 'true';
    
    console.log('✅ 环境变量已设置');
    console.log(`   TEST_BASE_URL: ${process.env.TEST_BASE_URL}`);
    console.log(`   TEST_TIMEOUT: ${process.env.TEST_TIMEOUT}`);
    console.log(`   TEST_PARALLEL: ${process.env.TEST_PARALLEL}`);
  }

  // 演示如何分析测试结果
  async demonstrateResultAnalysis() {
    console.log('\n📊 测试结果分析示例');
    console.log('--------------------');
    
    // 模拟测试结果
    const mockResults = {
      integration: { summary: { total: 50, passed: 48, failed: 2, successRate: '96.00%' } },
      e2e: { summary: { total: 25, passed: 23, failed: 2, successRate: '92.00%' } },
      performance: { summary: { total: 15, passed: 15, failed: 0, successRate: '100.00%' } },
      security: { summary: { total: 30, passed: 28, failed: 2, successRate: '93.33%' } }
    };
    
    // 分析结果
    const totalTests = Object.values(mockResults).reduce((sum, result) => 
      sum + result.summary.total, 0);
    const totalPassed = Object.values(mockResults).reduce((sum, result) => 
      sum + result.summary.passed, 0);
    const totalFailed = Object.values(mockResults).reduce((sum, result) => 
      sum + result.summary.failed, 0);
    
    console.log('📈 测试结果统计:');
    console.log(`   总测试数: ${totalTests}`);
    console.log(`   通过数: ${totalPassed}`);
    console.log(`   失败数: ${totalFailed}`);
    console.log(`   成功率: ${((totalPassed / totalTests) * 100).toFixed(2)}%`);
    
    // 找出需要改进的领域
    const lowPerformanceAreas = Object.entries(mockResults)
      .filter(([_, result]) => result.summary.failed > 0)
      .map(([testType, result]) => ({
        testType,
        failureRate: (result.summary.failed / result.summary.total * 100).toFixed(2)
      }));
    
    if (lowPerformanceAreas.length > 0) {
      console.log('\n⚠️ 需要改进的测试领域:');
      lowPerformanceAreas.forEach(area => {
        console.log(`   ${area.testType}: ${area.failureRate}% 失败率`);
      });
    }
  }

  // 演示如何生成自定义报告
  async demonstrateCustomReport() {
    console.log('\n📋 自定义报告生成示例');
    console.log('-----------------------');
    
    const report = {
      timestamp: new Date().toISOString(),
      testSuite: 'X402支付系统自定义测试报告',
      summary: {
        totalTests: 120,
        passedTests: 114,
        failedTests: 6,
        successRate: '95.00%',
        duration: '45分钟'
      },
      details: {
        criticalIssues: 0,
        highPriorityIssues: 2,
        mediumPriorityIssues: 3,
        lowPriorityIssues: 1
      },
      recommendations: [
        '修复2个高优先级安全问题',
        '优化3个性能瓶颈',
        '改进1个用户体验问题'
      ]
    };
    
    console.log('📊 报告内容:');
    console.log(JSON.stringify(report, null, 2));
    
    // 保存报告
    const fs = require('fs');
    const reportPath = path.join(this.testingDir, 'reports', 'custom-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    console.log(`\n✅ 自定义报告已保存: ${reportPath}`);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  const example = new TestRunnerExample();
  
  console.log('选择要运行的示例:');
  console.log('1. 完整示例 (运行所有测试)');
  console.log('2. 单个测试示例');
  console.log('3. 自定义配置示例');
  console.log('4. 结果分析示例');
  console.log('5. 自定义报告示例');
  
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  rl.question('请选择 (1-5): ', async (answer) => {
    try {
      switch (answer.trim()) {
        case '1':
          await example.runExample();
          break;
        case '2':
          await example.runTest('integration');
          break;
        case '3':
          await example.demonstrateCustomConfig();
          break;
        case '4':
          await example.demonstrateResultAnalysis();
          break;
        case '5':
          await example.demonstrateCustomReport();
          break;
        default:
          console.log('无效选择，运行完整示例');
          await example.runExample();
      }
    } catch (error) {
      console.error('示例运行失败:', error);
    } finally {
      rl.close();
    }
  });
}

module.exports = TestRunnerExample;
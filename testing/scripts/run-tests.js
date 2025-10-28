#!/usr/bin/env node

/**
 * X402支付系统 - 主测试运行器
 * 统一运行所有类型的测试并生成综合报告
 */

const fs = require('fs');
const path = require('path');
const colors = require('colors');

// 导入测试套件
const IntegrationTestSuite = require('./integration-tests/integration.test');
const E2ETestSuite = require('./e2e-tests/e2e.test');
const PerformanceTestSuite = require('./performance-tests/performance.test');
const BlockchainTestSuite = require('./blockchain-tests/blockchain.test');
const CrossChainTestSuite = require('./cross-chain-tests/cross-chain.test');
const SecurityTestSuite = require('./security-tests/security.test');

class TestRunner {
  constructor() {
    this.testSuites = {
      integration: IntegrationTestSuite,
      e2e: E2ETestSuite,
      performance: PerformanceTestSuite,
      blockchain: BlockchainTestSuite,
      crossChain: CrossChainTestSuite,
      security: SecurityTestSuite
    };
    
    this.results = {};
    this.startTime = Date.now();
    this.reportDir = path.join(__dirname, 'reports');
    
    // 确保报告目录存在
    if (!fs.existsSync(this.reportDir)) {
      fs.mkdirSync(this.reportDir, { recursive: true });
    }
  }

  async runAllTests() {
    console.log('🚀 X402支付系统 - 全面测试套件'.bold.blue);
    console.log('=' .repeat(60));
    console.log(`开始时间: ${new Date().toLocaleString('zh-CN')}`);
    console.log(`测试环境: ${process.env.TEST_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com'}`);
    console.log('=' .repeat(60));
    
    try {
      // 运行所有测试套件
      for (const [name, TestSuite] of Object.entries(this.testSuites)) {
        console.log(`\n🧪 开始运行 ${name.toUpperCase()} 测试套件...`.bold.yellow);
        console.log('-'.repeat(40));
        
        const testSuite = new TestSuite();
        const result = await testSuite.runAllTests();
        this.results[name] = result;
        
        console.log(`✅ ${name.toUpperCase()} 测试完成`.bold.green);
        console.log(`   成功率: ${result.summary.successRate}`);
        console.log(`   通过: ${result.summary.passed}/${result.summary.total}`);
        
        // 保存单独的报告
        await this.saveReport(name, result);
      }
      
      // 生成综合报告
      await this.generateComprehensiveReport();
      
    } catch (error) {
      console.error('❌ 测试执行失败:', error);
      process.exit(1);
    }
  }

  async runSpecificTests(testTypes) {
    console.log(`🎯 运行指定测试类型: ${testTypes.join(', ')}`.bold.blue);
    
    for (const testType of testTypes) {
      if (!this.testSuites[testType]) {
        console.error(`❌ 未知的测试类型: ${testType}`);
        continue;
      }
      
      console.log(`\n🧪 开始运行 ${testType.toUpperCase()} 测试...`.bold.yellow);
      
      const TestSuite = this.testSuites[testType];
      const testSuite = new TestSuite();
      const result = await testSuite.runAllTests();
      this.results[testType] = result;
      
      await this.saveReport(testType, result);
    }
    
    await this.generateComprehensiveReport();
  }

  async saveReport(testType, result) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${testType}-test-report-${timestamp}.json`;
    const filepath = path.join(this.reportDir, filename);
    
    const reportData = {
      testType,
      timestamp,
      result,
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        testUrl: process.env.TEST_BASE_URL
      }
    };
    
    fs.writeFileSync(filepath, JSON.stringify(reportData, null, 2));
    console.log(`📄 报告已保存: ${filename}`);
  }

  async generateComprehensiveReport() {
    const endTime = Date.now();
    const duration = Math.round((endTime - this.startTime) / 1000);
    
    // 计算总体统计
    const totalTests = Object.values(this.results).reduce((sum, result) => 
      sum + result.summary.total, 0);
    const totalPassed = Object.values(this.results).reduce((sum, result) => 
      sum + result.summary.passed, 0);
    const totalFailed = Object.values(this.results).reduce((sum, result) => 
      sum + result.summary.failed, 0);
    const overallSuccessRate = totalTests > 0 ? 
      ((totalPassed / totalTests) * 100).toFixed(2) + '%' : '0%';
    
    // 生成综合报告
    const comprehensiveReport = {
      summary: {
        testSuite: 'X402支付系统全面测试',
        startTime: new Date(this.startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        duration: `${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')}`,
        totalTests,
        totalPassed,
        totalFailed,
        overallSuccessRate,
        environment: {
          testUrl: process.env.TEST_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com',
          nodeVersion: process.version,
          platform: process.platform
        }
      },
      testResults: this.results,
      recommendations: this.generateRecommendations(),
      nextSteps: this.generateNextSteps()
    };
    
    // 保存综合报告
    const reportFilename = `comprehensive-test-report-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    const reportFilepath = path.join(this.reportDir, reportFilename);
    fs.writeFileSync(reportFilepath, JSON.stringify(comprehensiveReport, null, 2));
    
    // 生成Markdown报告
    await this.generateMarkdownReport(comprehensiveReport, reportFilepath.replace('.json', '.md'));
    
    // 显示测试摘要
    this.displayTestSummary(comprehensiveReport);
    
    return comprehensiveReport;
  }

  generateRecommendations() {
    const recommendations = [];
    
    // 基于测试结果生成建议
    Object.entries(this.results).forEach(([testType, result]) => {
      if (result.summary.failed > 0) {
        recommendations.push({
          category: testType,
          priority: 'High',
          issue: `${result.summary.failed} 个测试失败`,
          recommendation: `需要修复 ${testType} 测试中的 ${result.summary.failed} 个失败项`
        });
      }
    });
    
    // 通用建议
    recommendations.push(
      {
        category: 'General',
        priority: 'Medium',
        issue: '测试覆盖率',
        recommendation: '考虑增加更多的边界条件和异常情况测试'
      },
      {
        category: 'Performance',
        priority: 'Medium',
        issue: '性能监控',
        recommendation: '实施持续的性能监控和基准测试'
      },
      {
        category: 'Security',
        priority: 'High',
        issue: '安全审计',
        recommendation: '定期进行安全审计和渗透测试'
      },
      {
        category: 'Integration',
        priority: 'Medium',
        issue: '自动化测试',
        recommendation: '将测试集成到CI/CD流水线中'
      }
    );
    
    return recommendations;
  }

  generateNextSteps() {
    return [
      {
        step: 1,
        title: '修复失败的测试',
        description: '优先修复高优先级的失败测试项',
        timeline: '1-2天'
      },
      {
        step: 2,
        title: '性能优化',
        description: '基于性能测试结果进行系统优化',
        timeline: '3-5天'
      },
      {
        step: 3,
        title: '安全加固',
        description: '实施安全测试中发现的安全措施',
        timeline: '1周'
      },
      {
        step: 4,
        title: '测试自动化',
        description: '设置持续集成和自动化测试流程',
        timeline: '1-2周'
      },
      {
        step: 5,
        title: '监控部署',
        description: '部署生产环境监控和告警系统',
        timeline: '2-3天'
      }
    ];
  }

  async generateMarkdownReport(report, outputPath) {
    const markdown = `# X402支付系统测试报告

## 测试概览

- **测试时间**: ${report.summary.startTime} - ${report.summary.endTime}
- **总耗时**: ${report.summary.duration}
- **测试环境**: ${report.summary.environment.testUrl}
- **总测试数**: ${report.summary.totalTests}
- **通过数**: ${report.summary.totalPassed}
- **失败数**: ${report.summary.totalFailed}
- **成功率**: ${report.summary.overallSuccessRate}

## 测试结果详情

${Object.entries(report.testResults).map(([testType, result]) => `
### ${testType.toUpperCase()} 测试

- **总测试数**: ${result.summary.total}
- **通过数**: ${result.summary.passed}
- **失败数**: ${result.summary.failed}
- **成功率**: ${result.summary.successRate}

${result.summary.failed > 0 ? `
**失败的测试项**:
${this.getFailedTestDetails(result)}
` : ''}
`).join('')}

## 建议和下一步

### 优先建议

${report.recommendations.map(rec => `
- **[${rec.priority}] ${rec.category}**: ${rec.recommendation}
`).join('')}

### 下一步计划

${report.nextSteps.map(step => `
${step.step}. **${step.title}** (${step.timeline})
   ${step.description}
`).join('')}

## 技术细节

### 测试环境
- Node.js版本: ${report.summary.environment.nodeVersion}
- 操作系统: ${report.summary.environment.platform}
- 测试URL: ${report.summary.environment.testUrl}

### 测试覆盖范围
- ✅ 单元测试和集成测试
- ✅ 端到端测试和用户界面测试  
- ✅ 负载测试和压力测试
- ✅ 区块链集成测试
- ✅ 跨链功能测试
- ✅ 安全测试和渗透测试

---

*报告生成时间: ${new Date().toLocaleString('zh-CN')}*
`;

    fs.writeFileSync(outputPath, markdown, 'utf8');
    console.log(`📝 Markdown报告已生成: ${path.basename(outputPath)}`);
  }

  getFailedTestDetails(result) {
    if (result.details) {
      return Object.entries(result.details)
        .filter(([key, value]) => !value)
        .map(([key]) => `- ${key}`)
        .join('\n');
    }
    return '无详细信息';
  }

  displayTestSummary(report) {
    console.log('\n' + '='.repeat(60));
    console.log('📊 测试完成摘要'.bold.blue);
    console.log('='.repeat(60));
    
    console.log(`总测试数: ${report.summary.totalTests}`.cyan);
    console.log(`通过数: ${report.summary.totalPassed}`.green);
    console.log(`失败数: ${report.summary.totalFailed}`.red);
    console.log(`成功率: ${report.summary.overallSuccessRate}`.yellow);
    console.log(`总耗时: ${report.summary.duration}`.cyan);
    
    console.log('\n各测试套件结果:'.bold);
    Object.entries(report.testResults).forEach(([testType, result]) => {
      const status = result.summary.failed === 0 ? '✅' : '❌';
      console.log(`  ${status} ${testType.toUpperCase()}: ${result.summary.successRate} (${result.summary.passed}/${result.summary.total})`);
    });
    
    console.log('\n关键建议:'.bold);
    report.recommendations
      .filter(rec => rec.priority === 'High')
      .slice(0, 3)
      .forEach(rec => {
        console.log(`  🔥 ${rec.recommendation}`);
      });
    
    console.log('\n' + '='.repeat(60));
  }
}

// 命令行参数处理
async function main() {
  const args = process.argv.slice(2);
  const testRunner = new TestRunner();
  
  try {
    if (args.length === 0) {
      // 运行所有测试
      await testRunner.runAllTests();
    } else {
      // 运行指定测试
      const testTypes = args.filter(arg => 
        ['integration', 'e2e', 'performance', 'blockchain', 'crossChain', 'security'].includes(arg)
      );
      
      if (testTypes.length === 0) {
        console.error('❌ 请指定有效的测试类型: integration, e2e, performance, blockchain, crossChain, security');
        process.exit(1);
      }
      
      await testRunner.runSpecificTests(testTypes);
    }
    
    // 检查是否有失败的测试
    const hasFailures = Object.values(testRunner.results).some(result => 
      result.summary.failed > 0
    );
    
    process.exit(hasFailures ? 1 : 0);
    
  } catch (error) {
    console.error('❌ 测试执行失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main();
}

module.exports = TestRunner;
/**
 * X402支付系统 - 跨链功能综合测试主文件
 * 整合所有跨链测试模块并生成综合报告
 */

const XCMMessagingTest = require('./xcm/xcm-messaging.test');
const EthereumBridgeTest = require('./ethereum/ethereum-bridge.test');
const MultiChainRoutingTest = require('./multi-chain/multi-chain-routing.test');
const CrossChainAssetTransferTest = require('./asset-transfer/asset-transfer-validation.test');
const CrossChainSecurityReliabilityTest = require('./security/cross-chain-security-reliability.test');
const fs = require('fs');
const path = require('path');

class CrossChainTestSuite {
  constructor() {
    this.testSuites = {
      xcm: {
        name: 'XCM跨链消息传输测试',
        instance: new XCMMessagingTest(),
        weight: 0.2
      },
      ethereum: {
        name: '以太坊桥接功能测试',
        instance: new EthereumBridgeTest(),
        weight: 0.25
      },
      routing: {
        name: '多链路由和负载均衡测试',
        instance: new MultiChainRoutingTest(),
        weight: 0.2
      },
      transfer: {
        name: '跨链资产转移和验证测试',
        instance: new CrossChainAssetTransferTest(),
        weight: 0.25
      },
      security: {
        name: '跨链支付安全性和可靠性测试',
        instance: new CrossChainSecurityReliabilityTest(),
        weight: 0.1
      }
    };

    this.overallResults = {
      testSuites: {},
      overallScore: 0,
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      executionTime: 0,
      startTime: null,
      endTime: null
    };

    this.reportPath = path.join(__dirname, 'reports');
  }

  async setup() {
    console.log('🔧 设置跨链功能综合测试环境...');
    
    // 创建报告目录
    if (!fs.existsSync(this.reportPath)) {
      fs.mkdirSync(this.reportPath, { recursive: true });
    }
    
    console.log('✅ 跨链功能综合测试环境设置完成');
  }

  async teardown() {
    console.log('🧹 清理跨链功能综合测试环境...');
    console.log('✅ 跨链功能综合测试环境清理完成');
  }

  // 运行单个测试套件
  async runTestSuite(suiteKey, suiteInfo) {
    console.log(`\n${'='.repeat(80)}`);
    console.log(`🧪 运行测试套件: ${suiteInfo.name}`);
    console.log(`${'='.repeat(80)}`);
    
    const startTime = performance.now();
    
    try {
      const result = await suiteInfo.instance.runAllTests();
      const endTime = performance.now();
      const executionTime = endTime - startTime;
      
      // 保存单个测试套件报告
      const suiteReportPath = path.join(this.reportPath, `${suiteKey}_test_report.json`);
      fs.writeFileSync(suiteReportPath, JSON.stringify(result, null, 2));
      
      this.overallResults.testSuites[suiteKey] = {
        name: suiteInfo.name,
        result,
        executionTime,
        weight: suiteInfo.weight,
        score: this.calculateSuiteScore(result)
      };
      
      console.log(`✅ ${suiteInfo.name}完成`);
      console.log(`   执行时间: ${executionTime.toFixed(2)}ms`);
      console.log(`   测试结果: ${result.summary.passed}/${result.summary.total} 通过`);
      console.log(`   成功率: ${result.summary.successRate}`);
      console.log(`   套件评分: ${this.overallResults.testSuites[suiteKey].score}/100`);
      
      return this.overallResults.testSuites[suiteKey];
      
    } catch (error) {
      console.error(`❌ ${suiteInfo.name}执行失败:`, error.message);
      
      this.overallResults.testSuites[suiteKey] = {
        name: suiteInfo.name,
        error: error.message,
        executionTime: performance.now() - startTime,
        weight: suiteInfo.weight,
        score: 0
      };
      
      return this.overallResults.testSuites[suiteKey];
    }
  }

  // 计算测试套件评分
  calculateSuiteScore(result) {
    if (!result.summary) return 0;
    
    const successRate = parseFloat(result.summary.successRate.replace('%', ''));
    const testCount = result.summary.total;
    
    // 基础分数 = 成功率
    let score = successRate;
    
    // 测试数量奖励
    if (testCount >= 10) score += 5;
    if (testCount >= 20) score += 5;
    
    // 完美分数奖励
    if (successRate === 100) score += 10;
    
    return Math.min(score, 100);
  }

  // 计算总体评分
  calculateOverallScore() {
    let weightedScore = 0;
    let totalWeight = 0;
    
    for (const [suiteKey, suiteResult] of Object.entries(this.overallResults.testSuites)) {
      if (suiteResult.score !== undefined) {
        weightedScore += suiteResult.score * this.testSuites[suiteKey].weight;
        totalWeight += this.testSuites[suiteKey].weight;
      }
    }
    
    this.overallResults.overallScore = totalWeight > 0 ? weightedScore / totalWeight : 0;
    return this.overallResults.overallScore;
  }

  // 生成综合报告
  generateComprehensiveReport() {
    const report = {
      timestamp: new Date().toISOString(),
      testSuite: 'X402跨链支付功能综合测试',
      overallResults: this.overallResults,
      testSuites: this.testSuites,
      summary: {
        totalSuites: Object.keys(this.testSuites).length,
        executedSuites: Object.keys(this.overallResults.testSuites).length,
        overallScore: this.overallResults.overallScore.toFixed(2),
        totalTests: this.overallResults.totalTests,
        passedTests: this.overallResults.passedTests,
        failedTests: this.overallResults.failedTests,
        overallSuccessRate: this.overallResults.totalTests > 0 ? 
          (this.overallResults.passedTests / this.overallResults.totalTests * 100).toFixed(2) + '%' : '0%',
        totalExecutionTime: this.overallResults.executionTime.toFixed(2) + 'ms'
      },
      recommendations: this.generateRecommendations(),
      nextSteps: this.generateNextSteps()
    };
    
    return report;
  }

  // 生成建议
  generateRecommendations() {
    const recommendations = [];
    
    // 基于测试结果生成建议
    for (const [suiteKey, suiteResult] of Object.entries(this.overallResults.testSuites)) {
      if (suiteResult.score < 70) {
        recommendations.push({
          suite: this.testSuites[suiteKey].name,
          priority: 'high',
          issue: '测试通过率低于70%',
          recommendation: '需要重点关注和改进该模块的功能和稳定性'
        });
      }
      
      if (suiteResult.result && suiteResult.result.summary) {
        const failedTests = suiteResult.result.summary.failed;
        if (failedTests > 0) {
          recommendations.push({
            suite: this.testSuites[suiteKey].name,
            priority: 'medium',
            issue: `${failedTests}个测试失败`,
            recommendation: '分析失败原因并修复相关问题'
          });
        }
      }
    }
    
    // 通用建议
    recommendations.push({
      suite: '总体',
      priority: 'medium',
      issue: '跨链系统复杂性',
      recommendation: '建议建立完善的监控和告警机制，确保跨链操作的安全性'
    });
    
    recommendations.push({
      suite: '总体',
      priority: 'low',
      issue: '性能优化',
      recommendation: '持续优化跨链交易的延迟和吞吐量'
    });
    
    return recommendations;
  }

  // 生成下一步行动
  generateNextSteps() {
    const nextSteps = [
      {
        step: 1,
        action: '修复失败的测试',
        description: '根据测试报告修复所有失败的测试用例',
        timeline: '1-2周'
      },
      {
        step: 2,
        action: '性能优化',
        description: '针对性能测试结果进行系统优化',
        timeline: '2-4周'
      },
      {
        step: 3,
        action: '安全加固',
        description: '加强安全测试中发现的薄弱环节',
        timeline: '1-3周'
      },
      {
        step: 4,
        action: '监控部署',
        description: '部署生产环境的监控和告警系统',
        timeline: '1-2周'
      },
      {
        step: 5,
        action: '压力测试',
        description: '在生产环境进行大规模压力测试',
        timeline: '2-3周'
      }
    ];
    
    return nextSteps;
  }

  // 保存报告
  saveReport(report) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportFileName = `cross_chain_comprehensive_test_report_${timestamp}.json`;
    const reportFilePath = path.join(this.reportPath, reportFileName);
    
    fs.writeFileSync(reportFilePath, JSON.stringify(report, null, 2));
    
    // 生成Markdown格式报告
    const markdownReport = this.generateMarkdownReport(report);
    const markdownFileName = `cross_chain_comprehensive_test_report_${timestamp}.md`;
    const markdownFilePath = path.join(this.reportPath, markdownFileName);
    
    fs.writeFileSync(markdownFilePath, markdownReport);
    
    console.log(`📄 报告已保存:`);
    console.log(`   JSON格式: ${reportFilePath}`);
    console.log(`   Markdown格式: ${markdownFilePath}`);
    
    return {
      jsonPath: reportFilePath,
      markdownPath: markdownFilePath
    };
  }

  // 生成Markdown报告
  generateMarkdownReport(report) {
    let markdown = `# X402跨链支付功能综合测试报告

## 测试概览

- **测试时间**: ${report.timestamp}
- **测试套件总数**: ${report.summary.totalSuites}
- **执行套件数**: ${report.summary.executedSuites}
- **总体评分**: ${report.summary.overallScore}/100
- **总测试数**: ${report.summary.totalTests}
- **通过测试数**: ${report.summary.passedTests}
- **失败测试数**: ${report.summary.failedTests}
- **总体成功率**: ${report.summary.overallSuccessRate}
- **总执行时间**: ${report.summary.totalExecutionTime}

## 测试套件详情

`;

    for (const [suiteKey, suiteResult] of Object.entries(report.overallResults.testSuites)) {
      const suiteInfo = report.testSuites[suiteKey];
      markdown += `### ${suiteInfo.name}\n\n`;
      markdown += `- **执行时间**: ${suiteResult.executionTime.toFixed(2)}ms\n`;
      markdown += `- **权重**: ${(suiteInfo.weight * 100).toFixed(0)}%\n`;
      markdown += `- **评分**: ${suiteResult.score}/100\n`;
      
      if (suiteResult.result) {
        markdown += `- **测试总数**: ${suiteResult.result.summary.total}\n`;
        markdown += `- **通过测试**: ${suiteResult.result.summary.passed}\n`;
        markdown += `- **失败测试**: ${suiteResult.result.summary.failed}\n`;
        markdown += `- **成功率**: ${suiteResult.result.summary.successRate}\n`;
      } else if (suiteResult.error) {
        markdown += `- **执行状态**: 失败\n`;
        markdown += `- **错误信息**: ${suiteResult.error}\n`;
      }
      
      markdown += `\n`;
    }

    markdown += `## 改进建议\n\n`;
    for (const recommendation of report.recommendations) {
      markdown += `### ${recommendation.suite} - ${recommendation.priority.toUpperCase()}优先级\n\n`;
      markdown += `**问题**: ${recommendation.issue}\n\n`;
      markdown += `**建议**: ${recommendation.recommendation}\n\n`;
    }

    markdown += `## 下一步行动\n\n`;
    for (const nextStep of report.nextSteps) {
      markdown += `### 步骤 ${nextStep.step}: ${nextStep.action}\n\n`;
      markdown += `**描述**: ${nextStep.description}\n\n`;
      markdown += `**时间线**: ${nextStep.timeline}\n\n`;
    }

    markdown += `## 结论\n\n`;
    markdown += `本次X402跨链支付功能综合测试涵盖了XCM消息传输、以太坊桥接、多链路由、资产转移和安全可靠性等核心功能。`;
    markdown += `总体评分为${report.summary.overallScore}/100，${report.summary.overallSuccessRate}的测试通过率表明系统具备了良好的跨链支付能力。`;
    markdown += `建议根据测试结果进行针对性改进，确保系统的稳定性、安全性和性能达到生产环境要求。\n`;

    return markdown;
  }

  // 运行所有测试
  async runAllTests() {
    console.log('🚀 开始运行X402跨链支付功能综合测试...');
    console.log(`📊 将要执行的测试套件:`);
    
    for (const [suiteKey, suiteInfo] of Object.entries(this.testSuites)) {
      console.log(`   ${suiteInfo.name} (权重: ${(suiteInfo.weight * 100).toFixed(0)}%)`);
    }
    
    this.overallResults.startTime = Date.now();
    
    try {
      await this.setup();
      
      // 逐个执行测试套件
      for (const [suiteKey, suiteInfo] of Object.entries(this.testSuites)) {
        const suiteResult = await this.runTestSuite(suiteKey, suiteInfo);
        
        // 累计统计
        if (suiteResult.result) {
          this.overallResults.totalTests += suiteResult.result.summary.total;
          this.overallResults.passedTests += suiteResult.result.summary.passed;
          this.overallResults.failedTests += suiteResult.result.summary.failed;
        }
        this.overallResults.executionTime += suiteResult.executionTime;
      }
      
      // 计算总体评分
      this.calculateOverallScore();
      
      this.overallResults.endTime = Date.now();
      
      // 生成综合报告
      const comprehensiveReport = this.generateComprehensiveReport();
      const reportPaths = this.saveReport(comprehensiveReport);
      
      // 显示最终结果
      console.log(`\n${'='.repeat(80)}`);
      console.log(`🎯 X402跨链支付功能综合测试完成`);
      console.log(`${'='.repeat(80)}`);
      console.log(`总体评分: ${this.overallResults.overallScore.toFixed(2)}/100`);
      console.log(`总测试数: ${this.overallResults.totalTests}`);
      console.log(`通过测试: ${this.overallResults.passedTests}`);
      console.log(`失败测试: ${this.overallResults.failedTests}`);
      console.log(`总体成功率: ${comprehensiveReport.summary.overallSuccessRate}`);
      console.log(`总执行时间: ${this.overallResults.executionTime.toFixed(2)}ms`);
      console.log(`报告文件:`);
      console.log(`   JSON: ${reportPaths.jsonPath}`);
      console.log(`   Markdown: ${reportPaths.markdownPath}`);
      
      return comprehensiveReport;
      
    } catch (error) {
      console.error('❌ 综合测试执行失败:', error);
      throw error;
    } finally {
      await this.teardown();
    }
  }
}

// 如果直接运行此文件
if (require.main === module) {
  const testSuite = new CrossChainTestSuite();
  testSuite.runAllTests().then(report => {
    console.log('\n🎉 X402跨链支付功能综合测试全部完成！');
    process.exit(report.summary.failedTests > 0 ? 1 : 0);
  }).catch(error => {
    console.error('X402跨链支付功能综合测试执行异常:', error);
    process.exit(1);
  });
}

module.exports = CrossChainTestSuite;
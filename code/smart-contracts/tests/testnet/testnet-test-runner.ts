/**
 * 测试网智能合约测试套件主入口
 * 协调执行所有测试并生成综合报告
 */

import { TestnetBasicFunctionalityTest } from './basic-functionality/testnet-basic-functionality.test';
import { TestnetCrossNetworkTest } from './cross-network/testnet-cross-network.test';
import { TestnetSecurityTest } from './security/testnet-security.test';
import { TestnetPerformanceTest } from './performance/testnet-performance.test';
import { TestnetReportGenerator } from './utils/testnet-report-generator';
import { getTestnetConfig, validateTestnetConfig } from './testnet-config';

interface TestSuite {
  name: string;
  testClass: any;
  description: string;
  estimatedDuration: number; // 分钟
  enabled: boolean;
}

interface TestExecutionPlan {
  suites: TestSuite[];
  totalEstimatedDuration: number;
  parallelExecution: boolean;
}

class TestnetTestRunner {
  private config = getTestnetConfig();
  private executionPlan: TestExecutionPlan;

  constructor() {
    this.executionPlan = this.buildExecutionPlan();
  }

  private buildExecutionPlan(): TestExecutionPlan {
    const suites: TestSuite[] = [
      {
        name: '基本功能测试',
        testClass: TestnetBasicFunctionalityTest,
        description: '测试X402支付合约在测试网上的核心功能',
        estimatedDuration: 15,
        enabled: true
      },
      {
        name: '跨网络交互测试',
        testClass: TestnetCrossNetworkTest,
        description: '测试不同测试网之间的互操作性和桥接功能',
        estimatedDuration: 20,
        enabled: true
      },
      {
        name: '安全性和权限控制测试',
        testClass: TestnetSecurityTest,
        description: '测试安全机制、权限控制和安全漏洞检测',
        estimatedDuration: 25,
        enabled: this.config.security.enableSecurityTests
      },
      {
        name: '性能测试和压力测试',
        testClass: TestnetPerformanceTest,
        description: '测试性能指标、负载能力和系统稳定性',
        estimatedDuration: 45,
        enabled: true
      }
    ];

    const enabledSuites = suites.filter(suite => suite.enabled);
    const totalEstimatedDuration = enabledSuites.reduce((sum, suite) => sum + suite.estimatedDuration, 0);

    return {
      suites: enabledSuites,
      totalEstimatedDuration,
      parallelExecution: this.config.environment.parallelExecution
    };
  }

  async runAllTests(): Promise<void> {
    console.log('🚀 测试网智能合约综合测试套件');
    console.log('='.repeat(80));
    console.log(`测试套件数量: ${this.executionPlan.suites.length}`);
    console.log(`预计总耗时: ${this.executionPlan.totalEstimatedDuration} 分钟`);
    console.log(`并行执行: ${this.executionPlan.parallelExecution ? '启用' : '禁用'}`);
    console.log('='.repeat(80));
    console.log();

    // 验证配置
    const validation = validateTestnetConfig(this.config);
    if (!validation.valid) {
      console.error('❌ 配置验证失败:');
      validation.errors.forEach(error => console.error(`   - ${error}`));
      process.exit(1);
    }

    if (validation.warnings.length > 0) {
      console.warn('⚠️ 配置警告:');
      validation.warnings.forEach(warning => console.warn(`   - ${warning}`));
      console.log();
    }

    try {
      if (this.executionPlan.parallelExecution) {
        await this.runTestsInParallel();
      } else {
        await this.runTestsSequentially();
      }

      // 生成综合报告
      await this.generateFinalReport();

    } catch (error) {
      console.error('❌ 测试执行失败:', error);
      process.exit(1);
    }
  }

  private async runTestsSequentially(): Promise<void> {
    console.log('📋 按顺序执行测试套件...\n');

    for (let i = 0; i < this.executionPlan.suites.length; i++) {
      const suite = this.executionPlan.suites[i];
      await this.runSingleTestSuite(suite, i + 1);
    }
  }

  private async runTestsInParallel(): Promise<void> {
    console.log('📋 并行执行测试套件...\n');

    const promises = this.executionPlan.suites.map((suite, index) =>
      this.runSingleTestSuite(suite, index + 1)
    );

    await Promise.all(promises);
  }

  private async runSingleTestSuite(suite: TestSuite, index: number): Promise<void> {
    console.log(`\n📋 [${index}/${this.executionPlan.suites.length}] 开始执行: ${suite.name}`);
    console.log(`描述: ${suite.description}`);
    console.log(`预计耗时: ${suite.estimatedDuration} 分钟`);
    console.log('-'.repeat(80));

    const suiteStartTime = Date.now();
    
    try {
      const tester = new suite.testClass();
      const setupSuccess = await tester.setup();
      
      if (!setupSuccess) {
        console.log(`⚠️ ${suite.name} - 跳过 (环境设置失败)`);
        return;
      }

      await tester.runTests();
      await tester.cleanup();

      const duration = Date.now() - suiteStartTime;
      console.log(`✅ ${suite.name} - 完成 (${Math.round(duration / 1000)}秒)`);

    } catch (error) {
      console.log(`❌ ${suite.name} - 失败: ${error.message}`);
    }
  }

  private async generateFinalReport(): Promise<void> {
    console.log('\n📊 生成最终测试报告...');

    try {
      const reportGenerator = new TestnetReportGenerator();
      await reportGenerator.generateComprehensiveReport();

      const reportData = reportGenerator.getReportData();
      if (reportData) {
        this.printFinalSummary(reportData);
      }

    } catch (error) {
      console.error('❌ 报告生成失败:', error);
    }
  }

  private printFinalSummary(report: any): void {
    console.log('\n' + '='.repeat(80));
    console.log('🎯 测试网智能合约测试最终报告');
    console.log('='.repeat(80));
    console.log(`生成时间: ${report.metadata.generatedAt}`);
    console.log(`测试网络: ${report.metadata.environment.network}`);
    console.log(`总执行时间: ${(report.metadata.totalDuration / 1000).toFixed(1)}秒`);
    console.log();

    console.log('📋 测试总结:');
    console.log(`测试套件: ${report.summary.passedSuites}/${report.summary.totalSuites} 通过`);
    console.log(`总体测试: ${report.summary.totalPassed}/${report.summary.totalTests} 通过`);
    console.log(`成功率: ${report.summary.overallSuccessRate.toFixed(1)}%`);
    console.log();

    console.log('⚡ 性能摘要:');
    console.log(`平均响应时间: ${report.performanceSummary.averageResponseTime.toFixed(1)}ms`);
    console.log(`峰值吞吐量: ${report.performanceSummary.peakThroughput.toFixed(1)} ops/sec`);
    console.log(`错误率: ${report.performanceSummary.errorRate.toFixed(2)}%`);
    console.log(`可用性: ${report.performanceSummary.availability.toFixed(1)}%`);
    console.log();

    console.log('🔒 安全摘要:');
    console.log(`安全评分: ${report.securitySummary.vulnerabilityScore.toFixed(1)}%`);
    console.log(`安全测试: ${report.securitySummary.securityTestsPassed} 通过, ${report.securitySummary.securityTestsFailed} 失败`);
    console.log(`关键问题: ${report.securitySummary.criticalIssues}`);
    console.log();

    console.log('🌐 跨网络摘要:');
    console.log(`桥接交易: ${report.crossNetworkSummary.bridgeTransactions}`);
    console.log(`跨网络成功率: ${report.crossNetworkSummary.crossNetworkSuccessRate.toFixed(1)}%`);
    console.log(`网络连接性: ${report.crossNetworkSummary.networkConnectivity.toFixed(1)}%`);
    console.log();

    console.log('💡 主要建议:');
    report.recommendations.slice(0, 5).forEach((rec: string, index: number) => {
      console.log(`${index + 1}. ${rec}`);
    });
    console.log();

    console.log('🎯 测试结论:');
    report.conclusions.forEach((conclusion: string, index: number) => {
      console.log(`${index + 1}. ${conclusion}`);
    });
    console.log();

    // 最终状态评估
    const overallScore = this.calculateOverallScore(report);
    console.log('📈 总体评估:');
    if (overallScore >= 90) {
      console.log('🏆 优秀 - 合约可以安全部署到生产环境');
    } else if (overallScore >= 75) {
      console.log('👍 良好 - 合约基本可用，建议修复剩余问题');
    } else if (overallScore >= 60) {
      console.log('⚠️ 一般 - 合约需要改进后才能使用');
    } else {
      console.log('❌ 较差 - 合约存在严重问题，需要重大修复');
    }
    
    console.log('='.repeat(80));
  }

  private calculateOverallScore(report: any): number {
    const weights = {
      functionality: 0.3,
      performance: 0.25,
      security: 0.25,
      crossNetwork: 0.2
    };

    const scores = {
      functionality: report.summary.overallSuccessRate,
      performance: Math.max(0, 100 - report.performanceSummary.errorRate),
      security: report.securitySummary.vulnerabilityScore,
      crossNetwork: report.crossNetworkSummary.crossNetworkSuccessRate
    };

    return Object.entries(weights).reduce((total, [key, weight]) => {
      return total + (scores[key as keyof typeof scores] * weight);
    }, 0);
  }

  // 单独运行特定测试套件的方法
  async runBasicFunctionalityTests(): Promise<void> {
    console.log('🚀 运行基本功能测试...');
    const tester = new TestnetBasicFunctionalityTest();
    
    if (await tester.setup()) {
      await tester.runTests();
      await tester.cleanup();
    }
  }

  async runCrossNetworkTests(): Promise<void> {
    console.log('🚀 运行跨网络交互测试...');
    const tester = new TestnetCrossNetworkTest();
    
    if (await tester.setup()) {
      await tester.runTests();
      await tester.cleanup();
    }
  }

  async runSecurityTests(): Promise<void> {
    console.log('🚀 运行安全性测试...');
    const tester = new TestnetSecurityTest();
    
    if (await tester.setup()) {
      await tester.runTests();
      await tester.cleanup();
    }
  }

  async runPerformanceTests(): Promise<void> {
    console.log('🚀 运行性能测试...');
    const tester = new TestnetPerformanceTest();
    
    if (await tester.setup()) {
      await tester.runTests();
      await tester.cleanup();
    }
  }

  // 生成报告
  async generateReports(): Promise<void> {
    console.log('📊 生成测试报告...');
    const reportGenerator = new TestnetReportGenerator();
    await reportGenerator.generateComprehensiveReport();
  }

  // 获取测试配置
  getConfig(): any {
    return this.config;
  }

  // 获取执行计划
  getExecutionPlan(): TestExecutionPlan {
    return this.executionPlan;
  }
}

// 主函数
async function main() {
  const args = process.argv.slice(2);
  const runner = new TestnetTestRunner();

  try {
    if (args.length === 0) {
      // 运行所有测试
      await runner.runAllTests();
    } else {
      // 运行特定测试
      const command = args[0];
      
      switch (command) {
        case 'basic':
        case '--basic':
          await runner.runBasicFunctionalityTests();
          break;
        
        case 'cross-network':
        case '--cross-network':
          await runner.runCrossNetworkTests();
          break;
        
        case 'security':
        case '--security':
          await runner.runSecurityTests();
          break;
        
        case 'performance':
        case '--performance':
          await runner.runPerformanceTests();
          break;
        
        case 'report':
        case '--report':
          await runner.generateReports();
          break;
        
        case 'config':
        case '--config':
          console.log(JSON.stringify(runner.getConfig(), null, 2));
          break;
        
        case 'plan':
        case '--plan':
          console.log(JSON.stringify(runner.getExecutionPlan(), null, 2));
          break;
        
        case 'help':
        case '--help':
        case '-h':
          printHelp();
          break;
        
        default:
          console.error(`❌ 未知命令: ${command}`);
          printHelp();
          process.exit(1);
      }
    }
  } catch (error) {
    console.error('❌ 执行失败:', error);
    process.exit(1);
  }
}

function printHelp(): void {
  console.log(`
🚀 测试网智能合约测试套件

用法:
  npm run testnet                    # 运行所有测试
  npm run testnet -- [command]       # 运行特定测试

命令:
  basic, --basic                     # 基本功能测试
  cross-network, --cross-network     # 跨网络交互测试
  security, --security               # 安全性和权限控制测试
  performance, --performance         # 性能测试和压力测试
  report, --report                   # 生成测试报告
  config, --config                   # 显示测试配置
  plan, --plan                       # 显示执行计划
  help, --help, -h                   # 显示帮助信息

示例:
  npm run testnet
  npm run testnet -- basic
  npm run testnet -- performance
  npm run testnet -- report

环境变量:
  TESTNET_NETWORK                    # 指定测试网络 (westend, rococo)
  TESTNET_ENDPOINT                   # 网络端点
  TESTNET_CONTRACT_ADDRESS           # 合约地址
  TESTNET_DEBUG_MODE                 # 调试模式 (true/false)
  TESTNET_CONCURRENT_USERS           # 并发用户数 (逗号分隔)

更多信息请查看 README.md 文件。
  `);
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

export { TestnetTestRunner, main };
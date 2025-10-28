#!/usr/bin/env node

/**
 * 测试网测试主入口脚本
 * 提供统一的测试执行接口
 */

const path = require('path');
const fs = require('fs');
const chalk = require('chalk');
const moment = require('moment');

// 导入测试组件
const TestExecutor = require('./test-scripts/test-executor');
const TestResultAnalyzer = require('./validation-tools/test-result-analyzer');
const PerformanceTestRunner = require('./test-scripts/performance-test');
const SecurityTestRunner = require('./test-scripts/security-test');

class TestNetTestRunner {
  constructor() {
    this.config = {
      baseDir: path.join(__dirname, '..'),
      reportsDir: path.join(__dirname, '..', 'test-reports')
    };

    this.executor = new TestExecutor();
    this.analyzer = new TestResultAnalyzer();
  }

  /**
   * 显示帮助信息
   */
  showHelp() {
    console.log(chalk.blue(`
🧪 测试网测试框架 - 主入口

用法: node run-tests.js [选项] [测试类型]

测试类型:
  unit          运行单元测试
  integration   运行集成测试
  e2e          运行端到端测试
  performance   运行性能测试
  security      运行安全测试
  all          运行所有测试 (默认)

选项:
  --env <环境>         设置测试环境 (development|testnet|staging)
  --coverage          生成覆盖率报告
  --parallel          并行运行测试
  --verbose           详细输出
  --timeout <毫秒>    设置测试超时时间
  --report <格式>     生成指定格式的报告 (html|json|xml)
  --analyze           运行测试结果分析
  --help, -h          显示此帮助信息

示例:
  node run-tests.js unit --env development
  node run-tests.js all --coverage --analyze
  node run-tests.js performance --verbose
  node run-tests.js security --report html,json

更多信息请查看 README.md
    `));
  }

  /**
   * 解析命令行参数
   */
  parseArguments(args) {
    const options = {
      testType: 'all',
      environment: process.env.TEST_ENV || 'development',
      coverage: false,
      parallel: false,
      verbose: false,
      timeout: 30000,
      report: ['html'],
      analyze: false
    };

    for (let i = 2; i < args.length; i++) {
      const arg = args[i];
      const nextArg = args[i + 1];

      switch (arg) {
        case '--help':
        case '-h':
          this.showHelp();
          process.exit(0);
          break;

        case '--env':
          if (nextArg) {
            options.environment = nextArg;
            i++;
          }
          break;

        case '--coverage':
          options.coverage = true;
          break;

        case '--parallel':
          options.parallel = true;
          break;

        case '--verbose':
          options.verbose = true;
          break;

        case '--timeout':
          if (nextArg && !isNaN(nextArg)) {
            options.timeout = parseInt(nextArg);
            i++;
          }
          break;

        case '--report':
          if (nextArg) {
            options.report = nextArg.split(',');
            i++;
          }
          break;

        case '--analyze':
          options.analyze = true;
          break;

        default:
          // 如果不是选项，则可能是测试类型
          if (!arg.startsWith('--')) {
            options.testType = arg;
          }
          break;
      }
    }

    return options;
  }

  /**
   * 验证选项
   */
  validateOptions(options) {
    const validEnvironments = ['development', 'testnet', 'staging', 'performance', 'security'];
    const validTestTypes = ['unit', 'integration', 'e2e', 'performance', 'security', 'all'];
    const validReports = ['html', 'json', 'xml', 'junit'];

    if (!validEnvironments.includes(options.environment)) {
      console.error(chalk.red(`❌ 无效的环境: ${options.environment}`));
      console.error(chalk.yellow(`有效环境: ${validEnvironments.join(', ')}`));
      process.exit(1);
    }

    if (!validTestTypes.includes(options.testType)) {
      console.error(chalk.red(`❌ 无效的测试类型: ${options.testType}`));
      console.error(chalk.yellow(`有效测试类型: ${validTestTypes.join(', ')}`));
      process.exit(1);
    }

    options.report = options.report.filter(format => validReports.includes(format));

    return options;
  }

  /**
   * 运行测试
   */
  async runTests(options) {
    console.log(chalk.blue(`
🚀 测试网测试框架
环境: ${options.environment}
测试类型: ${options.testType}
开始时间: ${moment().format('YYYY-MM-DD HH:mm:ss')}
    `));

    try {
      // 设置环境变量
      process.env.TEST_ENV = options.environment;
      process.env.NODE_ENV = 'test';

      let testResults;

      // 根据测试类型运行相应的测试
      switch (options.testType) {
        case 'unit':
          testResults = await this.executor.runTests('unit', options);
          break;

        case 'integration':
          testResults = await this.executor.runTests('integration', options);
          break;

        case 'e2e':
          testResults = await this.executor.runTests('e2e', options);
          break;

        case 'performance':
          const perfRunner = new PerformanceTestRunner({
            baseUrl: this.getBaseUrl(options.environment),
            duration: 300000, // 5分钟
            concurrentUsers: 10
          });
          await perfRunner.runPerformanceTests();
          break;

        case 'security':
          const secRunner = new SecurityTestRunner({
            baseUrl: this.getBaseUrl(options.environment)
          });
          await secRunner.runSecurityTests();
          break;

        case 'all':
          testResults = await this.executor.runTests('all', options);
          
          // 运行额外的测试
          if (options.environment === 'development' || options.environment === 'testnet') {
            console.log(chalk.yellow('\n⚡ 运行性能测试...'));
            const perfRunner = new PerformanceTestRunner({
              baseUrl: this.getBaseUrl(options.environment),
              duration: 60000 // 1分钟
            });
            await perfRunner.runPerformanceTests();

            console.log(chalk.yellow('\n🔒 运行安全测试...'));
            const secRunner = new SecurityTestRunner({
              baseUrl: this.getBaseUrl(options.environment)
            });
            await secRunner.runSecurityTests();
          }
          break;

        default:
          throw new Error(`未知的测试类型: ${options.testType}`);
      }

      // 运行结果分析
      if (options.analyze && testResults) {
        console.log(chalk.blue('\n🔍 分析测试结果...'));
        await this.analyzer.analyzeTestResults();
      }

      // 显示最终结果
      this.displayFinalResults(testResults, options);

    } catch (error) {
      console.error(chalk.red('\n❌ 测试执行失败:'));
      console.error(error.message);
      
      if (options.verbose) {
        console.error(error.stack);
      }
      
      process.exit(1);
    }
  }

  /**
   * 获取基础URL
   */
  getBaseUrl(environment) {
    const urls = {
      development: 'http://localhost:3000',
      testnet: 'https://testnet.x402.io',
      staging: 'https://staging.x402.io',
      performance: 'http://localhost:3000',
      security: 'http://localhost:3000'
    };

    return urls[environment] || urls.development;
  }

  /**
   * 显示最终结果
   */
  displayFinalResults(testResults, options) {
    console.log(chalk.blue('\n📊 测试执行完成'));
    console.log(chalk.white(`完成时间: ${moment().format('YYYY-MM-DD HH:mm:ss')}`));

    if (testResults && testResults.summary) {
      const summary = testResults.summary;
      const passRate = summary.total > 0 ? 
        ((summary.passed / summary.total) * 100).toFixed(1) : 0;

      console.log(chalk.white(`\n📈 测试摘要:`));
      console.log(chalk.white(`  总测试数: ${summary.total}`));
      console.log(chalk.green(`  通过: ${summary.passed}`));
      console.log(chalk.red(`  失败: ${summary.failed}`));
      console.log(chalk.yellow(`  跳过: ${summary.skipped}`));
      console.log(chalk.white(`  通过率: ${passRate}%`));
      console.log(chalk.white(`  执行时间: ${(summary.duration / 1000).toFixed(2)}秒`));

      // 判断测试结果
      if (summary.failed === 0) {
        console.log(chalk.green('\n✅ 所有测试通过!'));
      } else if (passRate >= 80) {
        console.log(chalk.yellow('\n⚠️ 大部分测试通过，但有少量失败'));
      } else {
        console.log(chalk.red('\n❌ 多个测试失败，需要修复'));
      }
    }

    // 显示报告位置
    console.log(chalk.blue('\n📄 报告文件:'));
    console.log(chalk.white(`  HTML报告: ${path.join(this.config.reportsDir, 'html')}`));
    console.log(chalk.white(`  JSON报告: ${path.join(this.config.reportsDir, 'json')}`));
    console.log(chalk.white(`  JUnit报告: ${path.join(this.config.reportsDir, 'junit')}`));
    console.log(chalk.white(`  覆盖率报告: ${path.join(this.config.reportsDir, 'coverage')}`));

    // 显示分析结果
    if (options.analyze) {
      console.log(chalk.blue('\n🔍 分析报告:'));
      console.log(chalk.white(`  分析结果: ${path.join(this.config.reportsDir, 'analysis')}`));
    }
  }

  /**
   * 清理临时文件
   */
  async cleanup() {
    console.log(chalk.yellow('\n🧹 清理临时文件...'));
    
    const tempDirs = [
      path.join(this.config.baseDir, 'tmp'),
      path.join(this.config.baseDir, '.nyc_output'),
      path.join(this.config.baseDir, 'coverage')
    ];

    for (const dir of tempDirs) {
      try {
        if (fs.existsSync(dir)) {
          fs.rmSync(dir, { recursive: true, force: true });
          console.log(chalk.green(`  ✅ 已清理: ${dir}`));
        }
      } catch (error) {
        console.warn(chalk.yellow(`  ⚠️ 清理失败: ${dir} - ${error.message}`));
      }
    }
  }

  /**
   * 主函数
   */
  async main() {
    const args = process.argv;
    const options = this.parseArguments(args);
    const validatedOptions = this.validateOptions(options);

    try {
      await this.runTests(validatedOptions);
    } finally {
      await this.cleanup();
    }
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  const runner = new TestNetTestRunner();
  runner.main().catch(error => {
    console.error(chalk.red('Fatal error:'), error);
    process.exit(1);
  });
}

module.exports = TestNetTestRunner;
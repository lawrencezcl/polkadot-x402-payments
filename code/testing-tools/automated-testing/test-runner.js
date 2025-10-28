const chalk = require('chalk');
const Table = require('cli-table3');
const moment = require('moment');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

class TestRunner {
  constructor() {
    this.testSuites = {
      unit: {
        name: '单元测试',
        config: 'unit-jest.config.js',
        description: '测试单个组件和函数'
      },
      integration: {
        name: '集成测试',
        config: 'integration-jest.config.js',
        description: '测试组件间的交互'
      },
      e2e: {
        name: '端到端测试',
        config: 'e2e-jest.config.js',
        description: '测试完整的用户流程'
      }
    };
    this.results = {
      startTime: Date.now(),
      suites: {},
      totalTests: 0,
      totalPassed: 0,
      totalFailed: 0,
      totalSkipped: 0,
      totalTime: 0
    };
  }

  // 运行单个测试套件
  async runTestSuite(suiteName, options = {}) {
    const suite = this.testSuites[suiteName];
    if (!suite) {
      throw new Error(`未知的测试套件: ${suiteName}`);
    }

    console.log(chalk.bold.blue(`\n=== 运行${suite.name} ===`));
    console.log(chalk.gray(suite.description));

    const startTime = Date.now();
    const configPath = path.join(__dirname, suite.config);

    // 检查配置文件是否存在
    if (!fs.existsSync(configPath)) {
      console.log(chalk.yellow(`配置文件 ${suite.config} 不存在，使用默认配置`));
    }

    return new Promise((resolve, reject) => {
      const args = [
        '--config', configPath,
        '--verbose',
        '--colors'
      ];

      if (options.watch) {
        args.push('--watch');
      }

      if (options.coverage) {
        args.push('--coverage');
      }

      const jest = spawn('npx', ['jest', ...args], {
        stdio: 'inherit',
        cwd: __dirname
      });

      jest.on('close', (code) => {
        const endTime = Date.now();
        const duration = endTime - startTime;

        if (code === 0) {
          console.log(chalk.green(`\n${suite.name}通过 (${duration}ms)`));
          this.results.suites[suiteName] = {
            status: 'passed',
            duration,
            timestamp: new Date().toISOString()
          };
        } else {
          console.log(chalk.red(`\n${suite.name}失败 (${duration}ms)`));
          this.results.suites[suiteName] = {
            status: 'failed',
            duration,
            timestamp: new Date().toISOString()
          };
        }

        resolve({ success: code === 0, duration });
      });

      jest.on('error', (error) => {
        console.error(chalk.red(`运行${suite.name}时发生错误:`), error);
        reject(error);
      });
    });
  }

  // 运行所有测试套件
  async runAllTests(options = {}) {
    console.log(chalk.bold.blue('\n=== X402自动化测试套件 ==='));
    console.log(chalk.gray(`开始时间: ${moment().format('YYYY-MM-DD HH:mm:ss')}`));

    const { suites, parallel = false } = options;

    if (parallel) {
      await this.runTestsInParallel(suites);
    } else {
      await this.runTestsSequentially(suites);
    }

    this.generateReport();
  }

  // 顺序运行测试
  async runTestsSequentially(suitesToRun = Object.keys(this.testSuites)) {
    for (const suiteName of suitesToRun) {
      try {
        await this.runTestSuite(suiteName, {
          watch: false,
          coverage: false
        });
      } catch (error) {
        console.error(chalk.red(`测试套件 ${suiteName} 执行失败:`), error);
      }
    }
  }

  // 并行运行测试
  async runTestsInParallel(suitesToRun = Object.keys(this.testSuites)) {
    console.log(chalk.yellow('并行运行测试套件...'));

    const promises = suitesToRun.map(suiteName => 
      this.runTestSuite(suiteName, { watch: false, coverage: false })
        .catch(error => ({ success: false, error }))
    );

    const results = await Promise.all(promises);
    
    results.forEach((result, index) => {
      const suiteName = suitesToRun[index];
      if (!result.success) {
        console.error(chalk.red(`测试套件 ${suiteName} 失败`));
      }
    });
  }

  // 生成测试报告
  generateReport() {
    const endTime = Date.now();
    const totalTime = endTime - this.results.startTime;

    console.log(chalk.bold.blue('\n=== 测试报告 ==='));
    console.log(chalk.gray(`完成时间: ${moment().format('YYYY-MM-DD HH:mm:ss')}`));
    console.log(chalk.gray(`总耗时: ${(totalTime / 1000).toFixed(2)}秒`));

    // 测试套件结果表格
    const suiteTable = new Table({
      head: ['测试套件', '状态', '耗时', '时间'],
      colWidths: [15, 10, 10, 20]
    });

    Object.entries(this.testSuites).forEach(([name, suite]) => {
      const result = this.results.suites[name];
      if (result) {
        const status = result.status === 'passed' ? chalk.green('通过') : chalk.red('失败');
        suiteTable.push([
          suite.name,
          status,
          `${result.duration}ms`,
          moment(result.timestamp).format('HH:mm:ss')
        ]);
      } else {
        suiteTable.push([
          suite.name,
          chalk.gray('未运行'),
          '-',
          '-'
        ]);
      }
    });

    console.log(suiteTable.toString());

    // 总体统计
    const passedSuites = Object.values(this.results.suites)
      .filter(result => result.status === 'passed').length;
    const failedSuites = Object.values(this.results.suites)
      .filter(result => result.status === 'failed').length;

    console.log(chalk.cyan('\n统计:'));
    console.log(chalk.gray(`  总套件数: ${Object.keys(this.testSuites).length}`));
    console.log(chalk.gray(`  通过套件: ${passedSuites}`));
    console.log(chalk.gray(`  失败套件: ${failedSuites}`));
    console.log(chalk.gray(`  成功率: ${(passedSuites / Object.keys(this.testSuites).length * 100).toFixed(2)}%`));

    // 保存报告到文件
    this.saveReportToFile(totalTime);

    // 返回总体结果
    return failedSuites === 0;
  }

  // 保存报告到文件
  saveReportToFile(totalTime) {
    const reportData = {
      metadata: {
        generatedAt: new Date().toISOString(),
        totalTime,
        version: '1.0.0'
      },
      summary: {
        totalSuites: Object.keys(this.testSuites).length,
        passedSuites: Object.values(this.results.suites)
          .filter(result => result.status === 'passed').length,
        failedSuites: Object.values(this.results.suites)
          .filter(result => result.status === 'failed').length,
        successRate: (Object.values(this.results.suites)
          .filter(result => result.status === 'passed').length / 
          Object.keys(this.testSuites).length * 100).toFixed(2) + '%'
      },
      suites: this.results.suites
    };

    const filename = `test-report-${moment().format('YYYY-MM-DD-HH-mm-ss')}.json`;
    fs.writeFileSync(filename, JSON.stringify(reportData, null, 2));
    console.log(chalk.gray(`\n报告已保存到: ${filename}`));
  }

  // 持续集成模式
  async runCI() {
    console.log(chalk.bold.blue('\n=== CI模式测试 ==='));

    const results = [];

    // 运行所有测试套件
    for (const suiteName of Object.keys(this.testSuites)) {
      try {
        const result = await this.runTestSuite(suiteName, {
          coverage: true
        });
        results.push({ suite: suiteName, ...result });
      } catch (error) {
        results.push({ 
          suite: suiteName, 
          success: false, 
          error: error.message 
        });
      }
    }

    // 检查是否有失败的测试
    const hasFailures = results.some(result => !result.success);

    if (hasFailures) {
      console.log(chalk.red('\n❌ CI测试失败'));
      process.exit(1);
    } else {
      console.log(chalk.green('\n✅ 所有CI测试通过'));
    }
  }

  // 监视模式
  async runWatchMode() {
    console.log(chalk.bold.blue('\n=== 监视模式 ==='));
    console.log(chalk.gray('文件变化时自动重新运行测试'));
    console.log(chalk.gray('按 Ctrl+C 退出\n'));

    // 运行初始测试
    await this.runAllTests();

    // 设置文件监视
    const chokidar = require('chokidar');
    const watcher = chokidar.watch([
      'src/**/*.js',
      'test/**/*.js',
      '**/*.config.js'
    ], {
      ignored: /node_modules/,
      persistent: true
    });

    watcher.on('change', async (filePath) => {
      console.log(chalk.yellow(`\n文件变化: ${filePath}`));
      console.log(chalk.gray('重新运行测试...\n'));

      await this.runAllTests();
    });

    // 处理中断信号
    process.on('SIGINT', () => {
      console.log(chalk.yellow('\n停止监视...'));
      watcher.close();
      process.exit(0);
    });
  }

  // 生成测试覆盖率报告
  async generateCoverageReport() {
    console.log(chalk.bold.blue('\n=== 生成覆盖率报告 ==='));

    for (const suiteName of Object.keys(this.testSuites)) {
      console.log(chalk.yellow(`运行 ${this.testSuites[suiteName].name} 覆盖率测试...`));

      try {
        await this.runTestSuite(suiteName, { coverage: true });
      } catch (error) {
        console.error(chalk.red(`覆盖率测试失败: ${error.message}`));
      }
    }

    console.log(chalk.green('覆盖率报告已生成'));
  }

  // 性能测试
  async runPerformanceTests() {
    console.log(chalk.bold.blue('\n=== 性能测试 ==='));

    const performanceTests = [
      {
        name: 'API响应时间测试',
        test: async () => {
          const axios = require('axios');
          const startTime = Date.now();
          
          try {
            await axios.get('http://localhost:3001/api/health');
            const responseTime = Date.now() - startTime;
            
            if (responseTime < 1000) {
              console.log(chalk.green(`✅ API响应时间: ${responseTime}ms`));
              return true;
            } else {
              console.log(chalk.red(`❌ API响应时间过慢: ${responseTime}ms`));
              return false;
            }
          } catch (error) {
            console.log(chalk.red(`❌ API测试失败: ${error.message}`));
            return false;
          }
        }
      },
      {
        name: '并发请求测试',
        test: async () => {
          const axios = require('axios');
          const concurrency = 10;
          const promises = [];

          for (let i = 0; i < concurrency; i++) {
            promises.push(
              axios.get('http://localhost:3001/api/health')
                .then(() => true)
                .catch(() => false)
            );
          }

          const results = await Promise.all(promises);
          const successRate = results.filter(Boolean).length / concurrency;

          if (successRate >= 0.9) {
            console.log(chalk.green(`✅ 并发测试成功率: ${(successRate * 100).toFixed(2)}%`));
            return true;
          } else {
            console.log(chalk.red(`❌ 并发测试成功率过低: ${(successRate * 100).toFixed(2)}%`));
            return false;
          }
        }
      }
    ];

    const results = [];
    for (const test of performanceTests) {
      try {
        const result = await test.test();
        results.push({ name: test.name, passed: result });
      } catch (error) {
        console.error(chalk.red(`性能测试 ${test.name} 失败: ${error.message}`));
        results.push({ name: test.name, passed: false });
      }
    }

    const passedTests = results.filter(r => r.passed).length;
    console.log(chalk.cyan(`\n性能测试结果: ${passedTests}/${results.length} 通过`));

    return passedTests === results.length;
  }
}

// 主函数
async function main() {
  const runner = new TestRunner();
  const args = process.argv.slice(2);
  const command = args[0];

  console.log(chalk.bold.blue('\n=== X402自动化测试套件 ===\n'));

  try {
    switch (command) {
      case 'all':
        await runner.runAllTests();
        break;

      case 'unit':
        await runner.runTestSuite('unit');
        break;

      case 'integration':
        await runner.runTestSuite('integration');
        break;

      case 'e2e':
        await runner.runTestSuite('e2e');
        break;

      case 'ci':
        await runner.runCI();
        break;

      case 'watch':
        await runner.runWatchMode();
        break;

      case 'coverage':
        await runner.generateCoverageReport();
        break;

      case 'performance':
        await runner.runPerformanceTests();
        break;

      default:
        console.log(chalk.yellow('使用方法:'));
        console.log(chalk.gray('  npm run test:all        - 运行所有测试'));
        console.log(chalk.gray('  npm run test:unit        - 运行单元测试'));
        console.log(chalk.gray('  npm run test:integration - 运行集成测试'));
        console.log(chalk.gray('  npm run test:e2e         - 运行端到端测试'));
        console.log(chalk.gray('  npm run test:ci          - CI模式测试'));
        console.log(chalk.gray('  npm run test:watch       - 监视模式'));
        console.log(chalk.gray('  npm run test:coverage    - 生成覆盖率报告'));
        console.log(chalk.gray('  npm run test:performance - 运行性能测试'));
        process.exit(1);
    }
  } catch (error) {
    console.error(chalk.red(`测试执行失败: ${error.message}`));
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { TestRunner };
/**
 * 自动化测试执行器
 * 负责运行各种类型的测试并收集结果
 */

const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const chalk = require('chalk');
const moment = require('moment');

class TestExecutor {
  constructor(config = {}) {
    this.config = {
      baseDir: path.join(__dirname, '..'),
      reportsDir: path.join(__dirname, '..', 'test-reports'),
      testDataDir: path.join(__dirname, '..', 'test-data'),
      ...config
    };
    
    this.results = {
      startTime: null,
      endTime: null,
      duration: 0,
      summary: {
        total: 0,
        passed: 0,
        failed: 0,
        skipped: 0,
        duration: 0
      },
      suites: [],
      errors: [],
      metrics: {}
    };
  }

  /**
   * 执行测试套件
   * @param {string} testType - 测试类型 (unit, integration, e2e, all)
   * @param {Object} options - 执行选项
   */
  async runTests(testType = 'all', options = {}) {
    console.log(chalk.blue(`🚀 开始执行 ${testType} 测试...`));
    
    this.results.startTime = new Date();
    const startTimestamp = Date.now();

    try {
      // 确保报告目录存在
      await this.ensureDirectories();

      // 根据测试类型执行相应测试
      switch (testType) {
        case 'unit':
          await this.runUnitTests(options);
          break;
        case 'integration':
          await this.runIntegrationTests(options);
          break;
        case 'e2e':
          await this.runE2ETests(options);
          break;
        case 'performance':
          await this.runPerformanceTests(options);
          break;
        case 'security':
          await this.runSecurityTests(options);
          break;
        case 'all':
          await this.runAllTests(options);
          break;
        default:
          throw new Error(`未知的测试类型: ${testType}`);
      }

      this.results.endTime = new Date();
      this.results.duration = Date.now() - startTimestamp;

      // 生成报告
      await this.generateReports();

      // 显示结果摘要
      this.displayResults();

      return this.results;

    } catch (error) {
      console.error(chalk.red('❌ 测试执行失败:'), error.message);
      this.results.errors.push({
        type: 'execution_error',
        message: error.message,
        stack: error.stack,
        timestamp: new Date()
      });
      throw error;
    }
  }

  /**
   * 执行单元测试
   */
  async runUnitTests(options = {}) {
    console.log(chalk.yellow('📋 执行单元测试...'));

    const testFiles = await this.findTestFiles('unit-tests');
    const results = [];

    for (const testFile of testFiles) {
      try {
        const result = await this.runSingleTest(testFile, 'unit', options);
        results.push(result);
      } catch (error) {
        console.error(chalk.red(`单元测试失败 ${testFile}:`), error.message);
        results.push({
          file: testFile,
          status: 'failed',
          error: error.message,
          duration: 0
        });
      }
    }

    this.results.suites.push({
      type: 'unit',
      name: '单元测试',
      total: results.length,
      passed: results.filter(r => r.status === 'passed').length,
      failed: results.filter(r => r.status === 'failed').length,
      skipped: results.filter(r => r.status === 'skipped').length,
      duration: results.reduce((sum, r) => sum + r.duration, 0),
      results
    });
  }

  /**
   * 执行集成测试
   */
  async runIntegrationTests(options = {}) {
    console.log(chalk.yellow('🔗 执行集成测试...'));

    const testFiles = await this.findTestFiles('integration-tests');
    const results = [];

    for (const testFile of testFiles) {
      try {
        const result = await this.runSingleTest(testFile, 'integration', options);
        results.push(result);
      } catch (error) {
        console.error(chalk.red(`集成测试失败 ${testFile}:`), error.message);
        results.push({
          file: testFile,
          status: 'failed',
          error: error.message,
          duration: 0
        });
      }
    }

    this.results.suites.push({
      type: 'integration',
      name: '集成测试',
      total: results.length,
      passed: results.filter(r => r.status === 'passed').length,
      failed: results.filter(r => r.status === 'failed').length,
      skipped: results.filter(r => r.status === 'skipped').length,
      duration: results.reduce((sum, r) => sum + r.duration, 0),
      results
    });
  }

  /**
   * 执行端到端测试
   */
  async runE2ETests(options = {}) {
    console.log(chalk.yellow('🎭 执行端到端测试...'));

    const testFiles = await this.findTestFiles('e2e-tests');
    const results = [];

    for (const testFile of testFiles) {
      try {
        const result = await this.runSingleTest(testFile, 'e2e', options);
        results.push(result);
      } catch (error) {
        console.error(chalk.red(`E2E测试失败 ${testFile}:`), error.message);
        results.push({
          file: testFile,
          status: 'failed',
          error: error.message,
          duration: 0
        });
      }
    }

    this.results.suites.push({
      type: 'e2e',
      name: '端到端测试',
      total: results.length,
      passed: results.filter(r => r.status === 'passed').length,
      failed: results.filter(r => r.status === 'failed').length,
      skipped: results.filter(r => r.status === 'skipped').length,
      duration: results.reduce((sum, r) => sum + r.duration, 0),
      results
    });
  }

  /**
   * 执行性能测试
   */
  async runPerformanceTests(options = {}) {
    console.log(chalk.yellow('⚡ 执行性能测试...'));

    const performanceScript = path.join(this.config.baseDir, 'test-scripts', 'performance-test.js');
    
    if (await this.fileExists(performanceScript)) {
      try {
        const result = await this.runScript(performanceScript, options);
        this.results.suites.push({
          type: 'performance',
          name: '性能测试',
          total: 1,
          passed: result.exitCode === 0 ? 1 : 0,
          failed: result.exitCode === 0 ? 0 : 1,
          skipped: 0,
          duration: result.duration,
          results: [result]
        });
      } catch (error) {
        console.error(chalk.red('性能测试失败:'), error.message);
        this.results.suites.push({
          type: 'performance',
          name: '性能测试',
          total: 1,
          passed: 0,
          failed: 1,
          skipped: 0,
          duration: 0,
          results: []
        });
      }
    }
  }

  /**
   * 执行安全测试
   */
  async runSecurityTests(options = {}) {
    console.log(chalk.yellow('🔒 执行安全测试...'));

    const securityScript = path.join(this.config.baseDir, 'test-scripts', 'security-test.js');
    
    if (await this.fileExists(securityScript)) {
      try {
        const result = await this.runScript(securityScript, options);
        this.results.suites.push({
          type: 'security',
          name: '安全测试',
          total: 1,
          passed: result.exitCode === 0 ? 1 : 0,
          failed: result.exitCode === 0 ? 0 : 1,
          skipped: 0,
          duration: result.duration,
          results: [result]
        });
      } catch (error) {
        console.error(chalk.red('安全测试失败:'), error.message);
        this.results.suites.push({
          type: 'security',
          name: '安全测试',
          total: 1,
          passed: 0,
          failed: 1,
          skipped: 0,
          duration: 0,
          results: []
        });
      }
    }
  }

  /**
   * 执行所有测试
   */
  async runAllTests(options = {}) {
    console.log(chalk.blue('🚀 执行完整测试套件...'));

    const testTypes = ['unit', 'integration', 'e2e'];
    
    for (const testType of testTypes) {
      await this.runTests(testType, options);
    }

    // 计算总体统计
    this.calculateSummary();
  }

  /**
   * 运行单个测试文件
   */
  async runSingleTest(testFile, type, options = {}) {
    const startTime = Date.now();
    const testName = path.basename(testFile, path.extname(testFile));

    console.log(chalk.gray(`  运行测试: ${testName}`));

    try {
      // 构建Jest命令
      const jestArgs = [
        testFile,
        '--config', path.join(this.config.baseDir, 'jest.config.js'),
        '--testTimeout', options.timeout || 30000,
        '--verbose'
      ];

      // 添加覆盖率选项
      if (options.coverage) {
        jestArgs.push('--coverage');
      }

      // 添加报告选项
      if (options.report) {
        jestArgs.push('--reporters', 'jest-html-reporters');
      }

      const result = await this.runJest(jestArgs, options);

      const duration = Date.now() - startTime;
      
      return {
        file: testFile,
        name: testName,
        status: result.exitCode === 0 ? 'passed' : 'failed',
        duration,
        output: result.stdout,
        error: result.stderr,
        coverage: result.coverage
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      
      return {
        file: testFile,
        name: testName,
        status: 'failed',
        duration,
        error: error.message
      };
    }
  }

  /**
   * 运行Jest测试
   */
  async runJest(args, options = {}) {
    return new Promise((resolve, reject) => {
      const jestPath = path.join(this.config.baseDir, 'node_modules', '.bin', 'jest');
      
      const child = spawn('node', [jestPath, ...args], {
        cwd: this.config.baseDir,
        env: {
          ...process.env,
          NODE_ENV: 'test',
          TEST_ENV: options.environment || 'development'
        },
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (data) => {
        stdout += data.toString();
        if (options.verbose) {
          process.stdout.write(data);
        }
      });

      child.stderr.on('data', (data) => {
        stderr += data.toString();
        if (options.verbose) {
          process.stderr.write(data);
        }
      });

      child.on('close', (code) => {
        resolve({
          exitCode: code,
          stdout,
          stderr,
          duration: Date.now()
        });
      });

      child.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * 运行脚本
   */
  async runScript(scriptPath, options = {}) {
    return new Promise((resolve, reject) => {
      const child = spawn('node', [scriptPath], {
        cwd: this.config.baseDir,
        env: {
          ...process.env,
          NODE_ENV: 'test',
          TEST_ENV: options.environment || 'development'
        },
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';
      const startTime = Date.now();

      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        resolve({
          exitCode: code,
          stdout,
          stderr,
          duration: Date.now() - startTime
        });
      });

      child.on('error', (error) => {
        reject(error);
      });
    });
  }

  /**
   * 查找测试文件
   */
  async findTestFiles(directory) {
    const testDir = path.join(this.config.baseDir, directory);
    const files = [];

    try {
      const entries = await fs.readdir(testDir, { withFileTypes: true });
      
      for (const entry of entries) {
        if (entry.isFile() && entry.name.endsWith('.test.js')) {
          files.push(path.join(testDir, entry.name));
        }
      }
    } catch (error) {
      console.warn(`目录 ${testDir} 不存在或无法访问`);
    }

    return files;
  }

  /**
   * 检查文件是否存在
   */
  async fileExists(filePath) {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 确保必要的目录存在
   */
  async ensureDirectories() {
    const directories = [
      this.config.reportsDir,
      path.join(this.config.reportsDir, 'html'),
      path.join(this.config.reportsDir, 'json'),
      path.join(this.config.reportsDir, 'coverage'),
      path.join(this.config.reportsDir, 'screenshots'),
      path.join(this.config.reportsDir, 'videos')
    ];

    for (const dir of directories) {
      try {
        await fs.mkdir(dir, { recursive: true });
      } catch (error) {
        console.warn(`创建目录失败 ${dir}:`, error.message);
      }
    }
  }

  /**
   * 计算测试结果摘要
   */
  calculateSummary() {
    this.results.summary = {
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      duration: 0
    };

    for (const suite of this.results.suites) {
      this.results.summary.total += suite.total;
      this.results.summary.passed += suite.passed;
      this.results.summary.failed += suite.failed;
      this.results.summary.skipped += suite.skipped;
      this.results.summary.duration += suite.duration;
    }
  }

  /**
   * 生成测试报告
   */
  async generateReports() {
    console.log(chalk.blue('📊 生成测试报告...'));

    // 计算摘要
    this.calculateSummary();

    // 生成JSON报告
    await this.generateJsonReport();

    // 生成HTML报告
    await this.generateHtmlReport();

    // 生成JUnit XML报告
    await this.generateJUnitReport();

    // 生成覆盖率报告
    await this.generateCoverageReport();

    // 生成性能报告
    await this.generatePerformanceReport();
  }

  /**
   * 生成JSON报告
   */
  async generateJsonReport() {
    const reportPath = path.join(this.config.reportsDir, 'json', `test-results-${Date.now()}.json`);
    
    const reportData = {
      ...this.results,
      metadata: {
        generatedAt: new Date().toISOString(),
        environment: process.env.TEST_ENV || 'development',
        nodeVersion: process.version,
        platform: process.platform,
        testFramework: 'Jest'
      }
    };

    await fs.writeFile(reportPath, JSON.stringify(reportData, null, 2));
    console.log(chalk.green(`  JSON报告已保存: ${reportPath}`));
  }

  /**
   * 生成HTML报告
   */
  async generateHtmlReport() {
    const reportPath = path.join(this.config.reportsDir, 'html', `test-report-${Date.now()}.html`);
    
    const htmlContent = this.generateHtmlContent();
    await fs.writeFile(reportPath, htmlContent);
    
    console.log(chalk.green(`  HTML报告已保存: ${reportPath}`));
  }

  /**
   * 生成JUnit XML报告
   */
  async generateJUnitReport() {
    const reportPath = path.join(this.config.reportsDir, 'junit', `junit-${Date.now()}.xml`);
    
    const xmlContent = this.generateJUnitContent();
    await fs.writeFile(reportPath, xmlContent);
    
    console.log(chalk.green(`  JUnit报告已保存: ${reportPath}`));
  }

  /**
   * 生成覆盖率报告
   */
  async generateCoverageReport() {
    // 这里可以集成istanbul或其他覆盖率工具
    const reportPath = path.join(this.config.reportsDir, 'coverage', `coverage-${Date.now()}.json`);
    
    const coverageData = {
      total: {
        lines: { total: 0, covered: 0, skipped: 0, pct: 0 },
        statements: { total: 0, covered: 0, skipped: 0, pct: 0 },
        functions: { total: 0, covered: 0, skipped: 0, pct: 0 },
        branches: { total: 0, covered: 0, skipped: 0, pct: 0 }
      },
      timestamp: new Date().toISOString()
    };

    await fs.writeFile(reportPath, JSON.stringify(coverageData, null, 2));
    console.log(chalk.green(`  覆盖率报告已保存: ${reportPath}`));
  }

  /**
   * 生成性能报告
   */
  async generatePerformanceReport() {
    const reportPath = path.join(this.config.reportsDir, 'performance', `performance-${Date.now()}.json`);
    
    const performanceData = {
      summary: {
        totalDuration: this.results.duration,
        averageTestDuration: this.results.summary.total > 0 ? 
          this.results.summary.duration / this.results.summary.total : 0,
        slowestTest: this.getSlowestTest(),
        fastestTest: this.getFastestTest()
      },
      metrics: this.results.metrics,
      timestamp: new Date().toISOString()
    };

    await fs.writeFile(reportPath, JSON.stringify(performanceData, null, 2));
    console.log(chalk.green(`  性能报告已保存: ${reportPath}`));
  }

  /**
   * 获取最慢的测试
   */
  getSlowestTest() {
    let slowestTest = null;
    let maxDuration = 0;

    for (const suite of this.results.suites) {
      for (const result of suite.results) {
        if (result.duration > maxDuration) {
          maxDuration = result.duration;
          slowestTest = {
            name: result.name,
            duration: result.duration,
            file: result.file
          };
        }
      }
    }

    return slowestTest;
  }

  /**
   * 获取最快的测试
   */
  getFastestTest() {
    let fastestTest = null;
    let minDuration = Infinity;

    for (const suite of this.results.suites) {
      for (const result of suite.results) {
        if (result.duration < minDuration && result.duration > 0) {
          minDuration = result.duration;
          fastestTest = {
            name: result.name,
            duration: result.duration,
            file: result.file
          };
        }
      }
    }

    return fastestTest;
  }

  /**
   * 生成HTML报告内容
   */
  generateHtmlContent() {
    const { summary, suites } = this.results;
    const passRate = summary.total > 0 ? ((summary.passed / summary.total) * 100).toFixed(1) : 0;

    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>测试报告 - ${moment().format('YYYY-MM-DD HH:mm:ss')}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .summary { display: flex; gap: 20px; margin-bottom: 20px; }
        .metric { background: white; padding: 15px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); text-align: center; }
        .metric h3 { margin: 0 0 10px 0; color: #333; }
        .metric .value { font-size: 24px; font-weight: bold; }
        .passed { color: #28a745; }
        .failed { color: #dc3545; }
        .skipped { color: #ffc107; }
        .suite { background: white; margin-bottom: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .suite-header { background: #e9ecef; padding: 15px; border-radius: 8px 8px 0 0; }
        .suite-content { padding: 15px; }
        .test-result { padding: 10px; margin: 5px 0; border-radius: 4px; }
        .test-passed { background: #d4edda; border-left: 4px solid #28a745; }
        .test-failed { background: #f8d7da; border-left: 4px solid #dc3545; }
        .test-skipped { background: #fff3cd; border-left: 4px solid #ffc107; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🧪 测试执行报告</h1>
        <p>生成时间: ${moment().format('YYYY-MM-DD HH:mm:ss')}</p>
        <p>环境: ${process.env.TEST_ENV || 'development'}</p>
    </div>

    <div class="summary">
        <div class="metric">
            <h3>总测试数</h3>
            <div class="value">${summary.total}</div>
        </div>
        <div class="metric">
            <h3>通过率</h3>
            <div class="value passed">${passRate}%</div>
        </div>
        <div class="metric">
            <h3>通过</h3>
            <div class="value passed">${summary.passed}</div>
        </div>
        <div class="metric">
            <h3>失败</h3>
            <div class="value failed">${summary.failed}</div>
        </div>
        <div class="metric">
            <h3>跳过</h3>
            <div class="value skipped">${summary.skipped}</div>
        </div>
        <div class="metric">
            <h3>总耗时</h3>
            <div class="value">${(summary.duration / 1000).toFixed(2)}s</div>
        </div>
    </div>

    ${suites.map(suite => `
        <div class="suite">
            <div class="suite-header">
                <h2>${suite.name} (${suite.passed}/${suite.total})</h2>
                <p>耗时: ${(suite.duration / 1000).toFixed(2)}s</p>
            </div>
            <div class="suite-content">
                ${suite.results.map(result => `
                    <div class="test-result test-${result.status}">
                        <strong>${result.name}</strong> - ${result.status.toUpperCase()} 
                        (${(result.duration / 1000).toFixed(3)}s)
                        ${result.error ? `<br><small style="color: #dc3545;">错误: ${result.error}</small>` : ''}
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('')}
</body>
</html>`;
  }

  /**
   * 生成JUnit XML内容
   */
  generateJUnitContent() {
    const { summary, suites } = this.results;
    
    let xmlContent = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xmlContent += `<testsuites name="TestNet Tests" tests="${summary.total}" failures="${summary.failed}" time="${(summary.duration / 1000).toFixed(3)}">\n`;

    for (const suite of suites) {
      xmlContent += `  <testsuite name="${suite.name}" tests="${suite.total}" failures="${suite.failed}" time="${(suite.duration / 1000).toFixed(3)}">\n`;
      
      for (const result of suite.results) {
        xmlContent += `    <testcase name="${result.name}" classname="${suite.type}" time="${(result.duration / 1000).toFixed(3)}"`;
        
        if (result.status === 'failed') {
          xmlContent += `>\n      <failure message="${result.error || 'Test failed'}">${result.error || 'Test failed'}</failure>\n    </testcase>\n`;
        } else {
          xmlContent += `/>\n`;
        }
      }
      
      xmlContent += `  </testsuite>\n`;
    }

    xmlContent += `</testsuites>\n`;
    return xmlContent;
  }

  /**
   * 显示测试结果
   */
  displayResults() {
    console.log(chalk.blue('\n📊 测试结果摘要:'));
    console.log(chalk.white(`  总测试数: ${this.results.summary.total}`));
    console.log(chalk.green(`  通过: ${this.results.summary.passed}`));
    console.log(chalk.red(`  失败: ${this.results.summary.failed}`));
    console.log(chalk.yellow(`  跳过: ${this.results.summary.skipped}`));
    console.log(chalk.white(`  总耗时: ${(this.results.summary.duration / 1000).toFixed(2)}s`));

    const passRate = this.results.summary.total > 0 ? 
      ((this.results.summary.passed / this.results.summary.total) * 100).toFixed(1) : 0;
    
    console.log(chalk.white(`  通过率: ${passRate}%`));

    if (this.results.summary.failed > 0) {
      console.log(chalk.red('\n❌ 失败的测试:'));
      for (const suite of this.results.suites) {
        const failedTests = suite.results.filter(r => r.status === 'failed');
        if (failedTests.length > 0) {
          console.log(chalk.red(`  ${suite.name}:`));
          for (const test of failedTests) {
            console.log(chalk.red(`    - ${test.name}: ${test.error}`));
          }
        }
      }
    }

    console.log(chalk.green('\n✅ 测试执行完成!'));
  }
}

module.exports = TestExecutor;
/**
 * 测试结果分析和验证工具
 * 负责分析测试结果、生成洞察和验证测试质量
 */

const fs = require('fs').promises;
const path = require('path');
const chalk = require('chalk');
const moment = require('moment');

class TestResultAnalyzer {
  constructor(config = {}) {
    this.config = {
      reportsDir: path.join(__dirname, '..', 'test-reports'),
      analysisDir: path.join(__dirname, '..', 'test-reports', 'analysis'),
      ...config
    };

    this.analysisResults = {
      timestamp: new Date(),
      summary: {},
      trends: {},
      insights: [],
      recommendations: [],
      qualityMetrics: {},
      performance: {},
      reliability: {},
      coverage: {},
      anomalies: []
    };
  }

  /**
   * 分析测试结果
   * @param {Array} testResults - 测试结果数组
   */
  async analyzeTestResults(testResults = []) {
    console.log(chalk.blue('🔍 开始分析测试结果...'));

    try {
      // 确保分析目录存在
      await this.ensureDirectories();

      // 加载测试结果
      const results = testResults.length > 0 ? testResults : await this.loadTestResults();
      
      if (results.length === 0) {
        console.warn(chalk.yellow('⚠️ 未找到测试结果数据'));
        return this.analysisResults;
      }

      // 执行各项分析
      await this.analyzeSummary(results);
      await this.analyzeTrends(results);
      await this.analyzePerformance(results);
      await this.analyzeReliability(results);
      await this.analyzeCoverage(results);
      await this.analyzeAnomalies(results);
      await this.generateInsights(results);
      await this.generateRecommendations(results);

      // 保存分析结果
      await this.saveAnalysisResults();

      // 显示分析报告
      this.displayAnalysisReport();

      return this.analysisResults;

    } catch (error) {
      console.error(chalk.red('❌ 测试结果分析失败:'), error.message);
      throw error;
    }
  }

  /**
   * 分析测试摘要
   */
  async analyzeSummary(results) {
    console.log(chalk.gray('  📊 分析测试摘要...'));

    const summary = {
      total: results.length,
      passed: results.filter(r => r.status === 'passed').length,
      failed: results.filter(r => r.status === 'failed').length,
      skipped: results.filter(r => r.status === 'skipped').length,
      passRate: 0,
      avgDuration: 0,
      totalDuration: 0
    };

    summary.passRate = summary.total > 0 ? (summary.passed / summary.total) * 100 : 0;
    summary.totalDuration = results.reduce((sum, r) => sum + (r.duration || 0), 0);
    summary.avgDuration = summary.total > 0 ? summary.totalDuration / summary.total : 0;

    // 按测试套件分析
    const suites = {};
    results.forEach(result => {
      const suiteName = result.suite || 'unknown';
      if (!suites[suiteName]) {
        suites[suiteName] = { total: 0, passed: 0, failed: 0, skipped: 0 };
      }
      suites[suiteName].total++;
      if (result.status === 'passed') suites[suiteName].passed++;
      else if (result.status === 'failed') suites[suiteName].failed++;
      else if (result.status === 'skipped') suites[suiteName].skipped++;
    });

    this.analysisResults.summary = {
      ...summary,
      suites,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 分析趋势
   */
  async analyzeTrends(results) {
    console.log(chalk.gray('  📈 分析测试趋势...'));

    // 按时间分析
    const timeAnalysis = {};
    results.forEach(result => {
      const hour = moment(result.timestamp || Date.now()).format('HH:00');
      if (!timeAnalysis[hour]) {
        timeAnalysis[hour] = { total: 0, passed: 0, failed: 0 };
      }
      timeAnalysis[hour].total++;
      if (result.status === 'passed') timeAnalysis[hour].passed++;
      else if (result.status === 'failed') timeAnalysis[hour].failed++;
    });

    // 按测试类型分析
    const typeAnalysis = {};
    results.forEach(result => {
      const type = result.type || 'unknown';
      if (!typeAnalysis[type]) {
        typeAnalysis[type] = { total: 0, passed: 0, failed: 0, avgDuration: 0 };
      }
      typeAnalysis[type].total++;
      if (result.status === 'passed') typeAnalysis[type].passed++;
      else if (result.status === 'failed') typeAnalysis[type].failed++;
      typeAnalysis[type].avgDuration += result.duration || 0;
    });

    // 计算平均持续时间
    Object.keys(typeAnalysis).forEach(type => {
      const data = typeAnalysis[type];
      data.avgDuration = data.total > 0 ? data.avgDuration / data.total : 0;
      data.passRate = data.total > 0 ? (data.passed / data.total) * 100 : 0;
    });

    this.analysisResults.trends = {
      timeDistribution: timeAnalysis,
      typeDistribution: typeAnalysis,
      stability: this.calculateStability(results)
    };
  }

  /**
   * 分析性能
   */
  async analyzePerformance(results) {
    console.log(chalk.gray('  ⚡ 分析测试性能...'));

    const durations = results.map(r => r.duration || 0).filter(d => d > 0);
    const sortedDurations = durations.sort((a, b) => a - b);

    const performance = {
      avgDuration: durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0,
      medianDuration: sortedDurations.length > 0 ? 
        sortedDurations[Math.floor(sortedDurations.length / 2)] : 0,
      minDuration: sortedDurations.length > 0 ? sortedDurations[0] : 0,
      maxDuration: sortedDurations.length > 0 ? sortedDurations[sortedDurations.length - 1] : 0,
      p95Duration: sortedDurations.length > 0 ? 
        sortedDurations[Math.floor(sortedDurations.length * 0.95)] : 0,
      p99Duration: sortedDurations.length > 0 ? 
        sortedDurations[Math.floor(sortedDurations.length * 0.99)] : 0
    };

    // 识别慢测试
    const slowTests = results
      .filter(r => r.duration > performance.p95Duration)
      .map(r => ({
        name: r.name,
        duration: r.duration,
        threshold: performance.p95Duration
      }));

    // 性能回归检测
    const performanceRegression = this.detectPerformanceRegression(results);

    this.analysisResults.performance = {
      ...performance,
      slowTests,
      regression: performanceRegression,
      bottlenecks: this.identifyBottlenecks(results)
    };
  }

  /**
   * 分析可靠性
   */
  async analyzeReliability(results) {
    console.log(chalk.gray('  🛡️ 分析测试可靠性...'));

    // 失败率分析
    const failureRate = results.length > 0 ? (results.filter(r => r.status === 'failed').length / results.length) * 100 : 0;

    // 稳定性分析
    const stability = this.calculateStability(results);

    //  flaky测试检测
    const flakyTests = await this.detectFlakyTests(results);

    // 错误模式分析
    const errorPatterns = this.analyzeErrorPatterns(results);

    this.analysisResults.reliability = {
      failureRate,
      stability,
      flakyTests,
      errorPatterns,
      healthScore: this.calculateHealthScore(results)
    };
  }

  /**
   * 分析覆盖率
   */
  async analyzeCoverage(results) {
    console.log(chalk.gray('  📋 分析测试覆盖率...'));

    // 加载覆盖率数据
    const coverageData = await this.loadCoverageData();
    
    if (!coverageData) {
      this.analysisResults.coverage = {
        available: false,
        message: '覆盖率数据不可用'
      };
      return;
    }

    // 分析覆盖率指标
    const coverage = {
      lines: coverageData.total?.lines?.pct || 0,
      statements: coverageData.total?.statements?.pct || 0,
      functions: coverageData.total?.functions?.pct || 0,
      branches: coverageData.total?.branches?.pct || 0
    };

    // 识别低覆盖率文件
    const lowCoverageFiles = Object.entries(coverageData)
      .filter(([key, value]) => key !== 'total')
      .filter(([key, value]) => value.lines?.pct < 80)
      .map(([file, data]) => ({
        file,
        lineCoverage: data.lines?.pct || 0,
        statementCoverage: data.statements?.pct || 0
      }));

    this.analysisResults.coverage = {
      available: true,
      overall: coverage,
      lowCoverageFiles,
      trends: this.analyzeCoverageTrends(coverageData)
    };
  }

  /**
   * 分析异常
   */
  async analyzeAnomalies(results) {
    console.log(chalk.gray('  🚨 检测测试异常...'));

    const anomalies = [];

    // 检测异常失败率
    const failureRate = results.length > 0 ? (results.filter(r => r.status === 'failed').length / results.length) * 100 : 0;
    if (failureRate > 20) {
      anomalies.push({
        type: 'high_failure_rate',
        severity: 'high',
        message: `测试失败率过高: ${failureRate.toFixed(1)}%`,
        value: failureRate,
        threshold: 20
      });
    }

    // 检测异常执行时间
    const avgDuration = results.length > 0 ? 
      results.reduce((sum, r) => sum + (r.duration || 0), 0) / results.length : 0;
    if (avgDuration > 30000) { // 30秒
      anomalies.push({
        type: 'slow_execution',
        severity: 'medium',
        message: `测试执行时间过长: ${(avgDuration / 1000).toFixed(1)}秒`,
        value: avgDuration,
        threshold: 30000
      });
    }

    // 检测重复失败
    const failedTests = results.filter(r => r.status === 'failed');
    const failureCounts = {};
    failedTests.forEach(test => {
      const key = test.name || test.file;
      failureCounts[key] = (failureCounts[key] || 0) + 1;
    });

    Object.entries(failureCounts).forEach(([test, count]) => {
      if (count > 3) {
        anomalies.push({
          type: 'repeated_failures',
          severity: 'high',
          message: `测试 "${test}" 重复失败 ${count} 次`,
          value: count,
          threshold: 3,
          test
        });
      }
    });

    this.analysisResults.anomalies = anomalies;
  }

  /**
   * 生成洞察
   */
  async generateInsights(results) {
    console.log(chalk.gray('  💡 生成测试洞察...'));

    const insights = [];

    // 基于通过率的洞察
    const passRate = results.length > 0 ? (results.filter(r => r.status === 'passed').length / results.length) * 100 : 0;
    if (passRate >= 95) {
      insights.push({
        category: 'quality',
        type: 'positive',
        title: '优秀的测试质量',
        description: `测试通过率达到 ${passRate.toFixed(1)}%，表明代码质量良好。`,
        impact: 'high'
      });
    } else if (passRate < 80) {
      insights.push({
        category: 'quality',
        type: 'warning',
        title: '测试质量需要改进',
        description: `测试通过率仅为 ${passRate.toFixed(1)}%，需要关注代码质量。`,
        impact: 'high'
      });
    }

    // 基于执行时间的洞察
    const avgDuration = results.length > 0 ? 
      results.reduce((sum, r) => sum + (r.duration || 0), 0) / results.length : 0;
    if (avgDuration > 10000) {
      insights.push({
        category: 'performance',
        type: 'warning',
        title: '测试执行效率有待提升',
        description: `平均测试执行时间为 ${(avgDuration / 1000).toFixed(1)}秒，建议优化测试效率。`,
        impact: 'medium'
      });
    }

    // 基于失败模式的洞察
    const errorTypes = {};
    results.filter(r => r.status === 'failed').forEach(r => {
      const errorType = this.categorizeError(r.error);
      errorTypes[errorType] = (errorTypes[errorType] || 0) + 1;
    });

    const topErrorType = Object.entries(errorTypes)
      .sort(([,a], [,b]) => b - a)[0];

    if (topErrorType && topErrorType[1] > 1) {
      insights.push({
        category: 'reliability',
        type: 'warning',
        title: '发现重复性错误',
        description: `${topErrorType[0]} 错误出现 ${topErrorType[1]} 次，建议优先修复。`,
        impact: 'medium'
      });
    }

    this.analysisResults.insights = insights;
  }

  /**
   * 生成建议
   */
  async generateRecommendations(results) {
    console.log(chalk.gray('  🎯 生成改进建议...'));

    const recommendations = [];

    // 基于失败率的建议
    const failureRate = results.length > 0 ? (results.filter(r => r.status === 'failed').length / results.length) * 100 : 0;
    if (failureRate > 10) {
      recommendations.push({
        category: 'quality',
        priority: 'high',
        title: '提高代码质量',
        description: '测试失败率过高，建议加强代码审查和单元测试。',
        actions: [
          '增加代码审查环节',
          '编写更多单元测试',
          '修复已知缺陷',
          '改进错误处理'
        ]
      });
    }

    // 基于执行时间的建议
    const slowTests = results.filter(r => r.duration > 15000); // 15秒
    if (slowTests.length > 0) {
      recommendations.push({
        category: 'performance',
        priority: 'medium',
        title: '优化测试性能',
        description: `发现 ${slowTests.length} 个执行时间过长的测试，建议优化。`,
        actions: [
          '使用测试并行化',
          '优化数据库查询',
          '减少外部依赖',
          '使用模拟数据'
        ]
      });
    }

    // 基于覆盖率的建议
    const coverageData = await this.loadCoverageData();
    if (coverageData && coverageData.total?.lines?.pct < 80) {
      recommendations.push({
        category: 'coverage',
        priority: 'high',
        title: '提高测试覆盖率',
        description: `当前测试覆盖率为 ${coverageData.total.lines.pct.toFixed(1)}%，建议提高到 80% 以上。`,
        actions: [
          '编写缺失的测试用例',
          '增加边界条件测试',
          '测试异常处理逻辑',
          '覆盖关键业务逻辑'
        ]
      });
    }

    // 基于可靠性的建议
    const flakyTests = await this.detectFlakyTests(results);
    if (flakyTests.length > 0) {
      recommendations.push({
        category: 'reliability',
        priority: 'high',
        title: '修复不稳定的测试',
        description: `发现 ${flakyTests.length} 个不稳定的测试，需要修复以提高测试可靠性。`,
        actions: [
          '检查测试环境依赖',
          '增加适当的等待时间',
          '使用稳定的测试数据',
          '修复竞态条件'
        ]
      });
    }

    this.analysisResults.recommendations = recommendations;
  }

  /**
   * 加载测试结果
   */
  async loadTestResults() {
    const reportsDir = this.config.reportsDir;
    const jsonDir = path.join(reportsDir, 'json');
    
    try {
      const files = await fs.readdir(jsonDir);
      const jsonFiles = files.filter(f => f.endsWith('.json')).sort().reverse();
      
      if (jsonFiles.length === 0) {
        return [];
      }

      const latestFile = jsonFiles[0];
      const filePath = path.join(jsonDir, latestFile);
      const content = await fs.readFile(filePath, 'utf-8');
      const data = JSON.parse(content);

      // 提取测试结果
      const results = [];
      if (data.suites) {
        data.suites.forEach(suite => {
          if (suite.results) {
            suite.results.forEach(result => {
              results.push({
                ...result,
                suite: suite.name,
                type: suite.type,
                timestamp: data.timestamp || Date.now()
              });
            });
          }
        });
      }

      return results;

    } catch (error) {
      console.warn('无法加载测试结果:', error.message);
      return [];
    }
  }

  /**
   * 加载覆盖率数据
   */
  async loadCoverageData() {
    const coverageDir = path.join(this.config.reportsDir, 'coverage');
    
    try {
      const files = await fs.readdir(coverageDir);
      const coverageFiles = files.filter(f => f.includes('coverage') && f.endsWith('.json'));
      
      if (coverageFiles.length === 0) {
        return null;
      }

      const latestFile = coverageFiles.sort().reverse()[0];
      const filePath = path.join(coverageDir, latestFile);
      const content = await fs.readFile(filePath, 'utf-8');
      
      return JSON.parse(content);

    } catch (error) {
      return null;
    }
  }

  /**
   * 计算稳定性
   */
  calculateStability(results) {
    const total = results.length;
    const passed = results.filter(r => r.status === 'passed').length;
    
    return {
      score: total > 0 ? (passed / total) * 100 : 0,
      rating: total > 0 ? (passed / total) >= 0.9 ? 'excellent' : 
               (passed / total) >= 0.8 ? 'good' : 
               (passed / total) >= 0.7 ? 'fair' : 'poor' : 'unknown'
    };
  }

  /**
   * 检测性能回归
   */
  detectPerformanceRegression(results) {
    // 这里可以实现与历史数据的比较
    // 简化实现：检测异常慢的测试
    const durations = results.map(r => r.duration || 0).filter(d => d > 0);
    if (durations.length === 0) return null;

    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    const slowTests = results.filter(r => (r.duration || 0) > avg * 2);

    return {
      detected: slowTests.length > 0,
      slowTestsCount: slowTests.length,
      averageDuration: avg,
      threshold: avg * 2
    };
  }

  /**
   * 识别瓶颈
   */
  identifyBottlenecks(results) {
    const bottlenecks = [];
    
    // 按测试套件分析执行时间
    const suiteDurations = {};
    results.forEach(result => {
      const suite = result.suite || 'unknown';
      if (!suiteDurations[suite]) {
        suiteDurations[suite] = { total: 0, count: 0 };
      }
      suiteDurations[suite].total += result.duration || 0;
      suiteDurations[suite].count++;
    });

    Object.entries(suiteDurations).forEach(([suite, data]) => {
      const avgDuration = data.total / data.count;
      if (avgDuration > 10000) { // 10秒
        bottlenecks.push({
          type: 'slow_suite',
          name: suite,
          averageDuration: avgDuration,
          impact: 'medium'
        });
      }
    });

    return bottlenecks;
  }

  /**
   * 检测 flaky 测试
   */
  async detectFlakyTests(results) {
    // 简化实现：检测执行时间异常波动的测试
    const testDurations = {};
    
    results.forEach(result => {
      const testName = result.name || result.file;
      if (!testDurations[testName]) {
        testDurations[testName] = [];
      }
      testDurations[testName].push(result.duration || 0);
    });

    const flakyTests = [];
    Object.entries(testDurations).forEach(([testName, durations]) => {
      if (durations.length > 1) {
        const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
        const variance = durations.reduce((sum, d) => sum + Math.pow(d - avg, 2), 0) / durations.length;
        const stdDev = Math.sqrt(variance);
        
        // 如果标准差超过平均值的50%，认为是 flaky 测试
        if (stdDev > avg * 0.5) {
          flakyTests.push({
            name: testName,
            averageDuration: avg,
            standardDeviation: stdDev,
            coefficientOfVariation: (stdDev / avg) * 100
          });
        }
      }
    });

    return flakyTests;
  }

  /**
   * 分析错误模式
   */
  analyzeErrorPatterns(results) {
    const patterns = {};
    
    results.filter(r => r.status === 'failed').forEach(result => {
      const error = result.error || 'Unknown error';
      const category = this.categorizeError(error);
      
      if (!patterns[category]) {
        patterns[category] = { count: 0, examples: [] };
      }
      
      patterns[category].count++;
      if (patterns[category].examples.length < 3) {
        patterns[category].examples.push(error);
      }
    });

    return patterns;
  }

  /**
   * 分类错误
   */
  categorizeError(error) {
    const errorStr = (error || '').toLowerCase();
    
    if (errorStr.includes('timeout')) return 'timeout';
    if (errorStr.includes('network') || errorStr.includes('connection')) return 'network';
    if (errorStr.includes('database') || errorStr.includes('sql')) return 'database';
    if (errorStr.includes('assertion') || errorStr.includes('expect')) return 'assertion';
    if (errorStr.includes('permission') || errorStr.includes('unauthorized')) return 'permission';
    if (errorStr.includes('validation') || errorStr.includes('invalid')) return 'validation';
    if (errorStr.includes('memory') || errorStr.includes('heap')) return 'memory';
    
    return 'other';
  }

  /**
   * 计算健康分数
   */
  calculateHealthScore(results) {
    const total = results.length;
    if (total === 0) return 0;

    const passed = results.filter(r => r.status === 'passed').length;
    const passRate = (passed / total) * 100;
    
    // 基于通过率计算基础分数
    let score = passRate;
    
    // 根据失败率调整
    const failureRate = 100 - passRate;
    if (failureRate > 20) score -= 20;
    else if (failureRate > 10) score -= 10;
    else if (failureRate > 5) score -= 5;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * 分析覆盖率趋势
   */
  analyzeCoverageTrends(coverageData) {
    // 这里可以实现与历史覆盖率数据的比较
    // 简化实现：返回当前覆盖率状态
    return {
      current: {
        lines: coverageData.total?.lines?.pct || 0,
        statements: coverageData.total?.statements?.pct || 0,
        functions: coverageData.total?.functions?.pct || 0,
        branches: coverageData.total?.branches?.pct || 0
      },
      trend: 'stable', // stable, improving, declining
      target: 80
    };
  }

  /**
   * 确保目录存在
   */
  async ensureDirectories() {
    const dirs = [this.config.analysisDir];
    
    for (const dir of dirs) {
      try {
        await fs.mkdir(dir, { recursive: true });
      } catch (error) {
        console.warn(`创建目录失败 ${dir}:`, error.message);
      }
    }
  }

  /**
   * 保存分析结果
   */
  async saveAnalysisResults() {
    const filePath = path.join(this.config.analysisDir, `analysis-${Date.now()}.json`);
    
    const data = {
      ...this.analysisResults,
      metadata: {
        generatedAt: new Date().toISOString(),
        version: '1.0.0',
        analyzer: 'TestResultAnalyzer'
      }
    };

    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
    console.log(chalk.green(`  分析结果已保存: ${filePath}`));
  }

  /**
   * 显示分析报告
   */
  displayAnalysisReport() {
    console.log(chalk.blue('\n📊 测试分析报告:'));
    
    // 显示摘要
    const summary = this.analysisResults.summary;
    if (summary) {
      console.log(chalk.white(`  通过率: ${summary.passRate?.toFixed(1)}%`));
      console.log(chalk.white(`  平均执行时间: ${(summary.avgDuration / 1000).toFixed(2)}秒`));
      console.log(chalk.white(`  总执行时间: ${(summary.totalDuration / 1000).toFixed(2)}秒`));
    }

    // 显示异常
    if (this.analysisResults.anomalies.length > 0) {
      console.log(chalk.red('\n🚨 检测到异常:'));
      this.analysisResults.anomalies.forEach(anomaly => {
        console.log(chalk.red(`  - ${anomaly.message}`));
      });
    }

    // 显示洞察
    if (this.analysisResults.insights.length > 0) {
      console.log(chalk.blue('\n💡 关键洞察:'));
      this.analysisResults.insights.forEach(insight => {
        const color = insight.type === 'positive' ? chalk.green : 
                     insight.type === 'warning' ? chalk.yellow : chalk.white;
        console.log(color(`  - ${insight.title}: ${insight.description}`));
      });
    }

    // 显示建议
    if (this.analysisResults.recommendations.length > 0) {
      console.log(chalk.blue('\n🎯 改进建议:'));
      this.analysisResults.recommendations.forEach(rec => {
        const priorityColor = rec.priority === 'high' ? chalk.red : 
                             rec.priority === 'medium' ? chalk.yellow : chalk.white;
        console.log(priorityColor(`  - ${rec.title} (${rec.priority})`));
        console.log(chalk.gray(`    ${rec.description}`));
      });
    }
  }
}

module.exports = TestResultAnalyzer;
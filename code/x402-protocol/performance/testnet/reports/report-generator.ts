/**
 * X402协议性能测试报告生成器
 * 生成详细的性能测试报告和优化建议
 */

import { BenchmarkResult } from '../benchmarks/benchmark-runner';
import { ConcurrentTestResult } from '../concurrent-tests/concurrent-payment-tester';
import { PerformanceMetrics } from '../monitoring/performance-monitor';
import { OptimizationMetrics } from '../optimization/network-optimizer';

export interface TestReport {
  testInfo: {
    testName: string;
    testType: 'benchmark' | 'concurrent' | 'optimization' | 'comprehensive';
    startTime: Date;
    endTime: Date;
    duration: number;
    environment: string;
    version: string;
  };
  summary: {
    totalTests: number;
    passedTests: number;
    failedTests: number;
    overallScore: number;
    criticalIssues: string[];
    recommendations: string[];
  };
  benchmarkResults: BenchmarkResult[];
  concurrentResults: ConcurrentTestResult[];
  performanceMetrics: PerformanceMetrics[];
  optimizationMetrics: OptimizationMetrics[];
  analysis: {
    performanceTrends: any;
    bottlenecks: BottleneckAnalysis[];
    scalabilityAnalysis: ScalabilityAnalysis;
    recommendations: DetailedRecommendation[];
  };
  charts: ChartData[];
}

export interface BottleneckAnalysis {
  component: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  issue: string;
  impact: string;
  suggestion: string;
}

export interface ScalabilityAnalysis {
  currentCapacity: number;
  maxCapacity: number;
  scalingFactor: number;
  bottleneckComponents: string[];
  recommendations: string[];
}

export interface DetailedRecommendation {
  priority: 'low' | 'medium' | 'high' | 'critical';
  category: 'performance' | 'scalability' | 'reliability' | 'security';
  title: string;
  description: string;
  impact: string;
  effort: 'low' | 'medium' | 'high';
  implementation: string[];
  expectedImprovement: string;
}

export interface ChartData {
  type: 'line' | 'bar' | 'pie' | 'area';
  title: string;
  data: any;
  description: string;
}

export class PerformanceReportGenerator {
  private reports: TestReport[] = [];

  /**
   * 生成综合性能测试报告
   */
  generateComprehensiveReport(
    testName: string,
    benchmarkResults: BenchmarkResult[],
    concurrentResults: ConcurrentTestResult[],
    performanceMetrics: PerformanceMetrics[],
    optimizationMetrics: OptimizationMetrics[],
    environment: string = 'testnet',
    version: string = '1.0.0'
  ): TestReport {
    const startTime = new Date();
    
    const report: TestReport = {
      testInfo: {
        testName,
        testType: 'comprehensive',
        startTime,
        endTime: new Date(),
        duration: 0,
        environment,
        version
      },
      summary: this.generateSummary(benchmarkResults, concurrentResults, performanceMetrics),
      benchmarkResults,
      concurrentResults,
      performanceMetrics,
      optimizationMetrics,
      analysis: this.performAnalysis(benchmarkResults, concurrentResults, performanceMetrics, optimizationMetrics),
      charts: this.generateChartData(benchmarkResults, concurrentResults, performanceMetrics, optimizationMetrics)
    };

    report.testInfo.duration = report.testInfo.endTime.getTime() - report.testInfo.startTime.getTime();
    this.reports.push(report);

    return report;
  }

  /**
   * 生成基准测试报告
   */
  generateBenchmarkReport(
    testName: string,
    results: BenchmarkResult[],
    environment: string = 'testnet'
  ): TestReport {
    const startTime = new Date();
    
    const report: TestReport = {
      testInfo: {
        testName,
        testType: 'benchmark',
        startTime,
        endTime: new Date(),
        duration: 0,
        environment,
        version: '1.0.0'
      },
      summary: this.generateBenchmarkSummary(results),
      benchmarkResults: results,
      concurrentResults: [],
      performanceMetrics: [],
      optimizationMetrics: [],
      analysis: this.analyzeBenchmarkResults(results),
      charts: this.generateBenchmarkChartData(results)
    };

    report.testInfo.duration = report.testInfo.endTime.getTime() - report.testInfo.startTime.getTime();
    this.reports.push(report);

    return report;
  }

  /**
   * 生成并发测试报告
   */
  generateConcurrentReport(
    testName: string,
    results: ConcurrentTestResult[],
    environment: string = 'testnet'
  ): TestReport {
    const startTime = new Date();
    
    const report: TestReport = {
      testInfo: {
        testName,
        testType: 'concurrent',
        startTime,
        endTime: new Date(),
        duration: 0,
        environment,
        version: '1.0.0'
      },
      summary: this.generateConcurrentSummary(results),
      benchmarkResults: [],
      concurrentResults: results,
      performanceMetrics: [],
      optimizationMetrics: [],
      analysis: this.analyzeConcurrentResults(results),
      charts: this.generateConcurrentChartData(results)
    };

    report.testInfo.duration = report.testInfo.endTime.getTime() - report.testInfo.startTime.getTime();
    this.reports.push(report);

    return report;
  }

  /**
   * 生成优化报告
   */
  generateOptimizationReport(
    testName: string,
    optimizationMetrics: OptimizationMetrics[],
    environment: string = 'testnet'
  ): TestReport {
    const startTime = new Date();
    
    const report: TestReport = {
      testInfo: {
        testName,
        testType: 'optimization',
        startTime,
        endTime: new Date(),
        duration: 0,
        environment,
        version: '1.0.0'
      },
      summary: this.generateOptimizationSummary(optimizationMetrics),
      benchmarkResults: [],
      concurrentResults: [],
      performanceMetrics: [],
      optimizationMetrics,
      analysis: this.analyzeOptimizationResults(optimizationMetrics),
      charts: this.generateOptimizationChartData(optimizationMetrics)
    };

    report.testInfo.duration = report.testInfo.endTime.getTime() - report.testInfo.startTime.getTime();
    this.reports.push(report);

    return report;
  }

  /**
   * 生成测试摘要
   */
  private generateSummary(
    benchmarkResults: BenchmarkResult[],
    concurrentResults: ConcurrentTestResult[],
    performanceMetrics: PerformanceMetrics[]
  ): TestReport['summary'] {
    const totalTests = benchmarkResults.length + concurrentResults.length;
    const passedTests = benchmarkResults.filter(r => r.successRate > 0.95).length +
                       concurrentResults.filter(r => r.errorRate < 0.05).length;
    const failedTests = totalTests - passedTests;

    const criticalIssues: string[] = [];
    const recommendations: string[] = [];

    // 分析基准测试结果
    benchmarkResults.forEach(result => {
      if (result.successRate < 0.95) {
        criticalIssues.push(`${result.testName} 成功率过低: ${(result.successRate * 100).toFixed(1)}%`);
      }
      if (result.averageLatency > 1000) {
        criticalIssues.push(`${result.testName} 平均延迟过高: ${result.averageLatency.toFixed(1)}ms`);
      }
    });

    // 分析并发测试结果
    concurrentResults.forEach(result => {
      if (result.errorRate > 0.05) {
        criticalIssues.push(`${result.testName} 错误率过高: ${(result.errorRate * 100).toFixed(1)}%`);
      }
      if (result.p95ResponseTime > 2000) {
        criticalIssues.push(`${result.testName} P95响应时间过长: ${result.p95ResponseTime.toFixed(1)}ms`);
      }
    });

    // 生成总体建议
    if (criticalIssues.length === 0) {
      recommendations.push('系统性能表现良好，建议继续监控');
    } else {
      recommendations.push('发现性能问题，建议优先解决关键问题');
      recommendations.push('考虑增加系统资源或优化关键路径');
    }

    const overallScore = this.calculateOverallScore(benchmarkResults, concurrentResults);

    return {
      totalTests,
      passedTests,
      failedTests,
      overallScore,
      criticalIssues,
      recommendations
    };
  }

  /**
   * 生成基准测试摘要
   */
  private generateBenchmarkSummary(results: BenchmarkResult[]): TestReport['summary'] {
    const totalTests = results.length;
    const passedTests = results.filter(r => r.successRate > 0.95).length;
    const failedTests = totalTests - passedTests;

    const criticalIssues: string[] = [];
    const recommendations: string[] = [];

    results.forEach(result => {
      if (result.successRate < 0.95) {
        criticalIssues.push(`${result.testName} 成功率过低`);
      }
      if (result.averageLatency > 500) {
        criticalIssues.push(`${result.testName} 延迟过高`);
      }
    });

    if (criticalIssues.length === 0) {
      recommendations.push('基准测试结果良好');
    } else {
      recommendations.push('需要优化性能瓶颈');
    }

    const overallScore = results.reduce((sum, r) => sum + r.successRate, 0) / results.length * 100;

    return {
      totalTests,
      passedTests,
      failedTests,
      overallScore,
      criticalIssues,
      recommendations
    };
  }

  /**
   * 生成并发测试摘要
   */
  private generateConcurrentSummary(results: ConcurrentTestResult[]): TestReport['summary'] {
    const totalTests = results.length;
    const passedTests = results.filter(r => r.errorRate < 0.05).length;
    const failedTests = totalTests - passedTests;

    const criticalIssues: string[] = [];
    const recommendations: string[] = [];

    results.forEach(result => {
      if (result.errorRate > 0.05) {
        criticalIssues.push(`${result.testName} 错误率过高`);
      }
      if (result.p95ResponseTime > 2000) {
        criticalIssues.push(`${result.testName} 响应时间过长`);
      }
    });

    if (criticalIssues.length === 0) {
      recommendations.push('并发处理能力良好');
    } else {
      recommendations.push('需要提升并发处理能力');
    }

    const overallScore = results.reduce((sum, r) => sum + (1 - r.errorRate), 0) / results.length * 100;

    return {
      totalTests,
      passedTests,
      failedTests,
      overallScore,
      criticalIssues,
      recommendations
    };
  }

  /**
   * 生成优化测试摘要
   */
  private generateOptimizationSummary(optimizationMetrics: OptimizationMetrics[]): TestReport['summary'] {
    const totalTests = optimizationMetrics.length;
    const passedTests = optimizationMetrics.filter(m => m.optimizationGain > 0).length;
    const failedTests = totalTests - passedTests;

    const criticalIssues: string[] = [];
    const recommendations: string[] = [];

    optimizationMetrics.forEach(metric => {
      if (metric.errorRate > 0.05) {
        criticalIssues.push(`优化后错误率过高: ${(metric.errorRate * 100).toFixed(1)}%`);
      }
      if (metric.optimizationGain < 0) {
        criticalIssues.push(`优化效果为负: ${metric.optimizationGain.toFixed(1)}%`);
      }
    });

    if (criticalIssues.length === 0) {
      recommendations.push('网络优化效果良好');
    } else {
      recommendations.push('需要调整优化策略');
    }

    const overallScore = optimizationMetrics.reduce((sum, m) => sum + Math.max(0, m.optimizationGain), 0) / optimizationMetrics.length;

    return {
      totalTests,
      passedTests,
      failedTests,
      overallScore,
      criticalIssues,
      recommendations
    };
  }

  /**
   * 执行详细分析
   */
  private performAnalysis(
    benchmarkResults: BenchmarkResult[],
    concurrentResults: ConcurrentTestResult[],
    performanceMetrics: PerformanceMetrics[],
    optimizationMetrics: OptimizationMetrics[]
  ): TestReport['analysis'] {
    return {
      performanceTrends: this.analyzePerformanceTrends(performanceMetrics),
      bottlenecks: this.identifyBottlenecks(benchmarkResults, concurrentResults, performanceMetrics),
      scalabilityAnalysis: this.analyzeScalability(concurrentResults),
      recommendations: this.generateDetailedRecommendations(benchmarkResults, concurrentResults, performanceMetrics, optimizationMetrics)
    };
  }

  /**
   * 分析性能趋势
   */
  private analyzePerformanceTrends(performanceMetrics: PerformanceMetrics[]): any {
    if (performanceMetrics.length < 10) {
      return { message: '数据不足，无法分析趋势' };
    }

    const recent = performanceMetrics.slice(-10);
    const older = performanceMetrics.slice(-20, -10);

    const trends = {
      cpuUsage: this.calculateTrend(recent.map(m => m.cpuUsage), older.map(m => m.cpuUsage)),
      memoryUsage: this.calculateTrend(recent.map(m => m.memoryUsage), older.map(m => m.memoryUsage)),
      responseTime: this.calculateTrend(recent.map(m => m.responseTime), older.map(m => m.responseTime)),
      throughput: this.calculateTrend(recent.map(m => m.throughput), older.map(m => m.throughput))
    };

    return trends;
  }

  /**
   * 计算趋势
   */
  private calculateTrend(recent: number[], older: number[]): string {
    if (older.length === 0) return 'unknown';
    
    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
    
    const change = ((recentAvg - olderAvg) / olderAvg) * 100;
    
    if (Math.abs(change) < 5) return 'stable';
    return change > 0 ? 'increasing' : 'decreasing';
  }

  /**
   * 识别性能瓶颈
   */
  private identifyBottlenecks(
    benchmarkResults: BenchmarkResult[],
    concurrentResults: ConcurrentTestResult[],
    performanceMetrics: PerformanceMetrics[]
  ): BottleneckAnalysis[] {
    const bottlenecks: BottleneckAnalysis[] = [];

    // 分析基准测试瓶颈
    benchmarkResults.forEach(result => {
      if (result.averageLatency > 500) {
        bottlenecks.push({
          component: result.testName,
          severity: result.averageLatency > 1000 ? 'critical' : 'high',
          issue: '响应延迟过高',
          impact: '影响用户体验，可能导致超时',
          suggestion: '优化算法复杂度，增加缓存机制'
        });
      }

      if (result.memoryUsage > 100 * 1024 * 1024) { // 100MB
        bottlenecks.push({
          component: result.testName,
          severity: 'medium',
          issue: '内存使用过高',
          impact: '可能导致内存不足错误',
          suggestion: '优化内存管理，检查内存泄漏'
        });
      }
    });

    // 分析并发测试瓶颈
    concurrentResults.forEach(result => {
      if (result.errorRate > 0.05) {
        bottlenecks.push({
          component: result.testName,
          severity: result.errorRate > 0.1 ? 'critical' : 'high',
          issue: '错误率过高',
          impact: '影响系统稳定性和可靠性',
          suggestion: '检查错误日志，优化错误处理机制'
        });
      }

      if (result.p95ResponseTime > 2000) {
        bottlenecks.push({
          component: result.testName,
          severity: 'high',
          issue: '高并发下响应时间过长',
          impact: '影响高并发场景下的用户体验',
          suggestion: '考虑水平扩展，优化并发处理'
        });
      }
    });

    return bottlenecks;
  }

  /**
   * 分析可扩展性
   */
  private analyzeScalability(concurrentResults: ConcurrentTestResult[]): ScalabilityAnalysis {
    if (concurrentResults.length === 0) {
      return {
        currentCapacity: 0,
        maxCapacity: 0,
        scalingFactor: 0,
        bottleneckComponents: [],
        recommendations: ['需要并发测试数据来分析可扩展性']
      };
    }

    const maxConcurrent = Math.max(...concurrentResults.map(r => r.concurrencyLevel));
    const bestResult = concurrentResults.reduce((best, current) => 
      current.throughput > best.throughput ? current : best
    );

    const currentCapacity = bestResult.throughput;
    const maxCapacity = currentCapacity * 2; // 估算值
    const scalingFactor = maxCapacity / currentCapacity;

    const bottleneckComponents = concurrentResults
      .filter(r => r.errorRate > 0.05 || r.p95ResponseTime > 2000)
      .map(r => r.testName);

    const recommendations = [
      '当前系统具有良好的可扩展性基础',
      '建议监控瓶颈组件的性能表现',
      '考虑实施自动扩缩容机制'
    ];

    if (scalingFactor < 1.5) {
      recommendations.push('可扩展性有限，建议优化架构设计');
    }

    return {
      currentCapacity,
      maxCapacity,
      scalingFactor,
      bottleneckComponents,
      recommendations
    };
  }

  /**
   * 生成详细建议
   */
  private generateDetailedRecommendations(
    benchmarkResults: BenchmarkResult[],
    concurrentResults: ConcurrentTestResult[],
    performanceMetrics: PerformanceMetrics[],
    optimizationMetrics: OptimizationMetrics[]
  ): DetailedRecommendation[] {
    const recommendations: DetailedRecommendation[] = [];

    // 基于基准测试结果生成建议
    benchmarkResults.forEach(result => {
      if (result.averageLatency > 500) {
        recommendations.push({
          priority: result.averageLatency > 1000 ? 'critical' : 'high',
          category: 'performance',
          title: `优化${result.testName}响应时间`,
          description: `${result.testName}的平均响应时间为${result.averageLatency.toFixed(1)}ms，超过了推荐阈值`,
          impact: '显著提升用户体验，减少超时风险',
          effort: 'medium',
          implementation: [
            '分析慢查询和阻塞操作',
            '实施缓存策略',
            '优化算法复杂度',
            '增加并行处理'
          ],
          expectedImprovement: '延迟减少50-70%'
        });
      }

      if (result.memoryUsage > 50 * 1024 * 1024) {
        recommendations.push({
          priority: 'medium',
          category: 'performance',
          title: `优化${result.testName}内存使用`,
          description: `${result.testName}的内存使用量为${(result.memoryUsage / 1024 / 1024).toFixed(1)}MB，可能存在内存优化空间`,
          impact: '减少内存占用，提高系统稳定性',
          effort: 'low',
          implementation: [
            '检查内存泄漏',
            '优化数据结构',
            '实施对象池',
            '及时释放不需要的资源'
          ],
          expectedImprovement: '内存使用减少30-50%'
        });
      }
    });

    // 基于并发测试结果生成建议
    concurrentResults.forEach(result => {
      if (result.errorRate > 0.05) {
        recommendations.push({
          priority: result.errorRate > 0.1 ? 'critical' : 'high',
          category: 'reliability',
          title: `提升${result.testName}稳定性`,
          description: `${result.testName}的错误率为${(result.errorRate * 100).toFixed(1)}%，需要提升系统稳定性`,
          impact: '提高系统可靠性和用户体验',
          effort: 'medium',
          implementation: [
            '完善错误处理机制',
            '增加重试逻辑',
            '优化连接池配置',
            '实施熔断器模式'
          ],
          expectedImprovement: '错误率降低80%以上'
        });
      }

      if (result.p95ResponseTime > 2000) {
        recommendations.push({
          priority: 'high',
          category: 'scalability',
          title: `提升${result.testName}并发性能`,
          description: `${result.testName}在95%情况下的响应时间为${result.p95ResponseTime.toFixed(1)}ms，需要提升并发处理能力`,
          impact: '显著提升高并发场景下的性能',
          effort: 'high',
          implementation: [
            '水平扩展服务实例',
            '优化数据库查询',
            '实施负载均衡',
            '增加缓存层'
          ],
          expectedImprovement: 'P95响应时间减少60-80%'
        });
      }
    });

    // 基于优化指标生成建议
    optimizationMetrics.forEach(metric => {
      if (metric.optimizationGain < 10) {
        recommendations.push({
          priority: 'medium',
          category: 'performance',
          title: '增强网络优化效果',
          description: '当前网络优化效果有限，可以进一步优化',
          impact: '提升网络请求性能',
          effort: 'low',
          implementation: [
            '调整压缩算法',
            '优化连接池参数',
            '增加缓存策略',
            '实施预取机制'
          ],
          expectedImprovement: '网络性能提升20-30%'
        });
      }
    });

    return recommendations.sort((a, b) => {
      const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  /**
   * 计算总体评分
   */
  private calculateOverallScore(
    benchmarkResults: BenchmarkResult[],
    concurrentResults: ConcurrentTestResult[]
  ): number {
    const benchmarkScore = benchmarkResults.length > 0 
      ? benchmarkResults.reduce((sum, r) => sum + r.successRate, 0) / benchmarkResults.length * 100
      : 100;

    const concurrentScore = concurrentResults.length > 0
      ? concurrentResults.reduce((sum, r) => sum + (1 - r.errorRate), 0) / concurrentResults.length * 100
      : 100;

    return (benchmarkScore + concurrentScore) / 2;
  }

  /**
   * 生成图表数据
   */
  private generateChartData(
    benchmarkResults: BenchmarkResult[],
    concurrentResults: ConcurrentTestResult[],
    performanceMetrics: PerformanceMetrics[],
    optimizationMetrics: OptimizationMetrics[]
  ): ChartData[] {
    const charts: ChartData[] = [];

    // 基准测试性能图表
    if (benchmarkResults.length > 0) {
      charts.push({
        type: 'bar',
        title: '基准测试性能对比',
        data: {
          labels: benchmarkResults.map(r => r.testName),
          datasets: [
            {
              label: '平均延迟 (ms)',
              data: benchmarkResults.map(r => r.averageLatency),
              backgroundColor: 'rgba(54, 162, 235, 0.5)'
            },
            {
              label: '成功率 (%)',
              data: benchmarkResults.map(r => r.successRate * 100),
              backgroundColor: 'rgba(75, 192, 192, 0.5)'
            }
          ]
        },
        description: '各项基准测试的性能指标对比'
      });
    }

    // 并发测试性能图表
    if (concurrentResults.length > 0) {
      charts.push({
        type: 'line',
        title: '并发性能趋势',
        data: {
          labels: concurrentResults.map(r => `${r.concurrencyLevel}用户`),
          datasets: [
            {
              label: '吞吐量 (req/s)',
              data: concurrentResults.map(r => r.throughput),
              borderColor: 'rgb(75, 192, 192)',
              tension: 0.1
            },
            {
              label: 'P95响应时间 (ms)',
              data: concurrentResults.map(r => r.p95ResponseTime),
              borderColor: 'rgb(255, 99, 132)',
              tension: 0.1
            }
          ]
        },
        description: '不同并发级别下的性能表现'
      });
    }

    // 性能指标趋势图
    if (performanceMetrics.length > 0) {
      charts.push({
        type: 'line',
        title: '系统性能指标趋势',
        data: {
          labels: performanceMetrics.slice(-50).map(m => m.timestamp.toLocaleTimeString()),
          datasets: [
            {
              label: 'CPU使用率 (%)',
              data: performanceMetrics.slice(-50).map(m => m.cpuUsage),
              borderColor: 'rgb(255, 99, 132)',
              tension: 0.1
            },
            {
              label: '内存使用 (MB)',
              data: performanceMetrics.slice(-50).map(m => m.memoryUsage / 1024 / 1024),
              borderColor: 'rgb(54, 162, 235)',
              tension: 0.1
            }
          ]
        },
        description: '系统资源使用情况趋势'
      });
    }

    return charts;
  }

  /**
   * 生成基准测试图表数据
   */
  private generateBenchmarkChartData(results: BenchmarkResult[]): ChartData[] {
    return [
      {
        type: 'bar',
        title: '基准测试结果',
        data: {
          labels: results.map(r => r.testName),
          datasets: [
            {
              label: '操作/秒',
              data: results.map(r => r.operationsPerSecond),
              backgroundColor: 'rgba(54, 162, 235, 0.5)'
            },
            {
              label: '成功率 (%)',
              data: results.map(r => r.successRate * 100),
              backgroundColor: 'rgba(75, 192, 192, 0.5)'
            }
          ]
        },
        description: '基准测试性能指标'
      }
    ];
  }

  /**
   * 生成并发测试图表数据
   */
  private generateConcurrentChartData(results: ConcurrentTestResult[]): ChartData[] {
    return [
      {
        type: 'line',
        title: '并发性能分析',
        data: {
          labels: results.map(r => `${r.concurrencyLevel}用户`),
          datasets: [
            {
              label: '吞吐量',
              data: results.map(r => r.throughput),
              borderColor: 'rgb(75, 192, 192)'
            },
            {
              label: 'P95响应时间',
              data: results.map(r => r.p95ResponseTime),
              borderColor: 'rgb(255, 99, 132)'
            }
          ]
        },
        description: '并发性能表现'
      }
    ];
  }

  /**
   * 生成优化测试图表数据
   */
  private generateOptimizationChartData(optimizationMetrics: OptimizationMetrics[]): ChartData[] {
    return [
      {
        type: 'bar',
        title: '优化效果分析',
        data: {
          labels: optimizationMetrics.map((_, i) => `测试${i + 1}`),
          datasets: [
            {
              label: '优化收益 (%)',
              data: optimizationMetrics.map(m => m.optimizationGain),
              backgroundColor: 'rgba(153, 102, 255, 0.5)'
            },
            {
              label: '缓存命中率 (%)',
              data: optimizationMetrics.map(m => m.cacheHitRate * 100),
              backgroundColor: 'rgba(255, 159, 64, 0.5)'
            }
          ]
        },
        description: '网络优化效果'
      }
    ];
  }

  /**
   * 分析基准测试结果
   */
  private analyzeBenchmarkResults(results: BenchmarkResult[]): TestReport['analysis'] {
    return {
      performanceTrends: {},
      bottlenecks: this.identifyBottlenecks(results, [], []),
      scalabilityAnalysis: {
        currentCapacity: 0,
        maxCapacity: 0,
        scalingFactor: 0,
        bottleneckComponents: [],
        recommendations: []
      },
      recommendations: this.generateDetailedRecommendations(results, [], [], [])
    };
  }

  /**
   * 分析并发测试结果
   */
  private analyzeConcurrentResults(results: ConcurrentTestResult[]): TestReport['analysis'] {
    return {
      performanceTrends: {},
      bottlenecks: this.identifyBottlenecks([], results, []),
      scalabilityAnalysis: this.analyzeScalability(results),
      recommendations: this.generateDetailedRecommendations([], results, [], [])
    };
  }

  /**
   * 分析优化测试结果
   */
  private analyzeOptimizationResults(optimizationMetrics: OptimizationMetrics[]): TestReport['analysis'] {
    return {
      performanceTrends: {},
      bottlenecks: [],
      scalabilityAnalysis: {
        currentCapacity: 0,
        maxCapacity: 0,
        scalingFactor: 0,
        bottleneckComponents: [],
        recommendations: []
      },
      recommendations: this.generateDetailedRecommendations([], [], [], optimizationMetrics)
    };
  }

  /**
   * 导出报告为JSON
   */
  exportReport(report: TestReport): string {
    return JSON.stringify(report, null, 2);
  }

  /**
   * 导出报告为HTML
   */
  exportReportAsHTML(report: TestReport): string {
    return this.generateHTMLReport(report);
  }

  /**
   * 生成HTML报告
   */
  private generateHTMLReport(report: TestReport): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>X402协议性能测试报告</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f4f4f4; padding: 20px; border-radius: 5px; }
        .section { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
        .metric { display: inline-block; margin: 10px; padding: 10px; background: #e9e9e9; border-radius: 3px; }
        .critical { color: red; }
        .warning { color: orange; }
        .success { color: green; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; }
    </style>
</head>
<body>
    <div class="header">
        <h1>X402协议性能测试报告</h1>
        <p><strong>测试名称:</strong> ${report.testInfo.testName}</p>
        <p><strong>测试时间:</strong> ${report.testInfo.startTime.toLocaleString()} - ${report.testInfo.endTime.toLocaleString()}</p>
        <p><strong>测试时长:</strong> ${(report.testInfo.duration / 1000).toFixed(2)}秒</p>
        <p><strong>环境:</strong> ${report.testInfo.environment}</p>
        <p><strong>版本:</strong> ${report.testInfo.version}</p>
    </div>

    <div class="section">
        <h2>测试摘要</h2>
        <div class="metric">
            <strong>总体评分:</strong> ${report.summary.overallScore.toFixed(1)}/100
        </div>
        <div class="metric">
            <strong>通过测试:</strong> ${report.summary.passedTests}/${report.summary.totalTests}
        </div>
        <div class="metric">
            <strong>失败测试:</strong> ${report.summary.failedTests}
        </div>
    </div>

    ${report.benchmarkResults.length > 0 ? `
    <div class="section">
        <h2>基准测试结果</h2>
        <table>
            <tr>
                <th>测试项目</th>
                <th>平均延迟 (ms)</th>
                <th>操作/秒</th>
                <th>成功率 (%)</th>
                <th>P95延迟 (ms)</th>
            </tr>
            ${report.benchmarkResults.map(r => `
            <tr>
                <td>${r.testName}</td>
                <td>${r.averageLatency.toFixed(2)}</td>
                <td>${r.operationsPerSecond.toFixed(2)}</td>
                <td>${(r.successRate * 100).toFixed(1)}</td>
                <td>${r.p95Latency.toFixed(2)}</td>
            </tr>
            `).join('')}
        </table>
    </div>
    ` : ''}

    ${report.concurrentResults.length > 0 ? `
    <div class="section">
        <h2>并发测试结果</h2>
        <table>
            <tr>
                <th>测试项目</th>
                <th>并发用户</th>
                <th>吞吐量 (req/s)</th>
                <th>平均响应时间 (ms)</th>
                <th>P95响应时间 (ms)</th>
                <th>错误率 (%)</th>
            </tr>
            ${report.concurrentResults.map(r => `
            <tr>
                <td>${r.testName}</td>
                <td>${r.concurrencyLevel}</td>
                <td>${r.throughput.toFixed(2)}</td>
                <td>${r.averageResponseTime.toFixed(2)}</td>
                <td>${r.p95ResponseTime.toFixed(2)}</td>
                <td>${(r.errorRate * 100).toFixed(2)}</td>
            </tr>
            `).join('')}
        </table>
    </div>
    ` : ''}

    ${report.summary.criticalIssues.length > 0 ? `
    <div class="section">
        <h2>关键问题</h2>
        <ul>
            ${report.summary.criticalIssues.map(issue => `<li class="critical">${issue}</li>`).join('')}
        </ul>
    </div>
    ` : ''}

    <div class="section">
        <h2>优化建议</h2>
        <ul>
            ${report.summary.recommendations.map(rec => `<li>${rec}</li>`).join('')}
        </ul>
    </div>

    ${report.analysis.recommendations.length > 0 ? `
    <div class="section">
        <h2>详细建议</h2>
        ${report.analysis.recommendations.map(rec => `
        <div style="margin: 15px 0; padding: 10px; border-left: 4px solid ${rec.priority === 'critical' ? 'red' : rec.priority === 'high' ? 'orange' : 'blue'};">
            <h3>${rec.title}</h3>
            <p><strong>优先级:</strong> ${rec.priority}</p>
            <p><strong>类别:</strong> ${rec.category}</p>
            <p><strong>描述:</strong> ${rec.description}</p>
            <p><strong>预期改进:</strong> ${rec.expectedImprovement}</p>
            <p><strong>实施难度:</strong> ${rec.effort}</p>
            <p><strong>实施步骤:</strong></p>
            <ol>
                ${rec.implementation.map(step => `<li>${step}</li>`).join('')}
            </ol>
        </div>
        `).join('')}
    </div>
    ` : ''}
</body>
</html>`;
  }

  /**
   * 获取所有报告
   */
  getAllReports(): TestReport[] {
    return this.reports;
  }

  /**
   * 清除报告历史
   */
  clearReports(): void {
    this.reports = [];
  }
}
/**
 * X402支付系统 - 快速性能测试
 * 快速执行核心性能测试并生成报告
 */

const http = require('http');
const https = require('https');
const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

class QuickPerformanceTest {
  constructor() {
    this.baseURL = 'https://lwh7x14jvxze.space.minimaxi.com';
    this.apiURL = 'https://lwh7x14jvxze.space.minimaxi.com/api';
    this.results = {};
  }

  // 快速负载测试
  async runQuickLoadTest() {
    console.log('⚡ 运行快速负载测试...');
    
    const testConfigs = [
      { name: '轻负载', connections: 5, duration: 10 },
      { name: '中负载', connections: 10, duration: 15 }
    ];

    for (const config of testConfigs) {
      console.log(`📊 ${config.name} (${config.connections}并发, ${config.duration}秒)`);
      
      try {
        const result = await this.simpleLoadTest(config);
        this.results[config.name] = result;
        
        console.log(`✅ ${config.name}完成`);
        console.log(`   吞吐量: ${result.throughput.toFixed(2)} req/sec`);
        console.log(`   成功率: ${result.successRate.toFixed(1)}%`);
        
      } catch (error) {
        console.error(`❌ ${config.name}失败:`, error.message);
        this.results[config.name] = { error: error.message };
      }
      
      await this.sleep(2000);
    }
  }

  // 简单负载测试
  async simpleLoadTest(config) {
    const startTime = performance.now();
    let completed = 0;
    let errors = 0;
    
    // 创建并发请求
    const promises = [];
    for (let i = 0; i < config.connections * (config.duration / 2); i++) {
      promises.push(this.makeRequest());
    }
    
    // 等待所有请求完成
    const results = await Promise.allSettled(promises);
    
    results.forEach(result => {
      if (result.status === 'fulfilled') {
        completed++;
      } else {
        errors++;
      }
    });
    
    const endTime = performance.now();
    const duration = (endTime - startTime) / 1000;
    const total = completed + errors;
    
    return {
      throughput: total / duration,
      successRate: total > 0 ? (completed / total) * 100 : 0,
      totalRequests: total,
      completed,
      errors,
      duration
    };
  }

  // 发送请求
  async makeRequest() {
    return new Promise((resolve, reject) => {
      const url = new URL(`${this.apiURL}/payments`);
      const options = {
        hostname: url.hostname,
        port: 443,
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'QuickPerformanceTest/1.0'
        },
        timeout: 5000
      };
      
      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            reject(new Error(`HTTP ${res.statusCode}`));
          }
        });
      });
      
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Timeout'));
      });
      
      req.write(JSON.stringify({
        amount: 100,
        currency: 'USD',
        merchantId: 'quick_test'
      }));
      
      req.end();
    });
  }

  // 页面加载测试
  async testPageLoad() {
    console.log('🌐 测试页面加载性能...');
    
    const pages = [
      { name: '首页', url: this.baseURL },
      { name: '支付页面', url: `${this.baseURL}/payment` }
    ];

    for (const page of pages) {
      try {
        console.log(`📄 ${page.name}...`);
        const result = await this.simplePageLoad(page.url);
        this.results[`${page.name}_load`] = result;
        
        console(`✅ ${page.name}: ${result.loadTime}ms`);
        
      } catch (error) {
        console.error(`❌ ${page.name}加载失败:`, error.message);
        this.results[`${page.name}_load`] = { error: error.message };
      }
      
      await this.sleep(1000);
    }
  }

  // 简单页面加载测试
  async simplePageLoad(url) {
    const startTime = performance.now();
    
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const options = {
        hostname: urlObj.hostname,
        port: 443,
        path: urlObj.pathname,
        method: 'GET',
        headers: {
          'User-Agent': 'QuickPerformanceTest/1.0'
        },
        timeout: 10000
      };
      
      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          const endTime = performance.now();
          resolve({
            loadTime: (endTime - startTime).toFixed(2),
            statusCode: res.statusCode,
            size: data.length
          });
        });
      });
      
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Timeout'));
      });
      
      req.end();
    });
  }

  // 系统资源测试
  async testSystemResources() {
    console.log('💾 检查系统资源使用...');
    
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    this.results.systemResources = {
      memory: {
        heapUsed: (memUsage.heapUsed / 1024 / 1024).toFixed(2) + 'MB',
        heapTotal: (memUsage.heapTotal / 1024 / 1024).toFixed(2) + 'MB',
        rss: (memUsage.rss / 1024 / 1024).toFixed(2) + 'MB'
      },
      cpu: {
        user: cpuUsage.user,
        system: cpuUsage.system
      },
      uptime: process.uptime().toFixed(2) + 's'
    };
    
    console.log(`✅ 内存使用: ${this.results.systemResources.memory.heapUsed}`);
    console.log(`✅ 运行时间: ${this.results.systemResources.uptime}`);
  }

  // 生成报告
  generateReport() {
    const report = {
      metadata: {
        timestamp: new Date().toISOString(),
        testSuite: 'X402支付系统快速性能测试',
        version: '1.0',
        environment: 'Production'
      },
      results: this.results,
      summary: this.generateSummary(),
      analysis: this.generateAnalysis(),
      recommendations: this.generateRecommendations()
    };
    
    return report;
  }

  generateSummary() {
    const loadTests = Object.entries(this.results)
      .filter(([key]) => key.includes('负载'))
      .map(([, result]) => result);
    
    const totalTests = Object.keys(this.results).length;
    const successfulTests = Object.values(this.results).filter(r => !r.error).length;
    
    const avgThroughput = loadTests.length > 0 
      ? loadTests.reduce((sum, test) => sum + test.throughput, 0) / loadTests.length
      : 0;
    
    const avgSuccessRate = loadTests.length > 0 
      ? loadTests.reduce((sum, test) => sum + test.successRate, 0) / loadTests.length
      : 0;
    
    return {
      totalTests,
      successfulTests,
      failedTests: totalTests - successfulTests,
      successRate: (successfulTests / totalTests * 100).toFixed(1) + '%',
      averageThroughput: avgThroughput.toFixed(2) + ' req/sec',
      averageSuccessRate: avgSuccessRate.toFixed(1) + '%',
      overallScore: this.calculateOverallScore(avgThroughput, avgSuccessRate)
    };
  }

  calculateOverallScore(throughput, successRate) {
    let score = 0;
    
    // 吞吐量评分 (0-50分)
    if (throughput >= 100) score += 50;
    else if (throughput >= 50) score += 40;
    else if (throughput >= 20) score += 30;
    else if (throughput >= 10) score += 20;
    else score += 10;
    
    // 成功率评分 (0-50分)
    if (successRate >= 95) score += 50;
    else if (successRate >= 90) score += 40;
    else if (successRate >= 80) score += 30;
    else if (successRate >= 70) score += 20;
    else score += 10;
    
    return score;
  }

  generateAnalysis() {
    const analysis = {
      strengths: [],
      weaknesses: [],
      performance: {},
      issues: []
    };
    
    // 分析负载测试结果
    Object.entries(this.results).forEach(([key, result]) => {
      if (key.includes('负载') && !result.error) {
        if (result.throughput >= 50) {
          analysis.strengths.push('良好的吞吐量表现');
        }
        if (result.successRate >= 90) {
          analysis.strengths.push('高成功率');
        }
        if (result.throughput < 20) {
          analysis.weaknesses.push('吞吐量偏低');
        }
        if (result.successRate < 80) {
          analysis.weaknesses.push('成功率偏低');
        }
      }
      
      if (key.includes('load') && !result.error) {
        const loadTime = parseFloat(result.loadTime);
        if (loadTime <= 2000) {
          analysis.strengths.push('页面加载速度良好');
        } else {
          analysis.weaknesses.push('页面加载时间过长');
        }
      }
    });
    
    // 系统资源分析
    if (this.results.systemResources) {
      const memUsage = parseFloat(this.results.systemResources.memory.heapUsed);
      if (memUsage <= 100) {
        analysis.strengths.push('内存使用合理');
      } else {
        analysis.weaknesses.push('内存使用较高');
      }
    }
    
    return analysis;
  }

  generateRecommendations() {
    const recommendations = [];
    
    // 基于测试结果生成建议
    const loadTests = Object.entries(this.results)
      .filter(([key]) => key.includes('负载'))
      .map(([, result]) => result);
    
    const avgThroughput = loadTests.length > 0 
      ? loadTests.reduce((sum, test) => sum + test.throughput, 0) / loadTests.length
      : 0;
    
    const avgSuccessRate = loadTests.length > 0 
      ? loadTests.reduce((sum, test) => sum + test.successRate, 0) / loadTests.length
      : 0;
    
    if (avgThroughput < 50) {
      recommendations.push('考虑优化API性能或增加服务器资源以提高吞吐量');
    }
    
    if (avgSuccessRate < 90) {
      recommendations.push('检查系统稳定性，修复导致请求失败的问题');
    }
    
    // 页面加载建议
    Object.entries(this.results).forEach(([key, result]) => {
      if (key.includes('load') && !result.error) {
        const loadTime = parseFloat(result.loadTime);
        if (loadTime > 2000) {
          recommendations.push('优化页面加载速度，考虑启用CDN或压缩资源');
        }
      }
    });
    
    // 通用建议
    if (recommendations.length === 0) {
      recommendations.push('系统性能表现良好，继续保持当前配置');
    }
    
    recommendations.push('建议定期进行性能监控和测试');
    recommendations.push('建立性能基准和告警机制');
    
    return recommendations;
  }

  // 辅助方法
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 运行所有测试
  async runAll() {
    console.log('🚀 X402支付系统快速性能测试开始');
    console.log('='.repeat(50));
    console.log(`📍 测试目标: ${this.baseURL}`);
    console.log(`⏰ 开始时间: ${new Date().toLocaleString('zh-CN')}`);
    console.log('='.repeat(50));
    
    const startTime = performance.now();
    
    try {
      await this.runQuickLoadTest();
      console.log('\n' + '='.repeat(50));
      
      await this.testPageLoad();
      console.log('\n' + '='.repeat(50));
      
      await this.testSystemResources();
      
    } catch (error) {
      console.error('❌ 测试执行失败:', error);
    }
    
    const report = this.generateReport();
    const endTime = performance.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);
    
    console.log('\n' + '='.repeat(50));
    console.log('🎯 快速性能测试完成');
    console.log(`⏱️ 总耗时: ${duration}秒`);
    console.log(`📊 总测试数: ${report.summary.totalTests}`);
    console.log(`✅ 成功率: ${report.summary.successRate}`);
    console.log(`🏆 整体评分: ${report.summary.overallScore}/100`);
    console.log('='.repeat(50));
    
    return report;
  }
}

// 运行测试
if (require.main === module) {
  const tester = new QuickPerformanceTest();
  tester.runAll().then(report => {
    // 保存报告
    const reportPath = path.join(__dirname, '../reports/quick_performance_report_' + Date.now() + '.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`\n💾 报告已保存: ${reportPath}`);
    
    // 显示关键结果
    console.log('\n📋 关键性能指标:');
    console.log(`   平均吞吐量: ${report.summary.averageThroughput}`);
    console.log(`   平均成功率: ${report.summary.averageSuccessRate}`);
    console.log(`   整体评分: ${report.summary.overallScore}/100`);
    
    console.log('\n💡 优化建议:');
    report.recommendations.forEach((rec, index) => {
      console.log(`   ${index + 1}. ${rec}`);
    });
    
  }).catch(error => {
    console.error('❌ 测试执行异常:', error);
    process.exit(1);
  });
}

module.exports = QuickPerformanceTest;
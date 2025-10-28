/**
 * X402支付系统 - 性能测试报告生成器
 * 将测试结果转换为HTML、PDF和可视化图表
 */

const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

class PerformanceReportGenerator {
  constructor() {
    this.templateDir = path.join(__dirname, '../templates');
    this.outputDir = path.join(__dirname, '../reports');
    
    // 确保输出目录存在
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
  }

  // 生成完整报告
  async generateCompleteReport(testResults, outputName = null) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const reportName = outputName || `performance_report_${timestamp}`;
    
    console.log('📊 开始生成性能测试报告...');
    
    // 生成各种格式的报告
    const reports = {
      json: await this.generateJsonReport(testResults, reportName),
      html: await this.generateHtmlReport(testResults, reportName),
      markdown: await this.generateMarkdownReport(testResults, reportName),
      csv: await this.generateCsvReport(testResults, reportName)
    };
    
    // 生成可视化图表
    const charts = await this.generateCharts(testResults, reportName);
    
    // 生成汇总报告
    const summary = this.generateExecutiveSummary(testResults);
    
    console.log('✅ 报告生成完成:');
    Object.values(reports).forEach(report => {
      if (report) console.log(`   📄 ${report}`);
    });
    
    return {
      reports,
      charts,
      summary,
      timestamp
    };
  }

  // 生成JSON报告
  generateJsonReport(testResults, reportName) {
    const reportPath = path.join(this.outputDir, `${reportName}.json`);
    
    const report = {
      metadata: {
        title: 'X402支付系统性能测试报告',
        generatedAt: new Date().toISOString(),
        version: '2.0',
        environment: 'Production'
      },
      testResults,
      analysis: this.analyzeResults(testResults),
      recommendations: this.generateRecommendations(testResults)
    };
    
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    return reportPath;
  }

  // 生成HTML报告
  async generateHtmlReport(testResults, reportName) {
    const reportPath = path.join(this.outputDir, `${reportName}.html`);
    
    const html = this.generateHtmlTemplate(testResults);
    
    fs.writeFileSync(reportPath, html);
    return reportPath;
  }

  // 生成Markdown报告
  generateMarkdownReport(testResults, reportName) {
    const reportPath = path.join(this.outputDir, `${reportName}.md`);
    
    const markdown = this.generateMarkdownTemplate(testResults);
    
    fs.writeFileSync(reportPath, markdown);
    return reportPath;
  }

  // 生成CSV报告
  generateCsvReport(testResults, reportName) {
    const reportPath = path.join(this.outputDir, `${reportName}.csv`);
    
    const csv = this.generateCsvTemplate(testResults);
    
    fs.writeFileSync(reportPath, csv);
    return reportPath;
  }

  // 生成可视化图表
  async generateCharts(testResults, reportName) {
    const charts = {};
    
    try {
      // 生成响应时间图表
      charts.responseTime = await this.generateResponseTimeChart(testResults, reportName);
      
      // 生成吞吐量图表
      charts.throughput = await this.generateThroughputChart(testResults, reportName);
      
      // 生成错误率图表
      charts.errorRate = await this.generateErrorRateChart(testResults, reportName);
      
      // 生成系统资源使用图表
      charts.resourceUsage = await this.generateResourceUsageChart(testResults, reportName);
      
    } catch (error) {
      console.warn('⚠️ 图表生成失败:', error.message);
    }
    
    return charts;
  }

  // HTML模板生成
  generateHtmlTemplate(testResults) {
    const analysis = this.analyzeResults(testResults);
    const recommendations = this.generateRecommendations(testResults);
    
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>X402支付系统性能测试报告</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
            line-height: 1.6; 
            color: #333; 
            background: #f5f7fa; 
        }
        .container { 
            max-width: 1200px; 
            margin: 0 auto; 
            padding: 20px; 
        }
        .header { 
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
            color: white; 
            padding: 40px; 
            border-radius: 15px; 
            text-align: center; 
            margin-bottom: 30px; 
            box-shadow: 0 10px 30px rgba(0,0,0,0.1); 
        }
        .header h1 { 
            font-size: 2.5em; 
            margin-bottom: 10px; 
            font-weight: 300; 
        }
        .header .timestamp { 
            opacity: 0.9; 
            font-size: 1.1em; 
        }
        .summary-grid { 
            display: grid; 
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); 
            gap: 20px; 
            margin-bottom: 30px; 
        }
        .summary-card { 
            background: white; 
            padding: 25px; 
            border-radius: 10px; 
            box-shadow: 0 5px 15px rgba(0,0,0,0.08); 
            border-left: 4px solid #667eea; 
        }
        .summary-card h3 { 
            color: #667eea; 
            margin-bottom: 15px; 
            font-size: 1.2em; 
        }
        .metric-value { 
            font-size: 2em; 
            font-weight: bold; 
            color: #2c3e50; 
        }
        .metric-label { 
            color: #7f8c8d; 
            font-size: 0.9em; 
            margin-top: 5px; 
        }
        .section { 
            background: white; 
            margin-bottom: 30px; 
            border-radius: 10px; 
            box-shadow: 0 5px 15px rgba(0,0,0,0.08); 
            overflow: hidden; 
        }
        .section-header { 
            background: #f8f9fa; 
            padding: 20px; 
            border-bottom: 1px solid #e9ecef; 
        }
        .section-header h2 { 
            color: #2c3e50; 
            font-size: 1.5em; 
        }
        .section-content { 
            padding: 25px; 
        }
        .test-grid { 
            display: grid; 
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); 
            gap: 20px; 
        }
        .test-card { 
            border: 1px solid #e9ecef; 
            border-radius: 8px; 
            padding: 20px; 
            background: #f8f9fa; 
        }
        .test-card h4 { 
            color: #495057; 
            margin-bottom: 15px; 
            font-size: 1.1em; 
        }
        .test-metrics { 
            display: grid; 
            grid-template-columns: 1fr 1fr; 
            gap: 10px; 
        }
        .metric-item { 
            background: white; 
            padding: 10px; 
            border-radius: 5px; 
            text-align: center; 
        }
        .metric-item strong { 
            display: block; 
            color: #495057; 
            font-size: 0.9em; 
        }
        .metric-item span { 
            font-size: 1.2em; 
            font-weight: bold; 
            color: #667eea; 
        }
        .status-excellent { color: #27ae60; }
        .status-good { color: #3498db; }
        .status-warning { color: #f39c12; }
        .status-poor { color: #e74c3c; }
        .recommendations { 
            background: #fff3cd; 
            border: 1px solid #ffeaa7; 
            border-radius: 8px; 
            padding: 20px; 
            margin-top: 20px; 
        }
        .recommendations h3 { 
            color: #856404; 
            margin-bottom: 15px; 
        }
        .recommendations ul { 
            list-style: none; 
            padding: 0; 
        }
        .recommendations li { 
            padding: 8px 0; 
            border-bottom: 1px solid #ffeaa7; 
        }
        .recommendations li:last-child { 
            border-bottom: none; 
        }
        .recommendations li:before { 
            content: "💡 "; 
            margin-right: 8px; 
        }
        .chart-container { 
            margin: 20px 0; 
            text-align: center; 
        }
        .chart-placeholder { 
            background: #f8f9fa; 
            border: 2px dashed #dee2e6; 
            border-radius: 8px; 
            padding: 40px; 
            color: #6c757d; 
        }
        .footer { 
            text-align: center; 
            padding: 30px; 
            color: #6c757d; 
            border-top: 1px solid #e9ecef; 
            margin-top: 40px; 
        }
        @media (max-width: 768px) {
            .container { padding: 10px; }
            .header { padding: 20px; }
            .header h1 { font-size: 2em; }
            .summary-grid { grid-template-columns: 1fr; }
            .test-grid { grid-template-columns: 1fr; }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>X402支付系统性能测试报告</h1>
            <div class="timestamp">生成时间: ${new Date().toLocaleString('zh-CN')}</div>
        </div>

        <div class="summary-grid">
            <div class="summary-card">
                <h3>总体评分</h3>
                <div class="metric-value ${this.getScoreClass(analysis.overallScore)}">${analysis.overallScore}</div>
                <div class="metric-label">满分100分</div>
            </div>
            <div class="summary-card">
                <h3>测试成功率</h3>
                <div class="metric-value status-good">${analysis.successRate}</div>
                <div class="metric-label">${analysis.successfulTests}/${analysis.totalTests} 测试通过</div>
            </div>
            <div class="summary-card">
                <h3>平均响应时间</h3>
                <div class="metric-value ${this.getResponseTimeClass(analysis.averageResponseTime)}">${analysis.averageResponseTime}ms</div>
                <div class="metric-label">所有测试平均</div>
            </div>
            <div class="summary-card">
                <h3>峰值吞吐量</h3>
                <div class="metric-value status-good">${analysis.peakThroughput}</div>
                <div class="metric-label">请求/秒</div>
            </div>
        </div>

        <div class="section">
            <div class="section-header">
                <h2>📊 负载测试结果</h2>
            </div>
            <div class="section-content">
                <div class="test-grid">
                    ${this.generateLoadTestCards(testResults.loadTests)}
                </div>
            </div>
        </div>

        <div class="section">
            <div class="section-header">
                <h2>💪 压力测试结果</h2>
            </div>
            <div class="section-content">
                <div class="test-grid">
                    ${this.generateStressTestCards(testResults.stressTests)}
                </div>
            </div>
        </div>

        <div class="section">
            <div class="section-header">
                <h2>⏰ 稳定性测试结果</h2>
            </div>
            <div class="section-content">
                <div class="test-grid">
                    ${this.generateEnduranceTestCards(testResults.enduranceTests)}
                </div>
            </div>
        </div>

        <div class="section">
            <div class="section-header">
                <h2>📈 峰值测试结果</h2>
            </div>
            <div class="section-content">
                <div class="test-grid">
                    ${this.generateSpikeTestCards(testResults.spikeTests)}
                </div>
            </div>
        </div>

        <div class="section">
            <div class="section-header">
                <h2>🔌 WebSocket测试结果</h2>
            </div>
            <div class="section-content">
                <div class="test-grid">
                    ${this.generateWebSocketTestCards(testResults.webSocketTests)}
                </div>
            </div>
        </div>

        <div class="section">
            <div class="section-header">
                <h2>💡 性能优化建议</h2>
            </div>
            <div class="section-content">
                <div class="recommendations">
                    <h3>基于测试结果的优化建议</h3>
                    <ul>
                        ${recommendations.map(rec => `<li>${rec}</li>`).join('')}
                    </ul>
                </div>
            </div>
        </div>

        <div class="footer">
            <p>报告由X402支付系统性能测试套件自动生成</p>
            <p>版本 2.0 | 环境: Production</p>
        </div>
    </div>

    <script>
        // 添加一些交互性
        document.addEventListener('DOMContentLoaded', function() {
            // 为测试卡片添加点击效果
            const testCards = document.querySelectorAll('.test-card');
            testCards.forEach(card => {
                card.addEventListener('click', function() {
                    this.style.transform = 'scale(1.02)';
                    setTimeout(() => {
                        this.style.transform = 'scale(1)';
                    }, 200);
                });
            });
        });
    </script>
</body>
</html>`;
  }

  // Markdown模板生成
  generateMarkdownTemplate(testResults) {
    const analysis = this.analyzeResults(testResults);
    const recommendations = this.generateRecommendations(testResults);
    
    return `# X402支付系统性能测试报告

## 📋 测试概要

- **生成时间**: ${new Date().toLocaleString('zh-CN')}
- **测试版本**: 2.0
- **测试环境**: Production
- **总体评分**: ${analysis.overallScore}/100
- **测试成功率**: ${analysis.successRate}
- **平均响应时间**: ${analysis.averageResponseTime}ms
- **峰值吞吐量**: ${analysis.peakThroughput} req/sec

## 📊 详细测试结果

### 负载测试
${this.formatLoadTestsForMarkdown(testResults.loadTests)}

### 压力测试
${this.formatStressTestsForMarkdown(testResults.stressTests)}

### 稳定性测试
${this.formatEnduranceTestsForMarkdown(testResults.enduranceTests)}

### 峰值测试
${this.formatSpikeTestsForMarkdown(testResults.spikeTests)}

### WebSocket测试
${this.formatWebSocketTestsForMarkdown(testResults.webSocketTests)}

## 💡 性能优化建议

${recommendations.map(rec => `- ${rec}`).join('\n')}

## 📈 性能趋势分析

${analysis.performanceTrends}

## 🔍 关键发现

${analysis.keyFindings.map(finding => `- ${finding}`).join('\n')}

---
*报告由X402支付系统性能测试套件自动生成*`;
  }

  // CSV模板生成
  generateCsvTemplate(testResults) {
    let csv = '测试类型,测试名称,状态,响应时间(ms),吞吐量(req/sec),错误率(%),成功率(%)\n';
    
    // 负载测试
    Object.entries(testResults.loadTests || {}).forEach(([name, result]) => {
      csv += `负载测试,${name},${result.error ? '失败' : '成功'},`;
      csv += `${result.latency?.average || 'N/A'},`;
      csv += `${result.throughput?.average || 'N/A'},`;
      csv += `${result.requests?.errors && result.requests?.total ? 
        ((result.requests.errors / result.requests.total) * 100).toFixed(2) : 'N/A'},`;
      csv += `${result.requests?.total && result.requests?.errors ? 
        (((result.requests.total - result.requests.errors) / result.requests.total) * 100).toFixed(2) : 'N/A'}\n`;
    });
    
    // 压力测试
    Object.entries(testResults.stressTests || {}).forEach(([name, result]) => {
      csv += `压力测试,${name},${result.error ? '失败' : '成功'},`;
      csv += `${result.latency?.average || 'N/A'},`;
      csv += `${result.throughput?.average || 'N/A'},`;
      csv += `${result.requests?.errors && result.requests?.total ? 
        ((result.requests.errors / result.requests.total) * 100).toFixed(2) : 'N/A'},`;
      csv += `${result.requests?.total && result.requests?.errors ? 
        (((result.requests.total - result.requests.errors) / result.requests.total) * 100).toFixed(2) : 'N/A'}\n`;
    });
    
    return csv;
  }

  // 分析测试结果
  analyzeResults(testResults) {
    const allTests = [
      ...Object.values(testResults.loadTests || {}),
      ...Object.values(testResults.stressTests || {}),
      ...Object.values(testResults.enduranceTests || {}),
      ...Object.values(testResults.spikeTests || {}),
      ...Object.values(testResults.webSocketTests || {})
    ];
    
    const successfulTests = allTests.filter(test => !test.error);
    const totalTests = allTests.length;
    const successRate = totalTests > 0 ? ((successfulTests.length / totalTests) * 100).toFixed(2) : '0';
    
    // 计算平均响应时间
    const responseTimes = allTests
      .filter(test => test.latency?.average)
      .map(test => parseFloat(test.latency.average));
    
    const averageResponseTime = responseTimes.length > 0 
      ? (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length).toFixed(2)
      : '0';
    
    // 计算峰值吞吐量
    const throughputs = allTests
      .filter(test => test.throughput?.average)
      .map(test => parseFloat(test.throughput.average));
    
    const peakThroughput = throughputs.length > 0 
      ? Math.max(...throughputs).toFixed(2)
      : '0';
    
    // 计算整体评分
    const scores = allTests
      .filter(test => test.performance?.score)
      .map(test => parseFloat(test.performance.score));
    
    const overallScore = scores.length > 0 
      ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)
      : '0';
    
    return {
      totalTests,
      successfulTests: successfulTests.length,
      successRate,
      averageResponseTime,
      peakThroughput,
      overallScore,
      performanceTrends: this.analyzePerformanceTrends(testResults),
      keyFindings: this.identifyKeyFindings(testResults)
    };
  }

  // 生成优化建议
  generateRecommendations(testResults) {
    const recommendations = [];
    
    // 基于负载测试结果
    Object.entries(testResults.loadTests || {}).forEach(([name, result]) => {
      if (result.performance?.recommendations) {
        recommendations.push(...result.performance.recommendations);
      }
    });
    
    // 基于响应时间
    const analysis = this.analyzeResults(testResults);
    if (parseFloat(analysis.averageResponseTime) > 1000) {
      recommendations.push('平均响应时间过长，建议优化数据库查询和API性能');
    }
    
    // 基于成功率
    if (parseFloat(analysis.successRate) < 95) {
      recommendations.push('测试成功率偏低，建议检查系统稳定性和错误处理');
    }
    
    // 基于吞吐量
    if (parseFloat(analysis.peakThroughput) < 100) {
      recommendations.push('峰值吞吐量不足，建议考虑水平扩展或性能优化');
    }
    
    // 通用建议
    recommendations.push('建议建立性能监控和告警机制');
    recommendations.push('定期进行性能测试以确保系统性能稳定');
    recommendations.push('考虑实施CDN加速静态资源加载');
    
    return [...new Set(recommendations)]; // 去重
  }

  // 辅助方法
  getScoreClass(score) {
    const numScore = parseFloat(score);
    if (numScore >= 80) return 'status-excellent';
    if (numScore >= 60) return 'status-good';
    if (numScore >= 40) return 'status-warning';
    return 'status-poor';
  }

  getResponseTimeClass(time) {
    const numTime = parseFloat(time);
    if (numTime <= 200) return 'status-excellent';
    if (numTime <= 500) return 'status-good';
    if (numTime <= 1000) return 'status-warning';
    return 'status-poor';
  }

  generateLoadTestCards(loadTests) {
    return Object.entries(loadTests || {}).map(([name, result]) => `
      <div class="test-card">
        <h4>${name}</h4>
        <div class="test-metrics">
          <div class="metric-item">
            <strong>响应时间</strong>
            <span>${result.latency?.average || 'N/A'}ms</span>
          </div>
          <div class="metric-item">
            <strong>吞吐量</strong>
            <span>${result.throughput?.average || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>P95延迟</strong>
            <span>${result.latency?.p95 || 'N/A'}ms</span>
          </div>
          <div class="metric-item">
            <strong>成功率</strong>
            <span>${result.requests?.total && result.requests?.errors ? 
              (((result.requests.total - result.requests.errors) / result.requests.total) * 100).toFixed(1) + '%' : 'N/A'}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  generateStressTestCards(stressTests) {
    return Object.entries(stressTests || {}).map(([name, result]) => `
      <div class="test-card">
        <h4>${name}</h4>
        <div class="test-metrics">
          <div class="metric-item">
            <strong>最大并发</strong>
            <span>${Array.isArray(result) ? result[result.length - 1]?.connections || 'N/A' : 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>崩溃点</strong>
            <span>${result.breakingPoint?.connections || '未达到'}</span>
          </div>
          <div class="metric-item">
            <strong>错误率</strong>
            <span>${result.requests?.errors && result.requests?.total ? 
              ((result.requests.errors / result.requests.total) * 100).toFixed(2) + '%' : 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>稳定性</strong>
            <span>${result.stability?.consistency || 'N/A'}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  generateEnduranceTestCards(enduranceTests) {
    return Object.entries(enduranceTests || {}).map(([name, result]) => `
      <div class="test-card">
        <h4>${name}</h4>
        <div class="test-metrics">
          <div class="metric-item">
            <strong>稳定性评分</strong>
            <span>${result.stability?.score || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>内存使用</strong>
            <span>${result.memoryUsage?.heapUsed || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>平均响应</strong>
            <span>${result.latency?.average || 'N/A'}ms</span>
          </div>
          <div class="metric-item">
            <strong>一致性</strong>
            <span>${result.stability?.consistency || 'N/A'}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  generateSpikeTestCards(spikeTests) {
    return Object.entries(spikeTests || {}).map(([name, result]) => `
      <div class="test-card">
        <h4>${name}</h4>
        <div class="test-metrics">
          <div class="metric-item">
            <strong>处理能力</strong>
            <span>${result.spikeHandling?.score || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>性能下降</strong>
            <span>${result.spikeHandling?.degradation || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>恢复率</strong>
            <span>${result.spikeHandling?.recoveryRate || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>处理能力</strong>
            <span>${result.spikeHandling?.handling || 'N/A'}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  generateWebSocketTestCards(webSocketTests) {
    return Object.entries(webSocketTests || {}).map(([name, result]) => `
      <div class="test-card">
        <h4>${name}</h4>
        <div class="test-metrics">
          <div class="metric-item">
            <strong>消息/秒</strong>
            <span>${result.messagesPerSecond || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>连接稳定性</strong>
            <span>${result.connectionStability || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>连接数</strong>
            <span>${result.connections || 'N/A'}</span>
          </div>
          <div class="metric-item">
            <strong>错误数</strong>
            <span>${result.errors || '0'}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  formatLoadTestsForMarkdown(loadTests) {
    return Object.entries(loadTests || {}).map(([name, result]) => `
#### ${name}
- **响应时间**: ${result.latency?.average || 'N/A'}ms
- **吞吐量**: ${result.throughput?.average || 'N/A'} req/sec
- **P95延迟**: ${result.latency?.p95 || 'N/A'}ms
- **成功率**: ${result.requests?.total && result.requests?.errors ? 
  (((result.requests.total - result.requests.errors) / result.requests.total) * 100).toFixed(1) + '%' : 'N/A'}
`).join('\n');
  }

  formatStressTestsForMarkdown(stressTests) {
    return Object.entries(stressTests || {}).map(([name, result]) => `
#### ${name}
- **最大并发**: ${Array.isArray(result) ? result[result.length - 1]?.connections || 'N/A' : 'N/A'}
- **崩溃点**: ${result.breakingPoint?.connections || '未达到'}
- **错误率**: ${result.requests?.errors && result.requests?.total ? 
  ((result.requests.errors / result.requests.total) * 100).toFixed(2) + '%' : 'N/A'}
- **稳定性**: ${result.stability?.consistency || 'N/A'}
`).join('\n');
  }

  formatEnduranceTestsForMarkdown(enduranceTests) {
    return Object.entries(enduranceTests || {}).map(([name, result]) => `
#### ${name}
- **稳定性评分**: ${result.stability?.score || 'N/A'}
- **内存使用**: ${result.memoryUsage?.heapUsed || 'N/A'}
- **平均响应**: ${result.latency?.average || 'N/A'}ms
- **一致性**: ${result.stability?.consistency || 'N/A'}
`).join('\n');
  }

  formatSpikeTestsForMarkdown(spikeTests) {
    return Object.entries(spikeTests || {}).map(([name, result]) => `
#### ${name}
- **处理能力**: ${result.spikeHandling?.score || 'N/A'}
- **性能下降**: ${result.spikeHandling?.degradation || 'N/A'}
- **恢复率**: ${result.spikeHandling?.recoveryRate || 'N/A'}
- **处理能力**: ${result.spikeHandling?.handling || 'N/A'}
`).join('\n');
  }

  formatWebSocketTestsForMarkdown(webSocketTests) {
    return Object.entries(webSocketTests || {}).map(([name, result]) => `
#### ${name}
- **消息/秒**: ${result.messagesPerSecond || 'N/A'}
- **连接稳定性**: ${result.connectionStability || 'N/A'}
- **连接数**: ${result.connections || 'N/A'}
- **错误数**: ${result.errors || '0'}
`).join('\n');
  }

  analyzePerformanceTrends(testResults) {
    const loadTests = Object.values(testResults.loadTests || {});
    if (loadTests.length >= 2) {
      const first = loadTests[0].throughput?.average || 0;
      const last = loadTests[loadTests.length - 1].throughput?.average || 0;
      const trend = ((last - first) / first * 100).toFixed(1);
      
      if (trend > 0) {
        return `随着负载增加，吞吐量呈上升趋势 (+${trend}%)，表明系统具有良好的扩展性。`;
      } else if (trend < 0) {
        return `随着负载增加，吞吐量有所下降 (${trend}%)，可能存在性能瓶颈。`;
      } else {
        return `在不同负载下，系统吞吐量保持稳定，表明性能表现一致。`;
      }
    }
    
    return '需要更多测试数据来分析性能趋势。';
  }

  identifyKeyFindings(testResults) {
    const findings = [];
    
    // 分析负载测试
    const loadTests = Object.values(testResults.loadTests || {});
    const avgResponseTime = loadTests
      .filter(test => test.latency?.average)
      .reduce((sum, test, _, arr) => sum + parseFloat(test.latency.average) / arr.length, 0);
    
    if (avgResponseTime > 1000) {
      findings.push('平均响应时间超过1秒，需要优化API性能');
    }
    
    // 分析错误率
    const totalErrors = loadTests
      .filter(test => test.requests?.errors && test.requests?.total)
      .reduce((sum, test) => sum + test.requests.errors, 0);
    
    const totalRequests = loadTests
      .filter(test => test.requests?.total)
      .reduce((sum, test) => sum + test.requests.total, 0);
    
    if (totalRequests > 0 && (totalErrors / totalRequests) > 0.05) {
      findings.push('系统错误率超过5%，需要检查系统稳定性');
    }
    
    // 分析WebSocket性能
    const webSocketTests = Object.values(testResults.webSocketTests || {});
    if (webSocketTests.length > 0) {
      const avgMessagesPerSecond = webSocketTests
        .filter(test => test.messagesPerSecond)
        .reduce((sum, test) => sum + parseFloat(test.messagesPerSecond), 0) / webSocketTests.length;
      
      if (avgMessagesPerSecond < 10) {
        findings.push('WebSocket消息处理能力较低，可能影响实时性能');
      }
    }
    
    if (findings.length === 0) {
      findings.push('系统性能表现良好，各项指标均在正常范围内');
    }
    
    return findings;
  }

  generateExecutiveSummary(testResults) {
    const analysis = this.analyzeResults(testResults);
    
    return {
      overallStatus: parseFloat(analysis.overallScore) >= 80 ? 'excellent' : 
                     parseFloat(analysis.overallScore) >= 60 ? 'good' : 'needs-improvement',
      keyMetrics: {
        score: analysis.overallScore,
        successRate: analysis.successRate,
        avgResponseTime: analysis.averageResponseTime,
        peakThroughput: analysis.peakThroughput
      },
      topRecommendations: this.generateRecommendations(testResults).slice(0, 5),
      criticalIssues: this.identifyKeyFindings(testResults).filter(finding => 
        finding.includes('需要') || finding.includes('超过') || finding.includes('较低'))
    };
  }

  // 生成图表的方法（简化版，实际项目中可以使用Chart.js等库）
  async generateResponseTimeChart(testResults, reportName) {
    // 这里可以集成Chart.js或其他图表库
    console.log('📊 生成响应时间图表...');
    return null; // 暂时返回null
  }

  async generateThroughputChart(testResults, reportName) {
    console.log('📊 生成吞吐量图表...');
    return null;
  }

  async generateErrorRateChart(testResults, reportName) {
    console.log('📊 生成错误率图表...');
    return null;
  }

  async generateResourceUsageChart(testResults, reportName) {
    console.log('📊 生成资源使用图表...');
    return null;
  }
}

// 命令行接口
if (require.main === module) {
  const args = process.argv.slice(2);
  const resultsFile = args[0];
  const outputName = args[1];
  
  if (!resultsFile) {
    console.log('用法: node report-generator.js <results-file> [output-name]');
    process.exit(1);
  }
  
  try {
    const testResults = JSON.parse(fs.readFileSync(resultsFile, 'utf8'));
    const generator = new PerformanceReportGenerator();
    
    generator.generateCompleteReport(testResults, outputName).then(result => {
      console.log('✅ 报告生成完成');
      console.log('📁 查看报告目录:', generator.outputDir);
    }).catch(error => {
      console.error('❌ 报告生成失败:', error);
      process.exit(1);
    });
    
  } catch (error) {
    console.error('❌ 读取测试结果文件失败:', error.message);
    process.exit(1);
  }
}

module.exports = PerformanceReportGenerator;
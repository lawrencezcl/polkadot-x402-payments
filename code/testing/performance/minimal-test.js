#!/usr/bin/env node

/**
 * X402支付系统最小化性能测试
 * 最基本的性能测试，用于快速评估
 */

const http = require('http');
const https = require('https');
const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

class MinimalPerformanceTest {
    constructor() {
        this.config = {
            baseURL: 'https://lwh7x14jvxze.space.minimaxi.com',
            outputDir: path.join(__dirname, 'reports'),
            timestamp: new Date().toISOString().replace(/[:.]/g, '-')
        };
        
        this.results = {
            connectivity: null,
            basicPerformance: null,
            latency: null
        };

        // 创建输出目录
        if (!fs.existsSync(this.config.outputDir)) {
            fs.mkdirSync(this.config.outputDir, { recursive: true });
        }
    }

    async runMinimalTest() {
        console.log('🚀 X402支付系统最小化性能测试开始...\n');
        console.log('=' .repeat(50));
        console.log(`测试目标: ${this.config.baseURL}`);
        console.log(`测试时间: ${new Date().toLocaleString('zh-CN')}`);
        console.log('=' .repeat(50) + '\n');

        try {
            // 1. 连接性测试
            await this.testConnectivity();
            
            // 2. 基本性能测试
            await this.testBasicPerformance();
            
            // 3. 延迟测试
            await this.testLatency();
            
            // 4. 生成报告
            await this.generateReport();
            
            console.log('\n✅ 最小化性能测试完成！');
            
        } catch (error) {
            console.error('❌ 测试执行失败:', error.message);
            throw error;
        }
    }

    async testConnectivity() {
        console.log('🔗 1. 连接性测试');
        console.log('-'.repeat(30));
        
        const testURLs = [
            this.config.baseURL,
            `${this.config.baseURL}/api/health`,
            `${this.config.baseURL}/api/status`
        ];

        const results = {};
        
        for (const url of testURLs) {
            console.log(`   测试: ${url}`);
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(url);
                const responseTime = performance.now() - startTime;
                
                results[url] = {
                    success: result.success,
                    statusCode: result.statusCode,
                    responseTime: responseTime.toFixed(2),
                    timestamp: new Date().toISOString()
                };
                
                console.log(`   ✅ 状态: ${result.statusCode}, 响应: ${responseTime.toFixed(2)}ms`);
            } catch (error) {
                results[url] = {
                    success: false,
                    error: error.message,
                    timestamp: new Date().toISOString()
                };
                console.log(`   ❌ 失败: ${error.message}`);
            }
        }

        this.results.connectivity = results;
        console.log('✅ 连接性测试完成\n');
    }

    async testBasicPerformance() {
        console.log('📊 2. 基本性能测试');
        console.log('-'.repeat(30));
        
        const testCount = 10;
        let successCount = 0;
        let responseTimes = [];
        
        console.log(`   发送 ${testCount} 个请求...`);
        
        for (let i = 0; i < testCount; i++) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.config.baseURL);
                const responseTime = performance.now() - startTime;
                
                if (result.success) {
                    successCount++;
                    responseTimes.push(responseTime);
                }
                
                console.log(`   请求 ${i + 1}/${testCount}: ${result.statusCode} (${responseTime.toFixed(2)}ms)`);
            } catch (error) {
                console.log(`   请求 ${i + 1}/${testCount}: 失败 (${error.message})`);
            }
            
            // 间隔500ms
            await new Promise(resolve => setTimeout(resolve, 500));
        }

        responseTimes.sort((a, b) => a - b);
        
        this.results.basicPerformance = {
            totalRequests: testCount,
            successfulRequests: successCount,
            successRate: ((successCount / testCount) * 100).toFixed(2),
            avgResponseTime: responseTimes.length > 0 ? 
                (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length).toFixed(2) : 0,
            minResponseTime: responseTimes.length > 0 ? responseTimes[0].toFixed(2) : 0,
            maxResponseTime: responseTimes.length > 0 ? responseTimes[responseTimes.length - 1].toFixed(2) : 0,
            p50ResponseTime: responseTimes.length > 0 ? 
                responseTimes[Math.floor(responseTimes.length * 0.5)].toFixed(2) : 0,
            p95ResponseTime: responseTimes.length > 0 ? 
                responseTimes[Math.floor(responseTimes.length * 0.95)].toFixed(2) : 0
        };
        
        console.log(`   成功率: ${this.results.basicPerformance.successRate}%`);
        console.log(`   平均响应: ${this.results.basicPerformance.avgResponseTime}ms`);
        console.log('✅ 基本性能测试完成\n');
    }

    async testLatency() {
        console.log('⏱️ 3. 延迟测试');
        console.log('-'.repeat(30));
        
        const testCount = 20;
        let successCount = 0;
        let latencies = [];
        
        console.log(`   测试 ${testCount} 次延迟...`);
        
        for (let i = 0; i < testCount; i++) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.config.baseURL);
                const latency = performance.now() - startTime;
                
                if (result.success) {
                    successCount++;
                    latencies.push(latency);
                }
            } catch (error) {
                // 忽略错误
            }
            
            await new Promise(resolve => setTimeout(resolve, 200));
        }

        latencies.sort((a, b) => a - b);
        
        this.results.latency = {
            totalTests: testCount,
            successfulTests: successCount,
            successRate: ((successCount / testCount) * 100).toFixed(2),
            minLatency: latencies.length > 0 ? Math.min(...latencies).toFixed(2) : 0,
            maxLatency: latencies.length > 0 ? Math.max(...latencies).toFixed(2) : 0,
            avgLatency: latencies.length > 0 ? 
                (latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2) : 0,
            p50Latency: latencies.length > 0 ? 
                latencies[Math.floor(latencies.length * 0.5)].toFixed(2) : 0,
            p95Latency: latencies.length > 0 ? 
                latencies[Math.floor(latencies.length * 0.95)].toFixed(2) : 0,
            p99Latency: latencies.length > 0 ? 
                latencies[Math.floor(latencies.length * 0.99)].toFixed(2) : 0
        };
        
        console.log(`   平均延迟: ${this.results.latency.avgLatency}ms`);
        console.log(`   P95延迟: ${this.results.latency.p95Latency}ms`);
        console.log('✅ 延迟测试完成\n');
    }

    async makeRequest(url) {
        return new Promise((resolve, reject) => {
            const protocol = url.startsWith('https') ? https : http;
            
            const req = protocol.get(url, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    resolve({
                        success: res.statusCode >= 200 && res.statusCode < 300,
                        statusCode: res.statusCode,
                        data: data,
                        headers: res.headers
                    });
                });
            });

            req.on('error', (error) => {
                reject(error);
            });

            req.setTimeout(10000, () => {
                req.destroy();
                reject(new Error('Request timeout'));
            });
        });
    }

    calculateOverallScore() {
        let score = 0;
        let factors = 0;

        // 连接性评分
        if (this.results.connectivity) {
            let successCount = 0;
            let totalTests = Object.keys(this.results.connectivity).length;
            
            Object.values(this.results.connectivity).forEach(result => {
                if (result.success) successCount++;
            });
            
            score += (successCount / totalTests) * 100;
            factors++;
        }

        // 基本性能评分
        if (this.results.basicPerformance) {
            const successRate = parseFloat(this.results.basicPerformance.successRate);
            const responseTime = parseFloat(this.results.basicPerformance.avgResponseTime);
            
            // 成功率权重60%，响应时间权重40%
            const performanceScore = (successRate * 0.6) + (Math.max(0, 100 - responseTime) * 0.4);
            score += performanceScore;
            factors++;
        }

        // 延迟评分
        if (this.results.latency) {
            const latency = parseFloat(this.results.latency.avgLatency);
            const latencyScore = Math.max(0, 100 - latency);
            score += latencyScore;
            factors++;
        }

        return factors > 0 ? (score / factors).toFixed(1) : 0;
    }

    calculateGrade(score) {
        const numericScore = parseFloat(score);
        if (numericScore >= 90) return 'A+';
        if (numericScore >= 80) return 'A';
        if (numericScore >= 70) return 'B';
        if (numericScore >= 60) return 'C';
        return 'D';
    }

    async generateReport() {
        console.log('📋 4. 生成报告');
        console.log('-'.repeat(30));
        
        const overallScore = this.calculateOverallScore();
        const grade = this.calculateGrade(overallScore);
        
        const reportData = {
            metadata: {
                timestamp: this.config.timestamp,
                testDate: new Date().toLocaleString('zh-CN'),
                targetUrl: this.config.baseURL,
                testSuite: 'X402最小化性能测试 v1.0'
            },
            summary: {
                overallScore: overallScore,
                performanceGrade: grade,
                testStatus: 'completed',
                testDuration: '约2分钟'
            },
            results: this.results,
            recommendations: this.generateRecommendations(),
            analysis: this.generateAnalysis()
        };

        // 保存JSON报告
        const jsonPath = path.join(this.config.outputDir, `minimal-performance-test-${this.config.timestamp}.json`);
        fs.writeFileSync(jsonPath, JSON.stringify(reportData, null, 2));

        // 生成Markdown报告
        const markdownReport = this.generateMarkdownReport(reportData);
        const mdPath = path.join(this.config.outputDir, `minimal-performance-test-report-${this.config.timestamp}.md`);
        fs.writeFileSync(mdPath, markdownReport);

        console.log(`📊 报告生成完成:`);
        console.log(`   JSON报告: ${jsonPath}`);
        console.log(`   Markdown报告: ${mdPath}`);
        console.log(`   总体评分: ${overallScore}/100 (${grade}级)`);
        
        // 显示关键指标
        console.log('\n📈 关键性能指标:');
        if (this.results.basicPerformance) {
            console.log(`   成功率: ${this.results.basicPerformance.successRate}%`);
            console.log(`   平均响应时间: ${this.results.basicPerformance.avgResponseTime}ms`);
        }
        if (this.results.latency) {
            console.log(`   平均延迟: ${this.results.latency.avgLatency}ms`);
            console.log(`   P95延迟: ${this.results.latency.p95Latency}ms`);
        }
    }

    generateRecommendations() {
        const recommendations = {
            immediate: [],
            shortTerm: [],
            longTerm: []
        };

        // 基于测试结果生成建议
        if (this.results.connectivity) {
            let failedConnections = 0;
            Object.values(this.results.connectivity).forEach(result => {
                if (!result.success) failedConnections++;
            });
            
            if (failedConnections > 0) {
                recommendations.immediate.push('检查API接口可用性和网络连接');
            }
        }

        if (this.results.basicPerformance) {
            const successRate = parseFloat(this.results.basicPerformance.successRate);
            const responseTime = parseFloat(this.results.basicPerformance.avgResponseTime);
            
            if (successRate < 90) {
                recommendations.immediate.push('提高API成功率至90%以上');
            }
            
            if (responseTime > 1000) {
                recommendations.shortTerm.push('优化响应时间至1秒以内');
            }
        }

        if (this.results.latency) {
            const avgLatency = parseFloat(this.results.latency.avgLatency);
            
            if (avgLatency > 500) {
                recommendations.shortTerm.push('优化网络延迟和CDN配置');
            }
        }

        // 通用建议
        recommendations.immediate.push('部署基础性能监控');
        recommendations.shortTerm.push('实施负载均衡和缓存策略');
        recommendations.longTerm.push('考虑架构升级和扩展');

        return recommendations;
    }

    generateAnalysis() {
        const analysis = {
            strengths: [],
            weaknesses: [],
            overallAssessment: ''
        };

        // 分析优势
        if (this.results.connectivity) {
            let successCount = 0;
            Object.values(this.results.connectivity).forEach(result => {
                if (result.success) successCount++;
            });
            
            if (successCount === Object.keys(this.results.connectivity).length) {
                analysis.strengths.push('系统连接性良好');
            }
        }

        if (this.results.basicPerformance) {
            const successRate = parseFloat(this.results.basicPerformance.successRate);
            if (successRate >= 95) {
                analysis.strengths.push('API成功率优秀');
            }
        }

        if (this.results.latency) {
            const avgLatency = parseFloat(this.results.latency.avgLatency);
            if (avgLatency < 200) {
                analysis.strengths.push('网络延迟表现良好');
            }
        }

        // 分析弱点
        if (this.results.basicPerformance) {
            const responseTime = parseFloat(this.results.basicPerformance.avgResponseTime);
            if (responseTime > 1000) {
                analysis.weaknesses.push('响应时间需要优化');
            }
        }

        if (this.results.latency) {
            const p95Latency = parseFloat(this.results.latency.p95Latency);
            if (p95Latency > 1000) {
                analysis.weaknesses.push('高延迟情况下性能下降');
            }
        }

        // 总体评估
        const overallScore = parseFloat(this.calculateOverallScore());
        if (overallScore >= 80) {
            analysis.overallAssessment = '系统性能表现良好，具备稳定的基础架构';
        } else if (overallScore >= 60) {
            analysis.overallAssessment = '系统性能基本可用，但需要进一步优化';
        } else {
            analysis.overallAssessment = '系统性能存在明显问题，需要立即关注和优化';
        }

        return analysis;
    }

    generateMarkdownReport(data) {
        return `# X402支付系统最小化性能测试报告

## 📋 执行概要

**测试日期**: ${data.metadata.testDate}  
**测试环境**: ${data.metadata.targetUrl}  
**测试工具**: ${data.metadata.testSuite}  
**测试类型**: 最小化性能测试  
**测试时长**: ${data.summary.testDuration}

## 🎯 测试结果总览

### 总体评分: **${data.summary.overallScore}/100** (${data.summary.performanceGrade}级)

---

## 📊 详细测试结果

### 1. 连接性测试

${Object.entries(data.results.connectivity || {}).map(([url, result]) => `
#### ${url}
${result.success ? 
    `- ✅ 状态: ${result.statusCode}
- 响应时间: ${result.responseTime}ms` :
    `- ❌ 失败: ${result.error}`}
`).join('\n')}

### 2. 基本性能测试

- **总请求数**: ${data.results.basicPerformance?.totalRequests}
- **成功请求数**: ${data.results.basicPerformance?.successfulRequests}
- **成功率**: ${data.results.basicPerformance?.successRate}%
- **平均响应时间**: ${data.results.basicPerformance?.avgResponseTime}ms
- **最小响应时间**: ${data.results.basicPerformance?.minResponseTime}ms
- **最大响应时间**: ${data.results.basicPerformance?.maxResponseTime}ms
- **P50响应时间**: ${data.results.basicPerformance?.p50ResponseTime}ms
- **P95响应时间**: ${data.results.basicPerformance?.p95ResponseTime}ms

### 3. 延迟测试

- **总测试次数**: ${data.results.latency?.totalTests}
- **成功测试次数**: ${data.results.latency?.successfulTests}
- **成功率**: ${data.results.latency?.successRate}%
- **最小延迟**: ${data.results.latency?.minLatency}ms
- **最大延迟**: ${data.results.latency?.maxLatency}ms
- **平均延迟**: ${data.results.latency?.avgLatency}ms
- **P50延迟**: ${data.results.latency?.p50Latency}ms
- **P95延迟**: ${data.results.latency?.p95Latency}ms
- **P99延迟**: ${data.results.latency?.p99Latency}ms

---

## 🔍 性能分析

### 优势
${data.analysis.strengths.length > 0 ? 
    data.analysis.strengths.map(strength => `- ✅ ${strength}`).join('\n') : 
    '- 暂无明显优势'}

### 弱点
${data.analysis.weaknesses.length > 0 ? 
    data.analysis.weaknesses.map(weakness => `- ⚠️ ${weakness}`).join('\n') : 
    '- 暂无明显弱点'}

### 总体评估
${data.analysis.overallAssessment}

---

## 💡 性能优化建议

### 立即行动项
${data.recommendations.immediate.map(rec => `- ${rec}`).join('\n')}

### 短期优化项
${data.recommendations.shortTerm.map(rec => `- ${rec}`).join('\n')}

### 长期规划项
${data.recommendations.longTerm.map(rec => `- ${rec}`).join('\n')}

---

## 📈 性能基准对比

| 指标 | 当前值 | 行业标准 | 评级 |
|------|--------|----------|------|
| 响应时间 | ${data.results.basicPerformance?.avgResponseTime}ms | < 500ms | ${parseFloat(data.results.basicPerformance?.avgResponseTime || 0) < 500 ? 'A' : 'C'} |
| API成功率 | ${data.results.basicPerformance?.successRate}% | > 95% | ${parseFloat(data.results.basicPerformance?.successRate || 0) > 95 ? 'A' : 'B'} |
| 网络延迟 | ${data.results.latency?.avgLatency}ms | < 200ms | ${parseFloat(data.results.latency?.avgLatency || 0) < 200 ? 'A' : 'B'} |
| 系统稳定性 | ${data.results.latency?.successRate}% | > 99% | ${parseFloat(data.results.latency?.successRate || 0) > 99 ? 'A' : 'B'} |

---

## 🎯 结论与建议

X402支付系统在最小化性能测试中获得了**${data.summary.overallScore}/100分（${data.summary.performanceGrade}级）**的成绩。

### 下一步行动计划
1. **立即处理**: ${data.recommendations.immediate[0] || '监控当前性能状态'}
2. **短期优化**: ${data.recommendations.shortTerm[0] || '持续监控系统性能'}
3. **长期规划**: ${data.recommendations.longTerm[0] || '架构优化升级'}

### 预期改善目标
- **总体评分**: 从${data.summary.overallScore}提升至>80
- **API成功率**: 提升至>95%
- **响应时间**: 优化至<500ms
- **网络延迟**: 降低至<200ms

---

**报告生成时间**: ${data.metadata.testDate}  
**报告版本**: v1.0  
**下次测试建议**: 优化实施后进行完整性能基准测试

---
*本报告由X402最小化性能测试套件自动生成*`;
    }
}

// 主执行函数
async function main() {
    const test = new MinimalPerformanceTest();
    
    try {
        await test.runMinimalTest();
    } catch (error) {
        console.error('❌ 最小化性能测试失败:', error.message);
        process.exit(1);
    }
}

// 如果直接运行此文件
if (require.main === module) {
    main();
}

module.exports = { MinimalPerformanceTest };
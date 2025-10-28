#!/usr/bin/env node

/**
 * X402支付系统快速性能基准测试
 * 简化版本，用于快速评估系统性能
 */

const http = require('http');
const https = require('https');
const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

class QuickPerformanceBenchmark {
    constructor() {
        this.config = {
            baseURL: 'https://lwh7x14jvxze.space.minimaxi.com',
            outputDir: path.join(__dirname, 'reports'),
            timestamp: new Date().toISOString().replace(/[:.]/g, '-')
        };
        
        this.results = {
            basicPerformance: null,
            concurrencyTest: null,
            networkTest: null,
            overallScore: 0
        };

        // 创建输出目录
        if (!fs.existsSync(this.config.outputDir)) {
            fs.mkdirSync(this.config.outputDir, { recursive: true });
        }
    }

    async runQuickBenchmark() {
        console.log('🚀 X402支付系统快速性能基准测试开始...\n');
        console.log('=' .repeat(60));
        console.log(`测试目标: ${this.config.baseURL}`);
        console.log(`测试时间: ${new Date().toLocaleString('zh-CN')}`);
        console.log('=' .repeat(60) + '\n');

        try {
            // 1. 基础性能测试
            await this.runBasicPerformanceTest();
            
            // 2. 并发测试
            await this.runConcurrencyTest();
            
            // 3. 网络测试
            await this.runNetworkTest();
            
            // 4. 生成报告
            await this.generateReport();
            
            console.log('\n✅ 快速性能基准测试完成！');
            
        } catch (error) {
            console.error('❌ 测试执行失败:', error.message);
            throw error;
        }
    }

    async runBasicPerformanceTest() {
        console.log('📊 1. 基础性能测试');
        console.log('-'.repeat(40));
        
        const testURLs = [
            this.config.baseURL,
            `${this.config.baseURL}/api/health`,
            `${this.config.baseURL}/api/status`
        ];

        const results = {};
        
        for (const url of testURLs) {
            console.log(`   测试: ${url}`);
            try {
                const metrics = await this.testEndpoint(url, 20, 30);
                results[url] = metrics;
                console.log(`   ✅ 成功率: ${metrics.successRate}%, 响应: ${metrics.avgResponseTime}ms`);
            } catch (error) {
                results[url] = { error: error.message };
                console.log(`   ❌ 失败: ${error.message}`);
            }
        }

        this.results.basicPerformance = results;
        console.log('✅ 基础性能测试完成\n');
    }

    async runConcurrencyTest() {
        console.log('⚡ 2. 并发测试');
        console.log('-'.repeat(40));
        
        const concurrencyLevels = [10, 50, 100];
        const results = {};
        
        for (const level of concurrencyLevels) {
            console.log(`   并发级别: ${level}`);
            try {
                const metrics = await this.simulateConcurrentUsers(level, 20);
                results[`${level}_users`] = metrics;
                console.log(`   ✅ 成功率: ${metrics.successRate}%, 吞吐量: ${metrics.throughput.toFixed(2)} req/sec`);
            } catch (error) {
                results[`${level}_users`] = { error: error.message };
                console.log(`   ❌ 失败: ${error.message}`);
            }
        }

        this.results.concurrencyTest = results;
        console.log('✅ 并发测试完成\n');
    }

    async runNetworkTest() {
        console.log('🌐 3. 网络测试');
        console.log('-'.repeat(40));
        
        const results = {
            latency: await this.testLatency(50),
            bandwidth: await this.testBandwidth(20)
        };
        
        console.log(`   平均延迟: ${results.latency.avg}ms`);
        console.log(`   带宽: ${results.bandwidth.throughputMbps} Mbps`);
        console.log('✅ 网络测试完成\n');

        this.results.networkTest = results;
    }

    async testEndpoint(url, connections, duration) {
        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        
        let requestCount = 0;
        let successCount = 0;
        let errorCount = 0;
        let responseTimes = [];

        const workers = [];
        for (let i = 0; i < connections; i++) {
            workers.push(this.worker(url, endTime, (success, responseTime) => {
                requestCount++;
                if (success) {
                    successCount++;
                    responseTimes.push(responseTime);
                } else {
                    errorCount++;
                }
            }));
        }

        await Promise.all(workers);

        const totalTime = (Date.now() - startTime) / 1000;
        const avgResponseTime = responseTimes.length > 0 ? 
            responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0;

        return {
            totalRequests: requestCount,
            successfulRequests: successCount,
            failedRequests: errorCount,
            successRate: (successCount / requestCount * 100).toFixed(2),
            avgResponseTime: avgResponseTime.toFixed(2),
            throughput: (requestCount / totalTime).toFixed(2),
            p95ResponseTime: responseTimes.length > 0 ? 
                responseTimes.sort((a, b) => a - b)[Math.floor(responseTimes.length * 0.95)].toFixed(2) : 0
        };
    }

    async simulateConcurrentUsers(userCount, duration) {
        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        
        let requestCount = 0;
        let successCount = 0;
        let errorCount = 0;
        let responseTimes = [];

        const users = [];
        for (let i = 0; i < userCount; i++) {
            users.push(this.user(this.config.baseURL, endTime, (success, responseTime) => {
                requestCount++;
                if (success) {
                    successCount++;
                    responseTimes.push(responseTime);
                } else {
                    errorCount++;
                }
            }));
        }

        await Promise.all(users);

        const totalTime = (Date.now() - startTime) / 1000;
        const avgResponseTime = responseTimes.length > 0 ? 
            responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0;

        return {
            totalRequests: requestCount,
            successfulRequests: successCount,
            failedRequests: errorCount,
            successRate: (successCount / requestCount * 100).toFixed(2),
            avgResponseTime: avgResponseTime.toFixed(2),
            throughput: (requestCount / totalTime).toFixed(2),
            p95ResponseTime: responseTimes.length > 0 ? 
                responseTimes.sort((a, b) => a - b)[Math.floor(responseTimes.length * 0.95)].toFixed(2) : 0
        };
    }

    async testLatency(requestCount) {
        const latencies = [];
        
        for (let i = 0; i < requestCount; i++) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.config.baseURL);
                const latency = performance.now() - startTime;
                if (result.success) {
                    latencies.push(latency);
                }
            } catch (error) {
                // 忽略错误
            }
            
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        latencies.sort((a, b) => a - b);
        
        return {
            min: Math.min(...latencies).toFixed(2),
            max: Math.max(...latencies).toFixed(2),
            avg: latencies.length > 0 ? (latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2) : 0,
            p50: latencies.length > 0 ? latencies[Math.floor(latencies.length * 0.5)].toFixed(2) : 0,
            p95: latencies.length > 0 ? latencies[Math.floor(latencies.length * 0.95)].toFixed(2) : 0
        };
    }

    async testBandwidth(duration) {
        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        let totalBytes = 0;
        let requestCount = 0;

        while (Date.now() < endTime) {
            try {
                const result = await this.makeRequest(this.config.baseURL);
                if (result.success && result.data) {
                    totalBytes += result.data.length;
                    requestCount++;
                }
            } catch (error) {
                // 忽略错误
            }
            
            await new Promise(resolve => setTimeout(resolve, 200));
        }

        const actualTime = (Date.now() - startTime) / 1000;
        const throughputBps = totalBytes / actualTime;
        const throughputMbps = (throughputBps * 8) / (1024 * 1024);

        return {
            totalBytes: totalBytes,
            totalRequests: requestCount,
            duration: actualTime.toFixed(2),
            throughputBps: throughputBps.toFixed(2),
            throughputMbps: throughputMbps.toFixed(2),
            requestsPerSecond: (requestCount / actualTime).toFixed(2)
        };
    }

    async worker(url, endTime, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(url);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime);
            } catch (error) {
                callback(false, 0);
            }
            
            await new Promise(resolve => setTimeout(resolve, Math.random() * 100));
        }
    }

    async user(url, endTime, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(url);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime);
            } catch (error) {
                callback(false, 0);
            }
            
            // 模拟用户思考时间
            await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 3000));
        }
    }

    async makeRequest(url) {
        return new Promise((resolve) => {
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
                resolve({
                    success: false,
                    error: error.message
                });
            });

            req.setTimeout(5000, () => {
                req.destroy();
                resolve({
                    success: false,
                    error: 'Request timeout'
                });
            });
        });
    }

    calculateOverallScore() {
        let score = 0;
        let factors = 0;

        // 基础性能评分
        if (this.results.basicPerformance) {
            let totalSuccessRate = 0;
            let testCount = 0;
            
            Object.values(this.results.basicPerformance).forEach(result => {
                if (!result.error && result.successRate) {
                    totalSuccessRate += parseFloat(result.successRate);
                    testCount++;
                }
            });
            
            if (testCount > 0) {
                score += totalSuccessRate / testCount;
                factors++;
            }
        }

        // 并发性能评分
        if (this.results.concurrencyTest) {
            let avgSuccessRate = 0;
            let concurrencyCount = 0;
            
            Object.values(this.results.concurrencyTest).forEach(result => {
                if (!result.error && result.successRate) {
                    avgSuccessRate += parseFloat(result.successRate);
                    concurrencyCount++;
                }
            });
            
            if (concurrencyCount > 0) {
                score += avgSuccessRate / concurrencyCount;
                factors++;
            }
        }

        // 网络性能评分
        if (this.results.networkTest) {
            const latencyScore = Math.max(0, 100 - parseFloat(this.results.networkTest.latency.avg));
            score += latencyScore;
            factors++;
        }

        this.results.overallScore = factors > 0 ? (score / factors).toFixed(1) : 0;
        return this.results.overallScore;
    }

    async generateReport() {
        console.log('📋 4. 生成报告');
        console.log('-'.repeat(40));
        
        const overallScore = this.calculateOverallScore();
        
        const reportData = {
            metadata: {
                timestamp: this.config.timestamp,
                testDate: new Date().toLocaleString('zh-CN'),
                targetUrl: this.config.baseURL,
                testSuite: 'X402快速性能基准测试 v1.0'
            },
            summary: {
                overallScore: overallScore,
                performanceGrade: this.calculateGrade(overallScore),
                testStatus: 'completed'
            },
            results: this.results,
            recommendations: this.generateRecommendations()
        };

        // 保存JSON报告
        const jsonPath = path.join(this.config.outputDir, `quick-benchmark-${this.config.timestamp}.json`);
        fs.writeFileSync(jsonPath, JSON.stringify(reportData, null, 2));

        // 生成Markdown报告
        const markdownReport = this.generateMarkdownReport(reportData);
        const mdPath = path.join(this.config.outputDir, `quick-benchmark-report-${this.config.timestamp}.md`);
        fs.writeFileSync(mdPath, markdownReport);

        console.log(`📊 报告生成完成:`);
        console.log(`   JSON报告: ${jsonPath}`);
        console.log(`   Markdown报告: ${mdPath}`);
        console.log(`   总体评分: ${overallScore}/100 (${this.calculateGrade(overallScore)}级)`);
    }

    calculateGrade(score) {
        const numericScore = parseFloat(score);
        if (numericScore >= 90) return 'A+';
        if (numericScore >= 80) return 'A';
        if (numericScore >= 70) return 'B';
        if (numericScore >= 60) return 'C';
        return 'D';
    }

    generateRecommendations() {
        const recommendations = {
            immediate: [],
            shortTerm: [],
            longTerm: []
        };

        // 基于测试结果生成建议
        if (this.results.basicPerformance) {
            Object.values(this.results.basicPerformance).forEach(result => {
                if (!result.error && parseFloat(result.successRate) < 90) {
                    recommendations.immediate.push('检查API接口可用性');
                }
            });
        }

        if (this.results.networkTest) {
            const latency = parseFloat(this.results.networkTest.latency.avg);
            if (latency > 300) {
                recommendations.shortTerm.push('优化网络延迟和CDN配置');
            }
        }

        // 通用建议
        recommendations.immediate.push('部署实时性能监控');
        recommendations.shortTerm.push('实施负载均衡和缓存策略');
        recommendations.longTerm.push('考虑架构升级和扩展');

        return recommendations;
    }

    generateMarkdownReport(data) {
        return `# X402支付系统快速性能基准测试报告

## 📋 执行概要

**测试日期**: ${data.metadata.testDate}  
**测试环境**: ${data.metadata.targetUrl}  
**测试工具**: ${data.metadata.testSuite}  
**测试类型**: 快速性能基准测试  

## 🎯 测试结果总览

### 总体评分: **${data.summary.overallScore}/100** (${data.summary.performanceGrade}级)

---

## 📊 详细测试结果

### 1. 基础性能测试

${Object.entries(data.results.basicPerformance || {}).map(([url, result]) => `
#### ${url}
${result.error ? 
    `- ❌ 测试失败: ${result.error}` :
    `- 成功率: ${result.successRate}%
- 平均响应时间: ${result.avgResponseTime}ms
- 吞吐量: ${result.throughput} req/sec
- P95响应时间: ${result.p95ResponseTime}ms`}
`).join('\n')}

### 2. 并发测试

${Object.entries(data.results.concurrencyTest || {}).map(([users, result]) => `
#### ${users.replace('_', ' ')}
${result.error ? 
    `- ❌ 测试失败: ${result.error}` :
    `- 成功率: ${result.successRate}%
- 平均响应时间: ${result.avgResponseTime}ms
- 吞吐量: ${result.throughput} req/sec`}
`).join('\n')}

### 3. 网络测试

#### 延迟测试
- **最小延迟**: ${data.results.networkTest?.latency?.min}ms
- **平均延迟**: ${data.results.networkTest?.latency?.avg}ms
- **P95延迟**: ${data.results.networkTest?.latency?.p95}ms

#### 带宽测试
- **总传输量**: ${data.results.networkTest?.bandwidth ? (data.results.networkTest.bandwidth.totalBytes / 1024 / 1024).toFixed(2) : 0} MB
- **带宽**: ${data.results.networkTest?.bandwidth?.throughputMbps} Mbps
- **请求频率**: ${data.results.networkTest?.bandwidth?.requestsPerSecond} req/sec

---

## 💡 性能优化建议

### 立即行动项
${data.recommendations.immediate.map(rec => `- ${rec}`).join('\n')}

### 短期优化项
${data.recommendations.shortTerm.map(rec => `- ${rec}`).join('\n')}

### 长期规划项
${data.recommendations.longTerm.map(rec => `- ${rec}`).join('\n')}

---

## 🎯 结论

X402支付系统在快速性能基准测试中获得了**${data.summary.overallScore}/100分（${data.summary.performanceGrade}级）**的成绩。

### 下一步行动计划
1. **立即处理**: ${data.recommendations.immediate[0] || '监控当前性能状态'}
2. **短期优化**: ${data.recommendations.shortTerm[0] || '持续监控系统性能'}
3. **长期规划**: ${data.recommendations.longTerm[0] || '架构优化升级'}

---

**报告生成时间**: ${data.metadata.testDate}  
**报告版本**: v1.0  
**下次测试建议**: 优化实施后进行详细性能测试

---
*本报告由X402快速性能基准测试套件自动生成*`;
    }
}

// 主执行函数
async function main() {
    const benchmark = new QuickPerformanceBenchmark();
    
    try {
        await benchmark.runQuickBenchmark();
    } catch (error) {
        console.error('❌ 快速性能基准测试失败:', error.message);
        process.exit(1);
    }
}

// 如果直接运行此文件
if (require.main === module) {
    main();
}

module.exports = { QuickPerformanceBenchmark };
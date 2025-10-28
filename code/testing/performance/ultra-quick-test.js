#!/usr/bin/env node

/**
 * X402支付系统超快速性能测试
 * 最基本的连接和响应时间测试
 */

const https = require('https');
const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

class UltraQuickTest {
    constructor() {
        this.config = {
            baseURL: 'https://lwh7x14jvxze.space.minimaxi.com',
            outputDir: path.join(__dirname, 'reports'),
            timestamp: new Date().toISOString().replace(/[:.]/g, '-')
        };
        
        this.results = {
            connectivity: null,
            performance: null,
            timestamp: new Date().toISOString()
        };

        // 创建输出目录
        if (!fs.existsSync(this.config.outputDir)) {
            fs.mkdirSync(this.config.outputDir, { recursive: true });
        }
    }

    async runUltraQuickTest() {
        console.log('🚀 X402支付系统超快速性能测试\n');
        console.log(`目标: ${this.config.baseURL}`);
        console.log(`时间: ${new Date().toLocaleString('zh-CN')}\n`);

        try {
            // 1. 快速连接测试
            await this.quickConnectivityTest();
            
            // 2. 快速性能测试
            await this.quickPerformanceTest();
            
            // 3. 生成报告
            await this.generateReport();
            
            console.log('\n✅ 超快速性能测试完成！');
            
        } catch (error) {
            console.error('❌ 测试失败:', error.message);
            throw error;
        }
    }

    async quickConnectivityTest() {
        console.log('🔗 连接性测试...');
        
        const testURLs = [
            this.config.baseURL,
            `${this.config.baseURL}/api/health`
        ];

        const results = {};
        
        for (const url of testURLs) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(url);
                const responseTime = performance.now() - startTime;
                
                results[url] = {
                    success: result.success,
                    statusCode: result.statusCode,
                    responseTime: responseTime.toFixed(2),
                    contentLength: result.data ? result.data.length : 0
                };
                
                console.log(`   ✅ ${url}: ${result.statusCode} (${responseTime.toFixed(2)}ms)`);
            } catch (error) {
                results[url] = {
                    success: false,
                    error: error.message
                };
                console.log(`   ❌ ${url}: ${error.message}`);
            }
        }

        this.results.connectivity = results;
    }

    async quickPerformanceTest() {
        console.log('\n📊 性能测试...');
        
        const testCount = 5;
        let successCount = 0;
        let responseTimes = [];
        
        for (let i = 0; i < testCount; i++) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.config.baseURL);
                const responseTime = performance.now() - startTime;
                
                if (result.success) {
                    successCount++;
                    responseTimes.push(responseTime);
                }
                
                console.log(`   请求 ${i + 1}: ${result.statusCode} (${responseTime.toFixed(2)}ms)`);
            } catch (error) {
                console.log(`   请求 ${i + 1}: 失败 (${error.message})`);
            }
            
            // 间隔1秒
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        responseTimes.sort((a, b) => a - b);
        
        this.results.performance = {
            totalRequests: testCount,
            successfulRequests: successCount,
            successRate: ((successCount / testCount) * 100).toFixed(1),
            avgResponseTime: responseTimes.length > 0 ? 
                (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length).toFixed(2) : 0,
            minResponseTime: responseTimes.length > 0 ? responseTimes[0].toFixed(2) : 0,
            maxResponseTime: responseTimes.length > 0 ? responseTimes[responseTimes.length - 1].toFixed(2) : 0,
            p50ResponseTime: responseTimes.length > 0 ? 
                responseTimes[Math.floor(responseTimes.length * 0.5)].toFixed(2) : 0
        };
        
        console.log(`   成功率: ${this.results.performance.successRate}%`);
        console.log(`   平均响应: ${this.results.performance.avgResponseTime}ms`);
    }

    async makeRequest(url) {
        return new Promise((resolve, reject) => {
            const req = https.get(url, (res) => {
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

            req.setTimeout(5000, () => {
                req.destroy();
                reject(new Error('Request timeout'));
            });
        });
    }

    calculateScore() {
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

        // 性能评分
        if (this.results.performance) {
            const successRate = parseFloat(this.results.performance.successRate);
            const responseTime = parseFloat(this.results.performance.avgResponseTime);
            
            const performanceScore = (successRate * 0.7) + (Math.max(0, 100 - responseTime / 10) * 0.3);
            score += performanceScore;
            factors++;
        }

        return factors > 0 ? (score / factors).toFixed(1) : 0;
    }

    generateGrade(score) {
        const numericScore = parseFloat(score);
        if (numericScore >= 90) return 'A+';
        if (numericScore >= 80) return 'A';
        if (numericScore >= 70) return 'B';
        if (numericScore >= 60) return 'C';
        return 'D';
    }

    async generateReport() {
        console.log('\n📋 生成报告...');
        
        const overallScore = this.calculateScore();
        const grade = this.generateGrade(overallScore);
        
        const reportData = {
            metadata: {
                timestamp: this.config.timestamp,
                testDate: new Date().toLocaleString('zh-CN'),
                targetUrl: this.config.baseURL,
                testSuite: 'X402超快速性能测试 v1.0'
            },
            summary: {
                overallScore: overallScore,
                performanceGrade: grade,
                testStatus: 'completed'
            },
            results: this.results,
            recommendations: this.generateRecommendations()
        };

        // 保存JSON报告
        const jsonPath = path.join(this.config.outputDir, `ultra-quick-test-${this.config.timestamp}.json`);
        fs.writeFileSync(jsonPath, JSON.stringify(reportData, null, 2));

        // 生成Markdown报告
        const markdownReport = this.generateMarkdownReport(reportData);
        const mdPath = path.join(this.config.outputDir, `ultra-quick-test-report-${this.config.timestamp}.md`);
        fs.writeFileSync(mdPath, markdownReport);

        console.log(`📊 报告已生成:`);
        console.log(`   JSON: ${jsonPath}`);
        console.log(`   Markdown: ${mdPath}`);
        console.log(`\n🎯 总体评分: ${overallScore}/100 (${grade}级)`);
    }

    generateRecommendations() {
        const recommendations = [];
        
        if (this.results.connectivity) {
            Object.values(this.results.connectivity).forEach(result => {
                if (!result.success) {
                    recommendations.push('检查API接口可用性');
                }
            });
        }

        if (this.results.performance) {
            const successRate = parseFloat(this.results.performance.successRate);
            const responseTime = parseFloat(this.results.performance.avgResponseTime);
            
            if (successRate < 100) {
                recommendations.push('提高API成功率');
            }
            
            if (responseTime > 1000) {
                recommendations.push('优化响应时间');
            }
        }

        if (recommendations.length === 0) {
            recommendations.push('性能表现良好，继续保持');
        }

        return recommendations;
    }

    generateMarkdownReport(data) {
        return `# X402支付系统超快速性能测试报告

## 📋 执行概要

**测试日期**: ${data.metadata.testDate}  
**测试环境**: ${data.metadata.targetUrl}  
**测试工具**: ${data.metadata.testSuite}  
**测试类型**: 超快速性能测试

## 🎯 测试结果总览

### 总体评分: **${data.summary.overallScore}/100** (${data.summary.performanceGrade}级)

---

## 📊 详细测试结果

### 1. 连接性测试

${Object.entries(data.results.connectivity || {}).map(([url, result]) => `
#### ${url}
${result.success ? 
    `- ✅ 状态: ${result.statusCode}
- 响应时间: ${result.responseTime}ms
- 内容大小: ${result.contentLength} bytes` :
    `- ❌ 失败: ${result.error}`}
`).join('\n')}

### 2. 性能测试

- **总请求数**: ${data.results.performance?.totalRequests}
- **成功请求数**: ${data.results.performance?.successfulRequests}
- **成功率**: ${data.results.performance?.successRate}%
- **平均响应时间**: ${data.results.performance?.avgResponseTime}ms
- **最小响应时间**: ${data.results.performance?.minResponseTime}ms
- **最大响应时间**: ${data.results.performance?.maxResponseTime}ms
- **P50响应时间**: ${data.results.performance?.p50ResponseTime}ms

---

## 💡 性能优化建议

${data.recommendations.map(rec => `- ${rec}`).join('\n')}

---

## 🎯 结论

X402支付系统在超快速性能测试中获得了**${data.summary.overallScore}/100分（${data.summary.performanceGrade}级）**的成绩。

### 下一步建议
${data.recommendations[0]}

---

**报告生成时间**: ${data.metadata.testDate}  
**报告版本**: v1.0

---
*本报告由X402超快速性能测试套件自动生成*`;
    }
}

// 主执行函数
async function main() {
    const test = new UltraQuickTest();
    
    try {
        await test.runUltraQuickTest();
    } catch (error) {
        console.error('❌ 超快速性能测试失败:', error.message);
        process.exit(1);
    }
}

// 如果直接运行此文件
if (require.main === module) {
    main();
}

module.exports = { UltraQuickTest };
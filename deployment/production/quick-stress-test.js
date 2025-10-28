#!/usr/bin/env node

/**
 * X402支付系统快速压力测试
 */

const http = require('http');
const https = require('https');
const { performance } = require('perf_hooks');
const fs = require('fs');
const os = require('os');

class QuickStressTest {
    constructor(url) {
        this.targetUrl = url || 'https://lwh7x14jvxze.space.minimaxi.com';
        this.results = {
            timestamp: new Date().toISOString(),
            targetUrl: this.targetUrl,
            systemInfo: this.getSystemInfo(),
            tests: {}
        };
    }

    getSystemInfo() {
        return {
            platform: os.platform(),
            arch: os.arch(),
            nodeVersion: process.version,
            cpuCount: os.cpus().length,
            totalMemory: Math.round(os.totalmem() / 1024 / 1024) + 'MB'
        };
    }

    async runAllTests() {
        console.log('🚀 X402支付系统快速压力测试');
        console.log(`📍 目标: ${this.targetUrl}`);
        console.log('='.repeat(60));

        // 1. 快速高并发测试
        console.log('\n🔄 1. 高并发测试 (50, 100, 200 并发)');
        this.results.tests.concurrency = await this.testConcurrency([50, 100, 200]);

        // 2. 峰值流量测试
        console.log('\n🔄 2. 峰值流量测试');
        this.results.tests.spike = await this.testSpike([20, 150, 20]);

        // 3. 大数据量测试
        console.log('\n🔄 3. 大数据量测试');
        this.results.tests.dataVolume = await this.testDataVolume();

        // 4. 稳定性测试
        console.log('\n🔄 4. 稳定性测试');
        this.results.tests.stability = await this.testStability(50, 60);

        // 生成分析
        this.results.analysis = this.generateAnalysis();
        this.results.recommendations = this.generateRecommendations();

        return this.results;
    }

    async testConcurrency(connectionCounts) {
        const results = [];
        
        for (const connections of connectionCounts) {
            console.log(`   🔥 ${connections} 并发连接测试...`);
            const result = await this.runLoadTest(connections, 20);
            results.push({
                connections,
                ...result
            });
            await this.sleep(2000);
        }
        
        return results;
    }

    async testSpike(phases) {
        const results = [];
        const phaseNames = ['正常', '峰值', '恢复'];
        
        for (let i = 0; i < phases.length; i++) {
            const connections = phases[i];
            console.log(`   📈 ${phaseNames[i]}: ${connections} 并发...`);
            const result = await this.runLoadTest(connections, 15);
            results.push({
                phase: phaseNames[i],
                connections,
                ...result
            });
            await this.sleep(1000);
        }
        
        return results;
    }

    async testDataVolume() {
        const payloadSizes = [1024, 10240, 102400]; // 1KB, 10KB, 100KB
        const results = [];
        
        for (const size of payloadSizes) {
            console.log(`   📊 ${size/1024}KB 数据包测试...`);
            const payload = this.generatePayload(size);
            const result = await this.runPayloadTest(payload, 30, 20);
            results.push({
                size: size,
                sizeKB: Math.round(size/1024),
                ...result
            });
            await this.sleep(2000);
        }
        
        return results;
    }

    async testStability(connections, duration) {
        console.log(`   ⏱️ ${connections} 并发 ${duration}秒稳定性测试...`);
        return await this.runLoadTest(connections, duration);
    }

    async runLoadTest(connections, duration) {
        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        
        let requestCount = 0;
        let errorCount = 0;
        let responseTimes = [];
        let successCount = 0;

        const workers = [];
        for (let i = 0; i < connections; i++) {
            workers.push(this.worker(endTime, (success, responseTime) => {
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

        const actualDuration = (Date.now() - startTime) / 1000;
        const avgResponseTime = responseTimes.length > 0 ? 
            responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0;

        return {
            duration: actualDuration,
            totalRequests: requestCount,
            successfulRequests: successCount,
            failedRequests: errorCount,
            successRate: requestCount > 0 ? (successCount / requestCount * 100).toFixed(2) : 0,
            errorRate: requestCount > 0 ? (errorCount / requestCount * 100).toFixed(2) : 0,
            avgResponseTime: avgResponseTime.toFixed(2),
            throughput: requestCount > 0 ? (requestCount / actualDuration).toFixed(2) : 0,
            p95ResponseTime: responseTimes.length > 0 ? 
                responseTimes.sort((a, b) => a - b)[Math.floor(responseTimes.length * 0.95)].toFixed(2) : 0
        };
    }

    async runPayloadTest(payload, connections, duration) {
        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        
        let requestCount = 0;
        let errorCount = 0;
        let responseTimes = [];
        let successCount = 0;

        const workers = [];
        for (let i = 0; i < connections; i++) {
            workers.push(this.payloadWorker(endTime, payload, (success, responseTime) => {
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

        const actualDuration = (Date.now() - startTime) / 1000;
        const avgResponseTime = responseTimes.length > 0 ? 
            responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0;

        return {
            duration: actualDuration,
            totalRequests: requestCount,
            successfulRequests: successCount,
            failedRequests: errorCount,
            successRate: (successCount / requestCount * 100).toFixed(2),
            avgResponseTime: avgResponseTime.toFixed(2),
            throughput: (requestCount / actualDuration).toFixed(2),
            payloadSize: payload.length
        };
    }

    async worker(endTime, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.targetUrl);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime);
            } catch (error) {
                callback(false, 0);
            }
            
            await new Promise(resolve => setTimeout(resolve, Math.random() * 100 + 50));
        }
    }

    async payloadWorker(endTime, payload, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequestWithPayload(this.targetUrl, payload);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime);
            } catch (error) {
                callback(false, 0);
            }
            
            await new Promise(resolve => setTimeout(resolve, Math.random() * 200 + 100));
        }
    }

    async makeRequest(url) {
        return new Promise((resolve) => {
            const startTime = performance.now();
            const protocol = url.startsWith('https') ? https : http;
            
            const req = protocol.get(url, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    const responseTime = performance.now() - startTime;
                    resolve({
                        success: res.statusCode >= 200 && res.statusCode < 300,
                        responseTime: responseTime
                    });
                });
            });

            req.on('error', () => {
                const responseTime = performance.now() - startTime;
                resolve({
                    success: false,
                    responseTime: responseTime
                });
            });

            req.setTimeout(5000, () => {
                req.destroy();
                resolve({
                    success: false,
                    responseTime: 5000
                });
            });
        });
    }

    async makeRequestWithPayload(url, payloadData) {
        return new Promise((resolve) => {
            const startTime = performance.now();
            const protocol = url.startsWith('https') ? https : http;
            
            const options = {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Content-Length': Buffer.byteLength(payloadData)
                }
            };
            
            const req = protocol.request(url, options, (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    const responseTime = performance.now() - startTime;
                    resolve({
                        success: res.statusCode >= 200 && res.statusCode < 300,
                        responseTime: responseTime
                    });
                });
            });

            req.on('error', () => {
                const responseTime = performance.now() - startTime;
                resolve({
                    success: false,
                    responseTime: responseTime
                });
            });

            req.write(payloadData);
            req.end();

            req.setTimeout(5000, () => {
                req.destroy();
                resolve({
                    success: false,
                    responseTime: 5000
                });
            });
        });
    }

    generatePayload(sizeInBytes) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < sizeInBytes; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return JSON.stringify({
            data: result,
            size: sizeInBytes,
            timestamp: new Date().toISOString()
        });
    }

    generateAnalysis() {
        const analysis = {
            overallScore: 0,
            strengths: [],
            weaknesses: [],
            performanceRating: ''
        };

        // 分析并发测试
        const concurrencyResults = this.results.tests.concurrency;
        if (concurrencyResults) {
            const maxStableLoad = this.findMaxStableLoad(concurrencyResults);
            if (maxStableLoad >= 200) {
                analysis.strengths.push('高并发处理能力强');
                analysis.overallScore += 25;
            } else if (maxStableLoad >= 100) {
                analysis.strengths.push('中等并发处理能力');
                analysis.overallScore += 20;
            } else {
                analysis.weaknesses.push('并发处理能力有限');
                analysis.overallScore += 10;
            }
        }

        // 分析峰值测试
        const spikeResults = this.results.tests.spike;
        if (spikeResults) {
            const spikePhase = spikeResults.find(p => p.phase === '峰值');
            if (spikePhase && parseFloat(spikePhase.successRate) >= 80) {
                analysis.strengths.push('峰值流量处理能力强');
                analysis.overallScore += 20;
            } else {
                analysis.weaknesses.push('峰值流量处理能力不足');
                analysis.overallScore += 5;
            }
        }

        // 分析稳定性
        const stabilityResults = this.results.tests.stability;
        if (stabilityResults && parseFloat(stabilityResults.successRate) >= 99) {
            analysis.strengths.push('系统稳定性优秀');
            analysis.overallScore += 25;
        } else {
            analysis.weaknesses.push('系统稳定性有待提升');
            analysis.overallScore += 10;
        }

        // 分析大数据处理
        const dataVolumeResults = this.results.tests.dataVolume;
        if (dataVolumeResults) {
            const largeDataTest = dataVolumeResults.find(p => p.sizeKB === 100);
            if (largeDataTest && parseFloat(largeDataTest.successRate) >= 90) {
                analysis.strengths.push('大数据处理能力良好');
                analysis.overallScore += 20;
            } else {
                analysis.weaknesses.push('大数据处理能力不足');
                analysis.overallScore += 5;
            }
        }

        // 性能评级
        if (analysis.overallScore >= 80) {
            analysis.performanceRating = '优秀';
        } else if (analysis.overallScore >= 60) {
            analysis.performanceRating = '良好';
        } else if (analysis.overallScore >= 40) {
            analysis.performanceRating = '一般';
        } else {
            analysis.performanceRating = '较差';
        }

        return analysis;
    }

    findMaxStableLoad(stages) {
        for (let i = stages.length - 1; i >= 0; i--) {
            const stage = stages[i];
            if (parseFloat(stage.successRate) >= 95 && parseFloat(stage.avgResponseTime) <= 500) {
                return stage.connections;
            }
        }
        return 0;
    }

    generateRecommendations() {
        const recommendations = [];

        // 基于并发测试的建议
        const concurrencyResults = this.results.tests.concurrency;
        if (concurrencyResults) {
            const lastStage = concurrencyResults[concurrencyResults.length - 1];
            if (parseFloat(lastStage.successRate) < 95) {
                recommendations.push({
                    priority: 'high',
                    category: '并发处理',
                    issue: '高并发时成功率下降',
                    recommendation: '增加服务器实例、优化数据库连接池、实施负载均衡',
                    impact: '提升系统在高并发场景下的稳定性'
                });
            }
        }

        // 基于响应时间的建议
        const stabilityResults = this.results.tests.stability;
        if (stabilityResults && parseFloat(stabilityResults.avgResponseTime) > 1000) {
            recommendations.push({
                priority: 'medium',
                category: '响应性能',
                issue: '平均响应时间过长',
                recommendation: '优化数据库查询、实施Redis缓存、压缩静态资源',
                impact: '显著提升用户体验'
            });
        }

        return recommendations;
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// 运行测试
const tester = new QuickStressTest('https://lwh7x14jvxze.space.minimaxi.com');

tester.runAllTests()
    .then(results => {
        console.log('\n✅ 测试完成！');
        console.log(`🎯 总体评分: ${results.analysis.overallScore}/100`);
        console.log(`⭐ 性能评级: ${results.analysis.performanceRating}`);
        
        // 保存结果
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const reportFile = `/workspace/deployment/production/performance-stress-test-results-${timestamp}.json`;
        fs.writeFileSync(reportFile, JSON.stringify(results, null, 2));
        
        console.log(`📊 详细报告已保存: ${reportFile}`);
        
        return results;
    })
    .catch(error => {
        console.error('❌ 测试失败:', error);
        process.exit(1);
    });
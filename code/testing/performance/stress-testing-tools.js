#!/usr/bin/env node

/**
 * 高并发压力测试工具
 * 专门用于测试系统在极限负载下的表现
 */

const http = require('http');
const https = require('https');
const { performance } = require('perf_hooks');
const EventEmitter = require('events');

class StressTest extends EventEmitter {
    constructor(options = {}) {
        super();
        this.options = {
            url: options.url || 'https://lwh7x14jvxze.space.minimaxi.com',
            initialConnections: options.initialConnections || 10,
            maxConnections: options.maxConnections || 1000,
            increment: options.increment || 10,
            duration: options.duration || 30,
            rampUpTime: options.rampUpTime || 5,
            ...options
        };
        
        this.results = {
            stages: [],
            maxAchieved: 0,
            breakingPoint: null,
            totalRequests: 0,
            totalErrors: 0,
            avgResponseTime: 0
        };
    }

    async run() {
        console.log(`🔥 开始压力测试: ${this.options.url}`);
        console.log(`   起始并发: ${this.options.initialConnections}`);
        console.log(`   最大并发: ${this.options.maxConnections}`);
        console.log(`   递增步长: ${this.options.increment}`);
        console.log(`   每阶段时长: ${this.options.duration}秒\n`);

        for (let connections = this.options.initialConnections; 
             connections <= this.options.maxConnections; 
             connections += this.options.increment) {
            
            console.log(`⚡ 测试阶段: ${connections} 并发连接`);
            const stageResult = await this.testStage(connections);
            this.results.stages.push(stageResult);
            this.results.maxAchieved = connections;

            // 检查是否达到临界点
            if (stageResult.errorRate > 50 || stageResult.successRate < 50) {
                this.results.breakingPoint = connections;
                console.log(`❌ 在 ${connections} 并发时达到临界点`);
                break;
            }

            console.log(`   成功率: ${stageResult.successRate}%`);
            console.log(`   平均响应: ${stageResult.avgResponseTime.toFixed(2)}ms`);
            console.log(`   吞吐量: ${stageResult.throughput.toFixed(2)} req/sec\n`);
        }

        this.emit('complete', this.results);
        return this.results;
    }

    async testStage(connections) {
        const startTime = Date.now();
        const endTime = startTime + (this.options.duration * 1000);
        
        let requestCount = 0;
        let errorCount = 0;
        let responseTimes = [];
        let successCount = 0;

        // 创建工作进程池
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

        const duration = (Date.now() - startTime) / 1000;
        const avgResponseTime = responseTimes.length > 0 ? 
            responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0;

        return {
            connections,
            duration,
            totalRequests: requestCount,
            successfulRequests: successCount,
            failedRequests: errorCount,
            successRate: (successCount / requestCount * 100).toFixed(2),
            errorRate: (errorCount / requestCount * 100).toFixed(2),
            avgResponseTime: avgResponseTime.toFixed(2),
            throughput: (requestCount / duration).toFixed(2),
            p95ResponseTime: responseTimes.length > 0 ? 
                responseTimes.sort((a, b) => a - b)[Math.floor(responseTimes.length * 0.95)].toFixed(2) : 0
        };
    }

    async worker(endTime, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.options.url);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime);
            } catch (error) {
                callback(false, 0);
            }
            
            // 随机延迟
            await new Promise(resolve => setTimeout(resolve, Math.random() * 100));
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
                        statusCode: res.statusCode,
                        responseTime: responseTime,
                        data: data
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
                const responseTime = performance.now() - startTime;
                resolve({
                    success: false,
                    responseTime: responseTime,
                    error: 'timeout'
                });
            });
        });
    }

    generateReport() {
        const report = {
            timestamp: new Date().toISOString(),
            testConfiguration: this.options,
            results: this.results,
            analysis: this.analyzeResults(),
            recommendations: this.generateRecommendations()
        };

        return report;
    }

    analyzeResults() {
        const analysis = {
            maxStableLoad: 0,
            performanceDegradation: [],
            stableRange: [],
            recommendations: []
        };

        for (let i = 0; i < this.results.stages.length; i++) {
            const stage = this.results.stages[i];
            const successRate = parseFloat(stage.successRate);
            const avgResponseTime = parseFloat(stage.avgResponseTime);

            if (successRate >= 95 && avgResponseTime <= 500) {
                analysis.maxStableLoad = stage.connections;
                analysis.stableRange.push(stage.connections);
            } else {
                analysis.performanceDegradation.push({
                    connections: stage.connections,
                    successRate: successRate,
                    avgResponseTime: avgResponseTime
                });
            }
        }

        return analysis;
    }

    generateRecommendations() {
        const recommendations = [];

        if (this.results.breakingPoint) {
            recommendations.push({
                priority: 'high',
                issue: '系统存在性能临界点',
                current: `${this.results.breakingPoint} 并发`,
                recommendation: '考虑增加服务器资源或优化代码性能'
            });
        }

        const lastStage = this.results.stages[this.results.stages.length - 1];
        if (lastStage && parseFloat(lastStage.avgResponseTime) > 1000) {
            recommendations.push({
                priority: 'medium',
                issue: '响应时间过长',
                current: `${lastStage.avgResponseTime}ms`,
                recommendation: '优化数据库查询和缓存策略'
            });
        }

        return recommendations;
    }
}

// 峰值流量测试工具
class SpikeTest {
    constructor(options = {}) {
        this.options = {
            url: options.url || 'https://lwh7x14jvxze.space.minimaxi.com',
            normalLoad: options.normalLoad || 10,
            spikeLoad: options.spikeLoad || 200,
            normalDuration: options.normalDuration || 30,
            spikeDuration: options.spikeDuration || 30,
            recoveryDuration: options.recoveryDuration || 30,
            ...options
        };
    }

    async run() {
        console.log(`📈 开始峰值流量测试: ${this.options.url}`);
        
        // 正常流量阶段
        console.log(`🔄 正常流量阶段: ${this.options.normalLoad} 并发, ${this.options.normalDuration}秒`);
        const normalResult = await this.testLoad(this.options.normalLoad, this.options.normalDuration);
        
        // 峰值流量阶段
        console.log(`🚀 峰值流量阶段: ${this.options.spikeLoad} 并发, ${this.options.spikeDuration}秒`);
        const spikeResult = await this.testLoad(this.options.spikeLoad, this.options.spikeDuration);
        
        // 恢复阶段
        console.log(`🔄 恢复阶段: ${this.options.normalLoad} 并发, ${this.options.recoveryDuration}秒`);
        const recoveryResult = await this.testLoad(this.options.normalLoad, this.options.recoveryDuration);

        const results = {
            normal: normalResult,
            spike: spikeResult,
            recovery: recoveryResult,
            analysis: this.analyzeSpikeResults(normalResult, spikeResult, recoveryResult)
        };

        console.log('\n📊 峰值测试结果:');
        console.log(`   正常阶段成功率: ${normalResult.successRate}%`);
        console.log(`   峰值阶段成功率: ${spikeResult.successRate}%`);
        console.log(`   恢复阶段成功率: ${recoveryResult.successRate}%`);
        console.log(`   性能下降: ${results.analysis.performanceDrop}%`);

        return results;
    }

    async testLoad(connections, duration) {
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
            connections,
            duration: actualDuration,
            totalRequests: requestCount,
            successfulRequests: successCount,
            failedRequests: errorCount,
            successRate: (successCount / requestCount * 100).toFixed(2),
            avgResponseTime: avgResponseTime.toFixed(2),
            throughput: (requestCount / actualDuration).toFixed(2)
        };
    }

    async worker(endTime, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.options.url);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime);
            } catch (error) {
                callback(false, 0);
            }
            
            await new Promise(resolve => setTimeout(resolve, Math.random() * 100));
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
                const responseTime = performance.now() - startTime;
                resolve({
                    success: false,
                    responseTime: responseTime
                });
            });
        });
    }

    analyzeSpikeResults(normal, spike, recovery) {
        const normalSuccess = parseFloat(normal.successRate);
        const spikeSuccess = parseFloat(spike.successRate);
        const recoverySuccess = parseFloat(recovery.successRate);
        
        const performanceDrop = ((normalSuccess - spikeSuccess) / normalSuccess * 100).toFixed(2);
        const recoveryRate = ((recoverySuccess - spikeSuccess) / (normalSuccess - spikeSuccess) * 100).toFixed(2);

        return {
            performanceDrop,
            recoveryRate,
            canHandleSpike: spikeSuccess >= 80,
            canRecover: recoverySuccess >= normalSuccess * 0.95,
            recommendations: this.generateSpikeRecommendations(normalSuccess, spikeSuccess, recoverySuccess)
        };
    }

    generateSpikeRecommendations(normalSuccess, spikeSuccess, recoverySuccess) {
        const recommendations = [];

        if (spikeSuccess < 80) {
            recommendations.push('实施负载均衡和自动扩缩容');
            recommendations.push('增加缓存层减少数据库压力');
        }

        if (recoverySuccess < normalSuccess * 0.95) {
            recommendations.push('优化资源回收机制');
            recommendations.push('实施优雅降级策略');
        }

        return recommendations;
    }
}

module.exports = { StressTest, SpikeTest };

// 如果直接运行
if (require.main === module) {
    const stressTest = new StressTest({
        url: 'https://lwh7x14jvxze.space.minimaxi.com',
        initialConnections: 10,
        maxConnections: 500,
        increment: 20,
        duration: 30
    });

    stressTest.run().then(() => {
        const report = stressTest.generateReport();
        console.log('\n📊 压力测试报告已生成');
    }).catch(error => {
        console.error('❌ 压力测试失败:', error);
    });
}
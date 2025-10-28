#!/usr/bin/env node

/**
 * X402支付系统综合性能压力测试
 * 包含高并发、大数据量、资源监控等全面测试
 */

const http = require('http');
const https = require('https');
const { performance } = require('perf_hooks');
const EventEmitter = require('events');
const fs = require('fs');
const os = require('os');

class ComprehensiveStressTest extends EventEmitter {
    constructor(options = {}) {
        super();
        this.targetUrl = options.url || 'https://lwh7x14jvxze.space.minimaxi.com';
        this.testResults = {
            timestamp: new Date().toISOString(),
            targetUrl: this.targetUrl,
            systemInfo: this.getSystemInfo(),
            tests: {}
        };
        
        this.testConfigs = {
            // 高并发测试配置
            highConcurrency: {
                name: '高并发用户访问测试',
                stages: [
                    { connections: 50, duration: 30, name: '轻负载' },
                    { connections: 100, duration: 30, name: '中负载' },
                    { connections: 200, duration: 30, name: '重负载' },
                    { connections: 500, duration: 30, name: '极限负载' }
                ]
            },
            
            // 大数据量测试配置
            largeDataVolume: {
                name: '大数据量处理能力测试',
                payloadSizes: [
                    { size: 'small', bytes: 1024, name: '小数据(1KB)' },
                    { size: 'medium', bytes: 10240, name: '中数据(10KB)' },
                    { size: 'large', bytes: 102400, name: '大数据(100KB)' },
                    { size: 'xlarge', bytes: 1048576, name: '超大数据(1MB)' }
                ],
                testConfig: {
                    connections: 50,
                    duration: 20
                }
            },
            
            // 峰值流量测试配置
            spikeTest: {
                name: '峰值流量测试',
                phases: [
                    { connections: 20, duration: 30, name: '正常流量' },
                    { connections: 300, duration: 30, name: '峰值流量' },
                    { connections: 20, duration: 30, name: '恢复流量' }
                ]
            },
            
            // 稳定性测试配置
            enduranceTest: {
                name: '系统稳定性测试',
                connections: 100,
                duration: 300, // 5分钟
                warmup: 30
            },
            
            // 资源使用测试
            resourceTest: {
                name: '系统资源使用测试',
                connections: 200,
                duration: 60,
                monitoringInterval: 5
            }
        };
    }

    getSystemInfo() {
        return {
            platform: os.platform(),
            arch: os.arch(),
            nodeVersion: process.version,
            cpuCount: os.cpus().length,
            totalMemory: Math.round(os.totalmem() / 1024 / 1024) + 'MB',
            freeMemory: Math.round(os.freemem() / 1024 / 1024) + 'MB',
            loadAverage: os.loadavg()
        };
    }

    async runAllTests() {
        console.log('🚀 开始X402支付系统综合性能压力测试');
        console.log(`📍 目标URL: ${this.targetUrl}`);
        console.log(`💻 测试环境: ${this.testResults.systemInfo.platform} ${this.testResults.systemInfo.arch}`);
        console.log(`🔧 Node.js版本: ${this.testResults.systemInfo.nodeVersion}`);
        console.log(`💾 内存: ${this.testResults.systemInfo.totalMemory}`);
        console.log('='.repeat(80));

        try {
            // 1. 高并发用户访问测试
            console.log('\n🔄 1. 高并发用户访问测试');
            this.testResults.tests.highConcurrency = await this.runHighConcurrencyTest();

            // 2. 大数据量处理能力测试
            console.log('\n🔄 2. 大数据量处理能力测试');
            this.testResults.tests.largeDataVolume = await this.runLargeDataVolumeTest();

            // 3. 峰值流量测试
            console.log('\n🔄 3. 峰值流量测试');
            this.testResults.tests.spikeTest = await this.runSpikeTest();

            // 4. 系统稳定性测试
            console.log('\n🔄 4. 系统稳定性测试');
            this.testResults.tests.enduranceTest = await this.runEnduranceTest();

            // 5. 系统资源使用测试
            console.log('\n🔄 5. 系统资源使用测试');
            this.testResults.tests.resourceTest = await this.runResourceTest();

            // 生成综合分析报告
            this.testResults.analysis = this.generateAnalysis();
            this.testResults.recommendations = this.generateRecommendations();

            console.log('\n✅ 所有测试完成！');
            return this.testResults;

        } catch (error) {
            console.error('❌ 测试过程中发生错误:', error);
            throw error;
        }
    }

    async runHighConcurrencyTest() {
        const config = this.testConfigs.highConcurrency;
        const results = {
            name: config.name,
            stages: []
        };

        for (const stage of config.stages) {
            console.log(`   🔥 ${stage.name}: ${stage.connections} 并发连接`);
            const stageResult = await this.runLoadTest(stage.connections, stage.duration);
            results.stages.push({
                ...stage,
                ...stageResult
            });
            
            // 短暂休息避免过载
            await this.sleep(5000);
        }

        return results;
    }

    async runLargeDataVolumeTest() {
        const config = this.testConfigs.largeDataVolume;
        const results = {
            name: config.name,
            payloadTests: []
        };

        for (const payload of config.payloadSizes) {
            console.log(`   📊 ${payload.name}`);
            const testData = this.generateLargePayload(payload.bytes);
            const payloadResult = await this.runPayloadTest(testData, config.testConfig);
            results.payloadTests.push({
                ...payload,
                ...payloadResult
            });
            
            await this.sleep(3000);
        }

        return results;
    }

    async runSpikeTest() {
        const config = this.testConfigs.spikeTest;
        const results = {
            name: config.name,
            phases: []
        };

        for (const phase of config.phases) {
            console.log(`   📈 ${phase.name}: ${phase.connections} 并发`);
            const phaseResult = await this.runLoadTest(phase.connections, phase.duration);
            results.phases.push({
                ...phase,
                ...phaseResult
            });
            
            await this.sleep(2000);
        }

        return results;
    }

    async runEnduranceTest() {
        const config = this.testConfigs.enduranceTest;
        console.log(`   ⏱️ 长时间稳定性测试: ${config.connections} 并发, ${config.duration}秒`);
        
        const result = await this.runLoadTest(config.connections, config.duration, config.warmup);
        return {
            name: config.name,
            ...result
        };
    }

    async runResourceTest() {
        const config = this.testConfigs.resourceTest;
        console.log(`   📊 资源监控测试: ${config.connections} 并发, ${config.duration}秒`);
        
        const result = await this.runResourceMonitoringTest(
            config.connections, 
            config.duration, 
            config.monitoringInterval
        );
        
        return {
            name: config.name,
            ...result
        };
    }

    async runLoadTest(connections, duration, warmup = 0) {
        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        const warmupEndTime = warmup > 0 ? startTime + (warmup * 1000) : startTime;
        
        let requestCount = 0;
        let errorCount = 0;
        let responseTimes = [];
        let successCount = 0;
        let statusCodes = {};

        // 创建工作进程池
        const workers = [];
        for (let i = 0; i < connections; i++) {
            workers.push(this.worker(endTime, warmupEndTime, (success, responseTime, statusCode) => {
                if (Date.now() >= warmupEndTime) {
                    requestCount++;
                    if (success) {
                        successCount++;
                        responseTimes.push(responseTime);
                    } else {
                        errorCount++;
                    }
                    
                    if (statusCode) {
                        statusCodes[statusCode] = (statusCodes[statusCode] || 0) + 1;
                    }
                }
            }));
        }

        await Promise.all(workers);

        const actualDuration = (Date.now() - startTime) / 1000;
        const testDuration = actualDuration - warmup;
        const avgResponseTime = responseTimes.length > 0 ? 
            responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0;

        return {
            duration: actualDuration,
            testDuration: testDuration,
            totalRequests: requestCount,
            successfulRequests: successCount,
            failedRequests: errorCount,
            successRate: requestCount > 0 ? (successCount / requestCount * 100).toFixed(2) : 0,
            errorRate: requestCount > 0 ? (errorCount / requestCount * 100).toFixed(2) : 0,
            avgResponseTime: avgResponseTime.toFixed(2),
            throughput: requestCount > 0 ? (requestCount / testDuration).toFixed(2) : 0,
            p95ResponseTime: responseTimes.length > 0 ? 
                responseTimes.sort((a, b) => a - b)[Math.floor(responseTimes.length * 0.95)].toFixed(2) : 0,
            p99ResponseTime: responseTimes.length > 0 ? 
                responseTimes.sort((a, b) => a - b)[Math.floor(responseTimes.length * 0.99)].toFixed(2) : 0,
            statusCodes: statusCodes
        };
    }

    async runPayloadTest(payloadData, config) {
        const startTime = Date.now();
        const endTime = startTime + (config.duration * 1000);
        
        let requestCount = 0;
        let errorCount = 0;
        let responseTimes = [];
        let successCount = 0;

        const workers = [];
        for (let i = 0; i < config.connections; i++) {
            workers.push(this.payloadWorker(endTime, payloadData, (success, responseTime) => {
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
            payloadSize: payloadData.length
        };
    }

    async runResourceMonitoringTest(connections, duration, interval) {
        const startTime = Date.now();
        const endTime = startTime + (duration * 1000);
        
        let requestCount = 0;
        let errorCount = 0;
        let responseTimes = [];
        let successCount = 0;
        let resourceSnapshots = [];

        // 资源监控
        const monitorInterval = setInterval(() => {
            const memUsage = process.memoryUsage();
            const cpuUsage = process.cpuUsage();
            
            resourceSnapshots.push({
                timestamp: Date.now(),
                memory: {
                    rss: Math.round(memUsage.rss / 1024 / 1024) + 'MB',
                    heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024) + 'MB',
                    heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024) + 'MB'
                },
                cpu: {
                    user: cpuUsage.user,
                    system: cpuUsage.system
                }
            });
        }, interval * 1000);

        const workers = [];
        for (let i = 0; i < connections; i++) {
            workers.push(this.worker(endTime, endTime, (success, responseTime) => {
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
        clearInterval(monitorInterval);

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
            resourceSnapshots: resourceSnapshots,
            maxMemoryUsage: Math.max(...resourceSnapshots.map(s => parseInt(s.memory.heapUsed))),
            avgCpuUsage: this.calculateAvgCpuUsage(resourceSnapshots)
        };
    }

    async worker(endTime, warmupEndTime, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.targetUrl);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime, result.statusCode);
            } catch (error) {
                callback(false, 0, null);
            }
            
            // 随机延迟模拟真实用户行为
            await new Promise(resolve => setTimeout(resolve, Math.random() * 200 + 50));
        }
    }

    async payloadWorker(endTime, payloadData, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequestWithPayload(this.targetUrl, payloadData);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime);
            } catch (error) {
                callback(false, 0);
            }
            
            await new Promise(resolve => setTimeout(resolve, Math.random() * 300 + 100));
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

            req.setTimeout(10000, () => {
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

            req.write(payloadData);
            req.end();

            req.setTimeout(10000, () => {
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

    generateLargePayload(sizeInBytes) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < sizeInBytes; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return JSON.stringify({
            data: result,
            size: sizeInBytes,
            timestamp: new Date().toISOString(),
            type: 'stress_test_payload'
        });
    }

    calculateAvgCpuUsage(snapshots) {
        if (snapshots.length === 0) return 0;
        const totalUser = snapshots.reduce((sum, s) => sum + s.cpu.user, 0);
        const totalSystem = snapshots.reduce((sum, s) => sum + s.cpu.system, 0);
        return {
            user: Math.round(totalUser / snapshots.length),
            system: Math.round(totalSystem / snapshots.length)
        };
    }

    generateAnalysis() {
        const analysis = {
            overallScore: 0,
            strengths: [],
            weaknesses: [],
            bottlenecks: [],
            performanceRating: ''
        };

        // 分析高并发测试结果
        const concurrencyResults = this.testResults.tests.highConcurrency;
        if (concurrencyResults) {
            const maxStableLoad = this.findMaxStableLoad(concurrencyResults.stages);
            if (maxStableLoad >= 200) {
                analysis.strengths.push('高并发处理能力强');
                analysis.overallScore += 20;
            } else if (maxStableLoad >= 100) {
                analysis.strengths.push('中等并发处理能力');
                analysis.overallScore += 15;
            } else {
                analysis.weaknesses.push('并发处理能力有限');
                analysis.overallScore += 5;
            }
        }

        // 分析大数据量测试结果
        const dataVolumeResults = this.testResults.tests.largeDataVolume;
        if (dataVolumeResults) {
            const largePayloadSuccess = dataVolumeResults.payloadTests.find(p => p.size === 'large');
            if (largePayloadSuccess && parseFloat(largePayloadSuccess.successRate) >= 95) {
                analysis.strengths.push('大数据处理能力良好');
                analysis.overallScore += 20;
            } else {
                analysis.weaknesses.push('大数据处理能力不足');
                analysis.overallScore += 5;
            }
        }

        // 分析峰值测试结果
        const spikeResults = this.testResults.tests.spikeTest;
        if (spikeResults) {
            const spikePhase = spikeResults.phases.find(p => p.name === '峰值流量');
            if (spikePhase && parseFloat(spikePhase.successRate) >= 80) {
                analysis.strengths.push('峰值流量处理能力强');
                analysis.overallScore += 15;
            } else {
                analysis.weaknesses.push('峰值流量处理能力不足');
                analysis.overallScore += 5;
            }
        }

        // 分析稳定性测试结果
        const enduranceResults = this.testResults.tests.enduranceTest;
        if (enduranceResults) {
            if (parseFloat(enduranceResults.successRate) >= 99) {
                analysis.strengths.push('系统稳定性优秀');
                analysis.overallScore += 20;
            } else {
                analysis.weaknesses.push('系统稳定性有待提升');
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

        // 基于高并发测试结果的建议
        const concurrencyResults = this.testResults.tests.highConcurrency;
        if (concurrencyResults) {
            const lastStage = concurrencyResults.stages[concurrencyResults.stages.length - 1];
            if (parseFloat(lastStage.successRate) < 95) {
                recommendations.push({
                    priority: 'high',
                    category: '并发处理',
                    issue: '高并发时成功率下降',
                    recommendation: '考虑增加服务器实例、优化数据库连接池、实施负载均衡',
                    impact: '提升系统在高并发场景下的稳定性'
                });
            }
        }

        // 基于响应时间的建议
        const enduranceResults = this.testResults.tests.enduranceTest;
        if (enduranceResults && parseFloat(enduranceResults.avgResponseTime) > 1000) {
            recommendations.push({
                priority: 'medium',
                category: '响应性能',
                issue: '平均响应时间过长',
                recommendation: '优化数据库查询、实施Redis缓存、压缩静态资源',
                impact: '显著提升用户体验'
            });
        }

        // 基于资源使用的建议
        const resourceResults = this.testResults.tests.resourceTest;
        if (resourceResults && resourceResults.maxMemoryUsage > 500) {
            recommendations.push({
                priority: 'medium',
                category: '资源管理',
                issue: '内存使用量较高',
                recommendation: '优化内存管理、实施垃圾回收机制、监控内存泄漏',
                impact: '提高系统资源利用效率'
            });
        }

        // 基于大数据量测试的建议
        const dataVolumeResults = this.testResults.tests.largeDataVolume;
        if (dataVolumeResults) {
            const largePayloadTest = dataVolumeResults.payloadTests.find(p => p.size === 'xlarge');
            if (largePayloadTest && parseFloat(largePayloadTest.successRate) < 90) {
                recommendations.push({
                    priority: 'high',
                    category: '数据处理',
                    issue: '大数据量处理能力不足',
                    recommendation: '实施数据分片、优化数据传输、实施断点续传',
                    impact: '支持更大规模的数据处理'
                });
            }
        }

        return recommendations;
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    generateReport() {
        const report = {
            ...this.testResults,
            generatedAt: new Date().toISOString(),
            reportVersion: '1.0'
        };

        return report;
    }
}

module.exports = ComprehensiveStressTest;

// 如果直接运行
if (require.main === module) {
    const tester = new ComprehensiveStressTest({
        url: 'https://lwh7x14jvxze.space.minimaxi.com'
    });

    tester.runAllTests()
        .then(results => {
            const report = tester.generateReport();
            
            // 保存JSON报告
            const jsonReport = JSON.stringify(report, null, 2);
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const jsonFile = `/workspace/deployment/production/performance-stress-test-${timestamp}.json`;
            fs.writeFileSync(jsonFile, jsonReport);
            
            console.log(`\n📊 测试报告已保存到: ${jsonFile}`);
            console.log(`🎯 总体评分: ${report.analysis.overallScore}/100`);
            console.log(`⭐ 性能评级: ${report.analysis.performanceRating}`);
            
            return report;
        })
        .catch(error => {
            console.error('❌ 压力测试失败:', error);
            process.exit(1);
        });
}
#!/usr/bin/env node

/**
 * 网络性能测试工具
 * 专门用于测试网络延迟、带宽和连接质量
 */

const http = require('http');
const https = require('https');
const { performance } = require('perf_hooks');
const dns = require('dns').promises;
const net = require('net');

class NetworkPerformanceTest {
    constructor(options = {}) {
        this.options = {
            targetUrl: options.targetUrl || 'https://lwh7x14jvxze.space.minimaxi.com',
            testDuration: options.testDuration || 60,
            requestCount: options.requestCount || 100,
            concurrentRequests: options.concurrentRequests || 10,
            ...options
        };
        
        this.results = {
            latency: null,
            bandwidth: null,
            connectionQuality: null,
            dnsResolution: null,
            throughput: null
        };
    }

    async runAllTests() {
        console.log('🌐 开始网络性能综合测试...\n');

        // DNS解析测试
        console.log('🔍 DNS解析测试...');
        this.results.dnsResolution = await this.testDNSResolution();
        
        // 连接质量测试
        console.log('🔗 连接质量测试...');
        this.results.connectionQuality = await this.testConnectionQuality();
        
        // 延迟测试
        console.log('⏱️ 延迟测试...');
        this.results.latency = await this.testLatency();
        
        // 吞吐量测试
        console.log('📊 吞吐量测试...');
        this.results.throughput = await this.testThroughput();
        
        // 带宽测试
        console.log('📈 带宽测试...');
        this.results.bandwidth = await this.testBandwidth();

        return this.results;
    }

    async testDNSResolution() {
        const url = new URL(this.options.targetUrl);
        const domain = url.hostname;
        
        const results = {
            domain,
            resolutions: [],
            avgTime: 0,
            minTime: 0,
            maxTime: 0,
            successRate: 0
        };

        const testCount = 10;
        let successCount = 0;

        for (let i = 0; i < testCount; i++) {
            try {
                const startTime = performance.now();
                const addresses = await dns.resolve4(domain);
                const resolutionTime = performance.now() - startTime;
                
                results.resolutions.push({
                    time: resolutionTime.toFixed(2),
                    addresses: addresses,
                    success: true
                });
                successCount++;
            } catch (error) {
                results.resolutions.push({
                    time: 0,
                    addresses: [],
                    success: false,
                    error: error.message
                });
            }
            
            // 间隔100ms
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        const successfulResolutions = results.resolutions.filter(r => r.success);
        if (successfulResolutions.length > 0) {
            const times = successfulResolutions.map(r => parseFloat(r.time));
            results.avgTime = (times.reduce((a, b) => a + b, 0) / times.length).toFixed(2);
            results.minTime = Math.min(...times).toFixed(2);
            results.maxTime = Math.max(...times).toFixed(2);
        }
        
        results.successRate = ((successCount / testCount) * 100).toFixed(2);
        
        console.log(`   平均解析时间: ${results.avgTime}ms`);
        console.log(`   成功率: ${results.successRate}%\n`);
        
        return results;
    }

    async testConnectionQuality() {
        const url = new URL(this.options.targetUrl);
        const host = url.hostname;
        const port = url.port || (url.protocol === 'https:' ? 443 : 80);
        
        const results = {
            host,
            port,
            connectionTests: [],
            avgConnectionTime: 0,
            connectionSuccessRate: 0,
            tcpHandshakeTime: 0
        };

        const testCount = 20;
        let successCount = 0;
        let totalConnectionTime = 0;

        for (let i = 0; i < testCount; i++) {
            try {
                const startTime = performance.now();
                const result = await this.testTCPConnection(host, port, 5000);
                const connectionTime = performance.now() - startTime;
                
                results.connectionTests.push({
                    time: connectionTime.toFixed(2),
                    success: result.success,
                    error: result.error
                });
                
                if (result.success) {
                    successCount++;
                    totalConnectionTime += connectionTime;
                }
            } catch (error) {
                results.connectionTests.push({
                    time: 0,
                    success: false,
                    error: error.message
                });
            }
            
            // 间隔200ms
            await new Promise(resolve => setTimeout(resolve, 200));
        }

        results.connectionSuccessRate = ((successCount / testCount) * 100).toFixed(2);
        if (successCount > 0) {
            results.avgConnectionTime = (totalConnectionTime / successCount).toFixed(2);
        }
        
        console.log(`   平均连接时间: ${results.avgConnectionTime}ms`);
        console.log(`   连接成功率: ${results.connectionSuccessRate}%\n`);
        
        return results;
    }

    async testTCPConnection(host, port, timeout) {
        return new Promise((resolve) => {
            const startTime = performance.now();
            const socket = new net.Socket();
            
            const cleanup = () => {
                socket.destroy();
            };

            socket.setTimeout(timeout);
            
            socket.connect(port, host, () => {
                const connectionTime = performance.now() - startTime;
                cleanup();
                resolve({
                    success: true,
                    connectionTime: connectionTime
                });
            });
            
            socket.on('error', (error) => {
                const connectionTime = performance.now() - startTime;
                cleanup();
                resolve({
                    success: false,
                    error: error.message,
                    connectionTime: connectionTime
                });
            });
            
            socket.on('timeout', () => {
                cleanup();
                resolve({
                    success: false,
                    error: 'Connection timeout',
                    connectionTime: timeout
                });
            });
        });
    }

    async testLatency() {
        const results = {
            samples: [],
            avgLatency: 0,
            minLatency: 0,
            maxLatency: 0,
            p50Latency: 0,
            p95Latency: 0,
            p99Latency: 0,
            jitter: 0,
            packetLoss: 0
        };

        const testCount = this.options.requestCount;
        let successCount = 0;
        let latencies = [];

        console.log(`   发送 ${testCount} 个测试请求...`);

        for (let i = 0; i < testCount; i++) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.options.targetUrl);
                const latency = performance.now() - startTime;
                
                results.samples.push({
                    sample: i + 1,
                    latency: latency.toFixed(2),
                    success: result.success,
                    statusCode: result.statusCode
                });
                
                if (result.success) {
                    successCount++;
                    latencies.push(latency);
                }
            } catch (error) {
                results.samples.push({
                    sample: i + 1,
                    latency: 0,
                    success: false,
                    error: error.message
                });
            }
            
            // 间隔100ms
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        // 计算统计指标
        if (latencies.length > 0) {
            latencies.sort((a, b) => a - b);
            results.avgLatency = (latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2);
            results.minLatency = latencies[0].toFixed(2);
            results.maxLatency = latencies[latencies.length - 1].toFixed(2);
            results.p50Latency = latencies[Math.floor(latencies.length * 0.5)].toFixed(2);
            results.p95Latency = latencies[Math.floor(latencies.length * 0.95)].toFixed(2);
            results.p99Latency = latencies[Math.floor(latencies.length * 0.99)].toFixed(2);
            
            // 计算抖动 (Jitter)
            const differences = [];
            for (let i = 1; i < latencies.length; i++) {
                differences.push(Math.abs(latencies[i] - latencies[i - 1]));
            }
            results.jitter = (differences.reduce((a, b) => a + b, 0) / differences.length).toFixed(2);
        }

        results.packetLoss = (((testCount - successCount) / testCount) * 100).toFixed(2);
        
        console.log(`   平均延迟: ${results.avgLatency}ms`);
        console.log(`   P95延迟: ${results.p95Latency}ms`);
        console.log(`   抖动: ${results.jitter}ms`);
        console.log(`   丢包率: ${results.packetLoss}%\n`);
        
        return results;
    }

    async testThroughput() {
        const results = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            totalTime: 0,
            requestsPerSecond: 0,
            avgResponseTime: 0,
            responseTimeDistribution: {}
        };

        const startTime = Date.now();
        const endTime = startTime + (this.options.testDuration * 1000);
        
        let requestCount = 0;
        let successCount = 0;
        let responseTimes = [];

        console.log(`   持续测试 ${this.options.testDuration} 秒...`);

        // 并发请求测试
        const workers = [];
        for (let i = 0; i < this.options.concurrentRequests; i++) {
            workers.push(this.throughputWorker(endTime, (success, responseTime) => {
                requestCount++;
                if (success) {
                    successCount++;
                    responseTimes.push(responseTime);
                }
            }));
        }

        await Promise.all(workers);

        const actualTime = (Date.now() - startTime) / 1000;
        results.totalTime = actualTime.toFixed(2);
        results.totalRequests = requestCount;
        results.successfulRequests = successCount;
        results.failedRequests = requestCount - successCount;
        results.requestsPerSecond = (requestCount / actualTime).toFixed(2);
        
        if (responseTimes.length > 0) {
            results.avgResponseTime = (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length).toFixed(2);
            
            // 响应时间分布
            const sortedTimes = responseTimes.sort((a, b) => a - b);
            results.responseTimeDistribution = {
                p50: sortedTimes[Math.floor(sortedTimes.length * 0.5)].toFixed(2),
                p95: sortedTimes[Math.floor(sortedTimes.length * 0.95)].toFixed(2),
                p99: sortedTimes[Math.floor(sortedTimes.length * 0.99)].toFixed(2)
            };
        }
        
        console.log(`   总请求数: ${results.totalRequests}`);
        console.log(`   吞吐量: ${results.requestsPerSecond} req/sec`);
        console.log(`   平均响应时间: ${results.avgResponseTime}ms\n`);
        
        return results;
    }

    async testBandwidth() {
        const results = {
            totalBytes: 0,
            totalRequests: 0,
            avgBytesPerRequest: 0,
            bandwidthBps: 0,
            bandwidthKbps: 0,
            bandwidthMbps: 0,
            efficiency: 0
        };

        const testDuration = 30; // 30秒带宽测试
        const startTime = Date.now();
        const endTime = startTime + (testDuration * 1000);
        
        let totalBytes = 0;
        let requestCount = 0;

        console.log(`   带宽测试持续 ${testDuration} 秒...`);

        const workers = [];
        for (let i = 0; i < 5; i++) {
            workers.push(this.bandwidthWorker(endTime, (bytes, count) => {
                totalBytes += bytes;
                requestCount += count;
            }));
        }

        await Promise.all(workers);

        const actualTime = (Date.now() - startTime) / 1000;
        results.totalBytes = totalBytes;
        results.totalRequests = requestCount;
        results.avgBytesPerRequest = requestCount > 0 ? (totalBytes / requestCount).toFixed(2) : 0;
        results.bandwidthBps = (totalBytes / actualTime).toFixed(2);
        results.bandwidthKbps = ((totalBytes * 8) / (actualTime * 1024)).toFixed(2);
        results.bandwidthMbps = ((totalBytes * 8) / (actualTime * 1024 * 1024)).toFixed(2);
        
        // 计算带宽效率 (相对于理论最大值的百分比)
        const theoreticalMaxMbps = 100; // 假设100Mbps理论最大值
        results.efficiency = ((parseFloat(results.bandwidthMbps) / theoreticalMaxMbps) * 100).toFixed(2);
        
        console.log(`   总传输量: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
        console.log(`   带宽: ${results.bandwidthMbps} Mbps`);
        console.log(`   效率: ${results.efficiency}%\n`);
        
        return results;
    }

    async throughputWorker(endTime, callback) {
        while (Date.now() < endTime) {
            try {
                const startTime = performance.now();
                const result = await this.makeRequest(this.options.targetUrl);
                const responseTime = performance.now() - startTime;
                callback(result.success, responseTime);
            } catch (error) {
                callback(false, 0);
            }
            
            await new Promise(resolve => setTimeout(resolve, 50));
        }
    }

    async bandwidthWorker(endTime, callback) {
        let totalBytes = 0;
        let requestCount = 0;
        
        while (Date.now() < endTime) {
            try {
                const result = await this.makeRequest(this.options.targetUrl);
                if (result.success && result.data) {
                    totalBytes += result.data.length;
                    requestCount++;
                }
            } catch (error) {
                // 忽略错误
            }
            
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        callback(totalBytes, requestCount);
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

            req.setTimeout(10000, () => {
                req.destroy();
                resolve({
                    success: false,
                    error: 'Request timeout'
                });
            });
        });
    }

    generateReport() {
        const report = {
            timestamp: new Date().toISOString(),
            testConfiguration: this.options,
            results: this.results,
            analysis: this.analyzeNetworkPerformance(),
            recommendations: this.generateNetworkRecommendations()
        };

        return report;
    }

    analyzeNetworkPerformance() {
        const analysis = {
            overallScore: 0,
            strengths: [],
            weaknesses: [],
            quality: 'unknown'
        };

        let score = 0;
        let factors = 0;

        // 分析延迟
        if (this.results.latency) {
            const avgLatency = parseFloat(this.results.latency.avgLatency);
            if (avgLatency < 100) {
                analysis.strengths.push('网络延迟优秀');
                score += 25;
            } else if (avgLatency < 300) {
                score += 20;
            } else {
                analysis.weaknesses.push('网络延迟较高');
                score += 10;
            }
            factors++;
        }

        // 分析吞吐量
        if (this.results.throughput) {
            const rps = parseFloat(this.results.throughput.requestsPerSecond);
            if (rps > 100) {
                analysis.strengths.push('吞吐量表现良好');
                score += 25;
            } else if (rps > 50) {
                score += 20;
            } else {
                analysis.weaknesses.push('吞吐量有待提升');
                score += 10;
            }
            factors++;
        }

        // 分析带宽
        if (this.results.bandwidth) {
            const bandwidth = parseFloat(this.results.bandwidth.bandwidthMbps);
            if (bandwidth > 50) {
                analysis.strengths.push('带宽充足');
                score += 25;
            } else if (bandwidth > 10) {
                score += 20;
            } else {
                analysis.weaknesses.push('带宽不足');
                score += 10;
            }
            factors++;
        }

        // 分析连接质量
        if (this.results.connectionQuality) {
            const successRate = parseFloat(this.results.connectionQuality.connectionSuccessRate);
            if (successRate > 95) {
                analysis.strengths.push('连接质量优秀');
                score += 25;
            } else if (successRate > 90) {
                score += 20;
            } else {
                analysis.weaknesses.push('连接质量需要改善');
                score += 10;
            }
            factors++;
        }

        analysis.overallScore = factors > 0 ? (score / factors).toFixed(1) : 0;
        
        if (analysis.overallScore >= 90) {
            analysis.quality = 'excellent';
        } else if (analysis.overallScore >= 75) {
            analysis.quality = 'good';
        } else if (analysis.overallScore >= 60) {
            analysis.quality = 'fair';
        } else {
            analysis.quality = 'poor';
        }

        return analysis;
    }

    generateNetworkRecommendations() {
        const recommendations = [];

        if (this.results.latency) {
            const avgLatency = parseFloat(this.results.latency.avgLatency);
            if (avgLatency > 300) {
                recommendations.push({
                    priority: 'high',
                    issue: '网络延迟过高',
                    current: `${avgLatency}ms`,
                    recommendation: '考虑使用CDN或优化网络路由'
                });
            }
        }

        if (this.results.throughput) {
            const rps = parseFloat(this.results.throughput.requestsPerSecond);
            if (rps < 50) {
                recommendations.push({
                    priority: 'medium',
                    issue: '吞吐量不足',
                    current: `${rps} req/sec`,
                    recommendation: '优化服务器配置和网络带宽'
                });
            }
        }

        if (this.results.bandwidth) {
            const bandwidth = parseFloat(this.results.bandwidth.bandwidthMbps);
            if (bandwidth < 10) {
                recommendations.push({
                    priority: 'medium',
                    issue: '带宽不足',
                    current: `${bandwidth} Mbps`,
                    recommendation: '升级网络带宽或优化数据传输'
                });
            }
        }

        if (this.results.connectionQuality) {
            const successRate = parseFloat(this.results.connectionQuality.connectionSuccessRate);
            if (successRate < 95) {
                recommendations.push({
                    priority: 'high',
                    issue: '连接稳定性差',
                    current: `${successRate}%`,
                    recommendation: '检查网络配置和服务器健康状态'
                });
            }
        }

        return recommendations;
    }
}

module.exports = { NetworkPerformanceTest };

// 如果直接运行
if (require.main === module) {
    const networkTest = new NetworkPerformanceTest({
        targetUrl: 'https://lwh7x14jvxze.space.minimaxi.com',
        testDuration: 60,
        requestCount: 100,
        concurrentRequests: 10
    });

    networkTest.runAllTests().then(() => {
        const report = networkTest.generateReport();
        console.log('📊 网络性能测试完成');
        console.log(`   总体评分: ${report.analysis.overallScore}/100`);
        console.log(`   网络质量: ${report.analysis.quality}`);
    }).catch(error => {
        console.error('❌ 网络性能测试失败:', error);
    });
}
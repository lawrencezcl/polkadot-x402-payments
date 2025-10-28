/**
 * X402协议性能基准测试运行器
 * 测试协议核心性能指标
 */

import { EventEmitter } from 'events';
import { PerformanceMonitor } from '../monitoring/performance-monitor';
import { loadConfig } from '../configs/benchmark-config';
import { X402Protocol } from '../../src';
import { PaymentRequest, PaymentResponse } from '../../src/types';

export interface BenchmarkResult {
  testName: string;
  duration: number;
  operationsPerSecond: number;
  averageLatency: number;
  p95Latency: number;
  p99Latency: number;
  memoryUsage: number;
  cpuUsage: number;
  successRate: number;
  errorRate: number;
  timestamp: Date;
}

export interface BenchmarkConfig {
  testName: string;
  duration: number; // 测试持续时间（毫秒）
  concurrentUsers: number;
  warmupTime: number;
  payloadSize: number;
  iterations: number;
}

export class BenchmarkRunner extends EventEmitter {
  private x402: X402Protocol;
  private monitor: PerformanceMonitor;
  private config: BenchmarkConfig;
  private results: BenchmarkResult[] = [];

  constructor(config: BenchmarkConfig) {
    super();
    this.config = config;
    this.monitor = new PerformanceMonitor();
    this.x402 = new X402Protocol();
  }

  /**
   * 运行基准测试
   */
  async runBenchmarks(): Promise<BenchmarkResult[]> {
    console.log(`开始X402协议性能基准测试: ${this.config.testName}`);
    console.log(`配置: ${JSON.stringify(this.config, null, 2)}`);

    // 预热阶段
    await this.warmup();

    // 运行各项基准测试
    await this.runPaymentProcessingBenchmark();
    await this.runEncryptionBenchmark();
    await this.runDecryptionBenchmark();
    await this.runNetworkLatencyBenchmark();
    await this.runThroughputBenchmark();
    await this.runMemoryUsageBenchmark();

    console.log('基准测试完成');
    return this.results;
  }

  /**
   * 预热阶段
   */
  private async warmup(): Promise<void> {
    console.log('开始预热...');
    const warmupOperations = 100;
    const warmupStart = Date.now();

    for (let i = 0; i < warmupOperations; i++) {
      await this.performTestPayment();
    }

    const warmupDuration = Date.now() - warmupStart;
    console.log(`预热完成，耗时: ${warmupDuration}ms`);
  }

  /**
   * 支付处理性能基准测试
   */
  private async runPaymentProcessingBenchmark(): Promise<void> {
    console.log('运行支付处理基准测试...');
    
    const testName = 'Payment Processing';
    const startTime = Date.now();
    const endTime = startTime + this.config.duration;
    const latencies: number[] = [];
    let successCount = 0;
    let errorCount = 0;

    this.monitor.startMonitoring();

    while (Date.now() < endTime) {
      const operationStart = Date.now();
      
      try {
        await this.performTestPayment();
        latencies.push(Date.now() - operationStart);
        successCount++;
      } catch (error) {
        errorCount++;
        latencies.push(Date.now() - operationStart);
      }
    }

    const duration = Date.now() - startTime;
    const metrics = this.monitor.stopMonitoring();

    const result: BenchmarkResult = {
      testName,
      duration,
      operationsPerSecond: (successCount + errorCount) / (duration / 1000),
      averageLatency: this.calculateAverage(latencies),
      p95Latency: this.calculatePercentile(latencies, 95),
      p99Latency: this.calculatePercentile(latencies, 99),
      memoryUsage: metrics.memoryUsage,
      cpuUsage: metrics.cpuUsage,
      successRate: successCount / (successCount + errorCount),
      errorRate: errorCount / (successCount + errorCount),
      timestamp: new Date()
    };

    this.results.push(result);
    console.log(`${testName} 结果:`, result);
  }

  /**
   * 加密性能基准测试
   */
  private async runEncryptionBenchmark(): Promise<void> {
    console.log('运行加密基准测试...');
    
    const testName = 'Encryption';
    const startTime = Date.now();
    const endTime = startTime + this.config.duration;
    const latencies: number[] = [];
    let successCount = 0;
    let errorCount = 0;

    const testData = this.generateTestData(this.config.payloadSize);

    this.monitor.startMonitoring();

    while (Date.now() < endTime) {
      const operationStart = Date.now();
      
      try {
        await this.x402.encrypt(testData);
        latencies.push(Date.now() - operationStart);
        successCount++;
      } catch (error) {
        errorCount++;
        latencies.push(Date.now() - operationStart);
      }
    }

    const duration = Date.now() - startTime;
    const metrics = this.monitor.stopMonitoring();

    const result: BenchmarkResult = {
      testName,
      duration,
      operationsPerSecond: (successCount + errorCount) / (duration / 1000),
      averageLatency: this.calculateAverage(latencies),
      p95Latency: this.calculatePercentile(latencies, 95),
      p99Latency: this.calculatePercentile(latencies, 99),
      memoryUsage: metrics.memoryUsage,
      cpuUsage: metrics.cpuUsage,
      successRate: successCount / (successCount + errorCount),
      errorRate: errorCount / (successCount + errorCount),
      timestamp: new Date()
    };

    this.results.push(result);
    console.log(`${testName} 结果:`, result);
  }

  /**
   * 解密性能基准测试
   */
  private async runDecryptionBenchmark(): Promise<void> {
    console.log('运行解密基准测试...');
    
    const testName = 'Decryption';
    const startTime = Date.now();
    const endTime = startTime + this.config.duration;
    const latencies: number[] = [];
    let successCount = 0;
    let errorCount = 0;

    const testData = this.generateTestData(this.config.payloadSize);
    const encryptedData = await this.x402.encrypt(testData);

    this.monitor.startMonitoring();

    while (Date.now() < endTime) {
      const operationStart = Date.now();
      
      try {
        await this.x402.decrypt(encryptedData);
        latencies.push(Date.now() - operationStart);
        successCount++;
      } catch (error) {
        errorCount++;
        latencies.push(Date.now() - operationStart);
      }
    }

    const duration = Date.now() - startTime;
    const metrics = this.monitor.stopMonitoring();

    const result: BenchmarkResult = {
      testName,
      duration,
      operationsPerSecond: (successCount + errorCount) / (duration / 1000),
      averageLatency: this.calculateAverage(latencies),
      p95Latency: this.calculatePercentile(latencies, 95),
      p99Latency: this.calculatePercentile(latencies, 99),
      memoryUsage: metrics.memoryUsage,
      cpuUsage: metrics.cpuUsage,
      successRate: successCount / (successCount + errorCount),
      errorRate: errorCount / (successCount + errorCount),
      timestamp: new Date()
    };

    this.results.push(result);
    console.log(`${testName} 结果:`, result);
  }

  /**
   * 网络延迟基准测试
   */
  private async runNetworkLatencyBenchmark(): Promise<void> {
    console.log('运行网络延迟基准测试...');
    
    const testName = 'Network Latency';
    const startTime = Date.now();
    const endTime = startTime + this.config.duration;
    const latencies: number[] = [];
    let successCount = 0;
    let errorCount = 0;

    this.monitor.startMonitoring();

    while (Date.now() < endTime) {
      const operationStart = Date.now();
      
      try {
        await this.performNetworkTest();
        latencies.push(Date.now() - operationStart);
        successCount++;
      } catch (error) {
        errorCount++;
        latencies.push(Date.now() - operationStart);
      }
    }

    const duration = Date.now() - startTime;
    const metrics = this.monitor.stopMonitoring();

    const result: BenchmarkResult = {
      testName,
      duration,
      operationsPerSecond: (successCount + errorCount) / (duration / 1000),
      averageLatency: this.calculateAverage(latencies),
      p95Latency: this.calculatePercentile(latencies, 95),
      p99Latency: this.calculatePercentile(latencies, 99),
      memoryUsage: metrics.memoryUsage,
      cpuUsage: metrics.cpuUsage,
      successRate: successCount / (successCount + errorCount),
      errorRate: errorCount / (successCount + errorCount),
      timestamp: new Date()
    };

    this.results.push(result);
    console.log(`${testName} 结果:`, result);
  }

  /**
   * 吞吐量基准测试
   */
  private async runThroughputBenchmark(): Promise<void> {
    console.log('运行吞吐量基准测试...');
    
    const testName = 'Throughput';
    const startTime = Date.now();
    const endTime = startTime + this.config.duration;
    const latencies: number[] = [];
    let successCount = 0;
    let errorCount = 0;

    this.monitor.startMonitoring();

    // 并发执行多个操作
    const promises = Array(this.config.concurrentUsers).fill(null).map(() => 
      this.runThroughputWorker(endTime, latencies, successCount, errorCount)
    );

    await Promise.all(promises);

    const duration = Date.now() - startTime;
    const metrics = this.monitor.stopMonitoring();

    const result: BenchmarkResult = {
      testName,
      duration,
      operationsPerSecond: (successCount + errorCount) / (duration / 1000),
      averageLatency: this.calculateAverage(latencies),
      p95Latency: this.calculatePercentile(latencies, 95),
      p99Latency: this.calculatePercentile(latencies, 99),
      memoryUsage: metrics.memoryUsage,
      cpuUsage: metrics.cpuUsage,
      successRate: successCount / (successCount + errorCount),
      errorRate: errorCount / (successCount + errorCount),
      timestamp: new Date()
    };

    this.results.push(result);
    console.log(`${testName} 结果:`, result);
  }

  /**
   * 内存使用基准测试
   */
  private async runMemoryUsageBenchmark(): Promise<void> {
    console.log('运行内存使用基准测试...');
    
    const testName = 'Memory Usage';
    const startTime = Date.now();
    const endTime = startTime + this.config.duration;
    const latencies: number[] = [];
    let successCount = 0;
    let errorCount = 0;

    // 强制垃圾回收
    if (global.gc) {
      global.gc();
    }

    const initialMemory = process.memoryUsage().heapUsed;

    this.monitor.startMonitoring();

    while (Date.now() < endTime) {
      const operationStart = Date.now();
      
      try {
        await this.performMemoryIntensiveOperation();
        latencies.push(Date.now() - operationStart);
        successCount++;
      } catch (error) {
        errorCount++;
        latencies.push(Date.now() - operationStart);
      }
    }

    const duration = Date.now() - startTime;
    const metrics = this.monitor.stopMonitoring();
    const finalMemory = process.memoryUsage().heapUsed;

    const result: BenchmarkResult = {
      testName,
      duration,
      operationsPerSecond: (successCount + errorCount) / (duration / 1000),
      averageLatency: this.calculateAverage(latencies),
      p95Latency: this.calculatePercentile(latencies, 95),
      p99Latency: this.calculatePercentile(latencies, 99),
      memoryUsage: metrics.memoryUsage + (finalMemory - initialMemory),
      cpuUsage: metrics.cpuUsage,
      successRate: successCount / (successCount + errorCount),
      errorRate: errorCount / (successCount + errorCount),
      timestamp: new Date()
    };

    this.results.push(result);
    console.log(`${testName} 结果:`, result);
  }

  /**
   * 吞吐量工作器
   */
  private async runThroughputWorker(
    endTime: number,
    latencies: number[],
    successCount: number,
    errorCount: number
  ): Promise<void> {
    while (Date.now() < endTime) {
      const operationStart = Date.now();
      
      try {
        await this.performTestPayment();
        latencies.push(Date.now() - operationStart);
        successCount++;
      } catch (error) {
        errorCount++;
        latencies.push(Date.now() - operationStart);
      }
    }
  }

  /**
   * 执行测试支付
   */
  private async performTestPayment(): Promise<void> {
    const paymentRequest: PaymentRequest = {
      amount: '1.0',
      currency: 'USDC',
      merchant: 'test-merchant',
      orderId: `test-${Date.now()}-${Math.random()}`,
      metadata: {
        test: true,
        timestamp: Date.now()
      }
    };

    await this.x402.processPayment(paymentRequest);
  }

  /**
   * 执行网络测试
   */
  private async performNetworkTest(): Promise<void> {
    // 模拟网络延迟
    await new Promise(resolve => setTimeout(resolve, Math.random() * 10));
    
    // 模拟网络请求
    const response = await fetch('https://httpbin.org/delay/0.001');
    if (!response.ok) {
      throw new Error(`Network test failed: ${response.status}`);
    }
  }

  /**
   * 执行内存密集型操作
   */
  private async performMemoryIntensiveOperation(): Promise<void> {
    const data = this.generateTestData(1024); // 1KB数据
    const encrypted = await this.x402.encrypt(data);
    const decrypted = await this.x402.decrypt(encrypted);
    
    // 清理引用
    data.length = 0;
    encrypted.length = 0;
    decrypted.length = 0;
  }

  /**
   * 生成测试数据
   */
  private generateTestData(size: number): Buffer {
    const data = Buffer.alloc(size);
    for (let i = 0; i < size; i++) {
      data[i] = Math.floor(Math.random() * 256);
    }
    return data;
  }

  /**
   * 计算平均值
   */
  private calculateAverage(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  /**
   * 计算百分位数
   */
  private calculatePercentile(values: number[], percentile: number): number {
    if (values.length === 0) return 0;
    
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }

  /**
   * 获取测试结果
   */
  getResults(): BenchmarkResult[] {
    return this.results;
  }

  /**
   * 生成测试报告
   */
  generateReport(): string {
    const report = {
      testName: this.config.testName,
      timestamp: new Date().toISOString(),
      results: this.results,
      summary: {
        totalTests: this.results.length,
        averageOperationsPerSecond: this.calculateAverage(
          this.results.map(r => r.operationsPerSecond)
        ),
        averageLatency: this.calculateAverage(
          this.results.map(r => r.averageLatency)
        ),
        overallSuccessRate: this.calculateAverage(
          this.results.map(r => r.successRate)
        )
      }
    };

    return JSON.stringify(report, null, 2);
  }
}
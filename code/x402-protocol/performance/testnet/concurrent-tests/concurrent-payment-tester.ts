/**
 * X402协议高并发支付处理测试
 * 测试系统在高并发场景下的性能表现
 */

import { EventEmitter } from 'events';
import { PerformanceMonitor } from '../monitoring/performance-monitor';
import { X402Protocol } from '../../src';
import { PaymentRequest, PaymentResponse } from '../../src/types';

export interface ConcurrentTestConfig {
  name: string;
  concurrentUsers: number;
  testDuration: number; // 测试持续时间（毫秒）
  rampUpTime: number; // 逐渐增加用户的时间（毫秒）
  rampDownTime: number; // 逐渐减少用户的时间（毫秒）
  paymentAmount: string;
  currency: string;
  thinkTime: number; // 用户思考时间（毫秒）
}

export interface ConcurrentTestResult {
  testName: string;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  requestsPerSecond: number;
  averageResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  errorRate: number;
  throughput: number;
  concurrencyLevel: number;
  timestamp: Date;
  errors: string[];
}

export interface WorkerStats {
  workerId: number;
  requestsCompleted: number;
  errors: number;
  totalResponseTime: number;
  responseTimes: number[];
}

export class ConcurrentPaymentTester extends EventEmitter {
  private x402: X402Protocol;
  private monitor: PerformanceMonitor;
  private config: ConcurrentTestConfig;
  private workers: WorkerStats[] = [];
  private isRunning = false;
  private startTime = 0;

  constructor(config: ConcurrentTestConfig) {
    super();
    this.config = config;
    this.monitor = new PerformanceMonitor();
    this.x402 = new X402Protocol();
  }

  /**
   * 运行并发测试
   */
  async runConcurrentTest(): Promise<ConcurrentTestResult> {
    console.log(`开始高并发支付处理测试: ${this.config.name}`);
    console.log(`配置: ${JSON.stringify(this.config, null, 2)}`);

    this.isRunning = true;
    this.startTime = Date.now();
    this.workers = [];

    // 初始化工作器统计
    for (let i = 0; i < this.config.concurrentUsers; i++) {
      this.workers.push({
        workerId: i,
        requestsCompleted: 0,
        errors: 0,
        totalResponseTime: 0,
        responseTimes: []
      });
    }

    // 启动监控
    this.monitor.startMonitoring();

    try {
      // 逐渐增加并发用户
      await this.rampUp();

      // 维持并发负载
      await this.maintainLoad();

      // 逐渐减少并发用户
      await this.rampDown();

      // 等待所有请求完成
      await this.waitForCompletion();

    } finally {
      this.monitor.stopMonitoring();
      this.isRunning = false;
    }

    return this.generateResult();
  }

  /**
   * 逐渐增加并发用户
   */
  private async rampUp(): Promise<void> {
    console.log('开始逐渐增加并发用户...');
    const rampUpSteps = Math.min(this.config.concurrentUsers, 10);
    const stepTime = this.config.rampUpTime / rampUpSteps;
    const usersPerStep = Math.ceil(this.config.concurrentUsers / rampUpSteps);

    let activeUsers = 0;
    const workers: Promise<void>[] = [];

    for (let step = 0; step < rampUpSteps; step++) {
      const newUsers = Math.min(usersPerStep, this.config.concurrentUsers - activeUsers);
      
      for (let i = 0; i < newUsers; i++) {
        const workerId = activeUsers + i;
        workers.push(this.startWorker(workerId));
      }

      activeUsers += newUsers;
      console.log(`并发用户增加到: ${activeUsers}`);

      if (step < rampUpSteps - 1) {
        await this.sleep(stepTime);
      }
    }

    await Promise.all(workers);
    console.log(`并发用户增加完成: ${activeUsers}`);
  }

  /**
   * 维持负载
   */
  private async maintainLoad(): Promise<void> {
    console.log('开始维持负载测试...');
    const endTime = Date.now() + this.config.testDuration;
    
    while (Date.now() < endTime && this.isRunning) {
      await this.sleep(1000); // 每秒检查一次
      const elapsed = Date.now() - this.startTime;
      const progress = (elapsed / this.config.testDuration) * 100;
      console.log(`测试进度: ${progress.toFixed(1)}%`);
    }
  }

  /**
   * 逐渐减少并发用户
   */
  private async rampDown(): Promise<void> {
    console.log('开始逐渐减少并发用户...');
    const rampDownSteps = Math.min(this.config.concurrentUsers, 10);
    const stepTime = this.config.rampDownTime / rampDownSteps;
    const usersPerStep = Math.ceil(this.config.concurrentUsers / rampDownSteps);

    let activeUsers = this.config.concurrentUsers;

    for (let step = 0; step < rampDownSteps; step++) {
      const usersToStop = Math.min(usersPerStep, activeUsers);
      activeUsers -= usersToStop;
      
      console.log(`并发用户减少到: ${activeUsers}`);
      
      if (step < rampDownSteps - 1) {
        await this.sleep(stepTime);
      }
    }

    this.isRunning = false;
    console.log('并发用户减少完成');
  }

  /**
   * 启动工作器
   */
  private async startWorker(workerId: number): Promise<void> {
    const worker = this.workers[workerId];
    
    while (this.isRunning) {
      const startTime = Date.now();
      
      try {
        // 执行支付请求
        await this.performPayment(workerId);
        
        const responseTime = Date.now() - startTime;
        worker.requestsCompleted++;
        worker.totalResponseTime += responseTime;
        worker.responseTimes.push(responseTime);

        // 模拟用户思考时间
        if (this.config.thinkTime > 0) {
          await this.sleep(Math.random() * this.config.thinkTime);
        }

      } catch (error) {
        worker.errors++;
        console.error(`工作器 ${workerId} 错误:`, error);
        
        // 错误后短暂暂停
        await this.sleep(100);
      }
    }
  }

  /**
   * 执行支付请求
   */
  private async performPayment(workerId: number): Promise<void> {
    const paymentRequest: PaymentRequest = {
      amount: this.config.paymentAmount,
      currency: this.config.currency,
      merchant: `merchant-${workerId}`,
      orderId: `order-${workerId}-${Date.now()}-${Math.random()}`,
      metadata: {
        workerId,
        timestamp: Date.now(),
        test: true
      }
    };

    await this.x402.processPayment(paymentRequest);
  }

  /**
   * 等待所有请求完成
   */
  private async waitForCompletion(): Promise<void> {
    console.log('等待所有请求完成...');
    const maxWaitTime = 30000; // 最多等待30秒
    const checkInterval = 1000; // 每秒检查一次
    const startWait = Date.now();

    while (Date.now() - startWait < maxWaitTime) {
      const activeWorkers = this.workers.filter(w => 
        w.requestsCompleted > 0 || w.errors > 0
      ).length;

      if (activeWorkers === 0) {
        console.log('所有工作器已完成');
        return;
      }

      await this.sleep(checkInterval);
    }

    console.log('等待超时，部分工作器可能仍在运行');
  }

  /**
   * 生成测试结果
   */
  private generateResult(): ConcurrentTestResult {
    const totalRequests = this.workers.reduce((sum, w) => sum + w.requestsCompleted, 0);
    const totalErrors = this.workers.reduce((sum, w) => sum + w.errors, 0);
    const allResponseTimes = this.workers.flatMap(w => w.responseTimes);
    
    const testDuration = Date.now() - this.startTime;
    
    const result: ConcurrentTestResult = {
      testName: this.config.name,
      totalRequests,
      successfulRequests: totalRequests,
      failedRequests: totalErrors,
      requestsPerSecond: totalRequests / (testDuration / 1000),
      averageResponseTime: this.calculateAverage(allResponseTimes),
      p95ResponseTime: this.calculatePercentile(allResponseTimes, 95),
      p99ResponseTime: this.calculatePercentile(allResponseTimes, 99),
      minResponseTime: Math.min(...allResponseTimes, 0),
      maxResponseTime: Math.max(...allResponseTimes, 0),
      errorRate: totalErrors / (totalRequests + totalErrors),
      throughput: totalRequests / (testDuration / 1000),
      concurrencyLevel: this.config.concurrentUsers,
      timestamp: new Date(),
      errors: this.collectErrors()
    };

    console.log('并发测试结果:', result);
    return result;
  }

  /**
   * 收集错误信息
   */
  private collectErrors(): string[] {
    const errors: string[] = [];
    
    this.workers.forEach(worker => {
      if (worker.errors > 0) {
        errors.push(`Worker ${worker.workerId}: ${worker.errors} errors`);
      }
    });

    return errors;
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
   * 睡眠函数
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 获取工作器统计
   */
  getWorkerStats(): WorkerStats[] {
    return this.workers;
  }

  /**
   * 停止测试
   */
  stop(): void {
    this.isRunning = false;
    console.log('测试已停止');
  }

  /**
   * 生成详细报告
   */
  generateDetailedReport(): string {
    const result = this.generateResult();
    
    const report = {
      testInfo: {
        name: this.config.name,
        startTime: new Date(this.startTime).toISOString(),
        endTime: new Date().toISOString(),
        duration: Date.now() - this.startTime
      },
      configuration: this.config,
      summary: {
        totalRequests: result.totalRequests,
        successfulRequests: result.successfulRequests,
        failedRequests: result.failedRequests,
        errorRate: result.errorRate,
        requestsPerSecond: result.requestsPerSecond,
        averageResponseTime: result.averageResponseTime,
        p95ResponseTime: result.p95ResponseTime,
        p99ResponseTime: result.p99ResponseTime,
        minResponseTime: result.minResponseTime,
        maxResponseTime: result.maxResponseTime
      },
      workerStats: this.workers,
      errors: result.errors,
      performanceMetrics: this.monitor.getMetrics()
    };

    return JSON.stringify(report, null, 2);
  }
}
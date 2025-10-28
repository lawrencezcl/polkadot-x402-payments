import { PerformanceMetrics, SDKMetrics, MetricCallback } from './types';

/**
 * 性能指标收集器
 */
export class MetricsCollector {
  private metrics: PerformanceMetrics[] = [];
  private callbacks: MetricCallback[] = [];
  private maxMetricsSize: number = 10000;
  private startTime: number = Date.now();

  constructor() {
    this.startTime = Date.now();
  }

  /**
   * 记录性能指标
   */
  record(metrics: PerformanceMetrics): void {
    this.metrics.push(metrics);

    // 限制指标数量
    if (this.metrics.length > this.maxMetricsSize) {
      this.metrics = this.metrics.slice(-this.maxMetricsSize);
    }

    // 调用回调
    this.callbacks.forEach(callback => {
      try {
        callback(metrics);
      } catch (error) {
        console.error('指标回调执行失败:', error);
      }
    });
  }

  /**
   * 记录交易指标
   */
  recordTransaction(
    method: string,
    startTime: number,
    endTime: number,
    success: boolean,
    gasUsed?: number,
    error?: string
  ): void {
    const responseTime = endTime - startTime;
    const blockTime = this.estimateBlockTime();
    const networkLatency = this.estimateNetworkLatency();

    const metrics: PerformanceMetrics = {
      responseTime,
      gasUsed: gasUsed || 0,
      blockTime,
      networkLatency,
      success,
      error
    };

    this.record(metrics);
  }

  /**
   * 获取指标统计
   */
  getStatistics(): {
    totalCount: number;
    successRate: number;
    averageResponseTime: number;
    totalGasUsed: number;
    averageGasUsed: number;
    p95ResponseTime: number;
    p99ResponseTime: number;
  } {
    if (this.metrics.length === 0) {
      return {
        totalCount: 0,
        successRate: 0,
        averageResponseTime: 0,
        totalGasUsed: 0,
        averageGasUsed: 0,
        p95ResponseTime: 0,
        p99ResponseTime: 0
      };
    }

    const successfulMetrics = this.metrics.filter(m => m.success);
    const responseTimes = this.metrics.map(m => m.responseTime).sort((a, b) => a - b);
    const gasUsedValues = this.metrics.map(m => m.gasUsed);

    const totalCount = this.metrics.length;
    const successCount = successfulMetrics.length;
    const averageResponseTime = responseTimes.reduce((sum, time) => sum + time, 0) / totalCount;
    const totalGasUsed = gasUsedValues.reduce((sum, gas) => sum + gas, 0);
    const averageGasUsed = totalGasUsed / totalCount;

    const p95Index = Math.floor(totalCount * 0.95);
    const p99Index = Math.floor(totalCount * 0.99);
    const p95ResponseTime = responseTimes[p95Index] || 0;
    const p99ResponseTime = responseTimes[p99Index] || 0;

    return {
      totalCount,
      successRate: successCount / totalCount,
      averageResponseTime,
      totalGasUsed,
      averageGasUsed,
      p95ResponseTime,
      p99ResponseTime
    };
  }

  /**
   * 获取按方法分组的统计
   */
  getMethodStatistics(): { [method: string]: any } {
    // 这里需要扩展以支持方法级别的统计
    // 简化实现
    return {};
  }

  /**
   * 获取最近N个指标
   */
  getRecentMetrics(limit: number = 100): PerformanceMetrics[] {
    return this.metrics.slice(-limit);
  }

  /**
   * 清空指标
   */
  clear(): void {
    this.metrics = [];
  }

  /**
   * 添加指标回调
   */
  addCallback(callback: MetricCallback): void {
    this.callbacks.push(callback);
  }

  /**
   * 移除指标回调
   */
  removeCallback(callback: MetricCallback): void {
    const index = this.callbacks.indexOf(callback);
    if (index > -1) {
      this.callbacks.splice(index, 1);
    }
  }

  /**
   * 估算区块时间
   */
  private estimateBlockTime(): number {
    // 简化实现，实际应该基于历史数据计算
    return 6000; // Polkadot 平均6秒一个区块
  }

  /**
   * 估算网络延迟
   */
  private estimateNetworkLatency(): number {
    // 简化实现，实际应该测量实际网络延迟
    return 100; // 假设100ms延迟
  }

  /**
   * 导出指标数据
   */
  exportData(): {
    metrics: PerformanceMetrics[];
    statistics: any;
    exportTime: number;
  } {
    return {
      metrics: [...this.metrics],
      statistics: this.getStatistics(),
      exportTime: Date.now()
    };
  }

  /**
   * 获取运行时间
   */
  getUptime(): number {
    return Date.now() - this.startTime;
  }
}

/**
 * SDK 指标管理器
 */
export class SDKMetricsManager {
  private metricsCollector: MetricsCollector;
  private transactionCount: number = 0;
  private successfulTransactions: number = 0;
  private failedTransactions: number = 0;
  private totalGasUsed: number = 0;
  private lastBlockNumber: number = 0;
  private networkStartTime: number = Date.now();

  constructor() {
    this.metricsCollector = new MetricsCollector();
  }

  /**
   * 记录交易开始
   */
  recordTransactionStart(method: string): number {
    this.transactionCount++;
    return Date.now();
  }

  /**
   * 记录交易结束
   */
  recordTransactionEnd(
    startTime: number,
    method: string,
    success: boolean,
    gasUsed?: number,
    error?: string
  ): void {
    const endTime = Date.now();

    if (success) {
      this.successfulTransactions++;
      if (gasUsed) {
        this.totalGasUsed += gasUsed;
      }
    } else {
      this.failedTransactions++;
    }

    this.metricsCollector.recordTransaction(
      method,
      startTime,
      endTime,
      success,
      gasUsed,
      error
    );
  }

  /**
   * 更新最后区块号
   */
  updateLastBlockNumber(blockNumber: number): void {
    this.lastBlockNumber = blockNumber;
  }

  /**
   * 获取SDK指标
   */
  getSDKMetrics(): SDKMetrics {
    const stats = this.metricsCollector.getStatistics();
    const uptime = Date.now() - this.networkStartTime;

    return {
      totalTransactions: this.transactionCount,
      successfulTransactions: this.successfulTransactions,
      failedTransactions: this.failedTransactions,
      totalGasUsed: this.totalGasUsed,
      averageResponseTime: stats.averageResponseTime,
      networkUptime: uptime,
      lastBlockNumber: this.lastBlockNumber
    };
  }

  /**
   * 获取性能统计
   */
  getPerformanceStats() {
    return this.metricsCollector.getStatistics();
  }

  /**
   * 获取最近的性能指标
   */
  getRecentMetrics(limit?: number) {
    return this.metricsCollector.getRecentMetrics(limit);
  }

  /**
   * 添加指标回调
   */
  addMetricCallback(callback: MetricCallback): void {
    this.metricsCollector.addCallback(callback);
  }

  /**
   * 移除指标回调
   */
  removeMetricCallback(callback: MetricCallback): void {
    this.metricsCollector.removeCallback(callback);
  }

  /**
   * 导出所有指标数据
   */
  exportAllData() {
    return {
      sdkMetrics: this.getSDKMetrics(),
      performanceMetrics: this.metricsCollector.exportData(),
      exportTime: Date.now()
    };
  }

  /**
   * 清空所有指标
   */
  clearAll(): void {
    this.metricsCollector.clear();
    this.transactionCount = 0;
    this.successfulTransactions = 0;
    this.failedTransactions = 0;
    this.totalGasUsed = 0;
    this.lastBlockNumber = 0;
    this.networkStartTime = Date.now();
  }
}

/**
 * 性能监控装饰器
 */
export function performanceMonitor(
  metricsManager: SDKMetricsManager,
  methodName: string
) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const startTime = metricsManager.recordTransactionStart(methodName);

      try {
        const result = await method.apply(this, args);
        metricsManager.recordTransactionEnd(startTime, methodName, true);
        return result;
      } catch (error) {
        metricsManager.recordTransactionEnd(
          startTime, 
          methodName, 
          false, 
          undefined, 
          error instanceof Error ? error.message : String(error)
        );
        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * Gas 使用分析器
 */
export class GasAnalyzer {
  private gasUsageHistory: { [method: string]: number[] } = {};
  private maxHistorySize: number = 100;

  /**
   * 记录Gas使用量
   */
  recordGasUsage(method: string, gasUsed: number): void {
    if (!this.gasUsageHistory[method]) {
      this.gasUsageHistory[method] = [];
    }

    this.gasUsageHistory[method].push(gasUsed);

    // 限制历史记录大小
    if (this.gasUsageHistory[method].length > this.maxHistorySize) {
      this.gasUsageHistory[method] = this.gasUsageHistory[method].slice(-this.maxHistorySize);
    }
  }

  /**
   * 获取方法的Gas使用统计
   */
  getGasStats(method: string): {
    average: number;
    median: number;
    min: number;
    max: number;
    p95: number;
    p99: number;
    count: number;
  } {
    const history = this.gasUsageHistory[method] || [];
    
    if (history.length === 0) {
      return {
        average: 0,
        median: 0,
        min: 0,
        max: 0,
        p95: 0,
        p99: 0,
        count: 0
      };
    }

    const sorted = [...history].sort((a, b) => a - b);
    const sum = history.reduce((acc, val) => acc + val, 0);
    const average = sum / history.length;
    const median = sorted[Math.floor(sorted.length / 2)];
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    const p99 = sorted[Math.floor(sorted.length * 0.99)];

    return {
      average,
      median,
      min,
      max,
      p95,
      p99,
      count: history.length
    };
  }

  /**
   * 估算Gas使用量
   */
  estimateGasUsage(method: string, multiplier: number = 1.2): number {
    const stats = this.getGasStats(method);
    return Math.ceil(stats.p95 * multiplier);
  }

  /**
   * 获取所有方法的Gas统计
   */
  getAllGasStats(): { [method: string]: any } {
    const stats: { [method: string]: any } = {};
    
    Object.keys(this.gasUsageHistory).forEach(method => {
      stats[method] = this.getGasStats(method);
    });

    return stats;
  }

  /**
   * 清空Gas使用历史
   */
  clearGasHistory(): void {
    this.gasUsageHistory = {};
  }
}

/**
 * 网络监控器
 */
export class NetworkMonitor {
  private connectionStartTime: number = Date.now();
  private lastBlockTime: number = Date.now();
  private blockTimes: number[] = [];
  private maxBlockTimeHistory: number = 100;

  /**
   * 记录区块时间
   */
  recordBlockTime(blockNumber: number): void {
    const now = Date.now();
    const blockTime = now - this.lastBlockTime;
    
    this.blockTimes.push(blockTime);
    this.lastBlockTime = now;

    // 限制历史记录大小
    if (this.blockTimes.length > this.maxBlockTimeHistory) {
      this.blockTimes = this.blockTimes.slice(-this.maxBlockTimeHistory);
    }
  }

  /**
   * 获取网络状态
   */
  getNetworkStatus(): {
    uptime: number;
    averageBlockTime: number;
    blocksPerMinute: number;
    isHealthy: boolean;
  } {
    const uptime = Date.now() - this.connectionStartTime;
    const averageBlockTime = this.blockTimes.length > 0 
      ? this.blockTimes.reduce((sum, time) => sum + time, 0) / this.blockTimes.length
      : 0;
    const blocksPerMinute = averageBlockTime > 0 ? 60000 / averageBlockTime : 0;
    const isHealthy = averageBlockTime > 0 && averageBlockTime < 30000; // 30秒内认为健康

    return {
      uptime,
      averageBlockTime,
      blocksPerMinute,
      isHealthy
    };
  }

  /**
   * 重置网络监控
   */
  reset(): void {
    this.connectionStartTime = Date.now();
    this.lastBlockTime = Date.now();
    this.blockTimes = [];
  }
}

// 导出默认实例
export const defaultMetricsManager = new SDKMetricsManager();
export const defaultGasAnalyzer = new GasAnalyzer();
export const defaultNetworkMonitor = new NetworkMonitor();
/**
 * 签名管理和审计工具
 * 实现审计日志记录、查询、导出和监控功能
 */

import { 
  AuditLogEntry, 
  AuditFilter, 
  PerformanceMetrics,
  OPERATIONS,
  SUCCESS_MESSAGES 
} from './types';
import { TESTNET_CONFIG } from './config';

export class AuditManager {
  private logs: AuditLogEntry[] = [];
  private maxLogSize: number;
  private currentLogSize: number = 0;
  private performanceMetrics: PerformanceMetrics;
  private operationCounts: Map<string, number> = new Map();
  private errorCounts: Map<string, number> = new Map();
  private startTime: Date;

  constructor(maxLogSize: number = 10000) {
    this.maxLogSize = maxLogSize;
    this.startTime = new Date();
    this.performanceMetrics = {
      signatureTime: 0,
      verificationTime: 0,
      encryptionTime: 0,
      decryptionTime: 0,
      throughput: 0,
      errorRate: 0
    };
    this.initializeMetrics();
  }

  /**
   * 记录审计日志
   */
  async log(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<void> {
    try {
      const auditEntry: AuditLogEntry = {
        id: this.generateLogId(),
        timestamp: new Date(),
        operation: entry.operation,
        userId: entry.userId,
        details: entry.details,
        result: entry.result,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent
      };

      // 添加到日志
      this.logs.push(auditEntry);
      this.currentLogSize++;

      // 更新操作计数
      this.updateOperationCount(auditEntry.operation, auditEntry.result);

      // 更新性能指标
      this.updatePerformanceMetrics(auditEntry);

      // 检查是否需要清理旧日志
      if (this.currentLogSize > this.maxLogSize) {
        await this.cleanupOldLogs();
      }

      // 实时监控关键操作
      await this.monitorOperation(auditEntry);
    } catch (error) {
      console.error('审计日志记录失败:', error);
      // 即使审计失败，也不能阻止主要流程
    }
  }

  /**
   * 查询审计日志
   */
  queryLogs(filter?: AuditFilter): AuditLogEntry[] {
    let filteredLogs = [...this.logs];

    if (filter) {
      if (filter.startDate) {
        filteredLogs = filteredLogs.filter(log => 
          log.timestamp >= filter.startDate!
        );
      }

      if (filter.endDate) {
        filteredLogs = filteredLogs.filter(log => 
          log.timestamp <= filter.endDate!
        );
      }

      if (filter.userId) {
        filteredLogs = filteredLogs.filter(log => 
          log.userId === filter.userId
        );
      }

      if (filter.operation) {
        filteredLogs = filteredLogs.filter(log => 
          log.operation === filter.operation
        );
      }

      if (filter.result) {
        filteredLogs = filteredLogs.filter(log => 
          log.result === filter.result
        );
      }

      // 分页
      if (filter.offset) {
        filteredLogs = filteredLogs.slice(filter.offset);
      }

      if (filter.limit) {
        filteredLogs = filteredLogs.slice(0, filter.limit);
      }
    }

    // 按时间倒序排列
    return filteredLogs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * 导出审计日志
   */
  async exportLogs(
    format: 'json' | 'csv' | 'txt' = 'json',
    filter?: AuditFilter
  ): Promise<string> {
    const logs = this.queryLogs(filter);

    switch (format) {
      case 'json':
        return JSON.stringify(logs, null, 2);
      
      case 'csv':
        return this.exportToCsv(logs);
      
      case 'txt':
        return this.exportToText(logs);
      
      default:
        throw new Error(`不支持的导出格式: ${format}`);
    }
  }

  /**
   * 获取性能指标
   */
  getPerformanceMetrics(): PerformanceMetrics {
    return { ...this.performanceMetrics };
  }

  /**
   * 获取操作统计
   */
  getOperationStats(): Map<string, number> {
    return new Map(this.operationCounts);
  }

  /**
   * 获取错误统计
   */
  getErrorStats(): Map<string, number> {
    return new Map(this.errorCounts);
  }

  /**
   * 获取系统健康状态
   */
  getSystemHealth(): {
    uptime: number;
    totalOperations: number;
    errorRate: number;
    averageResponseTime: number;
    memoryUsage: number;
    status: 'healthy' | 'warning' | 'critical';
  } {
    const uptime = Date.now() - this.startTime.getTime();
    const totalOperations = Array.from(this.operationCounts.values()).reduce((sum, count) => sum + count, 0);
    const totalErrors = Array.from(this.errorCounts.values()).reduce((sum, count) => sum + count, 0);
    const errorRate = totalOperations > 0 ? (totalErrors / totalOperations) * 100 : 0;

    const avgResponseTime = this.calculateAverageResponseTime();
    const memoryUsage = this.estimateMemoryUsage();

    let status: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (errorRate > 10 || avgResponseTime > 5000) {
      status = 'critical';
    } else if (errorRate > 5 || avgResponseTime > 2000) {
      status = 'warning';
    }

    return {
      uptime,
      totalOperations,
      errorRate,
      averageResponseTime: avgResponseTime,
      memoryUsage,
      status
    };
  }

  /**
   * 生成审计报告
   */
  async generateReport(
    startDate?: Date,
    endDate?: Date
  ): Promise<{
    summary: {
      totalOperations: number;
      successfulOperations: number;
      failedOperations: number;
      errorRate: number;
      mostCommonOperation: string;
      peakHour: string;
    };
    operations: Map<string, number>;
    errors: Map<string, number>;
    performance: PerformanceMetrics;
    timeline: Array<{ hour: string; count: number; errors: number }>;
  }> {
    const filter: AuditFilter = {};
    if (startDate) filter.startDate = startDate;
    if (endDate) filter.endDate = endDate;

    const logs = this.queryLogs(filter);
    const successfulOps = logs.filter(log => log.result === 'success').length;
    const failedOps = logs.filter(log => log.result === 'failure').length;
    const totalOps = logs.length;

    // 找出最常见的操作
    const operationCounts = new Map<string, number>();
    logs.forEach(log => {
      operationCounts.set(log.operation, (operationCounts.get(log.operation) || 0) + 1);
    });

    let mostCommonOperation = 'unknown';
    let maxCount = 0;
    for (const [operation, count] of operationCounts) {
      if (count > maxCount) {
        maxCount = count;
        mostCommonOperation = operation;
      }
    }

    // 生成时间线数据
    const timeline = this.generateTimeline(logs);

    // 找出高峰时段
    let peakHour = '00:00';
    let peakCount = 0;
    for (const point of timeline) {
      if (point.count > peakCount) {
        peakCount = point.count;
        peakHour = point.hour;
      }
    }

    return {
      summary: {
        totalOperations: totalOps,
        successfulOperations: successfulOps,
        failedOperations: failedOps,
        errorRate: totalOps > 0 ? (failedOps / totalOps) * 100 : 0,
        mostCommonOperation,
        peakHour
      },
      operations: operationCounts,
      errors: this.errorCounts,
      performance: this.performanceMetrics,
      timeline
    };
  }

  /**
   * 清理旧日志
   */
  private async cleanupOldLogs(): Promise<void> {
    const logsToRemove = this.currentLogSize - this.maxLogSize + 1000; // 保留一些余量
    this.logs.splice(0, logsToRemove);
    this.currentLogSize = this.logs.length;
  }

  /**
   * 初始化指标
   */
  private initializeMetrics(): void {
    // 初始化操作计数
    Object.values(OPERATIONS).forEach(operation => {
      this.operationCounts.set(operation, 0);
      this.errorCounts.set(operation, 0);
    });
  }

  /**
   * 更新操作计数
   */
  private updateOperationCount(operation: string, result: 'success' | 'failure'): void {
    const currentCount = this.operationCounts.get(operation) || 0;
    this.operationCounts.set(operation, currentCount + 1);

    if (result === 'failure') {
      const currentErrors = this.errorCounts.get(operation) || 0;
      this.errorCounts.set(operation, currentErrors + 1);
    }
  }

  /**
   * 更新性能指标
   */
  private updatePerformanceMetrics(entry: AuditLogEntry): void {
    const details = entry.details;
    
    // 更新各种操作的平均时间
    if (details.signatureTime) {
      this.performanceMetrics.signatureTime = 
        (this.performanceMetrics.signatureTime + details.signatureTime) / 2;
    }

    if (details.verificationTime) {
      this.performanceMetrics.verificationTime = 
        (this.performanceMetrics.verificationTime + details.verificationTime) / 2;
    }

    if (details.encryptionTime) {
      this.performanceMetrics.encryptionTime = 
        (this.performanceMetrics.encryptionTime + details.encryptionTime) / 2;
    }

    if (details.decryptionTime) {
      this.performanceMetrics.decryptionTime = 
        (this.performanceMetrics.decryptionTime + details.decryptionTime) / 2;
    }

    // 更新吞吐量
    this.updateThroughput();

    // 更新错误率
    this.updateErrorRate();
  }

  /**
   * 更新吞吐量
   */
  private updateThroughput(): void {
    const recentLogs = this.logs.filter(log => 
      Date.now() - log.timestamp.getTime() < 60000 // 最近1分钟
    );
    this.performanceMetrics.throughput = recentLogs.length;
  }

  /**
   * 更新错误率
   */
  private updateErrorRate(): void {
    const recentLogs = this.logs.filter(log => 
      Date.now() - log.timestamp.getTime() < 60000 // 最近1分钟
    );

    if (recentLogs.length > 0) {
      const errors = recentLogs.filter(log => log.result === 'failure').length;
      this.performanceMetrics.errorRate = (errors / recentLogs.length) * 100;
    }
  }

  /**
   * 监控操作
   */
  private async monitorOperation(entry: AuditLogEntry): Promise<void> {
    // 检查异常操作
    if (entry.result === 'failure') {
      console.warn(`操作失败: ${entry.operation}`, entry.details);
    }

    // 检查高频操作
    const recentOps = this.logs.filter(log => 
      log.operation === entry.operation &&
      Date.now() - log.timestamp.getTime() < 60000 // 最近1分钟
    );

    if (recentOps.length > 100) {
      console.warn(`高频操作检测: ${entry.operation} 在1分钟内执行了${recentOps.length}次`);
    }

    // 检查可疑活动
    if (this.isSuspiciousActivity(entry)) {
      console.warn(`可疑活动检测:`, entry);
    }
  }

  /**
   * 检查是否为可疑活动
   */
  private isSuspiciousActivity(entry: AuditLogEntry): boolean {
    // 短时间内多次失败
    const recentFailures = this.logs.filter(log => 
      log.userId === entry.userId &&
      log.result === 'failure' &&
      Date.now() - log.timestamp.getTime() < 300000 // 最近5分钟
    );

    if (recentFailures.length > 10) {
      return true;
    }

    // 异常时间段的访问
    const hour = entry.timestamp.getHours();
    if (hour < 6 || hour > 22) { // 夜间访问
      return true;
    }

    return false;
  }

  /**
   * 计算平均响应时间
   */
  private calculateAverageResponseTime(): number {
    const responseTimes = this.logs
      .filter(log => log.details.responseTime)
      .map(log => log.details.responseTime);

    if (responseTimes.length === 0) {
      return 0;
    }

    return responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length;
  }

  /**
   * 估算内存使用量
   */
  private estimateMemoryUsage(): number {
    // 简化的内存使用估算
    const logSize = JSON.stringify(this.logs).length;
    const mapsSize = (this.operationCounts.size + this.errorCounts.size) * 100; // 估算
    return logSize + mapsSize;
  }

  /**
   * 生成时间线数据
   */
  private generateTimeline(logs: AuditLogEntry[]): Array<{ hour: string; count: number; errors: number }> {
    const timeline = new Map<string, { count: number; errors: number }>();

    logs.forEach(log => {
      const hour = log.timestamp.getHours().toString().padStart(2, '0') + ':00';
      const current = timeline.get(hour) || { count: 0, errors: 0 };
      current.count++;
      if (log.result === 'failure') {
        current.errors++;
      }
      timeline.set(hour, current);
    });

    return Array.from(timeline.entries())
      .map(([hour, data]) => ({ hour, ...data }))
      .sort((a, b) => a.hour.localeCompare(b.hour));
  }

  /**
   * 导出为CSV格式
   */
  private exportToCsv(logs: AuditLogEntry[]): string {
    const headers = ['ID', 'Timestamp', 'Operation', 'User ID', 'Result', 'Details'];
    const rows = logs.map(log => [
      log.id,
      log.timestamp.toISOString(),
      log.operation,
      log.userId,
      log.result,
      JSON.stringify(log.details)
    ]);

    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }

  /**
   * 导出为文本格式
   */
  private exportToText(logs: AuditLogEntry[]): string {
    return logs.map(log => 
      `[${log.timestamp.toISOString()}] ${log.operation} - ${log.userId} - ${log.result}\n` +
      `Details: ${JSON.stringify(log.details, null, 2)}\n` +
      '---\n'
    ).join('\n');
  }

  /**
   * 生成日志ID
   */
  private generateLogId(): string {
    return `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
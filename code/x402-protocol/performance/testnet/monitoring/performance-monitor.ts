/**
 * X402协议性能监控器
 * 实时监控系统性能指标
 */

import { EventEmitter } from 'events';
import * as os from 'os';

export interface PerformanceMetrics {
  cpuUsage: number;
  memoryUsage: number;
  memoryAvailable: number;
  responseTime: number;
  throughput: number;
  errorRate: number;
  activeConnections: number;
  queueSize: number;
  timestamp: Date;
}

export interface AlertConfig {
  metric: keyof PerformanceMetrics;
  threshold: number;
  operator: 'gt' | 'lt' | 'eq';
  duration: number; // 持续时间（毫秒）
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
}

export interface Alert {
  id: string;
  config: AlertConfig;
  currentValue: number;
  triggeredAt: Date;
  resolvedAt?: Date;
  status: 'triggered' | 'resolved';
}

export class PerformanceMonitor extends EventEmitter {
  private isMonitoring = false;
  private metrics: PerformanceMetrics[] = [];
  private alerts: Alert[] = [];
  private alertConfigs: AlertConfig[] = [];
  private monitoringInterval?: NodeJS.Timeout;
  private startTime = 0;

  constructor() {
    super();
    this.setupDefaultAlerts();
  }

  /**
   * 开始监控
   */
  startMonitoring(intervalMs: number = 1000): void {
    if (this.isMonitoring) {
      console.warn('监控已在运行中');
      return;
    }

    this.isMonitoring = true;
    this.startTime = Date.now();
    
    this.monitoringInterval = setInterval(() => {
      this.collectMetrics();
      this.checkAlerts();
    }, intervalMs);

    console.log(`性能监控已启动，采样间隔: ${intervalMs}ms`);
  }

  /**
   * 停止监控
   */
  stopMonitoring(): PerformanceMetrics {
    if (!this.isMonitoring) {
      console.warn('监控未在运行');
      return this.getLatestMetrics();
    }

    this.isMonitoring = false;
    
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = undefined;
    }

    console.log('性能监控已停止');
    return this.getLatestMetrics();
  }

  /**
   * 收集性能指标
   */
  private collectMetrics(): void {
    const cpuUsage = this.getCPUUsage();
    const memoryUsage = this.getMemoryUsage();
    const responseTime = this.getAverageResponseTime();
    const throughput = this.getThroughput();
    const errorRate = this.getErrorRate();
    const activeConnections = this.getActiveConnections();
    const queueSize = this.getQueueSize();

    const metrics: PerformanceMetrics = {
      cpuUsage,
      memoryUsage,
      memoryAvailable: os.totalmem() - memoryUsage,
      responseTime,
      throughput,
      errorRate,
      activeConnections,
      queueSize,
      timestamp: new Date()
    };

    this.metrics.push(metrics);

    // 保持最近1000个数据点
    if (this.metrics.length > 1000) {
      this.metrics.shift();
    }

    this.emit('metrics', metrics);
  }

  /**
   * 获取CPU使用率
   */
  private getCPUUsage(): number {
    const cpus = os.cpus();
    let totalIdle = 0;
    let totalTick = 0;

    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += cpu.times[type];
      }
      totalIdle += cpu.times.idle;
    });

    const idle = totalIdle / cpus.length;
    const total = totalTick / cpus.length;
    const usage = 100 - ~~(100 * idle / total);

    return usage;
  }

  /**
   * 获取内存使用情况
   */
  private getMemoryUsage(): number {
    const memUsage = process.memoryUsage();
    return memUsage.heapUsed;
  }

  /**
   * 获取平均响应时间
   */
  private getAverageResponseTime(): number {
    // 这里应该从实际的响应时间记录中获取
    // 暂时返回模拟值
    return Math.random() * 100 + 50; // 50-150ms
  }

  /**
   * 获取吞吐量
   */
  private getThroughput(): number {
    // 这里应该从实际的请求统计中获取
    // 暂时返回模拟值
    return Math.random() * 1000 + 500; // 500-1500 req/s
  }

  /**
   * 获取错误率
   */
  private getErrorRate(): number {
    // 这里应该从实际的错误统计中获取
    // 暂时返回模拟值
    return Math.random() * 0.05; // 0-5%
  }

  /**
   * 获取活跃连接数
   */
  private getActiveConnections(): number {
    // 这里应该从连接池或网络统计中获取
    // 暂时返回模拟值
    return Math.floor(Math.random() * 100) + 10; // 10-110
  }

  /**
   * 获取队列大小
   */
  private getQueueSize(): number {
    // 这里应该从消息队列或任务队列中获取
    // 暂时返回模拟值
    return Math.floor(Math.random() * 50); // 0-50
  }

  /**
   * 检查告警
   */
  private checkAlerts(): void {
    const latestMetrics = this.getLatestMetrics();
    
    this.alertConfigs.forEach(config => {
      const currentValue = latestMetrics[config.metric];
      const shouldTrigger = this.evaluateCondition(currentValue, config.threshold, config.operator);
      
      const existingAlert = this.alerts.find(a => 
        a.config.metric === config.metric && a.status === 'triggered'
      );

      if (shouldTrigger && !existingAlert) {
        this.triggerAlert(config, currentValue);
      } else if (!shouldTrigger && existingAlert) {
        this.resolveAlert(existingAlert.id);
      }
    });
  }

  /**
   * 评估条件
   */
  private evaluateCondition(value: number, threshold: number, operator: string): boolean {
    switch (operator) {
      case 'gt': return value > threshold;
      case 'lt': return value < threshold;
      case 'eq': return value === threshold;
      default: return false;
    }
  }

  /**
   * 触发告警
   */
  private triggerAlert(config: AlertConfig, currentValue: number): void {
    const alert: Alert = {
      id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      config,
      currentValue,
      triggeredAt: new Date(),
      status: 'triggered'
    };

    this.alerts.push(alert);
    this.emit('alert', alert);
    
    console.warn(`告警触发: ${config.message}`, {
      metric: config.metric,
      currentValue,
      threshold: config.threshold,
      severity: config.severity
    });
  }

  /**
   * 解决告警
   */
  private resolveAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && alert.status === 'triggered') {
      alert.status = 'resolved';
      alert.resolvedAt = new Date();
      this.emit('alertResolved', alert);
      
      console.info(`告警已解决: ${alert.config.message}`, {
        alertId,
        duration: alert.resolvedAt.getTime() - alert.triggeredAt.getTime()
      });
    }
  }

  /**
   * 设置默认告警
   */
  private setupDefaultAlerts(): void {
    this.alertConfigs = [
      {
        metric: 'cpuUsage',
        threshold: 80,
        operator: 'gt',
        duration: 30000,
        severity: 'high',
        message: 'CPU使用率过高'
      },
      {
        metric: 'memoryUsage',
        threshold: 0.8, // 80% of available memory
        operator: 'gt',
        duration: 30000,
        severity: 'high',
        message: '内存使用率过高'
      },
      {
        metric: 'responseTime',
        threshold: 1000,
        operator: 'gt',
        duration: 10000,
        severity: 'medium',
        message: '响应时间过长'
      },
      {
        metric: 'errorRate',
        threshold: 0.05, // 5%
        operator: 'gt',
        duration: 15000,
        severity: 'high',
        message: '错误率过高'
      },
      {
        metric: 'throughput',
        threshold: 100,
        operator: 'lt',
        duration: 20000,
        severity: 'medium',
        message: '吞吐量过低'
      }
    ];
  }

  /**
   * 添加自定义告警
   */
  addAlert(config: AlertConfig): void {
    this.alertConfigs.push(config);
    console.log(`已添加告警: ${config.message}`);
  }

  /**
   * 移除告警
   */
  removeAlert(metric: keyof PerformanceMetrics, message: string): void {
    const index = this.alertConfigs.findIndex(c => c.metric === metric && c.message === message);
    if (index !== -1) {
      this.alertConfigs.splice(index, 1);
      console.log(`已移除告警: ${message}`);
    }
  }

  /**
   * 获取最新指标
   */
  getLatestMetrics(): PerformanceMetrics {
    return this.metrics[this.metrics.length - 1] || {
      cpuUsage: 0,
      memoryUsage: 0,
      memoryAvailable: 0,
      responseTime: 0,
      throughput: 0,
      errorRate: 0,
      activeConnections: 0,
      queueSize: 0,
      timestamp: new Date()
    };
  }

  /**
   * 获取历史指标
   */
  getMetricsHistory(durationMs?: number): PerformanceMetrics[] {
    if (!durationMs) {
      return this.metrics;
    }

    const cutoff = Date.now() - durationMs;
    return this.metrics.filter(m => m.timestamp.getTime() > cutoff);
  }

  /**
   * 获取告警历史
   */
  getAlerts(): Alert[] {
    return this.alerts;
  }

  /**
   * 获取活跃告警
   */
  getActiveAlerts(): Alert[] {
    return this.alerts.filter(a => a.status === 'triggered');
  }

  /**
   * 获取监控统计
   */
  getMonitoringStats(): {
    isMonitoring: boolean;
    startTime: number;
    duration: number;
    metricsCount: number;
    alertsCount: number;
    activeAlertsCount: number;
  } {
    return {
      isMonitoring: this.isMonitoring,
      startTime: this.startTime,
      duration: this.isMonitoring ? Date.now() - this.startTime : 0,
      metricsCount: this.metrics.length,
      alertsCount: this.alerts.length,
      activeAlertsCount: this.getActiveAlerts().length
    };
  }

  /**
   * 导出监控数据
   */
  exportData(): string {
    const data = {
      metrics: this.metrics,
      alerts: this.alerts,
      alertConfigs: this.alertConfigs,
      stats: this.getMonitoringStats()
    };

    return JSON.stringify(data, null, 2);
  }

  /**
   * 清除历史数据
   */
  clearHistory(): void {
    this.metrics = [];
    this.alerts = [];
    console.log('历史数据已清除');
  }

  /**
   * 生成性能报告
   */
  generatePerformanceReport(): string {
    const stats = this.getMonitoringStats();
    const latestMetrics = this.getLatestMetrics();
    const activeAlerts = this.getActiveAlerts();

    const report = {
      summary: {
        monitoringDuration: stats.duration,
        totalMetricsCollected: stats.metricsCount,
        totalAlertsTriggered: stats.alertsCount,
        activeAlerts: activeAlerts.length
      },
      currentMetrics: latestMetrics,
      activeAlerts: activeAlerts.map(alert => ({
        metric: alert.config.metric,
        message: alert.config.message,
        severity: alert.config.severity,
        currentValue: alert.currentValue,
        threshold: alert.config.threshold,
        triggeredAt: alert.triggeredAt
      })),
      performanceTrends: this.analyzeTrends(),
      recommendations: this.generateRecommendations()
    };

    return JSON.stringify(report, null, 2);
  }

  /**
   * 分析性能趋势
   */
  private analyzeTrends(): any {
    if (this.metrics.length < 10) {
      return { message: '数据不足，无法分析趋势' };
    }

    const recent = this.metrics.slice(-10);
    const older = this.metrics.slice(-20, -10);

    const analyzeTrend = (recent: number[], older: number[]) => {
      if (older.length === 0) return 'unknown';
      
      const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
      
      const change = ((recentAvg - olderAvg) / olderAvg) * 100;
      
      if (Math.abs(change) < 5) return 'stable';
      return change > 0 ? 'increasing' : 'decreasing';
    };

    return {
      cpuUsage: analyzeTrend(recent.map(m => m.cpuUsage), older.map(m => m.cpuUsage)),
      memoryUsage: analyzeTrend(recent.map(m => m.memoryUsage), older.map(m => m.memoryUsage)),
      responseTime: analyzeTrend(recent.map(m => m.responseTime), older.map(m => m.responseTime)),
      throughput: analyzeTrend(recent.map(m => m.throughput), older.map(m => m.throughput))
    };
  }

  /**
   * 生成优化建议
   */
  private generateRecommendations(): string[] {
    const recommendations: string[] = [];
    const latestMetrics = this.getLatestMetrics();
    const activeAlerts = this.getActiveAlerts();

    // 基于告警生成建议
    activeAlerts.forEach(alert => {
      switch (alert.config.metric) {
        case 'cpuUsage':
          recommendations.push('考虑优化算法复杂度或增加CPU资源');
          break;
        case 'memoryUsage':
          recommendations.push('检查内存泄漏，考虑增加内存或优化数据结构');
          break;
        case 'responseTime':
          recommendations.push('优化数据库查询或增加缓存机制');
          break;
        case 'errorRate':
          recommendations.push('检查错误日志，修复导致错误的问题');
          break;
        case 'throughput':
          recommendations.push('考虑水平扩展或优化并发处理');
          break;
      }
    });

    // 基于性能指标生成建议
    if (latestMetrics.cpuUsage > 70) {
      recommendations.push('CPU使用率较高，建议监控CPU密集型操作');
    }

    if (latestMetrics.memoryUsage > 0.7 * os.totalmem()) {
      recommendations.push('内存使用率较高，建议检查内存使用模式');
    }

    if (latestMetrics.responseTime > 500) {
      recommendations.push('响应时间较长，建议优化关键路径');
    }

    return recommendations;
  }
}
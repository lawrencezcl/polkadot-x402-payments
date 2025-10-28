/**
 * 路由性能监控和优化
 */
import { RoutingMetrics, PerformanceStats, RoutePath, RouteNode } from '../types';
import { routingConfig } from '../config';
import { EventEmitter } from 'events';

interface PerformanceAlert {
  id: string;
  type: 'latency' | 'error-rate' | 'cost' | 'throughput' | 'node-health';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  pathId?: string;
  nodeId?: string;
  threshold: number;
  currentValue: number;
  timestamp: number;
  resolved: boolean;
}

interface OptimizationRecommendation {
  id: string;
  type: 'path-adjustment' | 'load-balancing' | 'algorithm-tuning' | 'node-replacement';
  priority: 'low' | 'medium' | 'high';
  description: string;
  expectedImprovement: number;
  implementation: {
    action: string;
    parameters: Record<string, any>;
  };
  timestamp: number;
}

export class PerformanceMonitor extends EventEmitter {
  private metricsHistory: Map<string, RoutingMetrics[]> = new Map();
  private alerts: Map<string, PerformanceAlert> = new Map();
  private recommendations: OptimizationRecommendation[] = [];
  private monitoringInterval: NodeJS.Timeout | null = null;
  private stats: PerformanceStats;
  private pathPerformance: Map<string, {
    totalRequests: number;
    successfulRequests: number;
    totalLatency: number;
    totalCost: number;
    lastUpdated: number;
  }> = new Map();

  constructor() {
    super();
    this.stats = this.initializeStats();
    this.startMonitoring();
  }

  private initializeStats(): PerformanceStats {
    return {
      totalRoutes: 0,
      successfulRoutes: 0,
      failedRoutes: 0,
      averageLatency: 0,
      averageCost: 0,
      throughput: 0,
      uptime: 0,
      topPaths: [],
      nodeStats: []
    };
  }

  /**
   * 开始监控
   */
  private startMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }

    this.monitoringInterval = setInterval(() => {
      this.collectMetrics();
      this.analyzePerformance();
      this.checkAlerts();
      this.generateRecommendations();
    }, routingConfig.monitoring.metricsInterval);
  }

  /**
   * 收集性能指标
   */
  private collectMetrics(): void {
    // 收集所有路径的性能数据
    for (const [pathId, performance] of this.pathPerformance) {
      const metrics: RoutingMetrics = {
        pathId,
        timestamp: Date.now(),
        latency: performance.totalRequests > 0 ? performance.totalLatency / performance.totalRequests : 0,
        throughput: this.calculateThroughput(pathId),
        successRate: performance.totalRequests > 0 ? performance.successfulRequests / performance.totalRequests : 0,
        errorRate: performance.totalRequests > 0 ? (performance.totalRequests - performance.successfulRequests) / performance.totalRequests : 0,
        cost: performance.totalRequests > 0 ? performance.totalCost / performance.totalRequests : 0,
        gasUsed: 0, // 需要从实际交易中获取
        blockConfirmations: 0, // 需要从实际交易中获取
        networkLoad: this.calculateNetworkLoad(pathId),
        nodeHealth: this.getNodeHealth(pathId)
      };

      this.addMetrics(pathId, metrics);
    }

    this.updateOverallStats();
  }

  /**
   * 添加指标到历史记录
   */
  private addMetrics(pathId: string, metrics: RoutingMetrics): void {
    const history = this.metricsHistory.get(pathId) || [];
    history.push(metrics);

    // 保持历史记录在配置的时间范围内
    const cutoff = Date.now() - routingConfig.performance.metricsRetention;
    while (history.length > 0 && history[0].timestamp < cutoff) {
      history.shift();
    }

    this.metricsHistory.set(pathId, history);
  }

  /**
   * 分析性能趋势
   */
  private analyzePerformance(): void {
    for (const [pathId, history] of this.metricsHistory) {
      if (history.length < 2) continue;

      const recent = history.slice(-10); // 最近10个数据点
      const trend = this.calculateTrend(recent);

      if (trend.latencyTrend > 0.1) {
        this.createAlert('latency', 'high', `路径 ${pathId} 延迟呈上升趋势`, pathId, trend.latencyValue);
      }

      if (trend.errorRateTrend > 0.05) {
        this.createAlert('error-rate', 'medium', `路径 ${pathId} 错误率上升`, pathId, trend.errorRateValue);
      }

      if (trend.costTrend > 0.2) {
        this.createAlert('cost', 'medium', `路径 ${pathId} 成本上升`, pathId, trend.costValue);
      }
    }
  }

  /**
   * 计算趋势
   */
  private calculateTrend(data: RoutingMetrics[]): {
    latencyTrend: number;
    errorRateTrend: number;
    costTrend: number;
    latencyValue: number;
    errorRateValue: number;
    costValue: number;
  } {
    if (data.length < 2) {
      return {
        latencyTrend: 0,
        errorRateTrend: 0,
        costTrend: 0,
        latencyValue: 0,
        errorRateValue: 0,
        costValue: 0
      };
    }

    const firstHalf = data.slice(0, Math.floor(data.length / 2));
    const secondHalf = data.slice(Math.floor(data.length / 2));

    const avgFirst = this.averageMetrics(firstHalf);
    const avgSecond = this.averageMetrics(secondHalf);

    return {
      latencyTrend: (avgSecond.latency - avgFirst.latency) / avgFirst.latency,
      errorRateTrend: (avgSecond.errorRate - avgFirst.errorRate) / avgFirst.errorRate,
      costTrend: (avgSecond.cost - avgFirst.cost) / avgFirst.cost,
      latencyValue: avgSecond.latency,
      errorRateValue: avgSecond.errorRate,
      costValue: avgSecond.cost
    };
  }

  /**
   * 计算平均指标
   */
  private averageMetrics(data: RoutingMetrics[]): RoutingMetrics {
    const sum = data.reduce((acc, metrics) => ({
      pathId: metrics.pathId,
      timestamp: metrics.timestamp,
      latency: acc.latency + metrics.latency,
      throughput: acc.throughput + metrics.throughput,
      successRate: acc.successRate + metrics.successRate,
      errorRate: acc.errorRate + metrics.errorRate,
      cost: acc.cost + metrics.cost,
      gasUsed: acc.gasUsed + metrics.gasUsed,
      blockConfirmations: acc.blockConfirmations + metrics.blockConfirmations,
      networkLoad: acc.networkLoad + metrics.networkLoad,
      nodeHealth: metrics.nodeHealth
    }), {
      pathId: '',
      timestamp: 0,
      latency: 0,
      throughput: 0,
      successRate: 0,
      errorRate: 0,
      cost: 0,
      gasUsed: 0,
      blockConfirmations: 0,
      networkLoad: 0,
      nodeHealth: {}
    });

    const count = data.length;
    return {
      ...sum,
      latency: sum.latency / count,
      throughput: sum.throughput / count,
      successRate: sum.successRate / count,
      errorRate: sum.errorRate / count,
      cost: sum.cost / count,
      gasUsed: sum.gasUsed / count,
      blockConfirmations: sum.blockConfirmations / count,
      networkLoad: sum.networkLoad / count
    };
  }

  /**
   * 检查告警
   */
  private checkAlerts(): void {
    const thresholds = routingConfig.monitoring.alertThresholds;

    for (const [pathId, history] of this.metricsHistory) {
      const latest = history[history.length - 1];
      if (!latest) continue;

      // 检查延迟告警
      if (latest.latency > thresholds.latency) {
        this.createAlert('latency', 'medium', `路径 ${pathId} 延迟超过阈值`, pathId, latest.latency);
      }

      // 检查错误率告警
      if (latest.errorRate > thresholds.errorRate) {
        this.createAlert('error-rate', 'high', `路径 ${pathId} 错误率超过阈值`, pathId, latest.errorRate);
      }

      // 检查成本告警
      if (latest.cost > thresholds.cost) {
        this.createAlert('cost', 'medium', `路径 ${pathId} 成本超过阈值`, pathId, latest.cost);
      }
    }
  }

  /**
   * 创建告警
   */
  private createAlert(
    type: PerformanceAlert['type'],
    severity: PerformanceAlert['severity'],
    message: string,
    pathId?: string,
    currentValue?: number
  ): void {
    const alertId = `${type}_${pathId}_${Date.now()}`;
    
    if (this.alerts.has(alertId)) return; // 避免重复告警

    const alert: PerformanceAlert = {
      id: alertId,
      type,
      severity,
      message,
      pathId,
      threshold: this.getThresholdForType(type),
      currentValue: currentValue || 0,
      timestamp: Date.now(),
      resolved: false
    };

    this.alerts.set(alertId, alert);
    this.emit('alert', alert);
  }

  /**
   * 获取阈值
   */
  private getThresholdForType(type: PerformanceAlert['type']): number {
    const thresholds = routingConfig.monitoring.alertThresholds;
    switch (type) {
      case 'latency': return thresholds.latency;
      case 'error-rate': return thresholds.errorRate;
      case 'cost': return thresholds.cost;
      default: return 0;
    }
  }

  /**
   * 生成优化建议
   */
  private generateRecommendations(): void {
    // 基于性能数据生成优化建议
    for (const [pathId, history] of this.metricsHistory) {
      if (history.length < 5) continue;

      const avgMetrics = this.averageMetrics(history);
      
      // 延迟优化建议
      if (avgMetrics.latency > routingConfig.monitoring.alertThresholds.latency * 0.8) {
        this.addRecommendation({
          type: 'path-adjustment',
          priority: 'medium',
          description: `路径 ${pathId} 延迟较高，建议优化路由或更换节点`,
          expectedImprovement: 20,
          action: 'optimize-latency',
          parameters: { pathId }
        });
      }

      // 负载均衡建议
      if (avgMetrics.throughput < 50) {
        this.addRecommendation({
          type: 'load-balancing',
          priority: 'low',
          description: `路径 ${pathId} 吞吐量较低，建议调整负载均衡策略`,
          expectedImprovement: 15,
          action: 'adjust-load-balancing',
          parameters: { pathId }
        });
      }
    }

    // 算法调优建议
    this.generateAlgorithmRecommendations();
  }

  /**
   * 生成算法优化建议
   */
  private generateAlgorithmRecommendations(): void {
    const algorithmUsage = this.analyzeAlgorithmUsage();
    
    for (const [algorithm, usage] of algorithmUsage) {
      if (usage.successRate < 0.9) {
        this.addRecommendation({
          type: 'algorithm-tuning',
          priority: 'high',
          description: `算法 ${algorithm} 成功率较低，建议调整参数`,
          expectedImprovement: 10,
          action: 'tune-algorithm',
          parameters: { algorithm }
        });
      }
    }
  }

  /**
   * 分析算法使用情况
   */
  private analyzeAlgorithmUsage(): Map<string, { usage: number; successRate: number; avgLatency: number }> {
    const usage = new Map<string, { usage: number; successRate: number; avgLatency: number }>();
    
    // 这里应该从实际使用数据中分析算法性能
    // 简化实现
    for (const algorithm of routingConfig.algorithms) {
      usage.set(algorithm.name, {
        usage: Math.random() * 100,
        successRate: 0.85 + Math.random() * 0.15,
        avgLatency: 1000 + Math.random() * 2000
      });
    }

    return usage;
  }

  /**
   * 添加优化建议
   */
  private addRecommendation(recommendation: Omit<OptimizationRecommendation, 'id' | 'timestamp'>): void {
    const fullRecommendation: OptimizationRecommendation = {
      ...recommendation,
      id: `rec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now()
    };

    this.recommendations.push(fullRecommendation);
    
    // 保持建议数量在合理范围内
    if (this.recommendations.length > 50) {
      this.recommendations = this.recommendations.slice(-50);
    }

    this.emit('recommendation', fullRecommendation);
  }

  /**
   * 记录路由完成
   */
  public recordRouteCompletion(
    pathId: string,
    latency: number,
    cost: number,
    success: boolean,
    nodeId?: string
  ): void {
    const performance = this.pathPerformance.get(pathId) || {
      totalRequests: 0,
      successfulRequests: 0,
      totalLatency: 0,
      totalCost: 0,
      lastUpdated: 0
    };

    performance.totalRequests++;
    performance.totalLatency += latency;
    performance.totalCost += cost;
    performance.lastUpdated = Date.now();

    if (success) {
      performance.successfulRequests++;
    }

    this.pathPerformance.set(pathId, performance);

    // 更新总体统计
    this.stats.totalRoutes++;
    if (success) {
      this.stats.successfulRoutes++;
    } else {
      this.stats.failedRoutes++;
    }

    this.emit('routeCompleted', {
      pathId,
      latency,
      cost,
      success,
      nodeId,
      timestamp: Date.now()
    });
  }

  /**
   * 计算吞吐量
   */
  private calculateThroughput(pathId: string): number {
    const performance = this.pathPerformance.get(pathId);
    if (!performance) return 0;

    const timeDiff = Date.now() - performance.lastUpdated;
    if (timeDiff === 0) return 0;

    return (performance.successfulRequests / timeDiff) * 60000; // 每分钟请求数
  }

  /**
   * 计算网络负载
   */
  private calculateNetworkLoad(pathId: string): number {
    // 简化的网络负载计算
    const performance = this.pathPerformance.get(pathId);
    if (!performance) return 0;

    const utilization = performance.totalRequests / 1000; // 假设基准为1000请求
    return Math.min(100, utilization * 100);
  }

  /**
   * 获取节点健康状态
   */
  private getNodeHealth(pathId: string): Record<string, number> {
    // 这里应该从实际的节点监控中获取
    // 简化实现
    return {};
  }

  /**
   * 更新总体统计
   */
  private updateOverallStats(): void {
    let totalLatency = 0;
    let totalCost = 0;
    let totalRequests = 0;

    for (const performance of this.pathPerformance.values()) {
      if (performance.totalRequests > 0) {
        totalLatency += performance.totalLatency;
        totalCost += performance.totalCost;
        totalRequests += performance.totalRequests;
      }
    }

    this.stats.averageLatency = totalRequests > 0 ? totalLatency / totalRequests : 0;
    this.stats.averageCost = totalRequests > 0 ? totalCost / totalRequests : 0;
    this.stats.uptime = this.calculateUptime();
    this.stats.topPaths = this.getTopPaths();
    this.stats.nodeStats = this.getNodeStats();
  }

  /**
   * 计算运行时间
   */
  private calculateUptime(): number {
    // 简化的运行时间计算
    return 99.5; // 99.5%
  }

  /**
   * 获取顶级路径
   */
  private getTopPaths(): PerformanceStats['topPaths'] {
    const pathStats = Array.from(this.pathPerformance.entries())
      .map(([pathId, performance]) => ({
        pathId,
        usage: performance.totalRequests,
        successRate: performance.totalRequests > 0 ? 
          performance.successfulRequests / performance.totalRequests : 0
      }))
      .sort((a, b) => b.usage - a.usage)
      .slice(0, 10);

    return pathStats;
  }

  /**
   * 获取节点统计
   */
  private getNodeStats(): PerformanceStats['nodeStats'] {
    // 简化的节点统计
    return [];
  }

  /**
   * 获取性能统计
   */
  public getPerformanceStats(): PerformanceStats {
    return { ...this.stats };
  }

  /**
   * 获取历史指标
   */
  public getMetricsHistory(pathId: string, limit?: number): RoutingMetrics[] {
    const history = this.metricsHistory.get(pathId) || [];
    return limit ? history.slice(-limit) : history;
  }

  /**
   * 获取告警列表
   */
  public getAlerts(): PerformanceAlert[] {
    return Array.from(this.alerts.values()).filter(alert => !alert.resolved);
  }

  /**
   * 解决告警
   */
  public resolveAlert(alertId: string): void {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.resolved = true;
      this.emit('alertResolved', alert);
    }
  }

  /**
   * 获取优化建议
   */
  public getRecommendations(): OptimizationRecommendation[] {
    return [...this.recommendations];
  }

  /**
   * 应用优化建议
   */
  public applyRecommendation(recommendationId: string): boolean {
    const recommendation = this.recommendations.find(r => r.id === recommendationId);
    if (!recommendation) return false;

    // 这里应该实现实际的应用逻辑
    console.log(`应用优化建议: ${recommendation.description}`);

    // 移除已应用的建议
    this.recommendations = this.recommendations.filter(r => r.id !== recommendationId);
    
    this.emit('recommendationApplied', recommendation);
    return true;
  }

  /**
   * 停止监控
   */
  public stop(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
  }
}
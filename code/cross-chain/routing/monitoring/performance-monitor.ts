/**
 * 路由性能监控模块
 * 实时监控和分析路由性能指标
 */

import {
  PerformanceMetrics,
  MonitoringAlert,
  RoutePath,
  RouteNode,
  ChainConfig,
  AlertSeverity,
  MonitoringConfig
} from '../types/index.js';

export interface MonitoringDashboard {
  overview: DashboardOverview;
  routes: RouteMetrics[];
  chains: ChainMetrics[];
  alerts: MonitoringAlert[];
  trends: PerformanceTrend[];
}

export interface DashboardOverview {
  totalRoutes: number;
  activeRoutes: number;
  averageLatency: number;
  totalThroughput: number;
  overallSuccessRate: number;
  totalAlerts: number;
  criticalAlerts: number;
  systemHealth: 'healthy' | 'degraded' | 'critical';
}

export interface RouteMetrics {
  routeId: string;
  routeName: string;
  sourceChain: string;
  destinationChain: string;
  currentMetrics: PerformanceMetrics;
  historicalMetrics: PerformanceMetrics[];
  status: 'healthy' | 'warning' | 'critical';
  uptime: number;
  lastUpdate: Date;
}

export interface ChainMetrics {
  chainId: string;
  chainName: string;
  totalRoutes: number;
  activeRoutes: number;
  averageLatency: number;
  successRate: number;
  totalVolume: number;
  averageFees: number;
  status: 'healthy' | 'warning' | 'critical';
}

export interface PerformanceTrend {
  metric: string;
  timeframe: string;
  data: TrendDataPoint[];
  trend: 'improving' | 'declining' | 'stable';
  changePercentage: number;
}

export interface TrendDataPoint {
  timestamp: Date;
  value: number;
  label?: string;
}

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  condition: AlertCondition;
  severity: AlertSeverity;
  enabled: boolean;
  cooldown: number;
  actions: AlertAction[];
}

export interface AlertCondition {
  metric: string;
  operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  threshold: number;
  duration: number; // 持续时间（毫秒）
}

export interface AlertAction {
  type: 'email' | 'webhook' | 'slack' | 'log' | 'auto_recovery';
  config: Record<string, any>;
}

export class RoutingPerformanceMonitor {
  private config: MonitoringConfig;
  private metricsStore: MetricsStore;
  private alertManager: AlertManager;
  private trendAnalyzer: TrendAnalyzer;
  private realTimeCollector: RealTimeCollector;
  private alertRules: Map<string, AlertRule> = new Map();

  constructor(config: MonitoringConfig) {
    this.config = config;
    this.metricsStore = new MetricsStore(config.retentionDays);
    this.alertManager = new AlertManager();
    this.trendAnalyzer = new TrendAnalyzer();
    this.realTimeCollector = new RealTimeCollector();
    
    this.initializeDefaultAlertRules();
  }

  /**
   * 初始化默认告警规则
   */
  private initializeDefaultAlertRules(): void {
    // 高延迟告警
    this.alertRules.set('high_latency', {
      id: 'high_latency',
      name: '高延迟告警',
      description: '路由延迟超过阈值',
      condition: {
        metric: 'latency',
        operator: 'gt',
        threshold: 2000,
        duration: 30000
      },
      severity: 'medium',
      enabled: true,
      cooldown: 60000,
      actions: [
        { type: 'log', config: {} },
        { type: 'webhook', config: { url: '/api/alerts/high-latency' } }
      ]
    });

    // 低成功率告警
    this.alertRules.set('low_success_rate', {
      id: 'low_success_rate',
      name: '低成功率告警',
      description: '路由成功率低于阈值',
      condition: {
        metric: 'successRate',
        operator: 'lt',
        threshold: 0.9,
        duration: 60000
      },
      severity: 'high',
      enabled: true,
      cooldown: 120000,
      actions: [
        { type: 'log', config: {} },
        { type: 'email', config: { recipients: ['admin@example.com'] } },
        { type: 'slack', config: { channel: '#alerts' } }
      ]
    });

    // 高错误率告警
    this.alertRules.set('high_error_rate', {
      id: 'high_error_rate',
      name: '高错误率告警',
      description: '路由错误率超过阈值',
      condition: {
        metric: 'errorRate',
        operator: 'gt',
        threshold: 0.05,
        duration: 30000
      },
      severity: 'critical',
      enabled: true,
      cooldown: 30000,
      actions: [
        { type: 'log', config: {} },
        { type: 'email', config: { recipients: ['admin@example.com', 'ops@example.com'] } },
        { type: 'auto_recovery', config: { action: 'switch_route' } }
      ]
    });

    // 节点离线告警
    this.alertRules.set('node_offline', {
      id: 'node_offline',
      name: '节点离线告警',
      description: '路由节点离线',
      condition: {
        metric: 'availability',
        operator: 'lt',
        threshold: 0.1,
        duration: 10000
      },
      severity: 'critical',
      enabled: true,
      cooldown: 60000,
      actions: [
        { type: 'log', config: {} },
        { type: 'email', config: { recipients: ['admin@example.com'] } },
        { type: 'auto_recovery', config: { action: 'disable_node' } }
      ]
    });
  }

  /**
   * 开始监控路由
   */
  async startMonitoring(routePath: RoutePath): Promise<void> {
    const routeId = routePath.id;
    
    // 初始化路由指标
    const initialMetrics: PerformanceMetrics = {
      routeId,
      timestamp: new Date(),
      latency: this.estimateLatency(routePath),
      throughput: 0,
      successRate: this.calculateAverageSuccessRate(routePath),
      errorRate: 1 - this.calculateAverageSuccessRate(routePath),
      averageFee: this.calculateAverageFees(routePath),
      totalTransactions: 0,
      failedTransactions: 0,
      averageConfirmationTime: this.estimateLatency(routePath)
    };

    // 存储初始指标
    this.metricsStore.storeMetrics(routeId, initialMetrics);

    // 开始实时数据收集
    this.realTimeCollector.startCollection(routeId, routePath);
  }

  /**
   * 停止监控路由
   */
  async stopMonitoring(routeId: string): Promise<void> {
    this.realTimeCollector.stopCollection(routeId);
    this.metricsStore.finalizeMetrics(routeId);
  }

  /**
   * 更新路由指标
   */
  async updateMetrics(routeId: string, transactionData: TransactionData): Promise<void> {
    const currentMetrics = this.metricsStore.getLatestMetrics(routeId);
    if (!currentMetrics) return;

    // 计算新的指标
    const updatedMetrics: PerformanceMetrics = {
      ...currentMetrics,
      timestamp: new Date(),
      totalTransactions: currentMetrics.totalTransactions + 1,
      failedTransactions: currentMetrics.failedTransactions + (transactionData.success ? 0 : 1),
      latency: this.updateLatency(currentMetrics.latency, transactionData.latency),
      averageFee: this.updateAverageFee(currentMetrics.averageFee, transactionData.fee),
      averageConfirmationTime: this.updateConfirmationTime(
        currentMetrics.averageConfirmationTime, 
        transactionData.confirmationTime
      )
    };

    // 重新计算成功率
    updatedMetrics.successRate = 
      (updatedMetrics.totalTransactions - updatedMetrics.failedTransactions) / 
      updatedMetrics.totalTransactions;
    updatedMetrics.errorRate = 1 - updatedMetrics.successRate;

    // 更新吞吐量
    updatedMetrics.throughput = this.calculateThroughput(routeId);

    // 存储更新的指标
    this.metricsStore.storeMetrics(routeId, updatedMetrics);

    // 检查告警条件
    await this.checkAlertConditions(routeId, updatedMetrics);
  }

  /**
   * 获取监控仪表板数据
   */
  async getDashboard(): Promise<MonitoringDashboard> {
    const allRoutes = this.metricsStore.getAllRoutes();
    const allAlerts = this.alertManager.getActiveAlerts();
    
    // 计算概览数据
    const overview = this.calculateDashboardOverview(allRoutes, allAlerts);
    
    // 计算路由指标
    const routes = await Promise.all(
      allRoutes.map(async routeId => {
        const metrics = this.metricsStore.getLatestMetrics(routeId);
        const historical = this.metricsStore.getHistoricalMetrics(routeId, 24); // 最近24小时
        const status = this.calculateRouteStatus(metrics, historical);
        
        return {
          routeId,
          routeName: `Route ${routeId}`,
          sourceChain: 'ETH', // 应该从路由配置获取
          destinationChain: 'DOT',
          currentMetrics: metrics!,
          historicalMetrics: historical,
          status,
          uptime: this.calculateUptime(routeId),
          lastUpdate: metrics!.timestamp
        };
      })
    );

    // 计算链指标
    const chains = await this.calculateChainMetrics(allRoutes);

    // 计算性能趋势
    const trends = await this.trendAnalyzer.calculateTrends(allRoutes);

    return {
      overview,
      routes,
      chains,
      alerts: allAlerts,
      trends
    };
  }

  /**
   * 获取实时指标
   */
  getRealTimeMetrics(routeId: string): PerformanceMetrics | null {
    return this.metricsStore.getLatestMetrics(routeId);
  }

  /**
   * 获取历史指标
   */
  getHistoricalMetrics(
    routeId: string, 
    timeframe: string = '24h'
  ): PerformanceMetrics[] {
    const hours = this.parseTimeframe(timeframe);
    const startTime = new Date(Date.now() - hours * 60 * 60 * 1000);
    return this.metricsStore.getHistoricalMetricsInRange(routeId, startTime, new Date());
  }

  /**
   * 获取性能趋势
   */
  async getPerformanceTrends(
    metric: string,
    timeframe: string = '7d'
  ): Promise<PerformanceTrend> {
    const allRoutes = this.metricsStore.getAllRoutes();
    return await this.trendAnalyzer.calculateMetricTrend(allRoutes, metric, timeframe);
  }

  /**
   * 创建自定义告警规则
   */
  createAlertRule(rule: AlertRule): void {
    this.alertRules.set(rule.id, rule);
  }

  /**
   * 更新告警规则
   */
  updateAlertRule(ruleId: string, updates: Partial<AlertRule>): void {
    const existing = this.alertRules.get(ruleId);
    if (existing) {
      this.alertRules.set(ruleId, { ...existing, ...updates });
    }
  }

  /**
   * 删除告警规则
   */
  deleteAlertRule(ruleId: string): void {
    this.alertRules.delete(ruleId);
  }

  /**
   * 获取告警历史
   */
  getAlertHistory(routeId?: string, limit: number = 100): MonitoringAlert[] {
    return this.alertManager.getAlertHistory(routeId, limit);
  }

  /**
   * 检查告警条件
   */
  private async checkAlertConditions(routeId: string, metrics: PerformanceMetrics): Promise<void> {
    for (const rule of this.alertRules.values()) {
      if (!rule.enabled) continue;

      const isTriggered = this.evaluateAlertCondition(rule.condition, metrics);
      if (isTriggered) {
        await this.alertManager.triggerAlert(routeId, rule, metrics);
      }
    }
  }

  /**
   * 评估告警条件
   */
  private evaluateAlertCondition(condition: AlertCondition, metrics: PerformanceMetrics): boolean {
    const value = this.getMetricValue(condition.metric, metrics);
    const now = Date.now();

    switch (condition.operator) {
      case 'gt':
        return value > condition.threshold;
      case 'lt':
        return value < condition.threshold;
      case 'eq':
        return value === condition.threshold;
      case 'gte':
        return value >= condition.threshold;
      case 'lte':
        return value <= condition.threshold;
      default:
        return false;
    }
  }

  /**
   * 获取指标值
   */
  private getMetricValue(metric: string, metrics: PerformanceMetrics): number {
    switch (metric) {
      case 'latency':
        return metrics.latency;
      case 'successRate':
        return metrics.successRate;
      case 'errorRate':
        return metrics.errorRate;
      case 'throughput':
        return metrics.throughput;
      case 'averageFee':
        return metrics.averageFee;
      case 'availability':
        return metrics.successRate; // 使用成功率作为可用性指标
      default:
        return 0;
    }
  }

  /**
   * 计算仪表板概览
   */
  private calculateDashboardOverview(
    routes: string[], 
    alerts: MonitoringAlert[]
  ): DashboardOverview {
    const totalRoutes = routes.length;
    const activeRoutes = routes.filter(routeId => {
      const metrics = this.metricsStore.getLatestMetrics(routeId);
      return metrics && metrics.successRate > 0.1;
    }).length;

    // 计算平均延迟
    const latencies = routes
      .map(routeId => this.metricsStore.getLatestMetrics(routeId))
      .filter(metrics => metrics)
      .map(metrics => metrics!.latency);
    const averageLatency = latencies.length > 0 
      ? latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length 
      : 0;

    // 计算总吞吐量
    const totalThroughput = routes
      .map(routeId => this.metricsStore.getLatestMetrics(routeId))
      .filter(metrics => metrics)
      .reduce((sum, metrics) => sum + metrics!.throughput, 0);

    // 计算总体成功率
    const successRates = routes
      .map(routeId => this.metricsStore.getLatestMetrics(routeId))
      .filter(metrics => metrics)
      .map(metrics => metrics!.successRate);
    const overallSuccessRate = successRates.length > 0
      ? successRates.reduce((sum, rate) => sum + rate, 0) / successRates.length
      : 0;

    const totalAlerts = alerts.length;
    const criticalAlerts = alerts.filter(alert => alert.severity === 'critical').length;

    // 确定系统健康状态
    let systemHealth: 'healthy' | 'degraded' | 'critical' = 'healthy';
    if (criticalAlerts > 0) {
      systemHealth = 'critical';
    } else if (totalAlerts > 0 || overallSuccessRate < 0.95 || averageLatency > 1000) {
      systemHealth = 'degraded';
    }

    return {
      totalRoutes,
      activeRoutes,
      averageLatency,
      totalThroughput,
      overallSuccessRate,
      totalAlerts,
      criticalAlerts,
      systemHealth
    };
  }

  /**
   * 计算路由状态
   */
  private calculateRouteStatus(
    current: PerformanceMetrics | null,
    historical: PerformanceMetrics[]
  ): 'healthy' | 'warning' | 'critical' {
    if (!current) return 'critical';

    if (current.errorRate > 0.1 || current.successRate < 0.8) {
      return 'critical';
    }

    if (current.errorRate > 0.05 || current.successRate < 0.9 || current.latency > 2000) {
      return 'warning';
    }

    return 'healthy';
  }

  /**
   * 计算链指标
   */
  private async calculateChainMetrics(routes: string[]): Promise<ChainMetrics[]> {
    // 简化实现，实际应该按链分组计算
    const chains = ['ethereum', 'polkadot', 'bitcoin', 'bsc'];
    
    return chains.map(chainId => ({
      chainId,
      chainName: chainId.charAt(0).toUpperCase() + chainId.slice(1),
      totalRoutes: Math.floor(routes.length / chains.length),
      activeRoutes: Math.floor(routes.length / chains.length / 2),
      averageLatency: Math.random() * 1000 + 100,
      successRate: Math.random() * 0.1 + 0.9,
      totalVolume: Math.random() * 1000000,
      averageFees: Math.random() * 10,
      status: 'healthy'
    }));
  }

  /**
   * 计算运行时间
   */
  private calculateUptime(routeId: string): number {
    // 简化实现，实际应该计算从开始监控到现在的运行时间
    return Math.random() * 86400; // 随机0-24小时
  }

  /**
   * 估算延迟
   */
  private estimateLatency(routePath: RoutePath): number {
    return routePath.nodes.reduce((sum, node) => sum + node.latency, 0);
  }

  /**
   * 计算平均成功率
   */
  private calculateAverageSuccessRate(routePath: RoutePath): number {
    return routePath.nodes.reduce((sum, node) => sum + node.successRate, 0) / routePath.nodes.length;
  }

  /**
   * 计算平均费用
   */
  private calculateAverageFees(routePath: RoutePath): number {
    return routePath.nodes.reduce((sum, node) => sum + node.fees.base, 0);
  }

  /**
   * 更新延迟
   */
  private updateLatency(currentLatency: number, newLatency: number): number {
    // 使用指数移动平均
    const alpha = 0.3;
    return alpha * newLatency + (1 - alpha) * currentLatency;
  }

  /**
   * 更新平均费用
   */
  private updateAverageFee(currentFee: number, newFee: number): number {
    // 使用简单移动平均
    return (currentFee + newFee) / 2;
  }

  /**
   * 更新确认时间
   */
  private updateConfirmationTime(currentTime: number, newTime: number): number {
    const alpha = 0.3;
    return alpha * newTime + (1 - alpha) * currentTime;
  }

  /**
   * 计算吞吐量
   */
  private calculateThroughput(routeId: string): number {
    // 简化实现，实际应该计算每分钟事务数
    return Math.random() * 100;
  }

  /**
   * 解析时间范围
   */
  private parseTimeframe(timeframe: string): number {
    const match = timeframe.match(/^(\d+)([hdwm])$/);
    if (!match) return 24; // 默认24小时

    const value = parseInt(match[1]);
    const unit = match[2];

    switch (unit) {
      case 'h': return value;
      case 'd': return value * 24;
      case 'w': return value * 24 * 7;
      case 'm': return value * 24 * 30;
      default: return 24;
    }
  }
}

/**
 * 交易数据
 */
interface TransactionData {
  success: boolean;
  latency: number;
  fee: number;
  confirmationTime: number;
  timestamp: Date;
}

/**
 * 指标存储
 */
class MetricsStore {
  private data: Map<string, PerformanceMetrics[]> = new Map();
  private retentionDays: number;

  constructor(retentionDays: number) {
    this.retentionDays = retentionDays;
  }

  storeMetrics(routeId: string, metrics: PerformanceMetrics): void {
    if (!this.data.has(routeId)) {
      this.data.set(routeId, []);
    }
    
    const routeData = this.data.get(routeId)!;
    routeData.push(metrics);
    
    // 清理过期数据
    this.cleanupOldData(routeId);
  }

  getLatestMetrics(routeId: string): PerformanceMetrics | null {
    const routeData = this.data.get(routeId);
    return routeData && routeData.length > 0 ? routeData[routeData.length - 1] : null;
  }

  getHistoricalMetrics(routeId: string, limit: number): PerformanceMetrics[] {
    const routeData = this.data.get(routeId) || [];
    return routeData.slice(-limit);
  }

  getHistoricalMetricsInRange(
    routeId: string, 
    startTime: Date, 
    endTime: Date
  ): PerformanceMetrics[] {
    const routeData = this.data.get(routeId) || [];
    return routeData.filter(metrics => 
      metrics.timestamp >= startTime && metrics.timestamp <= endTime
    );
  }

  getAllRoutes(): string[] {
    return Array.from(this.data.keys());
  }

  finalizeMetrics(routeId: string): void {
    // 在停止监控时进行最终处理
    this.cleanupOldData(routeId);
  }

  private cleanupOldData(routeId: string): void {
    const routeData = this.data.get(routeId);
    if (!routeData) return;

    const cutoffTime = new Date(Date.now() - this.retentionDays * 24 * 60 * 60 * 1000);
    const filteredData = routeData.filter(metrics => metrics.timestamp >= cutoffTime);
    
    this.data.set(routeId, filteredData);
  }
}

/**
 * 告警管理器
 */
class AlertManager {
  private activeAlerts: Map<string, MonitoringAlert> = new Map();
  private alertHistory: MonitoringAlert[] = [];
  private lastAlertTimes: Map<string, number> = new Map();

  async triggerAlert(routeId: string, rule: AlertRule, metrics: PerformanceMetrics): Promise<void> {
    const alertId = `${routeId}-${rule.id}`;
    const now = Date.now();
    const lastAlert = this.lastAlertTimes.get(alertId) || 0;

    // 检查冷却时间
    if (now - lastAlert < rule.cooldown) {
      return;
    }

    const alert: MonitoringAlert = {
      id: alertId,
      type: this.mapSeverityToType(rule.severity),
      severity: rule.severity,
      message: `${rule.name}: ${rule.description}`,
      routeId,
      timestamp: new Date(),
      resolved: false,
      metadata: {
        ruleId: rule.id,
        metrics: { ...metrics }
      }
    };

    // 存储告警
    this.activeAlerts.set(alertId, alert);
    this.alertHistory.push(alert);
    this.lastAlertTimes.set(alertId, now);

    // 执行告警动作
    await this.executeAlertActions(alert, rule.actions);
  }

  getActiveAlerts(): MonitoringAlert[] {
    return Array.from(this.activeAlerts.values());
  }

  getAlertHistory(routeId?: string, limit: number = 100): MonitoringAlert[] {
    let history = this.alertHistory;
    if (routeId) {
      history = history.filter(alert => alert.routeId === routeId);
    }
    return history.slice(-limit);
  }

  resolveAlert(alertId: string): void {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.resolved = true;
      this.activeAlerts.delete(alertId);
    }
  }

  private async executeAlertActions(alert: MonitoringAlert, actions: AlertAction[]): Promise<void> {
    for (const action of actions) {
      try {
        switch (action.type) {
          case 'log':
            console.log(`ALERT: ${alert.message}`, alert);
            break;
          case 'email':
            // 这里应该实现邮件发送逻辑
            console.log(`Sending email alert: ${alert.message}`);
            break;
          case 'webhook':
            // 这里应该实现webhook调用逻辑
            console.log(`Calling webhook: ${action.config.url}`);
            break;
          case 'slack':
            // 这里应该实现Slack通知逻辑
            console.log(`Sending Slack alert: ${alert.message}`);
            break;
          case 'auto_recovery':
            // 这里应该实现自动恢复逻辑
            console.log(`Executing auto recovery: ${action.config.action}`);
            break;
        }
      } catch (error) {
        console.error(`Failed to execute alert action ${action.type}:`, error);
      }
    }
  }

  private mapSeverityToType(severity: AlertSeverity): 'performance' | 'error' | 'security' | 'capacity' {
    switch (severity) {
      case 'critical':
        return 'error';
      case 'high':
        return 'performance';
      case 'medium':
        return 'capacity';
      case 'low':
        return 'performance';
      default:
        return 'error';
    }
  }
}

/**
 * 趋势分析器
 */
class TrendAnalyzer {
  async calculateTrends(routeIds: string[]): Promise<PerformanceTrend[]> {
    const metrics = ['latency', 'successRate', 'errorRate', 'throughput'];
    const trends: PerformanceTrend[] = [];

    for (const metric of metrics) {
      const trend = await this.calculateMetricTrend(routeIds, metric, '24h');
      trends.push(trend);
    }

    return trends;
  }

  async calculateMetricTrend(
    routeIds: string[], 
    metric: string, 
    timeframe: string
  ): Promise<PerformanceTrend> {
    // 简化实现，实际应该计算真实的趋势数据
    const data: TrendDataPoint[] = [];
    const hours = this.parseTimeframe(timeframe);
    
    for (let i = hours; i >= 0; i--) {
      const timestamp = new Date(Date.now() - i * 60 * 60 * 1000);
      const value = Math.random() * 100;
      data.push({ timestamp, value });
    }

    // 计算趋势
    const firstValue = data[0]?.value || 0;
    const lastValue = data[data.length - 1]?.value || 0;
    const changePercentage = firstValue > 0 ? ((lastValue - firstValue) / firstValue) * 100 : 0;
    
    let trend: 'improving' | 'declining' | 'stable' = 'stable';
    if (Math.abs(changePercentage) > 5) {
      trend = changePercentage > 0 ? 'improving' : 'declining';
    }

    return {
      metric,
      timeframe,
      data,
      trend,
      changePercentage
    };
  }

  private parseTimeframe(timeframe: string): number {
    const match = timeframe.match(/^(\d+)([hdwm])$/);
    if (!match) return 24;

    const value = parseInt(match[1]);
    const unit = match[2];

    switch (unit) {
      case 'h': return value;
      case 'd': return value * 24;
      case 'w': return value * 24 * 7;
      case 'm': return value * 24 * 30;
      default: return 24;
    }
  }
}

/**
 * 实时数据收集器
 */
class RealTimeCollector {
  private collectors: Map<string, NodeJS.Timeout> = new Map();

  startCollection(routeId: string, routePath: RoutePath): void {
    // 模拟实时数据收集
    const interval = setInterval(async () => {
      // 这里应该实现真实的性能数据收集
      // 简化实现，生成随机数据
      const mockData: TransactionData = {
        success: Math.random() > 0.1,
        latency: Math.random() * 1000 + 100,
        fee: Math.random() * 10,
        confirmationTime: Math.random() * 500,
        timestamp: new Date()
      };
      
      // 触发更新事件
      // 在实际实现中，这里应该调用监控器的更新方法
      console.log(`Collecting real-time data for ${routeId}:`, mockData);
    }, 5000); // 每5秒收集一次

    this.collectors.set(routeId, interval);
  }

  stopCollection(routeId: string): void {
    const interval = this.collectors.get(routeId);
    if (interval) {
      clearInterval(interval);
      this.collectors.delete(routeId);
    }
  }
}
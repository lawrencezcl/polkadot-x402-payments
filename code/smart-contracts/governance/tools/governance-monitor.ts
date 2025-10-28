import { NetworkManager } from '../multi-network/network-manager';
import { ProposalManager } from '../governance/proposal-manager';
import { MultisigManager } from '../multisig/multisig-manager';
import { EmergencyStop } from '../security/emergency-stop';
import { SecurityManager } from '../security/security-manager';
import { GovernanceProposal, ProposalStatus } from '../governance/governance-contract';
import { MultisigTransaction } from '../multisig/multisig-manager';

/**
 * 监控指标接口
 */
export interface GovernanceMetrics {
  timestamp: number;
  networkId: number;
  proposals: {
    total: number;
    active: number;
    completed: number;
    failed: number;
    averageVotingPeriod: number;
    successRate: number;
  };
  multisig: {
    totalTransactions: number;
    pendingTransactions: number;
    averageConfirmationTime: number;
    thresholdUtilization: number;
  };
  security: {
    emergencyStops: number;
    securityEvents: number;
    blockedAttempts: number;
    riskScore: number;
  };
  performance: {
    averageResponseTime: number;
    throughput: number;
    errorRate: number;
    uptime: number;
  };
}

/**
 * 监控警报接口
 */
export interface MonitoringAlert {
  id: string;
  type: 'proposal' | 'multisig' | 'security' | 'performance' | 'system';
  severity: 'info' | 'warning' | 'error' | 'critical';
  title: string;
  description: string;
  timestamp: number;
  resolved: boolean;
  resolvedAt?: number;
  metadata?: Record<string, any>;
}

/**
 * 监控配置接口
 */
export interface MonitoringConfig {
  enabled: boolean;
  interval: number; // 毫秒
  alertThresholds: {
    proposalFailureRate: number; // 提案失败率阈值
    multisigDelay: number; // 多签延迟阈值（秒）
    securityEvents: number; // 安全事件数量阈值
    responseTime: number; // 响应时间阈值（毫秒）
    errorRate: number; // 错误率阈值
  };
  retention: {
    metrics: number; // 指标保留天数
    alerts: number; // 警报保留天数
    logs: number; // 日志保留天数
  };
  notifications: {
    enabled: boolean;
    channels: string[];
    webhook?: string;
    email?: string;
  };
}

/**
 * 系统健康状态接口
 */
export interface SystemHealth {
  overall: 'healthy' | 'degraded' | 'unhealthy';
  components: {
    network: 'healthy' | 'degraded' | 'unhealthy';
    governance: 'healthy' | 'degraded' | 'unhealthy';
    multisig: 'healthy' | 'degraded' | 'unhealthy';
    security: 'healthy' | 'degraded' | 'unhealthy';
  };
  score: number; // 0-100
  issues: string[];
  recommendations: string[];
}

/**
 * 治理监控器
 */
export class GovernanceMonitor {
  private networkManager: NetworkManager;
  private proposalManager: ProposalManager;
  private multisigManager: MultisigManager;
  private emergencyStop: EmergencyStop;
  private securityManager: SecurityManager;
  private config: MonitoringConfig;
  private metrics: GovernanceMetrics[] = [];
  private alerts: MonitoringAlert[] = [];
  private healthHistory: SystemHealth[] = [];
  private eventListeners: Map<string, Set<Function>> = new Map();
  private monitoringTimer?: NodeJS.Timeout;
  private startTime: number;

  constructor(
    networkManager: NetworkManager,
    proposalManager: ProposalManager,
    multisigManager: MultisigManager,
    emergencyStop: EmergencyStop,
    securityManager: SecurityManager,
    config: MonitoringConfig
  ) {
    this.networkManager = networkManager;
    this.proposalManager = proposalManager;
    this.multisigManager = multisigManager;
    this.emergencyStop = emergencyStop;
    this.securityManager = securityManager;
    this.config = config;
    this.startTime = Date.now();

    if (this.config.enabled) {
      this.startMonitoring();
    }
  }

  /**
   * 启动监控
   */
  startMonitoring(): void {
    if (this.monitoringTimer) {
      return; // 已经在运行
    }

    this.monitoringTimer = setInterval(async () => {
      try {
        await this.performMonitoringCycle();
      } catch (error) {
        console.error('监控周期执行失败:', error);
        this.createAlert({
          type: 'system',
          severity: 'error',
          title: '监控周期失败',
          description: `监控周期执行失败: ${error instanceof Error ? error.message : '未知错误'}`,
          timestamp: Date.now(),
          resolved: false
        });
      }
    }, this.config.interval);

    console.log('治理监控系统已启动');
  }

  /**
   * 停止监控
   */
  stopMonitoring(): void {
    if (this.monitoringTimer) {
      clearInterval(this.monitoringTimer);
      this.monitoringTimer = undefined;
      console.log('治理监控系统已停止');
    }
  }

  /**
   * 执行监控周期
   */
  private async performMonitoringCycle(): Promise<void> {
    const networks = this.networkManager.getAllNetworkConfigs();

    for (const network of networks) {
      try {
        const metrics = await this.collectMetrics(network.chainId);
        this.metrics.push(metrics);

        // 清理过期指标
        this.cleanupOldMetrics();

        // 检查健康状态
        const health = await this.assessSystemHealth(network.chainId);
        this.healthHistory.push(health);

        // 检查警报条件
        await this.checkAlertConditions(metrics, health);

        // 触发事件
        this.emitEvent('metricsCollected', {
          networkId: network.chainId,
          metrics,
          health
        });

      } catch (error) {
        console.error(`收集网络 ${network.chainId} 指标失败:`, error);
      }
    }

    // 清理过期警报
    this.cleanupOldAlerts();
  }

  /**
   * 收集指标
   */
  private async collectMetrics(networkId: number): Promise<GovernanceMetrics> {
    const startTime = Date.now();

    try {
      // 收集提案指标
      const proposalStats = await this.proposalManager.getProposalStats();
      
      // 收集多签指标
      const multisigStatus = this.multisigManager.getStatus();
      
      // 收集安全指标
      const securityEvents = this.securityManager.getSecurityEvents(100);
      const emergencyStatus = this.emergencyStop.getStatus();

      // 收集性能指标
      const performanceMetrics = await this.collectPerformanceMetrics();

      const metrics: GovernanceMetrics = {
        timestamp: Date.now(),
        networkId,
        proposals: {
          total: proposalStats.total,
          active: proposalStats.byStatus[ProposalStatus.ACTIVE] || 0,
          completed: proposalStats.byStatus[ProposalStatus.EXECUTED] || 0,
          failed: proposalStats.byStatus[ProposalStatus.DEFEATED] || 0,
          averageVotingPeriod: proposalStats.averageVotingPeriod,
          successRate: proposalStats.successRate
        },
        multisig: {
          totalTransactions: multisigStatus.transactionCount,
          pendingTransactions: multisigStatus.pendingTransactions,
          averageConfirmationTime: await this.calculateAverageConfirmationTime(),
          thresholdUtilization: multisigStatus.threshold / multisigStatus.ownerCount
        },
        security: {
          emergencyStops: emergencyStatus ? 1 : 0,
          securityEvents: securityEvents.length,
          blockedAttempts: securityEvents.filter(e => e.severity === 'high' || e.severity === 'critical').length,
          riskScore: await this.calculateSecurityRiskScore()
        },
        performance: performanceMetrics
      };

      return metrics;
    } catch (error) {
      console.error('收集指标失败:', error);
      throw error;
    }
  }

  /**
   * 收集性能指标
   */
  private async collectPerformanceMetrics(): Promise<GovernanceMetrics['performance']> {
    const startTime = Date.now();
    
    try {
      // 测试网络响应时间
      const networkStatus = this.networkManager.getAllStatuses();
      const averageResponseTime = networkStatus.length > 0 
        ? networkStatus.reduce((sum, status) => sum + (status.latency || 0), 0) / networkStatus.length
        : 0;

      // 计算吞吐量（基于最近的交易数量）
      const recentTransactions = this.multisigManager.getAllTransactions()
        .filter(tx => Date.now() - tx.submittedAt < 3600000); // 最近1小时

      const throughput = recentTransactions.length;

      // 计算错误率
      const totalOperations = this.metrics.length > 0 ? this.metrics.length : 1;
      const errorOperations = this.alerts.filter(a => 
        a.type === 'system' && a.severity === 'error'
      ).length;
      const errorRate = errorOperations / totalOperations;

      // 计算运行时间
      const uptime = (Date.now() - this.startTime) / 1000 / 60 / 60; // 小时

      return {
        averageResponseTime,
        throughput,
        errorRate,
        uptime
      };
    } catch (error) {
      console.error('收集性能指标失败:', error);
      return {
        averageResponseTime: 0,
        throughput: 0,
        errorRate: 0,
        uptime: 0
      };
    }
  }

  /**
   * 评估系统健康状态
   */
  private async assessSystemHealth(networkId: number): Promise<SystemHealth> {
    const recentMetrics = this.getRecentMetrics(networkId, 10);
    const issues: string[] = [];
    const recommendations: string[] = [];
    let score = 100;

    // 检查网络健康
    const networkHealth = await this.assessNetworkHealth(networkId);
    if (networkHealth !== 'healthy') {
      score -= 20;
      issues.push('网络连接异常');
    }

    // 检查治理健康
    const governanceHealth = this.assessGovernanceHealth(recentMetrics);
    if (governanceHealth !== 'healthy') {
      score -= 25;
      issues.push('治理系统异常');
    }

    // 检查多签健康
    const multisigHealth = this.assessMultisigHealth(recentMetrics);
    if (multisigHealth !== 'healthy') {
      score -= 20;
      issues.push('多签系统异常');
    }

    // 检查安全健康
    const securityHealth = this.assessSecurityHealth(recentMetrics);
    if (securityHealth !== 'healthy') {
      score -= 35;
      issues.push('安全系统异常');
    }

    // 生成建议
    if (score < 80) {
      recommendations.push('建议检查系统日志以确定具体问题');
    }
    if (score < 60) {
      recommendations.push('建议立即进行系统维护');
    }
    if (score < 40) {
      recommendations.push('建议考虑启动紧急恢复程序');
    }

    const overall = score >= 80 ? 'healthy' : score >= 60 ? 'degraded' : 'unhealthy';

    return {
      overall,
      components: {
        network: networkHealth,
        governance: governanceHealth,
        multisig: multisigHealth,
        security: securityHealth
      },
      score,
      issues,
      recommendations
    };
  }

  /**
   * 评估网络健康
   */
  private async assessNetworkHealth(networkId: number): Promise<'healthy' | 'degraded' | 'unhealthy'> {
    const networkStatus = this.networkManager.getStatus(networkId);
    
    if (!networkStatus.isConnected) {
      return 'unhealthy';
    }

    if (networkStatus.latency && networkStatus.latency > 5000) { // 5秒
      return 'degraded';
    }

    return 'healthy';
  }

  /**
   * 评估治理健康
   */
  private assessGovernanceHealth(metrics: GovernanceMetrics[]): 'healthy' | 'degraded' | 'unhealthy' {
    if (metrics.length === 0) return 'healthy';

    const recentMetric = metrics[metrics.length - 1];
    
    if (recentMetric.proposals.successRate < 0.5) {
      return 'unhealthy';
    }

    if (recentMetric.proposals.successRate < 0.8) {
      return 'degraded';
    }

    return 'healthy';
  }

  /**
   * 评估多签健康
   */
  private assessMultisigHealth(metrics: GovernanceMetrics[]): 'healthy' | 'degraded' | 'unhealthy' {
    if (metrics.length === 0) return 'healthy';

    const recentMetric = metrics[metrics.length - 1];
    
    if (recentMetric.multisig.pendingTransactions > 10) {
      return 'unhealthy';
    }

    if (recentMetric.multisig.pendingTransactions > 5) {
      return 'degraded';
    }

    return 'healthy';
  }

  /**
   * 评估安全健康
   */
  private assessSecurityHealth(metrics: GovernanceMetrics[]): 'healthy' | 'degraded' | 'unhealthy' {
    if (metrics.length === 0) return 'healthy';

    const recentMetric = metrics[metrics.length - 1];
    
    if (recentMetric.security.riskScore > 80) {
      return 'unhealthy';
    }

    if (recentMetric.security.riskScore > 50) {
      return 'degraded';
    }

    return 'healthy';
  }

  /**
   * 检查警报条件
   */
  private async checkAlertConditions(metrics: GovernanceMetrics, health: SystemHealth): Promise<void> {
    // 检查提案失败率
    if (metrics.proposals.successRate < this.config.alertThresholds.proposalFailureRate) {
      this.createAlert({
        type: 'proposal',
        severity: 'warning',
        title: '提案成功率过低',
        description: `提案成功率 ${(metrics.proposals.successRate * 100).toFixed(1)}% 低于阈值`,
        timestamp: Date.now(),
        resolved: false,
        metadata: { successRate: metrics.proposals.successRate }
      });
    }

    // 检查多签延迟
    if (metrics.multisig.averageConfirmationTime > this.config.alertThresholds.multisigDelay) {
      this.createAlert({
        type: 'multisig',
        severity: 'warning',
        title: '多签确认延迟过高',
        description: `平均确认时间 ${metrics.multisig.averageConfirmationTime}秒 超过阈值`,
        timestamp: Date.now(),
        resolved: false,
        metadata: { averageTime: metrics.multisig.averageConfirmationTime }
      });
    }

    // 检查安全事件
    if (metrics.security.securityEvents > this.config.alertThresholds.securityEvents) {
      this.createAlert({
        type: 'security',
        severity: 'error',
        title: '安全事件过多',
        description: `最近1小时内发生 ${metrics.security.securityEvents} 个安全事件`,
        timestamp: Date.now(),
        resolved: false,
        metadata: { eventCount: metrics.security.securityEvents }
      });
    }

    // 检查性能指标
    if (metrics.performance.averageResponseTime > this.config.alertThresholds.responseTime) {
      this.createAlert({
        type: 'performance',
        severity: 'warning',
        title: '响应时间过长',
        description: `平均响应时间 ${metrics.performance.averageResponseTime}ms 超过阈值`,
        timestamp: Date.now(),
        resolved: false,
        metadata: { responseTime: metrics.performance.averageResponseTime }
      });
    }

    // 检查系统健康
    if (health.overall === 'unhealthy') {
      this.createAlert({
        type: 'system',
        severity: 'critical',
        title: '系统健康状态异常',
        description: `系统整体健康评分 ${health.score}/100`,
        timestamp: Date.now(),
        resolved: false,
        metadata: { healthScore: health.score, issues: health.issues }
      });
    }
  }

  /**
   * 创建警报
   */
  private createAlert(alertData: Omit<MonitoringAlert, 'id'>): void {
    const alert: MonitoringAlert = {
      ...alertData,
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    this.alerts.push(alert);

    // 发送通知
    if (this.config.notifications.enabled) {
      this.sendNotification(alert);
    }

    // 触发事件
    this.emitEvent('alertCreated', { alert });

    console.log(`警报已创建: ${alert.title}`);
  }

  /**
   * 发送通知
   */
  private async sendNotification(alert: MonitoringAlert): Promise<void> {
    try {
      const notification = {
        alert,
        timestamp: Date.now(),
        channels: this.config.notifications.channels
      };

      // 这里需要根据实际的通知渠道实现
      console.log('发送通知:', notification);

      // 可以集成邮件、Slack、微信等通知服务
    } catch (error) {
      console.error('发送通知失败:', error);
    }
  }

  /**
   * 获取最近的指标
   */
  getRecentMetrics(networkId: number, count: number = 10): GovernanceMetrics[] {
    return this.metrics
      .filter(m => m.networkId === networkId)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, count);
  }

  /**
   * 获取所有警报
   */
  getAlerts(limit?: number): MonitoringAlert[] {
    const alerts = this.alerts.sort((a, b) => b.timestamp - a.timestamp);
    return limit ? alerts.slice(0, limit) : alerts;
  }

  /**
   * 获取未解决的警报
   */
  getUnresolvedAlerts(): MonitoringAlert[] {
    return this.alerts.filter(alert => !alert.resolved);
  }

  /**
   * 解决警报
   */
  resolveAlert(alertId: string, resolvedBy?: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert && !alert.resolved) {
      alert.resolved = true;
      alert.resolvedAt = Date.now();

      if (resolvedBy) {
        alert.metadata = { ...alert.metadata, resolvedBy };
      }

      this.emitEvent('alertResolved', { alert });
      console.log(`警报已解决: ${alert.title}`);
    }
  }

  /**
   * 获取系统健康状态
   */
  getSystemHealth(networkId?: number): SystemHealth {
    if (networkId) {
      const recentHealth = this.healthHistory
        .filter(h => h.components.network !== undefined)
        .sort((a, b) => b.timestamp - a.timestamp)[0];
      return recentHealth || {
        overall: 'healthy',
        components: {
          network: 'healthy',
          governance: 'healthy',
          multisig: 'healthy',
          security: 'healthy'
        },
        score: 100,
        issues: [],
        recommendations: []
      };
    }

    // 返回最新的整体健康状态
    return this.healthHistory
      .sort((a, b) => b.timestamp - a.timestamp)[0] || {
        overall: 'healthy',
        components: {
          network: 'healthy',
          governance: 'healthy',
          multisig: 'healthy',
          security: 'healthy'
        },
        score: 100,
        issues: [],
        recommendations: []
      };
  }

  /**
   * 计算平均确认时间
   */
  private async calculateAverageConfirmationTime(): Promise<number> {
    const transactions = this.multisigManager.getExecutedTransactions();
    if (transactions.length === 0) return 0;

    const confirmationTimes = transactions
      .filter(tx => tx.confirmations.length > 0)
      .map(tx => {
        const firstConfirmation = Math.min(...tx.confirmations.map(c => c.confirmedAt));
        return tx.executionDate! - firstConfirmation;
      });

    return confirmationTimes.length > 0 
      ? confirmationTimes.reduce((sum, time) => sum + time, 0) / confirmationTimes.length / 1000 // 转换为秒
      : 0;
  }

  /**
   * 计算安全风险分数
   */
  private async calculateSecurityRiskScore(): Promise<number> {
    const recentSecurityEvents = this.securityManager.getSecurityEvents(100);
    const emergencyStatus = this.emergencyStop.getStatus();

    let riskScore = 0;

    // 基于安全事件数量
    riskScore += Math.min(recentSecurityEvents.length * 5, 50);

    // 基于紧急状态
    if (emergencyStatus?.isActive) {
      const levelScores = {
        low: 10,
        medium: 20,
        high: 40,
        critical: 80
      };
      riskScore += levelScores[emergencyStatus.level] || 0;
    }

    return Math.min(riskScore, 100);
  }

  /**
   * 清理过期指标
   */
  private cleanupOldMetrics(): void {
    const cutoffTime = Date.now() - (this.config.retention.metrics * 24 * 60 * 60 * 1000);
    this.metrics = this.metrics.filter(m => m.timestamp > cutoffTime);
  }

  /**
   * 清理过期警报
   */
  private cleanupOldAlerts(): void {
    const cutoffTime = Date.now() - (this.config.retention.alerts * 24 * 60 * 60 * 1000);
    this.alerts = this.alerts.filter(a => a.timestamp > cutoffTime);
  }

  /**
   * 添加事件监听器
   */
  addEventListener(event: string, listener: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(listener);
  }

  /**
   * 移除事件监听器
   */
  removeEventListener(event: string, listener: Function): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.delete(listener);
    }
  }

  /**
   * 触发事件
   */
  private emitEvent(event: string, data: any): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(data);
        } catch (error) {
          console.error(`事件监听器执行失败: ${event}`, error);
        }
      });
    }
  }

  /**
   * 获取配置
   */
  getConfig(): MonitoringConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<MonitoringConfig>): void {
    this.config = { ...this.config, ...config };
    
    if (config.enabled !== undefined) {
      if (config.enabled && !this.monitoringTimer) {
        this.startMonitoring();
      } else if (!config.enabled && this.monitoringTimer) {
        this.stopMonitoring();
      }
    }
  }

  /**
   * 导出监控数据
   */
  exportMonitoringData(): {
    metrics: GovernanceMetrics[];
    alerts: MonitoringAlert[];
    healthHistory: SystemHealth[];
    config: MonitoringConfig;
  } {
    return {
      metrics: this.metrics,
      alerts: this.alerts,
      healthHistory: this.healthHistory,
      config: this.config
    };
  }

  /**
   * 导入监控数据
   */
  importMonitoringData(data: {
    metrics?: GovernanceMetrics[];
    alerts?: MonitoringAlert[];
    healthHistory?: SystemHealth[];
    config?: MonitoringConfig;
  }): void {
    if (data.metrics) {
      this.metrics = data.metrics;
    }

    if (data.alerts) {
      this.alerts = data.alerts;
    }

    if (data.healthHistory) {
      this.healthHistory = data.healthHistory;
    }

    if (data.config) {
      this.updateConfig(data.config);
    }
  }
}
/**
 * 跨链消息监控仪表板
 * 为X402支付系统提供实时监控和可视化界面
 */

import { 
  MonitoringService, 
  Metrics, 
  Alert, 
  DashboardData,
  ChainHealth,
  ChainStatus,
  PerformanceMetrics,
  MessageStatus,
  MessageType
} from '../types/index.js';

export class XCMMonitoringDashboard implements MonitoringService {
  private metrics: Metrics;
  private alerts: Alert[] = [];
  private dashboardData: DashboardData;
  private chains: Map<string, ChainConfig> = new Map();
  private monitoringInterval: NodeJS.Timeout;
  private alertHandlers: AlertHandler[] = [];
  private performanceHistory: PerformanceData[] = [];

  constructor() {
    this.metrics = this.initializeMetrics();
    this.dashboardData = this.initializeDashboardData();
    this.initializeChains();
    this.startMonitoring();
  }

  /**
   * 获取系统指标
   */
  async getMetrics(): Promise<Metrics> {
    await this.updateMetrics();
    return { ...this.metrics };
  }

  /**
   * 获取告警列表
   */
  async getAlerts(): Promise<Alert[]> {
    // 清理已解决的告警
    this.alerts = this.alerts.filter(alert => !alert.resolved);
    return [...this.alerts];
  }

  /**
   * 获取仪表板数据
   */
  async getDashboardData(): Promise<DashboardData> {
    await this.updateDashboardData();
    return { ...this.dashboardData };
  }

  /**
   * 开始监控
   */
  startMonitoring(): void {
    console.log('开始XCM跨链消息监控...');
    
    // 每5秒更新一次指标
    this.monitoringInterval = setInterval(() => {
      this.updateMetrics();
      this.checkAlerts();
      this.updateDashboardData();
    }, 5000);
  }

  /**
   * 停止监控
   */
  stopMonitoring(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      console.log('XCM跨链消息监控已停止');
    }
  }

  /**
   * 添加告警处理器
   */
  addAlertHandler(handler: AlertHandler): void {
    this.alertHandlers.push(handler);
  }

  /**
   * 解决告警
   */
  async resolveAlert(alertId: string): Promise<void> {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
      console.log(`告警已解决: ${alert.message}`);
    }
  }

  /**
   * 获取链健康状态
   */
  getChainHealth(chainId: string): ChainHealth | null {
    return this.metrics.chainHealth.get(chainId) || null;
  }

  /**
   * 获取性能趋势数据
   */
  getPerformanceTrends(timeRange: number): PerformanceMetrics {
    const now = Date.now();
    const cutoff = now - timeRange;
    
    const recentData = this.performanceHistory.filter(
      data => data.timestamp >= cutoff
    );

    return {
      throughput: recentData.map(d => d.throughput),
      latency: recentData.map(d => d.latency),
      errorRate: recentData.map(d => d.errorRate),
      queueSize: recentData.map(d => d.queueSize),
      timestamp: recentData.map(d => d.timestamp)
    };
  }

  /**
   * 生成监控报告
   */
  async generateReport(): Promise<MonitoringReport> {
    const report: MonitoringReport = {
      timestamp: Date.now(),
      summary: {
        totalMessages: this.metrics.totalMessages,
        successRate: this.metrics.successRate / this.metrics.totalMessages * 100,
        averageLatency: this.metrics.averageLatency,
        activeChains: Array.from(this.metrics.chainHealth.values()).filter(h => h.status === 'healthy').length,
        totalAlerts: this.alerts.length,
        unresolvedAlerts: this.alerts.filter(a => !a.resolved).length
      },
      chainStatus: Array.from(this.metrics.chainHealth.values()),
      performance: this.getPerformanceTrends(24 * 60 * 60 * 1000), // 24小时
      alerts: this.alerts.filter(a => !a.resolved),
      recommendations: this.generateRecommendations()
    };

    return report;
  }

  /**
   * 导出监控数据
   */
  async exportData(format: 'json' | 'csv' = 'json'): Promise<string> {
    const data = {
      metrics: this.metrics,
      alerts: this.alerts,
      dashboardData: this.dashboardData,
      timestamp: Date.now()
    };

    if (format === 'json') {
      return JSON.stringify(data, null, 2);
    } else {
      // CSV格式导出
      return this.convertToCSV(data);
    }
  }

  /**
   * 更新指标
   */
  private async updateMetrics(): Promise<void> {
    // 这里应该从实际的数据源获取指标
    // 暂时使用模拟数据
    this.metrics = {
      totalMessages: this.metrics.totalMessages + Math.floor(Math.random() * 10),
      successfulMessages: this.metrics.successfulMessages + Math.floor(Math.random() * 8),
      failedMessages: this.metrics.failedMessages + Math.floor(Math.random() * 2),
      averageLatency: 1000 + Math.random() * 2000,
      currentQueueSize: Math.floor(Math.random() * 100),
      throughput: 50 + Math.random() * 100,
      errorRate: Math.random() * 5,
      chainHealth: this.updateChainHealth()
    };

    // 记录性能数据
    this.performanceHistory.push({
      timestamp: Date.now(),
      throughput: this.metrics.throughput,
      latency: this.metrics.averageLatency,
      errorRate: this.metrics.errorRate,
      queueSize: this.metrics.currentQueueSize
    });

    // 保留最近1000条记录
    if (this.performanceHistory.length > 1000) {
      this.performanceHistory.shift();
    }
  }

  /**
   * 检查告警条件
   */
  private checkAlerts(): void {
    // 检查延迟告警
    if (this.metrics.averageLatency > 5000) {
      this.createAlert('high_latency', 'high', `平均延迟过高: ${this.metrics.averageLatency}ms`);
    }

    // 检查错误率告警
    if (this.metrics.errorRate > 10) {
      this.createAlert('high_error_rate', 'critical', `错误率过高: ${this.metrics.errorRate}%`);
    }

    // 检查队列大小告警
    if (this.metrics.currentQueueSize > 500) {
      this.createAlert('queue_overflow', 'high', `消息队列过满: ${this.metrics.currentQueueSize}`);
    }

    // 检查链健康状态
    this.metrics.chainHealth.forEach((health, chainId) => {
      if (health.status === 'down') {
        this.createAlert('chain_down', 'critical', `链 ${chainId} 连接中断`);
      } else if (health.status === 'degraded') {
        this.createAlert('chain_degraded', 'medium', `链 ${chainId} 性能下降`);
      }
    });
  }

  /**
   * 创建告警
   */
  private createAlert(type: string, severity: 'low' | 'medium' | 'high' | 'critical', message: string): void {
    // 检查是否已存在相同类型的未解决告警
    const existingAlert = this.alerts.find(
      alert => alert.type === type && !alert.resolved && alert.severity === severity
    );

    if (!existingAlert) {
      const alert: Alert = {
        id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        type,
        severity,
        message,
        timestamp: Date.now(),
        resolved: false
      };

      this.alerts.push(alert);
      
      // 通知告警处理器
      this.alertHandlers.forEach(handler => {
        handler.handle(alert);
      });

      console.log(`新告警: ${severity} - ${message}`);
    }
  }

  /**
   * 更新仪表板数据
   */
  private async updateDashboardData(): Promise<void> {
    this.dashboardData = {
      overview: this.metrics,
      chains: this.getChainStatus(),
      recentMessages: this.getRecentMessages(),
      alerts: this.alerts.filter(a => !a.resolved),
      performance: this.getPerformanceTrends(60 * 60 * 1000) // 1小时
    };
  }

  /**
   * 更新链健康状态
   */
  private updateChainHealth(): Map<string, ChainHealth> {
    const chainHealth = new Map<string, ChainHealth>();

    this.chains.forEach((config, chainId) => {
      const health: ChainHealth = {
        chainId,
        status: Math.random() > 0.9 ? 'degraded' : 'healthy',
        lastBlock: Math.floor(Math.random() * 1000000),
        latency: 100 + Math.random() * 500,
        errorRate: Math.random() * 5
      };

      chainHealth.set(chainId, health);
    });

    return chainHealth;
  }

  /**
   * 获取链状态
   */
  private getChainStatus(): ChainStatus[] {
    const status: ChainStatus[] = [];

    this.chains.forEach((config, chainId) => {
      const health = this.metrics.chainHealth.get(chainId);
      
      status.push({
        chainId,
        name: config.name,
        status: health?.status === 'down' ? 'offline' : 'online',
        blockNumber: health?.lastBlock || 0,
        lastUpdate: Date.now(),
        messageCount: Math.floor(Math.random() * 1000),
        errorRate: health?.errorRate || 0
      });
    });

    return status;
  }

  /**
   * 获取最近消息
   */
  private getRecentMessages(): any[] {
    // 这里应该从实际的消息存储获取
    // 暂时返回模拟数据
    return [
      {
        id: 'msg_001',
        type: MessageType.PAYMENT_INITIATE,
        status: MessageStatus.CONFIRMED,
        timestamp: Date.now() - 30000,
        source: 'Polkadot',
        destination: 'Kusama'
      },
      {
        id: 'msg_002',
        type: MessageType.BALANCE_QUERY,
        status: MessageStatus.PENDING,
        timestamp: Date.now() - 10000,
        source: 'Kusama',
        destination: 'Polkadot'
      }
    ];
  }

  /**
   * 生成建议
   */
  private generateRecommendations(): string[] {
    const recommendations: string[] = [];

    if (this.metrics.averageLatency > 3000) {
      recommendations.push('考虑优化网络连接或路由配置以降低延迟');
    }

    if (this.metrics.errorRate > 5) {
      recommendations.push('检查网络稳定性和消息格式验证');
    }

    if (this.metrics.currentQueueSize > 200) {
      recommendations.push('增加处理能力或优化消息处理逻辑');
    }

    const degradedChains = Array.from(this.metrics.chainHealth.values())
      .filter(h => h.status === 'degraded').length;

    if (degradedChains > 0) {
      recommendations.push(`有 ${degradedChains} 条链的性能下降，建议检查连接状态`);
    }

    return recommendations;
  }

  /**
   * 转换为CSV格式
   */
  private convertToCSV(data: any): string {
    // 简化的CSV转换逻辑
    const headers = ['timestamp', 'totalMessages', 'successfulMessages', 'failedMessages', 'averageLatency', 'errorRate'];
    const values = [
      data.timestamp,
      data.metrics.totalMessages,
      data.metrics.successfulMessages,
      data.metrics.failedMessages,
      data.metrics.averageLatency,
      data.metrics.errorRate
    ];

    return headers.join(',') + '\n' + values.join(',');
  }

  /**
   * 初始化指标
   */
  private initializeMetrics(): Metrics {
    return {
      totalMessages: 0,
      successfulMessages: 0,
      failedMessages: 0,
      averageLatency: 0,
      currentQueueSize: 0,
      throughput: 0,
      errorRate: 0,
      chainHealth: new Map()
    };
  }

  /**
   * 初始化仪表板数据
   */
  private initializeDashboardData(): DashboardData {
    return {
      overview: this.initializeMetrics(),
      chains: [],
      recentMessages: [],
      alerts: [],
      performance: {
        throughput: [],
        latency: [],
        errorRate: [],
        queueSize: [],
        timestamp: []
      }
    };
  }

  /**
   * 初始化链配置
   */
  private initializeChains(): void {
    // 添加一些默认链配置
    this.chains.set('polkadot', {
      id: 'polkadot',
      name: 'Polkadot',
      type: 'relay',
      endpoint: 'wss://rpc.polkadot.io',
      wsEndpoint: 'wss://rpc.polkadot.io',
      ss58Format: 0,
      decimals: 10,
      token: 'DOT',
      blockTime: 6000,
      finality: 1,
      maxMessageSize: 1024 * 1024,
      supportedAssets: ['DOT']
    });

    this.chains.set('kusama', {
      id: 'kusama',
      name: 'Kusama',
      type: 'relay',
      endpoint: 'wss://kusama-rpc.polkadot.io',
      wsEndpoint: 'wss://kusama-rpc.polkadot.io',
      ss58Format: 2,
      decimals: 12,
      token: 'KSM',
      blockTime: 6000,
      finality: 1,
      maxMessageSize: 1024 * 1024,
      supportedAssets: ['KSM']
    });
  }
}

/**
 * 链配置
 */
interface ChainConfig {
  id: string;
  name: string;
  type: 'relay' | 'parachain';
  endpoint: string;
  wsEndpoint: string;
  ss58Format: number;
  decimals: number;
  token: string;
  blockTime: number;
  finality: number;
  maxMessageSize: number;
  supportedAssets: string[];
}

/**
 * 告警处理器接口
 */
export interface AlertHandler {
  handle(alert: Alert): Promise<void>;
}

/**
 * 性能数据
 */
interface PerformanceData {
  timestamp: number;
  throughput: number;
  latency: number;
  errorRate: number;
  queueSize: number;
}

/**
 * 监控报告
 */
interface MonitoringReport {
  timestamp: number;
  summary: {
    totalMessages: number;
    successRate: number;
    averageLatency: number;
    activeChains: number;
    totalAlerts: number;
    unresolvedAlerts: number;
  };
  chainStatus: ChainHealth[];
  performance: PerformanceMetrics;
  alerts: Alert[];
  recommendations: string[];
}
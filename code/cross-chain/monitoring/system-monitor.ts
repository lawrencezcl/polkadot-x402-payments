/**
 * 跨链系统监控器 - 负责实时监控跨链系统运行状态
 * 提供性能监控、错误追踪、告警等功能
 */

import { EventEmitter } from 'events';
import { ethers } from 'ethers';
import { ApiPromise, WsProvider } from '@polkadot/api';

export interface MonitoringConfig {
  metrics: {
    enabled: boolean;
    interval: number;
    retention: number; // 数据保留时间（小时）
  };
  alerts: {
    enabled: boolean;
    thresholds: {
      errorRate: number;
      responseTime: number;
      throughput: number;
      memoryUsage: number;
      cpuUsage: number;
    };
    channels: {
      email?: string[];
      webhook?: string;
      slack?: string;
    };
  };
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error';
    enabled: boolean;
    output: 'console' | 'file' | 'database';
  };
}

export interface SystemMetrics {
  timestamp: number;
  performance: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    averageResponseTime: number;
    throughput: number;
    errorRate: number;
  };
  resources: {
    memoryUsage: number;
    cpuUsage: number;
    diskUsage: number;
    networkConnections: number;
  };
  chains: {
    polkadot: ChainMetrics;
    ethereum: ChainMetrics;
  };
  transfers: {
    active: number;
    completed: number;
    failed: number;
    pending: number;
  };
}

export interface ChainMetrics {
  connected: boolean;
  blockNumber: number;
  latency: number;
  lastBlockTime: number;
  transactionCount: number;
  errorCount: number;
}

export interface Alert {
  id: string;
  type: 'error' | 'warning' | 'info';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  timestamp: number;
  resolved: boolean;
  metadata?: any;
}

export interface HealthCheck {
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: {
    database: boolean;
    blockchain: boolean;
    bridge: boolean;
    security: boolean;
    performance: boolean;
  };
  details: string[];
  timestamp: number;
}

export class SystemMonitor extends EventEmitter {
  private config: MonitoringConfig;
  private metricsHistory: SystemMetrics[] = [];
  private alerts: Alert[] = [];
  private healthChecks: Map<string, HealthCheck> = new Map();
  private polkadotApi: ApiPromise | null = null;
  private ethereumProvider: ethers.JsonRpcProvider | null = null;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private alertCooldowns: Map<string, number> = new Map();

  constructor(config: MonitoringConfig) {
    super();
    this.config = config;
    this.initializeProviders();
  }

  private initializeProviders(): void {
    try {
      // 这里应该从环境变量或配置中获取实际的端点
      const polkadotEndpoint = process.env.POLKADOT_ENDPOINT || 'ws://localhost:9944';
      const ethereumEndpoint = process.env.ETHEREUM_ENDPOINT || 'http://localhost:8545';

      const wsProvider = new WsProvider(polkadotEndpoint);
      this.polkadotApi = new ApiPromise({ provider: wsProvider });

      this.ethereumProvider = new ethers.JsonRpcProvider(ethereumEndpoint);

      console.log('监控提供者初始化成功');
    } catch (error) {
      console.error('监控提供者初始化失败:', error);
    }
  }

  /**
   * 启动监控
   */
  async start(): Promise<void> {
    try {
      // 等待API准备就绪
      if (this.polkadotApi) {
        await this.polkadotApi.isReady;
      }

      // 启动定期监控
      if (this.config.metrics.enabled) {
        this.startMetricsCollection();
      }

      // 启动健康检查
      this.startHealthChecks();

      // 启动告警监控
      if (this.config.alerts.enabled) {
        this.startAlertMonitoring();
      }

      console.log('系统监控已启动');
    } catch (error) {
      console.error('启动系统监控失败:', error);
      throw error;
    }
  }

  /**
   * 启动指标收集
   */
  private startMetricsCollection(): void {
    this.monitoringInterval = setInterval(async () => {
      try {
        const metrics = await this.collectMetrics();
        this.metricsHistory.push(metrics);

        // 清理过期数据
        this.cleanupOldMetrics();

        // 触发指标更新事件
        this.emit('metrics', metrics);

        // 检查告警条件
        if (this.config.alerts.enabled) {
          this.checkAlertConditions(metrics);
        }
      } catch (error) {
        console.error('收集指标失败:', error);
        this.log('error', '指标收集失败', error);
      }
    }, this.config.metrics.interval);

    console.log(`指标收集已启动，间隔: ${this.config.metrics.interval}ms`);
  }

  /**
   * 收集系统指标
   */
  private async collectMetrics(): Promise<SystemMetrics> {
    const timestamp = Date.now();

    // 收集性能指标
    const performance = await this.collectPerformanceMetrics();

    // 收集资源使用情况
    const resources = await this.collectResourceMetrics();

    // 收集链状态
    const chains = await this.collectChainMetrics();

    // 收集转移统计
    const transfers = await this.collectTransferMetrics();

    return {
      timestamp,
      performance,
      resources,
      chains,
      transfers
    };
  }

  /**
   * 收集性能指标
   */
  private async collectPerformanceMetrics(): Promise<SystemMetrics['performance']> {
    // 这里应该从实际的性能优化器获取指标
    // 简化实现，返回模拟数据
    return {
      totalRequests: Math.floor(Math.random() * 1000) + 500,
      successfulRequests: Math.floor(Math.random() * 900) + 450,
      failedRequests: Math.floor(Math.random() * 50) + 10,
      averageResponseTime: Math.floor(Math.random() * 200) + 100,
      throughput: Math.floor(Math.random() * 100) + 50,
      errorRate: Math.random() * 0.05
    };
  }

  /**
   * 收集资源使用情况
   */
  private async collectResourceMetrics(): Promise<SystemMetrics['resources']> {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    return {
      memoryUsage: memUsage.heapUsed / memUsage.heapTotal,
      cpuUsage: (cpuUsage.user + cpuUsage.system) / 1000000, // 转换为百分比
      diskUsage: await this.getDiskUsage(),
      networkConnections: await this.getNetworkConnections()
    };
  }

  /**
   * 收集链状态指标
   */
  private async collectChainMetrics(): Promise<SystemMetrics['chains']> {
    const polkadotMetrics = await this.collectPolkadotMetrics();
    const ethereumMetrics = await this.collectEthereumMetrics();

    return {
      polkadot: polkadotMetrics,
      ethereum: ethereumMetrics
    };
  }

  /**
   * 收集波卡链指标
   */
  private async collectPolkadotMetrics(): Promise<ChainMetrics> {
    try {
      if (!this.polkadotApi) {
        return {
          connected: false,
          blockNumber: 0,
          latency: 0,
          lastBlockTime: 0,
          transactionCount: 0,
          errorCount: 0
        };
      }

      const startTime = Date.now();
      const blockNumber = await this.polkadotApi.derive.chain.bestNumber();
      const latency = Date.now() - startTime;

      return {
        connected: true,
        blockNumber: blockNumber.toNumber(),
        latency,
        lastBlockTime: Date.now(),
        transactionCount: 0, // 需要从链上查询
        errorCount: 0
      };
    } catch (error) {
      return {
        connected: false,
        blockNumber: 0,
        latency: 0,
        lastBlockTime: 0,
        transactionCount: 0,
        errorCount: 1
      };
    }
  }

  /**
   * 收集以太坊链指标
   */
  private async collectEthereumMetrics(): Promise<ChainMetrics> {
    try {
      if (!this.ethereumProvider) {
        return {
          connected: false,
          blockNumber: 0,
          latency: 0,
          lastBlockTime: 0,
          transactionCount: 0,
          errorCount: 0
        };
      }

      const startTime = Date.now();
      const blockNumber = await this.ethereumProvider.getBlockNumber();
      const latency = Date.now() - startTime;

      const block = await this.ethereumProvider.getBlock(blockNumber);

      return {
        connected: true,
        blockNumber,
        latency,
        lastBlockTime: block ? block.timestamp * 1000 : 0,
        transactionCount: block ? block.transactions.length : 0,
        errorCount: 0
      };
    } catch (error) {
      return {
        connected: false,
        blockNumber: 0,
        latency: 0,
        lastBlockTime: 0,
        transactionCount: 0,
        errorCount: 1
      };
    }
  }

  /**
   * 收集转移统计
   */
  private async collectTransferMetrics(): Promise<SystemMetrics['transfers']> {
    // 这里应该从实际的跨链管理器获取转移统计
    // 简化实现，返回模拟数据
    return {
      active: Math.floor(Math.random() * 10) + 5,
      completed: Math.floor(Math.random() * 100) + 200,
      failed: Math.floor(Math.random() * 5) + 1,
      pending: Math.floor(Math.random() * 15) + 10
    };
  }

  /**
   * 启动健康检查
   */
  private startHealthChecks(): void {
    setInterval(async () => {
      try {
        const healthCheck = await this.performHealthCheck();
        this.healthChecks.set('system', healthCheck);

        // 触发健康检查事件
        this.emit('healthCheck', healthCheck);

        // 记录健康状态变化
        if (healthCheck.status !== 'healthy') {
          this.log('warn', '系统健康状态异常', healthCheck);
        }
      } catch (error) {
        console.error('健康检查失败:', error);
      }
    }, 30000); // 每30秒检查一次

    console.log('健康检查已启动');
  }

  /**
   * 执行健康检查
   */
  private async performHealthCheck(): Promise<HealthCheck> {
    const checks = {
      database: await this.checkDatabaseHealth(),
      blockchain: await this.checkBlockchainHealth(),
      bridge: await this.checkBridgeHealth(),
      security: await this.checkSecurityHealth(),
      performance: await this.checkPerformanceHealth()
    };

    const allHealthy = Object.values(checks).every(check => check);
    const details: string[] = [];

    Object.entries(checks).forEach(([key, status]) => {
      if (!status) {
        details.push(`${key} 检查失败`);
      }
    });

    let status: HealthCheck['status'];
    if (allHealthy) {
      status = 'healthy';
    } else if (Object.values(checks).filter(Boolean).length >= 3) {
      status = 'degraded';
    } else {
      status = 'unhealthy';
    }

    return {
      status,
      checks,
      details,
      timestamp: Date.now()
    };
  }

  /**
   * 检查数据库健康状态
   */
  private async checkDatabaseHealth(): Promise<boolean> {
    try {
      // 这里应该检查实际的数据库连接
      // 简化实现，返回true
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 检查区块链连接健康状态
   */
  private async checkBlockchainHealth(): Promise<boolean> {
    try {
      if (!this.polkadotApi || !this.ethereumProvider) {
        return false;
      }

      // 检查波卡连接
      await this.polkadotApi.rpc.system.health();

      // 检查以太坊连接
      await this.ethereumProvider.getBlockNumber();

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 检查桥接服务健康状态
   */
  private async checkBridgeHealth(): Promise<boolean> {
    try {
      // 这里应该检查实际的桥接服务状态
      // 简化实现，返回true
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 检查安全服务健康状态
   */
  private async checkSecurityHealth(): Promise<boolean> {
    try {
      // 这里应该检查安全服务的运行状态
      // 简化实现，返回true
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 检查性能服务健康状态
   */
  private async checkPerformanceHealth(): Promise<boolean> {
    try {
      // 这里应该检查性能服务的运行状态
      // 简化实现，返回true
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 启动告警监控
   */
  private startAlertMonitoring(): void {
    setInterval(() => {
      this.checkAlertCooldowns();
    }, 60000); // 每分钟检查一次告警冷却

    console.log('告警监控已启动');
  }

  /**
   * 检查告警条件
   */
  private checkAlertConditions(metrics: SystemMetrics): void {
    const thresholds = this.config.alerts.thresholds;

    // 检查错误率
    if (metrics.performance.errorRate > thresholds.errorRate) {
      this.createAlert({
        type: 'error',
        severity: metrics.performance.errorRate > thresholds.errorRate * 2 ? 'critical' : 'high',
        title: '错误率过高',
        message: `当前错误率: ${(metrics.performance.errorRate * 100).toFixed(2)}%, 阈值: ${(thresholds.errorRate * 100).toFixed(2)}%`,
        metadata: { currentValue: metrics.performance.errorRate, threshold: thresholds.errorRate }
      });
    }

    // 检查响应时间
    if (metrics.performance.averageResponseTime > thresholds.responseTime) {
      this.createAlert({
        type: 'warning',
        severity: 'medium',
        title: '响应时间过长',
        message: `平均响应时间: ${metrics.performance.averageResponseTime}ms, 阈值: ${thresholds.responseTime}ms`,
        metadata: { currentValue: metrics.performance.averageResponseTime, threshold: thresholds.responseTime }
      });
    }

    // 检查内存使用率
    if (metrics.resources.memoryUsage > thresholds.memoryUsage) {
      this.createAlert({
        type: 'warning',
        severity: metrics.resources.memoryUsage > thresholds.memoryUsage * 1.5 ? 'high' : 'medium',
        title: '内存使用率过高',
        message: `内存使用率: ${(metrics.resources.memoryUsage * 100).toFixed(2)}%, 阈值: ${(thresholds.memoryUsage * 100).toFixed(2)}%`,
        metadata: { currentValue: metrics.resources.memoryUsage, threshold: thresholds.memoryUsage }
      });
    }

    // 检查链连接状态
    if (!metrics.chains.polkadot.connected || !metrics.chains.ethereum.connected) {
      this.createAlert({
        type: 'error',
        severity: 'critical',
        title: '区块链连接异常',
        message: `波卡连接: ${metrics.chains.polkadot.connected ? '正常' : '异常'}, 以太坊连接: ${metrics.chains.ethereum.connected ? '正常' : '异常'}`,
        metadata: { polkadot: metrics.chains.polkadot, ethereum: metrics.chains.ethereum }
      });
    }
  }

  /**
   * 创建告警
   */
  private createAlert(alertData: Omit<Alert, 'id' | 'timestamp' | 'resolved'>): void {
    const alertId = `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 检查告警冷却
    const cooldownKey = `${alertData.type}_${alertData.title}`;
    const lastAlert = this.alertCooldowns.get(cooldownKey);
    const now = Date.now();

    if (lastAlert && now - lastAlert < 300000) { // 5分钟冷却
      return;
    }

    const alert: Alert = {
      ...alertData,
      id: alertId,
      timestamp: now,
      resolved: false
    };

    this.alerts.push(alert);
    this.alertCooldowns.set(cooldownKey, now);

    // 触发告警事件
    this.emit('alert', alert);

    // 发送告警通知
    this.sendAlertNotification(alert);

    // 记录告警
    this.log('warn', `告警: ${alert.title}`, alert);

    console.log(`新告警: ${alert.title} - ${alert.message}`);
  }

  /**
   * 发送告警通知
   */
  private async sendAlertNotification(alert: Alert): Promise<void> {
    try {
      const channels = this.config.alerts.channels;

      // 邮件通知
      if (channels.email && channels.email.length > 0) {
        // 这里实现邮件发送逻辑
        console.log(`发送邮件告警到: ${channels.email.join(', ')}`);
      }

      // Webhook通知
      if (channels.webhook) {
        // 这里实现Webhook发送逻辑
        console.log(`发送Webhook告警到: ${channels.webhook}`);
      }

      // Slack通知
      if (channels.slack) {
        // 这里实现Slack发送逻辑
        console.log(`发送Slack告警到: ${channels.slack}`);
      }
    } catch (error) {
      console.error('发送告警通知失败:', error);
    }
  }

  /**
   * 检查告警冷却
   */
  private checkAlertCooldowns(): void {
    const now = Date.now();
    for (const [key, timestamp] of this.alertCooldowns.entries()) {
      if (now - timestamp > 3600000) { // 1小时后清除冷却
        this.alertCooldowns.delete(key);
      }
    }
  }

  /**
   * 解决告警
   */
  resolveAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
      this.emit('alertResolved', alert);
      this.log('info', `告警已解决: ${alert.title}`, alert);
    }
  }

  /**
   * 获取当前指标
   */
  getCurrentMetrics(): SystemMetrics | null {
    return this.metricsHistory.length > 0 ? this.metricsHistory[this.metricsHistory.length - 1] : null;
  }

  /**
   * 获取指标历史
   */
  getMetricsHistory(limit?: number): SystemMetrics[] {
    if (limit) {
      return this.metricsHistory.slice(-limit);
    }
    return [...this.metricsHistory];
  }

  /**
   * 获取告警列表
   */
  getAlerts(limit?: number): Alert[] {
    if (limit) {
      return this.alerts.slice(-limit);
    }
    return [...this.alerts];
  }

  /**
   * 获取健康状态
   */
  getHealthCheck(): HealthCheck | null {
    return this.healthChecks.get('system') || null;
  }

  /**
   * 获取系统状态概览
   */
  getSystemOverview(): any {
    const currentMetrics = this.getCurrentMetrics();
    const healthCheck = this.getHealthCheck();
    const recentAlerts = this.getAlerts(10);

    return {
      status: healthCheck?.status || 'unknown',
      metrics: currentMetrics,
      health: healthCheck,
      alerts: {
        total: this.alerts.length,
        unresolved: this.alerts.filter(a => !a.resolved).length,
        recent: recentAlerts
      },
      uptime: process.uptime(),
      timestamp: Date.now()
    };
  }

  /**
   * 清理过期指标
   */
  private cleanupOldMetrics(): void {
    const retentionMs = this.config.metrics.retention * 60 * 60 * 1000;
    const cutoffTime = Date.now() - retentionMs;

    this.metricsHistory = this.metricsHistory.filter(metrics => metrics.timestamp > cutoffTime);
  }

  /**
   * 日志记录
   */
  private log(level: 'debug' | 'info' | 'warn' | 'error', message: string, data?: any): void {
    if (!this.config.logging.enabled) return;

    const logEntry = {
      level,
      message,
      timestamp: Date.now(),
      data
    };

    switch (this.config.logging.output) {
      case 'console':
        console.log(`[${level.toUpperCase()}] ${message}`, data || '');
        break;
      case 'file':
        // 这里实现文件日志写入
        break;
      case 'database':
        // 这里实现数据库日志写入
        break;
    }

    this.emit('log', logEntry);
  }

  // 辅助方法
  private async getDiskUsage(): Promise<number> {
    // 简化实现，返回模拟数据
    return Math.random() * 0.8;
  }

  private async getNetworkConnections(): Promise<number> {
    // 简化实现，返回模拟数据
    return Math.floor(Math.random() * 50) + 10;
  }

  /**
   * 停止监控
   */
  stop(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    if (this.polkadotApi) {
      this.polkadotApi.disconnect();
    }

    console.log('系统监控已停止');
  }

  /**
   * 清理资源
   */
  cleanup(): void {
    this.stop();
    this.metricsHistory = [];
    this.alerts = [];
    this.healthChecks.clear();
    this.alertCooldowns.clear();
    this.removeAllListeners();
    console.log('系统监控器已清理');
  }
}
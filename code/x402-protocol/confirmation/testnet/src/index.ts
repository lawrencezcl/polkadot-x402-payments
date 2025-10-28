/**
 * X402 协议支付确认机制入口文件
 * 整合所有确认机制组件，提供统一的API接口
 */

export { ConfigManager, DEFAULT_CONFIG } from './config/confirmation-config';
export { BlockchainVerifier, TransactionData, ConfirmationResult, BlockInfo } from './src/blockchain-verifier';
export { MultiChainCoordinator, MultiChainPayment, CoordinationResult, CoordinationStrategy } from './src/multi-chain-coordinator';
export { TimeoutRetryManager, TimeoutTask, TimeoutResult, RetryStrategy } from './src/timeout-retry-manager';
export { NotificationSystem, NotificationEvent, NotificationResult } from './src/notification-system';
export { MonitoringDashboard, MetricsData, AlertConfig } from './monitoring/dashboard';
export { Logger, LogLevel, LogEntry } from './src/utils/logger';

/**
 * 完整的确认系统类
 * 整合所有组件的主入口
 */
import { ConfigManager } from './config/confirmation-config';
import { BlockchainVerifier } from './src/blockchain-verifier';
import { MultiChainCoordinator } from './src/multi-chain-coordinator';
import { TimeoutRetryManager } from './src/timeout-retry-manager';
import { NotificationSystem } from './src/notification-system';
import { MonitoringDashboard } from './monitoring/dashboard';
import { Logger } from './src/utils/logger';

export interface ConfirmationSystemConfig {
  config?: Partial<any>;
  autoStart?: boolean;
  enableMonitoring?: boolean;
  enableNotifications?: boolean;
}

export class ConfirmationSystem {
  private config: ConfigManager;
  private verifier: BlockchainVerifier;
  private coordinator: MultiChainCoordinator;
  private timeoutManager: TimeoutRetryManager;
  private notificationSystem: NotificationSystem;
  private monitoring: MonitoringDashboard;
  private logger: Logger;
  private initialized: boolean = false;

  constructor(config?: ConfirmationSystemConfig) {
    this.logger = new Logger('ConfirmationSystem');
    
    // 初始化配置
    this.config = new ConfigManager(config?.config);
    
    // 验证配置
    const validation = this.config.validateConfig();
    if (!validation.valid) {
      throw new Error(`配置验证失败: ${validation.errors.join(', ')}`);
    }

    // 初始化组件
    this.verifier = new BlockchainVerifier(this.config);
    this.coordinator = new MultiChainCoordinator(this.verifier, this.config);
    this.timeoutManager = new TimeoutRetryManager(this.config);
    
    if (config?.enableNotifications !== false) {
      this.notificationSystem = new NotificationSystem(this.config);
    }
    
    if (config?.enableMonitoring !== false) {
      this.monitoring = new MonitoringDashboard(
        this.config,
        this.verifier,
        this.coordinator,
        this.timeoutManager,
        this.notificationSystem
      );
    }

    this.logger.info('ConfirmationSystem 初始化完成');
  }

  /**
   * 初始化系统
   */
  public async initialize(): Promise<void> {
    if (this.initialized) {
      this.logger.warn('系统已经初始化');
      return;
    }

    try {
      this.logger.info('开始初始化确认系统...');
      
      // 启动监控（如果启用）
      if (this.monitoring) {
        this.monitoring.startMonitoring();
        this.logger.info('监控已启动');
      }

      this.initialized = true;
      this.logger.info('确认系统初始化完成');
    } catch (error) {
      this.logger.error('系统初始化失败:', error);
      throw error;
    }
  }

  /**
   * 注册支付
   */
  public async registerPayment(payment: {
    id: string;
    transactions: Array<{
      hash: string;
      network: 'ethereum' | 'polkadot' | 'assethub';
    }>;
    requiredConfirmations: number;
  }): Promise<string> {
    this.ensureInitialized();
    return await this.coordinator.registerPayment(payment);
  }

  /**
   * 协调确认
   */
  public async coordinateConfirmations(
    paymentId: string,
    strategy?: {
      type: 'all' | 'majority' | 'threshold' | 'sequential';
      threshold?: number;
      sequentialOrder?: string[];
    }
  ): Promise<any> {
    this.ensureInitialized();
    return await this.coordinator.coordinateConfirmations(paymentId, strategy);
  }

  /**
   * 发送通知
   */
  public async sendNotification(event: {
    id: string;
    type: 'confirmation' | 'timeout' | 'failure' | 'success' | 'retry';
    paymentId: string;
    transactionHash: string;
    network: string;
    status: 'pending' | 'confirmed' | 'failed';
    message: string;
    timestamp: number;
    severity: 'info' | 'warning' | 'error' | 'success';
    data?: any;
  }): Promise<any[]> {
    this.ensureInitialized();
    if (!this.notificationSystem) {
      throw new Error('通知系统未启用');
    }
    return await this.notificationSystem.sendNotification(event);
  }

  /**
   * 安排超时任务
   */
  public scheduleTimeoutTask(task: {
    id: string;
    type: 'confirmation' | 'verification' | 'notification';
    paymentId: string;
    transactionHash: string;
    network: string;
    maxRetries: number;
    strategy: { type: 'fixed' | 'exponential' | 'linear' | 'custom'; params?: any };
    callback: (task: any) => Promise<void>;
  }): string {
    this.ensureInitialized();
    return this.timeoutManager.scheduleTimeoutTask(task);
  }

  /**
   * 获取支付状态
   */
  public getPaymentStatus(paymentId: string): any {
    this.ensureInitialized();
    return this.coordinator.getPaymentStatus(paymentId);
  }

  /**
   * 获取所有支付
   */
  public getAllPayments(): any[] {
    this.ensureInitialized();
    return this.coordinator.getAllPayments();
  }

  /**
   * 获取当前监控指标
   */
  public getCurrentMetrics(): any {
    this.ensureInitialized();
    if (!this.monitoring) {
      throw new Error('监控未启用');
    }
    return this.monitoring.getCurrentMetrics();
  }

  /**
   * 获取监控历史
   */
  public getMetricsHistory(limit?: number): any[] {
    this.ensureInitialized();
    if (!this.monitoring) {
      throw new Error('监控未启用');
    }
    return this.monitoring.getMetricsHistory(limit);
  }

  /**
   * 获取告警配置
   */
  public getAlerts(): any[] {
    this.ensureInitialized();
    if (!this.monitoring) {
      throw new Error('监控未启用');
    }
    return this.monitoring.getAlerts();
  }

  /**
   * 添加自定义告警
   */
  public addAlert(config: {
    name: string;
    condition: string;
    threshold: number;
    severity: 'low' | 'medium' | 'high' | 'critical';
    enabled: boolean;
    channels: string[];
    cooldown: number;
  }): string {
    this.ensureInitialized();
    if (!this.monitoring) {
      throw new Error('监控未启用');
    }
    return this.monitoring.addAlert(config);
  }

  /**
   * 获取连接状态
   */
  public getConnectionStatus(): Map<string, boolean> {
    this.ensureInitialized();
    return this.verifier.getConnectionStatus();
  }

  /**
   * 获取队列状态
   */
  public getQueueStatus(): any {
    this.ensureInitialized();
    return this.coordinator.getQueueStatus();
  }

  /**
   * 获取性能指标
   */
  public getPerformanceMetrics(): any {
    this.ensureInitialized();
    return this.timeoutManager.getPerformanceMetrics();
  }

  /**
   * 获取通知历史
   */
  public getNotificationHistory(limit?: number): any[] {
    this.ensureInitialized();
    if (!this.notificationSystem) {
      throw new Error('通知系统未启用');
    }
    return this.notificationSystem.getNotificationHistory(limit);
  }

  /**
   * 清理过期数据
   */
  public cleanupExpiredData(maxAge?: number): void {
    this.ensureInitialized();
    this.coordinator.cleanupExpiredPayments(maxAge);
    this.timeoutManager.cleanupExpiredTasks(maxAge);
  }

  /**
   * 导出监控数据
   */
  public exportData(): any {
    this.ensureInitialized();
    if (!this.monitoring) {
      throw new Error('监控未启用');
    }
    return this.monitoring.exportData();
  }

  /**
   * 重置统计
   */
  public resetStats(): void {
    this.ensureInitialized();
    this.timeoutManager.resetStats();
  }

  /**
   * 获取系统状态
   */
  public getSystemStatus(): {
    initialized: boolean;
    connections: Map<string, boolean>;
    activePayments: number;
    queueLength: number;
    activeTasks: number;
    notificationsSent: number;
    uptime: number;
  } {
    const connections = this.getConnectionStatus();
    const payments = this.getAllPayments();
    const queueStatus = this.getQueueStatus();
    const performanceMetrics = this.getPerformanceMetrics();

    return {
      initialized: this.initialized,
      connections,
      activePayments: payments.length,
      queueLength: queueStatus.queueLength,
      activeTasks: performanceMetrics.activeTasks,
      notificationsSent: this.notificationSystem ? 
        this.notificationSystem.getNotificationHistory().length : 0,
      uptime: this.monitoring ? 
        Date.now() - (this.monitoring as any).startTime : 0
    };
  }

  /**
   * 关闭系统
   */
  public async shutdown(): Promise<void> {
    this.logger.info('开始关闭确认系统...');

    try {
      // 停止监控
      if (this.monitoring) {
        this.monitoring.stopMonitoring();
        this.monitoring.cleanup();
      }

      // 清理通知系统
      if (this.notificationSystem) {
        this.notificationSystem.cleanup();
      }

      // 清理超时管理器
      this.timeoutManager.cleanup();

      // 清理验证器
      await this.verifier.cleanup();

      this.initialized = false;
      this.logger.info('确认系统已关闭');
    } catch (error) {
      this.logger.error('关闭系统时出错:', error);
      throw error;
    }
  }

  /**
   * 确保系统已初始化
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('系统未初始化，请先调用 initialize() 方法');
    }
  }
}

/**
 * 便捷创建函数
 */
export function createConfirmationSystem(config?: ConfirmationSystemConfig): ConfirmationSystem {
  return new ConfirmationSystem(config);
}

/**
 * 默认系统实例
 */
export const defaultConfirmationSystem = new ConfirmationSystem({
  autoStart: true,
  enableMonitoring: true,
  enableNotifications: true
});
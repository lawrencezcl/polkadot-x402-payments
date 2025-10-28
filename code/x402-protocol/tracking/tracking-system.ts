/**
 * X402支付状态追踪系统主管理器
 * 整合所有组件的核心系统
 */

import { PaymentState, PaymentStatus, StatusChangeEvent, PaymentMetrics, StorageConfig, APIServerConfig } from './types.js';
import { PaymentStateMachine } from './state-machine.js';
import { StatusEventSystem } from './event-system.js';
import { RealtimeStatusUpdater } from './realtime-updater.js';
import { StorageManager, StorageFactory } from './storage-manager.js';
import { StatusAPIServer } from './api-server.js';

export interface TrackingSystemConfig {
  storage: StorageConfig;
  api: APIServerConfig;
  stateMachine?: {
    timeoutMs?: number;
    maxRetries?: number;
    autoTransition?: boolean;
  };
  realtime?: {
    port?: number;
    host?: string;
    path?: string;
  };
  monitoring?: {
    enabled?: boolean;
    interval?: number;
  };
}

export class PaymentTrackingSystem {
  private config: TrackingSystemConfig;
  private storage: StorageManager;
  private stateMachine: PaymentStateMachine;
  private eventSystem: StatusEventSystem;
  private realtimeUpdater: RealtimeStatusUpdater;
  private apiServer: StatusAPIServer;
  private monitoringTimer?: NodeJS.Timeout;
  private isRunning: boolean = false;

  constructor(config: TrackingSystemConfig) {
    this.config = {
      storage: { type: 'memory' },
      api: { port: 3000 },
      stateMachine: {
        timeoutMs: 300000,
        maxRetries: 3,
        autoTransition: true
      },
      realtime: {
        port: 8080,
        host: 'localhost',
        path: '/ws'
      },
      monitoring: {
        enabled: true,
        interval: 60000
      },
      ...config
    };

    this.initializeComponents();
  }

  private initializeComponents(): void {
    // 初始化存储
    this.storage = StorageFactory.create(this.config.storage);

    // 初始化状态机
    this.stateMachine = new PaymentStateMachine(this.config.stateMachine);

    // 初始化事件系统
    this.eventSystem = new StatusEventSystem();

    // 初始化实时更新器
    this.realtimeUpdater = new RealtimeStatusUpdater(this.config.realtime!);

    // 初始化API服务器
    this.apiServer = new StatusAPIServer(this.config.api, this.storage, this.eventSystem);

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    // 监听状态变更事件
    this.eventSystem.subscribeToAll((event: StatusChangeEvent) => {
      this.handleStatusChange(event);
    });

    // 监听错误事件
    this.eventSystem.on('error', (event: StatusChangeEvent) => {
      console.error(`支付 ${event.paymentId} 发生错误:`, event.data?.error);
    });

    // 监听超时事件
    this.eventSystem.on('timeout', (event: StatusChangeEvent) => {
      console.warn(`支付 ${event.paymentId} 超时:`, event.data?.timeoutDuration);
    });
  }

  /**
   * 启动追踪系统
   */
  public async start(): Promise<void> {
    if (this.isRunning) {
      throw new Error('追踪系统已在运行中');
    }

    try {
      console.log('启动X402支付状态追踪系统...');

      // 初始化存储
      await this.storage.initialize();

      // 启动API服务器
      await this.apiServer.start();

      // 启动实时更新器
      await this.realtimeUpdater.start();

      // 启动监控
      if (this.config.monitoring?.enabled) {
        this.startMonitoring();
      }

      this.isRunning = true;
      console.log('X402支付状态追踪系统启动完成');
    } catch (error) {
      console.error('启动追踪系统失败:', error);
      throw error;
    }
  }

  /**
   * 停止追踪系统
   */
  public async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('停止X402支付状态追踪系统...');

    // 停止监控
    if (this.monitoringTimer) {
      clearInterval(this.monitoringTimer);
    }

    // 停止API服务器
    await this.apiServer.stop();

    // 停止实时更新器
    await this.realtimeUpdater.stop();

    this.isRunning = false;
    console.log('X402支付状态追踪系统已停止');
  }

  /**
   * 创建新的支付追踪
   */
  public async createPaymentTracking(paymentData: {
    paymentId: string;
    amount: string;
    currency: string;
    recipient: string;
    sender?: string;
    requiredConfirmations?: number;
    metadata?: Record<string, any>;
  }): Promise<PaymentState> {
    const paymentState: PaymentState = {
      paymentId: paymentData.paymentId,
      status: PaymentStatus.PENDING,
      amount: paymentData.amount,
      currency: paymentData.currency,
      recipient: paymentData.recipient,
      sender: paymentData.sender,
      confirmations: 0,
      requiredConfirmations: paymentData.requiredConfirmations || 12,
      createdAt: new Date(),
      updatedAt: new Date(),
      metadata: paymentData.metadata || {}
    };

    // 验证状态
    if (!this.stateMachine.validateState(paymentState)) {
      throw new Error('无效的支付状态');
    }

    // 保存到存储
    await this.storage.savePayment(paymentState);

    // 触发事件
    this.eventSystem.emitStatusChange(
      paymentData.paymentId,
      undefined,
      PaymentStatus.PENDING,
      { reason: 'created', metadata: paymentData.metadata }
    );

    return paymentState;
  }

  /**
   * 更新支付状态
   */
  public async updatePaymentStatus(
    paymentId: string,
    newStatus: PaymentStatus,
    data?: Record<string, any>
  ): Promise<PaymentState> {
    const existingPayment = await this.storage.getPayment(paymentId);
    if (!existingPayment) {
      throw new Error(`支付记录不存在: ${paymentId}`);
    }

    const oldStatus = existingPayment.status;

    // 使用状态机转换状态
    const updatedState = this.stateMachine.transition(existingPayment, newStatus, data);

    // 保存更新
    await this.storage.savePayment(updatedState);

    // 触发状态变更事件
    const event = this.eventSystem.emitStatusChange(paymentId, oldStatus, newStatus, data);

    // 实时广播
    this.realtimeUpdater.broadcastStatusUpdate(event);

    return updatedState;
  }

  /**
   * 处理交易检测
   */
  public async handleTransactionDetected(
    paymentId: string,
    transactionHash: string,
    blockNumber: number,
    data?: Record<string, any>
  ): Promise<void> {
    // 触发交易检测事件
    const event = this.eventSystem.emitTransactionDetected(
      paymentId,
      transactionHash,
      blockNumber,
      data
    );

    // 更新支付状态
    await this.updatePaymentStatus(paymentId, PaymentStatus.INITIATED, {
      transactionHash,
      blockNumber,
      ...data
    });
  }

  /**
   * 处理确认接收
   */
  public async handleConfirmationReceived(
    paymentId: string,
    confirmations: number,
    data?: Record<string, any>
  ): Promise<void> {
    const payment = await this.storage.getPayment(paymentId);
    if (!payment) {
      throw new Error(`支付记录不存在: ${paymentId}`);
    }

    // 触发确认接收事件
    const event = this.eventSystem.emitConfirmationReceived(
      paymentId,
      confirmations,
      payment.requiredConfirmations,
      data
    );

    // 更新确认数
    const updates = {
      confirmations,
      ...data
    };

    let newStatus = payment.status;
    
    // 基于确认数自动状态转换
    if (confirmations >= payment.requiredConfirmations && 
        payment.status === PaymentStatus.CONFIRMED) {
      newStatus = PaymentStatus.COMPLETED;
    } else if (confirmations > 0 && 
               [PaymentStatus.PENDING, PaymentStatus.INITIATED].includes(payment.status)) {
      newStatus = PaymentStatus.PROCESSING;
    } else if (confirmations >= Math.ceil(payment.requiredConfirmations * 0.5) && 
               payment.status === PaymentStatus.PROCESSING) {
      newStatus = PaymentStatus.CONFIRMED;
    }

    await this.updatePaymentStatus(paymentId, newStatus, updates);
  }

  /**
   * 处理错误
   */
  public async handleError(
    paymentId: string,
    error: string,
    data?: Record<string, any>
  ): Promise<void> {
    // 触发错误事件
    const event = this.eventSystem.emitError(paymentId, error, data);

    // 更新支付状态为失败
    await this.updatePaymentStatus(paymentId, PaymentStatus.FAILED, {
      error,
      ...data
    });
  }

  /**
   * 处理超时
   */
  public async handleTimeout(
    paymentId: string,
    timeoutDuration: number,
    data?: Record<string, any>
  ): Promise<void> {
    // 触发超时事件
    const event = this.eventSystem.emitTimeout(paymentId, timeoutDuration, data);

    // 更新支付状态为超时
    await this.updatePaymentStatus(paymentId, PaymentStatus.TIMEOUT, {
      timeoutDuration,
      ...data
    });
  }

  /**
   * 处理退款
   */
  public async handleRefund(
    paymentId: string,
    refundTransactionHash: string,
    data?: Record<string, any>
  ): Promise<void> {
    // 触发退款事件
    const event = this.eventSystem.emitRefundProcessed(
      paymentId,
      refundTransactionHash,
      data
    );

    // 更新支付状态为已退款
    await this.updatePaymentStatus(paymentId, PaymentStatus.REFUNDED, {
      refundTransactionHash,
      ...data
    });
  }

  /**
   * 获取支付状态
   */
  public async getPaymentStatus(paymentId: string): Promise<PaymentState | null> {
    return await this.storage.getPayment(paymentId);
  }

  /**
   * 查询支付列表
   */
  public async queryPayments(filter: any, options?: any): Promise<any> {
    return await this.storage.queryPayments(filter, options);
  }

  /**
   * 获取系统指标
   */
  public async getSystemMetrics(): Promise<PaymentMetrics> {
    const payments = await this.storage.getAllPayments();
    return this.calculateMetrics(payments);
  }

  /**
   * 获取事件历史
   */
  public getPaymentEvents(paymentId: string): StatusChangeEvent[] {
    return this.eventSystem.getPaymentEvents(paymentId);
  }

  /**
   * 处理状态变更
   */
  private async handleStatusChange(event: StatusChangeEvent): Promise<void> {
    const payment = await this.storage.getPayment(event.paymentId);
    if (!payment) return;

    // 检查是否需要自动转换
    const autoTransitions = this.stateMachine.autoTransition(payment);
    if (autoTransitions) {
      await this.updatePaymentStatus(
        event.paymentId,
        autoTransitions.status,
        autoTransitions.metadata
      );
    }

    // 记录状态变更日志
    console.log(`支付 ${event.paymentId} 状态变更: ${event.fromStatus} -> ${event.toStatus}`);
  }

  /**
   * 启动系统监控
   */
  private startMonitoring(): void {
    this.monitoringTimer = setInterval(async () => {
      try {
        await this.performSystemCheck();
      } catch (error) {
        console.error('系统监控检查失败:', error);
      }
    }, this.config.monitoring!.interval);
  }

  /**
   * 执行系统检查
   */
  private async performSystemCheck(): Promise<void> {
    const metrics = await this.getSystemMetrics();
    
    // 检查异常情况
    if (metrics.pendingPayments > 1000) {
      console.warn(`待处理支付数量过多: ${metrics.pendingPayments}`);
    }

    if (metrics.failedPayments / metrics.totalPayments > 0.1) {
      console.warn(`失败率过高: ${(metrics.failedPayments / metrics.totalPayments * 100).toFixed(2)}%`);
    }

    // 清理过期事件
    const cleanedCount = this.eventSystem.cleanupEvents(7);
    if (cleanedCount > 0) {
      console.log(`清理了 ${cleanedCount} 个过期事件`);
    }

    // 广播指标更新
    this.realtimeUpdater.broadcastMetricsUpdate(metrics);
  }

  private calculateMetrics(payments: PaymentState[]): PaymentMetrics {
    const totalPayments = payments.length;
    const successfulPayments = payments.filter(p => p.status === PaymentStatus.COMPLETED).length;
    const failedPayments = payments.filter(p => p.status === PaymentStatus.FAILED).length;
    const pendingPayments = payments.filter(p => 
      [PaymentStatus.PENDING, PaymentStatus.INITIATED, PaymentStatus.PROCESSING, PaymentStatus.CONFIRMED].includes(p.status)
    ).length;

    // 计算平均确认时间
    const completedPayments = payments.filter(p => p.status === PaymentStatus.COMPLETED);
    const averageConfirmationTime = completedPayments.length > 0
      ? completedPayments.reduce((sum, p) => {
          const duration = new Date(p.updatedAt).getTime() - new Date(p.createdAt).getTime();
          return sum + duration;
        }, 0) / completedPayments.length
      : 0;

    // 状态分布
    const statusDistribution = this.stateMachine.getStatusStatistics(payments);

    // 最近活动
    const recentActivity = this.eventSystem.getPaymentEvents('')
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);

    return {
      totalPayments,
      successfulPayments,
      failedPayments,
      pendingPayments,
      averageConfirmationTime,
      statusDistribution,
      recentActivity
    };
  }

  /**
   * 获取系统状态
   */
  public getSystemStatus(): {
    isRunning: boolean;
    uptime: number;
    components: {
      storage: string;
      api: string;
      realtime: string;
      eventSystem: string;
    };
    stats: {
      totalPayments: number;
      activeConnections: number;
      totalEvents: number;
    };
  } {
    const connectionStats = this.realtimeUpdater.getConnectionStats();

    return {
      isRunning: this.isRunning,
      uptime: process.uptime(),
      components: {
        storage: this.config.storage.type,
        api: `http://${this.config.api.host}:${this.config.api.port}`,
        realtime: `ws://${this.config.realtime.host}:${this.config.realtime.port}${this.config.realtime.path}`,
        eventSystem: 'active'
      },
      stats: {
        totalPayments: 0, // 这里应该从存储获取
        activeConnections: connectionStats.activeConnections,
        totalEvents: this.eventSystem.getTotalEvents()
      }
    };
  }
}
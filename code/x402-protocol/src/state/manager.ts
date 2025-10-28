/**
 * X402状态管理器
 * 负责支付状态的管理和追踪
 */

import {
  X402Context,
  X402PaymentOffer,
  X402DelayedPayment,
  PaymentStatus
} from '../types';
import { X402Logger } from '../utils/logger';

export interface PaymentState {
  requestId: string;
  status: PaymentStatus;
  stage: 'initial' | 'offered' | 'processing' | 'completed' | 'failed' | 'expired' | 'cancelled';
  retryCount: number;
  lastError?: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}

export interface StateUpdate {
  stage?: string;
  retryCount?: number;
  lastError?: string;
  metadata?: Record<string, any>;
  status?: PaymentStatus;
}

export class X402StateManager {
  private logger: X402Logger;
  private states: Map<string, PaymentState>;
  private delayedPayments: Map<string, X402DelayedPayment>;
  private stateHistory: Map<string, PaymentState[]>;
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    this.logger = new X402Logger('X402StateManager');
    this.states = new Map();
    this.delayedPayments = new Map();
    this.stateHistory = new Map();
    
    // 启动定期清理任务
    this.startCleanupTask();
  }

  /**
   * 创建新的支付状态
   */
  async createState(context: X402Context, offer?: X402PaymentOffer): Promise<PaymentState> {
    const state: PaymentState = {
      requestId: context.requestId,
      status: PaymentStatus.PENDING,
      stage: 'initial',
      retryCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      metadata: {
        clientInfo: context.clientInfo,
        userId: context.userId,
        ...(offer && { offer })
      }
    };

    // 设置过期时间
    if (offer?.expiresAt) {
      state.expiresAt = offer.expiresAt;
    } else {
      // 默认30分钟过期
      state.expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    }

    this.states.set(context.requestId, state);
    this.stateHistory.set(context.requestId, [state]);

    this.logger.info('创建支付状态', {
      requestId: context.requestId,
      stage: state.stage,
      expiresAt: state.expiresAt
    });

    return state;
  }

  /**
   * 更新支付状态
   */
  async updateState(requestId: string, update: StateUpdate): Promise<PaymentState | null> {
    const state = this.states.get(requestId);
    if (!state) {
      this.logger.warn('尝试更新不存在的状态', { requestId });
      return null;
    }

    // 创建状态副本
    const updatedState: PaymentState = {
      ...state,
      ...update,
      updatedAt: new Date().toISOString()
    };

    // 更新状态
    this.states.set(requestId, updatedState);

    // 添加到历史记录
    const history = this.stateHistory.get(requestId) || [];
    history.push(updatedState);
    this.stateHistory.set(requestId, history);

    this.logger.info('更新支付状态', {
      requestId,
      oldStage: state.stage,
      newStage: updatedState.stage,
      retryCount: updatedState.retryCount
    });

    return updatedState;
  }

  /**
   * 获取支付状态
   */
  async getState(requestId: string): Promise<PaymentState | null> {
    return this.states.get(requestId) || null;
  }

  /**
   * 获取所有状态
   */
  async getAllStates(): Promise<PaymentState[]> {
    return Array.from(this.states.values());
  }

  /**
   * 获取过期状态
   */
  async getExpiredStates(): Promise<PaymentState[]> {
    const now = Date.now();
    const expired: PaymentState[] = [];

    for (const [requestId, state] of this.states.entries()) {
      if (state.expiresAt && new Date(state.expiresAt).getTime() < now) {
        if (state.status === PaymentStatus.PENDING) {
          expired.push(state);
        }
      }
    }

    return expired;
  }

  /**
   * 获取状态历史
   */
  async getStateHistory(requestId: string): Promise<PaymentState[]> {
    return this.stateHistory.get(requestId) || [];
  }

  /**
   * 存储延迟支付
   */
  async storeDelayedPayment(
    commitmentId: string,
    payment: X402DelayedPayment
  ): Promise<void> {
    this.delayedPayments.set(commitmentId, payment);

    this.logger.info('存储延迟支付', {
      commitmentId,
      status: payment.status,
      payer: payment.paymentCommitment.payer
    });
  }

  /**
   * 获取延迟支付
   */
  async getDelayedPayment(commitmentId: string): Promise<X402DelayedPayment | null> {
    return this.delayedPayments.get(commitmentId) || null;
  }

  /**
   * 更新延迟支付
   */
  async updateDelayedPayment(
    commitmentId: string,
    update: Partial<X402DelayedPayment>
  ): Promise<X402DelayedPayment | null> {
    const payment = this.delayedPayments.get(commitmentId);
    if (!payment) {
      this.logger.warn('尝试更新不存在的延迟支付', { commitmentId });
      return null;
    }

    const updatedPayment = { ...payment, ...update };
    this.delayedPayments.set(commitmentId, updatedPayment);

    this.logger.info('更新延迟支付', {
      commitmentId,
      oldStatus: payment.status,
      newStatus: updatedPayment.status
    });

    return updatedPayment;
  }

  /**
   * 获取所有延迟支付
   */
  async getAllDelayedPayments(): Promise<X402DelayedPayment[]> {
    return Array.from(this.delayedPayments.values());
  }

  /**
   * 获取待结算的延迟支付
   */
  async getPendingDelayedPayments(): Promise<X402DelayedPayment[]> {
    const now = Date.now();
    const pending: X402DelayedPayment[] = [];

    for (const payment of this.delayedPayments.values()) {
      if (payment.status === 'active') {
        const nextSettlement = new Date(payment.settlementCycle.nextSettlement).getTime();
        if (now >= nextSettlement) {
          pending.push(payment);
        }
      }
    }

    return pending;
  }

  /**
   * 删除状态
   */
  async deleteState(requestId: string): Promise<boolean> {
    const deleted = this.states.delete(requestId);
    if (deleted) {
      this.stateHistory.delete(requestId);
      this.logger.info('删除支付状态', { requestId });
    }
    return deleted;
  }

  /**
   * 清理过期状态
   */
  async cleanupExpiredStates(): Promise<number> {
    const expiredStates = await this.getExpiredStates();
    let cleanedCount = 0;

    for (const state of expiredStates) {
      await this.updateState(state.requestId, {
        stage: 'expired',
        status: PaymentStatus.EXPIRED,
        lastError: '支付超时过期'
      });
      cleanedCount++;
    }

    this.logger.info('清理过期状态完成', { cleanedCount });
    return cleanedCount;
  }

  /**
   * 清理过期的延迟支付
   */
  async cleanupExpiredDelayedPayments(): Promise<number> {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [commitmentId, payment] of this.delayedPayments.entries()) {
      const nextSettlement = new Date(payment.settlementCycle.nextSettlement).getTime();
      
      // 如果过期时间超过30天，则清理
      if (now - nextSettlement > 30 * 24 * 60 * 60 * 1000) {
        this.delayedPayments.delete(commitmentId);
        cleanedCount++;
      }
    }

    this.logger.info('清理过期延迟支付完成', { cleanedCount });
    return cleanedCount;
  }

  /**
   * 获取统计信息
   */
  async getStatistics(): Promise<{
    totalStates: number;
    pendingStates: number;
    completedStates: number;
    failedStates: number;
    expiredStates: number;
    totalDelayedPayments: number;
    activeDelayedPayments: number;
    pendingDelayedPayments: number;
  }> {
    const states = Array.from(this.states.values());
    const delayedPayments = Array.from(this.delayedPayments.values());

    return {
      totalStates: states.length,
      pendingStates: states.filter(s => s.status === PaymentStatus.PENDING).length,
      completedStates: states.filter(s => s.status === PaymentStatus.CONFIRMED).length,
      failedStates: states.filter(s => s.status === PaymentStatus.FAILED).length,
      expiredStates: states.filter(s => s.status === PaymentStatus.EXPIRED).length,
      totalDelayedPayments: delayedPayments.length,
      activeDelayedPayments: delayedPayments.filter(p => p.status === 'active').length,
      pendingDelayedPayments: (await this.getPendingDelayedPayments()).length
    };
  }

  /**
   * 搜索状态
   */
  async searchStates(filters: {
    status?: PaymentStatus;
    stage?: string;
    userId?: string;
    createdAfter?: string;
    createdBefore?: string;
  }): Promise<PaymentState[]> {
    let states = Array.from(this.states.values());

    if (filters.status) {
      states = states.filter(s => s.status === filters.status);
    }

    if (filters.stage) {
      states = states.filter(s => s.stage === filters.stage);
    }

    if (filters.userId) {
      states = states.filter(s => s.metadata?.userId === filters.userId);
    }

    if (filters.createdAfter) {
      const after = new Date(filters.createdAfter).getTime();
      states = states.filter(s => new Date(s.createdAt).getTime() >= after);
    }

    if (filters.createdBefore) {
      const before = new Date(filters.createdBefore).getTime();
      states = states.filter(s => new Date(s.createdAt).getTime() <= before);
    }

    return states;
  }

  /**
   * 导出状态数据
   */
  async exportStates(): Promise<{
    states: PaymentState[];
    delayedPayments: X402DelayedPayment[];
    exportTime: string;
  }> {
    return {
      states: Array.from(this.states.values()),
      delayedPayments: Array.from(this.delayedPayments.values()),
      exportTime: new Date().toISOString()
    };
  }

  /**
   * 导入状态数据
   */
  async importStates(data: {
    states: PaymentState[];
    delayedPayments: X402DelayedPayment[];
  }): Promise<void> {
    // 清除现有数据
    this.states.clear();
    this.delayedPayments.clear();
    this.stateHistory.clear();

    // 导入数据
    for (const state of data.states) {
      this.states.set(state.requestId, state);
      this.stateHistory.set(state.requestId, [state]);
    }

    for (const payment of data.delayedPayments) {
      this.delayedPayments.set(payment.commitmentId, payment);
    }

    this.logger.info('状态数据导入完成', {
      statesCount: data.states.length,
      delayedPaymentsCount: data.delayedPayments.length
    });
  }

  /**
   * 启动清理任务
   */
  private startCleanupTask(): void {
    // 每5分钟清理一次过期状态
    this.cleanupInterval = setInterval(async () => {
      try {
        await this.cleanupExpiredStates();
        await this.cleanupExpiredDelayedPayments();
      } catch (error) {
        this.logger.error('清理任务执行失败', {
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }, 5 * 60 * 1000);
  }

  /**
   * 停止清理任务
   */
  stopCleanupTask(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.logger.info('清理任务已停止');
    }
  }

  /**
   * 重置管理器
   */
  async reset(): Promise<void> {
    this.states.clear();
    this.delayedPayments.clear();
    this.stateHistory.clear();
    
    this.logger.info('状态管理器已重置');
  }
}
/**
 * X402支付状态机
 * 管理支付状态转换逻辑
 */

import { PaymentStatus, PaymentState, StateMachineConfig } from './types.js';

export class PaymentStateMachine {
  private config: StateMachineConfig;
  private validTransitions: Map<PaymentStatus, PaymentStatus[]>;

  constructor(config: StateMachineConfig = {}) {
    this.config = {
      timeoutMs: 300000, // 5分钟超时
      maxRetries: 3,
      autoTransition: true,
      validationRules: this.getDefaultValidationRules(),
      ...config
    };

    this.validTransitions = new Map();
    this.initializeTransitions();
  }

  private getDefaultValidationRules(): Record<PaymentStatus, PaymentStatus[]> {
    return {
      [PaymentStatus.PENDING]: [
        PaymentStatus.INITIATED,
        PaymentStatus.CANCELLED,
        PaymentStatus.TIMEOUT
      ],
      [PaymentStatus.INITIATED]: [
        PaymentStatus.PROCESSING,
        PaymentStatus.FAILED,
        PaymentStatus.CANCELLED,
        PaymentStatus.TIMEOUT
      ],
      [PaymentStatus.PROCESSING]: [
        PaymentStatus.CONFIRMED,
        PaymentStatus.FAILED,
        PaymentStatus.TIMEOUT
      ],
      [PaymentStatus.CONFIRMED]: [
        PaymentStatus.COMPLETED,
        PaymentStatus.FAILED,
        PaymentStatus.TIMEOUT
      ],
      [PaymentStatus.COMPLETED]: [
        PaymentStatus.REFUNDED
      ],
      [PaymentStatus.FAILED]: [
        PaymentStatus.REFUNDED
      ],
      [PaymentStatus.CANCELLED]: [
        PaymentStatus.REFUNDED
      ],
      [PaymentStatus.TIMEOUT]: [
        PaymentStatus.REFUNDED
      ],
      [PaymentStatus.REFUNDED]: []
    };
  }

  private initializeTransitions(): void {
    for (const [fromStatus, toStatuses] of Object.entries(this.config.validationRules!)) {
      this.validTransitions.set(fromStatus as PaymentStatus, toStatuses);
    }
  }

  /**
   * 验证状态转换是否有效
   */
  public canTransition(fromStatus: PaymentStatus, toStatus: PaymentStatus): boolean {
    const validToStatuses = this.validTransitions.get(fromStatus);
    return validToStatuses?.includes(toStatus) || false;
  }

  /**
   * 执行状态转换
   */
  public transition(
    state: PaymentState,
    toStatus: PaymentStatus,
    metadata?: Record<string, any>
  ): PaymentState {
    if (!this.canTransition(state.status, toStatus)) {
      throw new Error(
        `无效的状态转换: ${state.status} -> ${toStatus}`
      );
    }

    const newState: PaymentState = {
      ...state,
      status: toStatus,
      updatedAt: new Date(),
      metadata: {
        ...state.metadata,
        ...metadata
      }
    };

    return newState;
  }

  /**
   * 获取下一个可能的状态
   */
  public getNextValidStates(currentStatus: PaymentStatus): PaymentStatus[] {
    return this.validTransitions.get(currentStatus) || [];
  }

  /**
   * 检查状态是否处于最终状态
   */
  public isFinalStatus(status: PaymentStatus): boolean {
    const finalStatuses = [
      PaymentStatus.COMPLETED,
      PaymentStatus.FAILED,
      PaymentStatus.CANCELLED,
      PaymentStatus.TIMEOUT,
      PaymentStatus.REFUNDED
    ];
    return finalStatuses.includes(status);
  }

  /**
   * 检查状态是否可重试
   */
  public isRetryable(status: PaymentStatus): boolean {
    const retryableStatuses = [
      PaymentStatus.FAILED,
      PaymentStatus.TIMEOUT
    ];
    return retryableStatuses.includes(status);
  }

  /**
   * 获取状态优先级（用于排序）
   */
  public getStatusPriority(status: PaymentStatus): number {
    const priorities: Record<PaymentStatus, number> = {
      [PaymentStatus.PENDING]: 0,
      [PaymentStatus.INITIATED]: 1,
      [PaymentStatus.PROCESSING]: 2,
      [PaymentStatus.CONFIRMED]: 3,
      [PaymentStatus.COMPLETED]: 4,
      [PaymentStatus.FAILED]: 5,
      [PaymentStatus.CANCELLED]: 6,
      [PaymentStatus.TIMEOUT]: 7,
      [PaymentStatus.REFUNDED]: 8
    };
    return priorities[status] || 0;
  }

  /**
   * 获取状态描述
   */
  public getStatusDescription(status: PaymentStatus): string {
    const descriptions: Record<PaymentStatus, string> = {
      [PaymentStatus.PENDING]: '待处理',
      [PaymentStatus.INITIATED]: '已发起',
      [PaymentStatus.PROCESSING]: '处理中',
      [PaymentStatus.CONFIRMED]: '已确认',
      [PaymentStatus.COMPLETED]: '已完成',
      [PaymentStatus.FAILED]: '失败',
      [PaymentStatus.CANCELLED]: '已取消',
      [PaymentStatus.TIMEOUT]: '超时',
      [PaymentStatus.REFUNDED]: '已退款'
    };
    return descriptions[status] || '未知状态';
  }

  /**
   * 自动状态转换（基于时间或确认数）
   */
  public autoTransition(state: PaymentState): PaymentState | null {
    if (!this.config.autoTransition) {
      return null;
    }

    const now = new Date();
    const createdAt = new Date(state.createdAt);
    const timeElapsed = now.getTime() - createdAt.getTime();

    // 检查超时
    if (timeElapsed > this.config.timeoutMs! && 
        !this.isFinalStatus(state.status)) {
      return this.transition(state, PaymentStatus.TIMEOUT, {
        reason: 'timeout',
        timeoutDuration: timeElapsed
      });
    }

    // 基于确认数的自动转换
    if (state.status === PaymentStatus.CONFIRMED && 
        state.confirmations >= state.requiredConfirmations) {
      return this.transition(state, PaymentStatus.COMPLETED, {
        reason: 'sufficient_confirmations',
        finalConfirmationCount: state.confirmations
      });
    }

    return null;
  }

  /**
   * 验证状态对象
   */
  public validateState(state: PaymentState): boolean {
    if (!state.paymentId || !state.amount || !state.currency || !state.recipient) {
      return false;
    }

    if (!Object.values(PaymentStatus).includes(state.status)) {
      return false;
    }

    if (state.confirmations < 0 || state.requiredConfirmations < 0) {
      return false;
    }

    if (state.confirmations > state.requiredConfirmations) {
      return false;
    }

    return true;
  }

  /**
   * 获取状态统计信息
   */
  public getStatusStatistics(states: PaymentState[]): Record<PaymentStatus, number> {
    const stats: Record<PaymentStatus, number> = {} as Record<PaymentStatus, number>;
    
    Object.values(PaymentStatus).forEach(status => {
      stats[status] = 0;
    });

    states.forEach(state => {
      stats[state.status]++;
    });

    return stats;
  }
}
/**
 * X402协议核心处理器
 * 实现支付流程的核心逻辑
 */

import {
  X402PaymentRequest,
  X402PaymentResponse,
  X402PaymentOffer,
  X402Config,
  X402Context,
  X402ValidationResult,
  X402FacilitatorResponse,
  X402DelayedPayment,
  X402ErrorType,
  PaymentStatus,
  AuthorizationType
} from '../types';
import { X402Validator } from '../security/validator';
import { X402Facilitator } from '../core/facilitator';
import { X402StateManager } from '../state/manager';
import { X402SecurityManager } from '../security/manager';
import { X402Logger } from '../utils/logger';

export class X402Processor {
  private config: X402Config;
  private validator: X402Validator;
  private facilitator: X402Facilitator;
  private stateManager: X402StateManager;
  private securityManager: X402SecurityManager;
  private logger: X402Logger;

  constructor(config: X402Config) {
    this.config = config;
    this.validator = new X402Validator(config);
    this.facilitator = new X402Facilitator(config);
    this.stateManager = new X402StateManager();
    this.securityManager = new X402SecurityManager(config);
    this.logger = new X402Logger('X402Processor');
  }

  /**
   * 处理支付请求
   */
  async processPayment(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402PaymentResponse> {
    try {
      this.logger.info('开始处理支付请求', { requestId: context.requestId });

      // 更新状态为处理中
      await this.stateManager.updateState(context.requestId, {
        stage: 'processing',
        retryCount: context.state.retryCount + 1
      });

      // 验证支付请求
      const validation = await this.validator.validatePaymentRequest(request, context);
      if (!validation.valid) {
        throw new Error(`支付验证失败: ${validation.errors.join(', ')}`);
      }

      // 检查防重放机制
      const replayCheck = await this.securityManager.checkReplayProtection(request, context);
      if (!replayCheck.valid) {
        throw new Error(`防重放检查失败: ${replayCheck.errors.join(', ')}`);
      }

      // 调用促进器验证并结算
      const facilitatorResponse = await this.facilitator.verifyAndSettle(request, context);

      if (!facilitatorResponse.verification.valid) {
        throw new Error(`促进器验证失败: ${facilitatorResponse.error}`);
      }

      // 更新状态为完成
      await this.stateManager.updateState(context.requestId, {
        stage: 'completed',
        lastError: undefined
      });

      // 记录成功日志
      this.logger.info('支付处理成功', {
        requestId: context.requestId,
        transactionHash: facilitatorResponse.settlement?.transactionHash
      });

      return {
        status: PaymentStatus.CONFIRMED,
        transactionHash: facilitatorResponse.settlement?.transactionHash,
        verificationSummary: `验证通过，交易确认数: ${facilitatorResponse.settlement?.confirmations}`,
        settlement: facilitatorResponse.settlement ? {
          amount: request.amount,
          asset: request.asset,
          network: request.network,
          timestamp: new Date().toISOString()
        } : undefined,
        metadata: {
          requestId: context.requestId,
          processingTime: Date.now() - context.clientInfo.timestamp
        }
      };

    } catch (error) {
      this.logger.error('支付处理失败', {
        requestId: context.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      // 更新状态为失败
      await this.stateManager.updateState(context.requestId, {
        stage: 'failed',
        lastError: error instanceof Error ? error.message : String(error)
      });

      return {
        status: PaymentStatus.FAILED,
        error: error instanceof Error ? error.message : String(error),
        verificationSummary: '支付验证失败',
        metadata: {
          requestId: context.requestId,
          errorType: this.getErrorType(error)
        }
      };
    }
  }

  /**
   * 生成支付要约
   */
  async generatePaymentOffer(
    context: X402Context,
    amount: string,
    description?: string
  ): Promise<X402PaymentOffer> {
    const offer: X402PaymentOffer = {
      amount,
      asset: this.config.defaultAsset,
      network: this.config.defaultNetwork,
      payee: this.config.payeeAddress,
      currency: 'USD', // 默认计价货币
      description,
      expiresAt: new Date(Date.now() + this.config.paymentTimeout).toISOString(),
      minConfirmations: 1,
      metadata: {
        requestId: context.requestId,
        timestamp: new Date().toISOString(),
        clientInfo: context.clientInfo
      }
    };

    this.logger.info('生成支付要约', {
      requestId: context.requestId,
      amount,
      asset: offer.asset,
      network: offer.network
    });

    return offer;
  }

  /**
   * 处理延迟支付承诺
   */
  async processDelayedPayment(
    commitment: X402DelayedPayment,
    context: X402Context
  ): Promise<X402PaymentResponse> {
    try {
      this.logger.info('处理延迟支付承诺', {
        requestId: context.requestId,
        commitmentId: commitment.commitmentId
      });

      // 验证承诺签名
      const signatureValid = await this.securityManager.verifyDelayedPaymentSignature(
        commitment,
        context
      );

      if (!signatureValid) {
        throw new Error('延迟支付承诺签名验证失败');
      }

      // 存储承诺信息
      await this.stateManager.storeDelayedPayment(commitment.commitmentId, commitment);

      return {
        status: PaymentStatus.CONFIRMED,
        verificationSummary: '延迟支付承诺已确认',
        metadata: {
          requestId: context.requestId,
          commitmentId: commitment.commitmentId,
          settlementCycle: commitment.settlementCycle
        }
      };

    } catch (error) {
      this.logger.error('延迟支付承诺处理失败', {
        requestId: context.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      return {
        status: PaymentStatus.FAILED,
        error: error instanceof Error ? error.message : String(error),
        verificationSummary: '延迟支付承诺验证失败'
      };
    }
  }

  /**
   * 批量结算延迟支付
   */
  async settleDelayedPayments(
    commitmentIds: string[],
    context: X402Context
  ): Promise<X402FacilitatorResponse[]> {
    const results: X402FacilitatorResponse[] = [];

    for (const commitmentId of commitmentIds) {
      try {
        const commitment = await this.stateManager.getDelayedPayment(commitmentId);
        if (!commitment) {
          throw new Error(`承诺不存在: ${commitmentId}`);
        }

        if (commitment.status !== 'active') {
          throw new Error(`承诺状态无效: ${commitment.status}`);
        }

        // 执行结算
        const settlement = await this.facilitator.settleDelayedPayment(commitment, context);

        // 更新承诺状态
        await this.stateManager.updateDelayedPayment(commitmentId, {
          status: 'settled'
        });

        results.push({
          verification: {
            valid: true,
            signature: commitment.clientSignature,
            authorization: commitment.paymentCommitment,
            timestamp: new Date().toISOString()
          },
          settlement
        });

      } catch (error) {
        results.push({
          verification: {
            valid: false,
            signature: '',
            authorization: null,
            timestamp: new Date().toISOString()
          },
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }

    return results;
  }

  /**
   * 获取支付状态
   */
  async getPaymentStatus(requestId: string): Promise<{
    status: PaymentStatus;
    stage: string;
    lastError?: string;
    metadata?: Record<string, any>;
  }> {
    const state = await this.stateManager.getState(requestId);
    return {
      status: state.status as PaymentStatus,
      stage: state.stage,
      lastError: state.lastError,
      metadata: state.metadata
    };
  }

  /**
   * 取消支付
   */
  async cancelPayment(requestId: string, reason?: string): Promise<boolean> {
    try {
      await this.stateManager.updateState(requestId, {
        stage: 'cancelled',
        lastError: reason || '用户取消'
      });

      this.logger.info('支付已取消', { requestId, reason });
      return true;
    } catch (error) {
      this.logger.error('取消支付失败', { requestId, error });
      return false;
    }
  }

  /**
   * 清理过期状态
   */
  async cleanupExpiredStates(): Promise<void> {
    const expiredStates = await this.stateManager.getExpiredStates();
    
    for (const state of expiredStates) {
      await this.stateManager.updateState(state.requestId, {
        stage: 'expired',
        lastError: '支付超时过期'
      });
    }

    this.logger.info('清理过期状态完成', { count: expiredStates.length });
  }

  /**
   * 获取错误类型
   */
  private getErrorType(error: any): X402ErrorType {
    const message = error instanceof Error ? error.message : String(error);
    
    if (message.includes('签名')) return X402ErrorType.INVALID_SIGNATURE;
    if (message.includes('余额')) return X402ErrorType.INSUFFICIENT_BALANCE;
    if (message.includes('过期')) return X402ErrorType.AUTHORIZATION_EXPIRED;
    if (message.includes('尚未生效')) return X402ErrorType.AUTHORIZATION_NOT_YET_VALID;
    if (message.includes('nonce')) return X402ErrorType.INVALID_NONCE;
    if (message.includes('链ID')) return X402ErrorType.CHAIN_ID_MISMATCH;
    if (message.includes('超时')) return X402ErrorType.PAYMENT_TIMEOUT;
    if (message.includes('促进器')) return X402ErrorType.FACILITATOR_ERROR;
    if (message.includes('网络')) return X402ErrorType.NETWORK_ERROR;
    
    return X402ErrorType.INVALID_REQUEST;
  }

  /**
   * 获取配置
   */
  getConfig(): X402Config {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<X402Config>): void {
    this.config = { ...this.config, ...newConfig };
    this.logger.info('配置已更新', newConfig);
  }
}
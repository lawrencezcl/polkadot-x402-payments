/**
 * X402促进器（Facilitator）
 * 负责支付验证和链上结算
 */

import {
  X402PaymentRequest,
  X402FacilitatorResponse,
  X402DelayedPayment,
  X402Context,
  X402Config,
  AuthorizationType
} from '../types';
import { X402Logger } from '../utils/logger';
import { X402NetworkAdapter } from './network-adapter';

export class X402Facilitator {
  private config: X402Config;
  private networkAdapter: X402NetworkAdapter;
  private logger: X402Logger;
  private endpoints: string[];

  constructor(config: X402Config) {
    this.config = config;
    this.networkAdapter = new X402NetworkAdapter();
    this.logger = new X402Logger('X402Facilitator');
    this.endpoints = config.facilitatorEndpoints;
  }

  /**
   * 验证并结算支付
   */
  async verifyAndSettle(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402FacilitatorResponse> {
    this.logger.info('开始验证并结算支付', {
      requestId: context.requestId,
      scheme: request.scheme,
      network: request.network
    });

    try {
      // 根据授权方案选择验证策略
      switch (request.scheme) {
        case AuthorizationType.TRANSFER_WITH_AUTHORIZATION:
          return await this.verifyTransferWithAuthorization(request, context);
        case AuthorizationType.PERMIT:
          return await this.verifyPermit(request, context);
        case AuthorizationType.EXACT:
          return await this.verifyExact(request, context);
        default:
          throw new Error(`不支持的授权方案: ${request.scheme}`);
      }
    } catch (error) {
      this.logger.error('验证并结算失败', {
        requestId: context.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      return {
        verification: {
          valid: false,
          signature: request.signature,
          authorization: null,
          timestamp: new Date().toISOString()
        },
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * 验证TransferWithAuthorization（EIP-3009）
   */
  private async verifyTransferWithAuthorization(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402FacilitatorResponse> {
    this.logger.debug('验证TransferWithAuthorization', { requestId: context.requestId });

    // 验证授权参数
    this.validateAuthorizationParams(request);

    // 验证签名
    const signatureValid = await this.verifyEIP712Signature(request, context);
    if (!signatureValid) {
      throw new Error('TransferWithAuthorization签名验证失败');
    }

    // 验证时间窗口
    this.validateTimeWindow(request);

    // 验证nonce唯一性
    await this.validateNonce(request, context);

    // 执行链上转账
    const transaction = await this.executeTransferWithAuthorization(request, context);

    return {
      verification: {
        valid: true,
        signature: request.signature,
        authorization: {
          type: 'transferWithAuthorization',
          payer: request.payer,
          payee: request.payee,
          amount: request.amount,
          validAfter: request.validAfter,
          validBefore: request.validBefore,
          nonce: request.nonce
        },
        timestamp: new Date().toISOString()
      },
      settlement: {
        transactionHash: transaction.hash,
        blockNumber: transaction.blockNumber,
        confirmations: transaction.confirmations,
        status: transaction.confirmations >= 1 ? 'confirmed' : 'pending'
      }
    };
  }

  /**
   * 验证Permit（EIP-2612）
   */
  private async verifyPermit(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402FacilitatorResponse> {
    this.logger.debug('验证Permit', { requestId: context.requestId });

    // 验证授权参数
    this.validateAuthorizationParams(request);

    // 验证permit签名
    const signatureValid = await this.verifyPermitSignature(request, context);
    if (!signatureValid) {
      throw new Error('Permit签名验证失败');
    }

    // 验证时间窗口
    this.validateTimeWindow(request);

    // 执行permit转移
    const transaction = await this.executePermitTransfer(request, context);

    return {
      verification: {
        valid: true,
        signature: request.signature,
        authorization: {
          type: 'permit',
          owner: request.payer,
          spender: request.payee,
          value: request.amount,
          deadline: request.validBefore,
          nonce: request.nonce
        },
        timestamp: new Date().toISOString()
      },
      settlement: {
        transactionHash: transaction.hash,
        blockNumber: transaction.blockNumber,
        confirmations: transaction.confirmations,
        status: transaction.confirmations >= 1 ? 'confirmed' : 'pending'
      }
    };
  }

  /**
   * 验证Exact（SVM/Solana）
   */
  private async verifyExact(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402FacilitatorResponse> {
    this.logger.debug('验证Exact', { requestId: context.requestId });

    // SVM特定的验证逻辑
    const signatureValid = await this.verifySolanaSignature(request, context);
    if (!signatureValid) {
      throw new Error('Solana签名验证失败');
    }

    // 执行Solana转账
    const transaction = await this.executeSolanaTransfer(request, context);

    return {
      verification: {
        valid: true,
        signature: request.signature,
        authorization: {
          type: 'exact',
          from: request.payer,
          to: request.payee,
          amount: request.amount,
          memo: request.metadata?.memo
        },
        timestamp: new Date().toISOString()
      },
      settlement: {
        transactionHash: transaction.signature,
        blockNumber: transaction.slot,
        confirmations: transaction.confirmations,
        status: transaction.confirmations >= 1 ? 'confirmed' : 'pending'
      }
    };
  }

  /**
   * 结算延迟支付
   */
  async settleDelayedPayment(
    commitment: X402DelayedPayment,
    context: X402Context
  ): Promise<X402FacilitatorResponse['settlement']> {
    this.logger.info('结算延迟支付', {
      requestId: context.requestId,
      commitmentId: commitment.commitmentId
    });

    try {
      // 根据支付承诺执行批量结算
      const transaction = await this.executeBatchSettlement(commitment, context);

      return {
        transactionHash: transaction.hash || transaction.signature,
        blockNumber: transaction.blockNumber || transaction.slot,
        confirmations: transaction.confirmations,
        status: transaction.confirmations >= 1 ? 'confirmed' : 'pending'
      };
    } catch (error) {
      this.logger.error('延迟支付结算失败', {
        commitmentId: commitment.commitmentId,
        error: error instanceof Error ? error.message : String(error)
      });
      throw error;
    }
  }

  /**
   * 验证授权参数
   */
  private validateAuthorizationParams(request: X402PaymentRequest): void {
    if (!request.amount || parseFloat(request.amount) <= 0) {
      throw new Error('无效的支付金额');
    }

    if (!request.payer || !request.payee) {
      throw new Error('缺少付款方或收款方地址');
    }

    if (!request.signature) {
      throw new Error('缺少授权签名');
    }

    if (!request.nonce) {
      throw new Error('缺少nonce');
    }

    if (!request.chainId) {
      throw new Error('缺少链ID');
    }
  }

  /**
   * 验证时间窗口
   */
  private validateTimeWindow(request: X402PaymentRequest): void {
    const now = Math.floor(Date.now() / 1000);

    if (request.validAfter) {
      const validAfter = parseInt(request.validAfter);
      if (now < validAfter) {
        throw new Error('授权尚未生效');
      }
    }

    if (request.validBefore) {
      const validBefore = parseInt(request.validBefore);
      if (now > validBefore) {
        throw new Error('授权已过期');
      }
    }
  }

  /**
   * 验证nonce唯一性
   */
  private async validateNonce(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<void> {
    // 这里应该检查nonce是否已被使用
    // 实际实现中需要与状态管理器集成
    const nonceKey = `${request.payer}-${request.nonce}`;
    
    // 模拟nonce检查逻辑
    // 实际实现中需要查询数据库或缓存
    this.logger.debug('验证nonce', { nonceKey });
  }

  /**
   * 验证EIP-712签名
   */
  private async verifyEIP712Signature(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<boolean> {
    // 实际实现中需要使用ethers.js或web3.js验证签名
    this.logger.debug('验证EIP-712签名', { requestId: context.requestId });
    
    // 模拟签名验证
    return true;
  }

  /**
   * 验证Permit签名
   */
  private async verifyPermitSignature(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<boolean> {
    // 实际实现中需要验证permit签名
    this.logger.debug('验证Permit签名', { requestId: context.requestId });
    
    // 模拟签名验证
    return true;
  }

  /**
   * 验证Solana签名
   */
  private async verifySolanaSignature(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<boolean> {
    // 实际实现中需要使用@solana/web3.js验证签名
    this.logger.debug('验证Solana签名', { requestId: context.requestId });
    
    // 模拟签名验证
    return true;
  }

  /**
   * 执行TransferWithAuthorization转账
   */
  private async executeTransferWithAuthorization(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<{ hash: string; blockNumber: number; confirmations: number }> {
    // 实际实现中需要调用智能合约
    this.logger.debug('执行TransferWithAuthorization转账', { requestId: context.requestId });
    
    // 模拟交易执行
    return {
      hash: `0x${Math.random().toString(16).substr(2, 64)}`,
      blockNumber: Math.floor(Math.random() * 1000000),
      confirmations: 1
    };
  }

  /**
   * 执行Permit转移
   */
  private async executePermitTransfer(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<{ hash: string; blockNumber: number; confirmations: number }> {
    // 实际实现中需要调用permit函数
    this.logger.debug('执行Permit转移', { requestId: context.requestId });
    
    // 模拟交易执行
    return {
      hash: `0x${Math.random().toString(16).substr(2, 64)}`,
      blockNumber: Math.floor(Math.random() * 1000000),
      confirmations: 1
    };
  }

  /**
   * 执行Solana转账
   */
  private async executeSolanaTransfer(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<{ signature: string; slot: number; confirmations: number }> {
    // 实际实现中需要使用Solana转账
    this.logger.debug('执行Solana转账', { requestId: context.requestId });
    
    // 模拟交易执行
    return {
      signature: Math.random().toString(36).substr(2, 87),
      slot: Math.floor(Math.random() * 1000000),
      confirmations: 1
    };
  }

  /**
   * 执行批量结算
   */
  private async executeBatchSettlement(
    commitment: X402DelayedPayment,
    context: X402Context
  ): Promise<{ hash: string; blockNumber: number; confirmations: number }> {
    // 实际实现中需要执行批量转账
    this.logger.debug('执行批量结算', {
      requestId: context.requestId,
      commitmentId: commitment.commitmentId
    });
    
    // 模拟批量结算执行
    return {
      hash: `0x${Math.random().toString(16).substr(2, 64)}`,
      blockNumber: Math.floor(Math.random() * 1000000),
      confirmations: 1
    };
  }
}
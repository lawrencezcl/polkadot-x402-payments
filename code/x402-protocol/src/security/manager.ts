/**
 * X402安全管理器
 * 处理防重放、签名验证等安全机制
 */

import {
  X402PaymentRequest,
  X402ValidationResult,
  X402Context,
  X402Config,
  X402DelayedPayment,
  X402SecurityContext,
  X402ErrorType
} from '../types';
import { X402Logger } from '../utils/logger';

export class X402SecurityManager {
  private config: X402Config;
  private logger: X402Logger;
  private securityContext: X402SecurityContext;
  private cache: Map<string, { data: any; timestamp: number; ttl: number }>;

  constructor(config: X402Config) {
    this.config = config;
    this.logger = new X402Logger('X402SecurityManager');
    this.securityContext = {
      usedNonces: new Set(),
      validTimeWindows: new Map(),
      chainBindings: new Map(),
      signatureCache: new Map()
    };
    this.cache = new Map();
  }

  /**
   * 检查防重放机制
   */
  async checkReplayProtection(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // 检查nonce是否已使用
      if (this.config.security.enableNonceCheck) {
        const nonceCheck = await this.checkNonceUniqueness(request, context);
        if (!nonceCheck.valid) {
          errors.push(...nonceCheck.errors);
        }
      }

      // 检查时间窗口
      const timeWindowCheck = this.checkTimeWindow(request, context);
      if (!timeWindowCheck.valid) {
        errors.push(...timeWindowCheck.errors);
      }

      // 检查链绑定
      if (this.config.security.enableChainIdBinding) {
        const chainBindingCheck = this.checkChainBinding(request, context);
        if (!chainBindingCheck.valid) {
          errors.push(...chainBindingCheck.errors);
        }
      }

      // 检查签名缓存
      const signatureCacheCheck = await this.checkSignatureCache(request, context);
      if (!signatureCacheCheck.valid) {
        errors.push(...signatureCacheCheck.errors);
      }

      const valid = errors.length === 0;

      this.logger.info('防重放检查完成', {
        requestId: context.requestId,
        valid,
        nonce: request.nonce,
        chainId: request.chainId
      });

      return {
        valid,
        errors,
        warnings,
        details: {
          requestId: context.requestId,
          nonceUsed: this.securityContext.usedNonces.has(request.nonce),
          timeWindowValid: timeWindowCheck.valid,
          chainBindingValid: chainBindingCheck.valid,
          signatureCached: signatureCacheCheck.valid
        }
      };

    } catch (error) {
      this.logger.error('防重放检查异常', {
        requestId: context.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      return {
        valid: false,
        errors: [`防重放检查异常: ${error instanceof Error ? error.message : String(error)}`],
        warnings
      };
    }
  }

  /**
   * 验证延迟支付签名
   */
  async verifyDelayedPaymentSignature(
    commitment: X402DelayedPayment,
    context: X402Context
  ): Promise<boolean> {
    try {
      this.logger.info('验证延迟支付签名', {
        requestId: context.requestId,
        commitmentId: commitment.commitmentId
      });

      // 验证JWK公钥格式
      if (!this.isValidJWK(commitment.jwkPublicKey)) {
        this.logger.warn('无效的JWK公钥格式', { commitmentId: commitment.commitmentId });
        return false;
      }

      // 验证承诺签名
      const signatureValid = await this.verifyJWSSignature(
        commitment,
        commitment.clientSignature,
        commitment.jwkPublicKey
      );

      if (!signatureValid) {
        this.logger.warn('延迟支付承诺签名验证失败', {
          commitmentId: commitment.commitmentId
        });
        return false;
      }

      // 检查承诺是否已过期
      if (this.isCommitmentExpired(commitment)) {
        this.logger.warn('延迟支付承诺已过期', {
          commitmentId: commitment.commitmentId
        });
        return false;
      }

      // 验证支付承诺内容
      const commitmentValid = this.validatePaymentCommitment(commitment.paymentCommitment);
      if (!commitmentValid) {
        this.logger.warn('支付承诺内容无效', {
          commitmentId: commitment.commitmentId
        });
        return false;
      }

      this.logger.info('延迟支付签名验证成功', {
        requestId: context.requestId,
        commitmentId: commitment.commitmentId
      });

      return true;

    } catch (error) {
      this.logger.error('延迟支付签名验证异常', {
        requestId: context.requestId,
        commitmentId: commitment.commitmentId,
        error: error instanceof Error ? error.message : String(error)
      });
      return false;
    }
  }

  /**
   * 记录已使用的nonce
   */
  recordNonceUsage(nonce: string, requestId: string): void {
    this.securityContext.usedNonces.add(nonce);
    
    this.logger.debug('记录nonce使用', {
      nonce: this.maskNonce(nonce),
      requestId
    });

    // 定期清理过期的nonce记录
    this.scheduleNonceCleanup();
  }

  /**
   * 清理过期的安全上下文
   */
  async cleanupExpiredContexts(): Promise<void> {
    try {
      const now = Date.now();
      let cleanedCount = 0;

      // 清理过期的签名缓存
      for (const [key, cacheEntry] of this.securityContext.signatureCache.entries()) {
        if (now - cacheEntry.timestamp > 3600000) { // 1小时过期
          this.securityContext.signatureCache.delete(key);
          cleanedCount++;
        }
      }

      // 清理过期的缓存条目
      for (const [key, cacheEntry] of this.cache.entries()) {
        if (now - cacheEntry.timestamp > cacheEntry.ttl) {
          this.cache.delete(key);
          cleanedCount++;
        }
      }

      if (cleanedCount > 0) {
        this.logger.info('安全上下文清理完成', { cleanedCount });
      }

    } catch (error) {
      this.logger.error('安全上下文清理失败', {
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  /**
   * 获取安全统计信息
   */
  getSecurityStats(): {
    usedNoncesCount: number;
    signatureCacheSize: number;
    cacheSize: number;
    blockedRequests: number;
  } {
    return {
      usedNoncesCount: this.securityContext.usedNonces.size,
      signatureCacheSize: this.securityContext.signatureCache.size,
      cacheSize: this.cache.size,
      blockedRequests: 0 // 实际实现中需要统计被阻止的请求数
    };
  }

  /**
   * 检查nonce唯一性
   */
  private async checkNonceUniqueness(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402ValidationResult> {
    const errors: string[] = [];

    if (this.securityContext.usedNonces.has(request.nonce)) {
      errors.push(`nonce已被使用: ${this.maskNonce(request.nonce)}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: []
    };
  }

  /**
   * 检查时间窗口
   */
  private checkTimeWindow(
    request: X402PaymentRequest,
    context: X402Context
  ): X402ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    const now = Math.floor(Date.now() / 1000);

    if (request.validAfter) {
      const validAfter = parseInt(request.validAfter);
      if (now < validAfter) {
        errors.push(`授权尚未生效 (还需要 ${validAfter - now} 秒)`);
      }
    }

    if (request.validBefore) {
      const validBefore = parseInt(request.validBefore);
      if (now > validBefore) {
        errors.push(`授权已过期 (过期 ${now - validBefore} 秒)`);
      }

      // 检查时间窗口长度
      const validAfter = request.validAfter ? parseInt(request.validAfter) : now;
      const windowLength = validBefore - validAfter;

      if (windowLength < this.config.security.minValidAfter) {
        warnings.push(`授权时间窗口过短 (${windowLength}秒)`);
      }

      if (windowLength > this.config.security.maxValidBefore) {
        warnings.push(`授权时间窗口过长 (${windowLength}秒)`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 检查链绑定
   */
  private checkChainBinding(
    request: X402PaymentRequest,
    context: X402Context
  ): X402ValidationResult {
    const errors: string[] = [];

    // 检查链ID是否在预期范围内
    const supportedChainIds = [8453, 84532, 43114, 43113, 101, 102];
    if (!supportedChainIds.includes(request.chainId)) {
      errors.push(`不支持的链ID: ${request.chainId}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings: []
    };
  }

  /**
   * 检查签名缓存
   */
  private async checkSignatureCache(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402ValidationResult> {
    const errors: string[] = [];
    const signatureKey = this.generateSignatureKey(request);

    const cached = this.securityContext.signatureCache.get(signatureKey);
    if (cached && cached.valid) {
      // 签名已验证且有效，可以快速返回
      return {
        valid: true,
        errors: [],
        warnings: []
      };
    }

    return {
      valid: true,
      errors,
      warnings
    };
  }

  /**
   * 验证JWK格式
   */
  private isValidJWK(jwkString: string): boolean {
    try {
      const jwk = JSON.parse(jwkString);
      
      // 检查必需的JWK字段
      const requiredFields = ['kty', 'crv', 'x', 'y'];
      for (const field of requiredFields) {
        if (!jwk[field]) {
          return false;
        }
      }

      // 检查密钥类型
      if (jwk.kty !== 'EC') {
        return false;
      }

      // 检查曲线
      if (!['P-256', 'P-384', 'P-521'].includes(jwk.crv)) {
        return false;
      }

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 验证JWS签名
   */
  private async verifyJWSSignature(
    payload: any,
    signature: string,
    jwkPublicKey: string
  ): Promise<boolean> {
    try {
      // 实际实现中需要使用jose库验证JWS签名
      this.logger.debug('验证JWS签名', { signatureLength: signature.length });
      
      // 模拟签名验证
      return signature.length > 0 && jwkPublicKey.length > 0;
    } catch (error) {
      this.logger.error('JWS签名验证失败', {
        error: error instanceof Error ? error.message : String(error)
      });
      return false;
    }
  }

  /**
   * 检查承诺是否过期
   */
  private isCommitmentExpired(commitment: X402DelayedPayment): boolean {
    const now = Date.now();
    const nextSettlement = new Date(commitment.settlementCycle.nextSettlement).getTime();
    
    return now > nextSettlement;
  }

  /**
   * 验证支付承诺内容
   */
  private validatePaymentCommitment(commitment: any): boolean {
    if (!commitment || typeof commitment !== 'object') {
      return false;
    }

    const requiredFields = ['amount', 'asset', 'network', 'payer', 'payee'];
    for (const field of requiredFields) {
      if (!commitment[field]) {
        return false;
      }
    }

    // 验证金额
    if (isNaN(Number(commitment.amount)) || Number(commitment.amount) <= 0) {
      return false;
    }

    // 验证地址
    if (!this.isValidAddress(commitment.payer) || !this.isValidAddress(commitment.payee)) {
      return false;
    }

    return true;
  }

  /**
   * 验证地址格式
   */
  private isValidAddress(address: string): boolean {
    if (!address || typeof address !== 'string') {
      return false;
    }

    // EVM地址格式
    if (address.startsWith('0x') && address.length === 42) {
      return /^0x[a-fA-F0-9]{40}$/.test(address);
    }

    // Solana地址格式
    if (address.length >= 32 && address.length <= 44) {
      return /^[1-9A-HJ-NP-Za-km-z]+$/.test(address);
    }

    return false;
  }

  /**
   * 生成签名键
   */
  private generateSignatureKey(request: X402PaymentRequest): string {
    return `${request.payer}-${request.nonce}-${request.chainId}`;
  }

  /**
   * 掩码nonce（用于日志）
   */
  private maskNonce(nonce: string): string {
    if (nonce.length < 8) {
      return '*'.repeat(nonce.length);
    }
    return `${nonce.substring(0, 4)}...${nonce.substring(nonce.length - 4)}`;
  }

  /**
   * 安排nonce清理
   */
  private scheduleNonceCleanup(): void {
    // 定期清理已使用的nonce
    setTimeout(() => {
      this.securityContext.usedNonces.clear();
      this.logger.debug('清理已使用的nonce');
    }, 3600000); // 1小时后清理
  }

  /**
   * 缓存数据
   */
  private setCache(key: string, data: any, ttl: number = 300000): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl
    });
  }

  /**
   * 获取缓存数据
   */
  private getCache(key: string): any | null {
    const cached = this.cache.get(key);
    if (!cached) {
      return null;
    }

    if (Date.now() - cached.timestamp > cached.ttl) {
      this.cache.delete(key);
      return null;
    }

    return cached.data;
  }
}
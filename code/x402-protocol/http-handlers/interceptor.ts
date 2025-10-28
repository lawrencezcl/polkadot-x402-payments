/**
 * 支付请求拦截机制
 * 拦截需要支付验证的HTTP请求
 */

import { PaymentRequest, InterceptorConfig, NetworkConfig } from './types.js';
import { X402PaymentValidator } from './validator.js';

export class PaymentInterceptor {
  private config: InterceptorConfig;
  private validator: X402PaymentValidator;
  private rateLimitMap: Map<string, { count: number; resetTime: number }>;

  constructor(config: InterceptorConfig, networkConfig: NetworkConfig) {
    this.config = config;
    this.validator = new X402PaymentValidator(networkConfig);
    this.rateLimitMap = new Map();
  }

  /**
   * 拦截请求并检查是否需要支付验证
   */
  async interceptRequest(request: any): Promise<{
    shouldIntercept: boolean;
    paymentRequest?: PaymentRequest;
    reason?: string;
  }> {
    // 检查拦截器是否启用
    if (!this.config.enabled) {
      return { shouldIntercept: false };
    }

    // 检查白名单
    if (this.isWhitelisted(request.url)) {
      return { shouldIntercept: false };
    }

    // 检查黑名单
    if (this.isBlacklisted(request.url)) {
      return { shouldIntercept: true, reason: 'URL is blacklisted' };
    }

    // 检查速率限制
    const rateLimitResult = this.checkRateLimit(request);
    if (rateLimitResult.blocked) {
      return { 
        shouldIntercept: true, 
        reason: 'Rate limit exceeded',
        paymentRequest: this.createRateLimitPaymentRequest(request)
      };
    }

    // 检查认证要求
    if (this.config.requireAuth && !this.hasValidAuth(request)) {
      return { 
        shouldIntercept: true, 
        reason: 'Authentication required',
        paymentRequest: this.createAuthPaymentRequest(request)
      };
    }

    // 检查X402支付头
    const x402Headers = this.extractX402Headers(request);
    if (x402Headers) {
      const validationResult = await this.validator.validatePaymentRequest(x402Headers);
      if (!validationResult.isValid) {
        return {
          shouldIntercept: true,
          reason: 'Invalid X402 payment headers',
          paymentRequest: validationResult.paymentRequest
        };
      }
    }

    return { shouldIntercept: false };
  }

  /**
   * 检查URL是否在白名单中
   */
  private isWhitelisted(url: string): boolean {
    return this.config.whitelist.some(pattern => this.matchPattern(url, pattern));
  }

  /**
   * 检查URL是否在黑名单中
   */
  private isBlacklisted(url: string): boolean {
    return this.config.blacklist.some(pattern => this.matchPattern(url, pattern));
  }

  /**
   * 简单的URL模式匹配
   */
  private matchPattern(url: string, pattern: string): boolean {
    // 支持通配符匹配
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    return regex.test(url);
  }

  /**
   * 检查速率限制
   */
  private checkRateLimit(request: any): { blocked: boolean; retryAfter?: number } {
    if (!this.config.rateLimit) {
      return { blocked: false };
    }

    const clientId = this.getClientId(request);
    const now = Date.now();
    const window = this.config.rateLimit.window;
    const limit = this.config.rateLimit.requests;

    const clientData = this.rateLimitMap.get(clientId);
    
    if (!clientData || now > clientData.resetTime) {
      // 新窗口或窗口已重置
      this.rateLimitMap.set(clientId, {
        count: 1,
        resetTime: now + window
      });
      return { blocked: false };
    }

    if (clientData.count >= limit) {
      // 超出限制
      const retryAfter = Math.ceil((clientData.resetTime - now) / 1000);
      return { blocked: true, retryAfter };
    }

    // 增加计数
    clientData.count++;
    return { blocked: false };
  }

  /**
   * 获取客户端标识
   */
  private getClientId(request: any): string {
    return request.ip || 
           request.connection?.remoteAddress || 
           request.headers['x-forwarded-for'] || 
           'unknown';
  }

  /**
   * 检查是否有有效认证
   */
  private hasValidAuth(request: any): boolean {
    const auth = request.headers['authorization'];
    return !!auth && auth.startsWith('Bearer ');
  }

  /**
   * 提取X402支付头
   */
  private extractX402Headers(request: any): PaymentRequest | null {
    const x402Header = request.headers['x-402-payment'];
    if (!x402Header) return null;

    try {
      return JSON.parse(x402Header);
    } catch {
      return null;
    }
  }

  /**
   * 创建速率限制支付请求
   */
  private createRateLimitPaymentRequest(request: any): PaymentRequest {
    return {
      amount: '0.001',
      currency: 'ETH',
      recipient: '0x0000000000000000000000000000000000000000',
      network: 'ethereum',
      paymentId: `rate_limit_${Date.now()}`,
      metadata: {
        type: 'rate_limit',
        clientId: this.getClientId(request),
        reason: 'Rate limit exceeded'
      },
      timestamp: Date.now()
    };
  }

  /**
   * 创建认证支付请求
   */
  private createAuthPaymentRequest(request: any): PaymentRequest {
    return {
      amount: '0.0001',
      currency: 'ETH',
      recipient: '0x0000000000000000000000000000000000000000',
      network: 'ethereum',
      paymentId: `auth_${Date.now()}`,
      metadata: {
        type: 'authentication',
        endpoint: request.url,
        method: request.method
      },
      timestamp: Date.now()
    };
  }

  /**
   * 动态更新配置
   */
  updateConfig(newConfig: Partial<InterceptorConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * 获取当前统计信息
   */
  getStats(): {
    rateLimitEntries: number;
    enabled: boolean;
    whitelistCount: number;
    blacklistCount: number;
  } {
    return {
      rateLimitEntries: this.rateLimitMap.size,
      enabled: this.config.enabled,
      whitelistCount: this.config.whitelist.length,
      blacklistCount: this.config.blacklist.length
    };
  }

  /**
   * 清理过期的速率限制记录
   */
  cleanup(): void {
    const now = Date.now();
    for (const [clientId, data] of this.rateLimitMap.entries()) {
      if (now > data.resetTime) {
        this.rateLimitMap.delete(clientId);
      }
    }
  }
}

export default PaymentInterceptor;
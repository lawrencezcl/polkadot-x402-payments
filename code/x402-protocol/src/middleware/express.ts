/**
 * X402 HTTP中间件
 * 处理HTTP 402响应和支付流程的集成
 */

import { Request, Response, NextFunction } from 'express';
import {
  X402Config,
  X402Context,
  X402PaymentRequest,
  X402PaymentResponse,
  X402PaymentOffer,
  X402Headers
} from '../types';
import { X402Processor } from '../core/processor';
import { X402Logger } from '../utils/logger';

export interface X402MiddlewareConfig extends X402Config {
  /** 是否启用中间件 */
  enabled: boolean;
  /** 支付路径模式 */
  paymentPaths: string[];
  /** 跳过认证的路径 */
  skipPaths: string[];
  /** 自定义错误处理 */
  customErrorHandler?: (error: Error, req: Request, res: Response, next: NextFunction) => void;
}

export class X402Middleware {
  private config: X402MiddlewareConfig;
  private processor: X402Processor;
  private logger: X402Logger;

  constructor(config: X402MiddlewareConfig) {
    this.config = config;
    this.processor = new X402Processor(config);
    this.logger = new X402Logger('X402Middleware');
  }

  /**
   * Express中间件函数
   */
  middleware(): (req: Request, res: Response, next: NextFunction) => void {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        // 检查是否启用中间件
        if (!this.config.enabled) {
          return next();
        }

        // 检查是否跳过认证
        if (this.shouldSkipPath(req.path)) {
          return next();
        }

        // 检查是否是支付路径
        if (!this.isPaymentPath(req.path)) {
          return next();
        }

        // 创建上下文
        const context = this.createContext(req);

        // 检查是否有支付载荷
        const paymentRequest = this.parsePaymentRequest(req);
        
        if (paymentRequest) {
          // 处理支付请求
          await this.handlePaymentRequest(paymentRequest, context, req, res);
        } else {
          // 生成支付要约
          await this.handlePaymentOffer(context, req, res);
        }

      } catch (error) {
        this.logger.error('中间件处理异常', {
          path: req.path,
          method: req.method,
          error: error instanceof Error ? error.message : String(error)
        });

        if (this.config.customErrorHandler) {
          this.config.customErrorHandler(error as Error, req, res, next);
        } else {
          this.handleError(error as Error, res);
        }
      }
    };
  }

  /**
   * 处理支付请求
   */
  private async handlePaymentRequest(
    paymentRequest: X402PaymentRequest,
    context: X402Context,
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      this.logger.info('处理支付请求', {
        requestId: context.requestId,
        path: req.path,
        method: req.method
      });

      // 处理支付
      const response = await this.processor.processPayment(paymentRequest, context);

      // 设置支付响应头
      this.setPaymentResponseHeaders(res, response);

      // 根据支付状态处理响应
      if (response.status === 'confirmed') {
        // 支付成功，继续处理原始请求
        this.logger.info('支付成功，继续处理请求', {
          requestId: context.requestId,
          transactionHash: response.transactionHash
        });
        
        // 将支付响应存储在请求对象中，供后续处理使用
        (req as any).x402PaymentResponse = response;
        
        // 继续执行下一个中间件
        return;
      } else {
        // 支付失败，返回错误响应
        this.logger.warn('支付失败', {
          requestId: context.requestId,
          error: response.error
        });

        res.status(402).json({
          error: 'Payment Required',
          message: response.error || 'Payment verification failed',
          requestId: context.requestId,
          paymentResponse: response
        });
      }

    } catch (error) {
      this.logger.error('处理支付请求异常', {
        requestId: context.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Payment processing failed',
        requestId: context.requestId
      });
    }
  }

  /**
   * 处理支付要约
   */
  private async handlePaymentOffer(
    context: X402Context,
    req: Request,
    res: Response
  ): Promise<void> {
    try {
      this.logger.info('生成支付要约', {
        requestId: context.requestId,
        path: req.path,
        method: req.method
      });

      // 计算支付金额（这里可以根据实际业务逻辑计算）
      const amount = this.calculatePaymentAmount(req);
      const description = this.getPaymentDescription(req);

      // 生成支付要约
      const offer = await this.processor.generatePaymentOffer(context, amount, description);

      // 设置支付要约头
      this.setPaymentOfferHeaders(res, offer);

      // 返回402响应
      res.status(402).json({
        error: 'Payment Required',
        message: 'Payment is required to access this resource',
        requestId: context.requestId,
        paymentOffer: offer,
        headers: this.getPaymentHeaders(offer)
      });

    } catch (error) {
      this.logger.error('生成支付要约异常', {
        requestId: context.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to generate payment offer',
        requestId: context.requestId
      });
    }
  }

  /**
   * 创建上下文
   */
  private createContext(req: Request): X402Context {
    return {
      requestId: this.generateRequestId(),
      userId: this.extractUserId(req),
      clientInfo: {
        ip: this.getClientIP(req),
        userAgent: req.get('User-Agent') || 'Unknown',
        timestamp: Date.now()
      },
      state: {
        stage: 'initial',
        retryCount: 0
      }
    };
  }

  /**
   * 解析支付请求
   */
  private parsePaymentRequest(req: Request): X402PaymentRequest | null {
    try {
      const paymentHeader = req.get('X-PAYMENT');
      if (!paymentHeader) {
        return null;
      }

      // 解析JSON格式的支付载荷
      const paymentData = JSON.parse(paymentHeader);

      // 验证必需字段
      const requiredFields = ['amount', 'asset', 'network', 'scheme', 'signature', 'payer', 'payee', 'nonce', 'chainId'];
      for (const field of requiredFields) {
        if (!paymentData[field]) {
          this.logger.warn('支付载荷缺少必需字段', { field, paymentData });
          return null;
        }
      }

      return paymentData as X402PaymentRequest;

    } catch (error) {
      this.logger.error('解析支付请求失败', {
        error: error instanceof Error ? error.message : String(error)
      });
      return null;
    }
  }

  /**
   * 设置支付响应头
   */
  private setPaymentResponseHeaders(res: Response, response: X402PaymentResponse): void {
    const headers: X402Headers = {};

    if (response.transactionHash) {
      headers['X-PAYMENT-RESPONSE'] = JSON.stringify({
        status: response.status,
        transactionHash: response.transactionHash,
        verificationSummary: response.verificationSummary,
        timestamp: new Date().toISOString()
      });
    }

    // 设置响应头
    Object.entries(headers).forEach(([key, value]) => {
      if (value) {
        res.setHeader(key, value);
      }
    });
  }

  /**
   * 设置支付要约头
   */
  private setPaymentOfferHeaders(res: Response, offer: X402PaymentOffer): void {
    const headers: X402Headers = {};

    headers['X-PAYMENT-OFFER'] = JSON.stringify(offer);
    headers['WWW-Authenticate'] = `X402 realm="payment", amount="${offer.amount}", asset="${offer.asset}", network="${offer.network}"`;

    // 设置响应头
    Object.entries(headers).forEach(([key, value]) => {
      if (value) {
        res.setHeader(key, value);
      }
    });
  }

  /**
   * 获取支付头信息
   */
  private getPaymentHeaders(offer: X402PaymentOffer): Record<string, string> {
    return {
      'X-PAYMENT-OFFER': JSON.stringify(offer),
      'WWW-Authenticate': `X402 realm="payment", amount="${offer.amount}", asset="${offer.asset}", network="${offer.network}"`
    };
  }

  /**
   * 计算支付金额
   */
  private calculatePaymentAmount(req: Request): string {
    // 这里可以根据实际业务逻辑计算支付金额
    // 例如：基于请求路径、用户类型、访问频率等
    
    // 示例：固定金额
    return '0.001'; // 0.001 USD
  }

  /**
   * 获取支付描述
   */
  private getPaymentDescription(req: Request): string {
    return `访问 ${req.path} 的支付费用`;
  }

  /**
   * 检查是否应该跳过路径
   */
  private shouldSkipPath(path: string): boolean {
    return this.config.skipPaths.some(skipPath => {
      if (skipPath.endsWith('*')) {
        return path.startsWith(skipPath.slice(0, -1));
      }
      return path === skipPath;
    });
  }

  /**
   * 检查是否是支付路径
   */
  private isPaymentPath(path: string): boolean {
    return this.config.paymentPaths.some(paymentPath => {
      if (paymentPath.endsWith('*')) {
        return path.startsWith(paymentPath.slice(0, -1));
      }
      return path === paymentPath;
    });
  }

  /**
   * 提取用户ID
   */
  private extractUserId(req: Request): string | undefined {
    // 从认证头、cookie或session中提取用户ID
    const authHeader = req.get('Authorization');
    if (authHeader) {
      // 解析JWT或token
      // 这里简化处理
      return 'user_' + Math.random().toString(36).substr(2, 9);
    }
    return undefined;
  }

  /**
   * 获取客户端IP
   */
  private getClientIP(req: Request): string {
    return (
      req.get('CF-Connecting-IP') || // Cloudflare
      req.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
      req.get('X-Real-IP') ||
      req.connection.remoteAddress ||
      req.socket.remoteAddress ||
      'unknown'
    );
  }

  /**
   * 生成请求ID
   */
  private generateRequestId(): string {
    return 'req_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  /**
   * 处理错误
   */
  private handleError(error: Error, res: Response): void {
    this.logger.error('中间件错误处理', {
      error: error.message,
      stack: error.stack
    });

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'An error occurred while processing the request',
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 获取处理器实例
   */
  getProcessor(): X402Processor {
    return this.processor;
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<X402MiddlewareConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.logger.info('中间件配置已更新', newConfig);
  }
}

/**
 * 创建X402中间件
 */
export function createX402Middleware(config: X402MiddlewareConfig): X402Middleware {
  return new X402Middleware(config);
}

/**
 * 默认配置
 */
export const defaultX402MiddlewareConfig: X402MiddlewareConfig = {
  enabled: true,
  defaultNetwork: 'base-mainnet',
  defaultAsset: 'USDC',
  payeeAddress: '0x0000000000000000000000000000000000000000',
  facilitatorEndpoints: ['https://facilitator.x402.org'],
  paymentTimeout: 30000,
  maxRetries: 3,
  enableDelayedPayment: false,
  security: {
    minValidAfter: 300, // 5分钟
    maxValidBefore: 3600, // 1小时
    enableNonceCheck: true,
    enableChainIdBinding: true
  },
  paymentPaths: ['/api/*'],
  skipPaths: ['/health', '/status', '/metrics']
};
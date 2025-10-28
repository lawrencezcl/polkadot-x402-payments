/**
 * 支付验证中间件
 * Express/Koa中间件，用于HTTP请求的支付验证
 */

import { MiddlewareContext, PaymentRequest, X402HandlerOptions } from './types.js';
import { HTTP402ResponseHandler } from './response-handler.js';
import { PaymentInterceptor } from './interceptor.js';
import { X402PaymentValidator } from './validator.js';
import { PaymentRetryLogic } from './retry-logic.js';
import { X402ErrorHandler } from './error-handler.js';

export class PaymentVerificationMiddleware {
  private responseHandler: HTTP402ResponseHandler;
  private interceptor: PaymentInterceptor;
  private validator: X402PaymentValidator;
  private retryLogic: PaymentRetryLogic;
  private errorHandler: X402ErrorHandler;
  private options: X402HandlerOptions;

  constructor(options: X402HandlerOptions) {
    this.options = options;
    this.responseHandler = new HTTP402ResponseHandler();
    this.interceptor = new PaymentInterceptor(options.interceptor, options.network);
    this.validator = new X402PaymentValidator(options.network);
    this.retryLogic = new PaymentRetryLogic(options.retry);
    this.errorHandler = new X402ErrorHandler(options.logging);
  }

  /**
   * Express中间件
   */
  expressMiddleware() {
    return async (req: any, res: any, next: any) => {
      const context: MiddlewareContext = {
        request: req,
        response: res,
        next,
        isPaymentRequired: false
      };

      try {
        await this.handleRequest(context);
      } catch (error) {
        await this.errorHandler.handleError(error, context);
        if (!res.headersSent) {
          res.status(500).json({
            error: 'INTERNAL_ERROR',
            message: 'Internal server error'
          });
        }
      }
    };
  }

  /**
   * Koa中间件
   */
  koaMiddleware() {
    return async (ctx: any, next: any) => {
      const context: MiddlewareContext = {
        request: ctx.request,
        response: ctx.response,
        next,
        isPaymentRequired: false
      };

      try {
        await this.handleRequest(context);
      } catch (error) {
        await this.errorHandler.handleError(error, context);
        if (!ctx.response.headersSent) {
          ctx.status = 500;
          ctx.body = {
            error: 'INTERNAL_ERROR',
            message: 'Internal server error'
          };
        }
      }
    };
  }

  /**
   * 处理请求
   */
  private async handleRequest(context: MiddlewareContext): Promise<void> {
    // 1. 拦截请求
    const interceptResult = await this.interceptor.interceptRequest(context.request);
    
    if (interceptResult.shouldIntercept) {
      context.isPaymentRequired = true;
      
      if (interceptResult.paymentRequest) {
        context.paymentRequest = interceptResult.paymentRequest;
        
        // 检查是否需要重试
        const shouldRetry = this.retryLogic.shouldRetry(context.request, interceptResult.reason);
        
        if (shouldRetry) {
          const retryAfter = this.retryLogic.getRetryDelay(context.request);
          await this.responseHandler.send402Response(
            context.response,
            interceptResult.paymentRequest,
            {
              message: interceptResult.reason,
              retryAfter
            }
          );
          return;
        }
      }

      // 发送402响应
      const message = interceptResult.reason || 'Payment required';
      await this.responseHandler.send402Response(
        context.response,
        interceptResult.paymentRequest || this.createDefaultPaymentRequest(context.request),
        { message }
      );
      return;
    }

    // 2. 检查X402支付头
    const x402Header = this.extractX402Header(context.request);
    if (x402Header) {
      const validationResult = await this.validator.validatePaymentRequest(x402Header);
      
      if (!validationResult.isValid) {
        context.isPaymentRequired = true;
        await this.responseHandler.send402Response(
          context.response,
          validationResult.paymentRequest || this.createDefaultPaymentRequest(context.request),
          {
            message: `Payment validation failed: ${validationResult.errors.join(', ')}`
          }
        );
        return;
      }

      // 验证支付签名（如果需要）
      if (this.options.security.requireSignature) {
        const signature = this.extractSignature(context.request);
        if (signature) {
          const signatureValidation = await this.validator.validatePaymentSignature(
            validationResult.paymentRequest!,
            signature,
            this.extractSignerAddress(context.request)
          );
          
          if (!signatureValidation.isValid) {
            context.isPaymentRequired = true;
            await this.responseHandler.send402Response(
              context.response,
              validationResult.paymentRequest!,
              {
                message: signatureValidation.error || 'Invalid payment signature'
              }
            );
            return;
          }
        }
      }
    }

    // 3. 继续处理请求
    await context.next();
  }

  /**
   * 提取X402支付头
   */
  private extractX402Header(request: any): PaymentRequest | null {
    const header = request.headers['x-402-payment'];
    if (!header) return null;

    try {
      return JSON.parse(header);
    } catch {
      return null;
    }
  }

  /**
   * 提取签名
   */
  private extractSignature(request: any): string | null {
    return request.headers['x-402-signature'] || null;
  }

  /**
   * 提取签名者地址
   */
  private extractSignerAddress(request: any): string {
    return request.headers['x-402-signer'] || '';
  }

  /**
   * 创建默认支付请求
   */
  private createDefaultPaymentRequest(request: any): PaymentRequest {
    return {
      amount: '0.001',
      currency: this.options.network.nativeCurrency,
      recipient: this.options.network.contractAddress,
      network: this.getNetworkName(),
      paymentId: `default_${Date.now()}`,
      metadata: {
        endpoint: request.url,
        method: request.method,
        userAgent: request.headers['user-agent']
      },
      timestamp: Date.now()
    };
  }

  /**
   * 获取网络名称
   */
  private getNetworkName(): string {
    const chainId = this.options.network.chainId;
    const networkMap: Record<number, string> = {
      1: 'ethereum',
      137: 'polygon',
      56: 'bsc',
      42161: 'arbitrum',
      10: 'optimism'
    };
    return networkMap[chainId] || 'ethereum';
  }

  /**
   * 手动验证支付
   */
  async verifyPayment(paymentRequest: PaymentRequest): Promise<{
    isValid: boolean;
    errors: string[];
    paymentStatus?: any;
  }> {
    const validationResult = await this.validator.validatePaymentRequest(paymentRequest);
    
    let paymentStatus = null;
    if (validationResult.isValid && paymentRequest.paymentId) {
      paymentStatus = await this.validator.validatePaymentStatus(paymentRequest.paymentId);
    }

    return {
      isValid: validationResult.isValid,
      errors: validationResult.errors,
      paymentStatus
    };
  }

  /**
   * 获取中间件统计信息
   */
  getStats() {
    return {
      interceptor: this.interceptor.getStats(),
      retry: this.retryLogic.getStats(),
      network: {
        chainId: this.options.network.chainId,
        contractAddress: this.options.network.contractAddress
      }
    };
  }

  /**
   * 更新配置
   */
  updateOptions(newOptions: Partial<X402HandlerOptions>): void {
    this.options = { ...this.options, ...newOptions };
    
    // 更新子组件配置
    if (newOptions.interceptor) {
      this.interceptor.updateConfig(newOptions.interceptor);
    }
    
    if (newOptions.retry) {
      this.retryLogic.updateConfig(newOptions.retry);
    }
  }
}

export default PaymentVerificationMiddleware;
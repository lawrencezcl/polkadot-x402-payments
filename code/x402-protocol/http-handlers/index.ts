/**
 * X402 HTTP Handlers 主入口
 * 统一导出所有HTTP 402状态码处理组件
 */

export { HTTP402ResponseHandler } from './response-handler.js';
export { PaymentInterceptor } from './interceptor.js';
export { X402PaymentValidator } from './validator.js';
export { PaymentVerificationMiddleware } from './middleware.js';
export { PaymentRetryLogic } from './retry-logic.js';
export { X402ErrorHandler } from './error-handler.js';

export type {
  PaymentRequest,
  PaymentResponse,
  HTTP402Response,
  RetryConfig,
  InterceptorConfig,
  MiddlewareContext,
  ErrorLog,
  PaymentValidationResult,
  NetworkConfig,
  X402HandlerOptions
} from './types.js';

/**
 * 创建完整的X402 HTTP处理器实例
 */
import { X402HandlerOptions, NetworkConfig } from './types.js';
import { PaymentVerificationMiddleware } from './middleware.js';
import { HTTP402ResponseHandler } from './response-handler.js';
import { PaymentInterceptor } from './interceptor.js';
import { X402PaymentValidator } from './validator.js';
import { PaymentRetryLogic } from './retry-logic.js';
import { X402ErrorHandler } from './error-handler.js';

export class X402HTTPHandlers {
  private middleware: PaymentVerificationMiddleware;
  private responseHandler: HTTP402ResponseHandler;
  private interceptor: PaymentInterceptor;
  private validator: X402PaymentValidator;
  private retryLogic: PaymentRetryLogic;
  private errorHandler: X402ErrorHandler;

  constructor(options: X402HandlerOptions) {
    this.middleware = new PaymentVerificationMiddleware(options);
    this.responseHandler = new HTTP402ResponseHandler();
    this.interceptor = new PaymentInterceptor(options.interceptor, options.network);
    this.validator = new X402PaymentValidator(options.network);
    this.retryLogic = new PaymentRetryLogic(options.retry);
    this.errorHandler = new X402ErrorHandler(options.logging);
  }

  /**
   * 获取Express中间件
   */
  getExpressMiddleware() {
    return this.middleware.expressMiddleware();
  }

  /**
   * 获取Koa中间件
   */
  getKoaMiddleware() {
    return this.middleware.koaMiddleware();
  }

  /**
   * 手动验证支付
   */
  async verifyPayment(paymentRequest: PaymentRequest) {
    return this.middleware.verifyPayment(paymentRequest);
  }

  /**
   * 发送HTTP 402响应
   */
  async send402Response(response: any, paymentRequest: PaymentRequest, options?: any) {
    return this.responseHandler.send402Response(response, paymentRequest, options);
  }

  /**
   * 创建HTTP 402响应
   */
  create402Response(paymentRequest: PaymentRequest, message?: string, retryAfter?: number) {
    return this.responseHandler.create402Response(paymentRequest, message, retryAfter);
  }

  /**
   * 拦截请求
   */
  async interceptRequest(request: any) {
    return this.interceptor.interceptRequest(request);
  }

  /**
   * 验证支付请求
   */
  async validatePaymentRequest(paymentRequest: PaymentRequest) {
    return this.validator.validatePaymentRequest(paymentRequest);
  }

  /**
   * 检查是否应该重试
   */
  shouldRetry(request: any, reason?: string) {
    return this.retryLogic.shouldRetry(request, reason);
  }

  /**
   * 获取重试延迟
   */
  getRetryDelay(request: any) {
    return this.retryLogic.getRetryDelay(request);
  }

  /**
   * 记录错误
   */
  async logError(error: Error, context?: MiddlewareContext) {
    return this.errorHandler.handleError(error, context);
  }

  /**
   * 记录警告
   */
  async logWarning(message: string, details?: Record<string, any>) {
    return this.errorHandler.logWarning(message, details);
  }

  /**
   * 记录信息
   */
  async logInfo(message: string, details?: Record<string, any>) {
    return this.errorHandler.logInfo(message, details);
  }

  /**
   * 获取统计信息
   */
  getStats() {
    return {
      middleware: this.middleware.getStats(),
      interceptor: this.interceptor.getStats(),
      retry: this.retryLogic.getStats(),
      errorHandler: this.errorHandler.getErrorStats()
    };
  }

  /**
   * 更新配置
   */
  updateOptions(options: Partial<X402HandlerOptions>) {
    this.middleware.updateOptions(options);
    if (options.interceptor) {
      this.interceptor.updateConfig(options.interceptor);
    }
    if (options.retry) {
      this.retryLogic.updateConfig(options.retry);
    }
    if (options.logging) {
      this.errorHandler.updateConfig(options.logging);
    }
  }

  /**
   * 清理资源
   */
  cleanup() {
    this.interceptor.cleanup();
    this.retryLogic.cleanup();
    this.errorHandler.clearLogBuffer();
  }
}

/**
 * 默认配置
 */
export const defaultNetworkConfig: NetworkConfig = {
  chainId: 1,
  rpcUrl: process.env.ETH_RPC_URL || 'https://mainnet.infura.io/v3/YOUR_PROJECT_ID',
  contractAddress: process.env.X402_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000',
  explorerUrl: 'https://etherscan.io',
  nativeCurrency: 'ETH',
  minConfirmations: 12
};

export const defaultRetryConfig = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 30000,
  backoffMultiplier: 2
};

export const defaultInterceptorConfig = {
  enabled: true,
  whitelist: ['/health', '/status', '/ping'],
  blacklist: ['/admin', '/internal'],
  requireAuth: false,
  rateLimit: {
    requests: 100,
    window: 60000 // 1分钟
  }
};

export const defaultLoggingConfig = {
  enabled: true,
  level: 'info' as const,
  output: 'console' as const
};

export const defaultSecurityConfig = {
  requireSignature: false,
  allowedNetworks: [1, 137, 56, 42161, 10],
  maxAmount: '100'
};

/**
 * 创建默认处理器实例
 */
export function createDefaultX402Handlers(): X402HTTPHandlers {
  const options: X402HandlerOptions = {
    network: defaultNetworkConfig,
    retry: defaultRetryConfig,
    interceptor: defaultInterceptorConfig,
    logging: defaultLoggingConfig,
    security: defaultSecurityConfig
  };

  return new X402HTTPHandlers(options);
}

/**
 * 快速设置函数
 */
export function setupX402Handlers(
  app: any,
  options?: Partial<X402HandlerOptions>
): X402HTTPHandlers {
  const fullOptions: X402HandlerOptions = {
    network: defaultNetworkConfig,
    retry: defaultRetryConfig,
    interceptor: defaultInterceptorConfig,
    logging: defaultLoggingConfig,
    security: defaultSecurityConfig,
    ...options
  };

  const handlers = new X402HTTPHandlers(fullOptions);

  // 根据应用类型设置中间件
  if (app.constructor.name === 'Express') {
    app.use(handlers.getExpressMiddleware());
  } else if (app.constructor.name === 'Koa') {
    app.use(handlers.getKoaMiddleware());
  }

  return handlers;
}
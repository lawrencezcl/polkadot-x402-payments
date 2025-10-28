/**
 * X402协议主入口文件
 * 导出所有核心组件和功能
 */

// 核心组件
export { X402Processor } from './core/processor';
export { X402Facilitator } from './core/facilitator';
export { X402NetworkAdapter } from './core/network-adapter';

// 安全组件
export { X402Validator } from './security/validator';
export { X402SecurityManager } from './security/manager';

// 状态管理
export { X402StateManager } from './state/manager';

// 中间件
export { X402Middleware, createX402Middleware, defaultX402MiddlewareConfig } from './middleware/express';

// 工具
export { X402Logger, globalLogger, LogLevel } from './utils/logger';
export * from './utils/helpers';

// 类型定义
export * from './types';

// 配置和工具函数
export { validateConfig } from './utils/helpers';

// 默认配置
export const defaultConfig = {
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
  }
};
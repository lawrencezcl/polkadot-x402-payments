// 主要导出
export { X402ContractSDK as X402PaymentSDK } from './sdk';
export { default } from './sdk';

// 类型定义
export * from './types';

// 配置
export {
  NETWORK_CONFIGS,
  CONTRACT_CONFIGS,
  DEFAULT_SDK_CONFIG,
  DEFAULT_GAS_CONFIG,
  DEFAULT_EVENT_CONFIG,
  getNetworkConfig,
  getContractConfig,
  createSDKConfig
} from './config';

// 错误处理
export {
  X402SDKError,
  ERROR_CODES,
  createError,
  RetryManager,
  ErrorHandler,
  defaultErrorHandler,
  createNetworkError,
  createTimeoutError,
  createContractError,
  createAccountError,
  createTransactionError,
  createValidationError
} from './errors';

// 事件系统
export {
  EventManager,
  ContractEventListener,
  EventFilter,
  defaultEventManager
} from './events';

// 性能监控
export {
  MetricsCollector,
  SDKMetricsManager,
  GasAnalyzer,
  NetworkMonitor,
  performanceMonitor,
  defaultMetricsManager,
  defaultGasAnalyzer,
  defaultNetworkMonitor
} from './metrics';

// 插件系统
export {
  PluginManager,
  LoggingPlugin,
  PerformanceMonitoringPlugin,
  RetryPlugin,
  CachePlugin,
  ValidationPlugin,
  defaultPluginManager,
  registerBuiltInPlugins
} from './plugins';

// 日志系统
export {
  Logger,
  LoggerFactory,
  ConsoleAppender,
  FileAppender,
  DefaultLogFormatter,
  SimpleLogFormatter,
  performanceLogger,
  errorLogger,
  LOG_LEVELS,
  defaultLoggerFactory,
  defaultLogger
} from './logger';

// 工具函数
export {
  isValidAddress,
  formatBalance,
  parseBalance,
  formatTimestamp,
  generateId,
  sleep,
  retry,
  timeout,
  debounce,
  throttle
} from './utils';

// 版本信息
export const SDK_VERSION = '1.0.0';
export const SDK_NAME = '@x402/smart-contract-sdk';

// 默认配置
export const DEFAULT_CONFIG = {
  network: 'development',
  contract: 'development',
  timeout: 30000,
  retryAttempts: 3,
  retryDelay: 1000,
  gasLimitMultiplier: 1.2,
  enableLogging: true,
  enableMetrics: true,
  eventPollingInterval: 5000,
  transactionTimeout: 60000
};

// 快速创建SDK实例的工厂函数
export function createSDK(
  network: string = 'development',
  contract: string = 'development',
  config?: any
): X402ContractSDK {
  const networkConfig = getNetworkConfig(network);
  const contractConfig = getContractConfig(contract);
  const sdkConfig = createSDKConfig(config);
  
  return new X402ContractSDK(
    networkConfig,
    contractConfig,
    sdkConfig
  );
}

// 快速创建开发环境SDK
export function createDevelopmentSDK(): X402ContractSDK {
  return createSDK('development', 'development');
}

// 快速创建测试环境SDK
export function createTestSDK(): X402ContractSDK {
  return createSDK('rococo', 'rococo');
}

// 导出所有预定义的网络配置
export const Networks = {
  DEVELOPMENT: NETWORK_CONFIGS.development,
  ROCOCO: NETWORK_CONFIGS.rococo,
  KUSAMA: NETWORK_CONFIGS.kusama,
  POLKADOT: NETWORK_CONFIGS.polkadot
};

// 导出所有预定义的合约配置
export const Contracts = {
  DEVELOPMENT: CONTRACT_CONFIGS.development,
  ROCOCO: CONTRACT_CONFIGS.rococo
};

// 导出错误代码
export const Errors = ERROR_CODES;

// 导出事件名称
export const Events = {
  INITIALIZED: 'initialized',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  ACCOUNT_LOADED: 'accountLoaded',
  BALANCE_UPDATED: 'balanceUpdated',
  PAYMENT_CREATED: 'paymentCreated',
  PAYMENT_EXECUTED: 'paymentExecuted',
  PAYMENT_CANCELLED: 'paymentCancelled',
  PAYMENT_COMPLETED: 'paymentCompleted',
  DEPOSIT_COMPLETED: 'depositCompleted',
  WITHDRAW_COMPLETED: 'withdrawCompleted',
  CONTRACT_PAUSED: 'contractPaused',
  CONTRACT_UNPAUSED: 'contractUnpaused',
  ERROR: 'error',
  CONNECTION_STATUS_CHANGED: 'connectionStatusChanged'
} as const;

// 导出支付状态
export const PaymentStatus = {
  PENDING: 'Pending',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  PARTIAL: 'Partial',
  REFUNDING: 'Refunding'
} as const;

// 导出支付类型
export const PaymentType = {
  REGULAR: 'Regular',
  SUBSCRIPTION: 'Subscription',
  INSTALLMENT: 'Installment',
  ESCROW: 'Escrow'
} as const;

// 导出交易状态
export const TransactionStatus = {
  PENDING: 'pending',
  SUCCESS: 'success',
  ERROR: 'error',
  FINALIZED: 'finalized'
} as const;

// 导出日志级别
export const LogLevel = LOG_LEVELS;
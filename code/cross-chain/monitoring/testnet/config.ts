/**
 * 跨链交易状态监控系统配置文件
 */

import {
  MonitoringConfig,
  ChainConfig,
  TimeoutConfig,
  RetryConfig,
  AlertConfig,
  DatabaseConfig,
  ApiConfig,
  DashboardConfig
} from './types.js';

/**
 * 默认链配置
 */
export const DEFAULT_CHAIN_CONFIGS: ChainConfig[] = [
  {
    name: 'polkadot',
    type: 'polkadot',
    endpoint: process.env.POLKADOT_WS_ENDPOINT || 'ws://localhost:9944',
    confirmations: 2,
    blockTime: 6000, // 6秒
    enabled: true
  },
  {
    name: 'ethereum',
    type: 'ethereum',
    endpoint: process.env.ETHEREUM_RPC_ENDPOINT || 'http://localhost:8545',
    confirmations: 12,
    blockTime: 15000, // 15秒
    enabled: true
  },
  {
    name: 'polkadot-westend',
    type: 'polkadot',
    endpoint: process.env.POLKADOT_WESTEND_WS_ENDPOINT || 'wss://westend-rpc.polkadot.io',
    confirmations: 2,
    blockTime: 6000,
    enabled: process.env.ENABLE_WESTEND === 'true'
  },
  {
    name: 'ethereum-sepolia',
    type: 'ethereum',
    endpoint: process.env.ETHEREUM_SEPOLIA_RPC_ENDPOINT || 'https://sepolia.infura.io/v3/YOUR_INFURA_KEY',
    confirmations: 12,
    blockTime: 15000,
    enabled: process.env.ENABLE_SEPOLIA === 'true'
  }
];

/**
 * 默认超时配置
 */
export const DEFAULT_TIMEOUT_CONFIG: TimeoutConfig = {
  transactionTimeout: parseInt(process.env.TRANSACTION_TIMEOUT || '300000'), // 5分钟
  confirmationTimeout: parseInt(process.env.CONFIRMATION_TIMEOUT || '1800000'), // 30分钟
  checkInterval: parseInt(process.env.CHECK_INTERVAL || '10000'), // 10秒
  maxTimeout: parseInt(process.env.MAX_TIMEOUT || '3600000') // 1小时
};

/**
 * 默认重试配置
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: parseInt(process.env.MAX_RETRIES || '3'),
  baseDelay: parseInt(process.env.RETRY_BASE_DELAY || '1000'), // 1秒
  maxDelay: parseInt(process.env.RETRY_MAX_DELAY || '30000'), // 30秒
  backoffMultiplier: parseFloat(process.env.RETRY_BACKOFF_MULTIPLIER || '2.0'),
  retryableStates: ['pending', 'confirming'] as any
};

/**
 * 默认告警配置
 */
export const DEFAULT_ALERT_CONFIG: AlertConfig = {
  enabled: process.env.ALERTS_ENABLED === 'true',
  channels: [
    {
      type: 'email',
      config: {
        smtp: {
          host: process.env.SMTP_HOST || 'localhost',
          port: parseInt(process.env.SMTP_PORT || '587'),
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER || '',
            pass: process.env.SMTP_PASS || ''
          }
        },
        from: process.env.ALERT_EMAIL_FROM || 'monitor@crosschain.local',
        recipients: process.env.ALERT_EMAIL_RECIPIENTS?.split(',') || []
      },
      enabled: process.env.EMAIL_ALERTS_ENABLED === 'true'
    },
    {
      type: 'webhook',
      config: {
        url: process.env.WEBHOOK_URL || '',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': process.env.WEBHOOK_AUTH || ''
        }
      },
      enabled: process.env.WEBHOOK_ALERTS_ENABLED === 'true'
    },
    {
      type: 'slack',
      config: {
        webhookUrl: process.env.SLACK_WEBHOOK_URL || '',
        channel: process.env.SLACK_CHANNEL || '#alerts',
        username: process.env.SLACK_USERNAME || 'CrossChain Monitor'
      },
      enabled: process.env.SLACK_ALERTS_ENABLED === 'true'
    },
    {
      type: 'telegram',
      config: {
        botToken: process.env.TELEGRAM_BOT_TOKEN || '',
        chatId: process.env.TELEGRAM_CHAT_ID || '',
        parseMode: 'Markdown'
      },
      enabled: process.env.TELEGRAM_ALERTS_ENABLED === 'true'
    }
  ],
  thresholds: {
    failedTransactionRate: parseFloat(process.env.FAILED_TRANSACTION_RATE_THRESHOLD || '0.1'), // 10%
    averageConfirmationTime: parseInt(process.env.AVERAGE_CONFIRMATION_TIME_THRESHOLD || '600000'), // 10分钟
    pendingTransactionCount: parseInt(process.env.PENDING_TRANSACTION_COUNT_THRESHOLD || '100'),
    errorRate: parseFloat(process.env.ERROR_RATE_THRESHOLD || '0.05') // 5%
  },
  cooldown: parseInt(process.env.ALERT_COOLDOWN || '300000') // 5分钟
};

/**
 * 默认数据库配置
 */
export const DEFAULT_DATABASE_CONFIG: DatabaseConfig = {
  type: (process.env.DB_TYPE as any) || 'sqlite',
  connection: process.env.DB_CONNECTION || './monitoring.db',
  maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '10'),
  retentionDays: parseInt(process.env.DB_RETENTION_DAYS || '30')
};

/**
 * 默认API配置
 */
export const DEFAULT_API_CONFIG: ApiConfig = {
  port: parseInt(process.env.API_PORT || '3001'),
  host: process.env.API_HOST || 'localhost',
  cors: process.env.API_CORS === 'true',
  rateLimit: {
    enabled: process.env.RATE_LIMIT_ENABLED !== 'false',
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '60000'), // 1分钟
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX || '100')
  }
};

/**
 * 默认仪表板配置
 */
export const DEFAULT_DASHBOARD_CONFIG: DashboardConfig = {
  enabled: process.env.DASHBOARD_ENABLED !== 'false',
  port: parseInt(process.env.DASHBOARD_PORT || '3000'),
  host: process.env.DASHBOARD_HOST || 'localhost',
  refreshInterval: parseInt(process.env.DASHBOARD_REFRESH_INTERVAL || '5000') // 5秒
};

/**
 * 完整监控配置
 */
export const DEFAULT_MONITORING_CONFIG: MonitoringConfig = {
  chains: DEFAULT_CHAIN_CONFIGS,
  timeout: DEFAULT_TIMEOUT_CONFIG,
  retry: DEFAULT_RETRY_CONFIG,
  alert: DEFAULT_ALERT_CONFIG,
  database: DEFAULT_DATABASE_CONFIG,
  api: DEFAULT_API_CONFIG,
  dashboard: DEFAULT_DASHBOARD_CONFIG
};

/**
 * 开发环境配置
 */
export const DEVELOPMENT_CONFIG: MonitoringConfig = {
  ...DEFAULT_MONITORING_CONFIG,
  chains: DEFAULT_CHAIN_CONFIGS.map(chain => ({
    ...chain,
    endpoint: getDevEndpoint(chain.name)
  })),
  timeout: {
    ...DEFAULT_TIMEOUT_CONFIG,
    transactionTimeout: 60000, // 1分钟用于测试
    confirmationTimeout: 120000 // 2分钟用于测试
  },
  alert: {
    ...DEFAULT_ALERT_CONFIG,
    enabled: false // 开发环境关闭告警
  }
};

/**
 * 测试环境配置
 */
export const TESTNET_CONFIG: MonitoringConfig = {
  ...DEFAULT_MONITORING_CONFIG,
  chains: [
    {
      name: 'polkadot-westend',
      type: 'polkadot',
      endpoint: 'wss://westend-rpc.polkadot.io',
      confirmations: 2,
      blockTime: 6000,
      enabled: true
    },
    {
      name: 'ethereum-sepolia',
      type: 'ethereum',
      endpoint: 'https://sepolia.infura.io/v3/YOUR_INFURA_KEY',
      confirmations: 12,
      blockTime: 15000,
      enabled: true
    }
  ],
  timeout: {
    ...DEFAULT_TIMEOUT_CONFIG,
    transactionTimeout: 600000, // 10分钟
    confirmationTimeout: 900000 // 15分钟
  },
  alert: {
    ...DEFAULT_ALERT_CONFIG,
    enabled: true,
    channels: [
      {
        type: 'webhook',
        config: {
          url: process.env.TESTNET_WEBHOOK_URL || '',
          headers: {
            'Content-Type': 'application/json'
          }
        },
        enabled: true
      }
    ]
  }
};

/**
 * 生产环境配置
 */
export const PRODUCTION_CONFIG: MonitoringConfig = {
  ...DEFAULT_MONITORING_CONFIG,
  chains: DEFAULT_CHAIN_CONFIGS.filter(chain => chain.name !== 'polkadot-westend' && chain.name !== 'ethereum-sepolia'),
  timeout: {
    ...DEFAULT_TIMEOUT_CONFIG,
    transactionTimeout: 900000, // 15分钟
    confirmationTimeout: 1800000 // 30分钟
  },
  alert: {
    ...DEFAULT_ALERT_CONFIG,
    enabled: true,
    channels: DEFAULT_ALERT_CONFIG.channels.filter(channel => channel.enabled)
  },
  database: {
    ...DEFAULT_DATABASE_CONFIG,
    type: 'postgresql',
    connection: process.env.POSTGRES_URL || 'postgresql://user:password@localhost:5432/monitoring',
    maxConnections: 20,
    retentionDays: 90
  }
};

/**
 * 获取开发环境端点
 */
function getDevEndpoint(chainName: string): string {
  const endpoints: Record<string, string> = {
    'polkadot': 'ws://localhost:9944',
    'ethereum': 'http://localhost:8545',
    'polkadot-westend': 'wss://westend-rpc.polkadot.io',
    'ethereum-sepolia': 'https://sepolia.infura.io/v3/YOUR_INFURA_KEY'
  };
  
  return process.env[`${chainName.toUpperCase()}_ENDPOINT`] || endpoints[chainName] || 'ws://localhost:9944';
}

/**
 * 根据环境变量获取配置
 */
export function getConfig(): MonitoringConfig {
  const environment = process.env.NODE_ENV || 'development';
  
  switch (environment) {
    case 'testnet':
      return TESTNET_CONFIG;
    case 'production':
      return PRODUCTION_CONFIG;
    case 'development':
    default:
      return DEVELOPMENT_CONFIG;
  }
}

/**
 * 验证配置
 */
export function validateConfig(config: MonitoringConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 验证链配置
  config.chains.forEach((chain, index) => {
    if (!chain.name) {
      errors.push(`Chain ${index}: name is required`);
    }
    if (!chain.endpoint) {
      errors.push(`Chain ${chain.name}: endpoint is required`);
    }
    if (chain.confirmations < 1) {
      errors.push(`Chain ${chain.name}: confirmations must be at least 1`);
    }
    if (chain.blockTime < 1000) {
      errors.push(`Chain ${chain.name}: blockTime must be at least 1000ms`);
    }
  });

  // 验证超时配置
  if (config.timeout.transactionTimeout < config.timeout.checkInterval) {
    errors.push('transactionTimeout must be greater than checkInterval');
  }
  if (config.timeout.confirmationTimeout < config.timeout.transactionTimeout) {
    errors.push('confirmationTimeout must be greater than transactionTimeout');
  }

  // 验证重试配置
  if (config.retry.maxRetries < 0) {
    errors.push('maxRetries must be non-negative');
  }
  if (config.retry.baseDelay < 0) {
    errors.push('baseDelay must be non-negative');
  }
  if (config.retry.maxDelay < config.retry.baseDelay) {
    errors.push('maxDelay must be greater than or equal to baseDelay');
  }

  // 验证告警配置
  if (config.alert.enabled) {
    const enabledChannels = config.alert.channels.filter(c => c.enabled);
    if (enabledChannels.length === 0) {
      errors.push('At least one alert channel must be enabled when alerts are enabled');
    }
  }

  // 验证数据库配置
  if (!['sqlite', 'postgresql', 'mysql'].includes(config.database.type)) {
    errors.push('database.type must be sqlite, postgresql, or mysql');
  }
  if (config.database.retentionDays < 1) {
    errors.push('database.retentionDays must be at least 1');
  }

  // 验证API配置
  if (config.api.port < 1 || config.api.port > 65535) {
    errors.push('api.port must be between 1 and 65535');
  }
  if (config.api.rateLimit.windowMs < 1000) {
    errors.push('api.rateLimit.windowMs must be at least 1000ms');
  }
  if (config.api.rateLimit.maxRequests < 1) {
    errors.push('api.rateLimit.maxRequests must be at least 1');
  }

  // 验证仪表板配置
  if (config.dashboard.enabled) {
    if (config.dashboard.port < 1 || config.dashboard.port > 65535) {
      errors.push('dashboard.port must be between 1 and 65535');
    }
    if (config.dashboard.refreshInterval < 1000) {
      errors.push('dashboard.refreshInterval must be at least 1000ms');
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 打印配置信息
 */
export function printConfig(config: MonitoringConfig): void {
  console.log('=== 跨链交易监控系统配置 ===');
  console.log(`环境: ${process.env.NODE_ENV || 'development'}`);
  console.log(`启用链: ${config.chains.filter(c => c.enabled).map(c => c.name).join(', ')}`);
  console.log(`交易超时: ${config.timeout.transactionTimeout}ms`);
  console.log(`确认超时: ${config.timeout.confirmationTimeout}ms`);
  console.log(`最大重试: ${config.retry.maxRetries}`);
  console.log(`告警启用: ${config.alert.enabled}`);
  console.log(`API端口: ${config.api.port}`);
  console.log(`仪表板端口: ${config.dashboard.port}`);
  console.log(`数据库类型: ${config.database.type}`);
  console.log('================================');
}

/**
 * 导出配置常量
 */
export const CONFIG_CONSTANTS = {
  DEFAULT_CHAIN_CONFIGS,
  DEFAULT_TIMEOUT_CONFIG,
  DEFAULT_RETRY_CONFIG,
  DEFAULT_ALERT_CONFIG,
  DEFAULT_DATABASE_CONFIG,
  DEFAULT_API_CONFIG,
  DEFAULT_DASHBOARD_CONFIG,
  DEFAULT_MONITORING_CONFIG,
  DEVELOPMENT_CONFIG,
  TESTNET_CONFIG,
  PRODUCTION_CONFIG
};
/**
 * X402 协议支付确认配置
 * 支持多链确认、超时重试、实时通知等机制
 */

export interface ConfirmationConfig {
  // 区块链网络配置
  networks: {
    ethereum: {
      chainId: number;
      rpcUrl: string;
      confirmations: number;
      blockTime: number; // 秒
      timeout: number; // 秒
    };
    polkadot: {
      endpoint: string;
      confirmations: number;
      blockTime: number; // 秒
      timeout: number; // 秒
    };
    assethub: {
      endpoint: string;
      confirmations: number;
      blockTime: number; // 秒
      timeout: number; // 秒
    };
  };

  // 超时和重试配置
  timeout: {
    initialDelay: number; // 初始延迟(毫秒)
    maxDelay: number; // 最大延迟(毫秒)
    maxRetries: number; // 最大重试次数
    backoffMultiplier: number; // 退避乘数
    jitter: boolean; // 是否启用抖动
  };

  // 确认配置
  confirmation: {
    minConfirmations: number; // 最小确认数
    maxConfirmations: number; // 最大确认数
    confirmationThreshold: number; // 确认阈值
    finalityThreshold: number; // 最终性阈值
  };

  // 通知配置
  notification: {
    enabled: boolean;
    channels: {
      websocket: {
        enabled: boolean;
        url?: string;
      };
      webhook: {
        enabled: boolean;
        url?: string;
        headers?: Record<string, string>;
      };
      email: {
        enabled: boolean;
        smtpConfig?: {
          host: string;
          port: number;
          username: string;
          password: string;
        };
      };
    };
    retryAttempts: number;
    retryDelay: number; // 毫秒
  };

  // 监控配置
  monitoring: {
    enabled: boolean;
    metricsInterval: number; // 秒
    healthCheckInterval: number; // 秒
    alertThresholds: {
      confirmationDelay: number; // 毫秒
      failureRate: number; // 百分比
      queueDepth: number;
    };
  };

  // 安全配置
  security: {
    signatureVerification: boolean;
    nonceValidation: boolean;
    rateLimiting: {
      enabled: boolean;
      maxRequests: number;
      windowMs: number;
    };
  };
}

export const DEFAULT_CONFIG: ConfirmationConfig = {
  networks: {
    ethereum: {
      chainId: 11155111, // Sepolia testnet
      rpcUrl: process.env.ETHEREUM_RPC_URL || 'https://sepolia.infura.io/v3/YOUR_KEY',
      confirmations: 12,
      blockTime: 12,
      timeout: 300
    },
    polkadot: {
      endpoint: process.env.POLKADOT_ENDPOINT || 'wss://westend-rpc.polkadot.io',
      confirmations: 10,
      blockTime: 6,
      timeout: 180
    },
    assethub: {
      endpoint: process.env.ASSETHUB_ENDPOINT || 'wss://westend-asset-hub-rpc.polkadot.io',
      confirmations: 10,
      blockTime: 6,
      timeout: 180
    }
  },
  timeout: {
    initialDelay: 1000,
    maxDelay: 30000,
    maxRetries: 5,
    backoffMultiplier: 2,
    jitter: true
  },
  confirmation: {
    minConfirmations: 3,
    maxConfirmations: 20,
    confirmationThreshold: 0.8,
    finalityThreshold: 0.95
  },
  notification: {
    enabled: true,
    channels: {
      websocket: {
        enabled: true,
        url: process.env.WEBSOCKET_URL || 'ws://localhost:8080'
      },
      webhook: {
        enabled: false
      },
      email: {
        enabled: false
      }
    },
    retryAttempts: 3,
    retryDelay: 5000
  },
  monitoring: {
    enabled: true,
    metricsInterval: 30,
    healthCheckInterval: 60,
    alertThresholds: {
      confirmationDelay: 60000,
      failureRate: 5,
      queueDepth: 100
    }
  },
  security: {
    signatureVerification: true,
    nonceValidation: true,
    rateLimiting: {
      enabled: true,
      maxRequests: 1000,
      windowMs: 60000
    }
  }
};

export class ConfigManager {
  private config: ConfirmationConfig;

  constructor(config?: Partial<ConfirmationConfig>) {
    this.config = this.mergeConfig(config || {});
  }

  private mergeConfig(userConfig: Partial<ConfirmationConfig>): ConfirmationConfig {
    return {
      ...DEFAULT_CONFIG,
      ...userConfig,
      networks: {
        ethereum: { ...DEFAULT_CONFIG.networks.ethereum, ...userConfig.networks?.ethereum },
        polkadot: { ...DEFAULT_CONFIG.networks.polkadot, ...userConfig.networks?.polkadot },
        assethub: { ...DEFAULT_CONFIG.networks.assethub, ...userConfig.networks?.assethub }
      },
      timeout: { ...DEFAULT_CONFIG.timeout, ...userConfig.timeout },
      confirmation: { ...DEFAULT_CONFIG.confirmation, ...userConfig.confirmation },
      notification: { ...DEFAULT_CONFIG.notification, ...userConfig.notification },
      monitoring: { ...DEFAULT_CONFIG.monitoring, ...userConfig.monitoring },
      security: { ...DEFAULT_CONFIG.security, ...userConfig.security }
    };
  }

  public getConfig(): ConfirmationConfig {
    return this.config;
  }

  public updateConfig(updates: Partial<ConfirmationConfig>): void {
    this.config = this.mergeConfig(updates);
  }

  public validateConfig(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 验证网络配置
    if (!this.config.networks.ethereum.rpcUrl) {
      errors.push('Ethereum RPC URL is required');
    }
    if (!this.config.networks.polkadot.endpoint) {
      errors.push('Polkadot endpoint is required');
    }

    // 验证超时配置
    if (this.config.timeout.maxRetries < 0) {
      errors.push('Max retries must be non-negative');
    }
    if (this.config.timeout.initialDelay <= 0) {
      errors.push('Initial delay must be positive');
    }

    // 验证确认配置
    if (this.config.confirmation.minConfirmations <= 0) {
      errors.push('Min confirmations must be positive');
    }
    if (this.config.confirmation.maxConfirmations < this.config.confirmation.minConfirmations) {
      errors.push('Max confirmations must be >= min confirmations');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
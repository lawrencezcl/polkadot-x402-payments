/**
 * 跨链支付系统配置文件
 * 包含所有组件的配置选项
 */

export interface CrossChainSystemConfig {
  // 系统基础配置
  system: {
    name: string;
    version: string;
    environment: 'development' | 'staging' | 'production';
    debug: boolean;
  };

  // 波卡链配置
  polkadot: {
    endpoint: string;
    chainId: string;
    parachainId: number;
    wsEndpoint: string;
    confirmationDepth: number;
    timeoutMs: number;
  };

  // 以太坊配置
  ethereum: {
    endpoint: string;
    chainId: number;
    bridgeAddress: string;
    confirmationDepth: number;
    gasPrice: string;
    gasLimit: number;
    timeoutMs: number;
  };

  // 安全配置
  security: {
    maxTransferAmount: string;
    minConfirmations: number;
    emergencyStopEnabled: boolean;
    whitelistEnabled: boolean;
    blacklistEnabled: boolean;
    rateLimiting: {
      enabled: boolean;
      maxTransfersPerHour: number;
      maxAmountPerHour: string;
    };
    validationRules: {
      requireKYC: boolean;
      allowAnonymous: boolean;
      maxDailyTransfers: number;
    };
    encryption: {
      algorithm: string;
      keyLength: number;
    };
  };

  // 性能优化配置
  performance: {
    batchSize: number;
    retryAttempts: number;
    timeoutMs: number;
    cacheSize: number;
    concurrencyLimit: number;
    circuitBreaker: {
      enabled: boolean;
      failureThreshold: number;
      resetTimeout: number;
    };
    rateLimit: {
      enabled: boolean;
      maxRequests: number;
      windowMs: number;
    };
  };

  // 监控配置
  monitoring: {
    metrics: {
      enabled: boolean;
      interval: number;
      retention: number;
    };
    alerts: {
      enabled: boolean;
      thresholds: {
        errorRate: number;
        responseTime: number;
        throughput: number;
        memoryUsage: number;
        cpuUsage: number;
      };
      channels: {
        email?: string[];
        webhook?: string;
        slack?: string;
      };
    };
    logging: {
      level: 'debug' | 'info' | 'warn' | 'error';
      enabled: boolean;
      output: 'console' | 'file' | 'database';
      file?: string;
    };
  };

  // 数据库配置
  database: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    ssl: boolean;
    pool: {
      min: number;
      max: number;
      acquireTimeoutMillis: number;
      createTimeoutMillis: number;
      destroyTimeoutMillis: number;
      idleTimeoutMillis: number;
      reapIntervalMillis: number;
      createRetryIntervalMillis: number;
    };
  };

  // 缓存配置
  cache: {
    type: 'redis' | 'memory';
    redis?: {
      host: string;
      port: number;
      password?: string;
      db: number;
      keyPrefix: string;
    };
    memory: {
      maxSize: number;
      ttl: number;
    };
  };

  // API配置
  api: {
    port: number;
    host: string;
    cors: {
      origin: string[];
      credentials: boolean;
    };
    rateLimit: {
      windowMs: number;
      max: number;
    };
    timeout: number;
  };

  // 跨链桥配置
  bridge: {
    supportedAssets: string[];
    minTransferAmount: string;
    maxTransferAmount: string;
    feeRate: number;
    feeMinimum: string;
    confirmationTimeout: number;
  };

  // XCM配置
  xcm: {
    version: number;
    maxInstructions: number;
    weightLimit: string;
    feeAsset: string;
    feeAmount: string;
  };
}

// 默认配置
export const defaultConfig: CrossChainSystemConfig = {
  system: {
    name: 'Cross-Chain Payment System',
    version: '1.0.0',
    environment: 'development',
    debug: true
  },

  polkadot: {
    endpoint: process.env.POLKADOT_ENDPOINT || 'ws://localhost:9944',
    chainId: process.env.POLKADOT_CHAIN_ID || 'polkadot',
    parachainId: parseInt(process.env.POLKADOT_PARACHAIN_ID || '0'),
    wsEndpoint: process.env.POLKADOT_WS_ENDPOINT || 'ws://localhost:9944',
    confirmationDepth: 2,
    timeoutMs: 30000
  },

  ethereum: {
    endpoint: process.env.ETHEREUM_ENDPOINT || 'http://localhost:8545',
    chainId: parseInt(process.env.ETHEREUM_CHAIN_ID || '1'),
    bridgeAddress: process.env.ETHEREUM_BRIDGE_ADDRESS || '0x0000000000000000000000000000000000000000',
    confirmationDepth: 12,
    gasPrice: '20000000000', // 20 gwei
    gasLimit: 21000,
    timeoutMs: 30000
  },

  security: {
    maxTransferAmount: '1000000',
    minConfirmations: 3,
    emergencyStopEnabled: true,
    whitelistEnabled: true,
    blacklistEnabled: true,
    rateLimiting: {
      enabled: true,
      maxTransfersPerHour: 100,
      maxAmountPerHour: '100000'
    },
    validationRules: {
      requireKYC: false,
      allowAnonymous: true,
      maxDailyTransfers: 1000
    },
    encryption: {
      algorithm: 'aes-256-cbc',
      keyLength: 32
    }
  },

  performance: {
    batchSize: 10,
    retryAttempts: 3,
    timeoutMs: 30000,
    cacheSize: 1000,
    concurrencyLimit: 10,
    circuitBreaker: {
      enabled: true,
      failureThreshold: 5,
      resetTimeout: 60000
    },
    rateLimit: {
      enabled: true,
      maxRequests: 100,
      windowMs: 60000
    }
  },

  monitoring: {
    metrics: {
      enabled: true,
      interval: 10000,
      retention: 24
    },
    alerts: {
      enabled: true,
      thresholds: {
        errorRate: 0.05,
        responseTime: 5000,
        throughput: 10,
        memoryUsage: 0.8,
        cpuUsage: 0.8
      },
      channels: {
        email: [],
        webhook: '',
        slack: ''
      }
    },
    logging: {
      level: 'info',
      enabled: true,
      output: 'console'
    }
  },

  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'crosschain',
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    ssl: false,
    pool: {
      min: 5,
      max: 20,
      acquireTimeoutMillis: 30000,
      createTimeoutMillis: 30000,
      destroyTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200
    }
  },

  cache: {
    type: 'memory',
    memory: {
      maxSize: 1000,
      ttl: 300000
    }
  },

  api: {
    port: parseInt(process.env.API_PORT || '3000'),
    host: process.env.API_HOST || 'localhost',
    cors: {
      origin: ['http://localhost:3000', 'http://localhost:5173'],
      credentials: true
    },
    rateLimit: {
      windowMs: 60000,
      max: 100
    },
    timeout: 30000
  },

  bridge: {
    supportedAssets: [
      '0x0000000000000000000000000000000000000000', // ETH
      '0xA0b86a33E6417aB4a8d3F6e3C5f8A5b8e1C9d7F2', // 示例代币
      'DOT', // 波卡原生代币
      'KSM'  // 草间弥生原生代币
    ],
    minTransferAmount: '0.001',
    maxTransferAmount: '1000000',
    feeRate: 0.001,
    feeMinimum: '0.001',
    confirmationTimeout: 300000
  },

  xcm: {
    version: 2,
    maxInstructions: 10,
    weightLimit: 'Unlimited',
    feeAsset: 'DOT',
    feeAmount: '1000000000'
  }
};

// 环境特定配置
export const getEnvironmentConfig = (): CrossChainSystemConfig => {
  const env = process.env.NODE_ENV || 'development';
  
  switch (env) {
    case 'production':
      return {
        ...defaultConfig,
        system: {
          ...defaultConfig.system,
          environment: 'production',
          debug: false
        },
        monitoring: {
          ...defaultConfig.monitoring,
          logging: {
            ...defaultConfig.monitoring.logging,
            level: 'warn',
            output: 'file',
            file: './logs/crosschain.log'
          }
        },
        performance: {
          ...defaultConfig.performance,
          batchSize: 50,
          cacheSize: 10000
        }
      };

    case 'staging':
      return {
        ...defaultConfig,
        system: {
          ...defaultConfig.system,
          environment: 'staging',
          debug: true
        },
        monitoring: {
          ...defaultConfig.monitoring,
          alerts: {
            ...defaultConfig.monitoring.alerts,
            channels: {
              ...defaultConfig.monitoring.alerts.channels,
              webhook: process.env.ALERT_WEBHOOK_URL
            }
          }
        }
      };

    case 'development':
    default:
      return {
        ...defaultConfig,
        system: {
          ...defaultConfig.system,
          environment: 'development',
          debug: true
        },
        monitoring: {
          ...defaultConfig.monitoring,
          logging: {
            ...defaultConfig.monitoring.logging,
            level: 'debug',
            output: 'console'
          }
        }
      };
  }
};

// 配置验证
export const validateConfig = (config: CrossChainSystemConfig): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];

  // 验证必需的配置项
  if (!config.polkadot.endpoint) {
    errors.push('缺少波卡端点配置');
  }

  if (!config.ethereum.endpoint) {
    errors.push('缺少以太坊端点配置');
  }

  if (!config.ethereum.bridgeAddress || config.ethereum.bridgeAddress === '0x0000000000000000000000000000000000000000') {
    errors.push('缺少有效的以太坊桥接地址配置');
  }

  if (parseFloat(config.security.maxTransferAmount) <= 0) {
    errors.push('最大转移金额必须大于0');
  }

  if (config.security.minConfirmations < 1) {
    errors.push('最小确认数必须大于等于1');
  }

  if (config.performance.batchSize < 1 || config.performance.batchSize > 1000) {
    errors.push('批处理大小必须在1-1000之间');
  }

  if (config.performance.timeoutMs < 1000) {
    errors.push('超时时间必须大于等于1000毫秒');
  }

  if (config.monitoring.metrics.interval < 1000) {
    errors.push('监控间隔必须大于等于1000毫秒');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

// 配置合并工具
export const mergeConfig = (baseConfig: CrossChainSystemConfig, overrides: Partial<CrossChainSystemConfig>): CrossChainSystemConfig => {
  return {
    ...baseConfig,
    ...overrides,
    system: {
      ...baseConfig.system,
      ...overrides.system
    },
    polkadot: {
      ...baseConfig.polkadot,
      ...overrides.polkadot
    },
    ethereum: {
      ...baseConfig.ethereum,
      ...overrides.ethereum
    },
    security: {
      ...baseConfig.security,
      ...overrides.security,
      rateLimiting: {
        ...baseConfig.security.rateLimiting,
        ...overrides.security?.rateLimiting
      },
      validationRules: {
        ...baseConfig.security.validationRules,
        ...overrides.security?.validationRules
      }
    },
    performance: {
      ...baseConfig.performance,
      ...overrides.performance,
      circuitBreaker: {
        ...baseConfig.performance.circuitBreaker,
        ...overrides.performance?.circuitBreaker
      },
      rateLimit: {
        ...baseConfig.performance.rateLimit,
        ...overrides.performance?.rateLimit
      }
    },
    monitoring: {
      ...baseConfig.monitoring,
      ...overrides.monitoring,
      metrics: {
        ...baseConfig.monitoring.metrics,
        ...overrides.monitoring?.metrics
      },
      alerts: {
        ...baseConfig.monitoring.alerts,
        ...overrides.monitoring?.alerts,
        thresholds: {
          ...baseConfig.monitoring.alerts.thresholds,
          ...overrides.monitoring?.alerts?.thresholds
        }
      },
      logging: {
        ...baseConfig.monitoring.logging,
        ...overrides.monitoring?.logging
      }
    }
  };
};
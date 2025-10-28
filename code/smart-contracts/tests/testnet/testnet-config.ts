/**
 * 测试网专用配置文件
 * 配置测试网环境、网络端点、合约地址和测试参数
 */

export interface TestnetConfig {
  // 测试网网络配置
  networks: {
    polkadot: {
      name: string;
      endpoint: string;
      wsEndpoint: string;
      chainId: number;
      timeout: number;
      explorerUrl: string;
    };
    kusama: {
      name: string;
      endpoint: string;
      wsEndpoint: string;
      chainId: number;
      timeout: number;
      explorerUrl: string;
    };
    westend: {
      name: string;
      endpoint: string;
      wsEndpoint: string;
      chainId: number;
      timeout: number;
      explorerUrl: string;
    };
    rococo: {
      name: string;
      endpoint: string;
      wsEndpoint: string;
      chainId: number;
      timeout: number;
      explorerUrl: string;
    };
  };

  // 合约地址配置
  contracts: {
    x402Payment: {
      [network: string]: {
        address: string;
        abiPath: string;
        blockNumber: number;
        verified: boolean;
      };
    };
    x402PaymentV2: {
      [network: string]: {
        address: string;
        abiPath: string;
        blockNumber: number;
        verified: boolean;
      };
    };
  };

  // 测试账户配置
  accounts: {
    admin: {
      mnemonic: string;
      address: string;
      network: string;
    };
    users: Array<{
      mnemonic: string;
      address: string;
      network: string;
      balance: string;
    }>;
    relayers: Array<{
      mnemonic: string;
      address: string;
      network: string;
      stake: string;
    }>;
  };

  // 跨网络测试配置
  crossNetwork: {
    supportedNetworks: string[];
    bridgeContracts: {
      [key: string]: {
        [network: string]: string;
      };
    };
    minConfirmations: {
      [network: string]: number;
    };
    operationTimeout: number;
    retryAttempts: number;
  };

  // 安全测试配置
  security: {
    enableSecurityTests: boolean;
    vulnerabilityTests: {
      reentrancy: boolean;
      overflow: boolean;
      accessControl: boolean;
      timestamp: boolean;
      denialOfService: boolean;
    };
    permissionTests: {
      adminOnly: boolean;
      roleBased: boolean;
      multiSig: boolean;
    };
    fuzzingTests: {
      enabled: boolean;
      iterations: number;
      maxValue: bigint;
    };
  };

  // 性能测试配置
  performance: {
    loadTest: {
      duration: number; // 秒
      concurrentUsers: number[];
      rampUpTime: number; // 秒
      operationsPerSecond: number;
    };
    stressTest: {
      maxUsers: number;
      duration: number; // 秒
      failureThreshold: number; // 百分比
    };
    enduranceTest: {
      duration: number; // 小时
      monitoringInterval: number; // 秒
    };
    benchmarks: {
      responseTime: {
        p50: number; // 毫秒
        p95: number; // 毫秒
        p99: number; // 毫秒
      };
      throughput: {
        min: number; // ops/sec
        target: number; // ops/sec
        max: number; // ops/sec
      };
      resourceUsage: {
        cpu: {
          warning: number; // 百分比
          critical: number; // 百分比
        };
        memory: {
          warning: number; // MB
          critical: number; // MB
        };
      };
    };
  };

  // 报告配置
  reporting: {
    outputDirectory: string;
    formats: {
      json: boolean;
      html: boolean;
      csv: boolean;
      pdf: boolean;
    };
    includeMetrics: {
      performance: boolean;
      security: boolean;
      coverage: boolean;
      recommendations: boolean;
    };
    retention: {
      days: number;
      maxReports: number;
    };
  };

  // 环境配置
  environment: {
    testnet: boolean;
    debugMode: boolean;
    logLevel: 'error' | 'warn' | 'info' | 'debug';
    parallelExecution: boolean;
    maxRetries: number;
    retryDelay: number;
    timeoutMultiplier: number;
  };
}

// 默认测试网配置
export const defaultTestnetConfig: TestnetConfig = {
  networks: {
    polkadot: {
      name: 'Polkadot Mainnet',
      endpoint: 'wss://rpc.polkadot.io',
      wsEndpoint: 'wss://rpc.polkadot.io',
      chainId: 0,
      timeout: 30000,
      explorerUrl: 'https://polkadot.subscan.io'
    },
    kusama: {
      name: 'Kusama Canary Network',
      endpoint: 'wss://kusama-rpc.polkadot.io',
      wsEndpoint: 'wss://kusama-rpc.polkadot.io',
      chainId: 2,
      timeout: 30000,
      explorerUrl: 'https://kusama.subscan.io'
    },
    westend: {
      name: 'Westend Test Network',
      endpoint: 'wss://westend-rpc.polkadot.io',
      wsEndpoint: 'wss://westend-rpc.polkadot.io',
      chainId: 42,
      timeout: 20000,
      explorerUrl: 'https://westend.subscan.io'
    },
    rococo: {
      name: 'Rococo Test Network',
      endpoint: 'wss://rococo-rpc.polkadot.io',
      wsEndpoint: 'wss://rococo-rpc.polkadot.io',
      chainId: 41,
      timeout: 20000,
      explorerUrl: 'https://rococo.subscan.io'
    }
  },

  contracts: {
    x402Payment: {
      westend: {
        address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        abiPath: '../compiled/abi_x402_payment_westend.json',
        blockNumber: 1500000,
        verified: true
      },
      rococo: {
        address: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
        abiPath: '../compiled/abi_x402_payment_rococo.json',
        blockNumber: 800000,
        verified: true
      }
    },
    x402PaymentV2: {
      westend: {
        address: '5FLSigC9HGRKVhB9FiRM4yqiA3K21BYB1kDfSuLm8nUcp2o5x6',
        abiPath: '../compiled/abi_x402_payment_v2_westend.json',
        blockNumber: 1600000,
        verified: true
      },
      rococo: {
        address: '5DAAnrj7VHTznn2QWBemMoBw39yFmW1RvuMAedYF1P2jY62aLL',
        abiPath: '../compiled/abi_x402_payment_v2_rococo.json',
        blockNumber: 900000,
        verified: true
      }
    }
  },

  accounts: {
    admin: {
      mnemonic: '//Alice',
      address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      network: 'westend'
    },
    users: [
      {
        mnemonic: '//Bob',
        address: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
        network: 'westend',
        balance: '1000000000000' // 1 WND
      },
      {
        mnemonic: '//Charlie',
        address: '5FLSigC9HGRKVhB9FiRM4yqiA3K21BYB1kDfSuLm8nUcp2o5x6',
        network: 'westend',
        balance: '500000000000' // 0.5 WND
      },
      {
        mnemonic: '//Dave',
        address: '5DAAnrj7VHTznn2QWBemMoBw39yFmW1RvuMAedYF1P2jY62aLL',
        network: 'rococo',
        balance: '2000000000000' // 2 ROC
      }
    ],
    relayers: [
      {
        mnemonic: '//Eve',
        address: '5G9aJhviZw2b5k1eM6N9WoxGoKiLvuVqcAHYk1cHu9mmjK8f',
        network: 'westend',
        stake: '100000000000' // 0.1 WND
      },
      {
        mnemonic: '//Ferdie',
        address: '5HgwM46U4Hz1adtCbUWOAPJvsdDH1gVBkFHX1dRq1wbVTL5x',
        network: 'rococo',
        stake: '50000000000' // 0.05 ROC
      }
    ]
  },

  crossNetwork: {
    supportedNetworks: ['westend', 'rococo'],
    bridgeContracts: {
      x402Payment: {
        westend: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        rococo: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty'
      }
    },
    minConfirmations: {
      westend: 6,
      rococo: 3
    },
    operationTimeout: 1800000, // 30分钟
    retryAttempts: 3
  },

  security: {
    enableSecurityTests: true,
    vulnerabilityTests: {
      reentrancy: true,
      overflow: true,
      accessControl: true,
      timestamp: true,
      denialOfService: true
    },
    permissionTests: {
      adminOnly: true,
      roleBased: true,
      multiSig: true
    },
    fuzzingTests: {
      enabled: true,
      iterations: 1000,
      maxValue: 1000000000000n // 1T
    }
  },

  performance: {
    loadTest: {
      duration: 300, // 5分钟
      concurrentUsers: [10, 25, 50, 100],
      rampUpTime: 60, // 1分钟
      operationsPerSecond: 20
    },
    stressTest: {
      maxUsers: 500,
      duration: 600, // 10分钟
      failureThreshold: 5 // 5%
    },
    enduranceTest: {
      duration: 2, // 2小时
      monitoringInterval: 30 // 30秒
    },
    benchmarks: {
      responseTime: {
        p50: 100, // 100ms
        p95: 500, // 500ms
        p99: 1000 // 1s
      },
      throughput: {
        min: 10, // 10 ops/sec
        target: 50, // 50 ops/sec
        max: 200 // 200 ops/sec
      },
      resourceUsage: {
        cpu: {
          warning: 70, // 70%
          critical: 90 // 90%
        },
        memory: {
          warning: 512, // 512MB
          critical: 1024 // 1GB
        }
      }
    }
  },

  reporting: {
    outputDirectory: './reports/testnet',
    formats: {
      json: true,
      html: true,
      csv: true,
      pdf: false
    },
    includeMetrics: {
      performance: true,
      security: true,
      coverage: true,
      recommendations: true
    },
    retention: {
      days: 30,
      maxReports: 100
    }
  },

  environment: {
    testnet: true,
    debugMode: false,
    logLevel: 'info',
    parallelExecution: true,
    maxRetries: 3,
    retryDelay: 2000,
    timeoutMultiplier: 2
  }
};

// 环境变量覆盖配置
export function loadTestnetConfigFromEnvironment(): Partial<TestnetConfig> {
  const envConfig: Partial<TestnetConfig> = {};

  // 网络配置
  if (process.env.TESTNET_NETWORK) {
    const network = process.env.TESTNET_NETWORK;
    envConfig.networks = {
      ...envConfig.networks,
      [network]: {
        ...envConfig.networks?.[network as keyof typeof envConfig.networks],
        endpoint: process.env.TESTNET_ENDPOINT || '',
        wsEndpoint: process.env.TESTNET_WS_ENDPOINT || ''
      }
    };
  }

  // 环境配置
  if (process.env.TESTNET_DEBUG_MODE === 'true') {
    envConfig.environment = {
      ...envConfig.environment,
      debugMode: true,
      logLevel: 'debug'
    };
  }

  // 合约配置
  if (process.env.TESTNET_CONTRACT_ADDRESS) {
    const network = process.env.TESTNET_NETWORK || 'westend';
    envConfig.contracts = {
      ...envConfig.contracts,
      x402Payment: {
        ...envConfig.contracts?.x402Payment,
        [network]: {
          ...envConfig.contracts?.x402Payment?.[network],
          address: process.env.TESTNET_CONTRACT_ADDRESS
        }
      }
    };
  }

  // 性能测试配置
  if (process.env.TESTNET_CONCURRENT_USERS) {
    const users = process.env.TESTNET_CONCURRENT_USERS.split(',').map(u => parseInt(u.trim()));
    envConfig.performance = {
      ...envConfig.performance,
      loadTest: {
        ...envConfig.performance?.loadTest,
        concurrentUsers: users
      }
    };
  }

  return envConfig;
}

// 合并配置
export function mergeTestnetConfig(
  baseConfig: TestnetConfig, 
  overrideConfig: Partial<TestnetConfig>
): TestnetConfig {
  return {
    ...baseConfig,
    ...overrideConfig,
    networks: {
      ...baseConfig.networks,
      ...overrideConfig.networks
    },
    contracts: {
      x402Payment: {
        ...baseConfig.contracts.x402Payment,
        ...overrideConfig.contracts?.x402Payment
      },
      x402PaymentV2: {
        ...baseConfig.contracts.x402PaymentV2,
        ...overrideConfig.contracts?.x402PaymentV2
      }
    },
    accounts: {
      ...baseConfig.accounts,
      ...overrideConfig.accounts
    },
    crossNetwork: {
      ...baseConfig.crossNetwork,
      ...overrideConfig.crossNetwork
    },
    security: {
      ...baseConfig.security,
      ...overrideConfig.security
    },
    performance: {
      ...baseConfig.performance,
      ...overrideConfig.performance
    },
    reporting: {
      ...baseConfig.reporting,
      ...overrideConfig.reporting
    },
    environment: {
      ...baseConfig.environment,
      ...overrideConfig.environment
    }
  };
}

// 获取测试网配置
export function getTestnetConfig(): TestnetConfig {
  const envConfig = loadTestnetConfigFromEnvironment();
  return mergeTestnetConfig(defaultTestnetConfig, envConfig);
}

// 验证配置
export function validateTestnetConfig(config: TestnetConfig): { 
  valid: boolean; 
  errors: string[]; 
  warnings: string[]; 
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 验证网络配置
  Object.entries(config.networks).forEach(([name, network]) => {
    if (!network.endpoint) {
      errors.push(`${name} 网络端点未配置`);
    }
    if (!network.wsEndpoint) {
      warnings.push(`${name} WebSocket端点未配置，将使用HTTP端点`);
    }
  });

  // 验证合约配置
  Object.entries(config.contracts.x402Payment).forEach(([network, contract]) => {
    if (!contract.address) {
      errors.push(`X402 Payment合约在${network}网络上的地址未配置`);
    }
    if (!contract.verified) {
      warnings.push(`X402 Payment合约在${network}网络上未验证`);
    }
  });

  // 验证账户配置
  if (!config.accounts.admin.address) {
    errors.push('管理员账户地址未配置');
  }

  if (config.accounts.users.length === 0) {
    warnings.push('未配置测试用户账户');
  }

  // 验证性能配置
  if (config.performance.loadTest.concurrentUsers.length === 0) {
    errors.push('未配置并发用户数量');
  }

  if (config.performance.loadTest.duration <= 0) {
    errors.push('负载测试持续时间必须大于0');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

// 配置常量
export const TESTNET_CONSTANTS = {
  // 网络常量
  NETWORKS: {
    WESTEND: 'westend',
    ROCOCO: 'rococo',
    POLKADOT: 'polkadot',
    KUSAMA: 'kusama'
  },

  // 测试网特有常量
  TOKEN_DECIMALS: {
    WESTEND: 12, // WND
    ROCOCO: 12   // ROC
  },

  // Gas限制
  GAS_LIMITS: {
    BASIC_OPERATION: 500000,
    COMPLEX_OPERATION: 1000000,
    BATCH_OPERATION: 2000000,
    CROSS_CHAIN_OPERATION: 3000000
  },

  // 超时时间
  TIMEOUTS: {
    SHORT: 10000,      // 10秒
    MEDIUM: 60000,     // 1分钟
    LONG: 300000,      // 5分钟
    VERY_LONG: 900000, // 15分钟
    CROSS_CHAIN: 1800000 // 30分钟
  },

  // 重试配置
  RETRY_CONFIG: {
    MAX_RETRIES: 5,
    RETRY_DELAY: 2000,
    EXPONENTIAL_BACKOFF: true,
    BACKOFF_MULTIPLIER: 2
  },

  // 性能阈值
  PERFORMANCE_THRESHOLDS: {
    MAX_RESPONSE_TIME: 2000,    // 2秒
    MIN_THROUGHPUT: 5,          // 5 ops/sec
    MAX_ERROR_RATE: 0.10,       // 10%
    MAX_CPU_USAGE: 0.85,        // 85%
    MAX_MEMORY_USAGE: 1024      // 1GB
  },

  // 安全阈值
  SECURITY_THRESHOLDS: {
    MAX_VULNERABILITY_SCORE: 0.05, // 5%
    MIN_ACCESS_CONTROL_SCORE: 0.95, // 95%
    MAX_REENTRANCY_RISK: 0.01      // 1%
  }
};

export default {
  defaultTestnetConfig,
  loadTestnetConfigFromEnvironment,
  mergeTestnetConfig,
  getTestnetConfig,
  validateTestnetConfig,
  TESTNET_CONSTANTS
};
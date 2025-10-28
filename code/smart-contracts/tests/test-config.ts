/**
 * 测试配置文件
 * 配置测试环境、参数和选项
 */

export interface TestConfig {
  // 网络配置
  network: {
    polkadot: {
      endpoint: string;
      wsEndpoint: string;
      timeout: number;
    };
    kusama: {
      endpoint: string;
      wsEndpoint: string;
      timeout: number;
    };
    local: {
      endpoint: string;
      wsEndpoint: string;
      timeout: number;
    };
  };

  // 测试环境配置
  environment: {
    testnet: boolean;
    debugMode: boolean;
    logLevel: 'error' | 'warn' | 'info' | 'debug';
    parallelExecution: boolean;
    maxRetries: number;
    retryDelay: number;
  };

  // 合约配置
  contracts: {
    x402Payment: {
      address: string;
      abiPath: string;
      gasLimit: number;
      storageDepositLimit: bigint | null;
    };
    x402PaymentV2: {
      address: string;
      abiPath: string;
      gasLimit: number;
      storageDepositLimit: bigint | null;
    };
  };

  // 账户配置
  accounts: {
    admin: {
      mnemonic: string;
      address: string;
    };
    users: {
      mnemonic: string;
      address: string;
    }[];
    relayers: {
      mnemonic: string;
      address: string;
    }[];
  };

  // 测试参数
  testParameters: {
    // 基本功能测试
    basicFunctionality: {
      paymentAmounts: bigint[];
      testDurations: number;
      concurrentOperations: number;
    };

    // 多签名测试
    multisig: {
      threshold: number;
      timeoutDuration: number;
      maxSigners: number;
    };

    // 跨链测试
    crossChain: {
      supportedChains: string[];
      bridgeContracts: { [chain: string]: string };
      minConfirmations: { [chain: string]: number };
      operationTimeout: number;
    };

    // 性能测试
    performance: {
      loadTestDuration: number;
      concurrentUsers: number[];
      operationsPerSecond: number;
      memoryTestDuration: number;
      storageTestSize: number;
    };
  };

  // 报告配置
  reporting: {
    outputDirectory: string;
    generateHtmlReport: boolean;
    generateJsonReport: boolean;
    generateCsvReport: boolean;
    includePerformanceMetrics: boolean;
    includeResourceUsage: boolean;
  };

  // 安全配置
  security: {
    enableSecurityTests: boolean;
    checkForVulnerabilities: boolean;
    validateAccessControls: boolean;
    testReentrancy: boolean;
  };
}

// 默认测试配置
export const defaultTestConfig: TestConfig = {
  network: {
    polkadot: {
      endpoint: 'wss://rpc.polkadot.io',
      wsEndpoint: 'wss://rpc.polkadot.io',
      timeout: 30000
    },
    kusama: {
      endpoint: 'wss://kusama-rpc.polkadot.io',
      wsEndpoint: 'wss://kusama-rpc.polkadot.io',
      timeout: 30000
    },
    local: {
      endpoint: 'ws://localhost:9944',
      wsEndpoint: 'ws://localhost:9944',
      timeout: 10000
    }
  },

  environment: {
    testnet: true,
    debugMode: false,
    logLevel: 'info',
    parallelExecution: true,
    maxRetries: 3,
    retryDelay: 1000
  },

  contracts: {
    x402Payment: {
      address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      abiPath: '../contracts/x402-payment/target/ink/x402_payment.json',
      gasLimit: 1000000,
      storageDepositLimit: null
    },
    x402PaymentV2: {
      address: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
      abiPath: '../contracts/x402-payment-v2/target/ink/x402_payment_v2.json',
      gasLimit: 1500000,
      storageDepositLimit: null
    }
  },

  accounts: {
    admin: {
      mnemonic: '//Alice',
      address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
    },
    users: [
      {
        mnemonic: '//Bob',
        address: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty'
      },
      {
        mnemonic: '//Charlie',
        address: '5FLSigC9HGRKVhB9FiRM4yqiA3K21BYB1kDfSuLm8nUcp2o5x'
      }
    ],
    relayers: [
      {
        mnemonic: '//Dave',
        address: '5DAAnrj7VHTznn2QWBemMoBw39yFmW1RvuMAedYF1P2jY62aLL'
      },
      {
        mnemonic: '//Eve',
        address: '5G9aJhviZw2b5k1eM6N9WoxGoKiLvuVqcAHYk1cHu9mmjK8f'
      }
    ]
  },

  testParameters: {
    basicFunctionality: {
      paymentAmounts: [
        1000000000000n, // 1 DOT
        500000000000n,  // 0.5 DOT
        100000000000n   // 0.1 DOT
      ],
      testDurations: 30000, // 30 seconds
      concurrentOperations: 10
    },

    multisig: {
      threshold: 2,
      timeoutDuration: 300000, // 5 minutes
      maxSigners: 10
    },

    crossChain: {
      supportedChains: ['polkadot', 'kusama', 'ethereum'],
      bridgeContracts: {
        polkadot: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        kusama: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty'
      },
      minConfirmations: {
        polkadot: 6,
        kusama: 6,
        ethereum: 12
      },
      operationTimeout: 1800000 // 30 minutes
    },

    performance: {
      loadTestDuration: 300000, // 5 minutes
      concurrentUsers: [10, 50, 100, 200],
      operationsPerSecond: 50,
      memoryTestDuration: 3600000, // 1 hour
      storageTestSize: 1000000 // 1M records
    }
  },

  reporting: {
    outputDirectory: './reports',
    generateHtmlReport: true,
    generateJsonReport: true,
    generateCsvReport: false,
    includePerformanceMetrics: true,
    includeResourceUsage: true
  },

  security: {
    enableSecurityTests: true,
    checkForVulnerabilities: true,
    validateAccessControls: true,
    testReentrancy: true
  }
};

// 环境变量覆盖配置
export function loadConfigFromEnvironment(): Partial<TestConfig> {
  const envConfig: Partial<TestConfig> = {};

  // 网络配置
  if (process.env.TEST_NETWORK_ENDPOINT) {
    envConfig.network = {
      ...envConfig.network,
      local: {
        ...envConfig.network?.local,
        endpoint: process.env.TEST_NETWORK_ENDPOINT,
        wsEndpoint: process.env.TEST_NETWORK_ENDPOINT
      }
    };
  }

  // 环境配置
  if (process.env.TEST_DEBUG_MODE === 'true') {
    envConfig.environment = {
      ...envConfig.environment,
      debugMode: true,
      logLevel: 'debug'
    };
  }

  if (process.env.TEST_PARALLEL_EXECUTION === 'false') {
    envConfig.environment = {
      ...envConfig.environment,
      parallelExecution: false
    };
  }

  // 合约配置
  if (process.env.CONTRACT_ADDRESS) {
    envConfig.contracts = {
      ...envConfig.contracts,
      x402Payment: {
        ...envConfig.contracts?.x402Payment,
        address: process.env.CONTRACT_ADDRESS
      }
    };
  }

  // 性能测试配置
  if (process.env.CONCURRENT_USERS) {
    const users = process.env.CONCURRENT_USERS.split(',').map(u => parseInt(u.trim()));
    envConfig.testParameters = {
      ...envConfig.testParameters,
      performance: {
        ...envConfig.testParameters?.performance,
        concurrentUsers: users
      }
    };
  }

  return envConfig;
}

// 合并配置
export function mergeConfig(baseConfig: TestConfig, overrideConfig: Partial<TestConfig>): TestConfig {
  return {
    ...baseConfig,
    ...overrideConfig,
    network: {
      ...baseConfig.network,
      ...overrideConfig.network
    },
    environment: {
      ...baseConfig.environment,
      ...overrideConfig.environment
    },
    contracts: {
      ...baseConfig.contracts,
      ...overrideConfig.contracts
    },
    accounts: {
      ...baseConfig.accounts,
      ...overrideConfig.accounts
    },
    testParameters: {
      ...baseConfig.testParameters,
      ...overrideConfig.testParameters
    },
    reporting: {
      ...baseConfig.reporting,
      ...overrideConfig.reporting
    },
    security: {
      ...baseConfig.security,
      ...overrideConfig.security
    }
  };
}

// 获取测试配置
export function getTestConfig(): TestConfig {
  const envConfig = loadConfigFromEnvironment();
  return mergeConfig(defaultTestConfig, envConfig);
}

// 验证配置
export function validateConfig(config: TestConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 验证网络配置
  if (!config.network.local.endpoint) {
    errors.push('本地网络端点未配置');
  }

  // 验证合约配置
  if (!config.contracts.x402Payment.address) {
    errors.push('X402 Payment合约地址未配置');
  }

  // 验证账户配置
  if (!config.accounts.admin.address) {
    errors.push('管理员账户未配置');
  }

  // 验证测试参数
  if (config.testParameters.multisig.threshold <= 0) {
    errors.push('多签名阈值必须大于0');
  }

  if (config.testParameters.multisig.timeoutDuration <= 0) {
    errors.push('多签名超时时间必须大于0');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// 配置常量
export const CONFIG_CONSTANTS = {
  // Gas限制
  GAS_LIMITS: {
    DEFAULT: 1000000,
    COMPLEX_OPERATION: 2000000,
    BATCH_OPERATION: 5000000
  },

  // 超时时间
  TIMEOUTS: {
    SHORT: 5000,      // 5秒
    MEDIUM: 30000,    // 30秒
    LONG: 300000,     // 5分钟
    VERY_LONG: 1800000 // 30分钟
  },

  // 重试配置
  RETRY_CONFIG: {
    MAX_RETRIES: 3,
    RETRY_DELAY: 1000,
    EXPONENTIAL_BACKOFF: true
  },

  // 性能阈值
  PERFORMANCE_THRESHOLDS: {
    MAX_RESPONSE_TIME: 1000,    // 1秒
    MIN_THROUGHPUT: 10,         // 10 ops/sec
    MAX_ERROR_RATE: 0.05,       // 5%
    MAX_CPU_USAGE: 0.8,         // 80%
    MAX_MEMORY_USAGE: 0.8       // 80%
  }
};

export default {
  defaultTestConfig,
  loadConfigFromEnvironment,
  mergeConfig,
  getTestConfig,
  validateConfig,
  CONFIG_CONSTANTS
};
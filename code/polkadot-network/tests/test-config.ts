/**
 * 测试配置文件
 * 配置各种测试参数和选项
 */

export interface TestConfig {
  // 通用配置
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
  
  // 网络测试配置
  networks: {
    enabled: string[];
    testEndpoints: boolean;
    endpointTimeout: number;
  };
  
  // 性能测试配置
  performance: {
    enabled: boolean;
    concurrentConnections: number;
    responseTimeTests: number;
    stabilityTestDuration: number;
  };
  
  // API测试配置
  api: {
    enabled: boolean;
    testOperations: string[];
    balanceTestAddress: string;
  };
  
  // 报告配置
  reporting: {
    generateMarkdown: boolean;
    generateJson: boolean;
    saveToFile: boolean;
    outputDirectory: string;
  };
  
  // 过滤配置
  filters: {
    skipSlowTests: boolean;
    skipNetworkTests: boolean;
    skipPerformanceTests: boolean;
    maxResponseTime: number;
  };
}

export const DEFAULT_TEST_CONFIG: TestConfig = {
  // 通用配置
  timeout: 30000, // 30秒
  retryAttempts: 3,
  retryDelay: 2000,
  
  // 网络测试配置
  networks: {
    enabled: ['polkadot', 'kusama', 'westend', 'rococo', 'statemine'],
    testEndpoints: true,
    endpointTimeout: 15000
  },
  
  // 性能测试配置
  performance: {
    enabled: true,
    concurrentConnections: 10,
    responseTimeTests: 5,
    stabilityTestDuration: 30000 // 30秒
  },
  
  // API测试配置
  api: {
    enabled: true,
    testOperations: [
      'getLatestBlockNumber',
      'getBlock',
      'getHealthStatus',
      'getNetworkInfo',
      'getBalance'
    ],
    balanceTestAddress: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
  },
  
  // 报告配置
  reporting: {
    generateMarkdown: true,
    generateJson: true,
    saveToFile: true,
    outputDirectory: './tests/reports'
  },
  
  // 过滤配置
  filters: {
    skipSlowTests: false,
    skipNetworkTests: false,
    skipPerformanceTests: false,
    maxResponseTime: 15000 // 15秒
  }
};

// 环境变量覆盖配置
export function loadTestConfig(): TestConfig {
  const config = { ...DEFAULT_TEST_CONFIG };
  
  // 从环境变量读取配置
  if (process.env.TEST_TIMEOUT) {
    config.timeout = parseInt(process.env.TEST_TIMEOUT);
  }
  
  if (process.env.TEST_NETWORKS) {
    config.networks.enabled = process.env.TEST_NETWORKS.split(',');
  }
  
  if (process.env.TEST_SKIP_SLOW === 'true') {
    config.filters.skipSlowTests = true;
  }
  
  if (process.env.TEST_SKIP_PERFORMANCE === 'true') {
    config.performance.enabled = false;
  }
  
  if (process.env.TEST_OUTPUT_DIR) {
    config.reporting.outputDirectory = process.env.TEST_OUTPUT_DIR;
  }
  
  return config;
}

// 测试环境配置
export const TEST_ENVIRONMENTS = {
  // 开发环境 - 快速测试
  development: {
    ...DEFAULT_TEST_CONFIG,
    networks: {
      ...DEFAULT_TEST_CONFIG.networks,
      enabled: ['polkadot', 'westend'] // 只测试主要网络
    },
    performance: {
      ...DEFAULT_TEST_CONFIG.performance,
      enabled: false // 跳过性能测试
    },
    filters: {
      ...DEFAULT_TEST_CONFIG.filters,
      skipSlowTests: true
    }
  },
  
  // 测试环境 - 完整测试
  testing: {
    ...DEFAULT_TEST_CONFIG
  },
  
  // 生产环境 - 全面测试
  production: {
    ...DEFAULT_TEST_CONFIG,
    networks: {
      ...DEFAULT_TEST_CONFIG.networks,
      enabled: ['polkadot', 'kusama', 'westend', 'rococo', 'statemine']
    },
    performance: {
      ...DEFAULT_TEST_CONFIG.performance,
      concurrentConnections: 20,
      responseTimeTests: 10,
      stabilityTestDuration: 60000 // 1分钟
    }
  },
  
  // 快速测试 - 最小配置
  quick: {
    ...DEFAULT_TEST_CONFIG,
    timeout: 10000,
    networks: {
      ...DEFAULT_TEST_CONFIG.networks,
      enabled: ['polkadot'],
      testEndpoints: false
    },
    performance: {
      ...DEFAULT_TEST_CONFIG.performance,
      enabled: false
    },
    api: {
      ...DEFAULT_TEST_CONFIG.api,
      testOperations: ['getLatestBlockNumber', 'getHealthStatus']
    },
    filters: {
      ...DEFAULT_TEST_CONFIG.filters,
      skipSlowTests: true,
      skipNetworkTests: false,
      skipPerformanceTests: true
    }
  }
};

// 获取指定环境的配置
export function getEnvironmentConfig(env: keyof typeof TEST_ENVIRONMENTS = 'testing'): TestConfig {
  return TEST_ENVIRONMENTS[env];
}

// 验证配置
export function validateConfig(config: TestConfig): string[] {
  const errors: string[] = [];
  
  if (config.timeout < 5000) {
    errors.push('超时时间不能少于5秒');
  }
  
  if (config.retryAttempts < 0) {
    errors.push('重试次数不能为负数');
  }
  
  if (config.networks.enabled.length === 0) {
    errors.push('至少需要启用一个网络');
  }
  
  if (config.performance.concurrentConnections < 1) {
    errors.push('并发连接数必须大于0');
  }
  
  if (config.filters.maxResponseTime < 1000) {
    errors.push('最大响应时间不能少于1秒');
  }
  
  return errors;
}

// 测试数据
export const TEST_DATA = {
  // 测试地址
  addresses: {
    polkadot: {
      treasury: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      validator: '5GNJqTPyNqANBkUVMN1LPPrxXnFouWXoe2wNSmmEoLctxiZY',
      empty: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty'
    },
    kusama: {
      treasury: 'J9nvrXJvTF5asRjEG2mRpoVJZo1u6sCGfyc6L4Kz1X8uM7Z',
      validator: 'J9nvrXJvTF5asRjEG2mRpoVJZo1u6sCGfyc6L4Kz1X8uM7Z',
      empty: 'J9nvrXJvTF5asRjEG2mRpoVJZo1u6sCGfyc6L4Kz1X8uM7Z'
    },
    westend: {
      treasury: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      validator: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      empty: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
    }
  },
  
  // 测试金额
  amounts: {
    small: '1000000000', // 1 DOT/KSM/WND
    medium: '10000000000', // 10 DOT/KSM/WND
    large: '100000000000' // 100 DOT/KSM/WND
  },
  
  // 区块范围
  blockRanges: {
    recent: 10, // 最近10个区块
    medium: 100, // 最近100个区块
    large: 1000 // 最近1000个区块
  }
};

export default {
  DEFAULT_TEST_CONFIG,
  loadTestConfig,
  getEnvironmentConfig,
  validateConfig,
  TEST_DATA,
  TEST_ENVIRONMENTS
};
/**
 * X402协议性能测试配置文件
 */

export interface BenchmarkConfig {
  testName: string;
  duration: number; // 测试持续时间（毫秒）
  concurrentUsers: number;
  warmupTime: number;
  payloadSize: number;
  iterations: number;
}

export interface ConcurrentTestConfig {
  name: string;
  concurrentUsers: number;
  testDuration: number;
  rampUpTime: number;
  rampDownTime: number;
  paymentAmount: string;
  currency: string;
  thinkTime: number;
}

export interface NetworkOptimizationConfig {
  enableCompression: boolean;
  enableKeepAlive: boolean;
  connectionTimeout: number;
  requestTimeout: number;
  maxConnections: number;
  enableHTTP2: boolean;
  enableConnectionPooling: boolean;
  retryAttempts: number;
  retryDelay: number;
  enableCaching: boolean;
  cacheSize: number;
  enableLoadBalancing: boolean;
  enableCircuitBreaker: boolean;
}

export interface AlertConfig {
  metric: string;
  threshold: number;
  operator: 'gt' | 'lt' | 'eq';
  duration: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
}

export interface TestEnvironmentConfig {
  name: string;
  baseUrl: string;
  timeout: number;
  retries: number;
  concurrency: number;
  dataSource: string;
  blockchainNetwork: string;
}

// 基准测试配置
export const BENCHMARK_CONFIGS: BenchmarkConfig[] = [
  {
    testName: 'X402协议基础性能测试',
    duration: 60000, // 1分钟
    concurrentUsers: 10,
    warmupTime: 10000, // 10秒预热
    payloadSize: 1024, // 1KB
    iterations: 1000
  },
  {
    testName: 'X402协议高负载测试',
    duration: 120000, // 2分钟
    concurrentUsers: 50,
    warmupTime: 20000, // 20秒预热
    payloadSize: 4096, // 4KB
    iterations: 5000
  },
  {
    testName: 'X402协议极限测试',
    duration: 180000, // 3分钟
    concurrentUsers: 100,
    warmupTime: 30000, // 30秒预热
    payloadSize: 8192, // 8KB
    iterations: 10000
  }
];

// 并发测试配置
export const CONCURRENT_TEST_CONFIGS: ConcurrentTestConfig[] = [
  {
    name: '低并发支付测试',
    concurrentUsers: 10,
    testDuration: 60000,
    rampUpTime: 10000,
    rampDownTime: 10000,
    paymentAmount: '1.0',
    currency: 'USDC',
    thinkTime: 1000
  },
  {
    name: '中等并发支付测试',
    concurrentUsers: 50,
    testDuration: 120000,
    rampUpTime: 20000,
    rampDownTime: 20000,
    paymentAmount: '5.0',
    currency: 'USDC',
    thinkTime: 500
  },
  {
    name: '高并发支付测试',
    concurrentUsers: 100,
    testDuration: 180000,
    rampUpTime: 30000,
    rampDownTime: 30000,
    paymentAmount: '10.0',
    currency: 'USDC',
    thinkTime: 200
  },
  {
    name: '超高并发支付测试',
    concurrentUsers: 200,
    testDuration: 240000,
    rampUpTime: 60000,
    rampDownTime: 60000,
    paymentAmount: '20.0',
    currency: 'USDC',
    thinkTime: 100
  }
];

// 网络优化配置
export const NETWORK_OPTIMIZATION_CONFIG: NetworkOptimizationConfig = {
  enableCompression: true,
  enableKeepAlive: true,
  connectionTimeout: 30000,
  requestTimeout: 10000,
  maxConnections: 100,
  enableHTTP2: true,
  enableConnectionPooling: true,
  retryAttempts: 3,
  retryDelay: 1000,
  enableCaching: true,
  cacheSize: 1000,
  enableLoadBalancing: true,
  enableCircuitBreaker: true
};

// 告警配置
export const ALERT_CONFIGS: AlertConfig[] = [
  {
    metric: 'cpuUsage',
    threshold: 80,
    operator: 'gt',
    duration: 30000,
    severity: 'high',
    message: 'CPU使用率超过80%'
  },
  {
    metric: 'memoryUsage',
    threshold: 0.8,
    operator: 'gt',
    duration: 30000,
    severity: 'high',
    message: '内存使用率超过80%'
  },
  {
    metric: 'responseTime',
    threshold: 1000,
    operator: 'gt',
    duration: 10000,
    severity: 'medium',
    message: '响应时间超过1秒'
  },
  {
    metric: 'errorRate',
    threshold: 0.05,
    operator: 'gt',
    duration: 15000,
    severity: 'high',
    message: '错误率超过5%'
  },
  {
    metric: 'throughput',
    threshold: 100,
    operator: 'lt',
    duration: 20000,
    severity: 'medium',
    message: '吞吐量低于100 req/s'
  },
  {
    metric: 'activeConnections',
    threshold: 90,
    operator: 'gt',
    duration: 15000,
    severity: 'medium',
    message: '活跃连接数过高'
  }
];

// 测试环境配置
export const TEST_ENVIRONMENT_CONFIGS: TestEnvironmentConfig[] = [
  {
    name: 'development',
    baseUrl: 'http://localhost:3000',
    timeout: 5000,
    retries: 3,
    concurrency: 10,
    dataSource: 'mock',
    blockchainNetwork: 'westend'
  },
  {
    name: 'staging',
    baseUrl: 'https://staging-api.x402.example.com',
    timeout: 10000,
    retries: 3,
    concurrency: 20,
    dataSource: 'testnet',
    blockchainNetwork: 'westend'
  },
  {
    name: 'production',
    baseUrl: 'https://api.x402.example.com',
    timeout: 15000,
    retries: 5,
    concurrency: 50,
    dataSource: 'mainnet',
    blockchainNetwork: 'polkadot'
  }
];

// 性能测试套件配置
export interface TestSuiteConfig {
  name: string;
  description: string;
  enabled: boolean;
  tests: {
    benchmark: boolean;
    concurrent: boolean;
    optimization: boolean;
    monitoring: boolean;
  };
  environments: string[];
  schedule: {
    daily: boolean;
    weekly: boolean;
    onDemand: boolean;
  };
  reporting: {
    generateHTML: boolean;
    generateJSON: boolean;
    generatePDF: boolean;
    emailReport: boolean;
    slackNotification: boolean;
  };
  thresholds: {
    minSuccessRate: number;
    maxResponseTime: number;
    maxErrorRate: number;
    minThroughput: number;
  };
}

export const TEST_SUITE_CONFIGS: TestSuiteConfig[] = [
  {
    name: '快速性能测试',
    description: '快速验证基本性能指标',
    enabled: true,
    tests: {
      benchmark: true,
      concurrent: true,
      optimization: false,
      monitoring: true
    },
    environments: ['development'],
    schedule: {
      daily: true,
      weekly: false,
      onDemand: true
    },
    reporting: {
      generateHTML: true,
      generateJSON: true,
      generatePDF: false,
      emailReport: false,
      slackNotification: false
    },
    thresholds: {
      minSuccessRate: 0.95,
      maxResponseTime: 500,
      maxErrorRate: 0.05,
      minThroughput: 100
    }
  },
  {
    name: '完整性能测试',
    description: '全面的性能测试套件',
    enabled: true,
    tests: {
      benchmark: true,
      concurrent: true,
      optimization: true,
      monitoring: true
    },
    environments: ['staging', 'production'],
    schedule: {
      daily: false,
      weekly: true,
      onDemand: true
    },
    reporting: {
      generateHTML: true,
      generateJSON: true,
      generatePDF: true,
      emailReport: true,
      slackNotification: true
    },
    thresholds: {
      minSuccessRate: 0.98,
      maxResponseTime: 300,
      maxErrorRate: 0.02,
      minThroughput: 500
    }
  },
  {
    name: '压力测试',
    description: '极限负载测试',
    enabled: false,
    tests: {
      benchmark: true,
      concurrent: true,
      optimization: true,
      monitoring: true
    },
    environments: ['staging'],
    schedule: {
      daily: false,
      weekly: false,
      onDemand: true
    },
    reporting: {
      generateHTML: true,
      generateJSON: true,
      generatePDF: true,
      emailReport: true,
      slackNotification: true
    },
    thresholds: {
      minSuccessRate: 0.90,
      maxResponseTime: 2000,
      maxErrorRate: 0.10,
      minThroughput: 50
    }
  }
];

// 导出配置加载函数
export function loadConfig(environment: string = 'development'): TestEnvironmentConfig {
  const config = TEST_ENVIRONMENT_CONFIGS.find(c => c.name === environment);
  if (!config) {
    throw new Error(`未找到环境配置: ${environment}`);
  }
  return config;
}

export function loadBenchmarkConfig(index: number = 0): BenchmarkConfig {
  if (index >= BENCHMARK_CONFIGS.length) {
    throw new Error(`基准测试配置索引超出范围: ${index}`);
  }
  return BENCHMARK_CONFIGS[index];
}

export function loadConcurrentTestConfig(index: number = 0): ConcurrentTestConfig {
  if (index >= CONCURRENT_TEST_CONFIGS.length) {
    throw new Error(`并发测试配置索引超出范围: ${index}`);
  }
  return CONCURRENT_TEST_CONFIGS[index];
}

export function loadTestSuiteConfig(name: string): TestSuiteConfig {
  const config = TEST_SUITE_CONFIGS.find(c => c.name === name);
  if (!config) {
    throw new Error(`未找到测试套件配置: ${name}`);
  }
  return config;
}

// 默认配置
export const DEFAULT_CONFIG = {
  environment: 'development',
  benchmarkIndex: 0,
  concurrentTestIndex: 0,
  testSuiteName: '快速性能测试',
  outputDir: './reports',
  enableDetailedLogging: true,
  enableMetricsCollection: true,
  enableAlerting: true,
  reportFormats: ['html', 'json'] as ('html' | 'json' | 'pdf')[]
};
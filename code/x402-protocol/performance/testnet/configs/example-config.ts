/**
 * X402协议性能测试示例配置
 * 演示如何自定义测试配置
 */

// 示例1: 自定义基准测试配置
export const CUSTOM_BENCHMARK_CONFIG = {
  testName: 'X402协议自定义性能测试',
  duration: 30000, // 30秒测试
  concurrentUsers: 5, // 5个并发用户
  warmupTime: 5000, // 5秒预热
  payloadSize: 2048, // 2KB负载
  iterations: 500 // 500次迭代
};

// 示例2: 自定义并发测试配置
export const CUSTOM_CONCURRENT_CONFIG = {
  name: '自定义并发支付测试',
  concurrentUsers: 25, // 25个并发用户
  testDuration: 60000, // 60秒测试
  rampUpTime: 15000, // 15秒逐渐增加
  rampDownTime: 15000, // 15秒逐渐减少
  paymentAmount: '2.5', // $2.5支付
  currency: 'USDC',
  thinkTime: 800 // 800ms思考时间
};

// 示例3: 自定义网络优化配置
export const CUSTOM_OPTIMIZATION_CONFIG = {
  enableCompression: true,
  enableKeepAlive: true,
  connectionTimeout: 15000, // 15秒连接超时
  requestTimeout: 8000, // 8秒请求超时
  maxConnections: 50, // 最大50个连接
  enableHTTP2: true,
  enableConnectionPooling: true,
  retryAttempts: 5, // 5次重试
  retryDelay: 2000, // 2秒重试延迟
  enableCaching: true,
  cacheSize: 500, // 500个缓存项
  enableLoadBalancing: false, // 禁用负载均衡
  enableCircuitBreaker: true
};

// 示例4: 自定义告警配置
export const CUSTOM_ALERT_CONFIGS = [
  {
    metric: 'cpuUsage',
    threshold: 70, // 70% CPU使用率
    operator: 'gt',
    duration: 20000, // 20秒持续时间
    severity: 'medium',
    message: 'CPU使用率超过70%'
  },
  {
    metric: 'memoryUsage',
    threshold: 0.6, // 60%内存使用率
    operator: 'gt',
    duration: 30000,
    severity: 'high',
    message: '内存使用率超过60%'
  },
  {
    metric: 'responseTime',
    threshold: 800, // 800ms响应时间
    operator: 'gt',
    duration: 15000,
    severity: 'medium',
    message: '响应时间超过800ms'
  },
  {
    metric: 'errorRate',
    threshold: 0.03, // 3%错误率
    operator: 'gt',
    duration: 10000,
    severity: 'high',
    message: '错误率超过3%'
  }
];

// 示例5: 测试环境配置
export const CUSTOM_ENVIRONMENT_CONFIGS = {
  local: {
    name: 'local',
    baseUrl: 'http://localhost:3000',
    timeout: 3000,
    retries: 2,
    concurrency: 5,
    dataSource: 'mock',
    blockchainNetwork: 'westend'
  },
  docker: {
    name: 'docker',
    baseUrl: 'http://x402-testnet:3000',
    timeout: 5000,
    retries: 3,
    concurrency: 10,
    dataSource: 'testnet',
    blockchainNetwork: 'westend'
  },
  kubernetes: {
    name: 'kubernetes',
    baseUrl: 'https://x402-api-test.example.com',
    timeout: 10000,
    retries: 3,
    concurrency: 20,
    dataSource: 'testnet',
    blockchainNetwork: 'westend'
  }
};

// 示例6: 完整的测试套件配置
export const CUSTOM_TEST_SUITE_CONFIG = {
  name: 'X402协议CI/CD测试套件',
  description: '持续集成/持续部署环境下的性能测试',
  enabled: true,
  tests: {
    benchmark: true,
    concurrent: true,
    optimization: false, // CI环境中禁用优化测试
    monitoring: true
  },
  environments: ['local', 'docker'], // CI环境使用本地和Docker
  schedule: {
    daily: false,
    weekly: false,
    onDemand: true // 仅按需运行
  },
  reporting: {
    generateHTML: false, // CI环境不需要HTML报告
    generateJSON: true,
    generatePDF: false,
    emailReport: false,
    slackNotification: true // 发送到Slack
  },
  thresholds: {
    minSuccessRate: 0.97, // CI环境要求更高成功率
    maxResponseTime: 400,
    maxErrorRate: 0.03,
    minThroughput: 200
  }
};

// 示例7: 性能回归测试配置
export const REGRESSION_TEST_CONFIG = {
  name: 'X402协议性能回归测试',
  description: '检测性能回归的测试套件',
  enabled: true,
  tests: {
    benchmark: true,
    concurrent: true,
    optimization: true,
    monitoring: true
  },
  environments: ['docker'], // 使用稳定的Docker环境
  schedule: {
    daily: true, // 每天运行
    weekly: false,
    onDemand: true
  },
  reporting: {
    generateHTML: true,
    generateJSON: true,
    generatePDF: false,
    emailReport: true,
    slackNotification: true
  },
  thresholds: {
    minSuccessRate: 0.98,
    maxResponseTime: 300,
    maxErrorRate: 0.02,
    minThroughput: 300
  },
  baseline: {
    // 性能基线数据
    benchmarkResults: [],
    concurrentResults: [],
    performanceMetrics: []
  },
  regression: {
    enabled: true,
    threshold: 0.1, // 10%的性能退化
    alertOnRegression: true
  }
};

// 使用示例函数
export function loadCustomConfig(configName: string): any {
  switch (configName) {
    case 'benchmark':
      return CUSTOM_BENCHMARK_CONFIG;
    case 'concurrent':
      return CUSTOM_CONCURRENT_CONFIG;
    case 'optimization':
      return CUSTOM_OPTIMIZATION_CONFIG;
    case 'alerts':
      return CUSTOM_ALERT_CONFIGS;
    case 'environment':
      return CUSTOM_ENVIRONMENT_CONFIGS;
    case 'testSuite':
      return CUSTOM_TEST_SUITE_CONFIG;
    case 'regression':
      return REGRESSION_TEST_CONFIG;
    default:
      throw new Error(`未知的配置名称: ${configName}`);
  }
}

// 环境变量配置
export function loadFromEnvironment(): any {
  return {
    environment: process.env.X402_TEST_ENV || 'development',
    outputDir: process.env.X402_OUTPUT_DIR || './reports',
    enableDetailedLogging: process.env.X402_ENABLE_LOGGING === 'true',
    enableMetricsCollection: process.env.X402_ENABLE_METRICS !== 'false',
    enableAlerting: process.env.X402_ENABLE_ALERTS !== 'false',
    reportFormats: (process.env.X402_REPORT_FORMATS || 'html,json').split(','),
    timeout: parseInt(process.env.X402_TIMEOUT || '10000'),
    retries: parseInt(process.env.X402_RETRIES || '3'),
    concurrency: parseInt(process.env.X402_CONCURRENCY || '10')
  };
}

// 配置文件验证
export function validateConfig(config: any): boolean {
  const requiredFields = {
    benchmark: ['testName', 'duration', 'concurrentUsers'],
    concurrent: ['name', 'concurrentUsers', 'testDuration'],
    optimization: ['enableCompression', 'enableKeepAlive'],
    alerts: [], // 告警配置可选
    environment: ['name', 'baseUrl', 'timeout'],
    testSuite: ['name', 'tests', 'environments']
  };

  // 这里可以添加配置验证逻辑
  // 返回true表示配置有效，false表示无效
  return true;
}

// 配置合并函数
export function mergeConfigs(baseConfig: any, customConfig: any): any {
  return {
    ...baseConfig,
    ...customConfig,
    // 深度合并嵌套对象
    ...Object.keys(customConfig).reduce((acc, key) => {
      if (typeof customConfig[key] === 'object' && !Array.isArray(customConfig[key])) {
        acc[key] = { ...baseConfig[key], ...customConfig[key] };
      }
      return acc;
    }, {})
  };
}
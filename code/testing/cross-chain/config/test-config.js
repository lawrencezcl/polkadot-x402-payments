/**
 * 跨链支付测试配置文件
 * 包含所有测试相关的配置参数
 */

module.exports = {
  // 网络配置
  networks: {
    polkadot: {
      name: 'Polkadot',
      endpoint: process.env.POLKADOT_ENDPOINT || 'ws://localhost:9944',
      types: {},
      metadata: {},
      chainId: 0,
      decimals: 10,
      symbol: 'DOT',
      addressPrefix: 0,
      blockTime: 6000
    },
    kusama: {
      name: 'Kusama',
      endpoint: process.env.KUSAMA_ENDPOINT || 'ws://localhost:9933',
      types: {},
      metadata: {},
      chainId: 2,
      decimals: 12,
      symbol: 'KSM',
      addressPrefix: 2,
      blockTime: 6000
    },
    ethereum: {
      name: 'Ethereum',
      endpoint: process.env.ETHEREUM_ENDPOINT || 'http://localhost:8545',
      chainId: 1337,
      decimals: 18,
      symbol: 'ETH',
      blockTime: 12000
    },
    binance: {
      name: 'Binance Smart Chain',
      endpoint: process.env.BINANCE_ENDPOINT || 'https://data-seed-prebsc-1-s1.binance.org:8545',
      chainId: 97,
      decimals: 18,
      symbol: 'BNB',
      blockTime: 3000
    },
    avalanche: {
      name: 'Avalanche',
      endpoint: process.env.AVALANCHE_ENDPOINT || 'https://api.avax-test.network/ext/bc/C/rpc',
      chainId: 43113,
      decimals: 18,
      symbol: 'AVAX',
      blockTime: 2000
    }
  },

  // 测试参数配置
  testParams: {
    // 通用参数
    timeout: 300000, // 5分钟
    retryAttempts: 3,
    batchSize: 10,
    concurrentTests: 5,
    
    // XCM测试参数
    xcm: {
      messageTimeout: 30000, // 30秒
      maxInstructionDepth: 10,
      maxMessageSize: 1024 * 1024, // 1MB
      verificationTimeout: 10000 // 10秒
    },
    
    // 资产转移测试参数
    assetTransfer: {
      transferTimeout: 60000, // 1分钟
      minAmount: 1000000n, // 最小转账金额
      maxAmount: 1000000000000n, // 最大转账金额
      confirmationBlocks: 12,
      proofGenerationTimeout: 15000 // 15秒
    },
    
    // 路由测试参数
    routing: {
      routeDiscoveryTimeout: 10000, // 10秒
      routeSelectionTimeout: 5000, // 5秒
      loadBalancingInterval: 5000, // 5秒
      failoverDetectionTimeout: 30000, // 30秒
      maxRouteHops: 5
    },
    
    // 监控测试参数
    monitoring: {
      metricsCollectionInterval: 5000, // 5秒
      alertCheckInterval: 15000, // 15秒
      dataRetentionPeriod: 3600000, // 1小时
      maxConcurrentAlerts: 100,
      alertResolutionTimeout: 300000 // 5分钟
    },
    
    // 性能测试参数
    performance: {
      warmupTime: 30000, // 30秒
      testDuration: 180000, // 3分钟
      cooldownTime: 15000, // 15秒
      sampleSize: 100,
      concurrencyLevels: [1, 5, 10, 25, 50, 100],
      loadProfiles: {
        light: { users: 10, tps: 5 },
        normal: { users: 50, tps: 25 },
        heavy: { users: 100, tps: 50 },
        stress: { users: 200, tps: 100 }
      }
    }
  },

  // 性能基准配置
  benchmarks: {
    // 吞吐量基准 (TPS)
    throughputTPS: 100,
    
    // 延迟基准 (毫秒)
    xcmMessageLatency: 5000,
    assetTransferTime: 30000,
    routingDecisionTime: 2000,
    monitoringLatency: 1000,
    
    // 资源使用基准
    maxCPUUsage: 80, // 百分比
    maxMemoryUsage: 85, // 百分比
    maxNetworkUsage: 70, // 百分比
    
    // 可用性基准
    minAvailability: 99.5, // 百分比
    maxErrorRate: 0.05 // 5%
  },

  // 告警配置
  alerts: {
    // 告警阈值
    errorRate: 0.05, // 5%
    latencyThreshold: 10000, // 10秒
    throughputDrop: 0.2, // 20%
    cpuThreshold: 80, // 80%
    memoryThreshold: 85, // 85%
    
    // 告警规则
    rules: [
      {
        id: 'high_error_rate',
        name: '高错误率告警',
        condition: 'errorRate > 0.05',
        severity: 'warning',
        enabled: true
      },
      {
        id: 'high_latency',
        name: '高延迟告警',
        condition: 'averageLatency > 10000',
        severity: 'critical',
        enabled: true
      },
      {
        id: 'low_throughput',
        name: '低吞吐量告警',
        condition: 'throughput < 80',
        severity: 'warning',
        enabled: true
      },
      {
        id: 'resource_exhaustion',
        name: '资源耗尽告警',
        condition: 'cpuUsage > 80 OR memoryUsage > 85',
        severity: 'critical',
        enabled: true
      }
    ],
    
    // 通知配置
    notifications: {
      enabled: true,
      channels: ['console', 'file'],
      file: './logs/alerts.log'
    }
  },

  // 安全配置
  security: {
    // 密钥管理
    keyManagement: {
      algorithm: 'ed25519',
      keyDerivation: 'sr25519',
      encryptionEnabled: true
    },
    
    // 访问控制
    accessControl: {
      requireAuthentication: false,
      allowedOrigins: ['*'],
      rateLimiting: {
        enabled: true,
        requestsPerMinute: 1000
      }
    },
    
    // 安全测试
    securityTests: {
      enabled: true,
      vulnerabilityScanning: true,
      penetrationTesting: false,
      complianceCheck: true
    }
  },

  // 数据配置
  data: {
    // 测试数据管理
    testData: {
      accounts: {
        polkadot: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        kusama: '5Hq36GuYmfcjYdQZ278xgbtzBsFgrx8c9FBWS7WWF7KNm8iB',
        ethereum: '0x742d35Cc6634C0532925a3b8D4c9c96C7a0c9c6f',
        binance: '0x742d35Cc6634C0532925a3b8D4c9c96C7a0c9c6f'
      },
      
      assets: {
        DOT: { decimals: 10, minAmount: 1000000000n },
        KSM: { decimals: 12, minAmount: 100000000000n },
        ETH: { decimals: 18, minAmount: 1000000000000000000n },
        BNB: { decimals: 18, minAmount: 1000000000000000000n }
      },
      
      routes: [
        {
          from: 'polkadot',
          to: 'ethereum',
          cost: 100000000,
          latency: 5000,
          reliability: 0.95
        },
        {
          from: 'kusama',
          to: 'binance',
          cost: 80000000,
          latency: 3000,
          reliability: 0.92
        }
      ]
    },
    
    // 数据持久化
    persistence: {
      enabled: true,
      storageType: 'file', // file, database, redis
      retentionPeriod: 86400000, // 24小时
      compressionEnabled: true,
      encryptionEnabled: false
    }
  },

  // 日志配置
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: 'json', // json, text
    outputs: ['console', 'file'],
    
    file: {
      enabled: true,
      path: './logs',
      maxSize: '10MB',
      maxFiles: 5,
      datePattern: 'YYYY-MM-DD'
    },
    
    console: {
      enabled: true,
      colorize: true,
      timestamp: true
    },
    
    // 日志分类
    categories: {
      test: 'info',
      error: 'error',
      performance: 'debug',
      security: 'warn'
    }
  },

  // 报告配置
  reporting: {
    // 报告格式
    formats: ['json', 'html', 'pdf'],
    
    // 报告内容
    include: {
      summary: true,
      details: true,
      charts: true,
      recommendations: true,
      screenshots: false
    },
    
    // 报告存储
    storage: {
      enabled: true,
      path: './reports',
      autoCleanup: true,
      retentionDays: 30
    }
  },

  // 环境配置
  environment: {
    // 测试环境
    testEnvironment: 'development', // development, staging, production
    
    // 调试配置
    debug: {
      enabled: process.env.DEBUG === 'true',
      verbose: process.env.VERBOSE === 'true',
      mockData: process.env.MOCK_DATA === 'true'
    },
    
    // CI/CD集成
    ci: {
      enabled: process.env.CI === 'true',
      artifacts: {
        enabled: true,
        path: './artifacts'
      },
      notifications: {
        enabled: false,
        webhook: null
      }
    }
  },

  // 插件配置
  plugins: {
    // 启用的插件
    enabled: ['metrics', 'coverage', 'reporting'],
    
    // 插件特定配置
    metrics: {
      prometheus: {
        enabled: false,
        port: 9090
      },
      grafana: {
        enabled: false,
        dashboardUrl: null
      }
    },
    
    coverage: {
      enabled: true,
      threshold: 80,
      exclude: ['**/*.test.js', '**/node_modules/**']
    }
  }
};
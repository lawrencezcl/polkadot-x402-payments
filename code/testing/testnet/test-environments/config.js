/**
 * 测试网测试配置文件
 * 包含所有测试环境、网络配置和测试参数
 */

module.exports = {
  // 测试环境配置
  environments: {
    development: {
      name: '开发环境',
      apiUrl: 'http://localhost:3000',
      wsUrl: 'ws://localhost:9944',
      polkadotRpc: 'ws://localhost:9944',
      ethereumRpc: 'http://localhost:8545',
      database: 'mongodb://localhost:27017/testnet_dev',
      redis: 'redis://localhost:6379',
      timeout: 30000
    },
    testnet: {
      name: '测试网环境',
      apiUrl: 'https://api.testnet.x402.io',
      wsUrl: 'wss://ws.testnet.x402.io',
      polkadotRpc: 'wss://westend-rpc.polkadot.io',
      ethereumRpc: 'https://rpc.sepolia.org',
      database: 'mongodb://testnet-mongo:27017/testnet',
      redis: 'redis://testnet-redis:6379',
      timeout: 45000
    },
    staging: {
      name: '预发布环境',
      apiUrl: 'https://staging.x402.io',
      wsUrl: 'wss://staging-ws.x402.io',
      polkadotRpc: 'wss://westend-rpc.polkadot.io',
      ethereumRpc: 'https://rpc.sepolia.org',
      database: 'mongodb://staging-mongo:27017/testnet',
      redis: 'redis://staging-redis:6379',
      timeout: 60000
    }
  },

  // 测试网络配置
  networks: {
    polkadot: {
      name: 'Polkadot',
      chainId: 'westend',
      rpc: 'wss://westend-rpc.polkadot.io',
      decimals: 12,
      symbol: 'WND',
      ss58Format: 42,
      blockTime: 6000,
      blockExplorer: 'https://westend.subscan.io'
    },
    ethereum: {
      name: 'Ethereum',
      chainId: 11155111, // Sepolia
      rpc: 'https://rpc.sepolia.org',
      decimals: 18,
      symbol: 'ETH',
      blockTime: 12000,
      blockExplorer: 'https://sepolia.etherscan.io'
    },
    binance: {
      name: 'BSC',
      chainId: 97, // BSC Testnet
      rpc: 'https://data-seed-prebsc-1-s1.binance.org:8545',
      decimals: 18,
      symbol: 'BNB',
      blockTime: 3000,
      blockExplorer: 'https://testnet.bscscan.com'
    }
  },

  // 测试账户配置
  testAccounts: {
    polkadot: {
      alice: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      bob: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
      charlie: '5FLSigC9HGRKVhB9FiEo4Y3kooyNmW8Nw79bQxtm3fvmFcTp',
      dave: '5DAAnrj7VGHFknubo7bSYFPDX1WvyYe3DAJ1GrXhDMQfdEtm',
      eve: '5HGjWAeFDfFCWPsjFQd39LbKm8WtcTvrdo3ajxuHxouh1xKp',
      ferdie: '5CiPPseXPECakj1AnXsLYbAQZwR8VRj1QWjxJr6YaxYfGDZSy'
    },
    ethereum: {
      test1: '0x742d35Cc6634C0532925a3b8D4E9F4B1a4C2d8b1',
      test2: '0x8ba1f109551bD432803012645Hac136c22d5d1b4',
      test3: '0x742d35Cc6634C0532925a3b8D4E9F4B1a4C2d8b2',
      test4: '0x8ba1f109551bD432803012645Hac136c22d5d1b5'
    }
  },

  // 测试代币配置
  testTokens: {
    polkadot: [
      {
        symbol: 'DOT',
        decimals: 10,
        amount: '100000000000' // 100 DOT
      },
      {
        symbol: 'KSM',
        decimals: 12,
        amount: '1000000000000' // 1000 KSM
      }
    ],
    ethereum: [
      {
        symbol: 'ETH',
        decimals: 18,
        amount: '100000000000000000000' // 100 ETH
      },
      {
        symbol: 'USDC',
        decimals: 6,
        amount: '100000000' // 100 USDC
      }
    ]
  },

  // 测试参数配置
  testConfig: {
    // 通用测试参数
    defaultTimeout: 30000,
    retryAttempts: 3,
    retryDelay: 1000,
    
    // 性能测试参数
    performance: {
      concurrentUsers: 100,
      testDuration: 300000, // 5分钟
      rampUpTime: 60000, // 1分钟
      rampDownTime: 60000
    },
    
    // 压力测试参数
    stress: {
      maxConcurrentUsers: 1000,
      testDuration: 600000, // 10分钟
      spikeUsers: 500,
      spikeDuration: 60000
    },
    
    // 负载测试参数
    load: {
      targetUsers: 500,
      testDuration: 900000, // 15分钟
      rampUpTime: 120000
    }
  },

  // 数据库配置
  database: {
    mongo: {
      options: {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        family: 4
      }
    },
    postgres: {
      options: {
        host: 'localhost',
        port: 5432,
        database: 'testnet',
        user: 'testuser',
        password: 'testpass',
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 2000
      }
    }
  },

  // 消息队列配置
  messageQueue: {
    redis: {
      host: 'localhost',
      port: 6379,
      db: 0,
      password: null,
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      maxRetriesPerRequest: 3
    },
    rabbitmq: {
      url: 'amqp://localhost:5672',
      options: {
        heartbeat: 60,
        reconnectTimeInSeconds: 5
      }
    }
  },

  // 监控配置
  monitoring: {
    metrics: {
      enabled: true,
      interval: 5000,
      retention: 86400000 // 24小时
    },
    logging: {
      level: 'info',
      format: 'json',
      outputs: ['console', 'file']
    },
    alerting: {
      enabled: true,
      channels: ['email', 'slack'],
      thresholds: {
        errorRate: 0.05,
        responseTime: 2000,
        cpuUsage: 80,
        memoryUsage: 85
      }
    }
  },

  // 安全配置
  security: {
    encryption: {
      algorithm: 'aes-256-gcm',
      keyLength: 32,
      ivLength: 16,
      tagLength: 16
    },
    rateLimit: {
      windowMs: 60000,
      max: 100,
      message: 'Too many requests'
    },
    cors: {
      origin: ['http://localhost:3000', 'https://testnet.x402.io'],
      credentials: true
    }
  }
};
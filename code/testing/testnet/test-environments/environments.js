/**
 * 测试环境配置文件
 * 定义各种测试环境的配置参数
 */

module.exports = {
  // 开发测试环境
  development: {
    name: 'development',
    displayName: '开发环境',
    baseUrl: 'http://localhost:3000',
    apiUrl: 'http://localhost:3000/api',
    wsUrl: 'ws://localhost:9944',
    
    // 数据库配置
    database: {
      mongodb: {
        url: 'mongodb://localhost:27017/testnet_dev',
        options: {
          useNewUrlParser: true,
          useUnifiedTopology: true,
          maxPoolSize: 10,
          serverSelectionTimeoutMS: 5000,
          socketTimeoutMS: 45000
        }
      },
      postgres: {
        host: 'localhost',
        port: 5432,
        database: 'testnet_dev',
        user: 'testuser',
        password: 'testpass',
        max: 20,
        idleTimeoutMillis: 30000
      }
    },

    // 缓存配置
    cache: {
      redis: {
        host: 'localhost',
        port: 6379,
        db: 0,
        password: null,
        retryDelayOnFailover: 100,
        enableReadyCheck: false
      }
    },

    // 区块链网络配置
    blockchain: {
      polkadot: {
        name: 'Westend',
        chainId: 'westend',
        rpc: 'ws://localhost:9944',
        decimals: 12,
        symbol: 'WND',
        ss58Format: 42,
        blockTime: 6000
      },
      ethereum: {
        name: 'Local Ganache',
        chainId: 1337,
        rpc: 'http://localhost:8545',
        decimals: 18,
        symbol: 'ETH',
        blockTime: 2000
      }
    },

    // 外部服务配置
    services: {
      stripe: {
        publishableKey: 'pk_test_...',
        secretKey: 'sk_test_...',
        webhookSecret: 'whsec_...'
      },
      email: {
        provider: 'smtp',
        host: 'localhost',
        port: 1025,
        secure: false,
        auth: {
          user: '',
          pass: ''
        }
      },
      sms: {
        provider: 'twilio',
        accountSid: 'test_account_sid',
        authToken: 'test_auth_token',
        fromNumber: '+1234567890'
      }
    },

    // 测试配置
    testing: {
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
      screenshotOnFailure: true,
      videoOnFailure: true,
      headless: false,
      slowMo: 0
    },

    // 日志配置
    logging: {
      level: 'debug',
      format: 'json',
      outputs: ['console'],
      file: {
        enabled: true,
        path: './logs/testnet-dev.log',
        maxSize: '10m',
        maxFiles: 5
      }
    }
  },

  // 测试网环境
  testnet: {
    name: 'testnet',
    displayName: '测试网环境',
    baseUrl: 'https://testnet.x402.io',
    apiUrl: 'https://api.testnet.x402.io/api',
    wsUrl: 'wss://ws.testnet.x402.io',
    
    database: {
      mongodb: {
        url: 'mongodb://testnet-mongo:27017/testnet',
        options: {
          useNewUrlParser: true,
          useUnifiedTopology: true,
          maxPoolSize: 10,
          serverSelectionTimeoutMS: 10000,
          socketTimeoutMS: 60000
        }
      },
      postgres: {
        host: 'testnet-postgres',
        port: 5432,
        database: 'testnet',
        user: process.env.POSTGRES_USER || 'testuser',
        password: process.env.POSTGRES_PASSWORD || 'testpass',
        max: 20,
        idleTimeoutMillis: 30000
      }
    },

    cache: {
      redis: {
        host: 'testnet-redis',
        port: 6379,
        db: 0,
        password: process.env.REDIS_PASSWORD || null,
        retryDelayOnFailover: 100,
        enableReadyCheck: false
      }
    },

    blockchain: {
      polkadot: {
        name: 'Westend',
        chainId: 'westend',
        rpc: 'wss://westend-rpc.polkadot.io',
        decimals: 12,
        symbol: 'WND',
        ss58Format: 42,
        blockTime: 6000,
        blockExplorer: 'https://westend.subscan.io'
      },
      ethereum: {
        name: 'Sepolia',
        chainId: 11155111,
        rpc: 'https://rpc.sepolia.org',
        decimals: 18,
        symbol: 'ETH',
        blockTime: 12000,
        blockExplorer: 'https://sepolia.etherscan.io'
      },
      binance: {
        name: 'BSC Testnet',
        chainId: 97,
        rpc: 'https://data-seed-prebsc-1-s1.binance.org:8545',
        decimals: 18,
        symbol: 'BNB',
        blockTime: 3000,
        blockExplorer: 'https://testnet.bscscan.com'
      }
    },

    services: {
      stripe: {
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY_TESTNET || 'pk_test_...',
        secretKey: process.env.STRIPE_SECRET_KEY_TESTNET || 'sk_test_...',
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET_TESTNET || 'whsec_...'
      },
      email: {
        provider: 'sendgrid',
        apiKey: process.env.SENDGRID_API_KEY || 'test_api_key',
        fromEmail: 'noreply@testnet.x402.io',
        fromName: 'X402 TestNet'
      },
      sms: {
        provider: 'twilio',
        accountSid: process.env.TWILIO_ACCOUNT_SID || 'test_account_sid',
        authToken: process.env.TWILIO_AUTH_TOKEN || 'test_auth_token',
        fromNumber: process.env.TWILIO_FROM_NUMBER || '+1234567890'
      }
    },

    testing: {
      timeout: 45000,
      retryAttempts: 3,
      retryDelay: 2000,
      screenshotOnFailure: true,
      videoOnFailure: true,
      headless: true,
      slowMo: 50
    },

    logging: {
      level: 'info',
      format: 'json',
      outputs: ['console', 'file'],
      file: {
        enabled: true,
        path: './logs/testnet-testnet.log',
        maxSize: '50m',
        maxFiles: 10
      }
    }
  },

  // 预发布环境
  staging: {
    name: 'staging',
    displayName: '预发布环境',
    baseUrl: 'https://staging.x402.io',
    apiUrl: 'https://api.staging.x402.io/api',
    wsUrl: 'wss://ws.staging.x402.io',
    
    database: {
      mongodb: {
        url: 'mongodb://staging-mongo:27017/testnet',
        options: {
          useNewUrlParser: true,
          useUnifiedTopology: true,
          maxPoolSize: 20,
          serverSelectionTimeoutMS: 15000,
          socketTimeoutMS: 90000
        }
      },
      postgres: {
        host: 'staging-postgres',
        port: 5432,
        database: 'testnet',
        user: process.env.STAGING_POSTGRES_USER || 'testuser',
        password: process.env.STAGING_POSTGRES_PASSWORD || 'testpass',
        max: 30,
        idleTimeoutMillis: 30000
      }
    },

    cache: {
      redis: {
        host: 'staging-redis',
        port: 6379,
        db: 0,
        password: process.env.STAGING_REDIS_PASSWORD || null,
        retryDelayOnFailover: 100,
        enableReadyCheck: false
      }
    },

    blockchain: {
      polkadot: {
        name: 'Westend',
        chainId: 'westend',
        rpc: 'wss://westend-rpc.polkadot.io',
        decimals: 12,
        symbol: 'WND',
        ss58Format: 42,
        blockTime: 6000,
        blockExplorer: 'https://westend.subscan.io'
      },
      ethereum: {
        name: 'Sepolia',
        chainId: 11155111,
        rpc: 'https://rpc.sepolia.org',
        decimals: 18,
        symbol: 'ETH',
        blockTime: 12000,
        blockExplorer: 'https://sepolia.etherscan.io'
      }
    },

    services: {
      stripe: {
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY_STAGING || 'pk_live_...',
        secretKey: process.env.STRIPE_SECRET_KEY_STAGING || 'sk_live_...',
        webhookSecret: process.env.STRIPE_WEBHOOK_SECRET_STAGING || 'whsec_...'
      },
      email: {
        provider: 'sendgrid',
        apiKey: process.env.SENDGRID_API_KEY_STAGING || 'live_api_key',
        fromEmail: 'noreply@staging.x402.io',
        fromName: 'X402 Staging'
      }
    },

    testing: {
      timeout: 60000,
      retryAttempts: 3,
      retryDelay: 3000,
      screenshotOnFailure: true,
      videoOnFailure: true,
      headless: true,
      slowMo: 100
    },

    logging: {
      level: 'info',
      format: 'json',
      outputs: ['console', 'file', 'elasticsearch'],
      file: {
        enabled: true,
        path: './logs/testnet-staging.log',
        maxSize: '100m',
        maxFiles: 20
      }
    }
  },

  // 性能测试环境
  performance: {
    name: 'performance',
    displayName: '性能测试环境',
    baseUrl: 'http://localhost:3000',
    apiUrl: 'http://localhost:3000/api',
    
    database: {
      mongodb: {
        url: 'mongodb://localhost:27017/testnet_perf',
        options: {
          useNewUrlParser: true,
          useUnifiedTopology: true,
          maxPoolSize: 50,
          serverSelectionTimeoutMS: 10000,
          socketTimeoutMS: 60000
        }
      }
    },

    cache: {
      redis: {
        host: 'localhost',
        port: 6379,
        db: 1,
        password: null,
        max: 100
      }
    },

    testing: {
      timeout: 120000,
      retryAttempts: 1,
      retryDelay: 5000,
      screenshotOnFailure: false,
      videoOnFailure: false,
      headless: true,
      slowMo: 0
    },

    // 性能测试特定配置
    performance: {
      concurrentUsers: 100,
      testDuration: 300000, // 5分钟
      rampUpTime: 60000,    // 1分钟
      rampDownTime: 60000,
      thinkTime: 2000,      // 2秒
      timeout: 30000
    },

    logging: {
      level: 'warn',
      format: 'json',
      outputs: ['console'],
      file: {
        enabled: false
      }
    }
  },

  // 安全测试环境
  security: {
    name: 'security',
    displayName: '安全测试环境',
    baseUrl: 'http://localhost:3000',
    apiUrl: 'http://localhost:3000/api',
    
    testing: {
      timeout: 60000,
      retryAttempts: 1,
      retryDelay: 1000,
      screenshotOnFailure: true,
      videoOnFailure: true,
      headless: false,
      slowMo: 0
    },

    // 安全测试特定配置
    security: {
      vulnerabilityScanning: true,
      penetrationTesting: true,
      sslTesting: true,
      authenticationBypass: true,
      sqlInjection: true,
      xssTesting: true,
      csrfTesting: true
    },

    logging: {
      level: 'debug',
      format: 'json',
      outputs: ['console', 'file'],
      file: {
        enabled: true,
        path: './logs/security-test.log',
        maxSize: '100m',
        maxFiles: 5
      }
    }
  },

  // 自动化测试环境
  automation: {
    name: 'automation',
    displayName: '自动化测试环境',
    baseUrl: process.env.AUTOMATION_BASE_URL || 'http://localhost:3000',
    apiUrl: process.env.AUTOMATION_API_URL || 'http://localhost:3000/api',
    
    testing: {
      timeout: 30000,
      retryAttempts: 2,
      retryDelay: 2000,
      screenshotOnFailure: true,
      videoOnFailure: false,
      headless: true,
      slowMo: 0
    },

    // 自动化测试特定配置
    automation: {
      schedule: {
        unitTests: '0 */6 * * *',      // 每6小时
        integrationTests: '0 2 * * *',  // 每天凌晨2点
        e2eTests: '0 4 * * *',         // 每天凌晨4点
        performanceTests: '0 6 * * 0'  // 每周日凌晨6点
      },
      reporting: {
        enabled: true,
        formats: ['html', 'json', 'xml'],
        storage: 's3',
        retention: 30 // 天
      },
      notifications: {
        enabled: true,
        channels: ['email', 'slack', 'webhook'],
        thresholds: {
          failureRate: 0.05,
          performanceRegression: 0.1
        }
      }
    },

    logging: {
      level: 'info',
      format: 'json',
      outputs: ['console', 'file'],
      file: {
        enabled: true,
        path: './logs/automation-test.log',
        maxSize: '50m',
        maxFiles: 10
      }
    }
  }
};
/**
 * X402支付系统 - 测试数据配置
 * 包含各种测试场景所需的数据
 */

module.exports = {
  // 测试用户数据
  users: {
    valid: [
      {
        id: 'test_user_1',
        email: 'user1@test.com',
        password: 'TestPassword123!',
        role: 'user',
        walletAddress: '0x1234567890123456789012345678901234567890',
        profile: {
          name: '测试用户1',
          phone: '+86-138-0000-0001',
          country: 'CN'
        }
      },
      {
        id: 'test_user_2',
        email: 'user2@test.com',
        password: 'TestPassword123!',
        role: 'user',
        walletAddress: '0x0987654321098765432109876543210987654321',
        profile: {
          name: '测试用户2',
          phone: '+86-138-0000-0002',
          country: 'US'
        }
      }
    ],
    admin: {
      id: 'test_admin',
      email: 'admin@test.com',
      password: 'AdminTest123!',
      role: 'admin',
      walletAddress: '0x1111111111111111111111111111111111111111',
      profile: {
        name: '测试管理员',
        phone: '+86-138-0000-0000',
        country: 'CN'
      }
    },
    invalid: [
      {
        email: '',
        password: '',
        description: '空邮箱和密码'
      },
      {
        email: 'invalid-email',
        password: '123',
        description: '无效邮箱格式和弱密码'
      },
      {
        email: 'user@test.com',
        password: 'password',
        description: '弱密码'
      }
    ]
  },

  // 测试商户数据
  merchants: [
    {
      id: 'test_merchant_1',
      name: '测试商户1',
      apiKey: 'mk_test_123456789',
      secret: 'sk_test_987654321',
      webhookUrl: 'https://example.com/webhook',
      settings: {
        supportedCurrencies: ['USD', 'CNY', 'EUR'],
        autoCapture: true,
        confirmationRequired: true
      }
    },
    {
      id: 'test_merchant_2',
      name: '测试商户2',
      apiKey: 'mk_test_987654321',
      secret: 'sk_test_123456789',
      webhookUrl: 'https://example2.com/webhook',
      settings: {
        supportedCurrencies: ['USD', 'BTC', 'ETH'],
        autoCapture: false,
        confirmationRequired: false
      }
    }
  ],

  // 测试支付数据
  payments: {
    valid: [
      {
        amount: 100.00,
        currency: 'USD',
        description: '测试支付 - 有效金额',
        metadata: {
          orderId: 'ORDER_001',
          customerId: 'CUSTOMER_001'
        }
      },
      {
        amount: 0.01,
        currency: 'BTC',
        description: '测试支付 - 最小金额',
        metadata: {
          orderId: 'ORDER_002',
          customerId: 'CUSTOMER_002'
        }
      },
      {
        amount: 999999.99,
        currency: 'CNY',
        description: '测试支付 - 大金额',
        metadata: {
          orderId: 'ORDER_003',
          customerId: 'CUSTOMER_003'
        }
      }
    ],
    invalid: [
      {
        amount: -100,
        currency: 'USD',
        description: '负数金额'
      },
      {
        amount: 0,
        currency: 'USD',
        description: '零金额'
      },
      {
        amount: 100,
        currency: '',
        description: '空货币代码'
      },
      {
        amount: 100,
        currency: 'INVALID',
        description: '无效货币代码'
      }
    ]
  },

  // 测试交易数据
  transactions: [
    {
      id: 'tx_001',
      paymentId: 'pay_001',
      type: 'payment',
      status: 'completed',
      amount: 100.00,
      currency: 'USD',
      fee: 2.90,
      netAmount: 97.10,
      blockchain: {
        network: 'ethereum',
        transactionHash: '0x1234567890abcdef',
        blockNumber: 12345678,
        confirmations: 12
      }
    },
    {
      id: 'tx_002',
      paymentId: 'pay_002',
      type: 'refund',
      status: 'pending',
      amount: 50.00,
      currency: 'USD',
      fee: 1.45,
      netAmount: 48.55,
      blockchain: {
        network: 'polygon',
        transactionHash: '0xabcdef1234567890',
        blockNumber: 23456789,
        confirmations: 3
      }
    }
  ],

  // 测试API密钥
  apiKeys: [
    {
      key: 'pk_test_1234567890abcdef',
      type: 'public',
      permissions: ['payments:read', 'payments:write'],
      expiresAt: '2025-12-31T23:59:59Z'
    },
    {
      key: 'sk_test_abcdef1234567890',
      type: 'secret',
      permissions: ['*'],
      expiresAt: '2025-12-31T23:59:59Z'
    }
  ],

  // 测试Webhook数据
  webhooks: [
    {
      id: 'wh_001',
      url: 'https://example.com/webhook',
      events: ['payment.succeeded', 'payment.failed', 'payment.refunded'],
      secret: 'whsec_1234567890',
      status: 'active'
    },
    {
      id: 'wh_002',
      url: 'https://example2.com/webhook',
      events: ['payment.succeeded'],
      secret: 'whsec_0987654321',
      status: 'inactive'
    }
  ],

  // 区块链网络配置
  blockchain: {
    networks: {
      ethereum: {
        chainId: 1,
        name: 'Ethereum Mainnet',
        rpcUrl: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
        explorerUrl: 'https://etherscan.io',
        contractAddress: '0x1234567890123456789012345678901234567890'
      },
      polygon: {
        chainId: 137,
        name: 'Polygon',
        rpcUrl: 'https://polygon-rpc.com',
        explorerUrl: 'https://polygonscan.com',
        contractAddress: '0x0987654321098765432109876543210987654321'
      },
      bsc: {
        chainId: 56,
        name: 'Binance Smart Chain',
        rpcUrl: 'https://bsc-dataseed.binance.org',
        explorerUrl: 'https://bscscan.com',
        contractAddress: '0x1111111111111111111111111111111111111111'
      },
      goerli: {
        chainId: 5,
        name: 'Goerli Testnet',
        rpcUrl: 'https://rpc.ankr.com/eth_goerli',
        explorerUrl: 'https://goerli.etherscan.io',
        contractAddress: '0x2222222222222222222222222222222222222222'
      }
    },
    tokens: {
      USDT: {
        address: '0xdac17f958d2ee523a2206206994597c13d831ec7',
        decimals: 6,
        symbol: 'USDT'
      },
      USDC: {
        address: '0xa0b86a33e6dd9ef62d35ce1c7b8ad63b6b82b5d',
        decimals: 6,
        symbol: 'USDC'
      },
      DAI: {
        address: '0x6b175474e89094c44da98b954eedeac495271d0f',
        decimals: 18,
        symbol: 'DAI'
      }
    }
  },

  // 跨链配置
  crossChain: {
    bridges: [
      {
        id: 'polygon-bridge',
        name: 'Polygon Bridge',
        sourceChain: 'ethereum',
        targetChain: 'polygon',
        status: 'active',
        supportedTokens: ['ETH', 'USDC', 'DAI']
      },
      {
        id: 'bsc-bridge',
        name: 'BSC Bridge',
        sourceChain: 'ethereum',
        targetChain: 'bsc',
        status: 'active',
        supportedTokens: ['ETH', 'USDT', 'BNB']
      }
    ],
    routes: [
      {
        from: 'ethereum',
        to: 'polygon',
        fee: 0.001,
        estimatedTime: '10-30 minutes',
        minAmount: 0.01,
        maxAmount: 1000000
      },
      {
        from: 'ethereum',
        to: 'bsc',
        fee: 0.002,
        estimatedTime: '15-45 minutes',
        minAmount: 0.01,
        maxAmount: 500000
      }
    ]
  },

  // 性能测试数据
  performance: {
    loadTest: {
      duration: 60, // 秒
      connections: [10, 50, 100, 200, 500],
      endpoints: [
        '/api/payments',
        '/api/payments/{id}',
        '/api/transactions',
        '/api/user/profile'
      ]
    },
    stressTest: {
      maxConnections: 1000,
      rampUpTime: 300, // 秒
      sustainedTime: 600 // 秒
    },
    volumeTest: {
      recordCount: [1000, 10000, 100000],
      dataSize: ['1KB', '10KB', '100KB', '1MB']
    }
  },

  // 安全测试数据
  security: {
    sqlInjection: [
      "' OR '1'='1",
      "' OR 1=1--",
      "' UNION SELECT NULL,NULL,NULL--",
      "'; DROP TABLE users;--",
      "' OR (SELECT COUNT(*) FROM users) > 0--"
    ],
    xssPayloads: [
      '<script>alert("XSS")</script>',
      '<img src="x" onerror="alert(\'XSS\')">',
      '"><script>alert("XSS")</script>',
      "javascript:alert('XSS')",
      '<svg onload="alert(\'XSS\')">'
    ],
    weakPasswords: [
      '123456',
      'password',
      'admin',
      'test',
      'qwerty',
      'password123',
      'admin123'
    ],
    commonEndpoints: [
      '/admin',
      '/api/admin',
      '/.env',
      '/config',
      '/debug',
      '/test',
      '/phpmyadmin',
      '/wp-admin'
    ]
  },

  // 测试环境配置
  environment: {
    baseURL: process.env.TEST_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com',
    apiURL: process.env.API_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com/api',
    wsURL: process.env.WS_BASE_URL || 'wss://uxrjvlxmj642.space.minimaxi.com/ws',
    timeout: {
      default: 30000,
      long: 60000,
      short: 5000
    },
    retries: {
      max: 3,
      delay: 1000
    }
  },

  // 监控和日志配置
  monitoring: {
    metrics: [
      'response_time',
      'throughput',
      'error_rate',
      'cpu_usage',
      'memory_usage',
      'database_connections'
    ],
    thresholds: {
      response_time: 2000, // ms
      error_rate: 0.01, // 1%
      cpu_usage: 80, // %
      memory_usage: 85 // %
    },
    alerts: [
      {
        condition: 'error_rate > 0.05',
        severity: 'critical',
        message: 'Error rate exceeded 5%'
      },
      {
        condition: 'response_time > 5000',
        severity: 'warning',
        message: 'Response time exceeded 5 seconds'
      }
    ]
  },

  // 模拟数据生成器
  generators: {
    randomPayment: () => ({
      amount: Math.random() * 1000,
      currency: ['USD', 'CNY', 'EUR', 'BTC', 'ETH'][Math.floor(Math.random() * 5)],
      description: `Test payment ${Date.now()}`,
      metadata: {
        testId: Math.random().toString(36).substr(2, 9)
      }
    }),
    
    randomUser: () => ({
      email: `test${Math.random().toString(36).substr(2, 9)}@test.com`,
      password: 'TestPassword123!',
      role: 'user',
      walletAddress: '0x' + Math.random().toString(16).substr(2, 40)
    }),
    
    randomTransaction: () => ({
      id: 'tx_' + Math.random().toString(36).substr(2, 9),
      amount: Math.random() * 10000,
      currency: ['USD', 'CNY', 'EUR'][Math.floor(Math.random() * 3)],
      status: ['pending', 'completed', 'failed'][Math.floor(Math.random() * 3)],
      blockchain: {
        network: ['ethereum', 'polygon', 'bsc'][Math.floor(Math.random() * 3)],
        transactionHash: '0x' + Math.random().toString(16).substr(2, 64)
      }
    })
  }
};
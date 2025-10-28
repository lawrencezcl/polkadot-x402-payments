/**
 * 支付流程测试配置文件
 */

module.exports = {
  // 测试环境配置
  test: {
    // X402支付系统API配置
    x402: {
      apiUrl: 'http://localhost:3000/api',
      wsUrl: 'ws://localhost:3000/ws',
      timeout: 30000,
      retries: 3
    },
    
    // 区块链网络配置
    networks: {
      ethereum: {
        rpcUrl: 'http://localhost:8545',
        chainId: 1337,
        contractAddress: '0x...',
        privateKey: '0x...'
      },
      polkadot: {
        wsUrl: 'ws://localhost:9944',
        chainId: 'westend',
        contractAddress: '0x...'
      },
      crossChain: {
        bridgeContract: '0x...',
        relayContract: '0x...'
      }
    },
    
    // 测试账户配置
    accounts: {
      payer: {
        ethereum: '0x...',
        polkadot: '5...',
        balance: '1000000000000000000' // 1 ETH
      },
      payee: {
        ethereum: '0x...',
        polkadot: '5...',
        balance: '0'
      }
    },
    
    // 测试数据配置
    testData: {
      paymentAmounts: ['0.1', '0.5', '1.0', '5.0'],
      currencies: ['ETH', 'DOT', 'USDC'],
      descriptions: ['测试支付', '商品购买', '服务费', '跨链转账'],
      paymentMethods: ['direct', 'escrow', 'multiChain']
    },
    
    // 性能测试配置
    performance: {
      concurrentPayments: 10,
      totalPayments: 100,
      timeout: 60000,
      rampUpTime: 5000
    },
    
    // 监控配置
    monitoring: {
      metricsInterval: 1000,
      alertThresholds: {
        responseTime: 5000,
        errorRate: 0.05,
        throughput: 10
      }
    }
  },
  
  // 开发环境配置
  development: {
    x402: {
      apiUrl: 'https://dev-api.x402.com',
      wsUrl: 'wss://dev-api.x402.com/ws'
    },
    networks: {
      ethereum: {
        rpcUrl: 'https://goerli.infura.io/v3/...',
        chainId: 5
      },
      polkadot: {
        wsUrl: 'wss://westend-rpc.polkadot.io',
        chainId: 'westend'
      }
    }
  },
  
  // 生产环境配置
  production: {
    x402: {
      apiUrl: 'https://api.x402.com',
      wsUrl: 'wss://api.x402.com/ws'
    },
    networks: {
      ethereum: {
        rpcUrl: 'https://mainnet.infura.io/v3/...',
        chainId: 1
      },
      polkadot: {
        wsUrl: 'wss://rpc.polkadot.io',
        chainId: 'polkadot'
      }
    }
  }
};
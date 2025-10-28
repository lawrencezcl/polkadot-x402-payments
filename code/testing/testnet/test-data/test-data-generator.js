/**
 * 测试数据生成器
 * 为各种测试场景生成测试数据
 */

const { faker } = require('@faker-js/faker');
const crypto = require('crypto');

class TestDataGenerator {
  constructor() {
    this.faker = faker;
    this.faker.locale = 'zh_CN';
  }

  // 生成用户数据
  generateUser(overrides = {}) {
    const user = {
      id: this.generateId('user'),
      email: this.faker.internet.email(),
      username: this.faker.internet.userName(),
      password: 'TestPass123!',
      firstName: this.faker.person.firstName(),
      lastName: this.faker.person.lastName(),
      phone: this.faker.phone.number(),
      role: 'user',
      status: 'active',
      emailVerified: true,
      createdAt: this.faker.date.past(),
      updatedAt: this.faker.date.recent(),
      profile: {
        avatar: this.faker.image.avatar(),
        bio: this.faker.lorem.sentence(),
        location: this.faker.location.city(),
        website: this.faker.internet.url(),
        preferences: {
          language: 'zh-CN',
          currency: 'USD',
          timezone: 'Asia/Shanghai',
          notifications: {
            email: true,
            sms: false,
            push: true
          }
        }
      },
      ...overrides
    };

    return user;
  }

  // 生成支付数据
  generatePayment(overrides = {}) {
    const currencies = ['USD', 'EUR', 'CNY', 'JPY', 'GBP'];
    const statuses = ['pending', 'processing', 'completed', 'failed', 'cancelled', 'refunded'];
    const categories = ['shopping', 'services', 'transfer', 'subscription', 'donation', 'other'];

    const payment = {
      id: this.generateId('payment'),
      userId: this.generateId('user'),
      amount: this.faker.finance.amount({ min: 1, max: 10000 }),
      currency: this.faker.helpers.arrayElement(currencies),
      description: this.faker.commerce.productDescription(),
      category: this.faker.helpers.arrayElement(categories),
      status: this.faker.helpers.arrayElement(statuses),
      paymentMethod: this.faker.helpers.arrayElement(['credit_card', 'bank_transfer', 'crypto', 'wallet']),
      metadata: {
        orderId: this.generateId('order'),
        productId: this.generateId('product'),
        quantity: this.faker.number.int({ min: 1, max: 10 }),
        discount: this.faker.finance.amount({ min: 0, max: 100 }),
        tax: this.faker.finance.amount({ min: 0, max: 50 }),
        testData: true
      },
      blockchain: {
        network: this.faker.helpers.arrayElement(['ethereum', 'polkadot', 'binance', 'polygon']),
        txHash: this.generateTransactionHash(),
        blockNumber: this.faker.number.int({ min: 1000000, max: 20000000 }),
        confirmations: this.faker.number.int({ min: 1, max: 12 }),
        gasUsed: this.faker.number.int({ min: 21000, max: 500000 }),
        gasPrice: this.faker.number.int({ min: 10, max: 100 })
      },
      fees: {
        platform: this.faker.finance.amount({ min: 0.1, max: 10 }),
        network: this.faker.finance.amount({ min: 0.01, max: 5 }),
        total: 0
      },
      createdAt: this.faker.date.past(),
      updatedAt: this.faker.date.recent(),
      completedAt: null,
      ...overrides
    };

    // 计算总费用
    payment.fees.total = parseFloat(payment.fees.platform) + parseFloat(payment.fees.network);

    // 如果状态是完成，设置完成时间
    if (payment.status === 'completed' && !payment.completedAt) {
      payment.completedAt = this.faker.date.between(payment.createdAt, new Date());
    }

    return payment;
  }

  // 生成交易数据
  generateTransaction(overrides = {}) {
    const types = ['payment', 'transfer', 'refund', 'chargeback', 'fee'];
    const statuses = ['pending', 'confirmed', 'failed', 'cancelled'];

    const transaction = {
      id: this.generateId('tx'),
      paymentId: this.generateId('payment'),
      userId: this.generateId('user'),
      type: this.faker.helpers.arrayElement(types),
      amount: this.faker.finance.amount({ min: 0.01, max: 50000 }),
      currency: this.faker.helpers.arrayElement(['USD', 'EUR', 'CNY', 'BTC', 'ETH']),
      status: this.faker.helpers.arrayElement(statuses),
      fee: this.faker.finance.amount({ min: 0.01, max: 50 }),
      netAmount: 0, // 将计算
      description: this.faker.lorem.sentence(),
      reference: this.generateReference(),
      metadata: {
        source: this.faker.helpers.arrayElement(['api', 'web', 'mobile', 'webhook']),
        ip: this.faker.internet.ip(),
        userAgent: this.faker.internet.userAgent(),
        testData: true
      },
      blockchain: {
        network: this.faker.helpers.arrayElement(['ethereum', 'polkadot', 'binance']),
        txHash: this.generateTransactionHash(),
        blockHash: this.generateBlockHash(),
        blockNumber: this.faker.number.int({ min: 1000000, max: 20000000 }),
        confirmations: this.faker.number.int({ min: 0, max: 12 }),
        gasUsed: this.faker.number.int({ min: 21000, max: 500000 }),
        gasPrice: this.faker.number.int({ min: 10, max: 100 })
      },
      createdAt: this.faker.date.past(),
      updatedAt: this.faker.date.recent(),
      ...overrides
    };

    // 计算净额
    transaction.netAmount = parseFloat(transaction.amount) - parseFloat(transaction.fee);

    return transaction;
  }

  // 生成区块链相关数据
  generateBlockchainData(overrides = {}) {
    const networks = ['ethereum', 'polkadot', 'binance', 'polygon', 'avalanche'];
    const operations = ['transfer', 'bridge', 'swap', 'stake', 'unstake'];

    const blockchainData = {
      id: this.generateId('bc'),
      operation: this.faker.helpers.arrayElement(operations),
      sourceNetwork: this.faker.helpers.arrayElement(networks),
      targetNetwork: this.faker.helpers.arrayElement(networks),
      asset: this.faker.helpers.arrayElement(['ETH', 'DOT', 'BTC', 'USDC', 'DAI']),
      amount: this.faker.finance.amount({ min: 0.001, max: 1000 }),
      assetDecimals: this.faker.number.int({ min: 6, max: 18 }),
      fromAddress: this.generateAddress(),
      toAddress: this.generateAddress(),
      bridgeContract: this.generateAddress(),
      status: this.faker.helpers.arrayElement(['pending', 'processing', 'completed', 'failed']),
      sourceTx: {
        hash: this.generateTransactionHash(),
        blockNumber: this.faker.number.int({ min: 1000000, max: 20000000 }),
        confirmations: this.faker.number.int({ min: 1, max: 12 }),
        status: 'confirmed'
      },
      targetTx: {
        hash: null,
        blockNumber: null,
        confirmations: 0,
        status: 'pending'
      },
      metadata: {
        userId: this.generateId('user'),
        paymentId: this.generateId('payment'),
        testData: true
      },
      createdAt: this.faker.date.past(),
      updatedAt: this.faker.date.recent(),
      ...overrides
    };

    return blockchainData;
  }

  // 生成跨链桥数据
  generateBridgeData(overrides = {}) {
    const bridgeData = {
      id: this.generateId('bridge'),
      sourceChain: this.faker.helpers.arrayElement(['ethereum', 'polkadot']),
      targetChain: this.faker.helpers.arrayElement(['ethereum', 'polkadot']),
      asset: this.faker.helpers.arrayElement(['ETH', 'DOT', 'BTC', 'USDC']),
      amount: this.faker.finance.amount({ min: 0.1, max: 100 }),
      user: {
        id: this.generateId('user'),
        address: this.generateAddress()
      },
      status: this.faker.helpers.arrayElement(['initiated', 'locked', 'minted', 'completed', 'failed']),
      transactions: {
        lock: {
          hash: this.generateTransactionHash(),
          blockNumber: this.faker.number.int({ min: 1000000, max: 20000000 }),
          confirmations: this.faker.number.int({ min: 1, max: 12 }),
          status: 'confirmed'
        },
        mint: {
          hash: null,
          blockNumber: null,
          confirmations: 0,
          status: 'pending'
        }
      },
      fees: {
        network: this.faker.finance.amount({ min: 0.001, max: 0.1 }),
        bridge: this.faker.finance.amount({ min: 0.01, max: 0.5 }),
        total: 0
      },
      metadata: {
        testId: this.generateId('test'),
        testData: true
      },
      createdAt: this.faker.date.past(),
      updatedAt: this.faker.date.recent(),
      ...overrides
    };

    // 计算总费用
    bridgeData.fees.total = parseFloat(bridgeData.fees.network) + parseFloat(bridgeData.fees.bridge);

    return bridgeData;
  }

  // 生成API密钥数据
  generateApiKey(overrides = {}) {
    const apiKey = {
      id: this.generateId('apikey'),
      userId: this.generateId('user'),
      name: this.faker.company.name() + ' API Key',
      key: this.generateApiKeyString(),
      secret: this.generateSecretString(),
      permissions: this.generatePermissions(),
      restrictions: {
        ipWhitelist: [],
        rateLimit: 1000,
        allowedDomains: []
      },
      status: this.faker.helpers.arrayElement(['active', 'inactive', 'revoked']),
      lastUsed: this.faker.date.recent(),
      expiresAt: this.faker.date.future(),
      createdAt: this.faker.date.past(),
      updatedAt: this.faker.date.recent(),
      ...overrides
    };

    return apiKey;
  }

  // 生成审计日志数据
  generateAuditLog(overrides = {}) {
    const actions = ['login', 'logout', 'create', 'update', 'delete', 'transfer', 'payment', 'refund'];
    const resources = ['user', 'payment', 'transaction', 'api_key', 'settings', 'profile'];

    const auditLog = {
      id: this.generateId('audit'),
      userId: this.generateId('user'),
      action: this.faker.helpers.arrayElement(actions),
      resource: this.faker.helpers.arrayElement(resources),
      resourceId: this.generateId('resource'),
      details: {
        oldValues: {},
        newValues: {},
        changes: []
      },
      ip: this.faker.internet.ip(),
      userAgent: this.faker.internet.userAgent(),
      sessionId: this.generateId('session'),
      result: this.faker.helpers.arrayElement(['success', 'failure', 'error']),
      errorMessage: null,
      metadata: {
        testData: true,
        testId: this.generateId('test')
      },
      timestamp: this.faker.date.recent(),
      ...overrides
    };

    // 如果操作失败，添加错误消息
    if (auditLog.result === 'failure' || auditLog.result === 'error') {
      auditLog.errorMessage = this.faker.lorem.sentence();
    }

    return auditLog;
  }

  // 生成性能测试数据
  generatePerformanceMetrics(overrides = {}) {
    const metrics = {
      id: this.generateId('metric'),
      timestamp: new Date(),
      type: this.faker.helpers.arrayElement(['api', 'database', 'blockchain', 'cache']),
      operation: this.faker.helpers.arrayElement(['read', 'write', 'query', 'transaction']),
      duration: this.faker.number.int({ min: 1, max: 10000 }), // 毫秒
      cpu: this.faker.number.int({ min: 1, max: 100 }), // 百分比
      memory: this.faker.number.int({ min: 1, max: 100 }), // 百分比
      disk: this.faker.number.int({ min: 1, max: 100 }), // 百分比
      network: {
        bytesIn: this.faker.number.int({ min: 1000, max: 1000000 }),
        bytesOut: this.faker.number.int({ min: 1000, max: 1000000 }),
        packetsIn: this.faker.number.int({ min: 10, max: 1000 }),
        packetsOut: this.faker.number.int({ min: 10, max: 1000 })
      },
      database: {
        queries: this.faker.number.int({ min: 1, max: 100 }),
        slowQueries: this.faker.number.int({ min: 0, max: 10 }),
        connections: this.faker.number.int({ min: 1, max: 50 })
      },
      error: {
        count: this.faker.number.int({ min: 0, max: 10 }),
        rate: this.faker.number.float({ min: 0, max: 10, precision: 0.01 })
      },
      metadata: {
        testData: true,
        environment: 'testnet',
        serverId: this.generateId('server')
      },
      ...overrides
    };

    return metrics;
  }

  // 工具方法
  generateId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  generateTransactionHash() {
    return '0x' + crypto.randomBytes(32).toString('hex');
  }

  generateBlockHash() {
    return '0x' + crypto.randomBytes(32).toString('hex');
  }

  generateAddress() {
    return '0x' + crypto.randomBytes(20).toString('hex');
  }

  generateReference() {
    return crypto.randomBytes(8).toString('hex').toUpperCase();
  }

  generateApiKeyString() {
    return 'pk_' + crypto.randomBytes(32).toString('hex');
  }

  generateSecretString() {
    return crypto.randomBytes(64).toString('hex');
  }

  generatePermissions() {
    const allPermissions = [
      'payments:create',
      'payments:read',
      'payments:update',
      'payments:delete',
      'transactions:read',
      'users:read',
      'users:update',
      'api_keys:create',
      'api_keys:read',
      'api_keys:delete',
      'webhooks:create',
      'webhooks:read',
      'webhooks:delete'
    ];
    
    return this.faker.helpers.arrayElements(
      allPermissions,
      { min: 1, max: Math.min(5, allPermissions.length) }
    );
  }

  // 批量生成数据
  generateBatch(type, count, overrides = {}) {
    const data = [];
    for (let i = 0; i < count; i++) {
      let item;
      switch (type) {
        case 'user':
          item = this.generateUser(overrides);
          break;
        case 'payment':
          item = this.generatePayment(overrides);
          break;
        case 'transaction':
          item = this.generateTransaction(overrides);
          break;
        case 'blockchain':
          item = this.generateBlockchainData(overrides);
          break;
        case 'bridge':
          item = this.generateBridgeData(overrides);
          break;
        case 'apikey':
          item = this.generateApiKey(overrides);
          break;
        case 'audit':
          item = this.generateAuditLog(overrides);
          break;
        case 'metrics':
          item = this.generatePerformanceMetrics(overrides);
          break;
        default:
          item = { id: this.generateId(type), ...overrides };
      }
      data.push(item);
    }
    return data;
  }

  // 生成特定场景的数据
  generateScenarioData(scenario) {
    switch (scenario) {
      case 'successful_payment':
        return {
          user: this.generateUser({ status: 'active' }),
          payment: this.generatePayment({ status: 'completed' }),
          transaction: this.generateTransaction({ status: 'confirmed' })
        };

      case 'failed_payment':
        return {
          user: this.generateUser(),
          payment: this.generatePayment({ status: 'failed' }),
          transaction: this.generateTransaction({ status: 'failed' })
        };

      case 'cross_chain_transfer':
        return {
          bridge: this.generateBridgeData({ status: 'completed' }),
          blockchain: this.generateBlockchainData({ status: 'completed' })
        };

      case 'high_volume':
        return {
          users: this.generateBatch('user', 100),
          payments: this.generateBatch('payment', 1000),
          transactions: this.generateBatch('transaction', 1000)
        };

      case 'stress_test':
        return {
          metrics: this.generateBatch('metrics', 100),
          auditLogs: this.generateBatch('audit', 500)
        };

      default:
        return {
          user: this.generateUser(),
          payment: this.generatePayment()
        };
    }
  }
}

module.exports = TestDataGenerator;
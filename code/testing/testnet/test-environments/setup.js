/**
 * 测试环境设置文件
 * 在每个测试文件执行前运行，设置全局测试环境
 */

const { config } = require('./config');
const mongoose = require('mongoose');
const Web3 = require('web3');
const { ApiPromise, WsProvider } = require('@polkadot/api');
const Redis = require('redis');

// 全局测试变量
global.testConfig = config;
global.testResults = [];
global.testMetrics = {
  startTime: null,
  endTime: null,
  totalTests: 0,
  passedTests: 0,
  failedTests: 0,
  skippedTests: 0,
  executionTime: 0
};

// 数据库连接
let mongoConnection = null;
let redisClient = null;
let polkadotApi = null;
let web3Instance = null;

// 测试环境初始化
async function setupTestEnvironment() {
  console.log('🚀 初始化测试环境...');
  
  const env = process.env.TEST_ENV || 'development';
  const envConfig = config.environments[env];
  
  if (!envConfig) {
    throw new Error(`未找到测试环境配置: ${env}`);
  }

  try {
    // 连接MongoDB
    if (envConfig.database) {
      mongoConnection = await mongoose.connect(envConfig.database, config.database.mongo.options);
      console.log('✅ MongoDB连接成功');
    }

    // 连接Redis
    if (envConfig.redis) {
      redisClient = Redis.createClient({
        url: envConfig.redis
      });
      await redisClient.connect();
      console.log('✅ Redis连接成功');
    }

    // 连接Polkadot网络
    if (envConfig.polkadotRpc) {
      const wsProvider = new WsProvider(envConfig.polkadotRpc);
      polkadotApi = await ApiPromise.create({ provider: wsProvider });
      await polkadotApi.isReady;
      console.log('✅ Polkadot API连接成功');
    }

    // 连接Ethereum网络
    if (envConfig.ethereumRpc) {
      web3Instance = new Web3(new Web3.providers.HttpProvider(envConfig.ethereumRpc));
      const isConnected = await web3Instance.eth.net.isListening();
      if (isConnected) {
        console.log('✅ Ethereum Web3连接成功');
      }
    }

    // 设置全局变量
    global.mongoConnection = mongoConnection;
    global.redisClient = redisClient;
    global.polkadotApi = polkadotApi;
    global.web3 = web3Instance;
    global.currentEnv = env;
    global.envConfig = envConfig;

    // 初始化测试数据
    await initializeTestData();

    console.log('✅ 测试环境初始化完成');
  } catch (error) {
    console.error('❌ 测试环境初始化失败:', error);
    throw error;
  }
}

// 初始化测试数据
async function initializeTestData() {
  console.log('📊 初始化测试数据...');
  
  try {
    // 清理旧的测试数据
    await cleanupTestData();
    
    // 创建测试用户
    await createTestUsers();
    
    // 创建测试交易
    await createTestTransactions();
    
    // 创建测试配置
    await createTestConfigurations();
    
    console.log('✅ 测试数据初始化完成');
  } catch (error) {
    console.error('❌ 测试数据初始化失败:', error);
    throw error;
  }
}

// 清理测试数据
async function cleanupTestData() {
  console.log('🧹 清理测试数据...');
  
  if (mongoConnection) {
    // 清理MongoDB测试数据
    const collections = ['users', 'transactions', 'payments', 'audit_logs', 'test_data'];
    for (const collection of collections) {
      try {
        await mongoConnection.connection.db.collection(collection).deleteMany({
          testData: true
        });
      } catch (error) {
        console.warn(`清理集合 ${collection} 失败:`, error.message);
      }
    }
  }

  if (redisClient) {
    // 清理Redis测试数据
    const keys = await redisClient.keys('test:*');
    if (keys.length > 0) {
      await redisClient.del(keys);
    }
  }
}

// 创建测试用户
async function createTestUsers() {
  const testUsers = [
    {
      _id: 'test_user_1',
      email: 'test1@example.com',
      username: 'testuser1',
      role: 'user',
      testData: true,
      createdAt: new Date()
    },
    {
      _id: 'test_user_2',
      email: 'test2@example.com',
      username: 'testuser2',
      role: 'admin',
      testData: true,
      createdAt: new Date()
    }
  ];

  if (mongoConnection) {
    const User = mongoConnection.connection.db.collection('users');
    await User.insertMany(testUsers);
  }
}

// 创建测试交易
async function createTestTransactions() {
  const testTransactions = [
    {
      _id: 'test_tx_1',
      type: 'payment',
      amount: '100.00',
      currency: 'USD',
      status: 'completed',
      testData: true,
      createdAt: new Date()
    },
    {
      _id: 'test_tx_2',
      type: 'transfer',
      amount: '50.00',
      currency: 'ETH',
      status: 'pending',
      testData: true,
      createdAt: new Date()
    }
  ];

  if (mongoConnection) {
    const Transaction = mongoConnection.connection.db.collection('transactions');
    await Transaction.insertMany(testTransactions);
  }
}

// 创建测试配置
async function createTestConfigurations() {
  const testConfigs = [
    {
      _id: 'test_config_1',
      key: 'test_mode',
      value: 'enabled',
      testData: true,
      createdAt: new Date()
    }
  ];

  if (mongoConnection) {
    const Config = mongoConnection.connection.db.collection('configurations');
    await Config.insertMany(testConfigs);
  }
}

// 测试环境清理
async function cleanupTestEnvironment() {
  console.log('🧹 清理测试环境...');
  
  try {
    await cleanupTestData();
    
    if (mongoConnection) {
      await mongoConnection.disconnect();
      console.log('✅ MongoDB连接已关闭');
    }

    if (redisClient) {
      await redisClient.quit();
      console.log('✅ Redis连接已关闭');
    }

    if (polkadotApi) {
      await polkadotApi.disconnect();
      console.log('✅ Polkadot API连接已关闭');
    }

    console.log('✅ 测试环境清理完成');
  } catch (error) {
    console.error('❌ 测试环境清理失败:', error);
  }
}

// 工具函数
const testUtils = {
  // 生成测试ID
  generateTestId: () => `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
  
  // 生成测试数据
  generateTestData: (type, count = 1) => {
    const data = [];
    for (let i = 0; i < count; i++) {
      data.push({
        id: testUtils.generateTestId(),
        timestamp: new Date(),
        type: type,
        data: {
          value: Math.random() * 1000,
          text: `Test data ${i + 1}`,
          boolean: Math.random() > 0.5
        }
      });
    }
    return data;
  },
  
  // 等待函数
  sleep: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  
  // 重试函数
  retry: async (fn, maxAttempts = 3, delay = 1000) => {
    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (attempt < maxAttempts) {
          await testUtils.sleep(delay);
        }
      }
    }
    throw lastError;
  },
  
  // 验证响应
  validateResponse: (response, schema) => {
    // 简单的响应验证逻辑
    if (!response) return false;
    if (schema.required) {
      for (const field of schema.required) {
        if (!(field in response)) return false;
      }
    }
    return true;
  },
  
  // 记录测试结果
  recordTestResult: (testName, status, duration, error = null) => {
    const result = {
      testName,
      status,
      duration,
      timestamp: new Date(),
      error: error ? error.message : null
    };
    
    global.testResults.push(result);
    global.testMetrics.totalTests++;
    
    if (status === 'passed') {
      global.testMetrics.passedTests++;
    } else if (status === 'failed') {
      global.testMetrics.failedTests++;
    } else {
      global.testMetrics.skippedTests++;
    }
  }
};

// 导出工具
global.testUtils = testUtils;

module.exports = {
  setupTestEnvironment,
  cleanupTestEnvironment,
  testUtils
};
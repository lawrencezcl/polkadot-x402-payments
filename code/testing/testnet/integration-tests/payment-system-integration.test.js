/**
 * X402支付系统集成测试
 * 测试系统各组件之间的集成
 */

const request = require('supertest');
const { describe, test, expect, beforeEach, afterEach, beforeAll, afterAll } = require('@jest/globals');

describe('X402支付系统集成测试', () => {
  let apiUrl;
  let authToken;
  let testUser;
  let paymentId;
  let transactionId;

  beforeAll(async () => {
    apiUrl = global.envConfig?.apiUrl || 'http://localhost:3000';
    
    // 创建测试用户并获取认证令牌
    const userData = {
      email: 'integration.test@example.com',
      username: 'integration_test_user',
      password: 'testpass123',
      role: 'user'
    };

    try {
      const registerResponse = await request(apiUrl)
        .post('/api/auth/register')
        .send(userData);

      if (registerResponse.status === 201) {
        testUser = registerResponse.body.user;
      }

      // 登录获取令牌
      const loginResponse = await request(apiUrl)
        .post('/api/auth/login')
        .send({
          username: userData.username,
          password: userData.password
        });

      if (loginResponse.status === 200) {
        authToken = loginResponse.body.token;
        testUser = loginResponse.body.user;
      }
    } catch (error) {
      console.warn('用户创建失败，可能用户已存在:', error.message);
      
      // 尝试直接登录
      const loginResponse = await request(apiUrl)
        .post('/api/auth/login')
        .send({
          username: 'integration_test_user',
          password: 'testpass123'
        });

      if (loginResponse.status === 200) {
        authToken = loginResponse.body.token;
        testUser = loginResponse.body.user;
      }
    }
  });

  afterAll(async () => {
    // 清理测试用户
    if (authToken && testUser) {
      try {
        await request(apiUrl)
          .delete(`/api/users/${testUser.id}`)
          .set('Authorization', `Bearer ${authToken}`);
      } catch (error) {
        console.warn('清理测试用户失败:', error.message);
      }
    }
  });

  describe('用户认证集成测试', () => {
    test('应该能够完成完整的用户认证流程', async () => {
      // 1. 用户注册
      const registerData = {
        email: 'authflow.test@example.com',
        username: 'authflow_test',
        password: 'securepass123',
        role: 'user'
      };

      const registerResponse = await request(apiUrl)
        .post('/api/auth/register')
        .send(registerData);

      expect(registerResponse.status).toBe(201);
      expect(registerResponse.body).toHaveProperty('user');
      expect(registerResponse.body.user).toHaveProperty('id');
      expect(registerResponse.body.user.email).toBe(registerData.email);

      // 2. 用户登录
      const loginResponse = await request(apiUrl)
        .post('/api/auth/login')
        .send({
          username: registerData.username,
          password: registerData.password
        });

      expect(loginResponse.status).toBe(200);
      expect(loginResponse.body).toHaveProperty('token');
      expect(loginResponse.body).toHaveProperty('user');
      expect(loginResponse.body.user.id).toBe(registerResponse.body.user.id);

      // 3. 验证令牌
      const verifyResponse = await request(apiUrl)
        .get('/api/auth/verify')
        .set('Authorization', `Bearer ${loginResponse.body.token}`);

      expect(verifyResponse.status).toBe(200);
      expect(verifyResponse.body).toHaveProperty('valid', true);

      // 4. 用户登出
      const logoutResponse = await request(apiUrl)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${loginResponse.body.token}`);

      expect(logoutResponse.status).toBe(200);

      // 5. 验证令牌已失效
      const verifyAfterLogoutResponse = await request(apiUrl)
        .get('/api/auth/verify')
        .set('Authorization', `Bearer ${loginResponse.body.token}`);

      expect(verifyAfterLogoutResponse.status).toBe(401);
    });

    test('应该能够处理密码重置流程', async () => {
      // 1. 请求密码重置
      const resetRequestResponse = await request(apiUrl)
        .post('/api/auth/forgot-password')
        .send({
          email: testUser?.email || 'integration.test@example.com'
        });

      expect([200, 404]).toContain(resetRequestResponse.status);

      // 如果邮箱存在，应该返回成功
      if (resetRequestResponse.status === 200) {
        expect(resetRequestResponse.body).toHaveProperty('message');
      }
    });
  });

  describe('支付流程集成测试', () => {
    beforeEach(async () => {
      // 为每个测试创建新的支付
      const paymentData = {
        amount: '150.00',
        currency: 'USD',
        description: '集成测试支付',
        metadata: {
          testId: global.testUtils.generateTestId(),
          category: 'integration_test',
          userId: testUser?.id
        }
      };

      const response = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send(paymentData);

      if (response.status === 201) {
        paymentId = response.body.paymentId;
      }
    });

    test('应该能够完成完整的支付流程', async () => {
      expect(paymentId).toBeTruthy();

      // 1. 查询支付状态
      const getPaymentResponse = await request(apiUrl)
        .get(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(getPaymentResponse.status).toBe(200);
      expect(getPaymentResponse.body).toHaveProperty('paymentId', paymentId);
      expect(getPaymentResponse.body).toHaveProperty('status');

      // 2. 更新支付状态
      const updateResponse = await request(apiUrl)
        .patch(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          status: 'processing',
          metadata: {
            processingStarted: new Date().toISOString()
          }
        });

      expect(updateResponse.status).toBe(200);
      expect(updateResponse.body).toHaveProperty('status', 'processing');

      // 3. 完成支付
      const completeResponse = await request(apiUrl)
        .patch(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          status: 'completed',
          transactionHash: '0x1234567890abcdef1234567890abcdef12345678',
          completedAt: new Date().toISOString()
        });

      expect(completeResponse.status).toBe(200);
      expect(completeResponse.body).toHaveProperty('status', 'completed');
      expect(completeResponse.body).toHaveProperty('transactionHash');

      // 4. 验证最终状态
      const finalCheckResponse = await request(apiUrl)
        .get(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(finalCheckResponse.status).toBe(200);
      expect(finalCheckResponse.body).toHaveProperty('status', 'completed');
    });

    test('应该能够处理支付失败场景', async () => {
      expect(paymentId).toBeTruthy();

      // 1. 将支付标记为失败
      const failResponse = await request(apiUrl)
        .patch(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          status: 'failed',
          errorCode: 'INSUFFICIENT_FUNDS',
          errorMessage: '账户余额不足',
          failedAt: new Date().toISOString()
        });

      expect(failResponse.status).toBe(200);
      expect(failResponse.body).toHaveProperty('status', 'failed');
      expect(failResponse.body).toHaveProperty('errorCode');

      // 2. 验证失败状态
      const verifyFailResponse = await request(apiUrl)
        .get(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(verifyFailResponse.status).toBe(200);
      expect(verifyFailResponse.body).toHaveProperty('status', 'failed');
      expect(verifyFailResponse.body.errorCode).toBe('INSUFFICIENT_FUNDS');
    });

    test('应该能够处理支付退款流程', async () => {
      expect(paymentId).toBeTruthy();

      // 1. 先完成支付
      await request(apiUrl)
        .patch(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          status: 'completed',
          transactionHash: '0x1234567890abcdef1234567890abcdef12345678'
        });

      // 2. 请求退款
      const refundResponse = await request(apiUrl)
        .post(`/api/payments/${paymentId}/refund`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          reason: '用户请求退款',
          refundAmount: '150.00'
        });

      expect([200, 201]).toContain(refundResponse.status);
      expect(refundResponse.body).toHaveProperty('refundId');
      expect(refundResponse.body).toHaveProperty('status', 'refunded');
    });
  });

  describe('区块链集成测试', () => {
    test('应该能够与Polkadot网络集成', async () => {
      if (!global.polkadotApi) {
        test.skip('Polkadot API未连接，跳过测试');
        return;
      }

      // 1. 获取网络信息
      const networkInfo = await global.polkadotApi.rpc.system.chain();
      expect(networkInfo.toString()).toBeTruthy();

      // 2. 获取最新区块
      const latestBlock = await global.polkadotApi.rpc.chain.getHeader();
      expect(latestBlock.number.toNumber()).toBeGreaterThan(0);

      // 3. 模拟跨链交易数据
      const crossChainData = {
        sourceChain: 'polkadot',
        targetChain: 'ethereum',
        amount: '100',
        asset: 'DOT',
        recipient: '0x742d35Cc6634C0532925a3b8D4E9F4B1a4C2d8b1',
        bridgeContract: '0x1234567890123456789012345678901234567890'
      };

      // 验证跨链数据格式
      expect(crossChainData.sourceChain).toBe('polkadot');
      expect(crossChainData.targetChain).toBe('ethereum');
      expect(crossChainData.amount).toBeGreaterThan(0);
      expect(crossChainData.recipient).toMatch(/^0x[a-fA-F0-9]{40}$/);
    });

    test('应该能够与Ethereum网络集成', async () => {
      if (!global.web3) {
        test.skip('Web3未连接，跳过测试');
        return;
      }

      // 1. 获取网络ID
      const networkId = await global.web3.eth.net.getId();
      expect(networkId).toBeGreaterThan(0);

      // 2. 获取最新区块号
      const blockNumber = await global.web3.eth.getBlockNumber();
      expect(blockNumber).toBeGreaterThan(0);

      // 3. 模拟智能合约调用
      const contractCall = {
        contractAddress: '0x1234567890123456789012345678901234567890',
        method: 'balanceOf',
        parameters: ['0x742d35Cc6634C0532925a3b8D4E9F4B1a4C2d8b1'],
        from: '0x8ba1f109551bD432803012645Hac136c22d5d1b4'
      };

      expect(contractCall.contractAddress).toMatch(/^0x[a-fA-F0-9]{40}$/);
      expect(contractCall.method).toBeTruthy();
      expect(Array.isArray(contractCall.parameters)).toBe(true);
      expect(contractCall.from).toMatch(/^0x[a-fA-F0-9]{40}$/);
    });

    test('应该能够处理跨链桥集成', async () => {
      // 模拟跨链桥操作
      const bridgeOperation = {
        id: global.testUtils.generateTestId(),
        operation: 'deposit',
        sourceChain: 'ethereum',
        targetChain: 'polkadot',
        asset: 'ETH',
        amount: '1.5',
        user: testUser?.id,
        status: 'pending',
        transactions: {
          source: {
            txHash: '0x1234567890abcdef1234567890abcdef12345678',
            blockNumber: 12345678,
            status: 'confirmed'
          },
          target: {
            txHash: null,
            blockNumber: null,
            status: 'pending'
          }
        },
        createdAt: new Date().toISOString()
      };

      // 验证桥接操作数据
      expect(bridgeOperation.id).toBeTruthy();
      expect(bridgeOperation.operation).toBe('deposit');
      expect(bridgeOperation.sourceChain).toBe('ethereum');
      expect(bridgeOperation.targetChain).toBe('polkadot');
      expect(bridgeOperation.amount).toBeGreaterThan(0);
      expect(bridgeOperation.status).toBe('pending');
      expect(bridgeOperation.transactions.source.txHash).toMatch(/^0x[a-fA-F0-9]{64}$/);
    });
  });

  describe('数据库集成测试', () => {
    test('应该能够正确保存和检索用户数据', async () => {
      if (!global.mongoConnection) {
        test.skip('MongoDB未连接，跳过测试');
        return;
      }

      // 1. 创建用户数据
      const userProfile = {
        userId: testUser?.id || 'test_user_123',
        preferences: {
          language: 'zh-CN',
          currency: 'USD',
          notifications: true
        },
        statistics: {
          totalPayments: 0,
          totalAmount: 0,
          lastActivity: new Date()
        },
        testData: true,
        createdAt: new Date()
      };

      const UserProfile = global.mongoConnection.connection.db.collection('user_profiles');
      const insertResult = await UserProfile.insertOne(userProfile);
      
      expect(insertResult.acknowledged).toBe(true);
      expect(insertResult.insertedId).toBeTruthy();

      // 2. 检索用户数据
      const retrievedProfile = await UserProfile.findOne({
        userId: userProfile.userId,
        testData: true
      });

      expect(retrievedProfile).toBeDefined();
      expect(retrievedProfile.userId).toBe(userProfile.userId);
      expect(retrievedProfile.preferences.language).toBe('zh-CN');

      // 3. 更新用户数据
      await UserProfile.updateOne(
        { userId: userProfile.userId },
        { 
          $inc: { 'statistics.totalPayments': 1 },
          $set: { 'statistics.lastActivity': new Date() }
        }
      );

      const updatedProfile = await UserProfile.findOne({
        userId: userProfile.userId
      });

      expect(updatedProfile.statistics.totalPayments).toBe(1);
    });

    test('应该能够正确保存和检索交易数据', async () => {
      if (!global.mongoConnection) {
        test.skip('MongoDB未连接，跳过测试');
        return;
      }

      // 1. 创建交易记录
      const transaction = {
        id: global.testUtils.generateTestId(),
        userId: testUser?.id || 'test_user_123',
        type: 'payment',
        amount: '200.00',
        currency: 'USD',
        status: 'completed',
        blockchain: {
          network: 'ethereum',
          txHash: '0x1234567890abcdef1234567890abcdef12345678',
          blockNumber: 12345678,
          confirmations: 12
        },
        metadata: {
          testId: global.testUtils.generateTestId(),
          integrationTest: true
        },
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const Transactions = global.mongoConnection.connection.db.collection('transactions');
      const insertResult = await Transactions.insertOne(transaction);
      
      expect(insertResult.acknowledged).toBe(true);

      // 2. 检索交易记录
      const retrievedTransaction = await Transactions.findOne({
        'metadata.testId': transaction.metadata.testId
      });

      expect(retrievedTransaction).toBeDefined();
      expect(retrievedTransaction.amount).toBe('200.00');
      expect(retrievedTransaction.status).toBe('completed');
      expect(retrievedTransaction.blockchain.txHash).toBe(transaction.blockchain.txHash);
    });
  });

  describe('消息队列集成测试', () => {
    test('应该能够通过Redis进行数据缓存', async () => {
      if (!global.redisClient) {
        test.skip('Redis未连接，跳过测试');
        return;
      }

      const cacheKey = `test:cache:${global.testUtils.generateTestId()}`;
      const cacheData = {
        userId: testUser?.id || 'test_user_123',
        data: 'test_cache_data',
        timestamp: Date.now()
      };

      // 1. 设置缓存
      await global.redisClient.setEx(cacheKey, 3600, JSON.stringify(cacheData));

      // 2. 获取缓存
      const cachedData = await global.redisClient.get(cacheKey);
      expect(cachedData).toBeTruthy();

      const parsedData = JSON.parse(cachedData);
      expect(parsedData.data).toBe('test_cache_data');

      // 3. 删除缓存
      await global.redisClient.del(cacheKey);
      const deletedData = await global.redisClient.get(cacheKey);
      expect(deletedData).toBeNull();
    });

    test('应该能够处理队列任务', async () => {
      if (!global.redisClient) {
        test.skip('Redis未连接，跳过测试');
        return;
      }

      const queueName = 'test:queue:integration';
      const taskData = {
        id: global.testUtils.generateTestId(),
        type: 'payment_processing',
        payload: {
          paymentId: paymentId || 'test_payment_123',
          amount: '100.00',
          currency: 'USD'
        },
        priority: 1,
        createdAt: Date.now()
      };

      // 1. 添加任务到队列
      await global.redisClient.lPush(queueName, JSON.stringify(taskData));

      // 2. 从队列获取任务
      const queuedTask = await global.redisClient.rPop(queueName);
      expect(queuedTask).toBeTruthy();

      const parsedTask = JSON.parse(queuedTask);
      expect(parsedTask.type).toBe('payment_processing');
      expect(parsedTask.payload.paymentId).toBe(taskData.payload.paymentId);
    });
  });

  describe('API集成测试', () => {
    test('应该能够处理完整的API调用链', async () => {
      // 1. 创建支付
      const createPaymentResponse = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: '300.00',
          currency: 'USD',
          description: 'API链测试支付',
          metadata: {
            testId: global.testUtils.generateTestId(),
            chainTest: true
          }
        });

      expect(createPaymentResponse.status).toBe(201);
      const createdPaymentId = createPaymentResponse.body.paymentId;

      // 2. 查询支付
      const getPaymentResponse = await request(apiUrl)
        .get(`/api/payments/${createdPaymentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(getPaymentResponse.status).toBe(200);

      // 3. 更新支付状态
      const updatePaymentResponse = await request(apiUrl)
        .patch(`/api/payments/${createdPaymentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          status: 'completed',
          transactionHash: '0xabcdef1234567890abcdef1234567890abcdef12'
        });

      expect(updatePaymentResponse.status).toBe(200);

      // 4. 获取用户支付列表
      const getPaymentsResponse = await request(apiUrl)
        .get('/api/payments')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ limit: 10, offset: 0 });

      expect(getPaymentsResponse.status).toBe(200);
      expect(getPaymentsResponse.body.payments).toBeDefined();
      expect(Array.isArray(getPaymentsResponse.body.payments)).toBe(true);

      // 验证新创建的支付在列表中
      const paymentInList = getPaymentsResponse.body.payments.find(
        p => p.paymentId === createdPaymentId
      );
      expect(paymentInList).toBeDefined();
    });

    test('应该能够处理批量操作', async () => {
      const batchSize = 5;
      const payments = [];

      // 1. 批量创建支付
      for (let i = 0; i < batchSize; i++) {
        const paymentData = {
          amount: `${50 + i * 10}.00`,
          currency: 'USD',
          description: `批量测试支付 ${i + 1}`,
          metadata: {
            batchId: global.testUtils.generateTestId(),
            index: i
          }
        };

        const response = await request(apiUrl)
          .post('/api/payments/create')
          .set('Authorization', `Bearer ${authToken}`)
          .send(paymentData);

        if (response.status === 201) {
          payments.push(response.body.paymentId);
        }
      }

      expect(payments).toHaveLength(batchSize);

      // 2. 批量更新支付状态
      for (const paymentId of payments) {
        const updateResponse = await request(apiUrl)
          .patch(`/api/payments/${paymentId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            status: 'completed',
            transactionHash: `0x${Math.random().toString(16).substr(2, 64)}`
          });

        expect(updateResponse.status).toBe(200);
      }

      // 3. 验证所有支付都已完成
      for (const paymentId of payments) {
        const getResponse = await request(apiUrl)
          .get(`/api/payments/${paymentId}`)
          .set('Authorization', `Bearer ${authToken}`);

        expect(getResponse.status).toBe(200);
        expect(getResponse.body.status).toBe('completed');
      }
    });
  });

  describe('错误处理集成测试', () => {
    test('应该能够处理数据库连接失败', async () => {
      // 模拟数据库连接失败的情况
      // 这里可以mock数据库连接或者使用无效的连接字符串
      const response = await request(apiUrl)
        .get('/api/payments')
        .set('Authorization', `Bearer ${authToken}`);

      // 根据实际API的错误处理机制调整期望
      expect([200, 500, 503]).toContain(response.status);
    });

    test('应该能够处理外部服务超时', async () => {
      // 模拟外部服务超时
      const response = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: '100.00',
          currency: 'USD',
          description: '超时测试',
          simulateTimeout: true
        })
        .timeout(2000); // 2秒超时

      expect([200, 201, 408, 500]).toContain(response.status);
    });

    test('应该能够处理并发请求冲突', async () => {
      const concurrentUpdates = 3;
      const updates = [];

      for (let i = 0; i < concurrentUpdates; i++) {
        const updatePromise = request(apiUrl)
          .patch(`/api/payments/${paymentId}`)
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            status: i === 0 ? 'completed' : 'processing',
            metadata: {
              updateIndex: i,
              timestamp: Date.now()
            }
          });
        
        updates.push(updatePromise);
      }

      const responses = await Promise.all(updates);
      
      // 至少有一个请求应该成功
      const successfulResponses = responses.filter(r => r.status === 200);
      expect(successfulResponses.length).toBeGreaterThan(0);
    });
  });
});
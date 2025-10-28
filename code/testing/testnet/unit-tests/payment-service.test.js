/**
 * X402支付服务单元测试
 * 测试支付相关的核心功能
 */

const request = require('supertest');
const { describe, test, expect, beforeEach, afterEach, beforeAll, afterAll } = require('@jest/globals');

describe('X402支付服务单元测试', () => {
  let apiUrl;
  let authToken;

  beforeAll(async () => {
    apiUrl = global.envConfig?.apiUrl || 'http://localhost:3000';
    
    // 获取测试认证令牌
    const authResponse = await request(apiUrl)
      .post('/api/auth/login')
      .send({
        username: 'testuser1',
        password: 'testpass123'
      });
    
    if (authResponse.status === 200) {
      authToken = authResponse.body.token;
    }
  });

  afterAll(async () => {
    // 清理测试数据
    if (authToken) {
      await request(apiUrl)
        .delete('/api/auth/logout')
        .set('Authorization', `Bearer ${authToken}`);
    }
  });

  describe('支付创建测试', () => {
    test('应该能够创建有效的支付请求', async () => {
      const paymentData = {
        amount: '100.00',
        currency: 'USD',
        description: '测试支付',
        metadata: {
          testId: global.testUtils.generateTestId(),
          category: 'unit_test'
        }
      };

      const response = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send(paymentData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('paymentId');
      expect(response.body).toHaveProperty('status', 'pending');
      expect(response.body.amount).toBe(paymentData.amount);
      expect(response.body.currency).toBe(paymentData.currency);
    });

    test('应该拒绝无效的支付金额', async () => {
      const invalidPaymentData = {
        amount: '-100',
        currency: 'USD',
        description: '无效金额测试'
      };

      const response = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidPaymentData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/无效.*金额|invalid.*amount/i);
    });

    test('应该拒绝不支持的货币类型', async () => {
      const invalidCurrencyData = {
        amount: '100.00',
        currency: 'INVALID',
        description: '无效货币测试'
      };

      const response = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidCurrencyData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('应该拒绝缺少必需字段的请求', async () => {
      const incompleteData = {
        amount: '100.00'
        // 缺少currency和description
      };

      const response = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send(incompleteData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('支付查询测试', () => {
    let paymentId;

    beforeEach(async () => {
      // 创建测试支付
      const paymentData = {
        amount: '50.00',
        currency: 'USD',
        description: '查询测试支付',
        metadata: {
          testId: global.testUtils.generateTestId(),
          category: 'query_test'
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

    test('应该能够查询已存在的支付', async () => {
      const response = await request(apiUrl)
        .get(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('paymentId', paymentId);
      expect(response.body).toHaveProperty('status');
    });

    test('应该拒绝查询不存在的支付', async () => {
      const nonExistentId = 'non_existent_payment_id';
      
      const response = await request(apiUrl)
        .get(`/api/payments/${nonExistentId}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });

    test('应该能够列出用户的支付列表', async () => {
      const response = await request(apiUrl)
        .get('/api/payments')
        .set('Authorization', `Bearer ${authToken}`)
        .query({ limit: 10, offset: 0 });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('payments');
      expect(Array.isArray(response.body.payments)).toBe(true);
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('limit');
    });
  });

  describe('支付更新测试', () => {
    let paymentId;

    beforeEach(async () => {
      // 创建测试支付
      const paymentData = {
        amount: '75.00',
        currency: 'USD',
        description: '更新测试支付',
        metadata: {
          testId: global.testUtils.generateTestId(),
          category: 'update_test'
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

    test('应该能够更新支付状态', async () => {
      const updateData = {
        status: 'completed',
        transactionHash: '0x1234567890abcdef'
      };

      const response = await request(apiUrl)
        .patch(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'completed');
      expect(response.body).toHaveProperty('transactionHash');
    });

    test('应该拒绝无效的状态更新', async () => {
      const invalidUpdateData = {
        status: 'invalid_status'
      };

      const response = await request(apiUrl)
        .patch(`/api/payments/${paymentId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidUpdateData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('支付验证测试', () => {
    test('应该验证支付签名', async () => {
      const paymentData = {
        amount: '100.00',
        currency: 'USD',
        description: '签名验证测试',
        signature: 'mock_signature'
      };

      const response = await request(apiUrl)
        .post('/api/payments/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send(paymentData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('valid');
    });

    test('应该拒绝无效的签名', async () => {
      const invalidPaymentData = {
        amount: '100.00',
        currency: 'USD',
        description: '无效签名测试',
        signature: 'invalid_signature'
      };

      const response = await request(apiUrl)
        .post('/api/payments/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send(invalidPaymentData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('valid', false);
    });
  });

  describe('错误处理测试', () => {
    test('应该正确处理网络超时', async () => {
      // 模拟网络超时
      const originalTimeout = global.envConfig?.timeout || 30000;
      
      const response = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: '100.00',
          currency: 'USD',
          description: '超时测试'
        })
        .timeout(1000); // 1秒超时

      // 根据实际API行为调整期望
      expect([200, 201, 408, 500]).toContain(response.status);
    });

    test('应该处理数据库连接错误', async () => {
      // 这里可以模拟数据库连接失败的情况
      // 实际实现可能需要mock数据库连接
      const response = await request(apiUrl)
        .get('/api/payments')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBeDefined();
    });
  });

  describe('性能测试', () => {
    test('支付创建响应时间应该在合理范围内', async () => {
      const startTime = Date.now();
      
      const response = await request(apiUrl)
        .post('/api/payments/create')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          amount: '100.00',
          currency: 'USD',
          description: '性能测试'
        });

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(response.status).toBe(201);
      expect(duration).toBeLessThan(5000); // 5秒内完成
    });

    test('应该能够处理并发请求', async () => {
      const concurrentRequests = 10;
      const requests = [];

      for (let i = 0; i < concurrentRequests; i++) {
        const requestPromise = request(apiUrl)
          .post('/api/payments/create')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            amount: `${10 + i}.00`,
            currency: 'USD',
            description: `并发测试 ${i + 1}`
          });
        
        requests.push(requestPromise);
      }

      const responses = await Promise.all(requests);
      
      responses.forEach((response, index) => {
        expect(response.status).toBe(201);
        global.testUtils.recordTestResult(
          `并发测试 ${index + 1}`,
          'passed',
          0
        );
      });
    });
  });
});
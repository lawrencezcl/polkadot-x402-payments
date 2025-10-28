/**
 * X402支付系统 - 支付服务单元测试
 * 测试支付处理、验证、错误处理等核心功能
 */

const { describe, test, expect, beforeEach, afterEach } = require('@jest/globals');
const PaymentService = require('../src/services/PaymentService');
const BlockchainService = require('../src/services/BlockchainService');

describe('支付服务单元测试', () => {
  let paymentService;
  let mockBlockchainService;

  beforeEach(() => {
    mockBlockchainService = {
      createTransaction: jest.fn(),
      verifyTransaction: jest.fn(),
      getTransactionStatus: jest.fn()
    };
    
    paymentService = new PaymentService(mockBlockchainService);
  });

  describe('支付创建测试', () => {
    test('应该成功创建有效支付', async () => {
      const paymentData = {
        amount: 100,
        currency: 'USD',
        merchantId: 'merchant_123',
        description: '测试支付'
      };

      const result = await paymentService.createPayment(paymentData);
      
      expect(result).toHaveProperty('paymentId');
      expect(result).toHaveProperty('status', 'pending');
      expect(result.amount).toBe(paymentData.amount);
    });

    test('应该拒绝无效金额', async () => {
      const invalidPaymentData = {
        amount: -10,
        currency: 'USD',
        merchantId: 'merchant_123'
      };

      await expect(paymentService.createPayment(invalidPaymentData))
        .rejects.toThrow('无效的支付金额');
    });

    test('应该拒绝缺失必需字段', async () => {
      const incompletePaymentData = {
        amount: 100,
        currency: 'USD'
        // 缺少 merchantId
      };

      await expect(paymentService.createPayment(incompletePaymentData))
        .rejects.toThrow('缺少必需字段');
    });
  });

  describe('支付验证测试', () => {
    test('应该验证有效支付签名', async () => {
      const paymentId = 'payment_123';
      const signature = 'valid_signature';
      
      mockBlockchainService.verifyTransaction.mockResolvedValue(true);
      
      const result = await paymentService.verifyPayment(paymentId, signature);
      
      expect(result).toBe(true);
      expect(mockBlockchainService.verifyTransaction).toHaveBeenCalledWith(paymentId, signature);
    });

    test('应该拒绝无效签名', async () => {
      const paymentId = 'payment_123';
      const invalidSignature = 'invalid_signature';
      
      mockBlockchainService.verifyTransaction.mockResolvedValue(false);
      
      const result = await paymentService.verifyPayment(paymentId, invalidSignature);
      
      expect(result).toBe(false);
    });
  });

  describe('支付状态查询测试', () => {
    test('应该返回正确的支付状态', async () => {
      const paymentId = 'payment_123';
      const mockStatus = {
        status: 'confirmed',
        blockHeight: 12345,
        confirmations: 12
      };
      
      mockBlockchainService.getTransactionStatus.mockResolvedValue(mockStatus);
      
      const result = await paymentService.getPaymentStatus(paymentId);
      
      expect(result).toEqual(mockStatus);
    });

    test('应该处理不存在的支付', async () => {
      const nonExistentPaymentId = 'payment_999';
      
      mockBlockchainService.getTransactionStatus.mockRejectedValue(new Error('交易不存在'));
      
      await expect(paymentService.getPaymentStatus(nonExistentPaymentId))
        .rejects.toThrow('交易不存在');
    });
  });

  describe('错误处理测试', () => {
    test('应该处理网络错误', async () => {
      mockBlockchainService.createTransaction.mockRejectedValue(new Error('网络连接失败'));
      
      const paymentData = {
        amount: 100,
        currency: 'USD',
        merchantId: 'merchant_123'
      };

      await expect(paymentService.createPayment(paymentData))
        .rejects.toThrow('网络连接失败');
    });

    test('应该处理超时错误', async () => {
      mockBlockchainService.createTransaction.mockImplementation(() => 
        new Promise(resolve => setTimeout(resolve, 60000)) // 60秒超时
      );
      
      const paymentData = {
        amount: 100,
        currency: 'USD',
        merchantId: 'merchant_123'
      };

      await expect(paymentService.createPayment(paymentData))
        .rejects.toThrow();
    });
  });
});

describe('区块链服务集成测试', () => {
  let blockchainService;
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = {
      ...originalEnv,
      BLOCKCHAIN_RPC_URL: 'http://localhost:8545',
      PRIVATE_KEY: 'test_private_key'
    };
    blockchainService = new BlockchainService();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  test('应该成功连接到区块链网络', async () => {
    // 模拟网络连接
    const isConnected = await blockchainService.connect();
    expect(isConnected).toBeDefined();
  });

  test('应该成功部署智能合约', async () => {
    const contractCode = '0x608060405234801561001057600080fd5b50...';
    
    const result = await blockchainService.deployContract(contractCode);
    
    expect(result).toHaveProperty('contractAddress');
    expect(result).toHaveProperty('transactionHash');
  });

  test('应该正确处理合约调用', async () => {
    const contractAddress = '0x1234567890123456789012345678901234567890';
    const method = 'processPayment';
    const params = [100, 'USD'];
    
    const result = await blockchainService.callContract(contractAddress, method, params);
    
    expect(result).toBeDefined();
  });
});

module.exports = {
  PaymentService,
  BlockchainService
};
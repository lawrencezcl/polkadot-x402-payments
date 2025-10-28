/**
 * Jest测试设置文件
 */

const { PaymentTestUtils, logger } = require('../utils/test-utils');
const config = require('../configs/test-config');

// 全局测试设置
beforeAll(async () => {
  logger.info('开始Jest测试套件');
  
  // 设置测试超时
  jest.setTimeout(60000);
  
  // 初始化测试环境
  global.testUtils = new PaymentTestUtils(config.test);
  await global.testUtils.initialize();
  
  // 设置全局错误处理
  process.on('unhandledRejection', (reason, promise) => {
    logger.error('未处理的Promise拒绝:', { reason, promise });
  });
  
  process.on('uncaughtException', (error) => {
    logger.error('未捕获的异常:', error);
  });
});

// 每个测试后清理
afterEach(() => {
  // 清理测试数据
  if (global.testUtils && global.testUtils.metrics) {
    global.testUtils.metrics.payments = [];
    global.testUtils.metrics.errors = [];
    global.testUtils.metrics.performance = [];
  }
});

// 所有测试后清理
afterAll(async () => {
  logger.info('Jest测试套件完成');
  
  if (global.testUtils) {
    await global.testUtils.cleanup();
  }
});

// 全局测试工具函数
global.testHelpers = {
  /**
   * 创建随机支付请求
   */
  createRandomPayment: (options = {}) => {
    const defaults = {
      amount: (Math.random() * 10 + 0.1).toFixed(2),
      currency: ['ETH', 'DOT', 'USDC'][Math.floor(Math.random() * 3)],
      description: `随机测试支付 ${Date.now()}`,
      chain: ['ethereum', 'polkadot'][Math.floor(Math.random() * 2)],
      method: ['direct', 'escrow', 'crossChain'][Math.floor(Math.random() * 3)]
    };
    
    return global.testUtils.createPaymentRequest({ ...defaults, ...options });
  },
  
  /**
   * 等待指定时间
   */
  wait: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  
  /**
   * 验证支付结果
   */
  validatePaymentResult: (result) => {
    expect(result).toBeDefined();
    expect(typeof result.success).toBe('boolean');
    expect(result.duration).toBeGreaterThan(0);
    
    if (result.success) {
      expect(result.transactionId).toBeTruthy();
    } else {
      expect(result.error).toBeTruthy();
    }
  },
  
  /**
   * 验证跨链支付结果
   */
  validateCrossChainResult: (result) => {
    expect(result.success).toBe(true);
    expect(result.sourceTxId).toBeTruthy();
    expect(result.targetTxId).toBeTruthy();
    expect(result.duration).toBeGreaterThan(0);
  },
  
  /**
   * 生成测试数据
   */
  generateTestData: (count = 5) => {
    return Array.from({ length: count }, (_, i) => ({
      id: `test-${i + 1}`,
      amount: (Math.random() * 5 + 0.1).toFixed(2),
      currency: 'ETH',
      description: `测试数据 ${i + 1}`,
      timestamp: Date.now() + i
    }));
  },
  
  /**
   * 模拟网络延迟
   */
  simulateNetworkDelay: (min = 100, max = 1000) => {
    const delay = Math.random() * (max - min) + min;
    return new Promise(resolve => setTimeout(resolve, delay));
  },
  
  /**
   * 计算统计信息
   */
  calculateStats: (values) => {
    if (!values || values.length === 0) {
      return { count: 0, average: 0, min: 0, max: 0 };
    }
    
    const count = values.length;
    const sum = values.reduce((a, b) => a + b, 0);
    const average = sum / count;
    const min = Math.min(...values);
    const max = Math.max(...values);
    
    return { count, average, min, max };
  }
};

// 扩展expect匹配器
expect.extend({
  /**
   * 验证支付成功
   */
  toBeSuccessfulPayment(received) {
    const pass = received.success === true && 
                 received.transactionId && 
                 received.duration > 0;
    
    if (pass) {
      return {
        message: () => `期望支付失败，但收到了成功的支付: ${JSON.stringify(received)}`,
        pass: true
      };
    } else {
      return {
        message: () => `期望支付成功，但收到了失败的支付: ${JSON.stringify(received)}`,
        pass: false
      };
    }
  },
  
  /**
   * 验证响应时间在合理范围内
   */
  toHaveReasonableResponseTime(received, maxMs = 30000) {
    const pass = received.duration > 0 && received.duration <= maxMs;
    
    if (pass) {
      return {
        message: () => `期望响应时间超过 ${maxMs}ms，但收到了 ${received.duration}ms`,
        pass: true
      };
    } else {
      return {
        message: () => `期望响应时间在 ${maxMs}ms内，但收到了 ${received.duration}ms`,
        pass: false
      };
    }
  },
  
  /**
   * 验证跨链支付完整性
   */
  toBeCompleteCrossChainPayment(received) {
    const pass = received.success === true &&
                 received.sourceTxId &&
                 received.targetTxId &&
                (!received.bridgeTxId || received.bridgeTxId) && // bridgeTxId是可选的
                 received.duration > 0;
    
    if (pass) {
      return {
        message: () => `期望完整的跨链支付，但收到了不完整的支付: ${JSON.stringify(received)}`,
        pass: true
      };
    } else {
      return {
        message: () => `期望完整的跨链支付，但收到了: ${JSON.stringify(received)}`,
        pass: false
      };
    }
  },
  
  /**
   * 验证错误处理
   */
  toHandleError(received, expectedErrorType) {
    const pass = received.success === false && 
                 received.error && 
                 received.error.toLowerCase().includes(expectedErrorType.toLowerCase());
    
    if (pass) {
      return {
        message: () => `期望错误类型包含 "${expectedErrorType}"，但收到了其他错误: ${received.error}`,
        pass: true
      };
    } else {
      return {
        message: () => `期望错误类型包含 "${expectedErrorType}"，但收到了: ${received.error}`,
        pass: false
      };
    }
  }
});

// 控制台输出设置
console.log = (...args) => {
  if (process.env.NODE_ENV === 'test' && !process.env.VERBOSE_TESTS) {
    return; // 测试环境下静默输出
  }
  return originalConsole.log(...args);
};

// 错误处理
process.on('SIGINT', async () => {
  logger.info('收到SIGINT信号，正在清理测试环境...');
  if (global.testUtils) {
    await global.testUtils.cleanup();
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('收到SIGTERM信号，正在清理测试环境...');
  if (global.testUtils) {
    await global.testUtils.cleanup();
  }
  process.exit(0);
});
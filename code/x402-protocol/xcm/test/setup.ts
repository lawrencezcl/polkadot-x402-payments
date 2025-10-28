/**
 * Jest测试设置文件
 * 为XCM协议测试提供全局配置和工具函数
 */

import { Logger } from '../src/utils/logger';

// 设置全局日志级别
const originalConsoleLog = console.log;
const originalConsoleWarn = console.warn;
const originalConsoleError = console.error;

// 在测试期间减少日志输出
if (process.env.NODE_ENV === 'test') {
  console.log = () => {};
  console.warn = () => {};
  console.error = () => {};
}

// 全局测试配置
global.testConfig = {
  timeout: 30000,
  retries: 1,
  verbose: false
};

// 测试工具函数
global.testUtils = {
  /**
   * 等待指定时间
   */
  sleep: (ms: number): Promise<void> => {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  /**
   * 生成随机字符串
   */
  generateRandomString: (length: number = 10): string => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  },

  /**
   * 生成随机数字
   */
  generateRandomNumber: (min: number = 0, max: number = 1000): number => {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },

  /**
   * 创建测试消息
   */
  createTestMessage: (overrides: any = {}) => {
    const defaultMessage = {
      version: 3,
      id: `test_msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      source: {
        chainId: 'ethereum',
        chainType: 'evm',
        endpoint: 'https://eth-rpc.example.com',
        accountId: '0x1234567890123456789012345678901234567890'
      },
      destination: {
        chainId: 'polkadot',
        chainType: 'parachain',
        endpoint: 'wss://rpc.polkadot.io',
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      },
      type: 'payment_request',
      payload: {
        sessionId: `session_${Date.now()}`,
        payment: {
          amount: '1000000000000000000',
          asset: 'ETH',
          network: 'ethereum'
        },
        timestamp: Date.now()
      },
      timestamp: Date.now(),
      priority: 200
    };

    return { ...defaultMessage, ...overrides };
  },

  /**
   * 创建测试路由配置
   */
  createTestRoute: (overrides: any = {}) => {
    const defaultRoute = {
      routeId: `test_route_${Date.now()}`,
      sourceChainId: 'ethereum',
      destinationChainId: 'polkadot',
      status: 'active',
      weight: 100,
      latencyThreshold: 5000,
      successRateThreshold: 95,
      fees: {
        baseFee: '0.001',
        perWeightFee: '0.0001',
        minimumFee: '0.001',
        token: 'DOT'
      },
      validatorEndpoints: ['wss://rpc.polkadot.io'],
      lastUpdated: Date.now()
    };

    return { ...defaultRoute, ...overrides };
  },

  /**
   * 创建测试支付请求
   */
  createTestPaymentRequest: (overrides: any = {}) => {
    const defaultPayment = {
      amount: '1000000000000000000',
      asset: 'ETH',
      network: 'ethereum',
      scheme: 'transferWithAuthorization',
      signature: '0x1234567890abcdef',
      payer: '0x1234567890123456789012345678901234567890',
      payee: '0x0987654321098765432109876543210987654321',
      validAfter: Math.floor(Date.now() / 1000).toString(),
      validBefore: Math.floor(Date.now() / 1000 + 3600).toString(),
      nonce: `test_nonce_${Date.now()}`,
      chainId: 1,
      metadata: {
        description: '测试支付',
        reference: 'test_payment_001'
      }
    };

    return { ...defaultPayment, ...overrides };
  },

  /**
   * 验证对象结构
   */
  validateObjectStructure: (obj: any, requiredFields: string[]): boolean => {
    return requiredFields.every(field => field in obj && obj[field] !== undefined && obj[field] !== null);
  },

  /**
   * 比较对象（忽略某些字段）
   */
  compareObjects: (obj1: any, obj2: any, ignoreFields: string[] = []): boolean => {
    const normalize = (obj: any): any => {
      const normalized = { ...obj };
      ignoreFields.forEach(field => delete normalized[field]);
      return normalized;
    };

    return JSON.stringify(normalize(obj1)) === JSON.stringify(normalize(obj2));
  },

  /**
   * 测量函数执行时间
   */
  measureExecutionTime: async <T>(fn: () => Promise<T>): Promise<{ result: T; time: number }> => {
    const start = Date.now();
    const result = await fn();
    const time = Date.now() - start;
    return { result, time };
  },

  /**
   * 重试函数直到成功或超时
   */
  retryUntilSuccess: async <T>(
    fn: () => Promise<T>,
    maxAttempts: number = 5,
    delay: number = 100
  ): Promise<T> => {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        if (attempt < maxAttempts) {
          await global.testUtils.sleep(delay);
        }
      }
    }
    
    throw lastError!;
  }
};

// 全局错误处理
process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
});

// 测试前后清理
beforeAll(() => {
  // 测试前的全局设置
  if (process.env.VERBOSE_TESTS === 'true') {
    console.log = originalConsoleLog;
    console.warn = originalConsoleWarn;
    console.error = originalConsoleError;
  }
});

afterAll(() => {
  // 测试后的全局清理
  if (process.env.VERBOSE_TESTS === 'true') {
    console.log('所有测试完成');
  }
});

// 扩展Expect匹配器
expect.extend({
  /**
   * 验证对象是否包含所有必需字段
   */
  toHaveRequiredFields(received: any, requiredFields: string[]) {
    const missingFields = requiredFields.filter(field => !(field in received));
    
    if (missingFields.length > 0) {
      return {
        message: () => `对象缺少必需字段: ${missingFields.join(', ')}`,
        pass: false
      };
    }
    
    return {
      message: () => '对象包含所有必需字段',
      pass: true
    };
  },

  /**
   * 验证字符串是否为有效的URL
   */
  toBeValidUrl(received: string) {
    try {
      new URL(received);
      return {
        message: () => '字符串是有效的URL',
        pass: true
      };
    } catch {
      return {
        message: () => '字符串不是有效的URL',
        pass: false
      };
    }
  },

  /**
   * 验证数字在指定范围内
   */
  toBeInRange(received: number, min: number, max: number) {
    if (received >= min && received <= max) {
      return {
        message: () => `数字 ${received} 在范围 [${min}, ${max}] 内`,
        pass: true
      };
    } else {
      return {
        message: () => `数字 ${received} 不在范围 [${min}, ${max}] 内`,
        pass: false
      };
    }
  }
});

// 导出测试工具
export { global as globalTestConfig };
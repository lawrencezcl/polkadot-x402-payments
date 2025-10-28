/**
 * Jest测试设置文件
 * 在每个测试文件运行前执行
 */

import { jest } from '@jest/globals';

// 设置测试超时时间
jest.setTimeout(300000); // 5分钟

// 模拟控制台输出以减少测试输出噪音
const originalConsoleLog = console.log;
const originalConsoleWarn = console.warn;
const originalConsoleError = console.error;

beforeAll(() => {
  // 在测试期间静默某些控制台输出
  console.log = jest.fn();
  console.warn = jest.fn();
  console.error = jest.fn();
});

afterAll(() => {
  // 恢复原始控制台输出
  console.log = originalConsoleLog;
  console.warn = originalConsoleWarn;
  console.error = originalConsoleError;
});

// 模拟环境变量
process.env.NODE_ENV = 'test';
process.env.TEST_MODE = 'true';

// 模拟时间相关函数
const mockDate = new Date('2023-10-28T15:45:14.000Z');
jest.spyOn(global, 'Date').mockImplementation(() => mockDate);

// 模拟performance.now()
const originalPerformanceNow = performance.now;
let performanceNowValue = 0;
jest.spyOn(performance, 'now').mockImplementation(() => {
  performanceNowValue += 10;
  return performanceNowValue;
});

// 模拟crypto.randomUUID()
if (!global.crypto.randomUUID) {
  let uuidCounter = 0;
  global.crypto.randomUUID = () => {
    uuidCounter++;
    return `test-uuid-${uuidCounter}-${Date.now()}`;
  };
}

// 模拟Buffer
if (!global.Buffer) {
  global.Buffer = require('buffer').Buffer;
}

// 模拟process.nextTick
if (!process.nextTick) {
  process.nextTick = (callback: Function) => {
    setTimeout(callback, 0);
  };
}

// 全局测试工具函数
global.testUtils = {
  // 生成随机地址
  generateRandomAddress: (prefix: string = '0x'): string => {
    const chars = 'abcdef0123456789';
    let result = prefix;
    for (let i = prefix.length; i < 42; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  },

  // 生成随机金额
  generateRandomAmount: (min: number = 0.1, max: number = 10000): string => {
    const amount = Math.random() * (max - min) + min;
    return amount.toFixed(6);
  },

  // 生成随机交易哈希
  generateRandomTxHash: (): string => {
    const chars = 'abcdef0123456789';
    let result = '0x';
    for (let i = 0; i < 64; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  },

  // 生成随机转移ID
  generateRandomTransferId: (): string => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    return `transfer_${timestamp}_${random}`;
  },

  // 等待指定时间
  sleep: (ms: number): Promise<void> => {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  // 创建模拟错误
  createMockError: (message: string, code?: string): Error => {
    const error = new Error(message);
    if (code) {
      (error as any).code = code;
    }
    return error;
  },

  // 验证以太坊地址格式
  isValidEthereumAddress: (address: string): boolean => {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  },

  // 验证波卡地址格式
  isValidPolkadotAddress: (address: string): boolean => {
    return /^5[1-9A-HJ-NP-Za-km-z]{47}$/.test(address);
  },

  // 验证交易哈希格式
  isValidTxHash: (hash: string): boolean => {
    return /^0x[a-fA-F0-9]{64}$/.test(hash);
  }
};

// 全局断言扩展
expect.extend({
  toBeValidEthereumAddress(received: string) {
    const isValid = /^0x[a-fA-F0-9]{40}$/.test(received);
    return {
      message: () => `期望 ${received} 是有效的以太坊地址`,
      pass: isValid
    };
  },

  toBeValidPolkadotAddress(received: string) {
    const isValid = /^5[1-9A-HJ-NP-Za-km-z]{47}$/.test(received);
    return {
      message: () => `期望 ${received} 是有效的波卡地址`,
      pass: isValid
    };
  },

  toBeValidTxHash(received: string) {
    const isValid = /^0x[a-fA-F0-9]{64}$/.test(received);
    return {
      message: () => `期望 ${received} 是有效的交易哈希`,
      pass: isValid
    };
  },

  toBeWithinRange(received: number, floor: number, ceiling: number) {
    const pass = received >= floor && received <= ceiling;
    return {
      message: () => `期望 ${received} 在范围 ${floor} - ${ceiling} 内`,
      pass
    };
  },

  toHaveValidTransferStructure(received: any) {
    const hasRequiredFields = 
      received &&
      typeof received === 'object' &&
      typeof received.id === 'string' &&
      typeof received.status === 'string' &&
      typeof received.amount === 'string' &&
      typeof received.asset === 'string';

    return {
      message: () => `期望对象有有效的转移结构`,
      pass: hasRequiredFields
    };
  }
});

// 清理函数
afterEach(() => {
  // 清理所有模拟
  jest.clearAllMocks();
  
  // 清理定时器
  jest.clearAllTimers();
  
  // 重置性能计数器
  performanceNowValue = 0;
});

// 错误处理
process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
});

// 测试环境检查
if (process.env.NODE_ENV !== 'test') {
  console.warn('警告: 测试应该在test环境中运行');
}

console.log('🧪 测试环境设置完成');
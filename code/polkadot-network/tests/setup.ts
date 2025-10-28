/**
 * Jest测试设置文件
 * 在每个测试文件运行前执行
 */

import { polkadotNetworkManager } from '../src';

// 设置全局超时
jest.setTimeout(30000);

// 全局测试前设置
beforeAll(async () => {
  console.log('🚀 初始化测试环境...');
  
  // 禁用Polkadot API的警告
  process.env.NODE_ENV = 'test';
  
  // 设置测试用的环境变量
  process.env.TEST_TIMEOUT = '15000';
  process.env.TEST_NETWORKS = 'polkadot,westend';
  
  console.log('✅ 测试环境初始化完成');
});

// 全局测试后清理
afterAll(async () => {
  console.log('🧹 清理测试环境...');
  
  try {
    // 清理网络管理器连接
    if (polkadotNetworkManager) {
      await polkadotNetworkManager.disconnect();
    }
  } catch (error) {
    console.warn('清理网络管理器时出现警告:', error.message);
  }
  
  console.log('✅ 测试环境清理完成');
});

// 全局错误处理
process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
});

// 模拟console.log在测试中的输出
const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

beforeEach(() => {
  // 在每个测试前重置console方法
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
});

afterEach(() => {
  // 在每个测试后清理
  jest.clearAllMocks();
});

// 全局测试工具函数
global.testTimeout = (timeout: number) => {
  jest.setTimeout(timeout);
};

// 网络测试工具
global.waitForConnection = async (client: any, maxAttempts = 10) => {
  for (let i = 0; i < maxAttempts; i++) {
    if (client.isConnected()) {
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  return false;
};

// 错误测试工具
global.expectError = (fn: Function, expectedMessage?: string) => {
  return expect(async () => {
    await fn();
  }).rejects.toThrow(expectedMessage);
};

// 性能测试工具
global.measurePerformance = async (fn: Function, iterations = 1) => {
  const times: number[] = [];
  
  for (let i = 0; i < iterations; i++) {
    const start = Date.now();
    await fn();
    times.push(Date.now() - start);
  }
  
  return {
    average: times.reduce((a, b) => a + b, 0) / times.length,
    min: Math.min(...times),
    max: Math.max(...times),
    times
  };
};

console.log('📋 Jest测试设置完成');
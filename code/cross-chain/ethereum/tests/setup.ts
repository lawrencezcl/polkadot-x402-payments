/**
 * 测试环境设置
 */

import dotenv from 'dotenv';

// 加载测试环境变量
dotenv.config({ path: '.env.test' });

// 设置测试环境变量
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error'; // 测试时减少日志输出

// 模拟console.log以减少测试输出
const originalConsoleLog = console.log;
const originalConsoleWarn = console.warn;
const originalConsoleError = console.error;

beforeAll(() => {
  // 在测试中静默console.log
  console.log = jest.fn();
  console.warn = jest.fn();
  console.error = jest.fn();
});

afterAll(() => {
  // 恢复原始的console方法
  console.log = originalConsoleLog;
  console.warn = originalConsoleWarn;
  console.error = originalConsoleError;
});

// 全局测试超时设置
jest.setTimeout(30000);

// 模拟网络请求
global.fetch = jest.fn();

// 模拟Web3相关全局对象
(global as any).Web3 = jest.fn();

// 清理所有模拟
afterEach(() => {
  jest.clearAllMocks();
});
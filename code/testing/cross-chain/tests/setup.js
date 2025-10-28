/**
 * Jest测试设置文件
 * 在每个测试文件运行前执行
 */

const { config } = require('../index');

// 设置测试环境变量
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error'; // 测试时减少日志输出

// 全局测试配置
global.testConfig = {
  timeout: 5000, // 5秒测试超时
  retries: 1, // 测试重试次数
};

// 模拟console方法以减少测试输出噪音
const originalConsole = { ...console };

// 只在测试失败时显示console.log
if (process.env.VERBOSE_TESTS === 'true') {
  console.log = originalConsole.log;
} else {
  console.log = () => {}; // 静默console.log
}

// 保留error和warn用于调试
console.error = originalConsole.error;
console.warn = originalConsole.warn;

// 全局测试工具函数
global.testUtils = {
  // 生成测试数据
  generateTestData: (type, count = 1) => {
    const data = [];
    for (let i = 0; i < count; i++) {
      switch (type) {
        case 'address':
          data.push(`5${Math.random().toString(36).substring(2, 48)}`);
          break;
        case 'amount':
          data.push(BigInt(Math.floor(Math.random() * 1000000000000)));
          break;
        case 'hash':
          data.push(`0x${Math.random().toString(16).substring(2, 34)}`);
          break;
        default:
          data.push(`test_${type}_${i}`);
      }
    }
    return count === 1 ? data[0] : data;
  },
  
  // 等待函数
  wait: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  
  // 创建模拟测试结果
  createMockResult: (success = true, duration = 1000) => ({
    success,
    duration,
    timestamp: Date.now(),
    data: success ? { result: 'success' } : { error: 'mock error' }
  })
};

// 清理函数
afterEach(() => {
  // 清理定时器
  jest.clearAllTimers();
  
  // 清理模拟
  jest.clearAllMocks();
  
  // 清理全局状态
  delete global.testState;
});

afterAll(() => {
  // 测试完成后的清理工作
  console.log('🧹 测试环境清理完成');
});

// 错误处理
process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的Promise拒绝:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('未捕获的异常:', error);
});
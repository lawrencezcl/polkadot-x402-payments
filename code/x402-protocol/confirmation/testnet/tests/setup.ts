/**
 * Jest 测试设置文件
 * 配置测试环境和全局设置
 */

import { LogLevel } from '../src/utils/logger';

// 设置测试环境变量
process.env.NODE_ENV = 'test';
process.env.ETHEREUM_RPC_URL = 'https://sepolia.infura.io/v3/test-key';
process.env.POLKADOT_ENDPOINT = 'wss://westend-rpc.polkadot.io';
process.env.ASSETHUB_ENDPOINT = 'wss://westend-asset-hub-rpc.polkadot.io';

// 全局测试超时设置
jest.setTimeout(30000); // 30秒

// 全局错误处理
process.on('unhandledRejection', (reason, promise) => {
  console.error('未处理的 Promise 拒绝:', promise, '原因:', reason);
});

// 全局测试前设置
beforeAll(() => {
  console.log('开始运行测试套件...');
});

// 全局测试后清理
afterAll(() => {
  console.log('测试套件执行完成');
});

// 每个测试前的设置
beforeEach(() => {
  // 重置所有模拟
  jest.clearAllMocks();
});

// 每个测试后的清理
afterEach(() => {
  // 清理定时器
  jest.clearAllTimers();
});

// 模拟 Web3
jest.mock('web3', () => {
  return jest.fn().mockImplementation(() => ({
    eth: {
      getBlockNumber: jest.fn().mockResolvedValue(1000000),
      getTransactionReceipt: jest.fn().mockResolvedValue(null),
      getBlock: jest.fn().mockResolvedValue({
        number: 1000000,
        hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        timestamp: '0x12345678'
      })
    }
  }));
});

// 模拟 Polkadot API
jest.mock('@polkadot/api', () => ({
  ApiPromise: {
    create: jest.fn().mockResolvedValue({
      rpc: {
        chain: {
          getBlock: jest.fn().mockResolvedValue({
            block: {
              header: {
                number: 1000000,
                hash: {
                  toString: () => '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef'
                }
              }
            }
          }),
          getTransactionExecutionResult: jest.fn().mockResolvedValue(null)
        }
      },
      createType: jest.fn().mockImplementation((type, value) => ({
        toString: () => value
      })),
      disconnect: jest.fn().mockResolvedValue(undefined)
    })
  },
  WsProvider: jest.fn().mockImplementation(() => ({}))
}));

// 模拟 axios
jest.mock('axios', () => ({
  post: jest.fn().mockResolvedValue({ status: 200, data: {} }),
  get: jest.fn().mockResolvedValue({ status: 200, data: {} })
}));

// 模拟 nodemailer
jest.mock('nodemailer', () => ({
  createTransporter: jest.fn().mockReturnValue({
    sendMail: jest.fn().mockResolvedValue({ messageId: 'test-message-id' }),
    close: jest.fn().mockResolvedValue(undefined)
  })
}));

// 模拟 WebSocket
jest.mock('ws', () => {
  const mockWebSocket = jest.fn().mockImplementation(() => ({
    send: jest.fn(),
    close: jest.fn(),
    on: jest.fn(),
    readyState: 1 // OPEN
  }));
  
  mockWebSocket.Server = jest.fn().mockImplementation(() => ({
    close: jest.fn(),
    on: jest.fn()
  }));
  
  return mockWebSocket;
});

// 自定义匹配器
expect.extend({
  toBeWithinRange(received: number, floor: number, ceiling: number) {
    const pass = received >= floor && received <= ceiling;
    if (pass) {
      return {
        message: () =>
          `期望 ${received} 不在范围 ${floor} - ${ceiling} 内`,
        pass: true,
      };
    } else {
      return {
        message: () =>
          `期望 ${received} 在范围 ${floor} - ${ceiling} 内`,
        pass: false,
      };
    }
  },
  
  toHaveBeenCalledBefore(received: any, before: any) {
    const receivedCall = received.mock.calls.length - 1;
    const beforeCall = before.mock.calls.length - 1;
    const pass = receivedCall > beforeCall;
    
    if (pass) {
      return {
        message: () =>
          `期望 ${received.getMockName()} 在 ${before.getMockName()} 之前被调用`,
        pass: true,
      };
    } else {
      return {
        message: () =>
          `期望 ${received.getMockName()} 在 ${before.getMockName()} 之后被调用`,
        pass: false,
      };
    }
  }
});

// 类型扩展声明
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeWithinRange(floor: number, ceiling: number): R;
      toHaveBeenCalledBefore(other: any): R;
    }
  }
}
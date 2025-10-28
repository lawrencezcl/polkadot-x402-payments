import { jest } from '@jest/globals';

// 设置测试超时时间
jest.setTimeout(30000);

// 模拟console方法以减少测试输出噪音
const originalConsoleLog = console.log;
const originalConsoleWarn = console.warn;
const originalConsoleError = console.error;

beforeAll(() => {
  // 在测试中静默console.log unless it's an error
  console.log = jest.fn();
  console.warn = jest.fn();
  // 保留console.error以便调试
});

afterAll(() => {
  // 恢复原始console方法
  console.log = originalConsoleLog;
  console.warn = originalConsoleWarn;
  console.error = originalConsoleError;
});

// 模拟Polkadot API相关模块
jest.mock('@polkadot/api', () => ({
  ApiPromise: {
    create: jest.fn().mockImplementation(() => ({
      isReady: Promise.resolve(),
      query: {
        system: {
          account: jest.fn().mockResolvedValue({
            data: {
              free: { toString: () => '1000000000000' },
              reserved: { toString: () => '0' },
              frozen: { toString: () => '0' }
            }
          })
        }
      },
      rpc: {
        chain: {
          getTransaction: jest.fn().mockRejectedValue(new Error('Transaction not found')),
          getBlock: jest.fn().mockImplementation((hash) => Promise.resolve({
            block: {
              header: {
                number: { toNumber: () => 12345 }
              }
            }
          }))
        }
      },
      registry: {
        createType: jest.fn().mockImplementation((type, value) => ({
          toString: () => value?.toString() || '0',
          toNumber: () => Number(value) || 0
        }))
      },
      disconnect: jest.fn()
    }))
  },
  WsProvider: jest.fn().mockImplementation(() => ({}))
}));

jest.mock('@polkadot/api-contract', () => ({
  ContractPromise: jest.fn().mockImplementation(() => ({
    query: {
      getBalance: jest.fn().mockResolvedValue({
        result: { isOk: true },
        output: { toString: () => '500000000000' }
      }),
      getPayment: jest.fn().mockResolvedValue({
        result: { isOk: true },
        output: { toString: () => JSON.stringify({
          paymentId: 'test-payment-id',
          payer: 'test-payer',
          recipient: 'test-recipient',
          amount: '1000000000000',
          status: 'Pending'
        }) }
      }),
      getContractInfo: jest.fn().mockResolvedValue({
        result: { isOk: true },
        output: { toString: () => JSON.stringify({
          version: 1,
          admin: 'test-admin',
          paused: false,
          paymentCount: 0
        }) }
      }),
      createPayment: jest.fn().mockResolvedValue({
        result: { isOk: true },
        output: { toString: () => 'new-payment-id' }
      })
    },
    tx: {
      executePayment: jest.fn().mockImplementation(() => ({
        signAndSend: jest.fn().mockImplementation((account, callback) => {
          // 模拟异步交易确认
          setTimeout(() => {
            callback({
              status: {
                isFinalized: true,
                isInBlock: false,
                isDropped: false,
                isInvalid: false
              },
              txHash: { toString: () => '0x1234567890abcdef' },
              blockNumber: { toNumber: () => 12345 }
            });
          }, 100);
          return { catch: jest.fn() };
        })
      })),
      cancelPayment: jest.fn().mockImplementation(() => ({
        signAndSend: jest.fn().mockImplementation((account, callback) => {
          setTimeout(() => {
            callback({
              status: {
                isFinalized: true,
                isInBlock: false,
                isDropped: false,
                isInvalid: false
              },
              txHash: { toString: () => '0xabcdef1234567890' },
              blockNumber: { toNumber: () => 12346 }
            });
          }, 100);
          return { catch: jest.fn() };
        })
      })),
      deposit: jest.fn().mockImplementation(() => ({
        signAndSend: jest.fn().mockImplementation((account, callback) => {
          setTimeout(() => {
            callback({
              status: {
                isFinalized: true,
                isInBlock: false,
                isDropped: false,
                isInvalid: false
              },
              txHash: { toString: () => '0x1111222233334444' },
              blockNumber: { toNumber: () => 12347 }
            });
          }, 100);
          return { catch: jest.fn() };
        })
      })),
      withdraw: jest.fn().mockImplementation(() => ({
        signAndSend: jest.fn().mockImplementation((account, callback) => {
          setTimeout(() => {
            callback({
              status: {
                isFinalized: true,
                isInBlock: false,
                isDropped: false,
                isInvalid: false
              },
              txHash: { toString: () => '0x5555666677778888' },
              blockNumber: { toNumber: () => 12348 }
            });
          }, 100);
          return { catch: jest.fn() };
        })
      }))
    }
  }))
}));

jest.mock('@polkadot/keyring', () => ({
  Keyring: jest.fn().mockImplementation(() => ({
    addFromMnemonic: jest.fn().mockReturnValue({
      address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      publicKey: new Uint8Array([1, 2, 3, 4, 5])
    }),
    addFromSeed: jest.fn().mockReturnValue({
      address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      publicKey: new Uint8Array([1, 2, 3, 4, 5])
    })
  }))
}));

jest.mock('@polkadot/util', () => ({
  u8aToHex: jest.fn().mockReturnValue('0x0102030405'),
  hexToU8a: jest.fn().mockReturnValue(new Uint8Array([1, 2, 3, 4, 5])),
  isHex: jest.fn().mockReturnValue(true)
}));

jest.mock('@polkadot/util-crypto', () => ({
  cryptoWaitReady: jest.fn().mockResolvedValue(undefined)
}));

// 全局测试工具函数
global.mockDelay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// 清理函数
afterEach(() => {
  jest.clearAllMocks();
});

// 扩展Expect匹配器
declare global {
  namespace jest {
    interface Matchers<R> {
      toBeValidAddress(): R;
      toBeValidBalance(): R;
    }
  }
}

expect.extend({
  toBeValidAddress(received: string) {
    const pass = received && typeof received === 'string' && received.length > 0;
    if (pass) {
      return {
        message: () => `expected ${received} not to be a valid address`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${received} to be a valid address`,
        pass: false,
      };
    }
  },
  
  toBeValidBalance(received: string) {
    const pass = received && typeof received === 'string' && !isNaN(Number(received));
    if (pass) {
      return {
        message: () => `expected ${received} not to be a valid balance`,
        pass: true,
      };
    } else {
      return {
        message: () => `expected ${received} to be a valid balance`,
        pass: false,
      };
    }
  }
});
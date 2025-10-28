/**
 * Jest 测试环境设置
 * 配置测试所需的全局变量和工具函数
 */

// 设置测试超时时间
jest.setTimeout(30000);

// 全局测试配置
global.console = {
  ...console,
  // 在测试中静默某些日志
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
};

// 模拟 Date.now()
const mockDate = new Date('2023-01-01T00:00:00Z');
(global as any).Date = class extends Date {
  constructor(...args: any[]) {
    if (args.length === 0) {
      super(mockDate.getTime());
    } else {
      super(...args);
    }
  }
  
  static now() {
    return mockDate.getTime();
  }
};

// 模拟 crypto.randomUUID
if (!global.crypto?.randomUUID) {
  (global as any).crypto = {
    randomUUID: () => 'test-uuid-' + Math.random().toString(36).substr(2, 9)
  };
}

// 模拟 fetch 全局函数
if (!global.fetch) {
  (global as any).fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({}),
      text: () => Promise.resolve('')
    }) as any
  );
}

// 模拟 WebSocket
if (!global.WebSocket) {
  (global as any).WebSocket = jest.fn(() => ({
    close: jest.fn(),
    send: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
  }));
}

// 模拟 setImmediate 和 clearImmediate
if (!global.setImmediate) {
  (global as any).setImmediate = setTimeout;
  (global as any).clearImmediate = clearTimeout;
}

// 全局测试工具函数
global.testUtils = {
  // 等待指定时间
  sleep: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),
  
  // 生成随机字符串
  randomString: (length: number = 10) => 
    Math.random().toString(36).substr(2, length),
  
  // 生成测试地址
  generateAddress: () => 
    '0x' + Math.random().toString(16).substr(2, 40),
  
  // 生成测试链ID
  generateChainId: () => 
    'chain-' + Math.random().toString(36).substr(2, 8),
  
  // 创建测试配置
  createTestConfig: (overrides: any = {}) => ({
    algorithms: [],
    optimization: {
      maxHops: 5,
      maxCost: 100,
      maxTime: 30000,
      minSuccessRate: 0.9,
      riskTolerance: 0.1,
      liquidityThreshold: 1000
    },
    strategies: [],
    chains: {},
    nodes: {},
    monitoring: {
      enabled: true,
      interval: 5000,
      alerts: true,
      retentionDays: 30
    },
    fallback: {
      enabled: true,
      maxRetries: 3,
      retryDelay: 5000
    },
    ...overrides
  }),
  
  // 创建测试链配置
  createTestChain: (overrides: any = {}) => ({
    chainId: 'test-chain',
    chainType: 'ethereum' as any,
    name: 'Test Chain',
    rpcUrl: 'https://test.example.com',
    nativeCurrency: 'TST',
    decimals: 18,
    blockTime: 15000,
    status: 'active' as any,
    gasPrice: 10,
    minTransactionFee: 0.001,
    maxTransactionFee: 0.05,
    bridgeContracts: {},
    ...overrides
  }),
  
  // 创建测试节点
  createTestNode: (overrides: any = {}) => ({
    id: 'test-node',
    chainId: 'test-chain',
    chainType: 'ethereum' as any,
    address: '0x1234567890123456789012345678901234567890',
    status: 'active' as any,
    load: 500,
    capacity: 1000,
    latency: 200,
    successRate: 0.95,
    fees: {
      base: 0.01,
      variable: 0.001,
      gas: 0.005
    },
    metadata: {},
    ...overrides
  }),
  
  // 创建测试支付请求
  createTestPaymentRequest: (overrides: any = {}) => ({
    id: 'test-payment',
    sourceChain: 'test-eth',
    destinationChain: 'test-dot',
    amount: 100,
    currency: 'ETH',
    recipient: '5ABC123...',
    metadata: {},
    priority: 'medium' as any,
    ...overrides
  }),
  
  // 创建测试路由路径
  createTestRoutePath: (overrides: any = {}) => ({
    id: 'test-route',
    sourceChain: 'test-eth',
    destinationChain: 'test-dot',
    nodes: [],
    totalCost: 0.01,
    estimatedTime: 200,
    successProbability: 0.95,
    riskScore: 0.05,
    status: 'active' as any,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides
  })
};

// 清理函数
afterEach(() => {
  // 清理所有模拟
  jest.clearAllMocks();
  
  // 清理定时器
  jest.clearAllTimers();
});

// 关闭函数
afterAll(() => {
  // 等待异步操作完成
  return new Promise(resolve => setTimeout(resolve, 100));
});
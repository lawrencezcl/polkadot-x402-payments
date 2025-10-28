import { X402PaymentSDK } from '../src/index';
import ContractEventListener from '../listeners/event-listener';
import ContractSecurityAuditor from '../security/security-auditor';
import ContractOptimizer from '../optimization/contract-optimizer';

// 测试配置
const TEST_CONFIG = {
  network: {
    name: 'rococo-test',
    rpcUrl: 'ws://localhost:9944'
  },
  contract: {
    address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
    abi: {
      messages: {
        createPayment: {
          args: [
            { name: 'recipient', type: 'AccountId' },
            { name: 'amount', type: 'Balance' },
            { name: 'expiry', type: 'u64' },
            { name: 'description', type: 'String' }
          ]
        },
        executePayment: {
          args: [
            { name: 'payment_id', type: 'Hash' }
          ]
        }
      }
    },
    network: 'rococo-test'
  }
};

describe('X402支付合约SDK测试', () => {
  let sdk: X402PaymentSDK;
  let eventListener: ContractEventListener;
  let securityAuditor: ContractSecurityAuditor;
  let optimizer: ContractOptimizer;

  beforeAll(async () => {
    // 初始化SDK
    sdk = new X402PaymentSDK(TEST_CONFIG.network, TEST_CONFIG.contract);
    await sdk.initialize();

    // 初始化事件监听器
    eventListener = new ContractEventListener();
    await eventListener.connect(TEST_CONFIG.network.rpcUrl, TEST_CONFIG.contract.address, TEST_CONFIG.contract.abi);

    // 初始化安全审计器
    // 注意：这里需要实际的API和合约实例
    // securityAuditor = new ContractSecurityAuditor(api, contract);

    // 初始化优化器
    // optimizer = new ContractOptimizer(api, contract);
  });

  afterAll(async () => {
    // 清理资源
    if (sdk) {
      sdk.disconnect();
    }
    if (eventListener) {
      eventListener.disconnect();
    }
  });

  describe('SDK基础功能测试', () => {
    test('应该能够初始化SDK', () => {
      expect(sdk).toBeDefined();
      expect(sdk.isConnectedToNetwork()).toBe(true);
    });

    test('应该能够加载账户', async () => {
      const mnemonic = 'bottom drive obey lake curtain smoke basket hold race lonely fit walk//Alice';
      await sdk.loadAccount(mnemonic);
      
      const account = sdk.getCurrentAccount();
      expect(account).toBeDefined();
      expect(account?.address).toBeDefined();
    });

    test('应该能够获取账户余额', async () => {
      const balanceInfo = await sdk.getBalance();
      expect(balanceInfo).toBeDefined();
      expect(balanceInfo.account).toBeDefined();
      expect(balanceInfo.balance).toBeDefined();
    });

    test('应该能够获取合约余额', async () => {
      const contractBalance = await sdk.getContractBalance();
      expect(contractBalance).toBeDefined();
      expect(typeof contractBalance).toBe('string');
    });

    test('应该能够获取合约信息', async () => {
      const contractInfo = await sdk.getContractInfo();
      expect(contractInfo).toBeDefined();
      expect(contractInfo.version).toBeDefined();
      expect(contractInfo.admin).toBeDefined();
    });
  });

  describe('支付功能测试', () => {
    test('应该能够创建支付', async () => {
      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000', // 1 DOT
        expiry: Date.now() + 3600000, // 1小时后过期
        description: '测试支付'
      };

      const paymentId = await sdk.createPayment(paymentRequest);
      expect(paymentId).toBeDefined();
      expect(typeof paymentId).toBe('string');
    });

    test('应该能够创建批量支付', async () => {
      const payments = [
        {
          recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
          amount: '500000000', // 0.5 DOT
          expiry: Date.now() + 3600000,
          description: '批量支付1'
        },
        {
          recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
          amount: '500000000', // 0.5 DOT
          expiry: Date.now() + 3600000,
          description: '批量支付2'
        }
      ];

      const paymentIds = await sdk.createBatchPayments(payments);
      expect(paymentIds).toBeDefined();
      expect(Array.isArray(paymentIds)).toBe(true);
      expect(paymentIds.length).toBe(2);
    });

    test('应该能够执行支付', async () => {
      // 先创建一个支付
      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000',
        expiry: Date.now() + 3600000,
        description: '测试支付'
      };

      const paymentId = await sdk.createPayment(paymentRequest);
      
      // 执行支付
      const result = await sdk.executePayment(paymentId);
      expect(result).toBeDefined();
      expect(result.hash).toBeDefined();
      expect(result.status).toBe('pending');
    });

    test('应该能够取消支付', async () => {
      // 先创建一个支付
      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000',
        expiry: Date.now() + 3600000,
        description: '测试支付'
      };

      const paymentId = await sdk.createPayment(paymentRequest);
      
      // 取消支付
      const result = await sdk.cancelPayment(paymentId);
      expect(result).toBeDefined();
      expect(result.hash).toBeDefined();
    });

    test('应该能够获取支付信息', async () => {
      // 先创建一个支付
      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000',
        expiry: Date.now() + 3600000,
        description: '测试支付'
      };

      const paymentId = await sdk.createPayment(paymentRequest);
      
      // 获取支付信息
      const payment = await sdk.getPayment(paymentId);
      expect(payment).toBeDefined();
      expect(payment?.paymentId).toBe(paymentId);
    });
  });

  describe('余额管理测试', () => {
    test('应该能够充值', async () => {
      const result = await sdk.deposit('1000000000'); // 1 DOT
      expect(result).toBeDefined();
      expect(result.hash).toBeDefined();
      expect(result.status).toBe('pending');
    });

    test('应该能够提现', async () => {
      const result = await sdk.withdraw('500000000'); // 0.5 DOT
      expect(result).toBeDefined();
      expect(result.hash).toBeDefined();
      expect(result.status).toBe('pending');
    });
  });

  describe('Gas管理测试', () => {
    test('应该能够估算Gas费用', async () => {
      const gasEstimate = await sdk.estimateGas('createPayment', 
        '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        '1000000000',
        Date.now() + 3600000,
        '测试支付'
      );
      expect(gasEstimate).toBeDefined();
      expect(typeof gasEstimate).toBe('string');
    });

    test('应该能够验证交易状态', async () => {
      const txHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
      const result = await sdk.verifyTransaction(txHash);
      expect(result).toBeDefined();
      expect(result.hash).toBe(txHash);
    });
  });

  describe('事件监听测试', () => {
    test('应该能够订阅事件', () => {
      const subscriptionId = eventListener.subscribe(
        { type: 'Payment' },
        (event) => {
          console.log('收到支付事件:', event);
        }
      );
      
      expect(subscriptionId).toBeDefined();
      expect(typeof subscriptionId).toBe('string');
    });

    test('应该能够取消订阅', () => {
      const subscriptionId = eventListener.subscribe(
        { type: 'Balance' },
        (event) => {
          console.log('收到余额事件:', event);
        }
      );
      
      const success = eventListener.unsubscribe(subscriptionId);
      expect(success).toBe(true);
    });

    test('应该能够获取事件统计', () => {
      const stats = eventListener.getEventStatistics();
      expect(stats).toBeDefined();
      expect(stats.totalEvents).toBeGreaterThanOrEqual(0);
      expect(stats.eventsByType).toBeDefined();
    });

    test('应该能够获取最近事件', () => {
      const recentEvents = eventListener.getRecentEvents(10);
      expect(Array.isArray(recentEvents)).toBe(true);
    });

    test('应该能够按类型过滤事件', () => {
      const paymentEvents = eventListener.getEventsByType('Payment', 5);
      expect(Array.isArray(paymentEvents)).toBe(true);
    });

    test('应该能够按账户过滤事件', () => {
      const accountEvents = eventListener.getEventsByAccount(
        '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        5
      );
      expect(Array.isArray(accountEvents)).toBe(true);
    });
  });

  describe('SDK事件测试', () => {
    test('应该能够监听SDK事件', (done) => {
      const timeout = setTimeout(() => {
        done(new Error('测试超时'));
      }, 5000);

      sdk.on('connected', (data) => {
        expect(data).toBeDefined();
        expect(data.network).toBeDefined();
        clearTimeout(timeout);
        done();
      });

      // 触发连接事件
      sdk.emit('connected', { network: TEST_CONFIG.network.name });
    });

    test('应该能够监听支付创建事件', (done) => {
      const timeout = setTimeout(() => {
        done(new Error('测试超时'));
      }, 5000);

      sdk.on('paymentCreated', (data) => {
        expect(data).toBeDefined();
        expect(data.paymentId).toBeDefined();
        expect(data.recipient).toBeDefined();
        expect(data.amount).toBeDefined();
        clearTimeout(timeout);
        done();
      });

      // 模拟支付创建事件
      sdk.emit('paymentCreated', {
        paymentId: 'test-payment-id',
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000',
        description: '测试支付'
      });
    });

    test('应该能够监听错误事件', (done) => {
      const timeout = setTimeout(() => {
        done(new Error('测试超时'));
      }, 5000);

      sdk.on('error', (error) => {
        expect(error).toBeDefined();
        expect(error.type).toBeDefined();
        expect(error.error).toBeDefined();
        clearTimeout(timeout);
        done();
      });

      // 模拟错误事件
      sdk.emit('error', {
        type: 'test_error',
        error: new Error('测试错误')
      });
    });
  });

  describe('工具方法测试', () => {
    test('应该能够生成唯一ID', () => {
      const id1 = X402PaymentSDK.generateId();
      const id2 = X402PaymentSDK.generateId();
      
      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2); // 确保ID是唯一的
    });

    test('应该能够获取网络配置', () => {
      const networkConfig = sdk.getNetworkConfig();
      expect(networkConfig).toEqual(TEST_CONFIG.network);
    });

    test('应该能够获取合约配置', () => {
      const contractConfig = sdk.getContractConfig();
      expect(contractConfig).toEqual(TEST_CONFIG.contract);
    });

    test('应该能够检查连接状态', () => {
      const isConnected = sdk.isConnectedToNetwork();
      expect(isConnected).toBe(true);
    });
  });

  describe('边界条件测试', () => {
    test('应该能够处理无效的支付金额', async () => {
      const invalidPaymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '0', // 无效金额
        expiry: Date.now() + 3600000,
        description: '无效支付'
      };

      await expect(sdk.createPayment(invalidPaymentRequest)).rejects.toThrow();
    });

    test('应该能够处理过期的支付', async () => {
      const expiredPaymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000',
        expiry: Date.now() - 1000, // 已过期
        description: '过期支付'
      };

      await expect(sdk.createPayment(expiredPaymentRequest)).rejects.toThrow();
    });

    test('应该能够处理不存在的支付ID', async () => {
      const nonExistentPaymentId = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
      const payment = await sdk.getPayment(nonExistentPaymentId);
      expect(payment).toBeNull();
    });

    test('应该能够处理批量支付为空的情况', async () => {
      await expect(sdk.createBatchPayments([])).rejects.toThrow();
    });
  });

  describe('性能测试', () => {
    test('SDK初始化性能', async () => {
      const startTime = performance.now();
      await sdk.initialize();
      const endTime = performance.now();
      
      const initTime = endTime - startTime;
      expect(initTime).toBeLessThan(5000); // 5秒内完成初始化
    });

    test('批量支付性能', async () => {
      const payments = Array.from({ length: 10 }, (_, i) => ({
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000',
        expiry: Date.now() + 3600000,
        description: `批量支付${i + 1}`
      }));

      const startTime = performance.now();
      const paymentIds = await sdk.createBatchPayments(payments);
      const endTime = performance.now();

      const batchTime = endTime - startTime;
      expect(batchTime).toBeLessThan(10000); // 10秒内完成批量创建
      expect(paymentIds.length).toBe(10);
    });
  });
});

// 集成测试
describe('集成测试', () => {
  let sdk: X402PaymentSDK;
  let eventListener: ContractEventListener;

  beforeAll(async () => {
    sdk = new X402PaymentSDK(TEST_CONFIG.network, TEST_CONFIG.contract);
    await sdk.initialize();

    eventListener = new ContractEventListener();
    await eventListener.connect(TEST_CONFIG.network.rpcUrl, TEST_CONFIG.contract.address, TEST_CONFIG.contract.abi);
  });

  afterAll(async () => {
    if (sdk) sdk.disconnect();
    if (eventListener) eventListener.disconnect();
  });

  test('完整的支付流程', async () => {
    // 1. 加载账户
    const mnemonic = 'bottom drive obey lake curtain smoke basket hold race lonely fit walk//Alice';
    await sdk.loadAccount(mnemonic);

    // 2. 创建支付
    const paymentRequest = {
      recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      amount: '1000000000',
      expiry: Date.now() + 3600000,
      description: '集成测试支付'
    };

    const paymentId = await sdk.createPayment(paymentRequest);
    expect(paymentId).toBeDefined();

    // 3. 验证支付创建
    const payment = await sdk.getPayment(paymentId);
    expect(payment).toBeDefined();
    expect(payment?.status).toBe('Pending');

    // 4. 执行支付
    const executeResult = await sdk.executePayment(paymentId);
    expect(executeResult).toBeDefined();
    expect(executeResult.hash).toBeDefined();

    // 5. 验证支付状态（需要等待交易确认）
    // 这里可以添加等待逻辑或轮询机制
  });

  test('事件监听集成', (done) => {
    let eventReceived = false;

    // 订阅支付创建事件
    const subscriptionId = eventListener.subscribe(
      { type: 'PaymentCreated' },
      (event) => {
        eventReceived = true;
        expect(event).toBeDefined();
        expect(event.type).toBe('PaymentCreated');
        expect(event.data).toBeDefined();
      }
    );

    // 模拟事件触发
    setTimeout(() => {
      if (eventReceived) {
        eventListener.unsubscribe(subscriptionId);
        done();
      } else {
        done(new Error('未收到事件'));
      }
    }, 1000);

    // 触发模拟事件
    eventListener.emit('eventProcessed', {
      id: 'test-event-id',
      type: 'PaymentCreated',
      data: { test: 'data' },
      blockNumber: 12345,
      timestamp: Date.now(),
      transactionHash: '0x1234567890abcdef'
    });
  });
});

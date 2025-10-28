/**
 * X402 支付验证系统测试
 */

import { X402VerificationSystem } from './index';
import { PaymentRequest } from './types';

// 测试配置
const testConfig = {
  network: {
    requiredConfirmations: 6,
    timeout: 30000, // 30秒用于测试
    rpcUrl: 'https://mainnet.infura.io/v3/test'
  },
  verification: {
    enableMultiSig: true,
    enableTimeoutHandling: true,
    enableDeduplication: true
  },
  multisig: {
    requiredSignatures: 2,
    totalSigners: 3,
    signers: [
      '0x1234567890123456789012345678901234567890',
      '0x0987654321098765432109876543210987654321',
      '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd'
    ],
    threshold: 67
  },
  timeout: {
    transactionTimeout: 10000,
    confirmationTimeout: 20000,
    signatureTimeout: 30000,
    paymentTimeout: 60000,
    maxRetries: 2,
    retryInterval: 5000
  },
  deduplication: {
    ttl: 60000,
    maxCacheSize: 1000,
    cleanupInterval: 10000,
    timeWindow: 30000,
    amountTolerance: 0.001,
    addressSimilarity: 0.9,
    metadataMatching: true
  }
};

// 测试工具函数
function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`测试失败: ${message}`);
  }
}

function assertEqual(actual: any, expected: any, message: string) {
  if (actual !== expected) {
    throw new Error(`测试失败: ${message}\n  期望: ${expected}\n  实际: ${actual}`);
  }
}

// 测试用例
describe('X402VerificationSystem', () => {
  let verificationSystem: X402VerificationSystem;

  beforeEach(() => {
    verificationSystem = new X402VerificationSystem(testConfig);
  });

  afterEach(() => {
    if (verificationSystem) {
      verificationSystem.destroy();
    }
  });

  describe('基础功能测试', () => {
    test('应该能够创建验证系统实例', () => {
      assert(verificationSystem !== null, '验证系统实例应该被创建');
      assert(verificationSystem !== undefined, '验证系统实例应该被定义');
    });

    test('应该能够验证有效支付', async () => {
      const paymentRequest: PaymentRequest = {
        id: 'test_payment_001',
        amount: '1000000000000000000',
        currency: 'ETH',
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0987654321098765432109876543210987654321',
        timestamp: Date.now(),
        metadata: {
          description: '测试支付'
        }
      };

      const result = await verificationSystem.verifyPayment(paymentRequest);
      
      assert(result !== null, '验证结果应该存在');
      assert(result.paymentId === paymentRequest.id, '支付ID应该匹配');
      assert(typeof result.isValid === 'boolean', '验证结果应该是布尔值');
    });

    test('应该能够检测重复支付', async () => {
      const paymentRequest: PaymentRequest = {
        id: 'duplicate_test_001',
        amount: '1000000000000000000',
        currency: 'ETH',
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0987654321098765432109876543210987654321',
        timestamp: Date.now(),
        metadata: {
          description: '重复支付测试'
        }
      };

      // 第一次验证
      const result1 = await verificationSystem.verifyPayment(paymentRequest);
      assert(!result1.isDuplicate, '第一次验证不应该是重复');

      // 第二次验证（应该是重复）
      const result2 = await verificationSystem.verifyPayment(paymentRequest);
      assert(result2.isDuplicate, '第二次验证应该是重复');
    });
  });

  describe('多签名功能测试', () => {
    test('应该能够验证多签名支付', async () => {
      const paymentRequest: PaymentRequest = {
        id: 'multisig_test_001',
        amount: '2000000000000000000',
        currency: 'ETH',
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0987654321098765432109876543210987654321',
        timestamp: Date.now(),
        metadata: {
          description: '多签名测试',
          multiSigEnabled: true
        }
      };

      const signatures = [
        '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdef'
      ];

      const result = await verificationSystem.verifyPayment(paymentRequest, {
        signatures
      });

      assert(result !== null, '多签名验证结果应该存在');
      assert(result.paymentId === paymentRequest.id, '支付ID应该匹配');
    });
  });

  describe('批量验证功能测试', () => {
    test('应该能够批量验证支付', async () => {
      const paymentRequests: PaymentRequest[] = [
        {
          id: 'batch_001',
          amount: '1000000000000000000',
          currency: 'ETH',
          from: '0x1234567890123456789012345678901234567890',
          to: '0x0987654321098765432109876543210987654321',
          timestamp: Date.now()
        },
        {
          id: 'batch_002',
          amount: '2000000000000000000',
          currency: 'ETH',
          from: '0x1234567890123456789012345678901234567890',
          to: '0x0987654321098765432109876543210987654321',
          timestamp: Date.now()
        }
      ];

      const results = await verificationSystem.batchVerifyPayments(paymentRequests);
      
      assert(Array.isArray(results), '批量验证结果应该是数组');
      assertEqual(results.length, paymentRequests.length, '结果数量应该等于输入数量');
      
      results.forEach((result, index) => {
        assert(result.paymentId === paymentRequests[index].id, `结果 ${index} 的支付ID应该匹配`);
      });
    });
  });

  describe('系统统计功能测试', () => {
    test('应该能够获取系统统计信息', () => {
      const stats = verificationSystem.getSystemStats();
      
      assert(stats !== null, '系统统计应该存在');
      assert(typeof stats.confirmations === 'object', '确认统计应该是对象');
      assert(typeof stats.timeouts === 'object', '超时统计应该是对象');
      assert(typeof stats.duplicates === 'object', '重复统计应该是对象');
      assert(typeof stats.multisig === 'object', '多签名统计应该是对象');
    });
  });

  describe('清理功能测试', () => {
    test('应该能够清理过期数据', () => {
      const cleanedCount = verificationSystem.cleanup();
      assert(typeof cleanedCount === 'number', '清理数量应该是数字');
      assert(cleanedCount >= 0, '清理数量应该大于等于0');
    });
  });

  describe('错误处理测试', () => {
    test('应该能够处理无效的支付请求', async () => {
      const invalidPaymentRequest = {
        id: '',
        amount: '',
        currency: '',
        from: '',
        to: '',
        timestamp: 0
      } as PaymentRequest;

      try {
        await verificationSystem.verifyPayment(invalidPaymentRequest);
        // 如果没有抛出错误，测试失败
        assert(false, '应该抛出错误');
      } catch (error) {
        assert(error instanceof Error, '应该抛出 Error 对象');
      }
    });

    test('应该能够处理不存在的交易', async () => {
      const paymentRequest: PaymentRequest = {
        id: 'nonexistent_tx_001',
        amount: '1000000000000000000',
        currency: 'ETH',
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0987654321098765432109876543210987654321',
        timestamp: Date.now()
      };

      const result = await verificationSystem.verifyPayment(paymentRequest, {
        transactionHash: '0x0000000000000000000000000000000000000000000000000000000000000000'
      });

      assert(result !== null, '结果应该存在');
      assert(!result.isValid, '无效交易验证结果应该为 false');
    });
  });

  describe('事件系统测试', () => {
    test('应该能够监听事件', (done) => {
      const eventEmitter = verificationSystem['eventEmitter'];
      let eventTriggered = false;

      eventEmitter.on('test:event', (data) => {
        eventTriggered = true;
        assert(data.message === 'test', '事件数据应该正确');
      });

      eventEmitter.emit('test:event', { message: 'test' });

      // 异步检查事件是否被触发
      setTimeout(() => {
        assert(eventTriggered, '事件应该被触发');
        done();
      }, 100);
    });
  });
});

// 集成测试
describe('X402VerificationSystem 集成测试', () => {
  test('完整支付流程测试', async () => {
    const verificationSystem = new X402VerificationSystem(testConfig);

    try {
      const paymentRequest: PaymentRequest = {
        id: 'integration_test_001',
        amount: '1000000000000000000',
        currency: 'ETH',
        from: '0x1234567890123456789012345678901234567890',
        to: '0x0987654321098765432109876543210987654321',
        timestamp: Date.now(),
        metadata: {
          description: '集成测试支付',
          orderId: 'order_001'
        }
      };

      // 1. 验证支付
      const verifyResult = await verificationSystem.verifyPayment(paymentRequest);
      assert(verifyResult !== null, '验证结果应该存在');

      // 2. 获取验证状态
      const status = verificationSystem.getVerificationStatus(paymentRequest.id);
      assert(status !== null, '验证状态应该存在');

      // 3. 获取系统统计
      const stats = verificationSystem.getSystemStats();
      assert(stats !== null, '系统统计应该存在');

      // 4. 清理数据
      const cleanedCount = verificationSystem.cleanup();
      assert(typeof cleanedCount === 'number', '清理数量应该是数字');

    } finally {
      verificationSystem.destroy();
    }
  }, 10000); // 10秒超时
});

// 性能测试
describe('X402VerificationSystem 性能测试', () => {
  test('批量验证性能测试', async () => {
    const verificationSystem = new X402VerificationSystem(testConfig);

    try {
      const paymentRequests: PaymentRequest[] = [];
      const batchSize = 10;

      // 创建批量支付请求
      for (let i = 0; i < batchSize; i++) {
        paymentRequests.push({
          id: `perf_test_${i}`,
          amount: '1000000000000000000',
          currency: 'ETH',
          from: '0x1234567890123456789012345678901234567890',
          to: '0x0987654321098765432109876543210987654321',
          timestamp: Date.now()
        });
      }

      const startTime = Date.now();
      const results = await verificationSystem.batchVerifyPayments(paymentRequests);
      const endTime = Date.now();

      const duration = endTime - startTime;
      assert(duration < 5000, `批量验证应该在5秒内完成，实际耗时: ${duration}ms`);
      assertEqual(results.length, batchSize, `应该验证 ${batchSize} 个支付`);

    } finally {
      verificationSystem.destroy();
    }
  }, 15000); // 15秒超时
});

// 运行测试
if (require.main === module) {
  console.log('🧪 开始运行 X402 支付验证系统测试...\n');
  
  try {
    // 运行基本测试
    console.log('📋 运行基础功能测试...');
    const basicTests = [
      () => {
        const system = new X402VerificationSystem(testConfig);
        assert(system !== null, '验证系统应该被创建');
        system.destroy();
      }
    ];
    
    basicTests.forEach((test, index) => {
      try {
        test();
        console.log(`✅ 基础测试 ${index + 1} 通过`);
      } catch (error) {
        console.log(`❌ 基础测试 ${index + 1} 失败:`, error.message);
      }
    });

    // 运行集成测试
    console.log('\n🔗 运行集成测试...');
    const integrationTest = async () => {
      const system = new X402VerificationSystem(testConfig);
      try {
        const paymentRequest: PaymentRequest = {
          id: 'integration_test',
          amount: '1000000000000000000',
          currency: 'ETH',
          from: '0x1234567890123456789012345678901234567890',
          to: '0x0987654321098765432109876543210987654321',
          timestamp: Date.now()
        };

        const result = await system.verifyPayment(paymentRequest);
        assert(result !== null, '集成测试结果应该存在');
        console.log('✅ 集成测试通过');
      } finally {
        system.destroy();
      }
    };

    await integrationTest();
    
    console.log('\n🎉 所有测试完成！');
  } catch (error) {
    console.error('❌ 测试运行失败:', error);
    process.exit(1);
  }
}

export {
  testConfig,
  assert,
  assertEqual
};
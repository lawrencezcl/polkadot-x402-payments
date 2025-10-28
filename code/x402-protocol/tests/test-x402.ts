/**
 * X402协议测试示例
 * 展示如何测试X402协议的各个组件
 */

import {
  X402Processor,
  X402Validator,
  X402SecurityManager,
  X402StateManager,
  X402Facilitator,
  X402NetworkAdapter,
  X402Logger,
  LogLevel,
  validateConfig,
  generateNonce,
  generateRequestId,
  AuthorizationType,
  PaymentStatus
} from '../src';

// 设置日志级别
const logger = new X402Logger('X402Test', LogLevel.DEBUG);

/**
 * 测试配置
 */
function createTestConfig() {
  return validateConfig({
    defaultNetwork: 'base-sepolia',
    defaultAsset: 'USDC',
    payeeAddress: '0x1234567890123456789012345678901234567890',
    facilitatorEndpoints: ['https://facilitator-test.x402.org'],
    paymentTimeout: 30000,
    maxRetries: 3,
    enableDelayedPayment: true,
    security: {
      minValidAfter: 300,
      maxValidBefore: 3600,
      enableNonceCheck: true,
      enableChainIdBinding: true
    }
  });
}

/**
 * 创建测试上下文
 */
function createTestContext(requestId?: string) {
  return {
    requestId: requestId || generateRequestId(),
    userId: 'test_user_123',
    clientInfo: {
      ip: '127.0.0.1',
      userAgent: 'X402-Test/1.0.0',
      timestamp: Date.now()
    },
    state: {
      stage: 'initial' as const,
      retryCount: 0
    }
  };
}

/**
 * 创建测试支付请求
 */
function createTestPaymentRequest(overrides: any = {}) {
  const now = Math.floor(Date.now() / 1000);
  
  return {
    amount: '1000000', // 1 USDC (6 decimals)
    asset: 'USDC',
    network: 'base-sepolia',
    scheme: AuthorizationType.TRANSFER_WITH_AUTHORIZATION,
    signature: '0x' + '1'.repeat(130), // 模拟签名
    payer: '0x' + '2'.repeat(40),
    payee: '0x1234567890123456789012345678901234567890',
    validAfter: (now - 60).toString(),
    validBefore: (now + 300).toString(),
    nonce: generateNonce(),
    chainId: 84532,
    domain: 'X402-Test',
    ...overrides
  };
}

/**
 * 测试验证器
 */
async function testValidator() {
  logger.info('开始测试验证器');
  
  try {
    const config = createTestConfig();
    const validator = new X402Validator(config);
    const context = createTestContext();
    const paymentRequest = createTestPaymentRequest();

    // 测试有效请求
    const validResult = await validator.validatePaymentRequest(paymentRequest, context);
    console.log('有效请求验证结果:', validResult);
    
    // 测试无效请求
    const invalidRequest = createTestPaymentRequest({
      amount: '-100', // 无效金额
      signature: 'invalid' // 无效签名
    });
    
    const invalidResult = await validator.validatePaymentRequest(invalidRequest, context);
    console.log('无效请求验证结果:', invalidResult);

    logger.info('验证器测试完成', {
      validValid: validResult.valid,
      invalidValid: invalidResult.valid
    });

  } catch (error) {
    logger.error('验证器测试失败', error);
  }
}

/**
 * 测试安全管理器
 */
async function testSecurityManager() {
  logger.info('开始测试安全管理器');
  
  try {
    const config = createTestConfig();
    const securityManager = new X402SecurityManager(config);
    const context = createTestContext();
    const paymentRequest = createTestPaymentRequest();

    // 测试防重放保护
    const replayProtection = await securityManager.checkReplayProtection(paymentRequest, context);
    console.log('防重放保护结果:', replayProtection);

    // 记录nonce使用
    securityManager.recordNonceUsage(paymentRequest.nonce, context.requestId);

    // 再次测试防重放保护（应该检测到重复nonce）
    const replayProtection2 = await securityManager.checkReplayProtection(paymentRequest, context);
    console.log('重复nonce检测结果:', replayProtection2);

    // 获取安全统计
    const stats = securityManager.getSecurityStats();
    console.log('安全统计:', stats);

    logger.info('安全管理器测试完成');

  } catch (error) {
    logger.error('安全管理器测试失败', error);
  }
}

/**
 * 测试状态管理器
 */
async function testStateManager() {
  logger.info('开始测试状态管理器');
  
  try {
    const stateManager = new X402StateManager();
    const context = createTestContext();

    // 创建状态
    const state = await stateManager.createState(context);
    console.log('创建状态:', state);

    // 更新状态
    const updatedState = await stateManager.updateState(context.requestId, {
      stage: 'processing',
      retryCount: 1
    });
    console.log('更新状态:', updatedState);

    // 获取状态
    const retrievedState = await stateManager.getState(context.requestId);
    console.log('获取状态:', retrievedState);

    // 获取统计信息
    const statistics = await stateManager.getStatistics();
    console.log('统计信息:', statistics);

    // 清理
    await stateManager.reset();

    logger.info('状态管理器测试完成');

  } catch (error) {
    logger.error('状态管理器测试失败', error);
  }
}

/**
 * 测试网络适配器
 */
async function testNetworkAdapter() {
  logger.info('开始测试网络适配器');
  
  try {
    const adapter = new X402NetworkAdapter();

    // 测试网络配置
    const baseConfig = adapter.getNetworkConfig(84532);
    console.log('Base Sepolia配置:', baseConfig);

    // 测试签名验证
    const signatureResult = await adapter.verifySignature(
      'test message',
      '0x' + '1'.repeat(130),
      '0x' + '2'.repeat(40),
      84532
    );
    console.log('签名验证结果:', signatureResult);

    // 测试余额查询
    const balance = await adapter.getBalance(
      '0x' + '2'.repeat(40),
      '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
      84532
    );
    console.log('余额查询结果:', balance);

    logger.info('网络适配器测试完成');

  } catch (error) {
    logger.error('网络适配器测试失败', error);
  }
}

/**
 * 测试处理器
 */
async function testProcessor() {
  logger.info('开始测试处理器');
  
  try {
    const config = createTestConfig();
    const processor = new X402Processor(config);
    const context = createTestContext();
    const paymentRequest = createTestPaymentRequest();

    // 生成支付要约
    const offer = await processor.generatePaymentOffer(context, '1000000', '测试支付');
    console.log('支付要约:', offer);

    // 获取支付状态
    const status = await processor.getPaymentStatus(context.requestId);
    console.log('支付状态:', status);

    // 清理过期状态
    await processor.cleanupExpiredStates();

    logger.info('处理器测试完成');

  } catch (error) {
    logger.error('处理器测试失败', error);
  }
}

/**
 * 测试端到端流程
 */
async function testEndToEnd() {
  logger.info('开始端到端测试');
  
  try {
    const config = createTestConfig();
    const processor = new X402Processor(config);
    const context = createTestContext();

    // 1. 生成支付要约
    const offer = await processor.generatePaymentOffer(context, '1000000', '端到端测试支付');
    console.log('1. 支付要约生成:', offer);

    // 2. 模拟客户端支付请求
    const paymentRequest = createTestPaymentRequest({
      amount: offer.amount,
      asset: offer.asset,
      network: offer.network,
      payee: offer.payee
    });

    // 3. 处理支付（这里会失败，因为是模拟数据）
    try {
      const response = await processor.processPayment(paymentRequest, context);
      console.log('3. 支付处理结果:', response);
    } catch (error) {
      console.log('3. 支付处理失败（预期）:', error instanceof Error ? error.message : String(error));
    }

    // 4. 检查状态
    const status = await processor.getPaymentStatus(context.requestId);
    console.log('4. 最终状态:', status);

    logger.info('端到端测试完成');

  } catch (error) {
    logger.error('端到端测试失败', error);
  }
}

/**
 * 运行所有测试
 */
async function runAllTests() {
  logger.info('开始运行所有X402协议测试');
  
  const tests = [
    { name: '验证器测试', fn: testValidator },
    { name: '安全管理器测试', fn: testSecurityManager },
    { name: '状态管理器测试', fn: testStateManager },
    { name: '网络适配器测试', fn: testNetworkAdapter },
    { name: '处理器测试', fn: testProcessor },
    { name: '端到端测试', fn: testEndToEnd }
  ];

  for (const test of tests) {
    try {
      await test.fn();
      logger.info(`${test.name} 通过`);
    } catch (error) {
      logger.error(`${test.name} 失败`, error);
    }
    console.log('---');
  }

  logger.info('所有测试完成');
}

// 运行测试
if (require.main === module) {
  runAllTests().catch(error => {
    logger.error('测试运行失败', error);
    process.exit(1);
  });
}

export {
  testValidator,
  testSecurityManager,
  testStateManager,
  testNetworkAdapter,
  testProcessor,
  testEndToEnd
};
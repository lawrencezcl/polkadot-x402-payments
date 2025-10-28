/**
 * X402 HTTP Handlers 测试文件
 * 测试HTTP 402状态码处理组件的功能
 */

import { 
  HTTP402ResponseHandler,
  PaymentInterceptor,
  X402PaymentValidator,
  PaymentRetryLogic,
  X402ErrorHandler,
  X402HTTPHandlers,
  PaymentRequest,
  NetworkConfig,
  RetryConfig,
  InterceptorConfig
} from './index.js';

// 测试配置
const testNetworkConfig: NetworkConfig = {
  chainId: 1,
  rpcUrl: 'https://mainnet.infura.io/v3/test',
  contractAddress: '0x1234567890123456789012345678901234567890',
  explorerUrl: 'https://etherscan.io',
  nativeCurrency: 'ETH',
  minConfirmations: 12
};

const testRetryConfig: RetryConfig = {
  maxRetries: 3,
  initialDelay: 100,
  maxDelay: 1000,
  backoffMultiplier: 2
};

const testInterceptorConfig: InterceptorConfig = {
  enabled: true,
  whitelist: ['/health', '/status'],
  blacklist: ['/admin'],
  requireAuth: false,
  rateLimit: {
    requests: 10,
    window: 60000
  }
};

// 测试HTTP 402响应处理器
async function testHTTP402ResponseHandler() {
  console.log('=== 测试HTTP 402响应处理器 ===');
  
  const handler = new HTTP402ResponseHandler();
  
  const paymentRequest: PaymentRequest = {
    amount: '0.001',
    currency: 'ETH',
    recipient: '0x1234567890123456789012345678901234567890',
    network: 'ethereum',
    paymentId: 'test_123',
    timestamp: Date.now()
  };
  
  // 测试创建402响应
  const response = handler.create402Response(paymentRequest, 'Test message', 60);
  console.log('✓ 402响应创建成功:', response.status, response.statusText);
  
  // 测试响应验证
  const isValid = handler.validateResponse(response);
  console.log('✓ 响应验证:', isValid);
  
  // 测试提取支付请求
  const extractedRequest = handler.extractPaymentRequest(response);
  console.log('✓ 支付请求提取:', extractedRequest?.paymentId);
  
  console.log('');
}

// 测试支付拦截器
async function testPaymentInterceptor() {
  console.log('=== 测试支付拦截器 ===');
  
  const interceptor = new PaymentInterceptor(testInterceptorConfig, testNetworkConfig);
  
  // 测试正常请求
  const normalRequest = {
    url: '/api/data',
    method: 'GET',
    headers: {},
    ip: '127.0.0.1'
  };
  
  const normalResult = await interceptor.interceptRequest(normalRequest);
  console.log('✓ 正常请求拦截结果:', normalResult.shouldIntercept);
  
  // 测试黑名单请求
  const adminRequest = {
    url: '/admin/secret',
    method: 'GET',
    headers: {},
    ip: '127.0.0.1'
  };
  
  const adminResult = await interceptor.interceptRequest(adminRequest);
  console.log('✓ 黑名单请求拦截结果:', adminResult.shouldIntercept);
  
  // 测试统计信息
  const stats = interceptor.getStats();
  console.log('✓ 拦截器统计:', stats);
  
  console.log('');
}

// 测试支付验证器
async function testPaymentValidator() {
  console.log('=== 测试支付验证器 ===');
  
  const validator = new X402PaymentValidator(testNetworkConfig);
  
  // 测试有效支付请求
  const validPayment: PaymentRequest = {
    amount: '0.001',
    currency: 'ETH',
    recipient: '0x1234567890123456789012345678901234567890',
    network: 'ethereum',
    paymentId: 'test_valid',
    timestamp: Date.now()
  };
  
  const validResult = await validator.validatePaymentRequest(validPayment);
  console.log('✓ 有效支付验证:', validResult.isValid, validResult.errors);
  
  // 测试无效支付请求
  const invalidPayment: PaymentRequest = {
    amount: '-1',
    currency: '',
    recipient: 'invalid',
    network: 'unknown',
    timestamp: Date.now()
  };
  
  const invalidResult = await validator.validatePaymentRequest(invalidPayment);
  console.log('✓ 无效支付验证:', invalidResult.isValid, invalidResult.errors);
  
  // 测试签名验证
  const signatureValidation = await validator.validatePaymentSignature(
    validPayment,
    '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef01',
    '0x1234567890123456789012345678901234567890'
  );
  console.log('✓ 签名验证:', signatureValidation.isValid);
  
  console.log('');
}

// 测试重试逻辑
async function testRetryLogic() {
  console.log('=== 测试重试逻辑 ===');
  
  const retryLogic = new PaymentRetryLogic(testRetryConfig);
  
  const mockRequest = {
    url: '/api/test',
    method: 'GET',
    ip: '127.0.0.1',
    headers: { 'user-agent': 'test' }
  };
  
  // 测试重试判断
  const shouldRetry1 = retryLogic.shouldRetry(mockRequest, 'NETWORK_ERROR');
  console.log('✓ 第一次重试判断:', shouldRetry1);
  
  const retryDelay1 = retryLogic.getRetryDelay(mockRequest);
  console.log('✓ 第一次重试延迟:', retryDelay1);
  
  // 测试重试信息
  const retryInfo = retryLogic.getRetryInfo(mockRequest);
  console.log('✓ 重试信息:', retryInfo);
  
  // 测试统计
  const stats = retryLogic.getStats();
  console.log('✓ 重试统计:', stats);
  
  // 测试重置
  retryLogic.resetRetryState(mockRequest);
  console.log('✓ 重试状态重置完成');
  
  console.log('');
}

// 测试错误处理器
async function testErrorHandler() {
  console.log('=== 测试错误处理器 ===');
  
  const errorHandler = new X402ErrorHandler({
    enabled: true,
    level: 'info',
    output: 'console'
  });
  
  // 测试错误记录
  const testError = new Error('TEST_ERROR: This is a test error');
  await errorHandler.handleError(testError);
  console.log('✓ 错误记录完成');
  
  // 测试警告记录
  await errorHandler.logWarning('Test warning', { context: 'test' });
  console.log('✓ 警告记录完成');
  
  // 测试信息记录
  await errorHandler.logInfo('Test info message', { data: 'test data' });
  console.log('✓ 信息记录完成');
  
  // 测试错误统计
  const errorStats = errorHandler.getErrorStats();
  console.log('✓ 错误统计:', errorStats);
  
  // 测试日志导出
  const logExport = errorHandler.exportLogs('text');
  console.log('✓ 日志导出完成，长度:', logExport.length);
  
  console.log('');
}

// 测试完整的HTTP处理器
async function testHTTPHandlers() {
  console.log('=== 测试完整的HTTP处理器 ===');
  
  const handlers = new X402HTTPHandlers({
    network: testNetworkConfig,
    retry: testRetryConfig,
    interceptor: testInterceptorConfig,
    logging: {
      enabled: true,
      level: 'info',
      output: 'console'
    },
    security: {
      requireSignature: false,
      allowedNetworks: [1, 137, 56],
      maxAmount: '100'
    }
  });
  
  // 测试支付验证
  const paymentRequest: PaymentRequest = {
    amount: '0.001',
    currency: 'ETH',
    recipient: '0x1234567890123456789012345678901234567890',
    network: 'ethereum',
    paymentId: 'test_handlers',
    timestamp: Date.now()
  };
  
  const verificationResult = await handlers.verifyPayment(paymentRequest);
  console.log('✓ 支付验证结果:', verificationResult.isValid);
  
  // 测试统计信息
  const stats = handlers.getStats();
  console.log('✓ 处理器统计:', {
    middleware: !!stats.middleware,
    interceptor: stats.interceptor.enabled,
    retry: stats.retry.totalStates
  });
  
  // 测试配置更新
  handlers.updateOptions({
    retry: {
      ...testRetryConfig,
      maxRetries: 5
    }
  });
  console.log('✓ 配置更新完成');
  
  console.log('');
}

// 性能测试
async function performanceTest() {
  console.log('=== 性能测试 ===');
  
  const handlers = new X402HTTPHandlers({
    network: testNetworkConfig,
    retry: testRetryConfig,
    interceptor: testInterceptorConfig,
    logging: {
      enabled: false, // 关闭日志以提高性能测试准确性
      level: 'info',
      output: 'console'
    },
    security: {
      requireSignature: false,
      allowedNetworks: [1, 137, 56],
      maxAmount: '100'
    }
  });
  
  const iterations = 1000;
  const startTime = Date.now();
  
  for (let i = 0; i < iterations; i++) {
    const paymentRequest: PaymentRequest = {
      amount: '0.001',
      currency: 'ETH',
      recipient: '0x1234567890123456789012345678901234567890',
      network: 'ethereum',
      paymentId: `perf_test_${i}`,
      timestamp: Date.now()
    };
    
    await handlers.verifyPayment(paymentRequest);
  }
  
  const endTime = Date.now();
  const duration = endTime - startTime;
  const opsPerSecond = Math.round((iterations / duration) * 1000);
  
  console.log(`✓ 性能测试完成: ${iterations}次操作耗时${duration}ms`);
  console.log(`✓ 性能指标: ~${opsPerSecond} ops/sec`);
  
  console.log('');
}

// 运行所有测试
async function runAllTests() {
  console.log('开始X402 HTTP Handlers测试...\n');
  
  try {
    await testHTTP402ResponseHandler();
    await testPaymentInterceptor();
    await testPaymentValidator();
    await testRetryLogic();
    await testErrorHandler();
    await testHTTPHandlers();
    await performanceTest();
    
    console.log('🎉 所有测试通过！');
  } catch (error) {
    console.error('❌ 测试失败:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllTests();
}

export {
  testHTTP402ResponseHandler,
  testPaymentInterceptor,
  testPaymentValidator,
  testRetryLogic,
  testErrorHandler,
  testHTTPHandlers,
  performanceTest,
  runAllTests
};
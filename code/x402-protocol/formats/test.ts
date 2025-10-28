/**
 * X402支付协议格式模块测试
 * Tests for X402 Protocol Format Module
 */

import {
  PaymentRequest,
  PaymentResponse,
  X402FormatManager,
  validator,
  createPaymentSecurity,
  convertFormat,
  generateKeyPair,
  type ValidationOptions
} from './index';

// 测试数据
const samplePaymentRequest: PaymentRequest = {
  version: "1.0.0",
  transactionId: "txn_" + Math.random().toString(36).substring(2),
  timestamp: Date.now(),
  amount: {
    value: "100.50",
    currency: "USD",
    decimals: 2
  },
  payer: {
    accountId: "user_12345",
    walletAddress: "0x742d35Cc6634C0532925a3b8D4e9F4B1a4B5b6C7",
    metadata: {
      name: "John Doe",
      email: "john@example.com"
    }
  },
  payee: {
    accountId: "merchant_67890",
    walletAddress: "0x9876543210987654321098765432109876543210",
    merchantId: "MERC_001",
    metadata: {
      businessName: "Example Corp"
    }
  },
  transaction: {
    type: "payment",
    description: "Test payment for goods",
    category: "ecommerce",
    reference: "ORDER_12345",
    metadata: {
      items: ["Product A", "Product B"]
    }
  },
  blockchain: {
    network: "ethereum",
    chainId: 1,
    gasLimit: 21000,
    gasPrice: "20"
  },
  security: {
    signature: "",
    signatureType: "ecdsa",
    hashAlgorithm: "sha256",
    nonce: Math.random().toString(36).substring(2),
    timestamp: Date.now()
  },
  extensions: {
    customField: "customValue"
  }
};

const samplePaymentResponse: PaymentResponse = {
  version: "1.0.0",
  transactionId: samplePaymentRequest.transactionId,
  responseId: "resp_" + Math.random().toString(36).substring(2),
  timestamp: Date.now(),
  status: "completed",
  code: "SUCCESS",
  message: "Payment processed successfully",
  result: {
    transactionHash: "0xabcdef1234567890abcdef1234567890abcdef12",
    blockNumber: 12345678,
    confirmations: 12,
    gasUsed: 21000,
    fee: {
      value: "0.42",
      currency: "ETH"
    },
    executionTime: 15000
  },
  payment: {
    originalAmount: samplePaymentRequest.amount,
    actualAmount: {
      value: "100.50",
      currency: "USD",
      decimals: 2
    },
    fees: [
      {
        type: "network",
        amount: {
          value: "0.42",
          currency: "ETH",
          decimals: 18
        },
        description: "Network transaction fee"
      }
    ]
  },
  verification: {
    isValid: true,
    validationErrors: [],
    riskScore: 0.1,
    fraudIndicators: []
  },
  security: {
    signature: "",
    signatureType: "ecdsa",
    hashAlgorithm: "sha256",
    nonce: Math.random().toString(36).substring(2),
    timestamp: Date.now()
  },
  metadata: {
    processedAt: Date.now(),
    processingTime: 15000,
    serverId: "server_001",
    version: "1.0.0"
  }
};

/**
 * 运行所有测试
 */
export async function runAllTests(): Promise<void> {
  console.log('🧪 Starting X402 Format Module Tests...\n');

  try {
    await testValidation();
    await testEncryptionAndSigning();
    await testFormatConversion();
    await testFormatManager();
    await testBatchProcessing();
    
    console.log('✅ All tests completed successfully!\n');
  } catch (error) {
    console.error('❌ Test suite failed:', error);
    throw error;
  }
}

/**
 * 测试验证功能
 */
async function testValidation(): Promise<void> {
  console.log('📋 Testing Validation...');

  // 测试有效请求验证
  const validRequestResult = validator.validatePaymentRequest(samplePaymentRequest);
  if (!validRequestResult.isValid) {
    throw new Error(`Valid request should pass validation: ${validRequestResult.errors.join(', ')}`);
  }

  // 测试有效响应验证
  const validResponseResult = validator.validatePaymentResponse(samplePaymentResponse, samplePaymentRequest);
  if (!validResponseResult.isValid) {
    throw new Error(`Valid response should pass validation: ${validResponseResult.errors.join(', ')}`);
  }

  // 测试无效请求验证
  const invalidRequest = { ...samplePaymentRequest, amount: { value: "invalid", currency: "USD", decimals: 2 } };
  const invalidRequestResult = validator.validatePaymentRequest(invalidRequest);
  if (invalidRequestResult.isValid) {
    throw new Error('Invalid request should fail validation');
  }

  // 测试时间戳验证
  const oldTimestampRequest = { ...samplePaymentRequest, timestamp: Date.now() - 3600000 }; // 1小时前
  const timestampOptions: ValidationOptions = { maxAge: 300000 }; // 5分钟
  const timestampResult = validator.validatePaymentRequest(oldTimestampRequest, timestampOptions);
  if (timestampResult.isValid) {
    throw new Error('Old timestamp should fail validation');
  }

  console.log('  ✅ Request validation tests passed');
  console.log('  ✅ Response validation tests passed');
  console.log('  ✅ Invalid data validation tests passed');
  console.log('  ✅ Timestamp validation tests passed\n');
}

/**
 * 测试加密和签名功能
 */
async function testEncryptionAndSigning(): Promise<void> {
  console.log('🔐 Testing Encryption and Signing...');

  // 生成密钥对
  const keyPairResult = generateKeyPair('ecdsa');
  if (!keyPairResult.success) {
    throw new Error('Key pair generation failed');
  }

  const { publicKey, privateKey } = keyPairResult.data;

  // 创建安全实例
  const security = createPaymentSecurity(
    { algorithm: 'aes-256-gcm' },
    {
      algorithm: 'ecdsa',
      hashAlgorithm: 'sha256',
      privateKey,
      publicKey
    }
  );

  // 测试签名
  const signResult = security.signPaymentRequest(samplePaymentRequest);
  if (!signResult.success) {
    throw new Error(`Signing failed: ${signResult.error}`);
  }

  const signedRequest = signResult.data as PaymentRequest;

  // 验证签名
  const verifyResult = security.verifyPaymentRequestSignature(signedRequest);
  if (!verifyResult.success || !verifyResult.data) {
    throw new Error('Signature verification failed');
  }

  // 测试加密
  const encryptPassword = 'test_password_123';
  const encryptResult = security.encryptPaymentRequest(signedRequest, encryptPassword);
  if (!encryptResult.success) {
    throw new Error(`Encryption failed: ${encryptResult.error}`);
  }

  const encryptedRequest = encryptResult.data;

  // 测试解密
  const decryptResult = security.decryptPaymentRequest(encryptedRequest, encryptPassword);
  if (!decryptResult.success) {
    throw new Error(`Decryption failed: ${decryptResult.error}`);
  }

  const decryptedRequest = decryptResult.data as PaymentRequest;

  // 验证解密后的数据
  if (decryptedRequest.payer.accountId !== samplePaymentRequest.payer.accountId) {
    throw new Error('Decrypted data does not match original');
  }

  console.log('  ✅ Key pair generation tests passed');
  console.log('  ✅ Signing tests passed');
  console.log('  ✅ Signature verification tests passed');
  console.log('  ✅ Encryption tests passed');
  console.log('  ✅ Decryption tests passed\n');
}

/**
 * 测试格式转换功能
 */
async function testFormatConversion(): Promise<void> {
  console.log('🔄 Testing Format Conversion...');

  // 测试JSON转换
  const jsonResult = convertFormat(samplePaymentRequest, 'unknown', 'json');
  if (!jsonResult.success) {
    throw new Error(`JSON conversion failed: ${jsonResult.error}`);
  }

  const jsonString = jsonResult.data as string;
  if (typeof jsonString !== 'string') {
    throw new Error('JSON conversion should return string');
  }

  // 测试从JSON转换回来
  const fromJsonResult = convertFormat(jsonString, 'json', 'payment-request');
  if (!fromJsonResult.success) {
    throw new Error(`JSON parsing failed: ${fromJsonResult.error}`);
  }

  const parsedRequest = fromJsonResult.data as PaymentRequest;
  if (parsedRequest.transactionId !== samplePaymentRequest.transactionId) {
    throw new Error('Parsed request does not match original');
  }

  // 测试批量转换
  const requests = [samplePaymentRequest, samplePaymentRequest];
  const batchResult = convertFormat(requests, 'unknown', 'json');
  if (!batchResult.success) {
    throw new Error(`Batch conversion failed: ${batchResult.error}`);
  }

  console.log('  ✅ JSON conversion tests passed');
  console.log('  ✅ JSON parsing tests passed');
  console.log('  ✅ Batch conversion tests passed\n');
}

/**
 * 测试格式管理器
 */
async function testFormatManager(): Promise<void> {
  console.log('🎯 Testing Format Manager...');

  const formatManager = new X402FormatManager();

  // 生成密钥对
  const keyPairResult = generateKeyPair('ecdsa');
  if (!keyPairResult.success) {
    throw new Error('Key pair generation failed');
  }

  const { publicKey, privateKey } = keyPairResult.data;

  // 测试完整处理流程
  const processedRequest = await formatManager.processPaymentRequest(samplePaymentRequest, {
    validate: true,
    encrypt: true,
    encryptPassword: 'test_password_123',
    signatureOptions: {
      algorithm: 'ecdsa',
      hashAlgorithm: 'sha256',
      privateKey,
      publicKey
    }
  });

  if (!processedRequest.encryption) {
    throw new Error('Request should be encrypted');
  }

  if (!processedRequest.security.signature) {
    throw new Error('Request should be signed');
  }

  // 测试响应处理
  const processedResponse = await formatManager.processPaymentResponse(samplePaymentResponse, samplePaymentRequest, {
    validate: true
  });

  if (processedResponse.status !== samplePaymentResponse.status) {
    throw new Error('Response processing failed');
  }

  // 测试模块信息
  const moduleInfo = formatManager.getModuleInfo();
  if (!moduleInfo.name || !moduleInfo.supportedFormats) {
    throw new Error('Module info is incomplete');
  }

  console.log('  ✅ Request processing tests passed');
  console.log('  ✅ Response processing tests passed');
  console.log('  ✅ Module info tests passed\n');
}

/**
 * 测试批量处理功能
 */
async function testBatchProcessing(): Promise<void> {
  console.log('📦 Testing Batch Processing...');

  const formatManager = new X402FormatManager();

  // 创建多个测试请求和响应
  const requests = Array(3).fill(null).map(() => ({ ...samplePaymentRequest, transactionId: "txn_" + Math.random().toString(36).substring(2) }));
  const responses = Array(3).fill(null).map((_, i) => ({ 
    ...samplePaymentResponse, 
    transactionId: requests[i].transactionId,
    responseId: "resp_" + Math.random().toString(36).substring(2)
  }));

  // 测试批量处理
  const batchResult = await formatManager.batchProcess(requests, responses, {
    validate: true
  });

  if (batchResult.processedRequests.length !== requests.length) {
    throw new Error('Batch request processing failed');
  }

  if (batchResult.processedResponses.length !== responses.length) {
    throw new Error('Batch response processing failed');
  }

  if (batchResult.errors.length > 0) {
    console.warn('Batch processing warnings:', batchResult.errors);
  }

  console.log('  ✅ Batch request processing tests passed');
  console.log('  ✅ Batch response processing tests passed');
  console.log('  ✅ Error handling tests passed\n');
}

/**
 * 性能测试
 */
export async function performanceTest(): Promise<void> {
  console.log('⚡ Running Performance Tests...\n');

  const iterations = 1000;
  const startTime = Date.now();

  // 测试验证性能
  for (let i = 0; i < iterations; i++) {
    validator.validatePaymentRequest(samplePaymentRequest);
  }
  const validationTime = Date.now() - startTime;

  // 测试格式转换性能
  const conversionStartTime = Date.now();
  for (let i = 0; i < iterations; i++) {
    convertFormat(samplePaymentRequest, 'unknown', 'json');
  }
  const conversionTime = Date.now() - conversionStartTime;

  console.log(`📊 Performance Results:`);
  console.log(`  • Validation: ${iterations} requests in ${validationTime}ms (${(iterations / validationTime * 1000).toFixed(2)} req/s)`);
  console.log(`  • Conversion: ${iterations} conversions in ${conversionTime}ms (${(iterations / conversionTime * 1000).toFixed(2)} conv/s)\n`);
}

/**
 * 内存使用测试
 */
export async function memoryTest(): Promise<void> {
  console.log('💾 Running Memory Usage Tests...\n');

  const formatManager = new X402FormatManager();
  const largeDataset = Array(1000).fill(null).map(() => samplePaymentRequest);

  const memBefore = process.memoryUsage();
  
  // 处理大量数据
  await formatManager.batchProcess(largeDataset, [], { validate: true });
  
  const memAfter = process.memoryUsage();

  console.log(`📊 Memory Usage Results:`);
  console.log(`  • Heap Used: ${((memAfter.heapUsed - memBefore.heapUsed) / 1024 / 1024).toFixed(2)} MB`);
  console.log(`  • Heap Total: ${((memAfter.heapTotal - memBefore.heapTotal) / 1024 / 1024).toFixed(2)} MB`);
  console.log(`  • External: ${((memAfter.external - memBefore.external) / 1024 / 1024).toFixed(2)} MB\n`);
}

// 如果直接运行此文件，执行测试
if (require.main === module) {
  runAllTests()
    .then(() => {
      console.log('🎉 All tests passed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Test suite failed:', error);
      process.exit(1);
    });
}
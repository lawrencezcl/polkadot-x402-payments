/**
 * X402 支付验证系统使用示例
 */

import { X402VerificationSystem } from './index';
import { PaymentRequest } from './types';

// 示例配置
const verificationConfig = {
  network: {
    requiredConfirmations: 12,
    timeout: 300000, // 5分钟
    rpcUrl: 'https://mainnet.infura.io/v3/your-project-id'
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
    threshold: 67 // 67%
  },
  timeout: {
    transactionTimeout: 300000,
    confirmationTimeout: 600000,
    signatureTimeout: 900000,
    paymentTimeout: 1800000,
    maxRetries: 3,
    retryInterval: 30000
  },
  deduplication: {
    ttl: 3600000, // 1小时
    maxCacheSize: 10000,
    cleanupInterval: 60000
  }
};

// 示例事件监听器
function setupEventListeners(verificationSystem: X402VerificationSystem) {
  // 支付确认事件
  verificationSystem['eventEmitter'].on('confirmation:confirmed', (status) => {
    console.log(`✅ 支付确认成功: ${status.paymentId}`);
    console.log(`   交易哈希: ${status.transactionHash}`);
    console.log(`   确认数: ${status.confirmations}/${status.requiredConfirmations}`);
  });

  // 支付失败事件
  verificationSystem['eventEmitter'].on('confirmation:failed', (status) => {
    console.log(`❌ 支付确认失败: ${status.paymentId}`);
    console.log(`   错误: ${status.errors?.join(', ')}`);
  });

  // 超时事件
  verificationSystem['eventEmitter'].on('verification:timeout', (data) => {
    console.log(`⏰ 支付验证超时: ${data.paymentId}`);
  });

  // 重复支付检测事件
  verificationSystem['eventEmitter'].on('deduplication:duplicate', (data) => {
    console.log(`🚫 检测到重复支付: ${data.paymentId}`);
  });
}

// 示例1: 基础支付验证
async function exampleBasicVerification() {
  console.log('\n=== 示例1: 基础支付验证 ===');
  
  const verificationSystem = new X402VerificationSystem(verificationConfig);
  setupEventListeners(verificationSystem);

  const paymentRequest: PaymentRequest = {
    id: 'payment_001',
    amount: '1000000000000000000', // 1 ETH
    currency: 'ETH',
    from: '0x1234567890123456789012345678901234567890',
    to: '0x0987654321098765432109876543210987654321',
    timestamp: Date.now(),
    metadata: {
      description: '示例支付',
      orderId: 'order_12345'
    }
  };

  try {
    const result = await verificationSystem.verifyPayment(paymentRequest, {
      transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      timeout: 180000 // 3分钟超时
    });

    console.log('验证结果:', result);
  } catch (error) {
    console.error('验证失败:', error);
  }

  verificationSystem.destroy();
}

// 示例2: 多签名支付验证
async function exampleMultiSigVerification() {
  console.log('\n=== 示例2: 多签名支付验证 ===');
  
  const verificationSystem = new X402VerificationSystem(verificationConfig);

  const paymentRequest: PaymentRequest = {
    id: 'payment_002',
    amount: '2000000000000000000', // 2 ETH
    currency: 'ETH',
    from: '0x1234567890123456789012345678901234567890',
    to: '0x0987654321098765432109876543210987654321',
    timestamp: Date.now(),
    metadata: {
      description: '多签名支付示例',
      multiSigEnabled: true
    }
  };

  // 模拟多签名
  const signatures = [
    '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdef'
  ];

  try {
    const result = await verificationSystem.verifyPayment(paymentRequest, {
      signatures,
      timeout: 300000
    });

    console.log('多签名验证结果:', result);
  } catch (error) {
    console.error('多签名验证失败:', error);
  }

  verificationSystem.destroy();
}

// 示例3: 批量支付验证
async function exampleBatchVerification() {
  console.log('\n=== 示例3: 批量支付验证 ===');
  
  const verificationSystem = new X402VerificationSystem(verificationConfig);

  const paymentRequests: PaymentRequest[] = [
    {
      id: 'batch_payment_001',
      amount: '1000000000000000000',
      currency: 'ETH',
      from: '0x1234567890123456789012345678901234567890',
      to: '0x0987654321098765432109876543210987654321',
      timestamp: Date.now()
    },
    {
      id: 'batch_payment_002',
      amount: '2000000000000000000',
      currency: 'ETH',
      from: '0x1234567890123456789012345678901234567890',
      to: '0x0987654321098765432109876543210987654321',
      timestamp: Date.now()
    },
    {
      id: 'batch_payment_003',
      amount: '3000000000000000000',
      currency: 'ETH',
      from: '0x1234567890123456789012345678901234567890',
      to: '0x0987654321098765432109876543210987654321',
      timestamp: Date.now()
    }
  ];

  const transactionHashes = [
    '0x1111111111111111111111111111111111111111111111111111111111111111',
    '0x2222222222222222222222222222222222222222222222222222222222222222',
    '0x3333333333333333333333333333333333333333333333333333333333333333'
  ];

  try {
    const results = await verificationSystem.batchVerifyPayments(
      paymentRequests,
      {
        transactionHashes,
        timeout: 180000,
        requiredConfirmations: 6
      }
    );

    console.log('批量验证结果:');
    results.forEach((result, index) => {
      console.log(`  支付 ${index + 1}: ${result.isValid ? '✅' : '❌'} ${result.paymentId}`);
      if (result.errors) {
        console.log(`    错误: ${result.errors.join(', ')}`);
      }
    });
  } catch (error) {
    console.error('批量验证失败:', error);
  }

  verificationSystem.destroy();
}

// 示例4: 防重复支付测试
async function exampleDeduplicationTest() {
  console.log('\n=== 示例4: 防重复支付测试 ===');
  
  const verificationSystem = new X402VerificationSystem(verificationConfig);

  const paymentRequest: PaymentRequest = {
    id: 'duplicate_test_001',
    amount: '1000000000000000000',
    currency: 'ETH',
    from: '0x1234567890123456789012345678901234567890',
    to: '0x0987654321098765432109876543210987654321',
    timestamp: Date.now(),
    metadata: {
      description: '重复支付测试',
      testId: 'dedup_001'
    }
  };

  try {
    // 第一次验证
    console.log('第一次验证...');
    const result1 = await verificationSystem.verifyPayment(paymentRequest);
    console.log('第一次结果:', result1.isValid ? '✅ 通过' : '❌ 失败');

    // 第二次验证（应该检测到重复）
    console.log('\n第二次验证（重复支付）...');
    const result2 = await verificationSystem.verifyPayment(paymentRequest);
    console.log('第二次结果:', result2.isValid ? '✅ 通过' : '❌ 失败');
    
    if (result2.metadata?.duplicateCheck) {
      console.log('重复检测:', result2.metadata.duplicateCheck);
    }

    // 查看系统统计
    console.log('\n系统统计:');
    const stats = verificationSystem.getSystemStats();
    console.log(JSON.stringify(stats, null, 2));
  } catch (error) {
    console.error('重复支付测试失败:', error);
  }

  verificationSystem.destroy();
}

// 示例5: 超时处理测试
async function exampleTimeoutHandling() {
  console.log('\n=== 示例5: 超时处理测试 ===');
  
  const shortTimeoutConfig = {
    ...verificationConfig,
    timeout: {
      transactionTimeout: 5000, // 5秒
      confirmationTimeout: 10000, // 10秒
      signatureTimeout: 15000, // 15秒
      paymentTimeout: 20000, // 20秒
      maxRetries: 2,
      retryInterval: 2000
    }
  };

  const verificationSystem = new X402VerificationSystem(shortTimeoutConfig);

  // 设置超时事件监听
  verificationSystem['eventEmitter'].on('verification:timeout', (data) => {
    console.log(`⏰ 验证超时: ${data.paymentId}`);
  });

  const paymentRequest: PaymentRequest = {
    id: 'timeout_test_001',
    amount: '1000000000000000000',
    currency: 'ETH',
    from: '0x1234567890123456789012345678901234567890',
    to: '0x0987654321098765432109876543210987654321',
    timestamp: Date.now(),
    metadata: {
      description: '超时测试',
      simulateTimeout: true
    }
  };

  try {
    // 使用不存在的交易哈希来触发超时
    const result = await verificationSystem.verifyPayment(paymentRequest, {
      transactionHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
      timeout: 10000 // 10秒超时
    });

    console.log('超时测试结果:', result);
  } catch (error) {
    console.error('超时测试失败:', error);
  }

  // 等待一段时间让超时事件触发
  await new Promise(resolve => setTimeout(resolve, 15000));

  verificationSystem.destroy();
}

// 主函数
async function main() {
  console.log('🚀 X402 支付验证系统示例');
  console.log('='.repeat(50));

  try {
    await exampleBasicVerification();
    await new Promise(resolve => setTimeout(resolve, 1000));

    await exampleMultiSigVerification();
    await new Promise(resolve => setTimeout(resolve, 1000));

    await exampleBatchVerification();
    await new Promise(resolve => setTimeout(resolve, 1000));

    await exampleDeduplicationTest();
    await new Promise(resolve => setTimeout(resolve, 1000));

    await exampleTimeoutHandling();

    console.log('\n🎉 所有示例执行完成！');
  } catch (error) {
    console.error('❌ 示例执行失败:', error);
  }
}

// 如果直接运行此文件，则执行示例
if (require.main === module) {
  main().catch(console.error);
}

export {
  exampleBasicVerification,
  exampleMultiSigVerification,
  exampleBatchVerification,
  exampleDeduplicationTest,
  exampleTimeoutHandling,
  main
};
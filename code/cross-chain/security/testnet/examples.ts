/**
 * 消息签名和验证系统 - 使用示例
 * 展示系统的各种功能和使用场景
 */

import { 
  MessageSecuritySystem,
  SecurityUtils,
  MessageType,
  SignatureAlgorithm,
  EncryptionAlgorithm
} from './index';

async function basicUsageExample() {
  console.log('=== 基本使用示例 ===');
  
  // 创建系统实例
  const security = new MessageSecuritySystem();
  await security.initialize();
  
  console.log('系统初始化完成');
  
  // 生成密钥对
  const { publicKey, privateKey } = await security.generateKeyPair(
    SignatureAlgorithm.ECDSA_SECP256K1,
    { name: 'User Key', usage: 'general' }
  );
  
  console.log('密钥生成完成:', {
    publicKey: publicKey.publicKey.substring(0, 20) + '...',
    privateKey: privateKey.privateKey?.substring(0, 20) + '...'
  });
  
  // 创建多签请求
  const request = await security.createMultisigRequest(
    'Hello, Cross-Chain World!',
    MessageType.CUSTOM,
    [publicKey.id],
    1,
    300000,
    { description: 'Test message' }
  );
  
  console.log('多签请求创建:', request.id);
  
  // 添加签名（模拟）
  const signature = '0x' + '1'.repeat(130);
  const signatureResponse = await security.addSignature(
    request.id,
    publicKey.id,
    signature
  );
  
  console.log('签名添加完成:', signatureResponse.status);
  
  // 完成多签
  const completeSignature = await security.completeMultisig(request.id);
  console.log('多签完成:', completeSignature?.valid);
  
  // 获取系统状态
  const status = security.getSystemStatus();
  console.log('系统状态:', status.stats);
}

async function encryptionExample() {
  console.log('\n=== 加密解密示例 ===');
  
  const security = new MessageSecuritySystem();
  await security.initialize();
  
  // 生成加密密钥
  const encryptionKey = await security.generateEncryptionKey(
    'user123',
    EncryptionAlgorithm.AES_256_GCM
  );
  
  console.log('加密密钥生成完成');
  
  // 加密消息
  const plaintext = 'This is a secret message for cross-chain communication';
  const encrypted = await security.encryptMessage(
    plaintext,
    'sender456',
    ['user123'],
    { priority: 'high', category: 'transfer' }
  );
  
  console.log('消息加密完成:', {
    id: encrypted.id,
    algorithm: encrypted.algorithm,
    recipients: encrypted.recipients.length
  });
  
  // 解密消息
  const decrypted = await security.decryptMessage(encrypted, 'user123');
  console.log('消息解密完成:', decrypted.plaintext === plaintext);
}

async function verificationExample() {
  console.log('\n=== 验证功能示例 ===');
  
  const security = new MessageSecuritySystem();
  await security.initialize();
  
  const message = 'Important transaction data';
  
  // 检查重放攻击
  const isReplay1 = security.isReplayAttack(message, 'user1');
  const isReplay2 = security.isReplayAttack(message, 'user1');
  
  console.log('重放攻击检测:', {
    firstAttempt: isReplay1,
    secondAttempt: isReplay2
  });
  
  // 验证消息完整性
  const result = await security.verifyMessageIntegrity(
    message,
    undefined,
    MessageType.CUSTOM,
    { 
      sender: 'user1',
      timestamp: new Date(),
      nonce: 'random_nonce_12345'
    }
  );
  
  console.log('消息完整性验证:', {
    valid: result.valid,
    checks: result.checks,
    errors: result.errors
  });
}

async function auditExample() {
  console.log('\n=== 审计功能示例 ===');
  
  const security = new MessageSecuritySystem();
  await security.initialize();
  
  // 执行一些操作以生成审计日志
  await security.generateKeyPair();
  await security.generateEncryptionKey('test-user');
  
  // 获取系统健康状态
  const health = security.getSystemStatus().health;
  console.log('系统健康状态:', {
    status: health.status,
    uptime: Math.round(health.uptime / 1000) + 's',
    errorRate: health.errorRate.toFixed(2) + '%'
  });
  
  // 生成审计报告
  const report = await security.generateAuditReport();
  console.log('审计报告摘要:', {
    totalOperations: report.summary.totalOperations,
    successfulOperations: report.summary.successfulOperations,
    errorRate: report.summary.errorRate.toFixed(2) + '%',
    mostCommonOperation: report.summary.mostCommonOperation
  });
  
  // 导出审计日志
  const auditLogs = await security.exportAuditLogs('json', { limit: 10 });
  console.log('审计日志导出完成，条目数:', JSON.parse(auditLogs).length);
}

async function multisigExample() {
  console.log('\n=== 多签签名示例 ===');
  
  const security = new MessageSecuritySystem();
  await security.initialize();
  
  // 生成多个签名者的密钥
  const signer1 = await security.generateKeyPair();
  const signer2 = await security.generateKeyPair();
  const signer3 = await security.generateKeyPair();
  
  console.log('生成3个签名者密钥');
  
  // 创建需要2/3签名的多签请求
  const request = await security.createMultisigRequest(
    JSON.stringify({
      type: 'transfer',
      amount: '1000',
      to: '0x1234...5678',
      memo: 'Cross-chain transfer'
    }),
    MessageType.TRANSFER,
    [signer1.publicKey.id, signer2.publicKey.id, signer3.publicKey.id],
    2, // 需要2个签名
    600000, // 10分钟超时
    { proposalId: 'prop_001' }
  );
  
  console.log('多签请求创建，阈值:', request.threshold);
  
  // 第一个签名者签名
  const sig1 = '0x' + 'a'.repeat(130);
  await security.addSignature(request.id, signer1.publicKey.id, sig1);
  
  // 第二个签名者签名
  const sig2 = '0x' + 'b'.repeat(130);
  await security.addSignature(request.id, signer2.publicKey.id, sig2);
  
  // 完成多签
  const completeSignature = await security.completeMultisig(request.id);
  console.log('多签完成:', {
    valid: completeSignature?.valid,
    signatureCount: completeSignature?.signatures.length,
    threshold: completeSignature?.threshold
  });
}

async function trustAnchorExample() {
  console.log('\n=== 信任锚示例 ===');
  
  const security = new MessageSecuritySystem();
  await security.initialize();
  
  // 添加自定义信任锚
  await security.addTrustAnchor(
    'custom_authority',
    '0x' + '9'.repeat(64),
    SignatureAlgorithm.ECDSA_SECP256K1,
    9,
    {
      name: 'Custom Authority',
      description: 'Custom trust authority for special operations',
      jurisdiction: 'US'
    }
  );
  
  console.log('自定义信任锚添加完成');
  
  // 获取所有信任锚
  const trustAnchors = security.getSystemStatus(); // 简化获取方式
  console.log('信任锚数量:', trustAnchors.stats.trustAnchors);
}

async function performanceExample() {
  console.log('\n=== 性能测试示例 ===');
  
  const security = new MessageSecuritySystem();
  await security.initialize();
  
  const iterations = 100;
  const startTime = Date.now();
  
  // 批量生成密钥
  for (let i = 0; i < iterations; i++) {
    await security.generateKeyPair();
  }
  
  const keyGenTime = Date.now() - startTime;
  console.log(`生成${iterations}个密钥对耗时: ${keyGenTime}ms`);
  
  // 批量验证消息
  const verifyStartTime = Date.now();
  for (let i = 0; i < iterations; i++) {
    await security.verifyMessageIntegrity(
      `Test message ${i}`,
      undefined,
      MessageType.CUSTOM
    );
  }
  
  const verifyTime = Date.now() - verifyStartTime;
  console.log(`验证${iterations}条消息耗时: ${verifyTime}ms`);
  
  // 获取性能指标
  const metrics = security.getSystemStatus().metrics;
  console.log('性能指标:', {
    signatureTime: metrics.signatureTime.toFixed(2) + 'ms',
    verificationTime: metrics.verificationTime.toFixed(2) + 'ms',
    throughput: metrics.throughput + ' ops/min',
    errorRate: metrics.errorRate.toFixed(2) + '%'
  });
}

async function errorHandlingExample() {
  console.log('\n=== 错误处理示例 ===');
  
  const security = new MessageSecuritySystem();
  await security.initialize();
  
  try {
    // 尝试使用未初始化的系统
    const uninitializedSecurity = new MessageSecuritySystem();
    await uninitializedSecurity.generateKeyPair();
  } catch (error) {
    console.log('捕获到初始化错误:', error.message);
  }
  
  try {
    // 尝试验证无效签名
    const result = await security.verifyIndividualSignature(
      'test message',
      'invalid_signature',
      'invalid_public_key'
    );
    console.log('无效签名验证结果:', result);
  } catch (error) {
    console.log('捕获到签名验证错误:', error.message);
  }
  
  try {
    // 尝试解密无效消息
    const invalidEncrypted = {
      id: 'invalid',
      ciphertext: 'invalid',
      iv: 'invalid',
      authTag: 'invalid',
      algorithm: 'invalid' as any,
      recipients: [],
      sender: 'invalid',
      timestamp: new Date(),
      metadata: {}
    };
    
    await security.decryptMessage(invalidEncrypted, 'user1');
  } catch (error) {
    console.log('捕获到解密错误:', error.message);
  }
}

async function runAllExamples() {
  console.log('消息签名和验证系统 - 完整示例演示\n');
  
  try {
    await basicUsageExample();
    await encryptionExample();
    await verificationExample();
    await auditExample();
    await multisigExample();
    await trustAnchorExample();
    await performanceExample();
    await errorHandlingExample();
    
    console.log('\n=== 所有示例演示完成 ===');
  } catch (error) {
    console.error('示例运行出错:', error);
  }
}

// 便捷方法示例
async function quickUtilityExamples() {
  console.log('\n=== 便捷方法示例 ===');
  
  // 快速验证签名
  const isValid = await SecurityUtils.quickVerify(
    'Hello World',
    '0x' + '1'.repeat(130),
    '0x' + '2'.repeat(64)
  );
  console.log('快速签名验证:', isValid);
  
  // 快速生成密钥对
  const keyPair = await SecurityUtils.quickGenerateKeyPair(
    SignatureAlgorithm.ECDSA_SECP256K1
  );
  console.log('快速密钥生成:', {
    publicKey: keyPair.publicKey.substring(0, 20) + '...',
    hasPrivateKey: !!keyPair.privateKey
  });
}

// 如果直接运行此文件
if (require.main === module) {
  runAllExamples()
    .then(() => quickUtilityExamples())
    .then(() => {
      console.log('\n演示完成！');
      process.exit(0);
    })
    .catch(error => {
      console.error('演示失败:', error);
      process.exit(1);
    });
}

export {
  basicUsageExample,
  encryptionExample,
  verificationExample,
  auditExample,
  multisigExample,
  trustAnchorExample,
  performanceExample,
  errorHandlingExample,
  quickUtilityExamples,
  runAllExamples
};
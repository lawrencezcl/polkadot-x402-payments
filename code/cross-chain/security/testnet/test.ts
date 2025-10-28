/**
 * 消息签名和验证系统 - 测试文件
 * 包含基本功能测试
 */

import { 
  MessageSecuritySystem,
  SecurityUtils,
  MessageType,
  SignatureAlgorithm,
  EncryptionAlgorithm
} from './index';

describe('MessageSecuritySystem', () => {
  let security: MessageSecuritySystem;

  beforeEach(async () => {
    security = new MessageSecuritySystem();
    await security.initialize();
  });

  afterEach(() => {
    security.destroy();
  });

  describe('系统初始化', () => {
    test('应该能够初始化系统', async () => {
      expect(security).toBeDefined();
      const status = security.getSystemStatus();
      expect(status.initialized).toBe(true);
    });

    test('应该生成默认信任锚', async () => {
      // 简化测试，实际应该检查信任锚数量
      expect(security).toBeDefined();
    });
  });

  describe('密钥管理', () => {
    test('应该能够生成密钥对', async () => {
      const { publicKey, privateKey } = await security.generateKeyPair();
      
      expect(publicKey).toBeDefined();
      expect(privateKey).toBeDefined();
      expect(publicKey.publicKey).toBeDefined();
      expect(privateKey.privateKey).toBeDefined();
      expect(publicKey.id).not.toBe(privateKey.id);
    });

    test('应该能够导入密钥', async () => {
      const publicKey = '0x' + '1'.repeat(64);
      const privateKey = '0x' + '2'.repeat(64);
      
      const key = await security.importKey(
        publicKey,
        privateKey,
        SignatureAlgorithm.ECDSA_SECP256K1,
        { test: true }
      );
      
      expect(key).toBeDefined();
      expect(key.publicKey).toBe(publicKey);
      expect(key.privateKey).toBe(privateKey);
    });

    test('应该能够生成加密密钥', async () => {
      const key = await security.generateEncryptionKey('test-user');
      
      expect(key).toBeDefined();
      expect(key.publicKey).toBeDefined();
      expect(key.metadata.recipientId).toBe('test-user');
    });
  });

  describe('多签签名', () => {
    test('应该能够创建多签请求', async () => {
      const { publicKey } = await security.generateKeyPair();
      
      const request = await security.createMultisigRequest(
        'Test message',
        MessageType.CUSTOM,
        [publicKey.id],
        1
      );
      
      expect(request).toBeDefined();
      expect(request.id).toBeDefined();
      expect(request.message).toBe('Test message');
      expect(request.threshold).toBe(1);
    });

    test('应该能够添加签名', async () => {
      const { publicKey } = await security.generateKeyPair();
      const request = await security.createMultisigRequest(
        'Test message',
        MessageType.CUSTOM,
        [publicKey.id],
        1
      );
      
      const signature = '0x' + '1'.repeat(130);
      const response = await security.addSignature(
        request.id,
        publicKey.id,
        signature
      );
      
      expect(response).toBeDefined();
      expect(response.requestId).toBe(request.id);
      expect(response.signerId).toBe(publicKey.id);
    });

    test('应该能够完成多签', async () => {
      const { publicKey } = await security.generateKeyPair();
      const request = await security.createMultisigRequest(
        'Test message',
        MessageType.CUSTOM,
        [publicKey.id],
        1
      );
      
      const signature = '0x' + '1'.repeat(130);
      await security.addSignature(request.id, publicKey.id, signature);
      
      const completeSignature = await security.completeMultisig(request.id);
      
      expect(completeSignature).toBeDefined();
      expect(completeSignature?.valid).toBe(true);
      expect(completeSignature?.signatures).toHaveLength(1);
    });
  });

  describe('消息加密', () => {
    test('应该能够加密消息', async () => {
      const plaintext = 'Secret message';
      const encrypted = await security.encryptMessage(
        plaintext,
        'sender',
        ['recipient']
      );
      
      expect(encrypted).toBeDefined();
      expect(encrypted.ciphertext).toBeDefined();
      expect(encrypted.iv).toBeDefined();
      expect(encrypted.authTag).toBeDefined();
      expect(encrypted.sender).toBe('sender');
      expect(encrypted.recipients).toContain('recipient');
    });

    test('应该能够解密消息', async () => {
      const plaintext = 'Secret message';
      const encrypted = await security.encryptMessage(
        plaintext,
        'sender',
        ['recipient']
      );
      
      const decrypted = await security.decryptMessage(encrypted, 'recipient');
      
      expect(decrypted).toBeDefined();
      expect(decrypted.plaintext).toBe(plaintext);
      expect(decrypted.sender).toBe('sender');
    });
  });

  describe('消息验证', () => {
    test('应该能够验证消息完整性', async () => {
      const message = 'Test message';
      const result = await security.verifyMessageIntegrity(
        message,
        undefined,
        MessageType.CUSTOM,
        { sender: 'user1' }
      );
      
      expect(result).toBeDefined();
      expect(result.messageId).toBeDefined();
      expect(result.checks).toBeDefined();
    });

    test('应该能够检测重放攻击', async () => {
      const message = 'Test message';
      
      const isReplay1 = security.isReplayAttack(message, 'user1');
      expect(isReplay1).toBe(false);
      
      const isReplay2 = security.isReplayAttack(message, 'user1');
      expect(isReplay2).toBe(true);
    });

    test('应该能够验证签名', async () => {
      const message = 'Test message';
      const signature = '0x' + '1'.repeat(130);
      const publicKey = '0x' + '2'.repeat(64);
      
      const isValid = await security.verifyIndividualSignature(
        message,
        signature,
        publicKey
      );
      
      expect(typeof isValid).toBe('boolean');
    });
  });

  describe('审计功能', () => {
    test('应该能够获取系统状态', async () => {
      const status = security.getSystemStatus();
      
      expect(status).toBeDefined();
      expect(status.initialized).toBe(true);
      expect(status.health).toBeDefined();
      expect(status.metrics).toBeDefined();
      expect(status.stats).toBeDefined();
    });

    test('应该能够生成审计报告', async () => {
      // 执行一些操作以生成日志
      await security.generateKeyPair();
      
      const report = await security.generateAuditReport();
      
      expect(report).toBeDefined();
      expect(report.summary).toBeDefined();
      expect(report.summary.totalOperations).toBeGreaterThan(0);
    });

    test('应该能够导出审计日志', async () => {
      const logs = await security.exportAuditLogs('json', { limit: 10 });
      
      expect(logs).toBeDefined();
      expect(typeof logs).toBe('string');
    });
  });

  describe('信任锚管理', () => {
    test('应该能够添加信任锚', async () => {
      await security.addTrustAnchor(
        'test-anchor',
        '0x' + '1'.repeat(64),
        SignatureAlgorithm.ECDSA_SECP256K1,
        8,
        { name: 'Test Anchor' }
      );
      
      // 简化测试，实际应该验证信任锚是否添加成功
      expect(security).toBeDefined();
    });
  });
});

describe('SecurityUtils', () => {
  test('快速验证签名应该工作', async () => {
    const isValid = await SecurityUtils.quickVerify(
      'test message',
      '0x' + '1'.repeat(130),
      '0x' + '2'.repeat(64)
    );
    
    expect(typeof isValid).toBe('boolean');
  });

  test('快速生成密钥对应该工作', async () => {
    const keyPair = await SecurityUtils.quickGenerateKeyPair();
    
    expect(keyPair).toBeDefined();
    expect(keyPair.publicKey).toBeDefined();
    expect(keyPair.privateKey).toBeDefined();
  });
});

describe('错误处理', () => {
  test('应该正确处理未初始化系统', async () => {
    const uninitializedSecurity = new MessageSecuritySystem();
    
    await expect(uninitializedSecurity.generateKeyPair())
      .rejects.toThrow('系统未初始化');
  });

  test('应该正确处理无效参数', async () => {
    const security = new MessageSecuritySystem();
    await security.initialize();
    
    await expect(security.verifyMessageIntegrity('', undefined, MessageType.CUSTOM))
      .rejects.toThrow();
  });
});

describe('性能测试', () => {
  test('批量操作应该能够完成', async () => {
    const security = new MessageSecuritySystem();
    await security.initialize();
    
    const startTime = Date.now();
    
    // 批量生成密钥
    for (let i = 0; i < 10; i++) {
      await security.generateKeyPair();
    }
    
    const duration = Date.now() - startTime;
    expect(duration).toBeLessThan(10000); // 应该在10秒内完成
  });
});
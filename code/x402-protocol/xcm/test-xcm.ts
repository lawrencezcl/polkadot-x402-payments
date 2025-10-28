/**
 * XCM协议测试用例
 * 验证XCM跨链消息协议的核心功能
 */

import {
  XCMProtocol,
  XCMMessageHandler,
  XCMMessageRouter,
  XCMSecurityManager,
  XCMTrackingManager,
  XCMPaymentCoordinator,
  createTestConfig,
  X402PaymentRequest,
  ChainType,
  XCMMessageType,
  XCMEncryptionConfig,
  XCMSignatureConfig
} from './index';
import { Logger } from '../utils/logger';

const logger = new Logger('XCMTest');

/**
 * XCM协议测试套件
 */
export class XCMTestSuite {
  private testResults: Array<{ test: string; passed: boolean; error?: string }> = [];

  /**
   * 运行所有测试
   */
  async runAllTests(): Promise<{
    total: number;
    passed: number;
    failed: number;
    results: Array<{ test: string; passed: boolean; error?: string }>;
  }> {
    logger.info('开始运行XCM协议测试套件');

    try {
      await this.testMessageHandler();
      await this.testMessageRouter();
      await this.testSecurityManager();
      await this.testTrackingManager();
      await this.testPaymentCoordinator();
      await this.testFullProtocol();

      const total = this.testResults.length;
      const passed = this.testResults.filter(r => r.passed).length;
      const failed = total - passed;

      logger.info('测试完成', {
        total,
        passed,
        failed,
        successRate: `${((passed / total) * 100).toFixed(2)}%`
      });

      return { total, passed, failed, results: this.testResults };
    } catch (error) {
      logger.error('测试执行失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 测试消息处理器
   */
  private async testMessageHandler(): Promise<void> {
    const testName = 'MessageHandler';
    
    try {
      const handler = new XCMMessageHandler();

      // 测试创建消息
      const message = await handler.createMessage(
        XCMMessageType.PAYMENT_REQUEST,
        {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        {
          sessionId: 'test_session_001',
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        }
      );

      if (!message.id || !message.version || !message.type) {
        throw new Error('消息创建失败：缺少必需字段');
      }

      // 测试消息验证
      const validation = await handler.validateMessageStructure(message);
      if (!validation.valid) {
        throw new Error(`消息验证失败: ${validation.errors.join(', ')}`);
      }

      // 测试消息序列化
      const serialized = await handler.serializeMessage(message);
      if (!serialized || typeof serialized !== 'string') {
        throw new Error('消息序列化失败');
      }

      // 测试消息反序列化
      const deserialized = await handler.deserializeMessage(serialized);
      if (deserialized.id !== message.id) {
        throw new Error('消息反序列化失败：ID不匹配');
      }

      this.addTestResult(testName, true);
      logger.info('消息处理器测试通过');
    } catch (error) {
      this.addTestResult(testName, false, error.message);
      logger.error('消息处理器测试失败', { error: error.message });
    }
  }

  /**
   * 测试消息路由器
   */
  private async testMessageRouter(): Promise<void> {
    const testName = 'MessageRouter';
    
    try {
      const router = new XCMMessageRouter();

      // 添加测试路由
      const route = {
        routeId: 'test_route',
        sourceChainId: 'ethereum',
        destinationChainId: 'polkadot',
        status: 'active' as const,
        weight: 100,
        latencyThreshold: 5000,
        successRateThreshold: 95,
        fees: {
          baseFee: '0.001',
          perWeightFee: '0.0001',
          minimumFee: '0.001',
          token: 'DOT'
        },
        validatorEndpoints: ['wss://rpc.polkadot.io'],
        lastUpdated: Date.now()
      };

      await router.addRoute(route);

      // 测试获取最佳路由
      const bestRoute = await router.getBestRoute(
        'ethereum',
        'polkadot',
        XCMMessageType.PAYMENT_REQUEST
      );

      if (!bestRoute || bestRoute.routeId !== 'test_route') {
        throw new Error('获取最佳路由失败');
      }

      // 测试路由消息
      const testMessage = {
        version: 3,
        id: 'test_msg_' + Date.now(),
        source: {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        destination: {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        type: XCMMessageType.PAYMENT_REQUEST,
        payload: {
          sessionId: 'test_session_001',
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200
      };

      const tracking = await router.routeMessage(testMessage);
      if (!tracking.messageId || !tracking.route) {
        throw new Error('消息路由失败');
      }

      this.addTestResult(testName, true);
      logger.info('消息路由器测试通过');
    } catch (error) {
      this.addTestResult(testName, false, error.message);
      logger.error('消息路由器测试失败', { error: error.message });
    }
  }

  /**
   * 测试安全管理器
   */
  private async testSecurityManager(): Promise<void> {
    const testName = 'SecurityManager';
    
    try {
      const encryptionConfig: XCMEncryptionConfig = {
        algorithm: 'AES-256-GCM',
        kdf: 'PBKDF2',
        keyLength: 32,
        saltLength: 16,
        iterations: 100000
      };

      const signatureConfig: XCMSignatureConfig = {
        algorithm: 'Ed25519',
        hash: 'SHA-256',
        keyStrength: 256
      };

      const securityManager = new XCMSecurityManager(encryptionConfig, signatureConfig);

      // 测试密钥对生成
      const keyPair = await securityManager.generateKeyPair();
      if (!keyPair.publicKey || !keyPair.privateKey || !keyPair.keyId) {
        throw new Error('密钥对生成失败');
      }

      // 测试消息签名
      const testMessage = {
        version: 3,
        id: 'test_msg_' + Date.now(),
        source: {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        destination: {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        type: XCMMessageType.PAYMENT_REQUEST,
        payload: {
          sessionId: 'test_session_001',
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200
      };

      const { signedMessage } = await securityManager.signMessage(
        testMessage,
        keyPair.privateKey,
        keyPair.keyId
      );

      if (!signedMessage) {
        throw new Error('消息签名失败');
      }

      // 测试签名验证
      const validation = await securityManager.verifyMessageSignature(
        signedMessage,
        keyPair.publicKey
      );

      if (!validation.valid) {
        throw new Error(`签名验证失败: ${validation.errors.join(', ')}`);
      }

      this.addTestResult(testName, true);
      logger.info('安全管理器测试通过');
    } catch (error) {
      this.addTestResult(testName, false, error.message);
      logger.error('安全管理器测试失败', { error: error.message });
    }
  }

  /**
   * 测试跟踪管理器
   */
  private async testTrackingManager(): Promise<void> {
    const testName = 'TrackingManager';
    
    try {
      const trackingManager = new XCMTrackingManager();

      const testMessage = {
        version: 3,
        id: 'test_msg_' + Date.now(),
        source: {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        destination: {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        type: XCMMessageType.PAYMENT_REQUEST,
        payload: {
          sessionId: 'test_session_001',
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200
      };

      const route = {
        routeId: 'test_route',
        sourceChainId: 'ethereum',
        destinationChainId: 'polkadot',
        status: 'active' as const,
        weight: 100,
        latencyThreshold: 5000,
        successRateThreshold: 95,
        fees: {
          baseFee: '0.001',
          perWeightFee: '0.0001',
          minimumFee: '0.001',
          token: 'DOT'
        },
        validatorEndpoints: ['wss://rpc.polkadot.io'],
        lastUpdated: Date.now()
      };

      // 测试开始跟踪
      const tracking = await trackingManager.startTracking(testMessage, route);
      if (!tracking.messageId || !tracking.status) {
        throw new Error('开始跟踪失败');
      }

      // 测试更新跟踪状态
      await trackingManager.updateTrackingStatus(
        testMessage.id,
        'routed',
        '消息已路由',
        'ethereum'
      );

      // 测试获取跟踪信息
      const retrievedTracking = trackingManager.getTracking(testMessage.id);
      if (!retrievedTracking || retrievedTracking.status !== 'routed') {
        throw new Error('获取跟踪信息失败');
      }

      // 测试统计信息
      const stats = trackingManager.getStatistics();
      if (!stats.messages || typeof stats.messages.totalSent !== 'number') {
        throw new Error('统计信息获取失败');
      }

      this.addTestResult(testName, true);
      logger.info('跟踪管理器测试通过');
    } catch (error) {
      this.addTestResult(testName, false, error.message);
      logger.error('跟踪管理器测试失败', { error: error.message });
    }
  }

  /**
   * 测试支付协调器
   */
  private async testPaymentCoordinator(): Promise<void> {
    const testName = 'PaymentCoordinator';
    
    try {
      const config = createTestConfig();
      const coordinator = new XCMPaymentCoordinator(config);

      // 测试初始化
      await coordinator.initialize();

      // 测试创建跨链支付
      const paymentRequest: X402PaymentRequest = {
        amount: '1000000000000000000',
        asset: 'ETH',
        network: 'ethereum',
        scheme: 'transferWithAuthorization',
        signature: '0x1234567890abcdef',
        payer: '0x1234567890123456789012345678901234567890',
        payee: '0x0987654321098765432109876543210987654321',
        validAfter: Math.floor(Date.now() / 1000).toString(),
        validBefore: Math.floor(Date.now() / 1000 + 3600).toString(),
        nonce: 'test_nonce_' + Date.now(),
        chainId: 1,
        metadata: {
          description: '测试支付',
          reference: 'test_payment_001'
        }
      };

      const destinationChain = {
        chainId: 'polkadot',
        chainType: ChainType.PARACHAIN,
        endpoint: 'wss://rpc.polkadot.io',
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      };

      const session = await coordinator.initiateCrossChainPayment(
        paymentRequest,
        destinationChain
      );

      if (!session.sessionId || !session.status) {
        throw new Error('创建跨链支付失败');
      }

      // 测试获取支付会话
      const retrievedSession = coordinator.getPaymentSession(session.sessionId);
      if (!retrievedSession || retrievedSession.sessionId !== session.sessionId) {
        throw new Error('获取支付会话失败');
      }

      // 测试统计信息
      const stats = coordinator.getCoordinatorStatistics();
      if (!stats.sessions || typeof stats.sessions.total !== 'number') {
        throw new Error('协调器统计信息获取失败');
      }

      this.addTestResult(testName, true);
      logger.info('支付协调器测试通过');
    } catch (error) {
      this.addTestResult(testName, false, error.message);
      logger.error('支付协调器测试失败', { error: error.message });
    }
  }

  /**
   * 测试完整协议
   */
  private async testFullProtocol(): Promise<void> {
    const testName = 'FullProtocol';
    
    try {
      const config = createTestConfig();
      const protocol = new XCMProtocol(config);

      // 测试初始化
      await protocol.initialize();

      // 测试创建跨链支付
      const paymentRequest: X402PaymentRequest = {
        amount: '1000000000000000000',
        asset: 'ETH',
        network: 'ethereum',
        scheme: 'transferWithAuthorization',
        signature: '0x1234567890abcdef',
        payer: '0x1234567890123456789012345678901234567890',
        payee: '0x0987654321098765432109876543210987654321',
        validAfter: Math.floor(Date.now() / 1000).toString(),
        validBefore: Math.floor(Date.now() / 1000 + 3600).toString(),
        nonce: 'test_nonce_' + Date.now(),
        chainId: 1,
        metadata: {
          description: '完整协议测试',
          reference: 'full_test_001'
        }
      };

      const destinationChain = {
        chainId: 'polkadot',
        chainType: ChainType.PARACHAIN,
        endpoint: 'wss://rpc.polkadot.io',
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      };

      const session = await protocol.createCrossChainPayment(
        paymentRequest,
        destinationChain
      );

      if (!session.sessionId) {
        throw new Error('完整协议测试失败：会话创建失败');
      }

      // 测试消息处理
      const testMessageData = JSON.stringify({
        version: 3,
        id: 'test_msg_' + Date.now(),
        source: {
          chainId: 'ethereum',
          chainType: ChainType.EVM,
          endpoint: 'https://eth-rpc.example.com',
          accountId: '0x1234567890123456789012345678901234567890'
        },
        destination: {
          chainId: 'polkadot',
          chainType: ChainType.PARACHAIN,
          endpoint: 'wss://rpc.polkadot.io',
          accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
        },
        type: XCMMessageType.PAYMENT_REQUEST,
        payload: {
          sessionId: session.sessionId,
          payment: paymentRequest,
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200
      });

      const processedMessage = await protocol.processMessage(testMessageData);

      // 测试发送消息
      const sentMessage = await protocol.sendMessage(processedMessage, true, true);

      if (!sentMessage) {
        throw new Error('消息发送失败');
      }

      // 测试统计信息
      const stats = protocol.getStatistics();
      if (!stats.messages) {
        throw new Error('统计信息获取失败');
      }

      // 测试关闭协议
      await protocol.shutdown();

      this.addTestResult(testName, true);
      logger.info('完整协议测试通过');
    } catch (error) {
      this.addTestResult(testName, false, error.message);
      logger.error('完整协议测试失败', { error: error.message });
    }
  }

  /**
   * 添加测试结果
   */
  private addTestResult(test: string, passed: boolean, error?: string): void {
    this.testResults.push({ test, passed, error });
  }

  /**
   * 获取测试结果
   */
  getResults(): Array<{ test: string; passed: boolean; error?: string }> {
    return this.testResults;
  }
}

/**
 * 运行简单测试
 */
export async function runSimpleTest(): Promise<boolean> {
  const testSuite = new XCMTestSuite();
  
  try {
    const results = await testSuite.runAllTests();
    return results.failed === 0;
  } catch (error) {
    logger.error('简单测试失败', { error: error.message });
    return false;
  }
}

/**
 * 运行特定测试
 */
export async function runSpecificTest(testName: string): Promise<boolean> {
  const testSuite = new XCMTestSuite();
  
  try {
    switch (testName) {
      case 'messageHandler':
        await testSuite['testMessageHandler']();
        break;
      case 'messageRouter':
        await testSuite['testMessageRouter']();
        break;
      case 'securityManager':
        await testSuite['testSecurityManager']();
        break;
      case 'trackingManager':
        await testSuite['testTrackingManager']();
        break;
      case 'paymentCoordinator':
        await testSuite['testPaymentCoordinator']();
        break;
      case 'fullProtocol':
        await testSuite['testFullProtocol']();
        break;
      default:
        throw new Error(`未知的测试: ${testName}`);
    }
    
    logger.info(`测试 ${testName} 通过`);
    return true;
  } catch (error) {
    logger.error(`测试 ${testName} 失败`, { error: error.message });
    return false;
  }
}

// 如果直接运行此文件，执行所有测试
if (require.main === module) {
  runSimpleTest().then(success => {
    if (success) {
      logger.info('所有测试通过！');
      process.exit(0);
    } else {
      logger.error('部分测试失败！');
      process.exit(1);
    }
  }).catch(error => {
    logger.error('测试执行异常', { error: error.message });
    process.exit(1);
  });
}
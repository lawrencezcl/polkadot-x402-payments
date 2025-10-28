/**
 * XCM跨链消息协议使用示例
 * 演示如何在X402支付系统中集成和使用XCM协议
 */

import {
  XCMProtocol,
  XCMCoordinatorConfig,
  X402PaymentRequest,
  ChainType,
  XCMMessageType,
  createTestConfig
} from './index';
import { Logger } from '../utils/logger';

const logger = new Logger('XCMExample');

/**
 * XCM协议集成示例
 */
export class XCMIntegrationExample {
  private xcmProtocol: XCMProtocol;
  private logger: Logger;

  constructor() {
    this.logger = new Logger('XCMIntegrationExample');
  }

  /**
   * 初始化XCM协议
   */
  async initialize(): Promise<void> {
    try {
      // 创建配置
      const config = this.createProductionConfig();
      
      // 创建XCM协议实例
      this.xcmProtocol = new XCMProtocol(config);
      
      // 初始化协议
      await this.xcmProtocol.initialize();
      
      this.logger.info('XCM协议初始化完成');
    } catch (error) {
      this.logger.error('XCM协议初始化失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 演示跨链支付流程
   */
  async demonstrateCrossChainPayment(): Promise<void> {
    try {
      this.logger.info('开始演示跨链支付流程');

      // 1. 创建支付请求
      const paymentRequest: X402PaymentRequest = {
        amount: '1000000000000000000', // 1 ETH
        asset: 'ETH',
        network: 'ethereum',
        scheme: 'transferWithAuthorization',
        signature: '0x...',
        payer: '0x1234567890123456789012345678901234567890',
        payee: '0x0987654321098765432109876543210987654321',
        validAfter: Math.floor(Date.now() / 1000).toString(),
        validBefore: Math.floor(Date.now() / 1000 + 3600).toString(), // 1小时后过期
        nonce: 'random_nonce_' + Date.now(),
        chainId: 1,
        metadata: {
          description: '跨链支付演示',
          reference: 'demo_payment_001'
        }
      };

      // 2. 定义目标链信息
      const destinationChain = {
        chainId: 'polkadot',
        chainType: ChainType.PARACHAIN,
        endpoint: 'wss://rpc.polkadot.io',
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      };

      // 3. 创建跨链支付会话
      const session = await this.xcmProtocol.createCrossChainPayment(
        paymentRequest,
        destinationChain
      );

      this.logger.info('跨链支付会话已创建', {
        sessionId: session.sessionId,
        status: session.status
      });

      // 4. 监控会话状态
      await this.monitorSession(session.sessionId);

      // 5. 获取统计信息
      const stats = this.xcmProtocol.getCoordinatorStatistics();
      this.logger.info('协调器统计信息', stats);

    } catch (error) {
      this.logger.error('跨链支付演示失败', { error: error.message });
    }
  }

  /**
   * 演示消息处理流程
   */
  async demonstrateMessageProcessing(): Promise<void> {
    try {
      this.logger.info('开始演示消息处理流程');

      // 1. 创建测试消息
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
          sessionId: 'session_123',
          payment: {
            amount: '1000000000000000000',
            asset: 'ETH',
            network: 'ethereum'
          },
          timestamp: Date.now()
        },
        timestamp: Date.now(),
        priority: 200,
        options: {
          requireDelivery: true,
          requireExecution: true,
          async: false
        }
      };

      // 2. 序列化消息
      const serializedMessage = JSON.stringify(testMessage);

      // 3. 处理消息
      const processedMessage = await this.xcmProtocol.processMessage(serializedMessage);

      this.logger.info('消息处理完成', {
        messageId: processedMessage.id,
        type: processedMessage.type
      });

      // 4. 发送消息
      const sentMessage = await this.xcmProtocol.sendMessage(
        processedMessage,
        true, // 加密
        true  // 签名
      );

      this.logger.info('消息发送成功', {
        messageId: processedMessage.id,
        sentSize: sentMessage.length
      });

    } catch (error) {
      this.logger.error('消息处理演示失败', { error: error.message });
    }
  }

  /**
   * 演示路由管理
   */
  async demonstrateRouteManagement(): Promise<void> {
    try {
      this.logger.info('开始演示路由管理');

      // 1. 添加新路由
      const newRoute = {
        routeId: 'eth_to_polkadot_v2',
        sourceChainId: 'ethereum',
        destinationChainId: 'polkadot',
        status: 'active' as const,
        weight: 90,
        latencyThreshold: 8000,
        successRateThreshold: 92,
        fees: {
          baseFee: '0.002',
          perWeightFee: '0.0002',
          minimumFee: '0.002',
          token: 'DOT'
        },
        validatorEndpoints: [
          'wss://rpc.polkadot.io',
          'wss://polkadot.api.onfinality.io/public-ws'
        ],
        fallbackRoutes: ['eth_to_polkadot_v1'],
        lastUpdated: Date.now()
      };

      await this.xcmProtocol.addRoute(newRoute);
      this.logger.info('新路由已添加', { routeId: newRoute.routeId });

      // 2. 列出所有路由
      // 注意：这里需要通过路由器的API获取，实际应用中可能需要扩展接口
      this.logger.info('路由管理演示完成');

    } catch (error) {
      this.logger.error('路由管理演示失败', { error: error.message });
    }
  }

  /**
   * 演示密钥管理
   */
  async demonstrateKeyManagement(): Promise<void> {
    try {
      this.logger.info('开始演示密钥管理');

      // 1. 生成密钥对
      const keyPair = await this.xcmProtocol.generateKeyPair();
      
      this.logger.info('密钥对已生成', {
        keyId: keyPair.keyId,
        publicKeyLength: keyPair.publicKey.length
      });

      // 2. 模拟导入密钥（实际使用中应该从安全存储加载）
      // await this.xcmProtocol.importKey(
      //   keyPair.keyId,
      //   keyPair.publicKey,
      //   'encrypted_private_key_here',
      //   'signature'
      // );

      this.logger.info('密钥管理演示完成');

    } catch (error) {
      this.logger.error('密钥管理演示失败', { error: error.message });
    }
  }

  /**
   * 演示监控和统计
   */
  async demonstrateMonitoring(): Promise<void> {
    try {
      this.logger.info('开始演示监控和统计');

      // 1. 获取基本统计信息
      const basicStats = this.xcmProtocol.getStatistics();
      this.logger.info('基本统计信息', basicStats);

      // 2. 获取协调器统计信息
      const coordinatorStats = this.xcmProtocol.getCoordinatorStatistics();
      this.logger.info('协调器统计信息', coordinatorStats);

      // 3. 获取活跃会话
      const activeSessions = this.xcmProtocol.getActiveSessions();
      this.logger.info('活跃会话数量', { count: activeSessions.length });

      // 4. 清理过期数据
      const cleanupResult = await this.xcmProtocol.cleanup();
      this.logger.info('数据清理结果', cleanupResult);

    } catch (error) {
      this.logger.error('监控演示失败', { error: error.message });
    }
  }

  /**
   * 监控会话状态
   */
  private async monitorSession(sessionId: string, maxWaitTime: number = 60000): Promise<void> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < maxWaitTime) {
      const session = this.xcmProtocol.getPaymentSession(sessionId);
      
      if (!session) {
        this.logger.warn('会话未找到', { sessionId });
        break;
      }

      this.logger.info('会话状态检查', {
        sessionId,
        status: session.status,
        elapsed: Date.now() - session.createdAt
      });

      if (['completed', 'failed', 'expired'].includes(session.status)) {
        this.logger.info('会话已完成', {
          sessionId,
          status: session.status,
          duration: Date.now() - session.createdAt
        });
        break;
      }

      // 等待5秒后再次检查
      await new Promise(resolve => setTimeout(resolve, 5000));
    }

    this.logger.info('会话监控结束', { sessionId });
  }

  /**
   * 创建生产环境配置
   */
  private createProductionConfig(): XCMCoordinatorConfig {
    return {
      coordinatorId: `xcm_coordinator_${Date.now()}`,
      supportedChains: [
        'ethereum',
        'polkadot',
        'kusama',
        'binance-smart-chain',
        'polygon',
        'arbitrum'
      ],
      routes: [
        {
          routeId: 'eth_to_polkadot',
          sourceChainId: 'ethereum',
          destinationChainId: 'polkadot',
          status: 'active',
          weight: 100,
          latencyThreshold: 10000,
          successRateThreshold: 95,
          fees: {
            baseFee: '0.001',
            perWeightFee: '0.0001',
            minimumFee: '0.001',
            token: 'DOT'
          },
          validatorEndpoints: [
            'wss://rpc.polkadot.io',
            'wss://polkadot.api.onfinality.io/public-ws'
          ],
          lastUpdated: Date.now()
        },
        {
          routeId: 'bsc_to_polkadot',
          sourceChainId: 'binance-smart-chain',
          destinationChainId: 'polkadot',
          status: 'active',
          weight: 90,
          latencyThreshold: 12000,
          successRateThreshold: 92,
          fees: {
            baseFee: '0.002',
            perWeightFee: '0.0002',
            minimumFee: '0.002',
            token: 'DOT'
          },
          validatorEndpoints: [
            'wss://rpc.polkadot.io'
          ],
          lastUpdated: Date.now()
        }
      ],
      encryption: {
        algorithm: 'AES-256-GCM',
        kdf: 'PBKDF2',
        keyLength: 32,
        saltLength: 16,
        iterations: 100000
      },
      signature: {
        algorithm: 'Ed25519',
        hash: 'SHA-256',
        keyStrength: 256
      },
      messageQueue: {
        maxSize: 50000,
        batchSize: 500,
        flushInterval: 3000,
        retryPolicy: {
          maxRetries: 5,
          backoffMultiplier: 2,
          maxBackoff: 60000
        }
      },
      monitoring: {
        enableMetrics: true,
        metricsInterval: 30000,
        alertThresholds: {
          latency: 15000,
          errorRate: 3,
          queueSize: 5000
        }
      },
      security: {
        enableMessageSigning: true,
        enableMessageEncryption: true,
        keyRotationInterval: 86400000, // 24小时
        enableAudit: true
      }
    };
  }

  /**
   * 关闭XCM协议
   */
  async shutdown(): Promise<void> {
    if (this.xcmProtocol) {
      await this.xcmProtocol.shutdown();
      this.logger.info('XCM协议已关闭');
    }
  }
}

/**
 * 运行完整示例
 */
export async function runFullExample(): Promise<void> {
  const example = new XCMIntegrationExample();
  
  try {
    // 初始化
    await example.initialize();
    
    // 运行各种演示
    await example.demonstrateCrossChainPayment();
    await example.demonstrateMessageProcessing();
    await example.demonstrateRouteManagement();
    await example.demonstrateKeyManagement();
    await example.demonstrateMonitoring();
    
  } catch (error) {
    logger.error('示例运行失败', { error: error.message });
  } finally {
    // 清理资源
    await example.shutdown();
  }
}

/**
 * 简单的跨链支付示例
 */
export async function simpleCrossChainPaymentExample(): Promise<void> {
  const example = new XCMIntegrationExample();
  
  try {
    await example.initialize();
    await example.demonstrateCrossChainPayment();
  } catch (error) {
    logger.error('简单跨链支付示例失败', { error: error.message });
  } finally {
    await example.shutdown();
  }
}

// 如果直接运行此文件，执行完整示例
if (require.main === module) {
  runFullExample().catch(error => {
    logger.error('示例执行失败', { error: error.message });
    process.exit(1);
  });
}
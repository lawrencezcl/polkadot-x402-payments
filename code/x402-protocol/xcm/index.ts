/**
 * XCM跨链消息协议主入口
 * 整合所有XCM组件，提供统一的API接口
 */

import {
  XCMCoordinatorConfig,
  XCMEncryptionConfig,
  XCMSignatureConfig,
  XCMRouteConfig,
  XCMMessage,
  X402PaymentRequest,
  XCMPaymentSession,
  XCMMessageType,
  ChainType,
  XCMStatistics
} from './types';

import { XCMMessageHandler } from './core/message-handler';
import { XCMMessageRouter } from './router/message-router';
import { XCMSecurityManager } from './security/security-manager';
import { XCMTrackingManager } from './tracking/tracking-manager';
import { XCMPaymentCoordinator } from './coordinator/payment-coordinator';
import { XCMUtils } from './utils/xcm-utils';
import { Logger } from '../utils/logger';

export {
  // 类型导出
  XCMMessage,
  XCMCoordinatorConfig,
  XCMEncryptionConfig,
  XCMSignatureConfig,
  XCMRouteConfig,
  XCMMessageType,
  ChainType,
  XCMPaymentSession,
  XCMStatistics,
  
  // 类导出
  XCMMessageHandler,
  XCMMessageRouter,
  XCMSecurityManager,
  XCMTrackingManager,
  XCMPaymentCoordinator,
  XCMUtils
};

export class XCMProtocol {
  private logger: Logger;
  private config: XCMCoordinatorConfig;
  private coordinator: XCMPaymentCoordinator;
  private messageHandler: XCMMessageHandler;
  private messageRouter: XCMMessageRouter;
  private securityManager: XCMSecurityManager;
  private trackingManager: XCMTrackingManager;
  private initialized: boolean = false;

  constructor(config: XCMCoordinatorConfig) {
    this.logger = new Logger('XCMProtocol');
    this.config = config;

    // 初始化组件
    this.messageHandler = new XCMMessageHandler();
    this.messageRouter = new XCMMessageRouter();
    this.securityManager = new XCMSecurityManager(
      config.encryption,
      config.signature
    );
    this.trackingManager = new XCMTrackingManager();
    this.coordinator = new XCMPaymentCoordinator(config);

    this.setupEventHandlers();
  }

  /**
   * 初始化XCM协议
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      this.logger.warn('XCM协议已经初始化');
      return;
    }

    try {
      this.logger.info('开始初始化XCM跨链消息协议', {
        coordinatorId: this.config.coordinatorId,
        supportedChains: this.config.supportedChains
      });

      // 初始化协调器
      await this.coordinator.initialize();

      // 添加路由配置
      for (const route of this.config.routes) {
        await this.messageRouter.addRoute(route);
      }

      this.initialized = true;
      this.logger.info('XCM跨链消息协议初始化完成');
    } catch (error) {
      this.logger.error('XCM协议初始化失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 创建跨链支付会话
   */
  async createCrossChainPayment(
    paymentRequest: X402PaymentRequest,
    destinationChain: {
      chainId: string;
      chainType: ChainType;
      endpoint: string;
      accountId: string;
    }
  ): Promise<XCMPaymentSession> {
    this.ensureInitialized();

    try {
      this.logger.info('创建跨链支付会话', {
        amount: paymentRequest.amount,
        asset: paymentRequest.asset,
        sourceNetwork: paymentRequest.network,
        destinationChain: destinationChain.chainId
      });

      const session = await this.coordinator.initiateCrossChainPayment(
        paymentRequest,
        destinationChain
      );

      this.logger.info('跨链支付会话创建成功', {
        sessionId: session.sessionId
      });

      return session;
    } catch (error) {
      this.logger.error('创建跨链支付会话失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 处理跨链消息
   */
  async processMessage(messageData: string | Buffer): Promise<XCMMessage> {
    this.ensureInitialized();

    try {
      // 解析消息
      const message = await this.messageHandler.parseMessage(messageData);

      // 验证消息
      const validation = await this.messageHandler.validateMessageStructure(message);
      if (!validation.valid) {
        throw new Error(`消息验证失败: ${validation.errors.join(', ')}`);
      }

      // 根据消息类型处理
      switch (message.type) {
        case XCMMessageType.PAYMENT_REQUEST:
          return await this.handlePaymentRequest(message);
        
        case XCMMessageType.PAYMENT_RESPONSE:
          return await this.handlePaymentResponse(message);
        
        case XCMMessageType.PAYMENT_SETTLEMENT:
          return await this.handlePaymentSettlement(message);
        
        case XCMMessageType.PAYMENT_CONFIRMATION:
          return await this.handlePaymentConfirmation(message);
        
        case XCMMessageType.ERROR_NOTIFICATION:
          return await this.handleErrorNotification(message);
        
        case XCMMessageType.HEARTBEAT:
          return await this.handleHeartbeat(message);
        
        default:
          throw new Error(`不支持的消息类型: ${message.type}`);
      }
    } catch (error) {
      this.logger.error('处理跨链消息失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 发送跨链消息
   */
  async sendMessage(
    message: XCMMessage,
    encrypt: boolean = true,
    sign: boolean = true
  ): Promise<string> {
    this.ensureInitialized();

    try {
      let processedMessage = message;

      // 签名消息
      if (sign) {
        const keyPair = await this.securityManager.generateKeyPair();
        const { signedMessage } = await this.securityManager.signMessage(
          message,
          keyPair.privateKey,
          keyPair.keyId
        );
        processedMessage = JSON.parse(signedMessage);
      }

      // 加密消息
      if (encrypt) {
        const keyPair = await this.securityManager.generateKeyPair();
        const { encryptedMessage } = await this.securityManager.encryptMessage(
          processedMessage,
          keyPair.publicKey,
          keyPair.privateKey
        );
        processedMessage = JSON.parse(encryptedMessage);
      }

      // 路由消息
      const tracking = await this.messageRouter.routeMessage(processedMessage);

      // 序列化消息
      const serializedMessage = await this.messageHandler.serializeMessage(processedMessage);

      this.logger.info('跨链消息发送成功', {
        messageId: message.id,
        trackingId: tracking.messageId
      });

      return serializedMessage;
    } catch (error) {
      this.logger.error('发送跨链消息失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 获取消息跟踪状态
   */
  getMessageTracking(messageId: string) {
    this.ensureInitialized();
    return this.trackingManager.getTracking(messageId);
  }

  /**
   * 获取支付会话状态
   */
  getPaymentSession(sessionId: string) {
    this.ensureInitialized();
    return this.coordinator.getPaymentSession(sessionId);
  }

  /**
   * 获取所有活跃会话
   */
  getActiveSessions() {
    this.ensureInitialized();
    return this.coordinator.getActivePaymentSessions();
  }

  /**
   * 获取统计信息
   */
  getStatistics(): XCMStatistics {
    this.ensureInitialized();
    return this.trackingManager.getStatistics();
  }

  /**
   * 获取协调器统计信息
   */
  getCoordinatorStatistics() {
    this.ensureInitialized();
    return this.coordinator.getCoordinatorStatistics();
  }

  /**
   * 添加路由配置
   */
  async addRoute(config: XCMRouteConfig): Promise<void> {
    this.ensureInitialized();

    // 验证路由配置
    const validation = XCMUtils.validateRouteConfig(config);
    if (!validation.valid) {
      throw new Error(`路由配置无效: ${validation.errors.join(', ')}`);
    }

    await this.messageRouter.addRoute(config);
    this.logger.info('路由配置已添加', { routeId: config.routeId });
  }

  /**
   * 移除路由配置
   */
  async removeRoute(routeId: string): Promise<void> {
    this.ensureInitialized();
    await this.messageRouter.removeRoute(routeId);
    this.logger.info('路由配置已移除', { routeId });
  }

  /**
   * 生成密钥对
   */
  async generateKeyPair(): Promise<{ publicKey: string; privateKey: string; keyId: string }> {
    this.ensureInitialized();
    return this.securityManager.generateKeyPair();
  }

  /**
   * 导入密钥
   */
  async importKey(
    keyId: string,
    publicKey: string,
    encryptedPrivateKey: string,
    type: 'signature' | 'encryption' = 'signature'
  ): Promise<void> {
    this.ensureInitialized();
    await this.securityManager.importKey(keyId, publicKey, encryptedPrivateKey, type);
    this.logger.info('密钥已导入', { keyId, type });
  }

  /**
   * 清理过期数据
   */
  async cleanup(): Promise<{
    cleanedTracking: number;
    cleanedSessions: number;
  }> {
    this.ensureInitialized();

    const cleanedTracking = await this.trackingManager.cleanupExpiredData();
    const cleanedSessions = await this.coordinator.cleanupExpiredSessions();

    this.logger.info('数据清理完成', {
      cleanedTracking,
      cleanedSessions
    });

    return {
      cleanedTracking,
      cleanedSessions
    };
  }

  /**
   * 关闭XCM协议
   */
  async shutdown(): Promise<void> {
    if (!this.initialized) {
      return;
    }

    this.logger.info('开始关闭XCM跨链消息协议');

    // 关闭协调器
    await this.coordinator.shutdown();

    // 清理资源
    this.messageRouter.cleanup();
    this.trackingManager.destroy();
    this.securityManager.destroy();

    this.initialized = false;
    this.logger.info('XCM跨链消息协议已关闭');
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    // 协调器事件
    this.coordinator.on('paymentInitiated', (session) => {
      this.logger.info('支付会话已启动', { sessionId: session.sessionId });
    });

    this.coordinator.on('paymentCompleted', (session, response) => {
      this.logger.info('支付会话已完成', {
        sessionId: session.sessionId,
        status: response.status
      });
    });

    this.coordinator.on('paymentFailed', (session, error) => {
      this.logger.warn('支付会话失败', {
        sessionId: session.sessionId,
        error: error.message
      });
    });

    // 路由器事件
    this.messageRouter.on('trackingUpdated', (tracking) => {
      this.logger.debug('跟踪状态已更新', {
        messageId: tracking.messageId,
        status: tracking.status
      });
    });

    // 跟踪管理器事件
    this.trackingManager.on('trackingCompleted', (tracking) => {
      this.logger.info('消息跟踪完成', {
        messageId: tracking.messageId,
        status: tracking.status
      });
    });

    this.trackingManager.on('alert', (alert) => {
      this.logger.warn('系统警告', alert);
    });
  }

  /**
   * 处理支付请求消息
   */
  private async handlePaymentRequest(message: XCMMessage): Promise<XCMMessage> {
    this.logger.info('处理支付请求消息', { messageId: message.id });
    
    // 这里应该实现实际的支付请求处理逻辑
    // 例如：验证支付请求、创建支付会话、返回响应等
    
    return message;
  }

  /**
   * 处理支付响应消息
   */
  private async handlePaymentResponse(message: XCMMessage): Promise<XCMMessage> {
    this.logger.info('处理支付响应消息', { messageId: message.id });
    
    // 这里应该实现实际的支付响应处理逻辑
    // 例如：更新支付状态、触发后续处理等
    
    return message;
  }

  /**
   * 处理支付结算消息
   */
  private async handlePaymentSettlement(message: XCMMessage): Promise<XCMMessage> {
    this.logger.info('处理支付结算消息', { messageId: message.id });
    
    // 这里应该实现实际的支付结算处理逻辑
    // 例如：验证结算信息、更新账户余额等
    
    return message;
  }

  /**
   * 处理支付确认消息
   */
  private async handlePaymentConfirmation(message: XCMMessage): Promise<XCMMessage> {
    this.logger.info('处理支付确认消息', { messageId: message.id });
    
    // 这里应该实现实际的支付确认处理逻辑
    // 例如：确认交易完成、通知相关方等
    
    return message;
  }

  /**
   * 处理错误通知消息
   */
  private async handleErrorNotification(message: XCMMessage): Promise<XCMMessage> {
    this.logger.warn('处理错误通知消息', { messageId: message.id });
    
    // 这里应该实现实际的错误处理逻辑
    // 例如：记录错误信息、触发告警等
    
    return message;
  }

  /**
   * 处理心跳消息
   */
  private async handleHeartbeat(message: XCMMessage): Promise<XCMMessage> {
    this.logger.debug('处理心跳消息', { messageId: message.id });
    
    // 心跳消息通常只需要确认收到即可
    return message;
  }

  /**
   * 确保已初始化
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('XCM协议尚未初始化，请先调用initialize()方法');
    }
  }
}

/**
 * 创建默认配置
 */
export function createDefaultConfig(): XCMCoordinatorConfig {
  return {
    coordinatorId: `coordinator_${Date.now()}`,
    supportedChains: [],
    routes: [],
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
      maxSize: 10000,
      batchSize: 100,
      flushInterval: 5000,
      retryPolicy: {
        maxRetries: 3,
        backoffMultiplier: 2,
        maxBackoff: 30000
      }
    },
    monitoring: {
      enableMetrics: true,
      metricsInterval: 30000,
      alertThresholds: {
        latency: 10000,
        errorRate: 5,
        queueSize: 1000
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
 * 创建测试配置
 */
export function createTestConfig(): XCMCoordinatorConfig {
  const config = createDefaultConfig();
  
  // 添加测试路由
  config.routes.push({
    routeId: 'test_route_1',
    sourceChainId: 'ethereum',
    destinationChainId: 'polkadot',
    status: 'active',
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
  });

  config.supportedChains = ['ethereum', 'polkadot', 'kusama'];

  return config;
}
/**
 * XCM跨链支付协调器
 * 协调跨链支付流程，整合所有XCM组件
 */

import {
  XCMMessage,
  XCMMessageType,
  XCMRouteConfig,
  XCMPaymentSession,
  XCMCoordinatorConfig,
  X402PaymentRequest,
  X402PaymentResponse,
  XCMSettlement,
  XCMError,
  ChainType
} from '../types';
import { XCMMessageHandler } from '../core/message-handler';
import { XCMMessageRouter } from '../router/message-router';
import { XCMSecurityManager } from '../security/security-manager';
import { XCMTrackingManager } from '../tracking/tracking-manager';
import { Logger } from '../../utils/logger';
import { EventEmitter } from 'events';

export class XCMPaymentCoordinator extends EventEmitter {
  private logger: Logger;
  private config: XCMCoordinatorConfig;
  private messageHandler: XCMMessageHandler;
  private messageRouter: XCMMessageRouter;
  private securityManager: XCMSecurityManager;
  private trackingManager: XCMTrackingManager;
  private paymentSessions: Map<string, XCMPaymentSession>;
  private activeConnections: Map<string, any>;

  constructor(config: XCMCoordinatorConfig) {
    super();
    this.logger = new Logger('XCMPaymentCoordinator');
    this.config = config;
    this.paymentSessions = new Map();
    this.activeConnections = new Map();

    // 初始化组件
    this.messageHandler = new XCMMessageHandler();
    this.messageRouter = new XCMMessageRouter();
    this.securityManager = new XCMSecurityManager(
      config.encryption,
      config.signature
    );
    this.trackingManager = new XCMTrackingManager();

    this.setupEventListeners();
  }

  /**
   * 初始化协调器
   */
  async initialize(): Promise<void> {
    try {
      this.logger.info('开始初始化XCM跨链支付协调器', {
        coordinatorId: this.config.coordinatorId,
        supportedChains: this.config.supportedChains.length
      });

      // 初始化路由配置
      for (const route of this.config.routes) {
        await this.messageRouter.addRoute(route);
      }

      // 生成或导入密钥
      await this.initializeKeys();

      // 启动监控
      if (this.config.monitoring.enableMetrics) {
        this.startMonitoring();
      }

      // 启动消息处理器
      this.startMessageProcessor();

      this.logger.info('XCM跨链支付协调器初始化完成');
      this.emit('initialized');
    } catch (error) {
      this.logger.error('协调器初始化失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 启动跨链支付
   */
  async initiateCrossChainPayment(
    paymentRequest: X402PaymentRequest,
    destinationChainInfo: {
      chainId: string;
      chainType: ChainType;
      endpoint: string;
      accountId: string;
    }
  ): Promise<XCMPaymentSession> {
    const sessionId = this.generateSessionId();

    try {
      this.logger.info('启动跨链支付', {
        sessionId,
        amount: paymentRequest.amount,
        asset: paymentRequest.asset,
        sourceChain: paymentRequest.network,
        destinationChain: destinationChainInfo.chainId
      });

      // 创建支付会话
      const session: XCMPaymentSession = {
        sessionId,
        originalPayment: paymentRequest,
        sourceChain: {
          chainId: paymentRequest.network,
          chainType: this.getChainType(paymentRequest.network),
          endpoint: await this.getChainEndpoint(paymentRequest.network),
          accountId: paymentRequest.payer
        },
        destinationChain: destinationChainInfo,
        messages: [],
        status: 'pending',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        expiresAt: Date.now() + 10 * 60 * 1000 // 10分钟超时
      };

      this.paymentSessions.set(sessionId, session);

      // 创建跨链消息
      const xcmMessage = await this.createCrossChainMessage(
        session,
        XCMMessageType.PAYMENT_REQUEST
      );

      // 签名和加密消息
      const signedMessage = await this.signAndEncryptMessage(xcmMessage);

      // 路由消息
      const tracking = await this.messageRouter.routeMessage(signedMessage);

      // 开始跟踪
      await this.trackingManager.startTracking(signedMessage, 
        await this.messageRouter.getBestRoute(
          session.sourceChain.chainId,
          session.destinationChain.chainId,
          XCMMessageType.PAYMENT_REQUEST
        )!
      );

      session.messages.push(signedMessage);
      session.status = 'processing';
      session.updatedAt = Date.now();

      this.logger.info('跨链支付已启动', {
        sessionId,
        messageId: xcmMessage.id,
        trackingId: tracking.messageId
      });

      this.emit('paymentInitiated', session);
      return session;
    } catch (error) {
      this.logger.error('跨链支付启动失败', { error: error.message, sessionId });
      await this.handlePaymentError(sessionId, error.message);
      throw error;
    }
  }

  /**
   * 处理跨链支付响应
   */
  async handleCrossChainResponse(
    responseMessage: XCMMessage
  ): Promise<X402PaymentResponse> {
    try {
      // 解密和验证消息
      const decryptedMessage = await this.decryptAndVerifyMessage(responseMessage);
      
      // 获取对应的支付会话
      const session = this.findSessionByMessageId(decryptedMessage.id);
      if (!session) {
        throw new Error(`未找到对应的支付会话: ${decryptedMessage.id}`);
      }

      // 验证响应内容
      const response = decryptedMessage.payload as X402PaymentResponse;
      
      if (response.status === 'confirmed') {
        session.status = 'completed';
        session.settlement = await this.createSettlement(session, response);
        
        this.logger.info('跨链支付完成', {
          sessionId: session.sessionId,
          transactionHash: response.transactionHash
        });
      } else if (response.status === 'failed') {
        session.status = 'failed';
        session.error = {
          code: 'PAYMENT_FAILED',
          message: response.error || '支付失败',
          relatedMessageId: decryptedMessage.id
        };
        
        this.logger.warn('跨链支付失败', {
          sessionId: session.sessionId,
          error: response.error
        });
      }

      session.updatedAt = Date.now();
      session.messages.push(decryptedMessage);

      // 更新跟踪状态
      await this.trackingManager.updateTrackingStatus(
        decryptedMessage.id,
        response.status === 'confirmed' ? 'executed' : 'failed',
        response.status === 'confirmed' ? '支付确认' : `支付失败: ${response.error}`
      );

      this.emit('paymentCompleted', session, response);
      return response;
    } catch (error) {
      this.logger.error('处理跨链支付响应失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 确认跨链支付
   */
  async confirmCrossChainPayment(
    sessionId: string,
    confirmationData: {
      transactionHash: string;
      blockNumber: number;
      confirmations: number;
    }
  ): Promise<void> {
    const session = this.paymentSessions.get(sessionId);
    if (!session) {
      throw new Error(`未找到支付会话: ${sessionId}`);
    }

    try {
      // 创建确认消息
      const confirmationMessage = await this.messageHandler.createMessage(
        XCMMessageType.PAYMENT_CONFIRMATION,
        session.destinationChain,
        session.sourceChain,
        {
          sessionId,
          transactionHash: confirmationData.transactionHash,
          blockNumber: confirmationData.blockNumber,
          confirmations: confirmationData.confirmations,
          timestamp: Date.now()
        }
      );

      // 签名和加密
      const signedMessage = await this.signAndEncryptMessage(confirmationMessage);

      // 路由确认消息
      await this.messageRouter.routeMessage(signedMessage);

      this.logger.info('跨链支付确认已发送', {
        sessionId,
        transactionHash: confirmationData.transactionHash
      });

      this.emit('paymentConfirmed', session, confirmationData);
    } catch (error) {
      this.logger.error('发送支付确认失败', { error: error.message, sessionId });
      throw error;
    }
  }

  /**
   * 获取支付会话状态
   */
  getPaymentSession(sessionId: string): XCMPaymentSession | undefined {
    return this.paymentSessions.get(sessionId);
  }

  /**
   * 获取所有支付会话
   */
  getAllPaymentSessions(): XCMPaymentSession[] {
    return Array.from(this.paymentSessions.values());
  }

  /**
   * 获取活跃支付会话
   */
  getActivePaymentSessions(): XCMPaymentSession[] {
    return Array.from(this.paymentSessions.values()).filter(
      session => ['pending', 'processing'].includes(session.status)
    );
  }

  /**
   * 取消支付会话
   */
  async cancelPaymentSession(sessionId: string, reason?: string): Promise<void> {
    const session = this.paymentSessions.get(sessionId);
    if (!session) {
      throw new Error(`未找到支付会话: ${sessionId}`);
    }

    session.status = 'failed';
    session.error = {
      code: 'PAYMENT_CANCELLED',
      message: reason || '支付已取消',
      relatedMessageId: session.messages[0]?.id
    };
    session.updatedAt = Date.now();

    // 发送取消通知
    if (session.messages.length > 0) {
      const cancelMessage = await this.messageHandler.createMessage(
        XCMMessageType.ERROR_NOTIFICATION,
        session.sourceChain,
        session.destinationChain,
        {
          sessionId,
          error: session.error,
          timestamp: Date.now()
        }
      );

      await this.signAndEncryptMessage(cancelMessage);
      await this.messageRouter.routeMessage(cancelMessage);
    }

    this.logger.info('支付会话已取消', { sessionId, reason });
    this.emit('paymentCancelled', session);
  }

  /**
   * 清理过期会话
   */
  async cleanupExpiredSessions(): Promise<number> {
    const now = Date.now();
    let cleaned = 0;

    for (const [sessionId, session] of this.paymentSessions.entries()) {
      if (now > session.expiresAt && ['pending', 'processing'].includes(session.status)) {
        await this.cancelPaymentSession(sessionId, '会话已过期');
        cleaned++;
      }
    }

    if (cleaned > 0) {
      this.logger.info('过期会话清理完成', { cleaned });
    }

    return cleaned;
  }

  /**
   * 获取协调器统计信息
   */
  getCoordinatorStatistics(): {
    sessions: {
      total: number;
      active: number;
      completed: number;
      failed: number;
    };
    messages: {
      sent: number;
      received: number;
      failed: number;
    };
    performance: {
      averageSessionTime: number;
      successRate: number;
      throughput: number;
    };
  } {
    const sessions = Array.from(this.paymentSessions.values());
    const activeSessions = sessions.filter(s => ['pending', 'processing'].includes(s.status));
    const completedSessions = sessions.filter(s => s.status === 'completed');
    const failedSessions = sessions.filter(s => s.status === 'failed');

    const trackingStats = this.trackingManager.getStatistics();

    return {
      sessions: {
        total: sessions.length,
        active: activeSessions.length,
        completed: completedSessions.length,
        failed: failedSessions.length
      },
      messages: {
        sent: trackingStats.messages.totalSent,
        received: trackingStats.messages.totalReceived,
        failed: trackingStats.messages.totalFailed
      },
      performance: {
        averageSessionTime: this.calculateAverageSessionTime(completedSessions),
        successRate: sessions.length > 0 ? (completedSessions.length / sessions.length) * 100 : 0,
        throughput: this.calculateThroughput(sessions)
      }
    };
  }

  /**
   * 关闭协调器
   */
  async shutdown(): Promise<void> {
    this.logger.info('开始关闭XCM跨链支付协调器');

    // 取消所有活跃会话
    for (const session of this.getActivePaymentSessions()) {
      await this.cancelPaymentSession(session.sessionId, '协调器关闭');
    }

    // 清理资源
    this.paymentSessions.clear();
    this.activeConnections.clear();

    // 销毁组件
    this.messageRouter.cleanup();
    this.trackingManager.destroy();
    this.securityManager.destroy();

    this.logger.info('XCM跨链支付协调器已关闭');
    this.emit('shutdown');
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    // 消息路由事件
    this.messageRouter.on('trackingUpdated', (tracking) => {
      this.emit('messageTrackingUpdated', tracking);
    });

    // 跟踪事件
    this.trackingManager.on('trackingCompleted', (tracking) => {
      this.emit('messageTrackingCompleted', tracking);
    });

    this.trackingManager.on('timelineEventAdded', (data) => {
      this.emit('timelineEventAdded', data);
    });
  }

  /**
   * 创建跨链消息
   */
  private async createCrossChainMessage(
    session: XCMPaymentSession,
    type: XCMMessageType
  ): Promise<XCMMessage> {
    return this.messageHandler.createMessage(
      type,
      session.sourceChain,
      session.destinationChain,
      {
        sessionId: session.sessionId,
        payment: session.originalPayment,
        timestamp: Date.now()
      },
      {
        requireDelivery: true,
        requireExecution: true,
        async: false
      }
    );
  }

  /**
   * 签名和加密消息
   */
  private async signAndEncryptMessage(message: XCMMessage): Promise<XCMMessage> {
    // 获取密钥
    const keyPair = await this.securityManager.generateKeyPair();
    
    // 签名消息
    const { signedMessage } = await this.securityManager.signMessage(
      message,
      keyPair.privateKey,
      keyPair.keyId
    );

    // 解析签名后的消息
    return JSON.parse(signedMessage);
  }

  /**
   * 解密和验证消息
   */
  private async decryptAndVerifyMessage(message: XCMMessage): Promise<XCMMessage> {
    try {
      let processedMessage = message;

      // 检查消息是否加密
      if (processedMessage.payload.encrypted) {
        // 解密消息（这里需要实际的加密密钥）
        const decryptedMessage = await this.securityManager.decryptMessage(
          JSON.stringify(processedMessage),
          'encrypted_session_key', // 实际应该从安全存储获取
          'private_key' // 实际应该从安全存储获取
        );
        processedMessage = decryptedMessage;
      }

      // 检查消息是否签名
      if (processedMessage.payload.signature) {
        // 验证消息签名
        const validation = await this.securityManager.verifyMessageSignature(
          JSON.stringify(processedMessage),
          'public_key' // 实际应该从发送方获取
        );

        if (!validation.valid) {
          throw new Error(`消息签名验证失败: ${validation.errors.join(', ')}`);
        }

        this.logger.info('消息签名验证成功', {
          messageId: processedMessage.id,
          verificationTime: validation.metrics?.verificationTime
        });
      }

      return processedMessage;
    } catch (error) {
      this.logger.error('消息解密验证失败', { error: error.message, messageId: message.id });
      throw new Error(`消息解密验证失败: ${error.message}`);
    }
  }

  /**
   * 创建结算信息
   */
  private async createSettlement(
    session: XCMPaymentSession,
    response: X402PaymentResponse
  ): Promise<XCMSettlement> {
    return {
      settlementId: this.generateSettlementId(),
      originalMessageId: session.messages[0]?.id || '',
      status: 'confirmed',
      sourceTransaction: {
        hash: response.transactionHash || '',
        blockNumber: 0,
        timestamp: Date.now()
      },
      destinationTransaction: {
        hash: response.transactionHash || '',
        blockNumber: 0,
        timestamp: Date.now()
      },
      details: {
        amount: session.originalPayment.amount,
        asset: session.originalPayment.asset,
        sourceNetwork: session.sourceChain.chainId,
        destinationNetwork: session.destinationChain.chainId,
        fee: '0',
        feeAsset: session.originalPayment.asset
      }
    };
  }

  /**
   * 处理支付错误
   */
  private async handlePaymentError(sessionId: string, errorMessage: string): Promise<void> {
    const session = this.paymentSessions.get(sessionId);
    if (session) {
      session.status = 'failed';
      session.error = {
        code: 'COORDINATOR_ERROR',
        message: errorMessage,
        timestamp: Date.now()
      };
      session.updatedAt = Date.now();
    }
  }

  /**
   * 根据消息ID查找会话
   */
  private findSessionByMessageId(messageId: string): XCMPaymentSession | undefined {
    return Array.from(this.paymentSessions.values()).find(session =>
      session.messages.some(msg => msg.id === messageId)
    );
  }

  /**
   * 初始化密钥
   */
  private async initializeKeys(): Promise<void> {
    try {
      // 生成密钥对
      await this.securityManager.generateKeyPair();
      this.logger.info('密钥初始化完成');
    } catch (error) {
      this.logger.error('密钥初始化失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 启动监控
   */
  private startMonitoring(): void {
    const interval = setInterval(() => {
      const stats = this.getCoordinatorStatistics();
      
      // 检查阈值
      if (stats.sessions.active > this.config.monitoring.alertThresholds.queueSize) {
        this.emit('alert', {
          type: 'HIGH_QUEUE_SIZE',
          message: `活跃会话数超过阈值: ${stats.sessions.active}`,
          timestamp: Date.now()
        });
      }

      if (stats.performance.successRate < this.config.monitoring.alertThresholds.errorRate) {
        this.emit('alert', {
          type: 'LOW_SUCCESS_RATE',
          message: `成功率低于阈值: ${stats.performance.successRate}%`,
          timestamp: Date.now()
        });
      }
    }, this.config.monitoring.metricsInterval);

    this.activeConnections.set('monitoring', interval);
  }

  /**
   * 启动消息处理器
   */
  private startMessageProcessor(): void {
    const interval = setInterval(() => {
      // 清理过期会话
      this.cleanupExpiredSessions().catch(error => {
        this.logger.error('清理过期会话失败', { error: error.message });
      });

      // 清理缓存
      this.messageHandler.cleanupCache();
    }, 60000); // 每分钟执行一次

    this.activeConnections.set('messageProcessor', interval);
  }

  /**
   * 获取链类型
   */
  private getChainType(chainId: string): ChainType {
    // 简化实现，实际应该根据链ID判断
    if (chainId.startsWith('0x')) {
      return ChainType.EVM;
    } else if (chainId.includes('parachain')) {
      return ChainType.PARACHAIN;
    } else {
      return ChainType.RELAYCHAIN;
    }
  }

  /**
   * 获取链端点
   */
  private async getChainEndpoint(chainId: string): Promise<string> {
    // 简化实现，实际应该从配置或服务发现获取
    return `https://${chainId}.rpc.example.com`;
  }

  /**
   * 生成会话ID
   */
  private generateSessionId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 15);
    return `session_${timestamp}_${random}`;
  }

  /**
   * 生成结算ID
   */
  private generateSettlementId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 15);
    return `settlement_${timestamp}_${random}`;
  }

  /**
   * 计算平均会话时间
   */
  private calculateAverageSessionTime(sessions: XCMPaymentSession[]): number {
    if (sessions.length === 0) return 0;
    
    const totalTime = sessions.reduce((sum, session) => {
      return sum + (session.updatedAt - session.createdAt);
    }, 0);
    
    return totalTime / sessions.length;
  }

  /**
   * 计算吞吐量
   */
  private calculateThroughput(sessions: XCMPaymentSession[]): number {
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;
    
    const recentSessions = sessions.filter(session => 
      session.createdAt > oneHourAgo && session.status === 'completed'
    );
    
    return recentSessions.length;
  }
}
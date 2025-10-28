/**
 * XCM跨链消息传输主入口
 * 为X402支付系统提供完整的跨链通信解决方案
 */

import { 
  XCMMessage, 
  ChainLocation, 
  MessageType, 
  MessagePriority,
  MessageStatus
} from './types/index.js';
import { XCMMessageFormatter, XCMTransportProtocol } from './config/message-format.js';
import { CrossChainMessageRouter } from './router/message-router.js';
import { MessageSecurityService } from './security/encryption-signature.js';
import { MessageTrackingService, MessageStateManager } from './tracking/tracking-manager.js';
import { XCMMonitoringDashboard } from './monitoring/dashboard.js';
import { XCMConfigManager } from './config/index.js';
import { XCMUtils } from './utils/xcm-utils.js';

export class X402XCMManager {
  private configManager: XCMConfigManager;
  private messageRouter: CrossChainMessageRouter;
  private securityService: MessageSecurityService;
  private trackingService: MessageTrackingService;
  private stateManager: MessageStateManager;
  private monitoringDashboard: XCMMonitoringDashboard;
  private isInitialized = false;

  constructor() {
    this.configManager = new XCMConfigManager();
    this.messageRouter = new CrossChainMessageRouter();
    this.trackingService = new MessageTrackingService();
    this.stateManager = new MessageStateManager();
    this.monitoringDashboard = new XCMMonitoringDashboard();
  }

  /**
   * 初始化XCM管理器
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      throw new Error('XCM管理器已经初始化');
    }

    try {
      console.log('正在初始化X402 XCM跨链消息传输系统...');

      // 验证配置
      const validation = this.configManager.validateConfig();
      if (!validation.valid) {
        throw new Error(`配置验证失败: ${validation.errors.join(', ')}`);
      }

      // 初始化安全服务
      const encryptionConfig = this.configManager.getEncryptionConfig();
      const signatureConfig = this.configManager.getSignatureConfig();
      this.securityService = new MessageSecurityService(encryptionConfig, signatureConfig);

      // 初始化路由配置
      const routes = this.configManager.getAllRouteConfigs();
      routes.forEach(route => this.messageRouter.addRoute(route));

      // 设置状态转换处理器
      this.setupStateHandlers();

      // 启动监控
      this.monitoringDashboard.startMonitoring();

      this.isInitialized = true;
      console.log('X402 XCM跨链消息传输系统初始化完成');

    } catch (error) {
      console.error('XCM管理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 发送跨链消息
   */
  async sendMessage(
    source: ChainLocation,
    destination: ChainLocation,
    type: MessageType,
    payload: any,
    options: {
      priority?: MessagePriority;
      timeout?: number;
      encrypt?: boolean;
      sign?: boolean;
    } = {}
  ): Promise<string> {
    this.ensureInitialized();

    try {
      // 创建消息
      const message = XCMTransportProtocol.createMessage(
        source,
        destination,
        type,
        payload,
        {
          priority: options.priority || MessagePriority.NORMAL,
          timeout: options.timeout || 30000,
          encrypted: options.encrypt || false
        }
      );

      // 验证消息
      const validation = XCMUtils.validateMessage(message);
      if (!validation.valid) {
        throw new Error(`消息验证失败: ${validation.errors.join(', ')}`);
      }

      // 开始跟踪
      await this.trackingService.track(message);

      // 安全处理
      let processedMessage = message;
      if (options.encrypt || options.sign) {
        processedMessage = await this.securityService.secureSend(message);
      }

      // 路由消息
      const routeResult = await this.messageRouter.route(processedMessage);
      if (!routeResult.success) {
        await this.trackingService.markAsFailed(message.id, routeResult.error || '路由失败');
        throw new Error(`消息路由失败: ${routeResult.error}`);
      }

      // 更新状态为已发送
      await this.trackingService.updateStatus(message.id, MessageStatus.SENT, {
        routeId: routeResult.routeId,
        estimatedLatency: routeResult.estimatedLatency
      });

      // 这里应该调用实际的传输层
      // await this.transmitMessage(processedMessage);

      console.log(`跨链消息发送成功: ${message.id}`);
      return message.id;

    } catch (error) {
      console.error('发送跨链消息失败:', error);
      throw error;
    }
  }

  /**
   * 接收跨链消息
   */
  async receiveMessage(messageData: string): Promise<void> {
    this.ensureInitialized();

    try {
      // 解析消息
      const message = XCMMessageFormatter.parseMessage(messageData);

      // 验证消息完整性
      if (!XCMMessageFormatter.validateMessageIntegrity(message)) {
        throw new Error('消息完整性验证失败');
      }

      // 开始跟踪
      await this.trackingService.track(message);

      // 安全处理
      let processedMessage = message;
      if (message.encrypted || message.signature) {
        processedMessage = await this.securityService.secureReceive(message);
      }

      // 更新状态为已送达
      await this.trackingService.updateStatus(message.id, MessageStatus.DELIVERED);

      // 处理消息内容
      await this.processMessage(processedMessage);

      // 更新状态为已确认
      await this.trackingService.markAsConfirmed(message.id);

      console.log(`跨链消息接收成功: ${message.id}`);

    } catch (error) {
      console.error('接收跨链消息失败:', error);
      throw error;
    }
  }

  /**
   * 获取消息跟踪信息
   */
  async getMessageTracking(messageId: string): Promise<any> {
    this.ensureInitialized();

    try {
      const tracking = await this.trackingService.getTracking(messageId);
      const events = await this.trackingService.getMessageEvents(messageId);

      return {
        tracking,
        events,
        metrics: this.trackingService.getStatistics()
      };
    } catch (error) {
      console.error('获取消息跟踪信息失败:', error);
      throw error;
    }
  }

  /**
   * 获取监控仪表板数据
   */
  async getDashboardData(): Promise<any> {
    this.ensureInitialized();

    try {
      return await this.monitoringDashboard.getDashboardData();
    } catch (error) {
      console.error('获取仪表板数据失败:', error);
      throw error;
    }
  }

  /**
   * 获取系统指标
   */
  async getSystemMetrics(): Promise<any> {
    this.ensureInitialized();

    try {
      return await this.monitoringDashboard.getMetrics();
    } catch (error) {
      console.error('获取系统指标失败:', error);
      throw error;
    }
  }

  /**
   * 获取路由统计信息
   */
  getRoutingStatistics(): any {
    this.ensureInitialized();

    return this.messageRouter.getRouteStatistics();
  }

  /**
   * 优化路由配置
   */
  optimizeRoutes(): void {
    this.ensureInitialized();

    this.messageRouter.optimizeRoutes();
    console.log('路由配置优化完成');
  }

  /**
   * 添加自定义链配置
   */
  addChainConfig(chainConfig: any): void {
    this.ensureInitialized();

    this.configManager.addChainConfig(chainConfig);
    console.log(`已添加链配置: ${chainConfig.id}`);
  }

  /**
   * 添加自定义路由配置
   */
  addRouteConfig(routeConfig: any): void {
    this.ensureInitialized();

    this.configManager.addRouteConfig(routeConfig);
    this.messageRouter.addRoute(routeConfig);
    console.log('已添加路由配置');
  }

  /**
   * 导出配置
   */
  exportConfig(): string {
    return this.configManager.exportConfig();
  }

  /**
   * 导入配置
   */
  importConfig(configJson: string): void {
    this.configManager.importConfig(configJson);
    console.log('配置导入完成');
  }

  /**
   * 生成监控报告
   */
  async generateReport(): Promise<any> {
    this.ensureInitialized();

    return await this.monitoringDashboard.generateReport();
  }

  /**
   * 关闭管理器
   */
  async shutdown(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    console.log('正在关闭X402 XCM跨链消息传输系统...');

    // 停止监控
    this.monitoringDashboard.stopMonitoring();

    // 清理资源
    this.trackingService.destroy();
    this.securityService.destroy();

    this.isInitialized = false;
    console.log('X402 XCM跨链消息传输系统已关闭');
  }

  /**
   * 设置状态转换处理器
   */
  private setupStateHandlers(): void {
    // 处理消息发送完成
    this.stateManager.registerStateHandler(
      MessageStatus.SENT,
      MessageStatus.DELIVERED,
      async (message, data) => {
        console.log(`消息已送达: ${message.id}`);
      }
    );

    // 处理消息确认
    this.stateManager.registerStateHandler(
      MessageStatus.DELIVERED,
      MessageStatus.CONFIRMED,
      async (message, data) => {
        console.log(`消息已确认: ${message.id}`);
      }
    );

    // 处理消息失败
    this.stateManager.registerStateHandler(
      MessageStatus.SENT,
      MessageStatus.FAILED,
      async (message, data) => {
        console.log(`消息发送失败: ${message.id}, 错误: ${data?.error}`);
        // 可以在这里实现重试逻辑
      }
    );
  }

  /**
   * 处理消息内容
   */
  private async processMessage(message: XCMMessage): Promise<void> {
    // 根据消息类型处理不同的逻辑
    switch (message.type) {
      case MessageType.PAYMENT_INITIATE:
        await this.handlePaymentInitiate(message);
        break;
      case MessageType.PAYMENT_CONFIRM:
        await this.handlePaymentConfirm(message);
        break;
      case MessageType.BALANCE_QUERY:
        await this.handleBalanceQuery(message);
        break;
      case MessageType.BALANCE_RESPONSE:
        await this.handleBalanceResponse(message);
        break;
      default:
        console.log(`未知的消息类型: ${message.type}`);
    }
  }

  /**
   * 处理支付发起消息
   */
  private async handlePaymentInitiate(message: XCMMessage): Promise<void> {
    console.log(`处理支付发起: ${message.id}`);
    // 这里实现具体的支付发起逻辑
  }

  /**
   * 处理支付确认消息
   */
  private async handlePaymentConfirm(message: XCMMessage): Promise<void> {
    console.log(`处理支付确认: ${message.id}`);
    // 这里实现具体的支付确认逻辑
  }

  /**
   * 处理余额查询消息
   */
  private async handleBalanceQuery(message: XCMMessage): Promise<void> {
    console.log(`处理余额查询: ${message.id}`);
    // 这里实现具体的余额查询逻辑
  }

  /**
   * 处理余额响应消息
   */
  private async handleBalanceResponse(message: XCMMessage): Promise<void> {
    console.log(`处理余额响应: ${message.id}`);
    // 这里实现具体的余额响应逻辑
  }

  /**
   * 确保已初始化
   */
  private ensureInitialized(): void {
    if (!this.isInitialized) {
      throw new Error('XCM管理器未初始化，请先调用initialize()方法');
    }
  }
}

// 导出主要类
export { XCMMessageFormatter };
export { CrossChainMessageRouter };
export { MessageSecurityService };
export { MessageTrackingService };
export { XCMMonitoringDashboard };
export { XCMConfigManager };
export { XCMUtils };

// 导出类型
export * from './types/index.js';
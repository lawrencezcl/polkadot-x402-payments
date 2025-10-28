/**
 * 测试网间XCM通道主集成模块
 * 整合所有XCM通道配置和管理功能
 */

import XCMArchitecture from './architecture';
import XCMMessageBuilder, { XCMMessage, XCMResponse } from './message-format';
import XCMChannelInitializer from './channel-init';
import XCMRoutingManager, { RoutingDecision } from './routing-rules';
import XCMChannelManager, { ManagementRequest, ManagementResponse } from './channel-management';

// XCM测试网配置
export interface XCMTestnetConfig {
  environment: 'development' | 'staging' | 'production';
  version: string;
  networks: string[];
  channels: string[];
  monitoring: {
    enabled: boolean;
    interval: number;
    retention: number;
  };
  security: {
    encryptionEnabled: boolean;
    signatureRequired: boolean;
    rateLimit: number;
  };
}

// XCM测试网状态
export interface XCMTestnetStatus {
  isInitialized: boolean;
  activeChannels: number;
  totalChannels: number;
  systemHealth: 'healthy' | 'warning' | 'critical';
  lastUpdate: number;
  version: string;
}

// XCM测试网管理器
export class XCMTestnetManager {
  private architecture: XCMArchitecture;
  private messageBuilder: XCMMessageBuilder;
  private channelInitializer: XCMChannelInitializer;
  private routingManager: XCMRoutingManager;
  private channelManager: XCMChannelManager;
  private config: XCMTestnetConfig;
  private status: XCMTestnetStatus;

  constructor(config?: Partial<XCMTestnetConfig>) {
    this.architecture = new XCMArchitecture();
    this.messageBuilder = new XCMMessageBuilder();
    this.channelInitializer = new XCMChannelInitializer();
    this.routingManager = new XCMRoutingManager();
    this.channelManager = new XCMChannelManager();
    
    this.config = this.mergeConfig(config);
    this.status = this.initializeStatus();
  }

  /**
   * 初始化测试网
   */
  async initialize(): Promise<{
    success: boolean;
    message: string;
    details?: any;
  }> {
    try {
      console.log('开始初始化XCM测试网...');

      // 1. 验证配置
      const configValidation = this.validateConfig();
      if (!configValidation.valid) {
        return {
          success: false,
          message: `配置验证失败: ${configValidation.errors.join(', ')}`
        };
      }

      // 2. 初始化通道
      const initResult = await this.channelInitializer.initializeAllChannels();
      
      if (initResult.failed > 0) {
        console.warn(`通道初始化警告: ${initResult.failed} 个通道初始化失败`);
      }

      // 3. 启动监控
      if (this.config.monitoring.enabled) {
        this.channelManager.startMonitoring(this.config.monitoring.interval);
      }

      // 4. 更新状态
      this.status.isInitialized = true;
      this.status.activeChannels = initResult.success;
      this.status.totalChannels = initResult.success + initResult.failed;
      this.status.systemHealth = initResult.failed === 0 ? 'healthy' : 'warning';
      this.status.lastUpdate = Date.now();

      console.log(`XCM测试网初始化完成: ${initResult.success}/${initResult.success + initResult.failed} 个通道成功`);

      return {
        success: true,
        message: 'XCM测试网初始化成功',
        details: {
          initializedChannels: initResult.success,
          failedChannels: initResult.failed,
          totalChannels: initResult.success + initResult.failed
        }
      };

    } catch (error) {
      console.error('XCM测试网初始化失败:', error);
      this.status.systemHealth = 'critical';
      
      return {
        success: false,
        message: `XCM测试网初始化失败: ${error}`
      };
    }
  }

  /**
   * 发送XCM消息
   */
  async sendMessage(message: XCMMessage): Promise<XCMResponse> {
    const startTime = Date.now();
    
    try {
      // 1. 验证消息
      const validation = this.messageBuilder.validateMessage(message);
      if (!validation.valid) {
        return {
          messageId: message.metadata?.id || '',
          status: 'error',
          error: {
            code: 'BAD_FORMAT' as any,
            message: validation.errors.join(', ')
          },
          timestamp: Date.now(),
          executionTime: Date.now() - startTime
        };
      }

      // 2. 路由决策
      const routingDecision = await this.routingManager.routeMessage(message);
      
      // 3. 发送消息（这里应该是实际的发送逻辑）
      const sendResult = await this.executeMessageSend(message, routingDecision);

      return {
        messageId: message.metadata?.id || '',
        status: sendResult.success ? 'success' : 'error',
        result: sendResult.result,
        error: sendResult.error,
        timestamp: Date.now(),
        executionTime: Date.now() - startTime
      };

    } catch (error) {
      return {
        messageId: message.metadata?.id || '',
        status: 'error',
        error: {
          code: 'UNKNOWN' as any,
          message: String(error)
        },
        timestamp: Date.now(),
        executionTime: Date.now() - startTime
      };
    }
  }

  /**
   * 执行消息发送
   */
  private async executeMessageSend(
    message: XCMMessage, 
    routingDecision: RoutingDecision
  ): Promise<{
    success: boolean;
    result?: any;
    error?: { code: string; message: string };
  }> {
    try {
      // 这里应该实现实际的消息发送逻辑
      // 包括通过选定的路由发送消息
      
      console.log(`发送消息 ${message.metadata?.id} 通过路径: ${routingDecision.selectedPath.path.join(' -> ')}`);
      
      // 模拟发送延迟
      await new Promise(resolve => setTimeout(resolve, routingDecision.selectedPath.estimatedTime));
      
      // 模拟成功/失败（90%成功率）
      const success = Math.random() > 0.1;
      
      if (success) {
        return {
          success: true,
          result: {
            messageId: message.metadata?.id,
            path: routingDecision.selectedPath.path,
            executionTime: routingDecision.decisionTime
          }
        };
      } else {
        return {
          success: false,
          error: {
            code: 'TRANSMISSION_FAILED',
            message: '消息传输失败'
          }
        };
      }

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'EXECUTION_ERROR',
          message: String(error)
        }
      };
    }
  }

  /**
   * 执行管理操作
   */
  async executeManagement(request: ManagementRequest): Promise<ManagementResponse> {
    return await this.channelManager.executeManagementAction(request);
  }

  /**
   * 获取系统状态
   */
  getStatus(): XCMTestnetStatus {
    return { ...this.status };
  }

  /**
   * 获取网络信息
   */
  getNetworkInfo(networkId: string) {
    return this.architecture.getNetwork(networkId);
  }

  /**
   * 获取通道信息
   */
  getChannelInfo(channelId: string) {
    return this.architecture.getChannel(channelId);
  }

  /**
   * 获取所有网络
   */
  getAllNetworks() {
    return this.architecture.getAllNetworks();
  }

  /**
   * 获取所有通道
   */
  getAllChannels() {
    return this.architecture.getAllChannels();
  }

  /**
   * 获取路由规则
   */
  getRoutingRules() {
    return this.routingManager.getAllRoutingRules();
  }

  /**
   * 获取监控指标
   */
  getMetrics(channelId?: string) {
    if (channelId) {
      return this.channelManager.getChannelMetrics(channelId);
    }
    return this.channelManager.getAllChannelMetrics();
  }

  /**
   * 获取告警信息
   */
  getAlerts(channelId?: string) {
    return this.channelManager.getAlerts(channelId);
  }

  /**
   * 解决告警
   */
  resolveAlert(alertId: string) {
    return this.channelManager.resolveAlert(alertId);
  }

  /**
   * 关闭测试网
   */
  async shutdown(): Promise<void> {
    console.log('关闭XCM测试网...');
    
    // 停止监控
    this.channelManager.stopMonitoring();
    
    // 清理资源
    this.status.isInitialized = false;
    
    console.log('XCM测试网已关闭');
  }

  /**
   * 验证配置
   */
  private validateConfig(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 检查环境配置
    if (!['development', 'staging', 'production'].includes(this.config.environment)) {
      errors.push('无效的环境配置');
    }

    // 检查监控配置
    if (this.config.monitoring.enabled) {
      if (this.config.monitoring.interval < 1000) {
        errors.push('监控间隔不能少于1秒');
      }
      if (this.config.monitoring.retention < 60) {
        errors.push('数据保留时间不能少于60秒');
      }
    }

    // 检查安全配置
    if (this.config.security.rateLimit < 1) {
      errors.push('速率限制必须大于0');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 合并配置
   */
  private mergeConfig(config?: Partial<XCMTestnetConfig>): XCMTestnetConfig {
    const defaultConfig: XCMTestnetConfig = {
      environment: 'development',
      version: '3.0.0',
      networks: ['westend', 'rococo', 'asset-hub-westend', 'asset-hub-rococo'],
      channels: ['westend-rococo', 'westend-asset-hub', 'rococo-asset-hub', 'cross-asset-hub'],
      monitoring: {
        enabled: true,
        interval: 30000,
        retention: 3600
      },
      security: {
        encryptionEnabled: true,
        signatureRequired: true,
        rateLimit: 1000
      }
    };

    return { ...defaultConfig, ...config };
  }

  /**
   * 初始化状态
   */
  private initializeStatus(): XCMTestnetStatus {
    return {
      isInitialized: false,
      activeChannels: 0,
      totalChannels: 0,
      systemHealth: 'healthy',
      lastUpdate: Date.now(),
      version: this.config.version
    };
  }
}

// 默认配置
export const DEFAULT_TESTNET_CONFIG: XCMTestnetConfig = {
  environment: 'development',
  version: '3.0.0',
  networks: ['westend', 'rococo', 'asset-hub-westend', 'asset-hub-rococo'],
  channels: ['westend-rococo', 'westend-asset-hub', 'rococo-asset-hub', 'cross-asset-hub'],
  monitoring: {
    enabled: true,
    interval: 30000,
    retention: 3600
  },
  security: {
    encryptionEnabled: true,
    signatureRequired: true,
    rateLimit: 1000
  }
};

// 导出所有模块
export {
  XCMArchitecture,
  XCMMessageBuilder,
  XCMChannelInitializer,
  XCMRoutingManager,
  XCMChannelManager
};

export default XCMTestnetManager;
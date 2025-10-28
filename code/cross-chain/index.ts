/**
 * 跨链支付系统主入口
 * 整合所有组件，提供统一的跨链支付服务接口
 */

import { CrossChainManager } from './core/cross-chain-manager';
import { XCMMessageHandler } from './protocol/xcm-message-handler';
import { CrossChainBridge } from './bridge/bridge-manager';
import { SecurityManager } from './security/security-manager';
import { StateSyncManager } from './protocol/state-sync';
import { PerformanceOptimizer } from './optimization/performance-optimizer';
import { SystemMonitor } from './monitoring/system-monitor';
import { 
  defaultConfig, 
  getEnvironmentConfig, 
  validateConfig,
  CrossChainSystemConfig 
} from './config';
import { 
  AddressUtils, 
  AmountUtils, 
  TransactionUtils, 
  LogUtils, 
  ErrorUtils 
} from './utils';

export interface CrossChainService {
  // 核心功能
  transferAssets(request: any): Promise<string>;
  getTransferStatus(transferId: string): any;
  getSupportedAssets(): Promise<string[]>;
  
  // 系统管理
  getSystemStatus(): any;
  emergencyStop(): Promise<void>;
  resume(): Promise<void>;
  
  // 监控和健康检查
  getHealthCheck(): Promise<any>;
  getMetrics(): any;
  getAlerts(): any[];
  
  // 清理资源
  cleanup(): Promise<void>;
}

export class CrossChainPaymentSystem implements CrossChainService {
  private config: CrossChainSystemConfig;
  private crossChainManager: CrossChainManager;
  private systemMonitor: SystemMonitor;
  private isInitialized: boolean = false;
  private isShuttingDown: boolean = false;

  constructor(customConfig?: Partial<CrossChainSystemConfig>) {
    // 加载配置
    this.config = customConfig 
      ? { ...getEnvironmentConfig(), ...customConfig }
      : getEnvironmentConfig();

    // 验证配置
    const validation = validateConfig(this.config);
    if (!validation.isValid) {
      throw new Error(`配置验证失败: ${validation.errors.join(', ')}`);
    }

    // 初始化组件
    this.initializeComponents();
  }

  private initializeComponents(): void {
    try {
      // 初始化性能优化器
      const performanceOptimizer = new PerformanceOptimizer(this.config.performance);

      // 初始化安全管理器
      const securityManager = new SecurityManager(this.config.security);

      // 初始化跨链桥
      const bridge = new CrossChainBridge({
        polkadot: this.config.polkadot,
        ethereum: this.config.ethereum
      });

      // 初始化XCM消息处理器
      const xcmHandler = new XCMMessageHandler({
        endpoint: this.config.polkadot.endpoint,
        chainId: this.config.polkadot.chainId,
        parachainId: this.config.polkadot.parachainId.toString()
      });

      // 初始化状态同步管理器
      const stateSync = new StateSyncManager({
        polkadot: {
          endpoint: this.config.polkadot.endpoint,
          chainId: this.config.polkadot.chainId,
          confirmationDepth: this.config.polkadot.confirmationDepth
        },
        ethereum: {
          endpoint: this.config.ethereum.endpoint,
          chainId: this.config.ethereum.chainId.toString(),
          confirmationDepth: this.config.ethereum.confirmationDepth
        },
        sync: {
          interval: this.config.monitoring.metrics.interval,
          batchSize: this.config.performance.batchSize,
          retryAttempts: this.config.performance.retryAttempts,
          timeoutMs: this.config.performance.timeoutMs
        }
      });

      // 初始化跨链管理器
      this.crossChainManager = new CrossChainManager({
        polkadot: this.config.polkadot,
        ethereum: this.config.ethereum,
        security: this.config.security,
        performance: this.config.performance
      });

      // 初始化系统监控器
      this.systemMonitor = new SystemMonitor(this.config.monitoring);

      LogUtils.safeLog('跨链支付系统组件初始化完成', { config: this.config.system });

    } catch (error) {
      LogUtils.safeLog('跨链支付系统初始化失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 启动跨链支付系统
   */
  async start(): Promise<void> {
    if (this.isInitialized) {
      throw new Error('系统已经启动');
    }

    try {
      LogUtils.safeLog('正在启动跨链支付系统...');

      // 启动系统监控器
      await this.systemMonitor.start();

      // 启动跨链管理器
      await this.crossChainManager.initialize?.();

      this.isInitialized = true;
      LogUtils.safeLog('跨链支付系统启动完成', { version: this.config.system.version });

    } catch (error) {
      LogUtils.safeLog('跨链支付系统启动失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 执行跨链资产转移
   */
  async transferAssets(request: {
    fromChain: string;
    toChain: string;
    asset: string;
    amount: string;
    recipient: string;
    sender?: string;
    memo?: string;
    priority?: 'low' | 'medium' | 'high';
  }): Promise<string> {
    try {
      // 验证请求
      const validation = AddressUtils.detectAddressType(request.recipient);
      if (validation === 'unknown') {
        throw ErrorUtils.createCrossChainError('INVALID_ADDRESS', '无效的接收者地址');
      }

      // 验证金额
      if (!AmountUtils.isValidAmount(request.amount)) {
        throw ErrorUtils.createCrossChainError('INVALID_AMOUNT', '无效的转移金额');
      }

      // 检查转移限制
      if (parseFloat(request.amount) > parseFloat(this.config.security.maxTransferAmount)) {
        throw ErrorUtils.createCrossChainError('AMOUNT_EXCEEDS_LIMIT', '转移金额超过限制');
      }

      LogUtils.safeLog('开始执行跨链资产转移', { 
        fromChain: request.fromChain,
        toChain: request.toChain,
        amount: request.amount,
        recipient: request.recipient
      });

      // 执行转移
      const transferId = await this.crossChainManager.transferAssets({
        ...request,
        sender: request.sender || 'anonymous'
      });

      LogUtils.safeLog('跨链资产转移已提交', { transferId });

      return transferId;

    } catch (error) {
      LogUtils.safeLog('跨链资产转移失败', { error: error.message, request });
      throw error;
    }
  }

  /**
   * 获取转移状态
   */
  getTransferStatus(transferId: string): any {
    try {
      const status = this.crossChainManager.getTransferStatus(transferId);
      if (!status) {
        throw ErrorUtils.createCrossChainError('TRANSFER_NOT_FOUND', '未找到转移记录');
      }

      return {
        transferId,
        status: status.status,
        confirmations: status.confirmations,
        requiredConfirmations: status.requiredConfirmations,
        timestamp: status.timestamp,
        transactionHash: status.transactionHash,
        details: status.details
      };

    } catch (error) {
      LogUtils.safeLog('获取转移状态失败', { transferId, error: error.message });
      throw error;
    }
  }

  /**
   * 获取支持的资产列表
   */
  async getSupportedAssets(): Promise<string[]> {
    try {
      return this.config.bridge.supportedAssets;
    } catch (error) {
      LogUtils.safeLog('获取支持的资产列表失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 获取系统状态
   */
  getSystemStatus(): any {
    try {
      const crossChainStatus = this.crossChainManager.getSystemStatus();
      const healthCheck = this.systemMonitor.getHealthCheck();
      const metrics = this.systemMonitor.getCurrentMetrics();
      const overview = this.systemMonitor.getSystemOverview();

      return {
        system: {
          name: this.config.system.name,
          version: this.config.system.version,
          environment: this.config.system.environment,
          status: this.isInitialized ? 'running' : 'stopped',
          uptime: process.uptime()
        },
        crossChain: crossChainStatus,
        health: healthCheck,
        metrics,
        overview,
        timestamp: Date.now()
      };

    } catch (error) {
      LogUtils.safeLog('获取系统状态失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 紧急停止
   */
  async emergencyStop(): Promise<void> {
    try {
      LogUtils.safeLog('执行紧急停止');

      // 停止跨链管理器
      await this.crossChainManager.emergencyStop();

      // 停止系统监控器
      this.systemMonitor.stop();

      this.isInitialized = false;

      LogUtils.safeLog('紧急停止完成');

    } catch (error) {
      LogUtils.safeLog('紧急停止失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 恢复服务
   */
  async resume(): Promise<void> {
    try {
      LogUtils.safeLog('恢复跨链服务');

      if (this.isShuttingDown) {
        throw new Error('系统正在关闭，无法恢复');
      }

      // 重新启动组件
      await this.start();

      LogUtils.safeLog('跨链服务已恢复');

    } catch (error) {
      LogUtils.safeLog('恢复跨链服务失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 获取健康检查结果
   */
  async getHealthCheck(): Promise<any> {
    try {
      return this.systemMonitor.getHealthCheck();
    } catch (error) {
      LogUtils.safeLog('获取健康检查失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 获取性能指标
   */
  getMetrics(): any {
    try {
      return {
        system: this.systemMonitor.getMetrics(),
        crossChain: this.crossChainManager.getSystemStatus(),
        timestamp: Date.now()
      };
    } catch (error) {
      LogUtils.safeLog('获取性能指标失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 获取告警列表
   */
  getAlerts(): any[] {
    try {
      return this.systemMonitor.getAlerts();
    } catch (error) {
      LogUtils.safeLog('获取告警列表失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 获取配置信息
   */
  getConfig(): CrossChainSystemConfig {
    // 隐藏敏感信息
    const safeConfig = { ...this.config };
    if (safeConfig.database) {
      safeConfig.database = { ...safeConfig.database, password: '***' };
    }
    if (safeConfig.ethereum) {
      safeConfig.ethereum = { ...safeConfig.ethereum, bridgeAddress: '***' };
    }
    return safeConfig;
  }

  /**
   * 更新配置
   */
  async updateConfig(newConfig: Partial<CrossChainSystemConfig>): Promise<void> {
    try {
      // 验证新配置
      const mergedConfig = { ...this.config, ...newConfig };
      const validation = validateConfig(mergedConfig);
      
      if (!validation.isValid) {
        throw ErrorUtils.createCrossChainError('INVALID_CONFIG', `配置验证失败: ${validation.errors.join(', ')}`);
      }

      this.config = mergedConfig;
      
      LogUtils.safeLog('配置已更新', { updatedFields: Object.keys(newConfig) });

    } catch (error) {
      LogUtils.safeLog('更新配置失败', { error: error.message });
      throw error;
    }
  }

  /**
   * 优雅关闭
   */
  async shutdown(): Promise<void> {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;

    try {
      LogUtils.safeLog('开始优雅关闭跨链支付系统');

      // 停止接受新请求
      this.isInitialized = false;

      // 清理资源
      await this.cleanup();

      LogUtils.safeLog('跨链支付系统已关闭');

    } catch (error) {
      LogUtils.safeLog('关闭跨链支付系统时发生错误', { error: error.message });
    } finally {
      this.isShuttingDown = false;
    }
  }

  /**
   * 清理资源
   */
  async cleanup(): Promise<void> {
    try {
      // 清理跨链管理器
      await this.crossChainManager.cleanup();

      // 清理系统监控器
      this.systemMonitor.cleanup();

      LogUtils.safeLog('跨链支付系统资源已清理');

    } catch (error) {
      LogUtils.safeLog('清理资源时发生错误', { error: error.message });
    }
  }

  /**
   * 获取版本信息
   */
  getVersion(): string {
    return this.config.system.version;
  }

  /**
   * 检查系统是否已初始化
   */
  isReady(): boolean {
    return this.isInitialized && !this.isShuttingDown;
  }
}

// 工厂函数
export function createCrossChainSystem(config?: Partial<CrossChainSystemConfig>): CrossChainPaymentSystem {
  return new CrossChainPaymentSystem(config);
}

// 导出默认实例
export default new CrossChainPaymentSystem();
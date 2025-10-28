/**
 * 波卡网络管理器
 * 整合网络配置、连接管理和切换功能
 */

import { ApiPromise } from '@polkadot/api';
import { NetworkConfig, NetworkStatus, AccountInfo, TransactionInfo } from '../types';
import { 
  POLKADOT_NETWORKS, 
  NETWORK_ENDPOINTS, 
  DEFAULT_NETWORK,
  getNetworkConfig,
  getNetworkEndpoints,
  isTestnet,
  isMainnet,
  getNetworkDisplayName,
  getTokenSymbol,
  getDecimals,
  getNetworkGroup
} from '../config/network-config';
import NetworkSwitchService from '../services/network-switch';
import NetworkMonitor from './network-monitor';

export interface NetworkManagerOptions {
  defaultNetwork?: string;
  autoConnect?: boolean;
  enableMonitoring?: boolean;
  reconnectOnDisconnect?: boolean;
}

export interface NetworkInfo {
  config: NetworkConfig;
  status: NetworkStatus;
  isActive: boolean;
  endpoints: string[];
  features: string[];
}

export class PolkadotNetworkManager {
  private switchService: NetworkSwitchService;
  private monitor: NetworkMonitor;
  private options: NetworkManagerOptions;
  private initialized: boolean = false;

  constructor(options: NetworkManagerOptions = {}) {
    this.options = {
      defaultNetwork: DEFAULT_NETWORK,
      autoConnect: true,
      enableMonitoring: true,
      reconnectOnDisconnect: true,
      ...options
    };

    this.switchService = new NetworkSwitchService();
    this.monitor = new NetworkMonitor();

    this.setupEventHandlers();
  }

  /**
   * 初始化网络管理器
   */
  public async initialize(): Promise<void> {
    if (this.initialized) {
      console.log('网络管理器已经初始化');
      return;
    }

    try {
      // 初始化网络切换服务
      await this.switchService.initialize(this.options.defaultNetwork);

      // 启动网络监控
      if (this.options.enableMonitoring) {
        this.monitor.start();
      }

      this.initialized = true;
      console.log('波卡网络管理器初始化完成');
    } catch (error) {
      console.error('网络管理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    // 网络切换事件
    this.switchService.on('switchStart', (event) => {
      console.log(`开始切换网络: ${event.data.from} -> ${event.data.to}`);
    });

    this.switchService.on('switchComplete', (event) => {
      console.log(`网络切换完成: ${event.data.network}`);
      
      // 更新监控配置
      if (this.options.enableMonitoring) {
        this.monitor.updateNetworkConfig(event.data.config);
      }
    });

    this.switchService.on('switchFailed', (event) => {
      console.error(`网络切换失败: ${event.data.network}`, event.data.error);
    });

    // 连接状态事件
    this.switchService.on('connected', (event) => {
      console.log(`连接到网络: ${event.data.network}`);
    });

    this.switchService.on('disconnected', (event) => {
      console.log(`网络连接断开: ${event.data.network}`);
      
      // 自动重连
      if (this.options.reconnectOnDisconnect) {
        setTimeout(() => {
          this.reconnect();
        }, 5000);
      }
    });

    this.switchService.on('error', (event) => {
      console.error(`网络错误: ${event.data.network}`, event.data.error);
    });
  }

  /**
   * 切换网络
   */
  public async switchNetwork(networkName: string): Promise<void> {
    await this.switchService.switchNetwork(networkName);
  }

  /**
   * 切换到下一个网络
   */
  public async switchToNextNetwork(): Promise<void> {
    await this.switchService.switchToNextNetwork();
  }

  /**
   * 切换到上一个网络
   */
  public async switchToPreviousNetwork(): Promise<void> {
    await this.switchService.switchToPreviousNetwork();
  }

  /**
   * 重新连接当前网络
   */
  public async reconnect(): Promise<void> {
    const currentNetwork = this.switchService.getCurrentNetwork();
    await this.switchService.switchNetwork(currentNetwork);
  }

  /**
   * 断开连接
   */
  public async disconnect(): Promise<void> {
    await this.switchService.disconnect();
  }

  /**
   * 获取当前网络信息
   */
  public getCurrentNetworkInfo(): NetworkInfo | null {
    const currentNetwork = this.switchService.getCurrentNetwork();
    const config = getNetworkConfig(currentNetwork);
    
    if (!config) {
      return null;
    }

    return {
      config,
      status: this.switchService.getConnectionStatus(),
      isActive: this.switchService.isConnected(),
      endpoints: getNetworkEndpoints(currentNetwork),
      features: this.getNetworkFeatures(currentNetwork)
    };
  }

  /**
   * 获取所有网络信息
   */
  public getAllNetworksInfo(): Record<string, NetworkInfo> {
    const networks: Record<string, NetworkInfo> = {};

    Object.keys(POLKADOT_NETWORKS).forEach(networkName => {
      const config = getNetworkConfig(networkName);
      if (config) {
        networks[networkName] = {
          config,
          status: this.switchService.getCurrentNetwork() === networkName 
            ? this.switchService.getConnectionStatus() 
            : { isConnected: false, isConnecting: false, healthScore: 0 },
          isActive: this.switchService.getCurrentNetwork() === networkName && this.switchService.isConnected(),
          endpoints: getNetworkEndpoints(networkName),
          features: this.getNetworkFeatures(networkName)
        };
      }
    });

    return networks;
  }

  /**
   * 获取网络特性
   */
  private getNetworkFeatures(networkName: string): string[] {
    const features: string[] = [];

    // 基础功能
    features.push('basic-rpc');

    // 根据网络类型添加功能
    if (isMainnet(networkName)) {
      features.push('mainnet');
      if (networkName === 'polkadot' || networkName === 'kusama') {
        features.push('staking', 'governance');
      }
    } else if (isTestnet(networkName)) {
      features.push('testnet');
      features.push('faucet');
    }

    // 特殊网络功能
    if (networkName === 'assethub') {
      features.push('assets', 'smart-contracts');
    }

    if (networkName === 'paseo' || networkName === 'westend') {
      features.push('smart-contracts', 'xcm');
    }

    return features;
  }

  /**
   * 检查网络是否支持特定功能
   */
  public supportsFeature(networkName: string, feature: string): boolean {
    const features = this.getNetworkFeatures(networkName);
    return features.includes(feature);
  }

  /**
   * 获取网络组
   */
  public getNetworkGroup(networkName: string): string | null {
    return getNetworkGroup(networkName);
  }

  /**
   * 获取主网列表
   */
  public getMainnetNetworks(): string[] {
    return ['polkadot', 'kusama', 'assethub'];
  }

  /**
   * 获取测试网列表
   */
  public getTestnetNetworks(): string[] {
    return ['paseo', 'westend'];
  }

  /**
   * 获取推荐网络（根据环境）
   */
  public getRecommendedNetworks(): string[] {
    if (typeof window !== 'undefined') {
      // 浏览器环境
      return this.getMainnetNetworks();
    } else {
      // Node.js 环境，可能用于测试
      return this.getTestnetNetworks();
    }
  }

  /**
   * 获取网络统计信息
   */
  public async getNetworkStatistics(): Promise<any> {
    const api = this.switchService.getApi();
    if (!api || !api.isConnected) {
      throw new Error('未连接到网络');
    }

    try {
      const [blockHash, header, runtimeVersion] = await Promise.all([
        api.rpc.chain.getBlockHash(),
        api.rpc.chain.getHeader(),
        api.rpc.state.getRuntimeVersion()
      ]);

      return {
        blockNumber: header.number.toNumber(),
        blockHash: blockHash.toHex(),
        runtimeVersion: {
          specName: runtimeVersion.specName.toString(),
          specVersion: runtimeVersion.specVersion.toNumber(),
          implVersion: runtimeVersion.implVersion.toNumber(),
          authoringVersion: runtimeVersion.authoringVersion.toNumber()
        },
        network: this.switchService.getCurrentNetwork(),
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`获取网络统计信息失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 验证网络配置
   */
  public validateNetworkConfig(networkName: string): { isValid: boolean; errors: string[] } {
    const config = getNetworkConfig(networkName);
    const errors: string[] = [];

    if (!config) {
      errors.push(`网络配置不存在: ${networkName}`);
      return { isValid: false, errors };
    }

    // 检查必需字段
    const requiredFields = ['name', 'displayName', 'wsEndpoint', 'tokenSymbol', 'decimals'];
    requiredFields.forEach(field => {
      if (!config[field as keyof NetworkConfig]) {
        errors.push(`缺少必需字段: ${field}`);
      }
    });

    // 检查端点格式
    if (config.wsEndpoint && !config.wsEndpoint.startsWith('wss://') && !config.wsEndpoint.startsWith('ws://')) {
      errors.push('WebSocket 端点格式无效');
    }

    // 检查小数位数
    if (config.decimals < 0 || config.decimals > 18) {
      errors.push('小数位数必须在 0-18 之间');
    }

    // 检查前缀
    if (config.prefix < 0 || config.prefix > 255) {
      errors.push('地址前缀必须在 0-255 之间');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 获取网络健康状态
   */
  public getNetworkHealth(): {
    score: number;
    status: 'excellent' | 'good' | 'fair' | 'poor';
    details: any;
  } {
    const status = this.switchService.getConnectionStatus();
    const monitorHealth = this.monitor.getHealthStatus();

    // 计算综合健康分数
    const connectionScore = status.isConnected ? 1 : 0;
    const healthScore = status.healthScore;
    const monitorScore = monitorHealth.score;

    const overallScore = (connectionScore * 0.4) + (healthScore * 0.3) + (monitorScore * 0.3);

    let statusLevel: 'excellent' | 'good' | 'fair' | 'poor';
    if (overallScore >= 0.9) {
      statusLevel = 'excellent';
    } else if (overallScore >= 0.7) {
      statusLevel = 'good';
    } else if (overallScore >= 0.5) {
      statusLevel = 'fair';
    } else {
      statusLevel = 'poor';
    }

    return {
      score: overallScore,
      status: statusLevel,
      details: {
        connection: status,
        health: healthScore,
        monitor: monitorHealth
      }
    };
  }

  /**
   * 获取 API 实例
   */
  public getApi(): ApiPromise | null {
    return this.switchService.getApi();
  }

  /**
   * 检查是否已连接
   */
  public isConnected(): boolean {
    return this.switchService.isConnected();
  }

  /**
   * 检查是否正在连接
   */
  public isConnecting(): boolean {
    return this.switchService.isConnecting();
  }

  /**
   * 获取当前网络名称
   */
  public getCurrentNetwork(): string {
    return this.switchService.getCurrentNetwork();
  }

  /**
   * 获取可用网络列表
   */
  public getAvailableNetworks(): string[] {
    return Object.keys(POLKADOT_NETWORKS);
  }

  /**
   * 销毁管理器
   */
  public async destroy(): Promise<void> {
    await this.switchService.destroy();
    this.monitor.stop();
    this.initialized = false;
  }
}

// 创建默认实例
export const polkadotNetworkManager = new PolkadotNetworkManager();

// 便捷方法
export const connectToPolkadot = async (options?: NetworkManagerOptions) => {
  const manager = new PolkadotNetworkManager(options);
  await manager.initialize();
  return manager;
};

export default polkadotNetworkManager;
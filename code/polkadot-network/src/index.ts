import { SubstrateClient } from './client/substrate-client';
import { NetworkMonitor } from './services/network-monitor';
import { WalletService } from './services/wallet-service';
import { PolkadotNetworkManager } from './services/network-manager';
import NetworkSwitchService from './services/network-switch';
import { NetworkConfig, NetworkSwitchOptions, ConnectionOptions } from './types';
import { NETWORKS, DEFAULT_NETWORK, NETWORK_ENDPOINTS } from './config/networks';
import { 
  POLKADOT_NETWORKS,
  NETWORK_ENDPOINTS as NEW_NETWORK_ENDPOINTS,
  getNetworkConfig,
  getNetworkEndpoints,
  isTestnet,
  isMainnet,
  getNetworkDisplayName,
  getTokenSymbol,
  getDecimals,
  getNetworkGroup
} from './config/network-config';

export class PolkadotNetworkManager {
  private client: SubstrateClient;
  private monitor: NetworkMonitor;
  private walletService: WalletService;
  private currentNetwork: string = DEFAULT_NETWORK;
  private isInitialized = false;

  constructor() {
    this.client = new SubstrateClient();
    this.monitor = new NetworkMonitor(this.client);
    this.walletService = new WalletService();
    
    // 设置钱包服务的客户端
    this.walletService.setClient(this.client);
  }

  /**
   * 初始化网络管理器
   */
  async initialize(options: ConnectionOptions = {}): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // 连接默认网络
      await this.switchNetwork(DEFAULT_NETWORK, options);
      
      // 开始监控
      this.monitor.startMonitoring();
      
      this.isInitialized = true;
      
      console.log('Polkadot Network Manager initialized successfully');
    } catch (error) {
      console.error('Failed to initialize network manager:', error);
      throw error;
    }
  }

  /**
   * 切换网络
   */
  async switchNetwork(
    networkName: string, 
    options: NetworkSwitchOptions = {},
    connectionOptions: ConnectionOptions = {}
  ): Promise<void> {
    const networkConfig = NETWORKS[networkName];
    if (!networkConfig) {
      throw new Error(`Network ${networkName} not found`);
    }

    console.log(`Switching to network: ${networkName}`);

    try {
      // 断开当前连接
      if (this.client.isConnected()) {
        await this.client.disconnect();
      }

      // 选择最佳端点
      const endpoints = NETWORK_ENDPOINTS[networkName] || [networkConfig.wsEndpoint];
      let endpoint = networkConfig.wsEndpoint;

      if (options.fallbackEndpoints && options.fallbackEndpoints.length > 0) {
        // 使用提供的备用端点
        endpoint = options.fallbackEndpoints[0];
      } else if (endpoints.length > 1) {
        // 寻找最佳端点
        const bestEndpoint = await this.monitor.getBestEndpoint(endpoints);
        if (bestEndpoint) {
          endpoint = bestEndpoint;
        }
      }

      // 连接新网络
      const updatedConfig = { ...networkConfig, wsEndpoint: endpoint };
      await this.client.connect(updatedConfig, {}, connectionOptions);

      // 更新当前网络
      this.currentNetwork = networkName;
      this.walletService.setCurrentNetwork(networkName);

      // 设置钱包服务的新客户端
      this.walletService.setClient(this.client);

      console.log(`Successfully switched to network: ${networkName}`);
    } catch (error) {
      console.error(`Failed to switch to network ${networkName}:`, error);
      throw error;
    }
  }

  /**
   * 获取当前网络配置
   */
  getCurrentNetwork(): NetworkConfig | null {
    return this.client.getNetworkConfig();
  }

  /**
   * 获取所有可用网络
   */
  getAvailableNetworks(): NetworkConfig[] {
    return Object.values(NETWORKS);
  }

  /**
   * 获取网络状态
   */
  getNetworkStatus() {
    return this.monitor.getStatus();
  }

  /**
   * 获取性能指标
   */
  getPerformanceMetrics() {
    return this.monitor.getPerformanceMetrics();
  }

  /**
   * 获取钱包服务
   */
  getWalletService(): WalletService {
    return this.walletService;
  }

  /**
   * 获取客户端
   */
  getClient(): SubstrateClient {
    return this.client;
  }

  /**
   * 获取监控器
   */
  getMonitor(): NetworkMonitor {
    return this.monitor;
  }

  /**
   * 检查连接状态
   */
  isConnected(): boolean {
    return this.client.isConnected();
  }

  /**
   * 断开连接
   */
  async disconnect(): Promise<void> {
    this.monitor.stopMonitoring();
    await this.client.disconnect();
    this.isInitialized = false;
  }

  /**
   * 获取账户余额
   */
  async getBalance(address: string): Promise<string> {
    return this.client.getBalance(address);
  }

  /**
   * 获取最新区块号
   */
  async getLatestBlockNumber(): Promise<number> {
    return this.client.getLatestBlockNumber();
  }

  /**
   * 发送交易
   */
  async sendTransaction(
    from: string,
    to: string,
    amount: string,
    options: any = {}
  ): Promise<string> {
    return this.client.sendTransaction(from, to, amount, options);
  }

  /**
   * 订阅网络事件
   */
  subscribe(eventType: string, callback: (data: any) => void): void {
    this.monitor.subscribe(eventType, callback);
  }

  /**
   * 取消订阅
   */
  unsubscribe(eventType: string, callback?: (data: any) => void): void {
    this.monitor.unsubscribe(eventType, callback);
  }

  /**
   * 获取网络统计信息
   */
  getNetworkStats(): any {
    return {
      currentNetwork: this.currentNetwork,
      isConnected: this.isConnected(),
      isInitialized: this.isInitialized,
      networkStatus: this.getNetworkStatus(),
      performanceMetrics: this.getPerformanceMetrics(),
      walletStats: this.walletService.getWalletStats(),
      monitoringStats: this.monitor.getMonitoringStats()
    };
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<any> {
    const health = await this.client.getHealthStatus();
    const networkStatus = this.getNetworkStatus();
    const performanceMetrics = this.getPerformanceMetrics();

    return {
      overall: networkStatus.healthScore > 0.7 ? 'healthy' : 'unhealthy',
      network: networkStatus,
      performance: performanceMetrics,
      client: health,
      timestamp: Date.now()
    };
  }

  /**
   * 重置连接
   */
  async resetConnection(): Promise<void> {
    console.log('Resetting connection...');
    
    await this.disconnect();
    await this.initialize();
  }

  /**
   * 获取最佳网络端点
   */
  async getBestEndpoint(networkName: string): Promise<string | null> {
    const endpoints = NETWORK_ENDPOINTS[networkName];
    if (!endpoints) {
      return null;
    }

    return this.monitor.getBestEndpoint(endpoints);
  }
}

// 导出单例实例
export const polkadotNetworkManager = new PolkadotNetworkManager();

// 便捷方法
export const connectToPolkadot = async (options?: ConnectionOptions) => {
  await polkadotNetworkManager.initialize(options);
  return polkadotNetworkManager;
};

export const switchToKusama = async (options?: NetworkSwitchOptions) => {
  return polkadotNetworkManager.switchNetwork('kusama', options);
};

export const switchToPolkadot = async (options?: NetworkSwitchOptions) => {
  return polkadotNetworkManager.switchNetwork('polkadot', options);
};

export const getWallet = () => polkadotNetworkManager.getWalletService();

export const getClient = () => polkadotNetworkManager.getClient();

// 类型导出
export * from './types';
export * from './config/networks';
export * from './config/network-config';
export { SubstrateClient } from './client/substrate-client';
export { NetworkMonitor } from './services/network-monitor';
export { WalletService } from './services/wallet-service';
export { PolkadotNetworkManager } from './services/network-manager';
export NetworkSwitchService from './services/network-switch';

// 新增网络管理便捷方法
export const getNetworkManager = () => polkadotNetworkManager;

export const getNetworkConfigByName = (networkName: string) => getNetworkConfig(networkName);

export const getNetworkEndpointsByName = (networkName: string) => getNetworkEndpoints(networkName);

export const isNetworkTestnet = (networkName: string) => isTestnet(networkName);

export const isNetworkMainnet = (networkName: string) => isMainnet(networkName);

export const getNetworkDisplayNameByName = (networkName: string) => getNetworkDisplayName(networkName);

export const getTokenSymbolByNetwork = (networkName: string) => getTokenSymbol(networkName);

export const getDecimalsByNetwork = (networkName: string) => getDecimals(networkName);

export const getNetworkGroupByName = (networkName: string) => getNetworkGroup(networkName);

// 网络切换便捷方法
export const switchToPaseo = async (options?: NetworkSwitchOptions) => {
  return polkadotNetworkManager.switchNetwork('paseo', options);
};

export const switchToWestend = async (options?: NetworkSwitchOptions) => {
  return polkadotNetworkManager.switchNetwork('westend', options);
};

export const switchToAssetHub = async (options?: NetworkSwitchOptions) => {
  return polkadotNetworkManager.switchNetwork('assethub', options);
};

export const switchToNextNetwork = async () => {
  return polkadotNetworkManager.switchToNextNetwork();
};

export const switchToPreviousNetwork = async () => {
  return polkadotNetworkManager.switchToPreviousNetwork();
};
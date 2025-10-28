/**
 * 波卡网络切换服务
 * 提供网络切换、连接管理和状态监控功能
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import { NetworkConfig, NetworkStatus, NetworkSwitchOptions, EventData } from '../types';
import { 
  POLKADOT_NETWORKS, 
  NETWORK_ENDPOINTS, 
  CONNECTION_CONFIG,
  getNetworkConfig,
  getNetworkEndpoints
} from './network-config';

export class NetworkSwitchService {
  private currentNetwork: string = 'polkadot';
  private api: ApiPromise | null = null;
  private wsProvider: WsProvider | null = null;
  private eventListeners: Map<string, Set<(event: EventData) => void>> = new Map();
  private connectionStatus: NetworkStatus = {
    isConnected: false,
    isConnecting: false,
    healthScore: 0
  };
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = CONNECTION_CONFIG.RETRY.ATTEMPTS;
  private reconnectTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.setupEventListeners();
  }

  /**
   * 初始化网络切换服务
   */
  public async initialize(initialNetwork?: string): Promise<void> {
    try {
      const network = initialNetwork || 'polkadot';
      await this.switchNetwork(network, {
        validateConnection: true,
        notifyOnSwitch: false
      });
      
      console.log(`网络切换服务初始化完成，当前网络: ${network}`);
    } catch (error) {
      console.error('网络切换服务初始化失败:', error);
      throw error;
    }
  }

  /**
   * 切换到指定网络
   */
  public async switchNetwork(
    networkName: string, 
    options: NetworkSwitchOptions = {}
  ): Promise<void> {
    const {
      preserveState = false,
      reconnectTimeout = CONNECTION_CONFIG.TIMEOUT.MEDIUM,
      fallbackEndpoints = [],
      validateConnection = true,
      notifyOnSwitch = true
    } = options;

    // 验证网络名称
    const networkConfig = getNetworkConfig(networkName);
    if (!networkConfig) {
      throw new Error(`不支持的网络: ${networkName}`);
    }

    // 如果已经是当前网络，直接返回
    if (this.currentNetwork === networkName && this.api && this.api.isConnected) {
      console.log(`已经是网络: ${networkName}`);
      return;
    }

    console.log(`正在切换到网络: ${networkName}`);

    try {
      // 通知开始切换
      if (notifyOnSwitch) {
        this.emit('switchStart', {
          from: this.currentNetwork,
          to: networkName,
          timestamp: Date.now()
        });
      }

      // 断开当前连接
      await this.disconnect();

      // 更新当前网络
      this.currentNetwork = networkName;

      // 获取连接端点
      const endpoints = [
        ...getNetworkEndpoints(networkName),
        ...fallbackEndpoints
      ];

      // 建立新连接
      await this.connect(networkName, endpoints, reconnectTimeout);

      // 验证连接（可选）
      if (validateConnection) {
        await this.validateConnection();
      }

      // 更新连接状态
      this.updateConnectionStatus({
        isConnected: true,
        isConnecting: false,
        healthScore: 1.0
      });

      // 通知切换完成
      if (notifyOnSwitch) {
        this.emit('switchComplete', {
          network: networkName,
          config: networkConfig,
          timestamp: Date.now()
        });
      }

      console.log(`网络切换成功: ${networkName}`);

    } catch (error) {
      console.error(`网络切换失败: ${networkName}`, error);
      
      this.updateConnectionStatus({
        isConnected: false,
        isConnecting: false,
        healthScore: 0,
        error: error instanceof Error ? error.message : String(error)
      });

      // 通知切换失败
      if (notifyOnSwitch) {
        this.emit('switchFailed', {
          network: networkName,
          error: error instanceof Error ? error.message : String(error),
          timestamp: Date.now()
        });
      }

      throw error;
    }
  }

  /**
   * 连接到指定网络
   */
  private async connect(
    networkName: string, 
    endpoints: string[], 
    timeout: number
  ): Promise<void> {
    let lastError: Error | null = null;

    // 尝试每个端点
    for (const endpoint of endpoints) {
      try {
        console.log(`尝试连接端点: ${endpoint}`);
        
        // 创建 WebSocket 提供者
        this.wsProvider = new WsProvider(endpoint, false, {
          WebSocket: typeof window !== 'undefined' ? window.WebSocket : undefined
        });

        // 设置连接超时
        const connectionPromise = new Promise<ApiPromise>((resolve, reject) => {
          const timeoutId = setTimeout(() => {
            reject(new Error(`连接超时: ${endpoint}`));
          }, timeout);

          this.wsProvider!.connect().then(() => {
            clearTimeout(timeoutId);
            resolve(new ApiPromise({ provider: this.wsProvider! }));
          }).catch(reject);
        });

        // 等待连接
        this.api = await connectionPromise;

        // 等待 API 准备就绪
        await this.api.isReady;
        
        console.log(`连接成功: ${endpoint}`);
        return;

      } catch (error) {
        console.warn(`端点连接失败: ${endpoint}`, error);
        lastError = error instanceof Error ? error : new Error(String(error));
        
        // 清理失败的连接
        if (this.wsProvider) {
          try {
            await this.wsProvider.disconnect();
          } catch (disconnectError) {
            console.warn('断开连接失败:', disconnectError);
          }
          this.wsProvider = null;
        }
      }
    }

    // 所有端点都失败
    throw new Error(`所有端点连接失败，最后错误: ${lastError?.message}`);
  }

  /**
   * 断开当前连接
   */
  public async disconnect(): Promise<void> {
    try {
      if (this.api) {
        await this.api.disconnect();
        this.api = null;
      }

      if (this.wsProvider) {
        await this.wsProvider.disconnect();
        this.wsProvider = null;
      }

      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }

      this.updateConnectionStatus({
        isConnected: false,
        isConnecting: false,
        healthScore: 0
      });

      console.log('连接已断开');
    } catch (error) {
      console.error('断开连接时发生错误:', error);
    }
  }

  /**
   * 验证当前连接
   */
  private async validateConnection(): Promise<void> {
    if (!this.api || !this.api.isConnected) {
      throw new Error('API 未连接');
    }

    try {
      // 获取最新区块
      const blockNumber = await this.api.rpc.chain.getBlockHash();
      if (!blockNumber) {
        throw new Error('无法获取最新区块');
      }

      // 获取网络属性
      const properties = await this.api.rpc.system.properties();
      if (!properties) {
        throw new Error('无法获取网络属性');
      }

      console.log('连接验证成功');
    } catch (error) {
      throw new Error(`连接验证失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 自动重连
   */
  private async attemptReconnect(): Promise<void> {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('达到最大重连次数，停止重连');
      this.emit('reconnectFailed', {
        attempts: this.reconnectAttempts,
        maxAttempts: this.maxReconnectAttempts,
        timestamp: Date.now()
      });
      return;
    }

    this.reconnectAttempts++;
    const delay = CONNECTION_CONFIG.RETRY.DELAY * Math.pow(CONNECTION_CONFIG.RETRY.EXPONENTIAL_BASE, this.reconnectAttempts - 1);

    console.log(`尝试重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts}), 延迟: ${delay}ms`);

    this.reconnectTimer = setTimeout(async () => {
      try {
        await this.switchNetwork(this.currentNetwork, {
          preserveState: true,
          validateConnection: true,
          notifyOnSwitch: false
        });
        this.reconnectAttempts = 0;
        console.log('重连成功');
      } catch (error) {
        console.error('重连失败:', error);
        await this.attemptReconnect();
      }
    }, delay);
  }

  /**
   * 更新连接状态
   */
  private updateConnectionStatus(status: Partial<NetworkStatus>): void {
    this.connectionStatus = {
      ...this.connectionStatus,
      ...status
    };

    this.emit('statusChange', {
      status: this.connectionStatus,
      timestamp: Date.now()
    });
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    if (!this.api) return;

    // 监听连接状态变化
    this.api.on('connected', () => {
      console.log('API 连接成功');
      this.updateConnectionStatus({
        isConnected: true,
        isConnecting: false,
        healthScore: 1.0
      });
      this.emit('connected', { network: this.currentNetwork });
    });

    this.api.on('disconnected', () => {
      console.log('API 连接断开');
      this.updateConnectionStatus({
        isConnected: false,
        isConnecting: false,
        healthScore: 0
      });
      this.emit('disconnected', { network: this.currentNetwork });
      
      // 自动重连
      this.attemptReconnect();
    });

    this.api.on('error', (error) => {
      console.error('API 错误:', error);
      this.updateConnectionStatus({
        isConnected: false,
        isConnecting: false,
        healthScore: 0,
        error: error instanceof Error ? error.message : String(error)
      });
      this.emit('error', { error, network: this.currentNetwork });
    });
  }

  /**
   * 监听事件
   */
  public on(eventType: string, callback: (event: EventData) => void): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    this.eventListeners.get(eventType)!.add(callback);
  }

  /**
   * 取消事件监听
   */
  public off(eventType: string, callback: (event: EventData) => void): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.delete(callback);
      if (listeners.size === 0) {
        this.eventListeners.delete(eventType);
      }
    }
  }

  /**
   * 触发事件
   */
  private emit(eventType: string, data: any): void {
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      const event: EventData = {
        type: eventType,
        data,
        timestamp: Date.now(),
        network: this.currentNetwork
      };
      listeners.forEach(callback => callback(event));
    }
  }

  /**
   * 获取当前网络配置
   */
  public getCurrentNetworkConfig(): NetworkConfig | null {
    return getNetworkConfig(this.currentNetwork);
  }

  /**
   * 获取当前网络名称
   */
  public getCurrentNetwork(): string {
    return this.currentNetwork;
  }

  /**
   * 获取连接状态
   */
  public getConnectionStatus(): NetworkStatus {
    return { ...this.connectionStatus };
  }

  /**
   * 检查是否已连接
   */
  public isConnected(): boolean {
    return this.connectionStatus.isConnected && this.api?.isConnected === true;
  }

  /**
   * 检查是否正在连接
   */
  public isConnecting(): boolean {
    return this.connectionStatus.isConnecting;
  }

  /**
   * 获取 API 实例
   */
  public getApi(): ApiPromise | null {
    return this.api;
  }

  /**
   * 获取可用网络列表
   */
  public getAvailableNetworks(): string[] {
    return Object.keys(POLKADOT_NETWORKS);
  }

  /**
   * 获取网络组列表
   */
  public getNetworkGroups(): Record<string, string[]> {
    return {
      mainnet: ['polkadot', 'kusama', 'assethub'],
      testnet: ['paseo', 'westend']
    };
  }

  /**
   * 切换到下一个网络（循环）
   */
  public async switchToNextNetwork(): Promise<void> {
    const networks = this.getAvailableNetworks();
    const currentIndex = networks.indexOf(this.currentNetwork);
    const nextIndex = (currentIndex + 1) % networks.length;
    const nextNetwork = networks[nextIndex];
    
    await this.switchNetwork(nextNetwork);
  }

  /**
   * 切换到上一个网络（循环）
   */
  public async switchToPreviousNetwork(): Promise<void> {
    const networks = this.getAvailableNetworks();
    const currentIndex = networks.indexOf(this.currentNetwork);
    const prevIndex = currentIndex === 0 ? networks.length - 1 : currentIndex - 1;
    const prevNetwork = networks[prevIndex];
    
    await this.switchNetwork(prevNetwork);
  }

  /**
   * 重置重连计数器
   */
  public resetReconnectAttempts(): void {
    this.reconnectAttempts = 0;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * 销毁服务
   */
  public async destroy(): Promise<void> {
    await this.disconnect();
    this.eventListeners.clear();
    this.reconnectAttempts = 0;
  }
}

// 创建单例实例
export const networkSwitchService = new NetworkSwitchService();

// 便捷方法
export const switchNetwork = (networkName: string, options?: NetworkSwitchOptions) => 
  networkSwitchService.switchNetwork(networkName, options);

export const getCurrentNetwork = () => 
  networkSwitchService.getCurrentNetwork();

export const isConnected = () => 
  networkSwitchService.isConnected();

export const getConnectionStatus = () => 
  networkSwitchService.getConnectionStatus();

export default networkSwitchService;
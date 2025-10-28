/**
 * 多测试网切换管理器
 * 提供网络状态持久化、自动重连、配置验证等功能
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import { NetworkConfig, NetworkStatus, EventData } from '../types';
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
  getNetworkGroup,
  CONNECTION_CONFIG
} from '../config/network-config';

export interface NetworkSwitcherOptions {
  defaultNetwork?: string;
  enablePersistence?: boolean;
  autoReconnect?: boolean;
  reconnectDelay?: number;
  maxReconnectAttempts?: number;
  enableHealthCheck?: boolean;
  healthCheckInterval?: number;
  fallbackEndpoints?: string[];
}

export interface NetworkInfo {
  name: string;
  displayName: string;
  config: NetworkConfig;
  status: NetworkStatus;
  isActive: boolean;
  endpoints: string[];
  features: string[];
  lastConnected?: number;
  healthScore?: number;
}

export interface NetworkValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  suggestions: string[];
}

export interface PersistenceData {
  currentNetwork: string;
  lastConnected: number;
  networkHistory: string[];
  preferences: {
    autoReconnect: boolean;
    enableHealthCheck: boolean;
    preferredEndpoints: Record<string, string[]>;
  };
  statistics: {
    totalConnections: number;
    successfulSwitches: number;
    failedSwitches: number;
    averageConnectionTime: number;
  };
}

/**
 * 网络切换管理器
 * 负责管理多个测试网之间的切换，包括状态持久化、自动重连等功能
 */
export class NetworkSwitcher {
  private currentNetwork: string = DEFAULT_NETWORK;
  private api: ApiPromise | null = null;
  private wsProvider: WsProvider | null = null;
  private eventListeners: Map<string, Set<(event: EventData) => void>> = new Map();
  private connectionStatus: NetworkStatus = {
    isConnected: false,
    isConnecting: false,
    healthScore: 0
  };
  private options: NetworkSwitcherOptions;
  private reconnectAttempts: number = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private healthCheckTimer: NodeJS.Timeout | null = null;
  private connectionStartTime: number = 0;
  private persistenceData: PersistenceData;
  private networkHistory: string[] = [];
  private statistics = {
    totalConnections: 0,
    successfulSwitches: 0,
    failedSwitches: 0,
    averageConnectionTime: 0
  };

  constructor(options: NetworkSwitcherOptions = {}) {
    this.options = {
      defaultNetwork: DEFAULT_NETWORK,
      enablePersistence: true,
      autoReconnect: true,
      reconnectDelay: 3000,
      maxReconnectAttempts: 5,
      enableHealthCheck: true,
      healthCheckInterval: 30000,
      fallbackEndpoints: [],
      ...options
    };

    this.persistenceData = {
      currentNetwork: this.options.defaultNetwork!,
      lastConnected: 0,
      networkHistory: [],
      preferences: {
        autoReconnect: this.options.autoReconnect,
        enableHealthCheck: this.options.enableHealthCheck,
        preferredEndpoints: {}
      },
      statistics: {
        totalConnections: 0,
        successfulSwitches: 0,
        failedSwitches: 0,
        averageConnectionTime: 0
      }
    };

    this.loadPersistenceData();
    this.setupEventHandlers();
  }

  /**
   * 初始化网络切换器
   */
  public async initialize(): Promise<void> {
    try {
      console.log('初始化网络切换管理器...');

      // 恢复持久化数据
      if (this.options.enablePersistence) {
        this.restoreFromPersistence();
      }

      // 连接到默认或保存的网络
      await this.switchNetwork(this.currentNetwork, {
        validateConnection: true,
        notifyOnSwitch: false
      });

      // 启动健康检查
      if (this.options.enableHealthCheck) {
        this.startHealthCheck();
      }

      console.log('网络切换管理器初始化完成');
    } catch (error) {
      console.error('网络切换管理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 切换网络
   */
  public async switchNetwork(
    networkName: string, 
    options: {
      validateConnection?: boolean;
      notifyOnSwitch?: boolean;
      preserveState?: boolean;
    } = {}
  ): Promise<void> {
    const {
      validateConnection = true,
      notifyOnSwitch = true,
      preserveState = false
    } = options;

    // 验证网络配置
    const validation = this.validateNetworkConfig(networkName);
    if (!validation.isValid) {
      throw new Error(`网络配置验证失败: ${validation.errors.join(', ')}`);
    }

    const previousNetwork = this.currentNetwork;
    
    // 如果已经是当前网络，直接返回
    if (this.currentNetwork === networkName && this.api?.isConnected) {
      console.log(`已经是网络: ${networkName}`);
      return;
    }

    console.log(`切换网络: ${previousNetwork} -> ${networkName}`);

    try {
      // 通知开始切换
      if (notifyOnSwitch) {
        this.emit('switchStart', {
          from: previousNetwork,
          to: networkName,
          timestamp: Date.now()
        });
      }

      // 断开当前连接
      if (!preserveState) {
        await this.disconnect();
      }

      // 更新当前网络
      this.currentNetwork = networkName;
      this.connectionStartTime = Date.now();

      // 获取网络端点
      const endpoints = this.getNetworkEndpoints(networkName);

      // 建立新连接
      await this.connect(networkName, endpoints);

      // 验证连接
      if (validateConnection) {
        await this.validateConnection();
      }

      // 更新状态
      this.updateConnectionStatus({
        isConnected: true,
        isConnecting: false,
        healthScore: 1.0
      });

      // 更新统计信息
      this.updateStatistics(true);

      // 保存到历史记录
      this.addToHistory(networkName);

      // 持久化数据
      if (this.options.enablePersistence) {
        this.savePersistenceData();
      }

      // 通知切换完成
      if (notifyOnSwitch) {
        const config = getNetworkConfig(networkName);
        this.emit('switchComplete', {
          network: networkName,
          config,
          timestamp: Date.now(),
          connectionTime: Date.now() - this.connectionStartTime
        });
      }

      this.statistics.successfulSwitches++;
      console.log(`网络切换成功: ${networkName}`);

    } catch (error) {
      console.error(`网络切换失败: ${networkName}`, error);
      
      this.updateConnectionStatus({
        isConnected: false,
        isConnecting: false,
        healthScore: 0,
        error: error instanceof Error ? error.message : String(error)
      });

      this.updateStatistics(false);
      this.statistics.failedSwitches++;

      // 通知切换失败
      if (notifyOnSwitch) {
        this.emit('switchFailed', {
          network: networkName,
          error: error instanceof Error ? error.message : String(error),
          timestamp: Date.now()
        });
      }

      // 自动重连
      if (this.options.autoReconnect) {
        await this.scheduleReconnect();
      }

      throw error;
    }
  }

  /**
   * 获取网络端点列表
   */
  private getNetworkEndpoints(networkName: string): string[] {
    const endpoints = [
      ...getNetworkEndpoints(networkName),
      ...this.options.fallbackEndpoints
    ];

    // 添加用户偏好端点
    const preferredEndpoints = this.persistenceData.preferences.preferredEndpoints[networkName];
    if (preferredEndpoints) {
      endpoints.unshift(...preferredEndpoints);
    }

    return [...new Set(endpoints)]; // 去重
  }

  /**
   * 连接到网络
   */
  private async connect(networkName: string, endpoints: string[]): Promise<void> {
    let lastError: Error | null = null;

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
          }, CONNECTION_CONFIG.TIMEOUT.LONG);

          this.wsProvider!.connect().then(() => {
            clearTimeout(timeoutId);
            resolve(new ApiPromise({ provider: this.wsProvider! }));
          }).catch(reject);
        });

        // 等待连接
        this.api = await connectionPromise;
        await this.api.isReady;

        console.log(`连接成功: ${endpoint}`);
        this.statistics.totalConnections++;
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

    throw new Error(`所有端点连接失败，最后错误: ${lastError?.message}`);
  }

  /**
   * 验证连接
   */
  private async validateConnection(): Promise<void> {
    if (!this.api || !this.api.isConnected) {
      throw new Error('API 未连接');
    }

    try {
      // 获取最新区块
      const blockHash = await this.api.rpc.chain.getBlockHash();
      if (!blockHash) {
        throw new Error('无法获取最新区块');
      }

      // 获取网络属性
      const properties = await this.api.rpc.system.properties();
      if (!properties) {
        throw new Error('无法获取网络属性');
      }

      // 更新最后连接时间
      this.persistenceData.lastConnected = Date.now();

      console.log('连接验证成功');
    } catch (error) {
      throw new Error(`连接验证失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 断开连接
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
   * 自动重连
   */
  private async scheduleReconnect(): Promise<void> {
    if (this.reconnectAttempts >= this.options.maxReconnectAttempts!) {
      console.log('达到最大重连次数，停止重连');
      this.emit('reconnectFailed', {
        attempts: this.reconnectAttempts,
        maxAttempts: this.options.maxReconnectAttempts,
        timestamp: Date.now()
      });
      return;
    }

    this.reconnectAttempts++;
    const delay = this.options.reconnectDelay! * Math.pow(2, this.reconnectAttempts - 1); // 指数退避

    console.log(`计划重连 (${this.reconnectAttempts}/${this.options.maxReconnectAttempts}), 延迟: ${delay}ms`);

    this.reconnectTimer = setTimeout(async () => {
      try {
        await this.switchNetwork(this.currentNetwork, {
          validateConnection: true,
          notifyOnSwitch: true
        });
        this.reconnectAttempts = 0;
        console.log('重连成功');
      } catch (error) {
        console.error('重连失败:', error);
        await this.scheduleReconnect();
      }
    }, delay);
  }

  /**
   * 启动健康检查
   */
  private startHealthCheck(): void {
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
    }

    this.healthCheckTimer = setInterval(async () => {
      if (this.api?.isConnected) {
        try {
          const startTime = Date.now();
          await this.api.rpc.chain.getBlockHash();
          const responseTime = Date.now() - startTime;

          // 计算健康分数
          const healthScore = Math.max(0, 1 - (responseTime / 10000)); // 10秒为0分
          
          this.updateConnectionStatus({ healthScore });

          // 如果健康分数过低，触发重连
          if (healthScore < 0.3 && this.options.autoReconnect) {
            console.log('网络健康分数过低，尝试重连');
            await this.scheduleReconnect();
          }

        } catch (error) {
          console.warn('健康检查失败:', error);
          this.updateConnectionStatus({ 
            healthScore: 0,
            error: error instanceof Error ? error.message : String(error)
          });
        }
      }
    }, this.options.healthCheckInterval!);
  }

  /**
   * 验证网络配置
   */
  public validateNetworkConfig(networkName: string): NetworkValidationResult {
    const config = getNetworkConfig(networkName);
    const errors: string[] = [];
    const warnings: string[] = [];
    const suggestions: string[] = [];

    if (!config) {
      errors.push(`网络配置不存在: ${networkName}`);
      return { isValid: false, errors, warnings, suggestions };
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

    // 检查端点可用性
    const endpoints = getNetworkEndpoints(networkName);
    if (endpoints.length === 0) {
      warnings.push('没有配置网络端点');
      suggestions.push('请配置至少一个可用的网络端点');
    }

    // 检查是否是测试网
    if (isTestnet(networkName)) {
      suggestions.push('当前是测试网，适合开发和测试使用');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      suggestions
    };
  }

  /**
   * 获取网络信息
   */
  public getNetworkInfo(networkName?: string): NetworkInfo | null {
    const name = networkName || this.currentNetwork;
    const config = getNetworkConfig(name);
    
    if (!config) {
      return null;
    }

    const isActive = name === this.currentNetwork && this.api?.isConnected;

    return {
      name,
      displayName: getNetworkDisplayName(name),
      config,
      status: isActive ? this.connectionStatus : { isConnected: false, isConnecting: false, healthScore: 0 },
      isActive,
      endpoints: getNetworkEndpoints(name),
      features: this.getNetworkFeatures(name),
      lastConnected: name === this.currentNetwork ? this.persistenceData.lastConnected : undefined,
      healthScore: name === this.currentNetwork ? this.connectionStatus.healthScore : undefined
    };
  }

  /**
   * 获取所有网络信息
   */
  public getAllNetworksInfo(): Record<string, NetworkInfo> {
    const networks: Record<string, NetworkInfo> = {};

    Object.keys(POLKADOT_NETWORKS).forEach(networkName => {
      const info = this.getNetworkInfo(networkName);
      if (info) {
        networks[networkName] = info;
      }
    });

    return networks;
  }

  /**
   * 获取网络特性
   */
  private getNetworkFeatures(networkName: string): string[] {
    const features: string[] = ['basic-rpc'];

    if (isMainnet(networkName)) {
      features.push('mainnet');
      if (networkName === 'polkadot' || networkName === 'kusama') {
        features.push('staking', 'governance');
      }
    } else if (isTestnet(networkName)) {
      features.push('testnet', 'faucet');
    }

    if (networkName === 'assethub' || networkName === 'statemine') {
      features.push('assets', 'smart-contracts');
    }

    if (networkName === 'paseo' || networkName === 'westend' || networkName === 'rococo') {
      features.push('smart-contracts', 'xcm');
    }

    return features;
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
    return ['paseo', 'westend', 'rococo'];
  }

  /**
   * 获取推荐网络
   */
  public getRecommendedNetworks(): string[] {
    if (typeof window !== 'undefined') {
      return this.getMainnetNetworks();
    } else {
      return this.getTestnetNetworks();
    }
  }

  /**
   * 添加到历史记录
   */
  private addToHistory(networkName: string): void {
    // 移除已存在的记录
    this.networkHistory = this.networkHistory.filter(n => n !== networkName);
    // 添加到开头
    this.networkHistory.unshift(networkName);
    // 限制历史记录数量
    if (this.networkHistory.length > 10) {
      this.networkHistory = this.networkHistory.slice(0, 10);
    }
  }

  /**
   * 获取网络历史
   */
  public getNetworkHistory(): string[] {
    return [...this.networkHistory];
  }

  /**
   * 更新统计信息
   */
  private updateStatistics(success: boolean): void {
    const connectionTime = Date.now() - this.connectionStartTime;
    
    if (success) {
      // 更新平均连接时间
      this.statistics.averageConnectionTime = 
        (this.statistics.averageConnectionTime * (this.statistics.totalConnections - 1) + connectionTime) /
        this.statistics.totalConnections;
    }
  }

  /**
   * 获取统计信息
   */
  public getStatistics() {
    return { ...this.statistics };
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    // API 连接事件
    const handleApiEvent = () => {
      if (this.api) {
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
          if (this.options.autoReconnect) {
            this.scheduleReconnect();
          }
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
    };

    // 延迟设置事件处理器，确保 API 已创建
    setTimeout(handleApiEvent, 100);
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
   * 保存持久化数据
   */
  private savePersistenceData(): void {
    if (!this.options.enablePersistence) return;

    try {
      const data: PersistenceData = {
        currentNetwork: this.currentNetwork,
        lastConnected: this.persistenceData.lastConnected,
        networkHistory: this.networkHistory,
        preferences: this.persistenceData.preferences,
        statistics: this.statistics
      };

      const serialized = JSON.stringify(data);
      
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem('polkadot-network-switcher', serialized);
      } else if (typeof process !== 'undefined' && process.env) {
        // Node.js 环境可以使用文件系统或其他持久化方案
        console.log('Node.js 环境下的持久化需要额外实现');
      }
    } catch (error) {
      console.warn('保存持久化数据失败:', error);
    }
  }

  /**
   * 加载持久化数据
   */
  private loadPersistenceData(): void {
    if (!this.options.enablePersistence) return;

    try {
      let data: string | null = null;
      
      if (typeof window !== 'undefined' && window.localStorage) {
        data = localStorage.getItem('polkadot-network-switcher');
      } else if (typeof process !== 'undefined' && process.env) {
        // Node.js 环境
        console.log('Node.js 环境下的持久化加载需要额外实现');
      }

      if (data) {
        const parsed = JSON.parse(data) as PersistenceData;
        this.persistenceData = { ...this.persistenceData, ...parsed };
        this.networkHistory = parsed.networkHistory || [];
        this.statistics = parsed.statistics || this.statistics;
        this.currentNetwork = parsed.currentNetwork || this.options.defaultNetwork!;
      }
    } catch (error) {
      console.warn('加载持久化数据失败:', error);
    }
  }

  /**
   * 从持久化数据恢复
   */
  private restoreFromPersistence(): void {
    // 应用保存的偏好设置
    this.options.autoReconnect = this.persistenceData.preferences.autoReconnect;
    this.options.enableHealthCheck = this.persistenceData.preferences.enableHealthCheck;
  }

  /**
   * 清除持久化数据
   */
  public clearPersistenceData(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem('polkadot-network-switcher');
    }
    
    this.persistenceData = {
      currentNetwork: this.options.defaultNetwork!,
      lastConnected: 0,
      networkHistory: [],
      preferences: {
        autoReconnect: this.options.autoReconnect,
        enableHealthCheck: this.options.enableHealthCheck,
        preferredEndpoints: {}
      },
      statistics: {
        totalConnections: 0,
        successfulSwitches: 0,
        failedSwitches: 0,
        averageConnectionTime: 0
      }
    };
    
    this.networkHistory = [];
    this.statistics = {
      totalConnections: 0,
      successfulSwitches: 0,
      failedSwitches: 0,
      averageConnectionTime: 0
    };
  }

  /**
   * 设置用户偏好
   */
  public setUserPreference(key: keyof PersistenceData['preferences'], value: any): void {
    this.persistenceData.preferences[key] = value;
    this.savePersistenceData();
  }

  /**
   * 获取用户偏好
   */
  public getUserPreference(key: keyof PersistenceData['preferences']): any {
    return this.persistenceData.preferences[key];
  }

  /**
   * 添加首选端点
   */
  public addPreferredEndpoint(networkName: string, endpoint: string): void {
    if (!this.persistenceData.preferences.preferredEndpoints[networkName]) {
      this.persistenceData.preferences.preferredEndpoints[networkName] = [];
    }
    
    const endpoints = this.persistenceData.preferences.preferredEndpoints[networkName];
    if (!endpoints.includes(endpoint)) {
      endpoints.push(endpoint);
      this.savePersistenceData();
    }
  }

  /**
   * 移除首选端点
   */
  public removePreferredEndpoint(networkName: string, endpoint: string): void {
    const endpoints = this.persistenceData.preferences.preferredEndpoints[networkName];
    if (endpoints) {
      this.persistenceData.preferences.preferredEndpoints[networkName] = 
        endpoints.filter(ep => ep !== endpoint);
      this.savePersistenceData();
    }
  }

  /**
   * 获取首选端点
   */
  public getPreferredEndpoints(networkName: string): string[] {
    return this.persistenceData.preferences.preferredEndpoints[networkName] || [];
  }

  /**
   * 获取当前网络名称
   */
  public getCurrentNetwork(): string {
    return this.currentNetwork;
  }

  /**
   * 获取当前网络配置
   */
  public getCurrentNetworkConfig(): NetworkConfig | null {
    return getNetworkConfig(this.currentNetwork);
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
   * 销毁管理器
   */
  public async destroy(): Promise<void> {
    await this.disconnect();
    
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }

    this.eventListeners.clear();
    this.reconnectAttempts = 0;
    
    if (this.options.enablePersistence) {
      this.savePersistenceData();
    }
  }
}

// 创建默认实例
export const networkSwitcher = new NetworkSwitcher();

// 便捷方法
export const createNetworkSwitcher = (options?: NetworkSwitcherOptions) => 
  new NetworkSwitcher(options);

export default networkSwitcher;
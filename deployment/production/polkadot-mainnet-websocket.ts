/**
 * 波卡主网WebSocket连接管理和故障转移机制
 * 提供高可用的WebSocket连接服务
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import { EventEmitter } from 'events';
import { POLKADOT_MAINNET_CONFIG, getMainnetEndpoint, getMainnetBackupEndpoints } from './polkadot-mainnet-config';

export interface ConnectionState {
  isConnected: boolean;
  currentEndpoint: string | null;
  attempts: number;
  lastConnected: Date | null;
  latency: number;
  error: string | null;
}

export interface FailoverConfig {
  enabled: boolean;
  maxAttempts: number;
  delay: number;
  backoffMultiplier: number;
  maxDelay: number;
  healthCheckInterval: number;
  switchOnHealthFailure: boolean;
}

export interface WebSocketOptions {
  connectionTimeout?: number;
  retryAttempts?: number;
  retryDelay?: number;
  enableHealthCheck?: boolean;
  enableMetrics?: boolean;
  maxConnections?: number;
}

export class PolkadotMainnetWebSocketManager extends EventEmitter {
  private api: ApiPromise | null = null;
  private wsProvider: WsProvider | null = null;
  private connectionState: ConnectionState;
  private failoverConfig: FailoverConfig;
  private healthCheckTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private currentEndpointIndex = 0;
  private endpoints: string[];
  private metrics: {
    connections: number;
    disconnections: number;
    reconnections: number;
    failures: number;
    averageLatency: number;
    totalRequests: number;
    successfulRequests: number;
  };

  constructor(options: WebSocketOptions = {}) {
    super();
    
    this.connectionState = {
      isConnected: false,
      currentEndpoint: null,
      attempts: 0,
      lastConnected: null,
      latency: 0,
      error: null
    };

    this.failoverConfig = {
      enabled: true,
      maxAttempts: POLKADOT_MAINNET_CONFIG.connectionOptions.retryAttempts || 8,
      delay: POLKADOT_MAINNET_CONFIG.websocketConfig.reconnect.delay || 3000,
      backoffMultiplier: POLKADOT_MAINNET_CONFIG.websocketConfig.reconnect.backoffMultiplier || 1.5,
      maxDelay: POLKADOT_MAINNET_CONFIG.websocketConfig.reconnect.maxDelay || 60000,
      healthCheckInterval: POLKADOT_MAINNET_CONFIG.monitoringConfig.metricsInterval || 20000,
      switchOnHealthFailure: true
    };

    this.endpoints = [
      getMainnetEndpoint(),
      ...getMainnetBackupEndpoints()
    ];

    this.metrics = {
      connections: 0,
      disconnections: 0,
      reconnections: 0,
      failures: 0,
      averageLatency: 0,
      totalRequests: 0,
      successfulRequests: 0
    };

    // 合并配置
    Object.assign(this.failoverConfig, options);
  }

  /**
   * 连接到Polkadot主网
   */
  async connect(endpoint?: string): Promise<ApiPromise> {
    try {
      const wsEndpoint = endpoint || this.getNextEndpoint();
      
      this.updateConnectionState({
        currentEndpoint: wsEndpoint,
        attempts: this.connectionState.attempts + 1,
        error: null
      });

      // 创建WebSocket提供者
      this.wsProvider = new WsProvider(wsEndpoint, {
        connectionTimeout: POLKADOT_MAINNET_CONFIG.websocketConfig.connectionTimeout || 15000,
        ...POLKADOT_MAINNET_CONFIG.websocketConfig
      });

      // 创建API实例
      this.api = new ApiPromise({
        provider: this.wsProvider,
        ...POLKADOT_MAINNET_CONFIG.connectionOptions
      });

      // 设置事件监听器
      this.setupEventListeners();

      // 连接到网络
      await this.api.connect();
      
      // 验证连接
      await this.validateConnection();
      
      // 更新连接状态
      this.updateConnectionState({
        isConnected: true,
        lastConnected: new Date(),
        attempts: 0
      });

      this.metrics.connections++;
      this.emit('connected', { endpoint: wsEndpoint, latency: this.connectionState.latency });
      
      // 启动健康检查
      if (this.failoverConfig.enabled && this.failoverConfig.healthCheckInterval > 0) {
        this.startHealthCheck();
      }

      return this.api;
    } catch (error) {
      this.handleConnectionError(error as Error);
      throw error;
    }
  }

  /**
   * 断开连接
   */
  async disconnect(): Promise<void> {
    try {
      if (this.healthCheckTimer) {
        clearInterval(this.healthCheckTimer);
        this.healthCheckTimer = null;
      }

      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }

      if (this.api) {
        await this.api.disconnect();
        this.api = null;
      }

      if (this.wsProvider) {
        this.wsProvider = null;
      }

      this.updateConnectionState({
        isConnected: false,
        currentEndpoint: null,
        attempts: 0
      });

      this.metrics.disconnections++;
      this.emit('disconnected');
    } catch (error) {
      console.error('断开连接时发生错误:', error);
    }
  }

  /**
   * 获取下一个端点
   */
  private getNextEndpoint(): string {
    if (this.currentEndpointIndex >= this.endpoints.length) {
      this.currentEndpointIndex = 0;
    }
    return this.endpoints[this.currentEndpointIndex++];
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    if (!this.api) return;

    this.api.on('connected', () => {
      console.log(`已连接到: ${this.connectionState.currentEndpoint}`);
      this.emit('connected', { endpoint: this.connectionState.currentEndpoint });
    });

    this.api.on('disconnected', () => {
      console.log(`连接断开: ${this.connectionState.currentEndpoint}`);
      this.metrics.disconnections++;
      this.emit('disconnected');
      
      if (this.failoverConfig.enabled) {
        this.scheduleReconnect();
      }
    });

    this.api.on('error', (error) => {
      console.error(`连接错误:`, error);
      this.metrics.failures++;
      this.emit('error', error);
      
      if (this.failoverConfig.enabled) {
        this.scheduleReconnect();
      }
    });

    this.api.on('ready', () => {
      console.log('API已准备就绪');
      this.emit('ready');
    });
  }

  /**
   * 验证连接
   */
  private async validateConnection(): Promise<void> {
    if (!this.api) {
      throw new Error('API未初始化');
    }

    try {
      // 测试基本连接
      const [blockHash, properties] = await Promise.all([
        this.api.rpc.chain.getBlockHash(),
        this.api.rpc.system.properties()
      ]);

      if (!blockHash || !properties) {
        throw new Error('连接验证失败');
      }

      // 测试延迟
      const startTime = Date.now();
      await this.api.rpc.chain.getBlock();
      this.connectionState.latency = Date.now() - startTime;

      console.log(`连接验证成功，延迟: ${this.connectionState.latency}ms`);
    } catch (error) {
      throw new Error(`连接验证失败: ${error}`);
    }
  }

  /**
   * 处理连接错误
   */
  private handleConnectionError(error: Error): void {
    this.updateConnectionState({
      isConnected: false,
      error: error.message
    });

    this.metrics.failures++;
    this.emit('error', error);

    if (this.failoverConfig.enabled && this.connectionState.attempts < this.failoverConfig.maxAttempts) {
      this.scheduleReconnect();
    }
  }

  /**
   * 安排重连
   */
  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      return;
    }

    const delay = Math.min(
      this.failoverConfig.delay * Math.pow(this.failoverConfig.backoffMultiplier, this.connectionState.attempts),
      this.failoverConfig.maxDelay
    );

    console.log(`${delay}ms后尝试重连...`);
    
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      
      try {
        await this.connect();
        this.metrics.reconnections++;
      } catch (error) {
        console.error('重连失败:', error);
        
        if (this.connectionState.attempts < this.failoverConfig.maxAttempts) {
          this.scheduleReconnect();
        } else {
          this.emit('maxRetriesReached', error);
        }
      }
    }, delay);
  }

  /**
   * 启动健康检查
   */
  private startHealthCheck(): void {
    this.healthCheckTimer = setInterval(async () => {
      if (!this.api || !this.connectionState.isConnected) {
        return;
      }

      try {
        const startTime = Date.now();
        await this.api.rpc.system.health();
        const latency = Date.now() - startTime;
        
        this.updateConnectionState({ latency });

        // 检查延迟阈值
        if (latency > POLKADOT_MAINNET_CONFIG.monitoringConfig.alerts.latencyThreshold) {
          this.emit('highLatency', { latency, threshold: POLKADOT_MAINNET_CONFIG.monitoringConfig.alerts.latencyThreshold });
        }

        // 如果启用了故障转移且延迟过高，切换端点
        if (this.failoverConfig.switchOnHealthFailure && 
            latency > POLKADOT_MAINNET_CONFIG.monitoringConfig.alerts.latencyThreshold * 2) {
          console.log('延迟过高，尝试切换端点');
          await this.switchEndpoint();
        }

      } catch (error) {
        console.error('健康检查失败:', error);
        this.emit('healthCheckFailed', error);
        
        if (this.failoverConfig.switchOnHealthFailure) {
          await this.switchEndpoint();
        }
      }
    }, this.failoverConfig.healthCheckInterval);
  }

  /**
   * 切换到下一个端点
   */
  async switchEndpoint(): Promise<void> {
    if (!this.api) {
      throw new Error('API未初始化');
    }

    const currentEndpoint = this.connectionState.currentEndpoint;
    const nextEndpoint = this.getNextEndpoint();
    
    if (currentEndpoint === nextEndpoint) {
      console.log('没有可用的备用端点');
      return;
    }

    console.log(`切换端点: ${currentEndpoint} -> ${nextEndpoint}`);
    
    try {
      await this.disconnect();
      await this.connect(nextEndpoint);
      this.emit('endpointSwitched', { from: currentEndpoint, to: nextEndpoint });
    } catch (error) {
      console.error('端点切换失败:', error);
      
      // 尝试下一个端点
      if (this.connectionState.attempts < this.failoverConfig.maxAttempts) {
        await this.switchEndpoint();
      }
    }
  }

  /**
   * 更新连接状态
   */
  private updateConnectionState(updates: Partial<ConnectionState>): void {
    this.connectionState = { ...this.connectionState, ...updates };
    this.emit('stateChanged', this.connectionState);
  }

  /**
   * 获取当前连接状态
   */
  getConnectionState(): ConnectionState {
    return { ...this.connectionState };
  }

  /**
   * 获取API实例
   */
  getApi(): ApiPromise | null {
    return this.api;
  }

  /**
   * 获取指标
   */
  getMetrics() {
    return {
      ...this.metrics,
      successRate: this.metrics.totalRequests > 0 
        ? (this.metrics.successfulRequests / this.metrics.totalRequests) * 100 
        : 0,
      currentLatency: this.connectionState.latency,
      uptime: this.connectionState.lastConnected 
        ? Date.now() - this.connectionState.lastConnected.getTime() 
        : 0
    };
  }

  /**
   * 执行RPC请求
   */
  async rpc<T>(method: string, params: any[] = []): Promise<T> {
    if (!this.api) {
      throw new Error('API未连接');
    }

    this.metrics.totalRequests++;

    try {
      const startTime = Date.now();
      const result = await (this.api.rpc as any)[method](...params);
      const duration = Date.now() - startTime;
      
      this.metrics.successfulRequests++;
      
      // 更新平均延迟
      this.metrics.averageLatency = 
        (this.metrics.averageLatency * (this.metrics.successfulRequests - 1) + duration) / 
        this.metrics.successfulRequests;

      return result;
    } catch (error) {
      this.metrics.failures++;
      throw error;
    }
  }

  /**
   * 批量健康检查
   */
  async batchHealthCheck(): Promise<{ [endpoint: string]: boolean }> {
    const results: { [endpoint: string]: boolean } = {};

    for (const endpoint of this.endpoints) {
      try {
        const response = await fetch(endpoint.replace('wss://', 'https://'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            method: 'system_health',
            params: [],
            id: 1
          }),
          signal: AbortSignal.timeout(10000)
        });
        
        results[endpoint] = response.ok;
      } catch (error) {
        results[endpoint] = false;
      }
    }

    return results;
  }

  /**
   * 获取最佳端点
   */
  async getBestEndpoint(): Promise<string> {
    const healthResults = await this.batchHealthCheck();
    const healthyEndpoints = Object.entries(healthResults)
      .filter(([, healthy]) => healthy)
      .map(([endpoint]) => endpoint);

    if (healthyEndpoints.length === 0) {
      throw new Error('没有可用的健康端点');
    }

    // 返回第一个健康的端点
    return healthyEndpoints[0];
  }
}

// 导出单例实例
export const polkadotMainnetWebSocket = new PolkadotMainnetWebSocketManager();

// 导出便捷方法
export const connectToPolkadotMainnet = (options?: WebSocketOptions): Promise<ApiPromise> => {
  return polkadotMainnetWebSocket.connect();
};

export const disconnectFromPolkadotMainnet = (): Promise<void> => {
  return polkadotMainnetWebSocket.disconnect();
};

export const getPolkadotMainnetApi = (): ApiPromise | null => {
  return polkadotMainnetWebSocket.getApi();
};

export const getPolkadotMainnetConnectionState = (): ConnectionState => {
  return polkadotMainnetWebSocket.getConnectionState();
};

export default PolkadotMainnetWebSocketManager;
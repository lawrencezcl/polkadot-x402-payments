/**
 * Polkadot.js API管理器
 * 负责管理Polkadot网络连接、错误处理和重连机制
 */

import { ApiPromise, WsProvider, HttpProvider } from '@polkadot/api';
import { Keyring } from '@polkadot/keyring';
import EventEmitter from 'eventemitter3';
import LRUCache from 'lru-cache';
import { ConnectionManager } from './connection-manager';
import { ErrorHandler } from './error-handler';
import { ReconnectManager } from './reconnect-manager';
import { NetworkConfig, ConnectionStatus, ApiOptions } from './types';

export class PolkadotApiManager extends EventEmitter {
  private api: ApiPromise | null = null;
  private connectionManager: ConnectionManager;
  private errorHandler: ErrorHandler;
  private reconnectManager: ReconnectManager;
  private keyring: Keyring;
  private cache: LRUCache<string, any>;
  private isInitialized = false;

  constructor(private config: NetworkConfig) {
    super();
    
    this.connectionManager = new ConnectionManager(config);
    this.errorHandler = new ErrorHandler();
    this.reconnectManager = new ReconnectManager(this.connectionManager);
    this.keyring = new Keyring();
    
    // 初始化缓存
    this.cache = new LRUCache({
      max: 1000,
      ttl: 1000 * 60 * 5, // 5分钟
    });

    // 设置事件监听
    this.setupEventListeners();
  }

  /**
   * 初始化API连接
   */
  async initialize(): Promise<ApiPromise> {
    if (this.isInitialized && this.api) {
      return this.api;
    }

    try {
      this.emit('initializing');
      
      // 创建API实例
      this.api = await this.createApiConnection();
      
      // 等待API就绪
      await this.waitForReady();
      
      this.isInitialized = true;
      this.emit('initialized', this.api);
      
      console.log(`Polkadot API初始化成功，连接到 ${this.config.network}`);
      
      return this.api;
    } catch (error) {
      this.errorHandler.handleError(error, 'API初始化失败');
      throw error;
    }
  }

  /**
   * 创建API连接
   */
  private async createApiConnection(): Promise<ApiPromise> {
    const provider = this.createProvider();
    
    const apiOptions: ApiOptions = {
      provider,
      ...this.config.apiOptions,
    };

    const api = new ApiPromise(apiOptions);
    
    // 设置连接事件监听
    this.connectionManager.setupConnectionListeners(api);
    
    return api;
  }

  /**
   * 创建连接提供者
   */
  private createProvider(): WsProvider | HttpProvider {
    if (this.config.wsUrl) {
      return new WsProvider(this.config.wsUrl, this.config.wsOptions);
    } else if (this.config.httpUrl) {
      return new HttpProvider(this.config.httpUrl, this.config.httpOptions);
    } else {
      throw new Error('未配置WebSocket或HTTP连接地址');
    }
  }

  /**
   * 等待API就绪
   */
  private async waitForReady(): Promise<void> {
    if (!this.api) {
      throw new Error('API实例未创建');
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('API连接超时'));
      }, 30000); // 30秒超时

      this.api!.ready
        .then(() => {
          clearTimeout(timeout);
          resolve();
        })
        .catch(reject);
    });
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    // 连接状态变化
    this.connectionManager.on('statusChanged', (status: ConnectionStatus) => {
      this.emit('connectionStatusChanged', status);
      
      if (status === ConnectionStatus.CONNECTED) {
        this.emit('connected');
      } else if (status === ConnectionStatus.DISCONNECTED) {
        this.emit('disconnected');
      } else if (status === ConnectionStatus.ERROR) {
        this.emit('connectionError');
      }
    });

    // 重连事件
    this.reconnectManager.on('reconnectAttempt', (attempt: number) => {
      this.emit('reconnectAttempt', attempt);
    });

    this.reconnectManager.on('reconnected', () => {
      this.emit('reconnected');
    });

    this.reconnectManager.on('reconnectFailed', (error: Error) => {
      this.emit('reconnectFailed', error);
    });
  }

  /**
   * 获取API实例
   */
  getApi(): ApiPromise {
    if (!this.api || !this.isInitialized) {
      throw new Error('API未初始化，请先调用initialize()方法');
    }
    return this.api;
  }

  /**
   * 检查连接状态
   */
  isConnected(): boolean {
    return this.connectionManager.getStatus() === ConnectionStatus.CONNECTED;
  }

  /**
   * 手动重连
   */
  async reconnect(): Promise<void> {
    await this.reconnectManager.reconnect();
  }

  /**
   * 断开连接
   */
  async disconnect(): Promise<void> {
    if (this.api) {
      await this.api.disconnect();
      this.api = null;
      this.isInitialized = false;
      this.emit('disconnected');
    }
  }

  /**
   * 获取网络信息
   */
  async getNetworkInfo(): Promise<any> {
    const cacheKey = 'network_info';
    const cached = this.cache.get(cacheKey);
    
    if (cached) {
      return cached;
    }

    const api = this.getApi();
    
    const [chain, version, properties] = await Promise.all([
      api.rpc.system.chain(),
      api.rpc.system.version(),
      api.rpc.system.properties(),
    ]);

    const networkInfo = {
      chain: chain.toString(),
      version: version.toString(),
      properties: properties.toHuman(),
      timestamp: new Date().toISOString(),
    };

    this.cache.set(cacheKey, networkInfo);
    return networkInfo;
  }

  /**
   * 获取账户信息
   */
  async getAccountInfo(address: string): Promise<any> {
    const api = this.getApi();
    
    const [account, balance] = await Promise.all([
      api.query.system.account(address),
      api.query.system.account(address),
    ]);

    return {
      account: account.toHuman(),
      balance: balance.toHuman(),
    };
  }

  /**
   * 发送交易
   */
  async sendTransaction(
    signer: any,
    extrinsic: any,
    options: { nonce?: any; tip?: any } = {}
  ): Promise<any> {
    const api = this.getApi();
    
    try {
      this.emit('transactionSending', extrinsic);
      
      const result = await api.tx(extrinsic)
        .signAndSend(signer, options);

      this.emit('transactionSent', result);
      return result;
    } catch (error) {
      this.errorHandler.handleError(error, '交易发送失败');
      throw error;
    }
  }

  /**
   * 订阅新区块
   */
  subscribeNewBlocks(callback: (block: any) => void): () => void {
    const api = this.getApi();
    
    const unsubscribe = api.rpc.chain.subscribeNewHeads((header) => {
      callback(header.toHuman());
    });

    return unsubscribe;
  }

  /**
   * 订阅账户余额变化
   */
  subscribeBalance(
    address: string,
    callback: (balance: any) => void
  ): () => void {
    const api = this.getApi();
    
    const unsubscribe = api.query.system.account(address, (account: any) => {
      callback(account.toHuman());
    });

    return unsubscribe;
  }

  /**
   * 获取缓存的密钥
   */
  getKeyring(): Keyring {
    return this.keyring;
  }

  /**
   * 清理资源
   */
  async destroy(): Promise<void> {
    await this.disconnect();
    this.cache.clear();
    this.removeAllListeners();
  }
}

// 工厂函数，用于创建API管理器实例
export function createPolkadotApiManager(config: NetworkConfig): PolkadotApiManager {
  return new PolkadotApiManager(config);
}
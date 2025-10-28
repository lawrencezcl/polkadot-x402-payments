import { ApiPromise, WsProvider, HttpProvider } from '@polkadot/api';
import { Keyring } from '@polkadot/keyring';
import { SubstrateClientOptions, ConnectionOptions, NetworkConfig } from '../types';
import { balanceCache, blockCache, transactionCache, metadataCache } from '../utils/cache';

export class SubstrateClient {
  private api: ApiPromise | null = null;
  private provider: WsProvider | HttpProvider | null = null;
  private networkConfig: NetworkConfig | null = null;
  private keyring: Keyring | null = null;
  private isConnecting = false;
  private connectionPromise: Promise<ApiPromise> | null = null;

  constructor() {
    this.keyring = new Keyring();
  }

  /**
   * 连接到网络
   */
  async connect(
    networkConfig: NetworkConfig, 
    options: SubstrateClientOptions = {},
    connectionOptions: ConnectionOptions = {}
  ): Promise<ApiPromise> {
    if (this.isConnecting) {
      return this.connectionPromise!;
    }

    this.isConnecting = true;
    this.networkConfig = networkConfig;

    const {
      timeout = 10000,
      retryAttempts = 3,
      retryDelay = 2000,
      enableAutoConnect = true,
      maxConnections = 1
    } = connectionOptions;

    const endpoint = networkConfig.wsEndpoint || networkConfig.endpoint;
    
    this.connectionPromise = this.createConnection(endpoint, options, {
      timeout,
      retryAttempts,
      retryDelay,
      enableAutoConnect,
      maxConnections
    });

    try {
      this.api = await this.connectionPromise;
      this.setupEventHandlers();
      this.isConnecting = false;
      return this.api;
    } catch (error) {
      this.isConnecting = false;
      this.connectionPromise = null;
      throw error;
    }
  }

  /**
   * 创建连接
   */
  private async createConnection(
    endpoint: string,
    options: SubstrateClientOptions,
    connectionOptions: ConnectionOptions
  ): Promise<ApiPromise> {
    const { timeout, retryAttempts, retryDelay } = connectionOptions;

    for (let attempt = 0; attempt <= retryAttempts; attempt++) {
      try {
        // 创建提供者
        if (endpoint.startsWith('wss://') || endpoint.startsWith('ws://')) {
          this.provider = new WsProvider(endpoint, timeout);
        } else {
          this.provider = new HttpProvider(endpoint, timeout);
        }

        // 创建API实例
        const api = new ApiPromise({
          provider: this.provider,
          types: options.types,
          rpc: options.rpc,
          metadata: options.metadata,
          signedExtensions: options.signedExtensions,
          noInitWarn: options.noInitWarn
        });

        // 等待API准备就绪
        await api.isReady;
        
        // 缓存元数据
        const runtimeMetadata = await api.runtimeMetadata;
        metadataCache.set(endpoint, runtimeMetadata.toHex());

        return api;
      } catch (error) {
        console.error(`Connection attempt ${attempt + 1} failed:`, error);
        
        if (attempt === retryAttempts) {
          throw new Error(`Failed to connect after ${retryAttempts + 1} attempts: ${error}`);
        }

        // 等待重试延迟
        await new Promise(resolve => setTimeout(resolve, retryDelay * Math.pow(2, attempt)));
      }
    }

    throw new Error('Connection failed');
  }

  /**
   * 设置事件处理器
   */
  private setupEventHandlers(): void {
    if (!this.api || !this.provider) return;

    // 连接状态事件
    if ('on' in this.provider) {
      this.provider.on('connected', () => {
        console.log('Connected to network:', this.networkConfig?.name);
      });

      this.provider.on('disconnected', () => {
        console.log('Disconnected from network:', this.networkConfig?.name);
      });

      this.provider.on('error', (error) => {
        console.error('Connection error:', error);
      });
    }

    // API错误处理
    this.api.on('error', (error) => {
      console.error('API error:', error);
    });
  }

  /**
   * 断开连接
   */
  async disconnect(): Promise<void> {
    if (this.api) {
      await this.api.disconnect();
      this.api = null;
    }

    if (this.provider) {
      if ('disconnect' in this.provider) {
        await this.provider.disconnect();
      }
      this.provider = null;
    }

    this.networkConfig = null;
    this.connectionPromise = null;
    this.isConnecting = false;
  }

  /**
   * 获取API实例
   */
  getApi(): ApiPromise | null {
    return this.api;
  }

  /**
   * 获取网络配置
   */
  getNetworkConfig(): NetworkConfig | null {
    return this.networkConfig;
  }

  /**
   * 检查连接状态
   */
  isConnected(): boolean {
    return this.api !== null && this.api.isConnected;
  }

  /**
   * 获取账户余额
   */
  async getBalance(address: string): Promise<string> {
    if (!this.api) {
      throw new Error('API not initialized');
    }

    const cacheKey = `balance_${address}_${this.networkConfig?.name}`;
    const cached = balanceCache.get<string>(cacheKey);
    
    if (cached) {
      return cached;
    }

    try {
      const balance = await this.api.query.system.account(address);
      const balanceData = balance as any;
      const freeBalance = balanceData.data.free.toString();
      
      balanceCache.set(cacheKey, freeBalance);
      return freeBalance;
    } catch (error) {
      console.error('Failed to get balance:', error);
      throw error;
    }
  }

  /**
   * 获取最新区块号
   */
  async getLatestBlockNumber(): Promise<number> {
    if (!this.api) {
      throw new Error('API not initialized');
    }

    const cacheKey = `block_latest_${this.networkConfig?.name}`;
    const cached = blockCache.get<number>(cacheKey);
    
    if (cached !== undefined) {
      return cached;
    }

    try {
      const blockNumber = await this.api.query.system.number();
      const blockNum = blockNumber.toNumber();
      
      blockCache.set(cacheKey, blockNum);
      return blockNum;
    } catch (error) {
      console.error('Failed to get latest block:', error);
      throw error;
    }
  }

  /**
   * 获取区块信息
   */
  async getBlock(blockHash?: string): Promise<any> {
    if (!this.api) {
      throw new Error('API not initialized');
    }

    const cacheKey = `block_${blockHash || 'latest'}_${this.networkConfig?.name}`;
    const cached = blockCache.get<any>(cacheKey);
    
    if (cached) {
      return cached;
    }

    try {
      let block;
      if (blockHash) {
        block = await this.api.rpc.chain.getBlock(blockHash);
      } else {
        block = await this.api.rpc.chain.getBlock();
      }
      
      blockCache.set(cacheKey, block);
      return block;
    } catch (error) {
      console.error('Failed to get block:', error);
      throw error;
    }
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
    if (!this.api) {
      throw new Error('API not initialized');
    }

    try {
      // 这里需要实现具体的签名逻辑
      // 通常需要使用钱包扩展或密钥对
      const transfer = this.api.tx.balances.transfer(to, amount);
      const hash = await transfer.signAndSend(from, options);
      
      // 缓存交易哈希
      const txCacheKey = `tx_${hash.toHex()}_${this.networkConfig?.name}`;
      transactionCache.set(txCacheKey, {
        hash: hash.toHex(),
        status: 'pending',
        timestamp: Date.now()
      });

      return hash.toHex();
    } catch (error) {
      console.error('Failed to send transaction:', error);
      throw error;
    }
  }

  /**
   * 获取交易状态
   */
  async getTransactionStatus(hash: string): Promise<any> {
    const txCacheKey = `tx_${hash}_${this.networkConfig?.name}`;
    const cached = transactionCache.get<any>(txCacheKey);
    
    if (cached) {
      return cached;
    }

    if (!this.api) {
      throw new Error('API not initialized');
    }

    try {
      const result = await this.api.rpc.chain.getTransaction(hash);
      return result;
    } catch (error) {
      console.error('Failed to get transaction status:', error);
      return null;
    }
  }

  /**
   * 获取网络健康状态
   */
  async getHealthStatus(): Promise<any> {
    if (!this.api) {
      return {
        isConnected: false,
        healthScore: 0,
        error: 'API not initialized'
      };
    }

    try {
      const startTime = Date.now();
      const health = await this.api.rpc.system.health();
      const responseTime = Date.now() - startTime;

      return {
        isConnected: this.api.isConnected,
        healthScore: responseTime < 1000 ? 1 : responseTime < 5000 ? 0.8 : 0.5,
        responseTime,
        peers: health.peers.toNumber(),
        shouldHavePeers: health.shouldHavePeers
      };
    } catch (error) {
      return {
        isConnected: false,
        healthScore: 0,
        error: error.message
      };
    }
  }

  /**
   * 获取网络信息
   */
  async getNetworkInfo(): Promise<any> {
    if (!this.api) {
      throw new Error('API not initialized');
    }

    try {
      const [chain, version, properties] = await Promise.all([
        this.api.rpc.system.chain(),
        this.api.rpc.system.version(),
        this.api.rpc.system.properties()
      ]);

      return {
        chain: chain.toString(),
        version: version.toString(),
        properties: properties.toHuman()
      };
    } catch (error) {
      console.error('Failed to get network info:', error);
      throw error;
    }
  }
}
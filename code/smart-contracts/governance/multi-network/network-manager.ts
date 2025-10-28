import { NetworkConfig, NetworkStatus } from './network-config';
import Web3 from 'web3';
import { ApiPromise, WsProvider } from '@polkadot/api';

/**
 * 网络管理器接口
 */
export interface INetworkManager {
  connect(chainId: number): Promise<void>;
  disconnect(chainId: number): Promise<void>;
  getStatus(chainId: number): NetworkStatus;
  sendTransaction(chainId: number, transaction: any): Promise<string>;
  callContract(chainId: number, contract: any, method: string, params: any[]): Promise<any>;
}

/**
 * 网络连接管理器
 */
export class NetworkManager implements INetworkManager {
  private connections: Map<number, Web3 | ApiPromise> = new Map();
  private statuses: Map<number, NetworkStatus> = new Map();
  private networkConfigs: Map<number, NetworkConfig> = new Map();
  private eventListeners: Map<number, Set<Function>> = new Map();

  constructor(networkConfigs: Record<string, NetworkConfig>) {
    // 初始化网络配置
    Object.entries(networkConfigs).forEach(([name, config]) => {
      this.networkConfigs.set(config.chainId, config);
      this.statuses.set(config.chainId, {
        chainId: config.chainId,
        isConnected: false,
        blockNumber: 0,
        gasPrice: '0',
        lastUpdate: 0
      });
    });
  }

  /**
   * 连接到网络
   */
  async connect(chainId: number): Promise<void> {
    const config = this.networkConfigs.get(chainId);
    if (!config) {
      throw new Error(`未找到网络配置: ${chainId}`);
    }

    try {
      if (chainId === 0 || chainId > 1000) {
        // Polkadot 网络
        await this.connectPolkadot(chainId, config);
      } else {
        // Ethereum 兼容网络
        await this.connectEthereum(chainId, config);
      }

      this.updateStatus(chainId, {
        isConnected: true,
        lastUpdate: Date.now()
      });

      this.notifyEventListeners(chainId, 'connected', { chainId });
      console.log(`成功连接到网络: ${config.metadata.name} (${chainId})`);
    } catch (error) {
      this.updateStatus(chainId, {
        isConnected: false,
        error: error instanceof Error ? error.message : '连接失败'
      });
      throw error;
    }
  }

  /**
   * 连接到 Ethereum 兼容网络
   */
  private async connectEthereum(chainId: number, config: NetworkConfig): Promise<void> {
    const web3 = new Web3(new Web3.providers.HttpProvider(config.rpc));
    
    // 测试连接
    const blockNumber = await web3.eth.getBlockNumber();
    const gasPrice = await web3.eth.getGasPrice();

    this.connections.set(chainId, web3);
    this.updateStatus(chainId, {
      blockNumber,
      gasPrice: gasPrice.toString()
    });
  }

  /**
   * 连接到 Polkadot 网络
   */
  private async connectPolkadot(chainId: number, config: NetworkConfig): Promise<void> {
    const provider = new WsProvider(config.rpc);
    const api = new ApiPromise({ provider });

    await api.isReady;
    
    const [blockNumber, gasPrice] = await Promise.all([
      api.rpc.chain.getHeader(),
      api.rpc.chain.getBlockHash(0) // 获取创世区块信息
    ]);

    this.connections.set(chainId, api);
    this.updateStatus(chainId, {
      blockNumber: parseInt(blockNumber.number.toString()),
      gasPrice: '0' // Polkadot 使用不同的费用模型
    });
  }

  /**
   * 断开网络连接
   */
  async disconnect(chainId: number): Promise<void> {
    const connection = this.connections.get(chainId);
    if (!connection) {
      return;
    }

    try {
      if (connection instanceof Web3) {
        // 清理 Web3 连接
      } else if (connection instanceof ApiPromise) {
        // 清理 Polkadot 连接
        await connection.disconnect();
      }

      this.connections.delete(chainId);
      this.updateStatus(chainId, {
        isConnected: false,
        lastUpdate: Date.now()
      });

      this.notifyEventListeners(chainId, 'disconnected', { chainId });
      console.log(`已断开网络连接: ${chainId}`);
    } catch (error) {
      console.error(`断开网络连接失败: ${chainId}`, error);
    }
  }

  /**
   * 获取网络状态
   */
  getStatus(chainId: number): NetworkStatus {
    return this.statuses.get(chainId) || {
      chainId,
      isConnected: false,
      blockNumber: 0,
      gasPrice: '0',
      lastUpdate: 0
    };
  }

  /**
   * 获取所有网络状态
   */
  getAllStatuses(): NetworkStatus[] {
    return Array.from(this.statuses.values());
  }

  /**
   * 发送交易
   */
  async sendTransaction(chainId: number, transaction: any): Promise<string> {
    const connection = this.connections.get(chainId);
    if (!connection) {
      throw new Error(`网络未连接: ${chainId}`);
    }

    const config = this.networkConfigs.get(chainId);
    if (!config) {
      throw new Error(`未找到网络配置: ${chainId}`);
    }

    try {
      if (connection instanceof Web3) {
        // Ethereum 交易
        const receipt = await connection.eth.sendTransaction(transaction);
        return receipt.transactionHash;
      } else if (connection instanceof ApiPromise) {
        // Polkadot 交易
        const hash = await connection.tx(transaction).signAndSend(transaction.from);
        return hash.toHex();
      }

      throw new Error(`不支持的网络类型: ${chainId}`);
    } catch (error) {
      console.error(`发送交易失败: ${chainId}`, error);
      throw error;
    }
  }

  /**
   * 调用合约方法
   */
  async callContract(
    chainId: number,
    contract: any,
    method: string,
    params: any[]
  ): Promise<any> {
    const connection = this.connections.get(chainId);
    if (!connection) {
      throw new Error(`网络未连接: ${chainId}`);
    }

    try {
      if (connection instanceof Web3) {
        // Ethereum 合约调用
        return await contract.methods[method](...params).call();
      } else if (connection instanceof ApiPromise) {
        // Polkadot 合约调用
        return await contract[method](...params);
      }

      throw new Error(`不支持的网络类型: ${chainId}`);
    } catch (error) {
      console.error(`调用合约方法失败: ${chainId}.${method}`, error);
      throw error;
    }
  }

  /**
   * 监听网络事件
   */
  addEventListener(chainId: number, event: string, listener: Function): void {
    if (!this.eventListeners.has(chainId)) {
      this.eventListeners.set(chainId, new Set());
    }
    this.eventListeners.get(chainId)!.add(listener);

    // 如果是新区间监听，添加底层事件监听
    if (event === 'block') {
      this.addBlockListener(chainId, listener);
    }
  }

  /**
   * 移除事件监听
   */
  removeEventListener(chainId: number, listener: Function): void {
    const listeners = this.eventListeners.get(chainId);
    if (listeners) {
      listeners.delete(listener);
    }
  }

  /**
   * 添加区块监听
   */
  private async addBlockListener(chainId: number, listener: Function): Promise<void> {
    const connection = this.connections.get(chainId);
    if (!connection) return;

    try {
      if (connection instanceof Web3) {
        // Web3 区块监听
        const subscription = connection.eth.subscribe('newBlockHeaders', (error, blockHeader) => {
          if (!error) {
            listener({ chainId, blockNumber: blockHeader.number, blockHash: blockHeader.hash });
          }
        });
      } else if (connection instanceof ApiPromise) {
        // Polkadot 区块监听
        const unsubscribe = await connection.rpc.chain.subscribeNewHeads((header) => {
          listener({ 
            chainId, 
            blockNumber: parseInt(header.number.toString()), 
            blockHash: header.hash.toHex() 
          });
        });
      }
    } catch (error) {
      console.error(`添加区块监听失败: ${chainId}`, error);
    }
  }

  /**
   * 通知事件监听器
   */
  private notifyEventListeners(chainId: number, event: string, data: any): void {
    const listeners = this.eventListeners.get(chainId);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(event, data);
        } catch (error) {
          console.error('事件监听器执行失败:', error);
        }
      });
    }
  }

  /**
   * 更新网络状态
   */
  private updateStatus(chainId: number, updates: Partial<NetworkStatus>): void {
    const currentStatus = this.statuses.get(chainId);
    if (currentStatus) {
      const newStatus = { ...currentStatus, ...updates };
      this.statuses.set(chainId, newStatus);
    }
  }

  /**
   * 批量连接网络
   */
  async connectAll(): Promise<void> {
    const chainIds = Array.from(this.networkConfigs.keys());
    const results = await Promise.allSettled(
      chainIds.map(chainId => this.connect(chainId))
    );

    const failures = results
      .map((result, index) => ({ result, chainId: chainIds[index] }))
      .filter(({ result }) => result.status === 'rejected');

    if (failures.length > 0) {
      console.warn(`部分网络连接失败:`, failures);
    }
  }

  /**
   * 批量断开网络
   */
  async disconnectAll(): Promise<void> {
    const chainIds = Array.from(this.connections.keys());
    await Promise.allSettled(
      chainIds.map(chainId => this.disconnect(chainId))
    );
  }

  /**
   * 获取网络配置
   */
  getNetworkConfig(chainId: number): NetworkConfig | undefined {
    return this.networkConfigs.get(chainId);
  }

  /**
   * 获取所有网络配置
   */
  getAllNetworkConfigs(): NetworkConfig[] {
    return Array.from(this.networkConfigs.values());
  }

  /**
   * 检查网络连接状态
   */
  isConnected(chainId: number): boolean {
    const status = this.statuses.get(chainId);
    return status?.isConnected || false;
  }

  /**
   * 获取连接的网络数量
   */
  getConnectedCount(): number {
    return Array.from(this.statuses.values()).filter(status => status.isConnected).length;
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<{
    chainId: number;
    healthy: boolean;
    latency?: number;
    error?: string;
  }[]> {
    const results = [];

    for (const [chainId, config] of this.networkConfigs.entries()) {
      try {
        const start = Date.now();
        const connection = this.connections.get(chainId);
        
        if (!connection) {
          results.push({
            chainId,
            healthy: false,
            error: '网络未连接'
          });
          continue;
        }

        let latency: number;
        if (connection instanceof Web3) {
          await connection.eth.getBlockNumber();
          latency = Date.now() - start;
        } else if (connection instanceof ApiPromise) {
          await connection.rpc.chain.getHeader();
          latency = Date.now() - start;
        } else {
          throw new Error('不支持的网络类型');
        }

        results.push({
          chainId,
          healthy: true,
          latency
        });
      } catch (error) {
        results.push({
          chainId,
          healthy: false,
          error: error instanceof Error ? error.message : '未知错误'
        });
      }
    }

    return results;
  }
}
/**
 * 网络适配器 - 与Polkadot测试网交互
 */

import { ApiPromise, WsProvider, Keyring } from '@polkadot/api';
import { KeyringPair } from '@polkadot/keyring/types';
import { u8aToHex, hexToU8a } from '@polkadot/util';
import { decodeAddress, encodeAddress } from '@polkadot/util-crypto';
import WebSocket from 'ws';
import { X402NetworkAdapter, X402TransactionStatus, X402HealthStatus } from '../types/x402.types';
import { Logger } from '../utils/logger';

export class NetworkAdapter implements X402NetworkAdapter {
  private api: ApiPromise | null = null;
  private wsProvider: WsProvider | null = null;
  private keyring: Keyring;
  private config: any;
  private logger: Logger;
  private isConnected: boolean = false;
  private lastBlockNumber: number = 0;
  private blockSubscriptions: Map<string, (blockNumber: number) => void> = new Map();

  constructor(config: any) {
    this.config = config;
    this.logger = new Logger('NetworkAdapter');
    this.keyring = new Keyring({ type: 'sr25519' });
  }

  /**
   * 连接到网络
   */
  public async connect(): Promise<void> {
    try {
      this.logger.info('Connecting to network', { wsUrl: this.config.wsUrl });

      // 创建WebSocket提供者
      this.wsProvider = new WsProvider(this.config.wsUrl);
      
      // 创建API实例
      this.api = await ApiPromise.create({
        provider: this.wsProvider,
        types: {
          // X402特定的类型定义
          X402Payment: {
            id: 'u128',
            merchant_id: 'Text',
            amount: 'u128',
            currency: 'Text',
            description: 'Text',
            callback_url: 'Text',
            metadata: 'Json',
            expires_at: 'u64',
            created_at: 'u64',
          },
          X402Transaction: {
            id: 'u128',
            payment_id: 'u128',
            from: 'AccountId',
            to: 'AccountId',
            amount: 'u128',
            currency: 'Text',
            status: 'X402TransactionStatus',
            tx_hash: 'Hash',
            block_number: 'u32',
            confirmations: 'u32',
            required_confirmations: 'u32',
            created_at: 'u64',
            confirmed_at: 'u64',
          },
          X402TransactionStatus: {
            _enum: ['Pending', 'Confirmed', 'Failed'],
          },
        },
      });

      // 等待API连接
      await this.api.isReady;
      
      this.isConnected = true;
      this.logger.info('Connected to network successfully');

      // 订阅新区块
      await this.subscribeToBlocks((blockNumber: number) => {
        this.lastBlockNumber = blockNumber;
        this.logger.debug('New block received', { blockNumber });
      });

    } catch (error) {
      this.logger.error('Failed to connect to network', error);
      throw error;
    }
  }

  /**
   * 断开网络连接
   */
  public async disconnect(): Promise<void> {
    try {
      this.isConnected = false;
      
      // 取消所有订阅
      await this.unsubscribeFromBlocks();
      
      // 断开API连接
      if (this.api) {
        await this.api.disconnect();
        this.api = null;
      }
      
      // 断开WebSocket连接
      if (this.wsProvider) {
        await this.wsProvider.disconnect();
        this.wsProvider = null;
      }
      
      this.logger.info('Disconnected from network');

    } catch (error) {
      this.logger.error('Error disconnecting from network', error);
    }
  }

  /**
   * 获取账户余额
   */
  public async getBalance(address: string): Promise<string> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to network');
      }

      // 解析地址
      const publicKey = decodeAddress(address);
      
      // 获取账户信息
      const accountInfo = await this.api.query.system.account(publicKey);
      
      // 返回余额（最小单位）
      return accountInfo.data.free.toString();

    } catch (error) {
      this.logger.error('Failed to get balance', error);
      throw error;
    }
  }

  /**
   * 获取交易状态
   */
  public async getTransactionStatus(txHash: string): Promise<X402TransactionStatus> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to network');
      }

      // 查询交易哈希
      const txInfo = await this.api.query.system.events.at(txHash);
      
      if (!txInfo || txInfo.length === 0) {
        return {
          status: 'pending',
          confirmations: 0,
        };
      }

      // 检查交易是否成功
      const isSuccess = txInfo.some(event => 
        event.event.section === 'system' && event.event.method === 'ExtrinsicSuccess'
      );

      if (isSuccess) {
        // 获取区块号
        const header = await this.api.rpc.chain.getHeader(txHash);
        return {
          status: 'confirmed',
          blockNumber: header.number.toNumber(),
          confirmations: 1,
        };
      } else {
        return {
          status: 'failed',
          confirmations: 0,
        };
      }

    } catch (error) {
      this.logger.error('Failed to get transaction status', error);
      
      // 如果查询失败，假设交易还在处理中
      return {
        status: 'pending',
        confirmations: 0,
      };
    }
  }

  /**
   * 发送交易
   */
  public async sendTransaction(tx: any): Promise<string> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to network');
      }

      // 创建密钥对（实际应用中应该使用真实的私钥）
      const keyring = new Keyring({ type: 'sr25519' });
      const pair = keyring.addFromUri('//Alice'); // 测试用密钥

      // 构建交易
      const transfer = this.api.tx.balances.transfer(
        tx.to,
        tx.amount
      );

      // 发送交易
      const hash = await transfer.signAndSend(pair);
      
      this.logger.info('Transaction sent', { hash: hash.toHex() });
      
      return hash.toHex();

    } catch (error) {
      this.logger.error('Failed to send transaction', error);
      throw error;
    }
  }

  /**
   * 订阅新区块
   */
  public async subscribeToBlocks(callback: (blockNumber: number) => void): Promise<void> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to network');
      }

      const subscriptionId = `blocks_${Date.now()}`;
      this.blockSubscriptions.set(subscriptionId, callback);

      // 订阅链上新区块
      const unsubscribe = await this.api.rpc.chain.subscribeNewHeads((header) => {
        const blockNumber = header.number.toNumber();
        
        // 调用所有订阅者
        this.blockSubscriptions.forEach((cb) => {
          try {
            cb(blockNumber);
          } catch (error) {
            this.logger.error('Block subscription callback error', error);
          }
        });
      });

      this.logger.info('Subscribed to new blocks', { subscriptionId });

      // 返回取消订阅函数
      return unsubscribe;

    } catch (error) {
      this.logger.error('Failed to subscribe to blocks', error);
      throw error;
    }
  }

  /**
   * 取消区块订阅
   */
  public async unsubscribeFromBlocks(): Promise<void> {
    try {
      this.blockSubscriptions.clear();
      this.logger.info('Unsubscribed from blocks');
    } catch (error) {
      this.logger.error('Error unsubscribing from blocks', error);
    }
  }

  /**
   * 获取网络健康状态
   */
  public async getHealthStatus(): Promise<X402HealthStatus> {
    try {
      if (!this.api || !this.isConnected) {
        return {
          network: this.config.network || 'unknown',
          status: 'unhealthy',
          lastBlockNumber: 0,
          lastBlockTime: 0,
          latency: -1,
          activeTransactions: 0,
          errorRate: 1.0,
          uptime: 0,
          timestamp: Date.now(),
        };
      }

      // 获取最新区块信息
      const header = await this.api.rpc.chain.getHeader();
      const lastBlockNumber = header.number.toNumber();
      const lastBlockTime = Date.now(); // 简化处理

      // 计算延迟
      const start = Date.now();
      await this.api.rpc.chain.getBlockHash();
      const latency = Date.now() - start;

      // 获取活跃交易数（简化处理）
      const activeTransactions = 0;

      // 计算错误率（简化处理）
      const errorRate = 0.0;

      // 计算运行时间
      const uptime = process.uptime();

      const status = latency > 5000 ? 'unhealthy' : 
                    latency > 2000 ? 'degraded' : 'healthy';

      return {
        network: this.config.network || 'unknown',
        status,
        lastBlockNumber,
        lastBlockTime,
        latency,
        activeTransactions,
        errorRate,
        uptime,
        timestamp: Date.now(),
      };

    } catch (error) {
      this.logger.error('Failed to get health status', error);
      
      return {
        network: this.config.network || 'unknown',
        status: 'unhealthy',
        lastBlockNumber: 0,
        lastBlockTime: 0,
        latency: -1,
        activeTransactions: 0,
        errorRate: 1.0,
        uptime: 0,
        timestamp: Date.now(),
      };
    }
  }

  /**
   * 获取网络元数据
   */
  public async getNetworkMetadata(): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to network');
      }

      return {
        chain: await this.api.rpc.system.chain(),
        nodeName: await this.api.rpc.system.name(),
        nodeVersion: await this.api.rpc.system.version(),
        properties: await this.api.rpc.system.properties(),
        genesisHash: await this.api.rpc.chain.getBlockHash(0),
        tip: await this.api.rpc.chain.getBlock(),
      };

    } catch (error) {
      this.logger.error('Failed to get network metadata', error);
      throw error;
    }
  }

  /**
   * 验证地址格式
   */
  public validateAddress(address: string): boolean {
    try {
      decodeAddress(address);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 转换地址格式
   */
  public convertAddress(address: string, ss58Format?: number): string {
    try {
      const format = ss58Format || this.config.ss58Format || 42;
      return encodeAddress(address, format);
    } catch (error) {
      this.logger.error('Failed to convert address', error);
      throw error;
    }
  }

  /**
   * 获取连接状态
   */
  public isHealthy(): boolean {
    return this.isConnected && this.api !== null;
  }

  /**
   * 获取最后区块号
   */
  public getLastBlockNumber(): number {
    return this.lastBlockNumber;
  }
}
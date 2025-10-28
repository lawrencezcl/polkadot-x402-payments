/**
 * Westend测试网特定实现
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import { X402NetworkAdapter } from '../types/x402.types';
import { Logger } from '../utils/logger';
import { getTestnetConfig } from '../../config/testnet.config';

export class WestendAdapter extends NetworkAdapter {
  private logger: Logger;

  constructor() {
    const config = getTestnetConfig('westend');
    super(config);
    this.logger = new Logger('WestendAdapter');
  }

  /**
   * Westend特定的初始化
   */
  public async initialize(): Promise<void> {
    try {
      this.logger.info('Initializing Westend adapter');
      
      // Westend特定的配置
      const westendConfig = getTestnetConfig('westend');
      
      // 创建WebSocket提供者
      const wsProvider = new WsProvider(westendConfig.wsUrl);
      
      // 创建API实例
      this.api = await ApiPromise.create({
        provider: wsProvider,
        // Westend特定的类型
        types: {
          // 添加Westend特定的链上类型
          Address: 'AccountId',
          LookupSource: 'AccountId',
          AccountInfo: 'AccountInfoWithRefCount',
        },
      });

      await this.api.isReady;
      this.isConnected = true;
      
      this.logger.info('Westend adapter initialized successfully');

    } catch (error) {
      this.logger.error('Failed to initialize Westend adapter', error);
      throw error;
    }
  }

  /**
   * 获取Westend特定的网络信息
   */
  public async getWestendInfo(): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Westend');
      }

      const [chain, version, properties] = await Promise.all([
        this.api.rpc.system.chain(),
        this.api.rpc.system.version(),
        this.api.rpc.system.properties(),
      ]);

      return {
        network: 'westend',
        chain: chain.toString(),
        version: version.toString(),
        properties: {
          ss58Format: properties.ss58Format.toNumber(),
          tokenSymbol: properties.tokenSymbol.toJSON(),
          tokenDecimals: properties.tokenDecimals.toJSON(),
        },
        connected: true,
      };

    } catch (error) {
      this.logger.error('Failed to get Westend info', error);
      throw error;
    }
  }

  /**
   * Westend特定的余额查询
   */
  public async getWestendBalance(address: string): Promise<{
    free: string;
    reserved: string;
    total: string;
    formatted: string;
  }> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Westend');
      }

      const accountInfo = await this.api.query.system.account(address);
      const balance = accountInfo.data;
      
      const free = balance.free.toString();
      const reserved = balance.reserved.toString();
      const total = balance.total().toString();
      
      // 格式化余额（12位小数）
      const formatted = (parseInt(total) / Math.pow(10, 12)).toFixed(6);

      return {
        free,
        reserved,
        total,
        formatted,
      };

    } catch (error) {
      this.logger.error('Failed to get Westend balance', error);
      throw error;
    }
  }

  /**
   * Westend特定的交易发送
   */
  public async sendWestendTransaction(params: {
    from: string;
    to: string;
    amount: string;
    memo?: string;
  }): Promise<string> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Westend');
      }

      // 构建转账交易
      const tx = this.api.tx.balances.transfer(params.to, params.amount);
      
      // 如果有备注，添加到交易中
      let finalTx = tx;
      if (params.memo) {
        finalTx = this.api.tx.utility.batch([
          tx,
          this.api.tx.utility.note(params.memo)
        ]);
      }

      // 使用测试账户发送（实际应用中应该使用真实的私钥）
      const keyring = new (require('@polkadot/keyring').Keyring)({ type: 'sr25519' });
      const alice = keyring.addFromUri('//Alice');
      
      const hash = await finalTx.signAndSend(alice);
      
      this.logger.info('Westend transaction sent', { 
        hash: hash.toHex(),
        from: params.from,
        to: params.to,
        amount: params.amount,
      });

      return hash.toHex();

    } catch (error) {
      this.logger.error('Failed to send Westend transaction', error);
      throw error;
    }
  }

  /**
   * Westend特定的区块查询
   */
  public async getWestendBlock(blockHash?: string): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Westend');
      }

      const hash = blockHash || await this.api.rpc.chain.getFinalizedHead();
      const block = await this.api.rpc.chain.getBlock(hash);
      
      return {
        hash: hash.toHex(),
        number: block.block.header.number.toNumber(),
        parentHash: block.block.header.parentHash.toHex(),
        stateRoot: block.block.header.stateRoot.toHex(),
        extrinsicsRoot: block.block.header.extrinsicsRoot.toHex(),
        extrinsics: block.block.extrinsics.map((ext, index) => ({
          index,
          method: ext.method.toString(),
          signer: ext.era.isMortalEra ? ext.era.asMortalEra[0].toString() : 'system',
        })),
      };

    } catch (error) {
      this.logger.error('Failed to get Westend block', error);
      throw error;
    }
  }

  /**
   * Westend特定的事件查询
   */
  public async getWestendEvents(blockHash?: string): Promise<any[]> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Westend');
      }

      const hash = blockHash || await this.api.rpc.chain.getFinalizedHead();
      const events = await this.api.query.system.events.at(hash);
      
      return events.map((event, index) => ({
        index,
        section: event.event.section,
        method: event.event.method,
        data: event.event.data.toJSON(),
      }));

    } catch (error) {
      this.logger.error('Failed to get Westend events', error);
      throw error;
    }
  }

  /**
   * Westend特定的链上查询
   */
  public async queryWestendStorage(module: string, method: string, ...args: any[]): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Westend');
      }

      const storageKey = this.api.query[module]?.[method];
      if (!storageKey) {
        throw new Error(`Storage not found: ${module}.${method}`);
      }

      const result = await storageKey(...args);
      return result.toJSON();

    } catch (error) {
      this.logger.error('Failed to query Westend storage', error);
      throw error;
    }
  }
}
/**
 * Rococo测试网特定实现
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import { NetworkAdapter } from '../types/x402.types';
import { Logger } from '../utils/logger';
import { getTestnetConfig } from '../../config/testnet.config';

export class RococoAdapter extends NetworkAdapter {
  private logger: Logger;

  constructor() {
    const config = getTestnetConfig('rococo');
    super(config);
    this.logger = new Logger('RococoAdapter');
  }

  /**
   * Rococo特定的初始化
   */
  public async initialize(): Promise<void> {
    try {
      this.logger.info('Initializing Rococo adapter');
      
      const rococoConfig = getTestnetConfig('rococo');
      
      // 创建WebSocket提供者
      const wsProvider = new WsProvider(rococoConfig.wsUrl);
      
      // 创建API实例
      this.api = await ApiPromise.create({
        provider: wsProvider,
        // Rococo特定的类型
        types: {
          Address: 'AccountId',
          LookupSource: 'AccountId',
          AccountInfo: 'AccountInfoWithRefCount',
          // Rococo特定的parachain类型
          ParaId: 'u32',
          ValidationCode: 'Bytes',
          HeadData: 'Bytes',
        },
      });

      await this.api.isReady;
      this.isConnected = true;
      
      this.logger.info('Rococo adapter initialized successfully');

    } catch (error) {
      this.logger.error('Failed to initialize Rococo adapter', error);
      throw error;
    }
  }

  /**
   * 获取Rococo特定的网络信息
   */
  public async getRococoInfo(): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Rococo');
      }

      const [chain, version, properties, genesis] = await Promise.all([
        this.api.rpc.system.chain(),
        this.api.rpc.system.version(),
        this.api.rpc.system.properties(),
        this.api.rpc.chain.getBlockHash(0),
      ]);

      return {
        network: 'rococo',
        chain: chain.toString(),
        version: version.toString(),
        genesisHash: genesis.toHex(),
        properties: {
          ss58Format: properties.ss58Format.toNumber(),
          tokenSymbol: properties.tokenSymbol.toJSON(),
          tokenDecimals: properties.tokenDecimals.toJSON(),
        },
        connected: true,
        parachains: await this.getParachainInfo(),
      };

    } catch (error) {
      this.logger.error('Failed to get Rococo info', error);
      throw error;
    }
  }

  /**
   * 获取平行链信息
   */
  private async getParachainInfo(): Promise<any[]> {
    try {
      if (!this.api) return [];

      // 获取活跃的平行链
      const activeParachains = await this.api.query.paras.parachains();
      
      return activeParachains.map((paraId) => ({
        paraId: paraId.toNumber(),
        status: 'active',
      }));

    } catch (error) {
      this.logger.warn('Failed to get parachain info', error);
      return [];
    }
  }

  /**
   * Rococo特定的余额查询
   */
  public async getRococoBalance(address: string): Promise<{
    free: string;
    reserved: string;
    total: string;
    formatted: string;
  }> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Rococo');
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
      this.logger.error('Failed to get Rococo balance', error);
      throw error;
    }
  }

  /**
   * Rococo特定的交易发送
   */
  public async sendRococoTransaction(params: {
    from: string;
    to: string;
    amount: string;
    memo?: string;
  }): Promise<string> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Rococo');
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

      // 使用测试账户发送
      const keyring = new (require('@polkadot/keyring').Keyring)({ type: 'sr25519' });
      const alice = keyring.addFromUri('//Alice');
      
      const hash = await finalTx.signAndSend(alice);
      
      this.logger.info('Rococo transaction sent', { 
        hash: hash.toHex(),
        from: params.from,
        to: params.to,
        amount: params.amount,
      });

      return hash.toHex();

    } catch (error) {
      this.logger.error('Failed to send Rococo transaction', error);
      throw error;
    }
  }

  /**
   * Rococo特定的XCM消息发送
   */
  public async sendXCMMessage(params: {
    paraId: number;
    message: any;
  }): Promise<string> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Rococo');
      }

      // 构建XCM消息
      const xcmMessage = this.api.tx.polkadotXcm.send(
        { parents: 1, interior: { X1: [{ Parachain: params.paraId }] } },
        params.message
      );

      // 发送XCM消息
      const keyring = new (require('@polkadot/keyring').Keyring)({ type: 'sr25519' });
      const alice = keyring.addFromUri('//Alice');
      
      const hash = await xcmMessage.signAndSend(alice);
      
      this.logger.info('XCM message sent', { 
        hash: hash.toHex(),
        paraId: params.paraId,
      });

      return hash.toHex();

    } catch (error) {
      this.logger.error('Failed to send XCM message', error);
      throw error;
    }
  }

  /**
   * Rococo特定的平行链余额查询
   */
  public async getParachainBalance(address: string, paraId: number): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Rococo');
      }

      // 查询平行链上的余额
      const balance = await this.api.query.balances.account(address);
      
      return {
        paraId,
        address,
        balance: balance.toJSON(),
        formatted: (parseInt(balance.toString()) / Math.pow(10, 12)).toFixed(6),
      };

    } catch (error) {
      this.logger.error('Failed to get parachain balance', error);
      throw error;
    }
  }

  /**
   * Rococo特定的治理查询
   */
  public async getGovernanceInfo(): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Rococo');
      }

      const [activeEra, validators] = await Promise.all([
        this.api.query.staking.activeEra(),
        this.api.query.session.validators(),
      ]);

      return {
        activeEra: activeEra.toJSON(),
        validatorsCount: validators.length,
        validators: validators.map(v => v.toString()),
      };

    } catch (error) {
      this.logger.error('Failed to get governance info', error);
      throw error;
    }
  }

  /**
   * Rococo特定的链上查询
   */
  public async queryRococoStorage(module: string, method: string, ...args: any[]): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to Rococo');
      }

      const storageKey = this.api.query[module]?.[method];
      if (!storageKey) {
        throw new Error(`Storage not found: ${module}.${method}`);
      }

      const result = await storageKey(...args);
      return result.toJSON();

    } catch (error) {
      this.logger.error('Failed to query Rococo storage', error);
      throw error;
    }
  }
}
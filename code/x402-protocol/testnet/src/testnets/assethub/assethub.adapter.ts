/**
 * AssetHub测试网特定实现
 */

import { ApiPromise, WsProvider } from '@polkadot/api';
import { NetworkAdapter } from '../types/x402.types';
import { Logger } from '../utils/logger';
import { getTestnetConfig } from '../../config/testnet.config';

export class AssetHubAdapter extends NetworkAdapter {
  private logger: Logger;

  constructor() {
    const config = getTestnetConfig('assethub');
    super(config);
    this.logger = new Logger('AssetHubAdapter');
  }

  /**
   * AssetHub特定的初始化
   */
  public async initialize(): Promise<void> {
    try {
      this.logger.info('Initializing AssetHub adapter');
      
      const assetHubConfig = getTestnetConfig('assethub');
      
      // 创建WebSocket提供者
      const wsProvider = new WsProvider(assetHubConfig.wsUrl);
      
      // 创建API实例
      this.api = await ApiPromise.create({
        provider: wsProvider,
        // AssetHub特定的类型
        types: {
          Address: 'AccountId',
          LookupSource: 'AccountId',
          AccountInfo: 'AccountInfoWithRefCount',
          // AssetHub特定的资产类型
          AssetId: 'u32',
          AssetBalance: 'u128',
          AssetAccount: {
            balance: 'AssetBalance',
            status: 'AssetStatus',
            reason: 'Vec<u8>',
            extra: 'Vec<u8>',
          },
          AssetStatus: {
            _enum: ['Liquid', 'Frozen', 'Destroyed'],
          },
        },
      });

      await this.api.isReady;
      this.isConnected = true;
      
      this.logger.info('AssetHub adapter initialized successfully');

    } catch (error) {
      this.logger.error('Failed to initialize AssetHub adapter', error);
      throw error;
    }
  }

  /**
   * 获取AssetHub特定的网络信息
   */
  public async getAssetHubInfo(): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to AssetHub');
      }

      const [chain, version, properties, genesis] = await Promise.all([
        this.api.rpc.system.chain(),
        this.api.rpc.system.version(),
        this.api.rpc.system.properties(),
        this.api.rpc.chain.getBlockHash(0),
      ]);

      return {
        network: 'assethub',
        chain: chain.toString(),
        version: version.toString(),
        genesisHash: genesis.toHex(),
        properties: {
          ss58Format: properties.ss58Format.toNumber(),
          tokenSymbol: properties.tokenSymbol.toJSON(),
          tokenDecimals: properties.tokenDecimals.toJSON(),
        },
        connected: true,
        assets: await this.getAssetInfo(),
      };

    } catch (error) {
      this.logger.error('Failed to get AssetHub info', error);
      throw error;
    }
  }

  /**
   * 获取资产信息
   */
  private async getAssetInfo(): Promise<any[]> {
    try {
      if (!this.api) return [];

      // 获取系统资产列表
      const assetIds = await this.api.query.assets.asset.keys();
      
      return assetIds.map((key) => {
        const assetId = key.toHex();
        return {
          assetId,
          status: 'active',
        };
      });

    } catch (error) {
      this.logger.warn('Failed to get asset info', error);
      return [];
    }
  }

  /**
   * AssetHub特定的余额查询
   */
  public async getAssetHubBalance(address: string, assetId?: number): Promise<{
    free: string;
    reserved: string;
    total: string;
    formatted: string;
    assets?: any[];
  }> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to AssetHub');
      }

      // 查询原生资产余额
      const accountInfo = await this.api.query.system.account(address);
      const balance = accountInfo.data;
      
      const free = balance.free.toString();
      const reserved = balance.reserved.toString();
      const total = balance.total().toString();
      
      // 格式化余额（12位小数）
      const formatted = (parseInt(total) / Math.pow(10, 12)).toFixed(6);

      // 如果指定了资产ID，查询该资产的余额
      let assets;
      if (assetId !== undefined) {
        const assetAccount = await this.api.query.assets.account(assetId, address);
        assets = [{
          assetId,
          balance: assetAccount.balance?.toString() || '0',
          status: assetAccount.status?.toString() || 'none',
        }];
      }

      return {
        free,
        reserved,
        total,
        formatted,
        assets,
      };

    } catch (error) {
      this.logger.error('Failed to get AssetHub balance', error);
      throw error;
    }
  }

  /**
   * AssetHub特定的交易发送
   */
  public async sendAssetHubTransaction(params: {
    from: string;
    to: string;
    amount: string;
    memo?: string;
  }): Promise<string> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to AssetHub');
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
      
      this.logger.info('AssetHub transaction sent', { 
        hash: hash.toHex(),
        from: params.from,
        to: params.to,
        amount: params.amount,
      });

      return hash.toHex();

    } catch (error) {
      this.logger.error('Failed to send AssetHub transaction', error);
      throw error;
    }
  }

  /**
   * 资产转账
   */
  public async transferAsset(params: {
    from: string;
    to: string;
    assetId: number;
    amount: string;
  }): Promise<string> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to AssetHub');
      }

      // 构建资产转账交易
      const tx = this.api.tx.assets.transfer(params.assetId, params.to, params.amount);

      // 使用测试账户发送
      const keyring = new (require('@polkadot/keyring').Keyring)({ type: 'sr25519' });
      const alice = keyring.addFromUri('//Alice');
      
      const hash = await tx.signAndSend(alice);
      
      this.logger.info('Asset transfer sent', { 
        hash: hash.toHex(),
        assetId: params.assetId,
        from: params.from,
        to: params.to,
        amount: params.amount,
      });

      return hash.toHex();

    } catch (error) {
      this.logger.error('Failed to transfer asset', error);
      throw error;
    }
  }

  /**
   * 查询资产余额
   */
  public async getAssetBalance(address: string, assetId: number): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to AssetHub');
      }

      const assetAccount = await this.api.query.assets.account(assetId, address);
      
      return {
        assetId,
        address,
        balance: assetAccount.balance?.toString() || '0',
        status: assetAccount.status?.toString() || 'none',
        reason: assetAccount.reason?.toString() || '',
        extra: assetAccount.extra?.toString() || '',
      };

    } catch (error) {
      this.logger.error('Failed to get asset balance', error);
      throw error;
    }
  }

  /**
   * 查询资产元数据
   */
  public async getAssetMetadata(assetId: number): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to AssetHub');
      }

      const metadata = await this.api.query.assets.metadata(assetId);
      
      return {
        assetId,
        name: metadata.name.toString(),
        symbol: metadata.symbol.toString(),
        decimals: metadata.decimals.toNumber(),
        owner: metadata.owner.toString(),
      };

    } catch (error) {
      this.logger.error('Failed to get asset metadata', error);
      throw error;
    }
  }

  /**
   * AssetHub特定的链上查询
   */
  public async queryAssetHubStorage(module: string, method: string, ...args: any[]): Promise<any> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to AssetHub');
      }

      const storageKey = this.api.query[module]?.[method];
      if (!storageKey) {
        throw new Error(`Storage not found: ${module}.${method}`);
      }

      const result = await storageKey(...args);
      return result.toJSON();

    } catch (error) {
      this.logger.error('Failed to query AssetHub storage', error);
      throw error;
    }
  }

  /**
   * 获取所有资产列表
   */
  public async getAllAssets(): Promise<any[]> {
    try {
      if (!this.api || !this.isConnected) {
        throw new Error('Not connected to AssetHub');
      }

      const assetKeys = await this.api.query.assets.asset.keys();
      const assets = [];

      for (const key of assetKeys) {
        const assetId = key.toHex();
        const metadata = await this.api.query.assets.metadata(assetId);
        
        assets.push({
          assetId,
          name: metadata.name.toString(),
          symbol: metadata.symbol.toString(),
          decimals: metadata.decimals.toNumber(),
          owner: metadata.owner.toString(),
        });
      }

      return assets;

    } catch (error) {
      this.logger.error('Failed to get all assets', error);
      throw error;
    }
  }
}
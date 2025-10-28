/**
 * 区块链支付确认验证器
 * 支持多链交易的确认状态验证
 */

import { Web3 } from 'web3';
import { ApiPromise, WsProvider } from '@polkadot/api';
import { ConfigManager } from '../config/confirmation-config';
import { Logger } from '../utils/logger';

export interface TransactionData {
  hash: string;
  network: 'ethereum' | 'polkadot' | 'assethub';
  blockNumber?: number;
  status?: 'pending' | 'confirmed' | 'failed';
  confirmations?: number;
  timestamp?: number;
}

export interface ConfirmationResult {
  transactionHash: string;
  network: string;
  confirmed: boolean;
  confirmations: number;
  requiredConfirmations: number;
  blockNumber?: number;
  status: 'pending' | 'confirmed' | 'failed';
  timestamp: number;
  error?: string;
}

export interface BlockInfo {
  number: number;
  hash: string;
  timestamp: number;
  confirmations: number;
}

export class BlockchainVerifier {
  private web3?: Web3;
  private polkadotApi?: ApiPromise;
  private assethubApi?: ApiPromise;
  private config: ConfigManager;
  private logger: Logger;
  private connectionStatus: Map<string, boolean> = new Map();

  constructor(config: ConfigManager) {
    this.config = config;
    this.logger = new Logger('BlockchainVerifier');
    this.initializeConnections();
  }

  private async initializeConnections(): Promise<void> {
    try {
      // 初始化以太坊连接
      const ethConfig = this.config.getConfig().networks.ethereum;
      this.web3 = new Web3(ethConfig.rpcUrl);
      
      // 测试以太坊连接
      await this.testEthereumConnection();
      
      // 初始化Polkadot连接
      const polkadotConfig = this.config.getConfig().networks.polkadot;
      this.polkadotApi = await ApiPromise.create({
        provider: new WsProvider(polkadotConfig.endpoint)
      });
      await this.testPolkadotConnection();

      // 初始化AssetHub连接
      const assethubConfig = this.config.getConfig().networks.assethub;
      this.assethubApi = await ApiPromise.create({
        provider: new WsProvider(assethubConfig.endpoint)
      });
      await this.testAssethubConnection();

      this.logger.info('All blockchain connections initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize blockchain connections:', error);
      throw error;
    }
  }

  private async testEthereumConnection(): Promise<void> {
    try {
      const blockNumber = await this.web3!.eth.getBlockNumber();
      this.connectionStatus.set('ethereum', true);
      this.logger.info(`Ethereum connection test successful, current block: ${blockNumber}`);
    } catch (error) {
      this.connectionStatus.set('ethereum', false);
      this.logger.error('Ethereum connection test failed:', error);
      throw error;
    }
  }

  private async testPolkadotConnection(): Promise<void> {
    try {
      const blockNumber = await this.polkadotApi!.rpc.chain.getBlock();
      this.connectionStatus.set('polkadot', true);
      this.logger.info(`Polkadot connection test successful, current block: ${blockNumber}`);
    } catch (error) {
      this.connectionStatus.set('polkadot', false);
      this.logger.error('Polkadot connection test failed:', error);
      throw error;
    }
  }

  private async testAssethubConnection(): Promise<void> {
    try {
      const blockNumber = await this.assethubApi!.rpc.chain.getBlock();
      this.connectionStatus.set('assethub', true);
      this.logger.info(`AssetHub connection test successful, current block: ${blockNumber}`);
    } catch (error) {
      this.connectionStatus.set('assethub', false);
      this.logger.error('AssetHub connection test failed:', error);
      throw error;
    }
  }

  /**
   * 验证交易确认状态
   */
  public async verifyConfirmation(transactionData: TransactionData): Promise<ConfirmationResult> {
    const { hash, network } = transactionData;
    
    try {
      switch (network) {
        case 'ethereum':
          return await this.verifyEthereumConfirmation(transactionData);
        case 'polkadot':
          return await this.verifyPolkadotConfirmation(transactionData);
        case 'assethub':
          return await this.verifyAssethubConfirmation(transactionData);
        default:
          throw new Error(`Unsupported network: ${network}`);
      }
    } catch (error) {
      this.logger.error(`Failed to verify confirmation for ${network} transaction ${hash}:`, error);
      return {
        transactionHash: hash,
        network,
        confirmed: false,
        confirmations: 0,
        requiredConfirmations: this.getRequiredConfirmations(network),
        status: 'failed',
        timestamp: Date.now(),
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async verifyEthereumConfirmation(data: TransactionData): Promise<ConfirmationResult> {
    const config = this.config.getConfig().networks.ethereum;
    const requiredConfirmations = config.confirmations;

    try {
      // 获取交易详情
      const receipt = await this.web3!.eth.getTransactionReceipt(data.hash);
      
      if (!receipt) {
        return {
          transactionHash: data.hash,
          network: 'ethereum',
          confirmed: false,
          confirmations: 0,
          requiredConfirmations,
          status: 'pending',
          timestamp: Date.now()
        };
      }

      const currentBlock = await this.web3!.eth.getBlockNumber();
      const transactionBlock = receipt.blockNumber;
      const confirmations = currentBlock - transactionBlock;

      // 检查交易状态
      const status = receipt.status ? 'confirmed' : 'failed';
      const confirmed = confirmations >= requiredConfirmations && receipt.status;

      return {
        transactionHash: data.hash,
        network: 'ethereum',
        confirmed,
        confirmations,
        requiredConfirmations,
        blockNumber: transactionBlock,
        status,
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Ethereum verification failed: ${error}`);
    }
  }

  private async verifyPolkadotConfirmation(data: TransactionData): Promise<ConfirmationResult> {
    const config = this.config.getConfig().networks.polkadot;
    const requiredConfirmations = config.confirmations;

    try {
      // 获取交易哈希
      const txHash = this.polkadotApi!.createType('Hash', data.hash);
      
      // 获取交易状态
      const result = await this.polkadotApi!.rpc.chain.getTransactionExecutionResult(txHash);
      
      if (!result) {
        return {
          transactionHash: data.hash,
          network: 'polkadot',
          confirmed: false,
          confirmations: 0,
          requiredConfirmations,
          status: 'pending',
          timestamp: Date.now()
        };
      }

      const currentBlock = await this.polkadotApi!.rpc.chain.getBlock();
      const transactionBlock = result.blockNumber;
      const confirmations = currentBlock.block.header.number - transactionBlock;

      // Polkadot交易通常都是成功的，检查确认数
      const status = confirmations >= requiredConfirmations ? 'confirmed' : 'pending';
      const confirmed = confirmations >= requiredConfirmations;

      return {
        transactionHash: data.hash,
        network: 'polkadot',
        confirmed,
        confirmations,
        requiredConfirmations,
        blockNumber: transactionBlock,
        status,
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`Polkadot verification failed: ${error}`);
    }
  }

  private async verifyAssethubConfirmation(data: TransactionData): Promise<ConfirmationResult> {
    const config = this.config.getConfig().networks.assethub;
    const requiredConfirmations = config.confirmations;

    try {
      // 获取交易哈希
      const txHash = this.assethubApi!.createType('Hash', data.hash);
      
      // 获取交易状态
      const result = await this.assethubApi!.rpc.chain.getTransactionExecutionResult(txHash);
      
      if (!result) {
        return {
          transactionHash: data.hash,
          network: 'assethub',
          confirmed: false,
          confirmations: 0,
          requiredConfirmations,
          status: 'pending',
          timestamp: Date.now()
        };
      }

      const currentBlock = await this.assethubApi!.rpc.chain.getBlock();
      const transactionBlock = result.blockNumber;
      const confirmations = currentBlock.block.header.number - transactionBlock;

      const status = confirmations >= requiredConfirmations ? 'confirmed' : 'pending';
      const confirmed = confirmations >= requiredConfirmations;

      return {
        transactionHash: data.hash,
        network: 'assethub',
        confirmed,
        confirmations,
        requiredConfirmations,
        blockNumber: transactionBlock,
        status,
        timestamp: Date.now()
      };
    } catch (error) {
      throw new Error(`AssetHub verification failed: ${error}`);
    }
  }

  /**
   * 获取指定网络所需的确认数
   */
  private getRequiredConfirmations(network: string): number {
    const configs = this.config.getConfig().networks;
    
    switch (network) {
      case 'ethereum':
        return configs.ethereum.confirmations;
      case 'polkadot':
        return configs.polkadot.confirmations;
      case 'assethub':
        return configs.assethub.confirmations;
      default:
        return this.config.getConfig().confirmation.minConfirmations;
    }
  }

  /**
   * 获取连接状态
   */
  public getConnectionStatus(): Map<string, boolean> {
    return new Map(this.connectionStatus);
  }

  /**
   * 检查网络是否可用
   */
  public isNetworkAvailable(network: string): boolean {
    return this.connectionStatus.get(network) || false;
  }

  /**
   * 获取当前区块信息
   */
  public async getCurrentBlockInfo(network: string): Promise<BlockInfo | null> {
    try {
      switch (network) {
        case 'ethereum':
          const ethBlock = await this.web3!.eth.getBlock('latest');
          return {
            number: ethBlock.number,
            hash: ethBlock.hash,
            timestamp: Number(ethBlock.timestamp) * 1000,
            confirmations: 0
          };
        
        case 'polkadot':
          const polkadotBlock = await this.polkadotApi!.rpc.chain.getBlock();
          return {
            number: polkadotBlock.block.header.number,
            hash: polkadotBlock.block.header.hash.toString(),
            timestamp: Date.now(),
            confirmations: 0
          };
        
        case 'assethub':
          const assethubBlock = await this.assethubApi!.rpc.chain.getBlock();
          return {
            number: assethubBlock.block.header.number,
            hash: assethubBlock.block.header.hash.toString(),
            timestamp: Date.now(),
            confirmations: 0
          };
        
        default:
          return null;
      }
    } catch (error) {
      this.logger.error(`Failed to get block info for ${network}:`, error);
      return null;
    }
  }

  /**
   * 清理资源
   */
  public async cleanup(): Promise<void> {
    try {
      if (this.polkadotApi) {
        await this.polkadotApi.disconnect();
      }
      if (this.assethubApi) {
        await this.assethubApi.disconnect();
      }
      this.logger.info('Blockchain verifier cleanup completed');
    } catch (error) {
      this.logger.error('Error during cleanup:', error);
    }
  }
}
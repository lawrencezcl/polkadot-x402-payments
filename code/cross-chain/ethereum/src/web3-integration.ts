import Web3 from 'web3';
import { ethers } from 'ethers';
import { EthereumConfig, Web3Provider, NetworkStatus } from './types';
import { LOG_CONFIG } from './config';
import winston from 'winston';

export class Web3Integration {
  private web3: Web3;
  private ethersProvider: ethers.JsonRpcProvider;
  private config: EthereumConfig;
  private logger: winston.Logger;
  private isConnected: boolean = false;
  private networkId: number;
  private eventSubscriptions: Map<string, any> = new Map();

  constructor(config: EthereumConfig) {
    this.config = config;
    this.logger = winston.createLogger({
      level: LOG_CONFIG.level,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'logs/web3-integration.log' })
      ]
    });

    // 初始化Web3实例
    this.web3 = new Web3(new Web3.providers.HttpProvider(config.rpcUrl));
    
    // 初始化Ethers Provider
    this.ethersProvider = new ethers.JsonRpcProvider(config.rpcUrl);
    
    this.networkId = config.networkId;
    this.setupEventListeners();
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    // 连接状态监听
    this.ethersProvider.on('connected', () => {
      this.isConnected = true;
      this.logger.info('Ethereum provider connected');
    });

    this.ethersProvider.on('disconnected', () => {
      this.isConnected = false;
      this.logger.warn('Ethereum provider disconnected');
    });

    // 网络错误监听
    this.ethersProvider.on('error', (error) => {
      this.logger.error('Ethereum provider error:', error);
      this.isConnected = false;
    });
  }

  /**
   * 获取Web3实例
   */
  getWeb3(): Web3 {
    return this.web3;
  }

  /**
   * 获取Ethers Provider实例
   */
  getEthersProvider(): ethers.JsonRpcProvider {
    return this.ethersProvider;
  }

  /**
   * 获取Provider信息
   */
  getProviderInfo(): Web3Provider {
    return {
      web3: this.web3,
      ethersProvider: this.ethersProvider,
      isConnected: this.isConnected,
      networkId: this.networkId
    };
  }

  /**
   * 检查连接状态
   */
  async checkConnection(): Promise<boolean> {
    try {
      const blockNumber = await this.ethersProvider.getBlockNumber();
      this.isConnected = blockNumber > 0;
      this.logger.info(`Connection check successful, latest block: ${blockNumber}`);
      return this.isConnected;
    } catch (error) {
      this.logger.error('Connection check failed:', error);
      this.isConnected = false;
      return false;
    }
  }

  /**
   * 获取网络状态
   */
  async getNetworkStatus(): Promise<NetworkStatus> {
    try {
      const startTime = Date.now();
      const blockNumber = await this.ethersProvider.getBlockNumber();
      const gasPrice = await this.ethersProvider.getFeeData();
      const network = await this.ethersProvider.getNetwork();
      const latency = Date.now() - startTime;

      return {
        isConnected: this.isConnected,
        blockNumber,
        gasPrice: gasPrice.gasPrice?.toString() || '0',
        peerCount: 0, // 需要通过其他方式获取
        networkId: Number(network.chainId),
        lastUpdate: Date.now(),
        latency
      };
    } catch (error) {
      this.logger.error('Failed to get network status:', error);
      return {
        isConnected: false,
        blockNumber: 0,
        gasPrice: '0',
        peerCount: 0,
        networkId: 0,
        lastUpdate: Date.now()
      };
    }
  }

  /**
   * 获取账户余额
   */
  async getBalance(address: string): Promise<string> {
    try {
      const balance = await this.ethersProvider.getBalance(address);
      return balance.toString();
    } catch (error) {
      this.logger.error(`Failed to get balance for ${address}:`, error);
      throw error;
    }
  }

  /**
   * 获取代币余额
   */
  async getTokenBalance(tokenAddress: string, holderAddress: string): Promise<string> {
    try {
      const tokenContract = new ethers.Contract(
        tokenAddress,
        [
          'function balanceOf(address) view returns (uint256)',
          'function decimals() view returns (uint8)',
          'function symbol() view returns (string)'
        ],
        this.ethersProvider
      );

      const [balance, decimals] = await Promise.all([
        tokenContract.balanceOf(holderAddress),
        tokenContract.decimals()
      ]);

      return balance.toString();
    } catch (error) {
      this.logger.error(`Failed to get token balance:`, error);
      throw error;
    }
  }

  /**
   * 获取代币授权额度
   */
  async getTokenAllowance(
    tokenAddress: string,
    ownerAddress: string,
    spenderAddress: string
  ): Promise<string> {
    try {
      const tokenContract = new ethers.Contract(
        tokenAddress,
        [
          'function allowance(address, address) view returns (uint256)'
        ],
        this.ethersProvider
      );

      const allowance = await tokenContract.allowance(ownerAddress, spenderAddress);
      return allowance.toString();
    } catch (error) {
      this.logger.error(`Failed to get token allowance:`, error);
      throw error;
    }
  }

  /**
   * 估算交易Gas费用
   */
  async estimateGas(to: string, data: string, value?: string): Promise<string> {
    try {
      const tx = {
        to,
        data,
        value: value ? ethers.parseEther(value) : undefined
      };

      const gasEstimate = await this.ethersProvider.estimateGas(tx);
      return gasEstimate.toString();
    } catch (error) {
      this.logger.error('Failed to estimate gas:', error);
      throw error;
    }
  }

  /**
   * 获取当前Gas价格
   */
  async getGasPrice(): Promise<string> {
    try {
      const feeData = await this.ethersProvider.getFeeData();
      return feeData.gasPrice?.toString() || '0';
    } catch (error) {
      this.logger.error('Failed to get gas price:', error);
      throw error;
    }
  }

  /**
   * 订阅新区块
   */
  subscribeToNewBlocks(callback: (blockNumber: number) => void): string {
    const subscriptionId = `block_${Date.now()}`;
    
    const subscription = this.ethersProvider.on('block', (blockNumber) => {
      this.logger.debug(`New block received: ${blockNumber}`);
      callback(blockNumber);
    });

    this.eventSubscriptions.set(subscriptionId, subscription);
    return subscriptionId;
  }

  /**
   * 订阅交易事件
   */
  subscribeToTransaction(
    txHash: string,
    callback: (receipt: ethers.TransactionReceipt | null) => void
  ): string {
    const subscriptionId = `tx_${txHash}`;
    
    const subscription = this.ethersProvider.waitForTransaction(txHash)
      .then(receipt => {
        this.logger.info(`Transaction ${txHash} mined:`, receipt?.hash);
        callback(receipt);
      })
      .catch(error => {
        this.logger.error(`Transaction ${txHash} failed:`, error);
        callback(null);
      });

    this.eventSubscriptions.set(subscriptionId, subscription);
    return subscriptionId;
  }

  /**
   * 订阅合约事件
   */
  subscribeToContractEvents(
    contractAddress: string,
    eventName: string,
    callback: (event: any) => void
  ): string {
    const subscriptionId = `event_${contractAddress}_${eventName}_${Date.now()}`;
    
    const contract = new ethers.Contract(
      contractAddress,
      [], // ABI会在具体使用时提供
      this.ethersProvider
    );

    const subscription = contract.on(eventName, (event) => {
      this.logger.info(`Contract event ${eventName} received:`, event);
      callback(event);
    });

    this.eventSubscriptions.set(subscriptionId, subscription);
    return subscriptionId;
  }

  /**
   * 取消订阅
   */
  unsubscribe(subscriptionId: string): boolean {
    try {
      const subscription = this.eventSubscriptions.get(subscriptionId);
      if (subscription) {
        if (typeof subscription.removeListener === 'function') {
          subscription.removeAllListeners();
        }
        this.eventSubscriptions.delete(subscriptionId);
        this.logger.info(`Unsubscribed from ${subscriptionId}`);
        return true;
      }
      return false;
    } catch (error) {
      this.logger.error(`Failed to unsubscribe from ${subscriptionId}:`, error);
      return false;
    }
  }

  /**
   * 取消所有订阅
   */
  unsubscribeAll(): void {
    this.eventSubscriptions.forEach((subscription, id) => {
      try {
        if (typeof subscription.removeListener === 'function') {
          subscription.removeAllListeners();
        }
      } catch (error) {
        this.logger.warn(`Failed to clean up subscription ${id}:`, error);
      }
    });
    this.eventSubscriptions.clear();
    this.logger.info('All subscriptions cleaned up');
  }

  /**
   * 关闭连接
   */
  disconnect(): void {
    this.unsubscribeAll();
    
    if (this.ethersProvider) {
      this.ethersProvider.removeAllListeners();
    }
    
    this.isConnected = false;
    this.logger.info('Web3 integration disconnected');
  }

  /**
   * 获取网络信息
   */
  async getNetworkInfo(): Promise<any> {
    try {
      const network = await this.ethersProvider.getNetwork();
      const blockNumber = await this.ethersProvider.getBlockNumber();
      const feeData = await this.ethersProvider.getFeeData();
      
      return {
        chainId: Number(network.chainId),
        name: network.name,
        blockNumber,
        gasPrice: feeData.gasPrice?.toString(),
        maxFeePerGas: feeData.maxFeePerGas?.toString(),
        maxPriorityFeePerGas: feeData.maxPriorityFeePerGas?.toString()
      };
    } catch (error) {
      this.logger.error('Failed to get network info:', error);
      throw error;
    }
  }
}
import { ethers } from 'ethers';
import { BridgeContract, ContractInteraction, CrossChainTransaction, TransactionStatus, BridgeEvent } from './types';
import { CONTRACT_ABI, LOG_CONFIG } from './config';
import { Web3Integration } from './web3-integration';
import winston from 'winston';
import { v4 as uuidv4 } from 'uuid';

export class BridgeContractHandler {
  private contract: ethers.Contract;
  private web3Integration: Web3Integration;
  private logger: winston.Logger;
  private eventListeners: Map<string, any> = new Map();

  constructor(
    contractAddress: string,
    web3Integration: Web3Integration,
    privateKey?: string
  ) {
    this.web3Integration = web3Integration;
    this.logger = winston.createLogger({
      level: LOG_CONFIG.level,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'logs/bridge-contract.log' })
      ]
    });

    const provider = web3Integration.getEthersProvider();
    
    // 创建只读合约实例
    this.contract = new ethers.Contract(contractAddress, CONTRACT_ABI, provider);

    // 如果提供了私钥，创建可写的合约实例
    if (privateKey) {
      const wallet = new ethers.Wallet(privateKey, provider);
      this.contract = this.contract.connect(wallet);
      this.logger.info('Bridge contract initialized with writable access');
    } else {
      this.logger.info('Bridge contract initialized with read-only access');
    }
  }

  /**
   * 获取合约信息
   */
  getContractInfo(): BridgeContract {
    return {
      address: this.contract.target as string,
      abi: CONTRACT_ABI,
      methods: {
        lockAsset: (params: any) => this.contract.lockAsset,
        unlockAsset: (params: any) => this.contract.unlockAsset,
        getLockedAssets: (address: string) => this.contract.getLockedAssets,
        getTransactionStatus: (txId: string) => this.contract.getTransactionStatus,
        getBridgeFee: (amount: string) => this.contract.getBridgeFee
      }
    };
  }

  /**
   * 锁定资产（ETH或ERC20代币）
   */
  async lockAsset(
    transactionId: string,
    targetChain: string,
    recipient: string,
    tokenAddress: string,
    amount: string,
    gasLimit?: string,
    gasPrice?: string
  ): Promise<string> {
    try {
      this.logger.info(`Locking asset: ${amount} ${tokenAddress} for chain ${targetChain}`);

      const txParams = {
        to: this.contract.target,
        data: this.contract.interface.encodeFunctionData('lockAsset', [
          transactionId,
          targetChain,
          recipient,
          tokenAddress,
          ethers.parseEther(amount)
        ])
      };

      // 如果是ETH交易，需要设置value
      if (tokenAddress === '0x0000000000000000000000000000000000000000') {
        txParams.value = ethers.parseEther(amount);
      }

      let tx: ethers.TransactionResponse;

      if (gasLimit && gasPrice) {
        tx = await this.contract.lockAsset(
          transactionId,
          targetChain,
          recipient,
          tokenAddress,
          ethers.parseEther(amount),
          {
            gasLimit: parseInt(gasLimit),
            gasPrice: parseInt(gasPrice)
          }
        );
      } else {
        tx = await this.contract.lockAsset(
          transactionId,
          targetChain,
          recipient,
          tokenAddress,
          ethers.parseEther(amount)
        );
      }

      this.logger.info(`Asset lock transaction sent: ${tx.hash}`);
      
      // 等待交易确认
      const receipt = await tx.wait();
      
      this.logger.info(`Asset lock confirmed in block: ${receipt?.blockNumber}`);
      
      return tx.hash;
    } catch (error) {
      this.logger.error('Failed to lock asset:', error);
      throw error;
    }
  }

  /**
   * 解锁资产
   */
  async unlockAsset(
    transactionId: string,
    recipient: string,
    tokenAddress: string,
    amount: string,
    gasLimit?: string,
    gasPrice?: string
  ): Promise<string> {
    try {
      this.logger.info(`Unlocking asset: ${amount} ${tokenAddress} for ${recipient}`);

      let tx: ethers.TransactionResponse;

      if (gasLimit && gasPrice) {
        tx = await this.contract.unlockAsset(
          transactionId,
          recipient,
          tokenAddress,
          ethers.parseEther(amount),
          {
            gasLimit: parseInt(gasLimit),
            gasPrice: parseInt(gasPrice)
          }
        );
      } else {
        tx = await this.contract.unlockAsset(
          transactionId,
          recipient,
          tokenAddress,
          ethers.parseEther(amount)
        );
      }

      this.logger.info(`Asset unlock transaction sent: ${tx.hash}`);
      
      // 等待交易确认
      const receipt = await tx.wait();
      
      this.logger.info(`Asset unlock confirmed in block: ${receipt?.blockNumber}`);
      
      return tx.hash;
    } catch (error) {
      this.logger.error('Failed to unlock asset:', error);
      throw error;
    }
  }

  /**
   * 获取锁定资产列表
   */
  async getLockedAssets(userAddress: string): Promise<any[]> {
    try {
      this.logger.info(`Getting locked assets for ${userAddress}`);
      
      const lockedAssets = await this.contract.getLockedAssets(userAddress);
      
      this.logger.info(`Found ${lockedAssets.length} locked assets`);
      
      return lockedAssets.map((asset: any) => ({
        transactionId: asset.transactionId,
        amount: ethers.formatEther(asset.amount),
        tokenAddress: asset.tokenAddress,
        lockedAt: Number(asset.lockedAt),
        expiresAt: Number(asset.expiresAt),
        isReleased: asset.isReleased
      }));
    } catch (error) {
      this.logger.error('Failed to get locked assets:', error);
      throw error;
    }
  }

  /**
   * 获取交易状态
   */
  async getTransactionStatus(transactionId: string): Promise<{
    status: TransactionStatus;
    confirmations: number;
    blockNumber: number;
  }> {
    try {
      this.logger.info(`Getting status for transaction: ${transactionId}`);
      
      const result = await this.contract.getTransactionStatus(transactionId);
      
      const statusMap = [
        TransactionStatus.PENDING,
        TransactionStatus.CONFIRMING,
        TransactionStatus.COMPLETED,
        TransactionStatus.FAILED,
        TransactionStatus.CANCELLED
      ];
      
      const status = statusMap[Number(result.status)] || TransactionStatus.PENDING;
      const confirmations = Number(result.confirmations);
      const blockNumber = Number(result.blockNumber);
      
      this.logger.info(`Transaction ${transactionId} status: ${status}, confirmations: ${confirmations}`);
      
      return {
        status,
        confirmations,
        blockNumber
      };
    } catch (error) {
      this.logger.error('Failed to get transaction status:', error);
      throw error;
    }
  }

  /**
   * 获取桥接费用
   */
  async getBridgeFee(amount: string): Promise<string> {
    try {
      const fee = await this.contract.getBridgeFee(ethers.parseEther(amount));
      return ethers.formatEther(fee);
    } catch (error) {
      this.logger.error('Failed to get bridge fee:', error);
      throw error;
    }
  }

  /**
   * 估算锁定资产Gas费用
   */
  async estimateLockAssetGas(
    transactionId: string,
    targetChain: string,
    recipient: string,
    tokenAddress: string,
    amount: string
  ): Promise<string> {
    try {
      const gasEstimate = await this.contract.lockAsset.estimateGas(
        transactionId,
        targetChain,
        recipient,
        tokenAddress,
        ethers.parseEther(amount)
      );
      
      this.logger.info(`Estimated gas for lock asset: ${gasEstimate.toString()}`);
      
      return gasEstimate.toString();
    } catch (error) {
      this.logger.error('Failed to estimate lock asset gas:', error);
      throw error;
    }
  }

  /**
   * 估算解锁资产Gas费用
   */
  async estimateUnlockAssetGas(
    transactionId: string,
    recipient: string,
    tokenAddress: string,
    amount: string
  ): Promise<string> {
    try {
      const gasEstimate = await this.contract.unlockAsset.estimateGas(
        transactionId,
        recipient,
        tokenAddress,
        ethers.parseEther(amount)
      );
      
      this.logger.info(`Estimated gas for unlock asset: ${gasEstimate.toString()}`);
      
      return gasEstimate.toString();
    } catch (error) {
      this.logger.error('Failed to estimate unlock asset gas:', error);
      throw error;
    }
  }

  /**
   * 监听资产锁定事件
   */
  subscribeToAssetLocked(
    callback: (event: BridgeEvent) => void
  ): string {
    const listenerId = `assetLocked_${Date.now()}`;
    
    const listener = this.contract.on('AssetLocked', (
      transactionId,
      sender,
      amount,
      tokenAddress,
      targetChain,
      event
    ) => {
      const bridgeEvent: BridgeEvent = {
        event: 'AssetLocked',
        data: {
          transactionId: transactionId,
          sender: sender,
          amount: ethers.formatEther(amount),
          tokenAddress: tokenAddress,
          targetChain: targetChain
        },
        transactionHash: event.log.transactionHash,
        blockNumber: event.log.blockNumber,
        logIndex: event.log.index
      };
      
      this.logger.info('AssetLocked event received:', bridgeEvent);
      callback(bridgeEvent);
    });
    
    this.eventListeners.set(listenerId, listener);
    return listenerId;
  }

  /**
   * 监听资产解锁事件
   */
  subscribeToAssetUnlocked(
    callback: (event: BridgeEvent) => void
  ): string {
    const listenerId = `assetUnlocked_${Date.now()}`;
    
    const listener = this.contract.on('AssetUnlocked', (
      transactionId,
      recipient,
      amount,
      tokenAddress,
      event
    ) => {
      const bridgeEvent: BridgeEvent = {
        event: 'AssetUnlocked',
        data: {
          transactionId: transactionId,
          recipient: recipient,
          amount: ethers.formatEther(amount),
          tokenAddress: tokenAddress
        },
        transactionHash: event.log.transactionHash,
        blockNumber: event.log.blockNumber,
        logIndex: event.log.index
      };
      
      this.logger.info('AssetUnlocked event received:', bridgeEvent);
      callback(bridgeEvent);
    });
    
    this.eventListeners.set(listenerId, listener);
    return listenerId;
  }

  /**
   * 监听交易状态更新事件
   */
  subscribeToTransactionStatusUpdated(
    callback: (event: BridgeEvent) => void
  ): string {
    const listenerId = `txStatusUpdated_${Date.now()}`;
    
    const listener = this.contract.on('TransactionStatusUpdated', (
      transactionId,
      status,
      blockNumber,
      event
    ) => {
      const bridgeEvent: BridgeEvent = {
        event: 'TransactionStatusUpdated',
        data: {
          transactionId: transactionId,
          status: Number(status),
          blockNumber: Number(blockNumber)
        },
        transactionHash: event.log.transactionHash,
        blockNumber: event.log.blockNumber,
        logIndex: event.log.index
      };
      
      this.logger.info('TransactionStatusUpdated event received:', bridgeEvent);
      callback(bridgeEvent);
    });
    
    this.eventListeners.set(listenerId, listener);
    return listenerId;
  }

  /**
   * 取消事件监听
   */
  unsubscribe(listenerId: string): boolean {
    try {
      const listener = this.eventListeners.get(listenerId);
      if (listener) {
        listener.removeAllListeners();
        this.eventListeners.delete(listenerId);
        this.logger.info(`Unsubscribed from event listener: ${listenerId}`);
        return true;
      }
      return false;
    } catch (error) {
      this.logger.error(`Failed to unsubscribe from ${listenerId}:`, error);
      return false;
    }
  }

  /**
   * 取消所有事件监听
   */
  unsubscribeAll(): void {
    this.eventListeners.forEach((listener, id) => {
      try {
        listener.removeAllListeners();
      } catch (error) {
        this.logger.warn(`Failed to clean up event listener ${id}:`, error);
      }
    });
    this.eventListeners.clear();
    this.logger.info('All event listeners cleaned up');
  }

  /**
   * 获取合约地址
   */
  getContractAddress(): string {
    return this.contract.target as string;
  }

  /**
   * 检查合约是否可写
   */
  isWritable(): boolean {
    try {
      return this.contract.runner !== null && this.contract.runner !== undefined;
    } catch {
      return false;
    }
  }

  /**
   * 获取合约网络信息
   */
  async getContractNetwork(): Promise<any> {
    try {
      const network = await this.web3Integration.getNetworkInfo();
      return {
        address: this.contract.target,
        networkId: network.chainId,
        networkName: network.name,
        blockNumber: network.blockNumber,
        gasPrice: network.gasPrice
      };
    } catch (error) {
      this.logger.error('Failed to get contract network info:', error);
      throw error;
    }
  }
}
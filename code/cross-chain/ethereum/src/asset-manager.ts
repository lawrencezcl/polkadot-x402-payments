import { AssetLock, AssetUnlock, CrossChainTransaction, TransactionStatus } from './types';
import { Web3Integration } from './web3-integration';
import { BridgeContractHandler } from './bridge-contract';
import { LOG_CONFIG, TOKEN_CONFIGS } from './config';
import winston from 'winston';
import { v4 as uuidv4 } from 'uuid';

export class AssetManager {
  private locks: Map<string, AssetLock> = new Map();
  private unlocks: Map<string, AssetUnlock> = new Map();
  private web3Integration: Web3Integration;
  private bridgeContract: BridgeContractHandler;
  private logger: winston.Logger;

  constructor(
    web3Integration: Web3Integration,
    bridgeContract: BridgeContractHandler
  ) {
    this.web3Integration = web3Integration;
    this.bridgeContract = bridgeContract;
    this.logger = winston.createLogger({
      level: LOG_CONFIG.level,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      transports: [
        new winston.transports.Console(),
        new winston.transports.File({ filename: 'logs/asset-manager.log' })
      ]
    });

    this.setupEventListeners();
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    // 监听资产锁定事件
    this.bridgeContract.subscribeToAssetLocked((event) => {
      this.handleAssetLockedEvent(event);
    });

    // 监听资产解锁事件
    this.bridgeContract.subscribeToAssetUnlocked((event) => {
      this.handleAssetUnlockedEvent(event);
    });

    this.logger.info('Asset manager event listeners initialized');
  }

  /**
   * 处理资产锁定事件
   */
  private handleAssetLockedEvent(event: any): void {
    const { transactionId, amount, tokenAddress, lockedAt } = event.data;
    
    const assetLock: AssetLock = {
      transactionId,
      assetType: tokenAddress === '0x0000000000000000000000000000000000000000' ? 'ETH' : 'ERC20',
      amount,
      tokenAddress,
      lockedAt: Date.now(),
      expiresAt: Date.now() + (24 * 60 * 60 * 1000), // 24小时过期
      status: 'locked'
    };

    this.locks.set(transactionId, assetLock);
    this.logger.info(`Asset locked recorded: ${transactionId}`, assetLock);
  }

  /**
   * 处理资产解锁事件
   */
  private handleAssetUnlockedEvent(event: any): void {
    const { transactionId, amount, tokenAddress, unlockedAt } = event.data;
    
    const assetUnlock: AssetUnlock = {
      transactionId,
      assetType: tokenAddress === '0x0000000000000000000000000000000000000000' ? 'ETH' : 'ERC20',
      amount,
      tokenAddress,
      unlockedAt: Date.now(),
      status: 'unlocked'
    };

    this.unlocks.set(transactionId, assetUnlock);
    
    // 更新对应的锁定记录状态
    const lock = this.locks.get(transactionId);
    if (lock) {
      lock.status = 'released';
      this.locks.set(transactionId, lock);
    }

    this.logger.info(`Asset unlocked recorded: ${transactionId}`, assetUnlock);
  }

  /**
   * 锁定ETH资产
   */
  async lockETH(
    fromAddress: string,
    toAddress: string,
    targetChain: string,
    amount: string
  ): Promise<CrossChainTransaction> {
    try {
      this.logger.info(`Locking ETH: ${amount} from ${fromAddress} to ${toAddress} on ${targetChain}`);

      // 验证余额
      const balance = await this.web3Integration.getBalance(fromAddress);
      const amountWei = this.convertToWei(amount);
      
      if (BigInt(balance) < BigInt(amountWei)) {
        throw new Error('Insufficient ETH balance');
      }

      const transactionId = uuidv4();
      
      // 执行锁定操作
      const txHash = await this.bridgeContract.lockAsset(
        transactionId,
        targetChain,
        toAddress,
        '0x0000000000000000000000000000000000000000', // ETH地址
        amount
      );

      const transaction: CrossChainTransaction = {
        id: transactionId,
        fromChain: 'ethereum',
        toChain: targetChain,
        fromAddress,
        toAddress,
        amount,
        txHash,
        status: TransactionStatus.PENDING,
        timestamp: Date.now(),
        confirmations: 0,
        requiredConfirmations: 12
      };

      this.logger.info(`ETH lock initiated: ${transactionId}`, transaction);
      return transaction;
    } catch (error) {
      this.logger.error('Failed to lock ETH:', error);
      throw error;
    }
  }

  /**
   * 锁定ERC20代币
   async lockToken(
    fromAddress: string,
    toAddress: string,
    targetChain: string,
    tokenAddress: string,
    amount: string
  ): Promise<CrossChainTransaction> {
    try {
      this.logger.info(`Locking token: ${amount} ${tokenAddress} from ${fromAddress} to ${toAddress}`);

      // 验证代币余额
      const balance = await this.web3Integration.getTokenBalance(tokenAddress, fromAddress);
      const amountWei = this.convertToWei(amount);
      
      if (BigInt(balance) < BigInt(amountWei)) {
        throw new Error('Insufficient token balance');
      }

      // 验证授权额度
      const contractAddress = this.bridgeContract.getContractAddress();
      const allowance = await this.web3Integration.getTokenAllowance(
        tokenAddress,
        fromAddress,
        contractAddress
      );

      if (BigInt(allowance) < BigInt(amountWei)) {
        throw new Error('Insufficient token allowance. Please approve the contract first.');
      }

      const transactionId = uuidv4();
      
      // 执行锁定操作
      const txHash = await this.bridgeContract.lockAsset(
        transactionId,
        targetChain,
        toAddress,
        tokenAddress,
        amount
      );

      const transaction: CrossChainTransaction = {
        id: transactionId,
        fromChain: 'ethereum',
        toChain: targetChain,
        fromAddress,
        toAddress,
        amount,
        tokenAddress,
        txHash,
        status: TransactionStatus.PENDING,
        timestamp: Date.now(),
        confirmations: 0,
        requiredConfirmations: 12
      };

      this.logger.info(`Token lock initiated: ${transactionId}`, transaction);
      return transaction;
    } catch (error) {
      this.logger.error('Failed to lock token:', error);
      throw error;
    }
  }

  /**
   * 批准代币授权
   */
  async approveToken(
    tokenAddress: string,
    ownerAddress: string,
    amount: string
  ): Promise<string> {
    try {
      this.logger.info(`Approving token: ${amount} ${tokenAddress} for ${ownerAddress}`);

      const contractAddress = this.bridgeContract.getContractAddress();
      
      // 这里需要实现具体的授权交易逻辑
      // 由于需要私钥签名，这里只是一个示例
      this.logger.info(`Token approval required for contract: ${contractAddress}`);
      
      // 返回授权交易的哈希（实际实现中需要发送交易）
      return `0x${Math.random().toString(16).substr(2, 64)}`;
    } catch (error) {
      this.logger.error('Failed to approve token:', error);
      throw error;
    }
  }

  /**
   * 解锁资产（由管理员调用）
   */
  async unlockAsset(
    transactionId: string,
    recipient: string,
    tokenAddress: string,
    amount: string
  ): Promise<string> {
    try {
      this.logger.info(`Unlocking asset: ${amount} ${tokenAddress} for ${recipient}`);

      const txHash = await this.bridgeContract.unlockAsset(
        transactionId,
        recipient,
        tokenAddress,
        amount
      );

      this.logger.info(`Asset unlock initiated: ${transactionId}`, { txHash });
      return txHash;
    } catch (error) {
      this.logger.error('Failed to unlock asset:', error);
      throw error;
    }
  }

  /**
   * 获取锁定资产列表
   */
  async getLockedAssets(userAddress: string): Promise<AssetLock[]> {
    try {
      const contractLocks = await this.bridgeContract.getLockedAssets(userAddress);
      
      // 合并本地记录和合约数据
      const localLocks = Array.from(this.locks.values())
        .filter(lock => lock.status === 'locked');

      return [...contractLocks, ...localLocks];
    } catch (error) {
      this.logger.error('Failed to get locked assets:', error);
      throw error;
    }
  }

  /**
   * 获取解锁资产列表
   */
  getUnlockedAssets(userAddress?: string): AssetUnlock[] {
    const allUnlocks = Array.from(this.unlocks.values());
    
    if (userAddress) {
      // 这里需要根据用户地址过滤解锁记录
      // 实际实现中需要从事件数据中获取用户地址
      return allUnlocks;
    }
    
    return allUnlocks;
  }

  /**
   * 检查锁定状态
   */
  getLockStatus(transactionId: string): AssetLock | null {
    return this.locks.get(transactionId) || null;
  }

  /**
   * 检查解锁状态
   */
  getUnlockStatus(transactionId: string): AssetUnlock | null {
    return this.unlocks.get(transactionId) || null;
  }

  /**
   * 清理过期的锁定记录
   */
  async cleanupExpiredLocks(): Promise<void> {
    const now = Date.now();
    const expiredLocks: string[] = [];

    this.locks.forEach((lock, transactionId) => {
      if (lock.status === 'locked' && lock.expiresAt < now) {
        lock.status = 'expired';
        expiredLocks.push(transactionId);
        this.logger.info(`Lock expired: ${transactionId}`);
      }
    });

    if (expiredLocks.length > 0) {
      this.logger.info(`Cleaned up ${expiredLocks.length} expired locks`);
    }
  }

  /**
   * 获取资产统计信息
   */
  getAssetStats(): {
    totalLocks: number;
    totalUnlocks: number;
    activeLocks: number;
    expiredLocks: number;
    totalVolume: string;
  } {
    const allLocks = Array.from(this.locks.values());
    const allUnlocks = Array.from(this.unlocks.values());
    
    const activeLocks = allLocks.filter(lock => lock.status === 'locked').length;
    const expiredLocks = allLocks.filter(lock => lock.status === 'expired').length;
    
    const totalVolume = allLocks
      .reduce((sum, lock) => sum + parseFloat(lock.amount), 0)
      .toString();

    return {
      totalLocks: allLocks.length,
      totalUnlocks: allUnlocks.length,
      activeLocks,
      expiredLocks,
      totalVolume
    };
  }

  /**
   * 验证资产锁定参数
   */
  validateLockParams(
    amount: string,
    tokenAddress: string,
    fromAddress: string
  ): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 验证金额
    if (!amount || parseFloat(amount) <= 0) {
      errors.push('Invalid amount');
    }

    // 验证地址
    if (!fromAddress || !fromAddress.startsWith('0x')) {
      errors.push('Invalid from address');
    }

    // 验证代币地址
    if (tokenAddress !== '0x0000000000000000000000000000000000000000') {
      if (!tokenAddress || !tokenAddress.startsWith('0x')) {
        errors.push('Invalid token address');
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 转换金额为Wei
   */
  private convertToWei(amount: string): string {
    const amountFloat = parseFloat(amount);
    return (amountFloat * Math.pow(10, 18)).toString();
  }

  /**
   * 获取支持的代币列表
   */
  getSupportedTokens(): Array<{
    address: string;
    symbol: string;
    name: string;
    decimals: number;
  }> {
    return Object.values(TOKEN_CONFIGS);
  }

  /**
   * 导出锁定记录
   */
  exportLocks(): AssetLock[] {
    return Array.from(this.locks.values());
  }

  /**
   * 导出解锁记录
   */
  exportUnlocks(): AssetUnlock[] {
    return Array.from(this.unlocks.values());
  }

  /**
   * 导入锁定记录
   */
  importLocks(locks: AssetLock[]): void {
    locks.forEach(lock => {
      this.locks.set(lock.transactionId, lock);
    });
    this.logger.info(`Imported ${locks.length} lock records`);
  }

  /**
   * 导入解锁记录
   */
  importUnlocks(unlocks: AssetUnlock[]): void {
    unlocks.forEach(unlock => {
      this.unlocks.set(unlock.transactionId, unlock);
    });
    this.logger.info(`Imported ${unlocks.length} unlock records`);
  }
}
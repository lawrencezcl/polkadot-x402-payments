/**
 * 跨链资产锁定机制
 */

import { Contract, Signer, Provider, Wallet } from 'ethers';
import { AssetInfo, LockRequest, TransferStatus } from './types';
import { CryptoUtils, AmountUtils, ValidationUtils, Logger } from './utils';
import { TRANSFER_CONFIG } from './config';

export interface LockResult {
  success: boolean;
  txHash?: string;
  error?: string;
  estimatedTime?: number;
}

export interface LockStatus {
  isLocked: boolean;
  txHash?: string;
  confirmations: number;
  requiredConfirmations: number;
  blockNumber?: number;
  timestamp: number;
}

export class AssetLocker {
  private provider: Provider;
  private signer: Signer;
  private bridgeContracts: Map<number, Contract> = new Map();

  constructor(provider: Provider, signer: Signer) {
    this.provider = provider;
    this.signer = signer;
    this.initializeBridgeContracts();
  }

  /**
   * 初始化桥接合约
   */
  private initializeBridgeContracts(): void {
    // 这里应该根据实际部署的桥接合约地址初始化
    // 示例代码，实际部署时需要替换为真实的合约地址
    const bridgeAbi = [
      'function lockAsset(bytes32 transferId, address token, uint256 amount, address recipient, uint256 toChain) external',
      'function lockETH(bytes32 transferId, address recipient, uint256 toChain) external payable',
      'function getLockStatus(bytes32 transferId) external view returns (bool, uint256, uint256)',
      'event AssetLocked(bytes32 indexed transferId, address indexed token, uint256 amount, address indexed recipient, uint256 toChain)'
    ];

    // 示例初始化，实际使用时需要从配置文件或数据库获取
    // this.bridgeContracts.set(1, new Contract(contractAddress, bridgeAbi, this.signer));
  }

  /**
   * 锁定资产
   */
  async lockAsset(request: LockRequest): Promise<LockResult> {
    try {
      Logger.info(`开始锁定资产: ${request.transferId}`);

      // 验证请求
      const validation = this.validateLockRequest(request);
      if (!validation.isValid) {
        return {
          success: false,
          error: validation.errors.join(', ')
        };
      }

      // 检查余额
      const hasBalance = await this.checkBalance(request);
      if (!hasBalance) {
        return {
          success: false,
          error: '余额不足'
        };
      }

      // 执行锁定交易
      const txHash = await this.executeLockTransaction(request);
      if (!txHash) {
        return {
          success: false,
          error: '锁定交易失败'
        };
      }

      // 等待确认
      const estimatedTime = await this.waitForConfirmation(txHash, request.fromChain);

      Logger.info(`资产锁定成功: ${request.transferId}, txHash: ${txHash}`);

      return {
        success: true,
        txHash,
        estimatedTime
      };

    } catch (error) {
      Logger.error(`锁定资产失败: ${request.transferId}`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      };
    }
  }

  /**
   * 验证锁定请求
   */
  private validateLockRequest(request: LockRequest): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // 验证基础字段
    if (!request.transferId || !ValidationUtils.isValidTxHash(request.transferId)) {
      errors.push('无效的转移ID');
    }

    if (!request.asset || !ValidationUtils.validateAssetInfo(request.asset).isValid) {
      errors.push('无效的资产信息');
    }

    if (!AmountUtils.validateAmount(request.amount, request.asset).isValid) {
      errors.push('无效的金额');
    }

    if (!ValidationUtils.isValidAddress(request.sender)) {
      errors.push('无效的发送者地址');
    }

    if (!ValidationUtils.isValidAddress(request.recipient)) {
      errors.push('无效的接收者地址');
    }

    if (!ValidationUtils.isValidChainId(request.toChain)) {
      errors.push('无效的目标链ID');
    }

    if (!request.nonce || request.nonce.length < 32) {
      errors.push('无效的nonce');
    }

    if (!request.signature || request.signature.length < 132) {
      errors.push('无效的签名');
    }

    // 验证签名
    const transferData = {
      fromChain: request.asset.chainId,
      toChain: request.toChain,
      asset: request.asset,
      amount: request.amount,
      sender: request.sender,
      recipient: request.recipient,
      nonce: request.nonce
    };

    const messageHash = CryptoUtils.calculateTransferHash(transferData);
    const isValidSignature = CryptoUtils.verifySignature(messageHash, request.signature, request.sender);

    if (!isValidSignature) {
      errors.push('签名验证失败');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 检查余额
   */
  private async checkBalance(request: LockRequest): Promise<boolean> {
    try {
      const walletAddress = await this.signer.getAddress();
      
      if (request.asset.contractAddress) {
        // ERC-20代币
        const tokenContract = new Contract(
          request.asset.contractAddress,
          ['function balanceOf(address) view returns (uint256)'],
          this.provider
        );

        const balance = await tokenContract.balanceOf(walletAddress);
        const requiredAmount = AmountUtils.parseAmount(request.amount, request.asset.decimals);
        
        return BigInt(balance.toString()) >= BigInt(requiredAmount);
      } else {
        // 原生币
        const balance = await this.provider.getBalance(walletAddress);
        const requiredAmount = AmountUtils.parseAmount(request.amount, request.asset.decimals);
        
        return balance >= BigInt(requiredAmount);
      }
    } catch (error) {
      Logger.error('检查余额失败', error);
      return false;
    }
  }

  /**
   * 执行锁定交易
   */
  private async executeLockTransaction(request: LockRequest): Promise<string | null> {
    try {
      const bridgeContract = this.bridgeContracts.get(request.asset.chainId);
      if (!bridgeContract) {
        throw new Error(`未找到链 ${request.asset.chainId} 的桥接合约`);
      }

      const transferId = request.transferId;
      const amount = AmountUtils.parseAmount(request.amount, request.asset.decimals);
      const recipient = request.recipient;
      const toChain = request.toChain;

      let tx;
      if (request.asset.contractAddress) {
        // ERC-20代币锁定
        tx = await bridgeContract.lockAsset(
          transferId,
          request.asset.contractAddress,
          amount,
          recipient,
          toChain
        );
      } else {
        // 原生币锁定
        tx = await bridgeContract.lockETH(
          transferId,
          recipient,
          toChain,
          { value: amount }
        );
      }

      Logger.info(`锁定交易已提交: ${tx.hash}`);
      return tx.hash;

    } catch (error) {
      Logger.error('执行锁定交易失败', error);
      throw error;
    }
  }

  /**
   * 等待确认
   */
  private async waitForConfirmation(txHash: string, chainId: number): Promise<number> {
    try {
      const receipt = await this.provider.waitForTransaction(txHash);
      if (!receipt) {
        throw new Error('交易未确认');
      }

      Logger.info(`交易确认: ${txHash}, block: ${receipt.blockNumber}`);
      return receipt.blockNumber || 0;

    } catch (error) {
      Logger.error('等待交易确认失败', error);
      throw error;
    }
  }

  /**
   * 获取锁定状态
   */
  async getLockStatus(transferId: string, chainId: number): Promise<LockStatus> {
    try {
      const bridgeContract = this.bridgeContracts.get(chainId);
      if (!bridgeContract) {
        throw new Error(`未找到链 ${chainId} 的桥接合约`);
      }

      const [isLocked, confirmations, blockNumber] = await bridgeContract.getLockStatus(transferId);
      
      return {
        isLocked,
        txHash: undefined, // 需要从事件日志中获取
        confirmations: Number(confirmations),
        requiredConfirmations: TRANSFER_CONFIG.BATCH_SIZE,
        blockNumber: Number(blockNumber),
        timestamp: Date.now()
      };

    } catch (error) {
      Logger.error(`获取锁定状态失败: ${transferId}`, error);
      throw error;
    }
  }

  /**
   * 检查锁定是否完成
   */
  async checkLockCompletion(transferId: string, chainId: number): Promise<boolean> {
    try {
      const status = await this.getLockStatus(transferId, chainId);
      return status.isLocked && status.confirmations >= status.requiredConfirmations;
    } catch (error) {
      Logger.error(`检查锁定完成失败: ${transferId}`, error);
      return false;
    }
  }

  /**
   * 取消锁定（如果支持）
   */
  async cancelLock(transferId: string, chainId: number): Promise<boolean> {
    try {
      Logger.info(`尝试取消锁定: ${transferId}`);
      
      // 这里应该实现取消锁定的逻辑
      // 具体实现取决于桥接合约的设计
      
      return true;
    } catch (error) {
      Logger.error(`取消锁定失败: ${transferId}`, error);
      return false;
    }
  }

  /**
   * 批量锁定
   */
  async batchLock(requests: LockRequest[]): Promise<LockResult[]> {
    const results: LockResult[] = [];
    
    for (const request of requests) {
      try {
        const result = await this.lockAsset(request);
        results.push(result);
        
        // 添加延迟以避免交易冲突
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        results.push({
          success: false,
          error: error instanceof Error ? error.message : '未知错误'
        });
      }
    }

    return results;
  }

  /**
   * 获取锁定历史
   */
  async getLockHistory(
    address: string,
    startBlock?: number,
    endBlock?: number
  ): Promise<Array<{
    transferId: string;
    txHash: string;
    blockNumber: number;
    timestamp: number;
    amount: string;
    asset: string;
  }>> {
    try {
      // 这里应该查询区块链事件日志
      // 返回锁定历史记录
      
      return [];
    } catch (error) {
      Logger.error('获取锁定历史失败', error);
      return [];
    }
  }
}
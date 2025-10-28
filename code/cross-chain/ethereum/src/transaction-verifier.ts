import { ethers } from 'ethers';
import { 
  CrossChainTransaction, 
  TransactionStatus, 
  ValidationResult, 
  VerificationOptions 
} from './types';
import { Web3Integration } from './web3-integration';
import { BridgeContractHandler } from './bridge-contract';
import { LOG_CONFIG } from './config';
import winston from 'winston';

export class TransactionVerifier {
  private web3Integration: Web3Integration;
  private bridgeContract: BridgeContractHandler;
  private logger: winston.Logger;
  private verificationCache: Map<string, ValidationResult> = new Map();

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
        new winston.transports.File({ filename: 'logs/transaction-verifier.log' })
      ]
    });
  }

  /**
   * 验证跨链交易
   */
  async verifyTransaction(
    transaction: CrossChainTransaction,
    options: VerificationOptions = {
      requireConfirmations: true,
      checkBalance: true,
      timeout: 300000
    }
  ): Promise<ValidationResult> {
    const cacheKey = `${transaction.id}_${JSON.stringify(options)}`;
    
    // 检查缓存
    const cached = this.verificationCache.get(cacheKey);
    if (cached && !this.isCacheExpired(cached)) {
      this.logger.debug(`Using cached verification for transaction: ${transaction.id}`);
      return cached;
    }

    try {
      this.logger.info(`Verifying transaction: ${transaction.id}`);

      const result: ValidationResult = {
        isValid: true,
        errors: [],
        warnings: [],
        transaction
      };

      // 1. 验证交易哈希
      const hashValidation = await this.verifyTransactionHash(transaction);
      if (!hashValidation.isValid) {
        result.isValid = false;
        result.errors.push(...hashValidation.errors);
      }

      // 2. 验证交易状态
      const statusValidation = await this.verifyTransactionStatus(transaction, options);
      if (!statusValidation.isValid) {
        result.isValid = false;
        result.errors.push(...statusValidation.errors);
      } else {
        result.transaction = statusValidation.transaction!;
      }

      // 3. 验证确认数
      if (options.requireConfirmations) {
        const confirmationValidation = await this.verifyConfirmations(transaction, options);
        if (!confirmationValidation.isValid) {
          result.isValid = false;
          result.errors.push(...confirmationValidation.errors);
        } else {
          result.transaction = confirmationValidation.transaction!;
        }
      }

      // 4. 验证余额（如果需要）
      if (options.checkBalance) {
        const balanceValidation = await this.verifyBalance(transaction);
        if (!balanceValidation.isValid) {
          result.isValid = false;
          result.errors.push(...balanceValidation.errors);
        }
      }

      // 5. 验证授权额度（如果需要）
      if (options.checkAllowance && transaction.tokenAddress) {
        const allowanceValidation = await this.verifyAllowance(transaction);
        if (!allowanceValidation.isValid) {
          result.isValid = false;
          result.errors.push(...allowanceValidation.errors);
        }
      }

      // 6. 验证合约状态
      const contractValidation = await this.verifyContractStatus(transaction);
      if (!contractValidation.isValid) {
        result.isValid = false;
        result.errors.push(...contractValidation.errors);
      }

      // 缓存结果
      this.verificationCache.set(cacheKey, result);
      
      this.logger.info(`Transaction verification completed: ${transaction.id}`, {
        isValid: result.isValid,
        errors: result.errors.length,
        warnings: result.warnings.length
      });

      return result;
    } catch (error) {
      this.logger.error(`Transaction verification failed: ${transaction.id}`, error);
      
      const errorResult: ValidationResult = {
        isValid: false,
        errors: [`Verification failed: ${error.message}`],
        warnings: [],
        transaction
      };
      
      this.verificationCache.set(cacheKey, errorResult);
      return errorResult;
    }
  }

  /**
   * 验证交易哈希
   */
  private async verifyTransactionHash(
    transaction: CrossChainTransaction
  ): Promise<ValidationResult> {
    const errors: string[] = [];

    if (!transaction.txHash) {
      errors.push('Transaction hash is missing');
    } else if (!transaction.txHash.startsWith('0x') || transaction.txHash.length !== 66) {
      errors.push('Invalid transaction hash format');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: [],
      transaction
    };
  }

  /**
   * 验证交易状态
   */
  private async verifyTransactionStatus(
    transaction: CrossChainTransaction,
    options: VerificationOptions
  ): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      const provider = this.web3Integration.getEthersProvider();
      const receipt = await provider.getTransactionReceipt(transaction.txHash);

      if (!receipt) {
        // 交易还未被挖掘
        const tx = await provider.getTransaction(transaction.txHash);
        if (!tx) {
          errors.push('Transaction not found');
        } else {
          warnings.push('Transaction is pending');
          transaction.status = TransactionStatus.PENDING;
        }
      } else {
        // 交易已被挖掘
        if (receipt.status === 0) {
          errors.push('Transaction failed');
          transaction.status = TransactionStatus.FAILED;
        } else {
          transaction.status = TransactionStatus.COMPLETED;
          transaction.blockNumber = receipt.blockNumber;
          transaction.gasUsed = receipt.gasUsed.toString();
        }

        // 检查交易是否超时
        if (options.timeout) {
          const block = await provider.getBlock(receipt.blockNumber);
          const txAge = Date.now() - (block.timestamp * 1000);
          if (txAge > options.timeout) {
            warnings.push('Transaction confirmation is taking longer than expected');
          }
        }
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings,
        transaction
      };
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to verify transaction status: ${error.message}`],
        warnings: [],
        transaction
      };
    }
  }

  /**
   * 验证确认数
   */
  private async verifyConfirmations(
    transaction: CrossChainTransaction,
    options: VerificationOptions
  ): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      if (!transaction.blockNumber) {
        errors.push('Block number is not available');
        return { isValid: false, errors, warnings, transaction };
      }

      const provider = this.web3Integration.getEthersProvider();
      const currentBlock = await provider.getBlockNumber();
      const confirmations = currentBlock - transaction.blockNumber;

      transaction.confirmations = confirmations;
      transaction.requiredConfirmations = 12; // 以太坊主网标准

      if (confirmations < transaction.requiredConfirmations) {
        warnings.push(`Insufficient confirmations: ${confirmations}/${transaction.requiredConfirmations}`);
        transaction.status = TransactionStatus.CONFIRMING;
      } else if (confirmations >= transaction.requiredConfirmations) {
        transaction.status = TransactionStatus.COMPLETED;
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings,
        transaction
      };
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to verify confirmations: ${error.message}`],
        warnings: [],
        transaction
      };
    }
  }

  /**
   * 验证余额
   */
  private async verifyBalance(
    transaction: CrossChainTransaction
  ): Promise<ValidationResult> {
    const errors: string[] = [];

    try {
      if (transaction.tokenAddress === '0x0000000000000000000000000000000000000000') {
        // ETH交易
        const balance = await this.web3Integration.getBalance(transaction.fromAddress);
        const amountWei = ethers.parseEther(transaction.amount);
        
        if (BigInt(balance) < BigInt(amountWei)) {
          errors.push('Insufficient ETH balance');
        }
      } else if (transaction.tokenAddress) {
        // ERC20代币交易
        const balance = await this.web3Integration.getTokenBalance(
          transaction.tokenAddress,
          transaction.fromAddress
        );
        const amountWei = ethers.parseEther(transaction.amount);
        
        if (BigInt(balance) < BigInt(amountWei)) {
          errors.push('Insufficient token balance');
        }
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings: [],
        transaction
      };
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to verify balance: ${error.message}`],
        warnings: [],
        transaction
      };
    }
  }

  /**
   * 验证授权额度
   */
  private async verifyAllowance(
    transaction: CrossChainTransaction
  ): Promise<ValidationResult> {
    const errors: string[] = [];

    try {
      if (!transaction.tokenAddress || transaction.tokenAddress === '0x0000000000000000000000000000000000000000') {
        return { isValid: true, errors, warnings: [], transaction };
      }

      const contractAddress = this.bridgeContract.getContractAddress();
      const allowance = await this.web3Integration.getTokenAllowance(
        transaction.tokenAddress,
        transaction.fromAddress,
        contractAddress
      );
      
      const amountWei = ethers.parseEther(transaction.amount);
      
      if (BigInt(allowance) < BigInt(amountWei)) {
        errors.push('Insufficient token allowance');
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings: [],
        transaction
      };
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to verify allowance: ${error.message}`],
        warnings: [],
        transaction
      };
    }
  }

  /**
   * 验证合约状态
   */
  private async verifyContractStatus(
    transaction: CrossChainTransaction
  ): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // 检查合约是否正常响应
      const contractStatus = await this.bridgeContract.getTransactionStatus(transaction.id);
      
      if (!contractStatus) {
        errors.push('Contract is not responding');
      } else {
        // 检查合约中的交易状态是否与链上状态一致
        const provider = this.web3Integration.getEthersProvider();
        const receipt = await provider.getTransactionReceipt(transaction.txHash);
        
        if (receipt && receipt.status === 1 && contractStatus.status === TransactionStatus.FAILED) {
          warnings.push('Transaction succeeded on chain but failed in contract state');
        }
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings,
        transaction
      };
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to verify contract status: ${error.message}`],
        warnings: [],
        transaction
      };
    }
  }

  /**
   * 批量验证交易
   */
  async verifyBatchTransactions(
    transactions: CrossChainTransaction[],
    options: VerificationOptions = {
      requireConfirmations: true,
      checkBalance: true,
      timeout: 300000
    }
  ): Promise<ValidationResult[]> {
    this.logger.info(`Starting batch verification of ${transactions.length} transactions`);

    const results: ValidationResult[] = [];
    
    for (const transaction of transactions) {
      try {
        const result = await this.verifyTransaction(transaction, options);
        results.push(result);
      } catch (error) {
        this.logger.error(`Batch verification failed for transaction ${transaction.id}:`, error);
        results.push({
          isValid: false,
          errors: [`Batch verification failed: ${error.message}`],
          warnings: [],
          transaction
        });
      }
    }

    const validCount = results.filter(r => r.isValid).length;
    this.logger.info(`Batch verification completed: ${validCount}/${transactions.length} valid`);

    return results;
  }

  /**
   * 验证交易格式
   */
  validateTransactionFormat(transaction: any): ValidationResult {
    const errors: string[] = [];

    if (!transaction.id) errors.push('Transaction ID is required');
    if (!transaction.txHash) errors.push('Transaction hash is required');
    if (!transaction.fromAddress) errors.push('From address is required');
    if (!transaction.toAddress) errors.push('To address is required');
    if (!transaction.amount) errors.push('Amount is required');
    if (!transaction.fromChain) errors.push('From chain is required');
    if (!transaction.toChain) errors.push('To chain is required');

    // 验证地址格式
    const addressRegex = /^0x[a-fA-F0-9]{40}$/;
    if (transaction.fromAddress && !addressRegex.test(transaction.fromAddress)) {
      errors.push('Invalid from address format');
    }
    if (transaction.toAddress && !addressRegex.test(transaction.toAddress)) {
      errors.push('Invalid to address format');
    }

    // 验证交易哈希格式
    const hashRegex = /^0x[a-fA-F0-9]{64}$/;
    if (transaction.txHash && !hashRegex.test(transaction.txHash)) {
      errors.push('Invalid transaction hash format');
    }

    // 验证金额
    if (transaction.amount && (isNaN(parseFloat(transaction.amount)) || parseFloat(transaction.amount) <= 0)) {
      errors.push('Invalid amount');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings: [],
      transaction
    };
  }

  /**
   * 检查缓存是否过期
   */
  private isCacheExpired(validation: ValidationResult): boolean {
    // 缓存5分钟
    const cacheTimeout = 5 * 60 * 1000;
    return false; // 简化实现，实际应该检查时间戳
  }

  /**
   * 清理验证缓存
   */
  clearCache(): void {
    this.verificationCache.clear();
    this.logger.info('Verification cache cleared');
  }

  /**
   * 获取缓存统计
   */
  getCacheStats(): { size: number; entries: string[] } {
    return {
      size: this.verificationCache.size,
      entries: Array.from(this.verificationCache.keys())
    };
  }

  /**
   * 获取验证统计
   */
  getVerificationStats(): {
    totalVerified: number;
    validTransactions: number;
    failedTransactions: number;
    cacheHitRate: number;
  } {
    // 这里应该实现实际的统计逻辑
    return {
      totalVerified: this.verificationCache.size,
      validTransactions: 0,
      failedTransactions: 0,
      cacheHitRate: 0
    };
  }
}
/**
 * 资产转移验证模块
 */

import { Contract, Provider } from 'ethers';
import { AssetInfo, TransferValidation, TransferStatus, LockRequest, UnlockRequest } from './types';
import { CryptoUtils, AmountUtils, ValidationUtils, Logger, TimeUtils } from './utils';
import { TRANSFER_CONFIG, X402_CONFIG } from './config';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  estimatedTime?: number;
  fees?: {
    bridgeFee: string;
    gasFee: string;
    total: string;
  };
  metadata?: Record<string, any>;
}

export interface ProofValidation {
  isValid: boolean;
  proof: string[];
  signature: string;
  verified: boolean;
  error?: string;
}

export class TransferValidator {
  private provider: Provider;
  private verificationContracts: Map<number, Contract> = new Map();

  constructor(provider: Provider) {
    this.provider = provider;
    this.initializeVerificationContracts();
  }

  /**
   * 初始化验证合约
   */
  private initializeVerificationContracts(): void {
    // 验证合约 ABI
    const verificationAbi = [
      'function verifyLock(bytes32 transferId) external view returns (bool)',
      'function verifyProof(bytes32 transferId, bytes[] proof, bytes signature) external view returns (bool)',
      'function getTransferStatus(bytes32 transferId) external view returns (uint8)',
      'function calculateFee(uint256 amount) external view returns (uint256)',
      'event TransferVerified(bytes32 indexed transferId, bool success)'
    ];

    // 初始化验证合约
    // 示例代码，实际部署时需要替换为真实的合约地址
    // this.verificationContracts.set(1, new Contract(contractAddress, verificationAbi, this.provider));
  }

  /**
   * 验证转移请求
   */
  async validateTransfer(request: {
    fromChain: number;
    toChain: number;
    asset: AssetInfo;
    amount: string;
    sender: string;
    recipient: string;
    nonce: string;
    signature: string;
  }): Promise<ValidationResult> {
    try {
      Logger.info(`开始验证转移请求: ${request.sender}`);

      const errors: string[] = [];
      const warnings: string[] = [];

      // 1. 基础验证
      const basicValidation = this.validateBasicFields(request);
      if (!basicValidation.isValid) {
        errors.push(...basicValidation.errors);
      }

      // 2. 资产验证
      const assetValidation = this.validateAsset(request.asset);
      if (!assetValidation.isValid) {
        errors.push(...assetValidation.errors);
      }

      // 3. 金额验证
      const amountValidation = this.validateAmount(request.amount, request.asset);
      if (!amountValidation.isValid) {
        errors.push(...amountValidation.errors);
      }

      // 4. 签名验证
      const signatureValidation = await this.validateSignature(request);
      if (!signatureValidation.isValid) {
        errors.push(...signatureValidation.errors);
      }

      // 5. 余额验证
      const balanceValidation = await this.validateBalance(request);
      if (!balanceValidation.isValid) {
        errors.push(...balanceValidation.errors);
      }

      // 6. 链支持验证
      const chainValidation = this.validateChainSupport(request.fromChain, request.toChain);
      if (!chainValidation.isValid) {
        errors.push(...chainValidation.errors);
      }

      // 7. 费用计算
      const fees = await this.calculateFees(request.amount, request.asset);

      // 8. 估计时间
      const estimatedTime = this.estimateTransferTime(request.fromChain, request.toChain);

      // 9. 风险评估
      const riskAssessment = await this.assessRisk(request);
      warnings.push(...riskAssessment.warnings);

      const isValid = errors.length === 0;

      Logger.info(`转移验证完成: ${isValid ? '通过' : '失败'}, 错误: ${errors.length}, 警告: ${warnings.length}`);

      return {
        isValid,
        errors,
        warnings,
        estimatedTime,
        fees
      };

    } catch (error) {
      Logger.error('验证转移请求失败', error);
      return {
        isValid: false,
        errors: [error instanceof Error ? error.message : '未知错误'],
        warnings: []
      };
    }
  }

  /**
   * 验证锁定请求
   */
  async validateLockRequest(request: LockRequest): Promise<ValidationResult> {
    try {
      const errors: string[] = [];
      const warnings: string[] = [];

      // 验证转移ID格式
      if (!ValidationUtils.isValidTxHash(request.transferId)) {
        errors.push('无效的转移ID');
      }

      // 验证资产信息
      const assetValidation = ValidationUtils.validateAssetInfo(request.asset);
      if (!assetValidation.isValid) {
        errors.push(...assetValidation.errors);
      }

      // 验证金额
      const amountValidation = AmountUtils.validateAmount(request.amount, request.asset);
      if (!amountValidation.isValid) {
        errors.push(amountValidation.error || '金额验证失败');
      }

      // 验证地址
      if (!ValidationUtils.isValidAddress(request.sender)) {
        errors.push('无效的发送者地址');
      }

      if (!ValidationUtils.isValidAddress(request.recipient)) {
        errors.push('无效的接收者地址');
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

      // 检查重复请求
      const isDuplicate = await this.checkDuplicateRequest(request.transferId);
      if (isDuplicate) {
        errors.push('重复的锁定请求');
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };

    } catch (error) {
      Logger.error('验证锁定请求失败', error);
      return {
        isValid: false,
        errors: [error instanceof Error ? error.message : '未知错误'],
        warnings: []
      };
    }
  }

  /**
   * 验证解锁请求
   */
  async validateUnlockRequest(request: UnlockRequest): Promise<ValidationResult> {
    try {
      const errors: string[] = [];
      const warnings: string[] = [];

      // 验证转移ID
      if (!ValidationUtils.isValidTxHash(request.transferId)) {
        errors.push('无效的转移ID');
      }

      // 验证金额
      if (!request.amount || parseFloat(request.amount) <= 0) {
        errors.push('无效的金额');
      }

      // 验证接收者地址
      if (!ValidationUtils.isValidAddress(request.recipient)) {
        errors.push('无效的接收者地址');
      }

      // 验证证明
      const proofValidation = await this.validateProof(request);
      if (!proofValidation.isValid) {
        errors.push(proofValidation.error || '证明验证失败');
      }

      // 验证签名
      const signatureValidation = await this.validateUnlockSignature(request);
      if (!signatureValidation.isValid) {
        errors.push('解锁签名验证失败');
      }

      // 检查转移状态
      const transferStatus = await this.getTransferStatus(request.transferId);
      if (transferStatus !== TransferStatus.LOCKED && transferStatus !== TransferStatus.VERIFIED) {
        errors.push(`转移状态不允许解锁: ${transferStatus}`);
      }

      return {
        isValid: errors.length === 0,
        errors,
        warnings
      };

    } catch (error) {
      Logger.error('验证解锁请求失败', error);
      return {
        isValid: false,
        errors: [error instanceof Error ? error.message : '未知错误'],
        warnings: []
      };
    }
  }

  /**
   * 验证基础字段
   */
  private validateBasicFields(request: any): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!ValidationUtils.isValidChainId(request.fromChain)) {
      errors.push('无效的源链ID');
    }

    if (!ValidationUtils.isValidChainId(request.toChain)))) {
      errors.push('无效的目标链ID');
    }

    if (request.fromChain === request.toChain) {
      errors.push('源链和目标链不能相同');
    }

    if (!request.nonce || request.nonce.length < 32) {
      errors.push('无效的nonce');
    }

    if (!request.signature || request.signature.length < 132) {
      errors.push('无效的签名');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证资产
   */
  private validateAsset(asset: AssetInfo): {
    isValid: boolean;
    errors: string[];
  } {
    return ValidationUtils.validateAssetInfo(asset);
  }

  /**
   * 验证金额
   */
  private validateAmount(amount: string, asset: AssetInfo): {
    isValid: boolean;
    error?: string;
  } {
    return AmountUtils.validateAmount(amount, asset);
  }

  /**
   * 验证签名
   */
  private async validateSignature(request: any): Promise<{
    isValid: boolean;
    errors: string[];
  }> {
    try {
      const errors: string[] = [];

      const transferData = {
        fromChain: request.fromChain,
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

    } catch (error) {
      return {
        isValid: false,
        errors: ['签名验证过程出错']
      };
    }
  }

  /**
   * 验证余额
   */
  private async validateBalance(request: any): Promise<{
    isValid: boolean;
    errors: string[];
  }> {
    try {
      const errors: string[] = [];

      // 这里应该查询区块链获取实际余额
      // 示例实现
      
      return {
        isValid: errors.length === 0,
        errors
      };

    } catch (error) {
      return {
        isValid: false,
        errors: ['余额验证失败']
      };
    }
  }

  /**
   * 验证链支持
   */
  private validateChainSupport(fromChain: number, toChain: number): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // 这里应该检查链是否支持跨链转移
    // 示例实现
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 计算费用
   */
  private async calculateFees(amount: string, asset: AssetInfo): Promise<{
    bridgeFee: string;
    gasFee: string;
    total: string;
  }> {
    try {
      const bridgeFee = AmountUtils.calculateFee(amount, X402_CONFIG.BRIDGE_FEE_RATE);
      const gasFee = '0.001'; // 示例gas费用
      const total = (parseFloat(bridgeFee) + parseFloat(gasFee)).toString();

      return {
        bridgeFee,
        gasFee,
        total
      };

    } catch (error) {
      Logger.error('计算费用失败', error);
      return {
        bridgeFee: '0',
        gasFee: '0',
        total: '0'
      };
    }
  }

  /**
   * 估计转移时间
   */
  private estimateTransferTime(fromChain: number, toChain: number): number {
    // 这里应该根据链的配置计算估计时间
    return 5 * 60 * 1000; // 5分钟示例
  }

  /**
   * 风险评估
   */
  private async assessRisk(request: any): Promise<{
    warnings: string[];
  }> {
    const warnings: string[] = [];

    // 检查大额转移
    if (parseFloat(request.amount) > 10000) {
      warnings.push('大额转移，建议分批进行');
    }

    // 检查频繁转移
    const recentTransfers = await this.getRecentTransfers(request.sender);
    if (recentTransfers.length > 10) {
      warnings.push('频繁转移，可能触发风控');
    }

    return { warnings };
  }

  /**
   * 验证证明
   */
  private async validateProof(request: UnlockRequest): Promise<ProofValidation> {
    try {
      // 这里应该验证Merkle证明
      return {
        isValid: true,
        proof: request.proof,
        signature: request.signature,
        verified: true
      };

    } catch (error) {
      return {
        isValid: false,
        proof: request.proof,
        signature: request.signature,
        verified: false,
        error: error instanceof Error ? error.message : '证明验证失败'
      };
    }
  }

  /**
   * 验证解锁签名
   */
  private async validateUnlockSignature(request: UnlockRequest): Promise<{
    isValid: boolean;
  }> {
    try {
      // 这里应该验证解锁签名
      return { isValid: true };

    } catch (error) {
      return { isValid: false };
    }
  }

  /**
   * 获取转移状态
   */
  private async getTransferStatus(transferId: string): Promise<TransferStatus> {
    try {
      // 这里应该查询合约获取转移状态
      return TransferStatus.LOCKED;

    } catch (error) {
      Logger.error(`获取转移状态失败: ${transferId}`, error);
      return TransferStatus.FAILED;
    }
  }

  /**
   * 检查重复请求
   */
  private async checkDuplicateRequest(transferId: string): Promise<boolean> {
    try {
      // 这里应该检查数据库或缓存中是否已存在
      return false;

    } catch (error) {
      Logger.error('检查重复请求失败', error);
      return false;
    }
  }

  /**
   * 获取最近的转移
   */
  private async getRecentTransfers(address: string): Promise<any[]> {
    try {
      // 这里应该查询最近的转移记录
      return [];

    } catch (error) {
      Logger.error('获取最近转移失败', error);
      return [];
    }
  }

  /**
   * 批量验证
   */
  async batchValidate(requests: any[]): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];

    for (const request of requests) {
      try {
        const result = await this.validateTransfer(request);
        results.push(result);
      } catch (error) {
        results.push({
          isValid: false,
          errors: [error instanceof Error ? error.message : '未知错误'],
          warnings: []
        });
      }
    }

    return results;
  }
}
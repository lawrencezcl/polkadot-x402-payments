/**
 * X402验证器
 * 负责支付请求的验证和检查
 */

import {
  X402PaymentRequest,
  X402ValidationResult,
  X402Context,
  X402Config,
  X402ErrorType,
  AuthorizationType
} from '../types';
import { X402Logger } from '../utils/logger';
import { X402NetworkAdapter } from './network-adapter';

export class X402Validator {
  private config: X402Config;
  private networkAdapter: X402NetworkAdapter;
  private logger: X402Logger;

  constructor(config: X402Config) {
    this.config = config;
    this.networkAdapter = new X402NetworkAdapter();
    this.logger = new X402Logger('X402Validator');
  }

  /**
   * 验证支付请求
   */
  async validatePaymentRequest(
    request: X402PaymentRequest,
    context: X402Context
  ): Promise<X402ValidationResult> {
    this.logger.info('开始验证支付请求', {
      requestId: context.requestId,
      scheme: request.scheme,
      network: request.network
    });

    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // 基础字段验证
      this.validateBasicFields(request, errors, warnings);

      // 网络验证
      await this.validateNetwork(request, errors, warnings);

      // 授权方案验证
      await this.validateAuthorizationScheme(request, errors, warnings);

      // 时间窗口验证
      this.validateTimeWindow(request, errors, warnings);

      // 签名验证
      await this.validateSignature(request, errors, warnings);

      // 业务逻辑验证
      await this.validateBusinessLogic(request, context, errors, warnings);

      // 安全性验证
      this.validateSecurity(request, errors, warnings);

      const valid = errors.length === 0;

      this.logger.info('支付请求验证完成', {
        requestId: context.requestId,
        valid,
        errorCount: errors.length,
        warningCount: warnings.length
      });

      return {
        valid,
        errors,
        warnings,
        details: {
          requestId: context.requestId,
          validationTime: new Date().toISOString(),
          checkedFields: this.getCheckedFields(request)
        }
      };

    } catch (error) {
      this.logger.error('支付请求验证异常', {
        requestId: context.requestId,
        error: error instanceof Error ? error.message : String(error)
      });

      return {
        valid: false,
        errors: [`验证异常: ${error instanceof Error ? error.message : String(error)}`],
        warnings
      };
    }
  }

  /**
   * 验证基础字段
   */
  private validateBasicFields(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): void {
    // 验证金额
    if (!request.amount || isNaN(Number(request.amount)) || Number(request.amount) <= 0) {
      errors.push('无效的支付金额');
    }

    // 验证资产
    if (!request.asset || request.asset.trim() === '') {
      errors.push('缺少资产标识');
    }

    // 验证网络
    if (!request.network || request.network.trim() === '') {
      errors.push('缺少网络标识');
    }

    // 验证授权方案
    if (!request.scheme || !Object.values(AuthorizationType).includes(request.scheme)) {
      errors.push('无效或不支持的授权方案');
    }

    // 验证签名
    if (!request.signature || request.signature.trim() === '') {
      errors.push('缺少授权签名');
    }

    // 验证地址
    if (!this.isValidAddress(request.payer)) {
      errors.push('无效的付款方地址');
    }

    if (!this.isValidAddress(request.payee)) {
      errors.push('无效的收款方地址');
    }

    // 验证nonce
    if (!request.nonce || request.nonce.trim() === '') {
      errors.push('缺少nonce');
    }

    // 验证链ID
    if (!request.chainId || request.chainId <= 0) {
      errors.push('无效的链ID');
    }
  }

  /**
   * 验证网络配置
   */
  private async validateNetwork(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): Promise<void> {
    const networkConfig = this.networkAdapter.getNetworkConfig(request.chainId);
    
    if (!networkConfig) {
      errors.push(`不支持的网络: ${request.chainId}`);
      return;
    }

    // 检查资产是否在网络中支持
    if (networkConfig.contracts[request.asset]) {
      // 资产在网络中受支持
    } else {
      warnings.push(`资产 ${request.asset} 在网络 ${networkConfig.name} 中可能不受支持`);
    }

    // 检查网络与链ID一致性
    const expectedChainId = this.getChainIdFromNetwork(request.network);
    if (expectedChainId && expectedChainId !== request.chainId) {
      errors.push(`网络 ${request.network} 与链ID ${request.chainId} 不匹配`);
    }
  }

  /**
   * 验证授权方案
   */
  private async validateAuthorizationScheme(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): Promise<void> {
    switch (request.scheme) {
      case AuthorizationType.TRANSFER_WITH_AUTHORIZATION:
        this.validateTransferWithAuthorizationParams(request, errors, warnings);
        break;
      
      case AuthorizationType.PERMIT:
        this.validatePermitParams(request, errors, warnings);
        break;
      
      case AuthorizationType.EXACT:
        this.validateExactParams(request, errors, warnings);
        break;
      
      default:
        errors.push(`不支持的授权方案: ${request.scheme}`);
    }
  }

  /**
   * 验证TransferWithAuthorization参数
   */
  private validateTransferWithAuthorizationParams(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): void {
    // EIP-3009特定的验证
    if (!request.validAfter && !request.validBefore) {
      warnings.push('建议设置授权时间窗口以提高安全性');
    }

    if (request.validAfter && request.validBefore) {
      const validAfter = parseInt(request.validAfter);
      const validBefore = parseInt(request.validBefore);
      
      if (validAfter >= validBefore) {
        errors.push('validAfter必须早于validBefore');
      }

      // 检查时间窗口长度
      const windowLength = validBefore - validAfter;
      const minWindow = this.config.security.minValidAfter;
      const maxWindow = this.config.security.maxValidBefore;

      if (windowLength < minWindow) {
        warnings.push(`授权时间窗口过短 (${windowLength}秒)，建议至少 ${minWindow} 秒`);
      }

      if (windowLength > maxWindow) {
        warnings.push(`授权时间窗口过长 (${windowLength}秒)，建议不超过 ${maxWindow} 秒`);
      }
    }
  }

  /**
   * 验证Permit参数
   */
  private validatePermitParams(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): void {
    // EIP-2612特定的验证
    if (!request.validBefore) {
      errors.push('Permit方案需要设置deadline (validBefore)');
    } else {
      const deadline = parseInt(request.validBefore);
      const now = Math.floor(Date.now() / 1000);
      
      if (deadline <= now) {
        errors.push('Permit已过期');
      }
    }
  }

  /**
   * 验证Exact参数
   */
  private validateExactParams(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): void {
    // Solana Exact方案的特定验证
    if (request.metadata?.memo && typeof request.metadata.memo !== 'string') {
      errors.push('Memo必须是字符串类型');
    }
  }

  /**
   * 验证时间窗口
   */
  private validateTimeWindow(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): void {
    const now = Math.floor(Date.now() / 1000);

    if (request.validAfter) {
      const validAfter = parseInt(request.validAfter);
      if (now < validAfter) {
        errors.push('授权尚未生效');
      }
    }

    if (request.validBefore) {
      const validBefore = parseInt(request.validBefore);
      if (now > validBefore) {
        errors.push('授权已过期');
      }
    }
  }

  /**
   * 验证签名
   */
  private async validateSignature(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): Promise<void> {
    try {
      // 构建签名消息
      const message = this.buildSignatureMessage(request);
      
      // 验证签名格式
      if (!this.isValidSignatureFormat(request.signature, request.scheme)) {
        errors.push('签名格式无效');
        return;
      }

      // 验证签名
      const verification = await this.networkAdapter.verifySignature(
        message,
        request.signature,
        request.payer,
        request.chainId
      );

      if (!verification.valid) {
        errors.push(`签名验证失败: ${verification.error || '未知错误'}`);
      }

    } catch (error) {
      errors.push(`签名验证异常: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 验证业务逻辑
   */
  private async validateBusinessLogic(
    request: X402PaymentRequest,
    context: X402Context,
    errors: string[],
    warnings: string[]
  ): Promise<void> {
    // 检查收款方是否匹配配置
    if (request.payee.toLowerCase() !== this.config.payeeAddress.toLowerCase()) {
      errors.push('收款方地址不匹配');
    }

    // 检查网络是否匹配配置
    if (request.network !== this.config.defaultNetwork) {
      warnings.push(`使用非默认网络: ${request.network}`);
    }

    // 检查资产是否匹配配置
    if (request.asset !== this.config.defaultAsset) {
      warnings.push(`使用非默认资产: ${request.asset}`);
    }

    // 检查支付金额是否合理
    const amount = Number(request.amount);
    if (amount < 0.000001) {
      warnings.push('支付金额过小，可能导致交易费用不经济');
    }

    if (amount > 1000000) {
      warnings.push('支付金额过大，请确认金额正确性');
    }

    // 检查重试次数
    if (context.state.retryCount >= this.config.maxRetries) {
      errors.push('超过最大重试次数');
    }
  }

  /**
   * 验证安全性
   */
  private validateSecurity(
    request: X402PaymentRequest,
    errors: string[],
    warnings: string[]
  ): void {
    // 检查nonce格式
    if (!this.isValidNonce(request.nonce)) {
      errors.push('nonce格式无效');
    }

    // 检查链ID绑定
    if (this.config.security.enableChainIdBinding) {
      const expectedChainId = this.getChainIdFromNetwork(request.network);
      if (expectedChainId && expectedChainId !== request.chainId) {
        errors.push('链ID与网络不匹配');
      }
    }

    // 检查域分隔符
    if (request.scheme === AuthorizationType.TRANSFER_WITH_AUTHORIZATION && !request.domain) {
      warnings.push('建议设置EIP-712域分隔符以提高安全性');
    }
  }

  /**
   * 构建签名消息
   */
  private buildSignatureMessage(request: X402PaymentRequest): string {
    switch (request.scheme) {
      case AuthorizationType.TRANSANCE_WITH_AUTHORIZATION:
        return this.buildTransferWithAuthorizationMessage(request);
      case AuthorizationType.PERMIT:
        return this.buildPermitMessage(request);
      case AuthorizationType.EXACT:
        return this.buildExactMessage(request);
      default:
        throw new Error(`不支持的授权方案: ${request.scheme}`);
    }
  }

  /**
   * 构建TransferWithAuthorization签名消息
   */
  private buildTransferWithAuthorizationMessage(request: X402PaymentRequest): string {
    const domain = request.domain || 'X402-Payment';
    const message = `TransferWithAuthorization(${domain})
from: ${request.payer}
to: ${request.payee}
value: ${request.amount} ${request.asset}
validAfter: ${request.validAfter || 0}
validBefore: ${request.validBefore || 0}
nonce: ${request.nonce}
chainId: ${request.chainId}`;
    
    return message;
  }

  /**
   * 构建Permit签名消息
   */
  private buildPermitMessage(request: X402PaymentRequest): string {
    return `Permit
owner: ${request.payer}
spender: ${request.payee}
value: ${request.amount} ${request.asset}
nonce: ${request.nonce}
deadline: ${request.validBefore}`;
  }

  /**
   * 构建Exact签名消息
   */
  private buildExactMessage(request: X402PaymentRequest): string {
    const memo = request.metadata?.memo ? `\nmemo: ${request.metadata.memo}` : '';
    return `Exact Transfer
from: ${request.payer}
to: ${request.payee}
amount: ${request.amount} ${request.asset}${memo}`;
  }

  /**
   * 验证地址格式
   */
  private isValidAddress(address: string): boolean {
    if (!address || typeof address !== 'string') {
      return false;
    }

    // EVM地址格式 (0x开头，42个字符)
    if (address.startsWith('0x') && address.length === 42) {
      return /^0x[a-fA-F0-9]{40}$/.test(address);
    }

    // Solana地址格式 (base58，32-44个字符)
    if (address.length >= 32 && address.length <= 44) {
      return /^[1-9A-HJ-NP-Za-km-z]+$/.test(address);
    }

    return false;
  }

  /**
   * 验证签名格式
   */
  private isValidSignatureFormat(signature: string, scheme: AuthorizationType): boolean {
    if (!signature || typeof signature !== 'string') {
      return false;
    }

    switch (scheme) {
      case AuthorizationType.TRANSFER_WITH_AUTHORIZATION:
      case AuthorizationType.PERMIT:
        // EVM签名: 0x开头，130个字符 (65字节 * 2 + 0x)
        return signature.startsWith('0x') && signature.length === 132;
      
      case AuthorizationType.EXACT:
        // Solana签名: base58编码，88个字符
        return signature.length === 88 && /^[1-9A-HJ-NP-Za-km-z]+$/.test(signature);
      
      default:
        return false;
    }
  }

  /**
   * 验证nonce格式
   */
  private isValidNonce(nonce: string): boolean {
    // nonce应该是32字节的十六进制字符串
    if (!nonce || typeof nonce !== 'string') {
      return false;
    }

    return /^0x[a-fA-F0-9]{64}$/.test(nonce);
  }

  /**
   * 从网络名称获取链ID
   */
  private getChainIdFromNetwork(network: string): number | null {
    const networkMap: { [key: string]: number } = {
      'base-mainnet': 8453,
      'base-sepolia': 84532,
      'avalanche-mainnet': 43114,
      'avalanche-fuji': 43113,
      'solana-mainnet': 101,
      'solana-devnet': 102
    };

    return networkMap[network.toLowerCase()] || null;
  }

  /**
   * 获取已检查的字段列表
   */
  private getCheckedFields(request: X402PaymentRequest): string[] {
    return [
      'amount', 'asset', 'network', 'scheme', 'signature', 'payer', 'payee',
      'validAfter', 'validBefore', 'nonce', 'chainId', 'domain'
    ];
  }
}
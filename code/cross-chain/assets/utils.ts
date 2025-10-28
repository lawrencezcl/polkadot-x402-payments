/**
 * 跨链资产转移工具函数
 */

import { keccak256, toUtf8Bytes, Signer, Wallet, Contract } from 'ethers';
import { AssetInfo, TransferStatus, ChainConfig } from './types';
import { CHAIN_CONFIGS } from './config';

export class CryptoUtils {
  /**
   * 生成随机ID
   */
  static generateId(): string {
    return keccak256(toUtf8Bytes(Date.now().toString() + Math.random().toString()));
  }

  /**
   * 生成随机nonce
   */
  static generateNonce(): string {
    return keccak256(toUtf8Bytes(Date.now().toString() + Math.random().toString()));
  }

  /**
   * 计算转移哈希
   */
  static calculateTransferHash(transfer: {
    fromChain: number;
    toChain: number;
    asset: AssetInfo;
    amount: string;
    sender: string;
    recipient: string;
    nonce: string;
  }): string {
    const data = [
      transfer.fromChain.toString(),
      transfer.toChain.toString(),
      transfer.asset.symbol,
      transfer.amount,
      transfer.sender,
      transfer.recipient,
      transfer.nonce
    ].join('|');
    
    return keccak256(toUtf8Bytes(data));
  }

  /**
   * 验证签名
   */
  static verifySignature(
    message: string,
    signature: string,
    expectedSigner: string
  ): boolean {
    try {
      const recovered = Wallet.verifyMessage(toUtf8Bytes(message), signature);
      return recovered.toLowerCase() === expectedSigner.toLowerCase();
    } catch (error) {
      return false;
    }
  }

  /**
   * 签名转移数据
   */
  static async signTransfer(
    transfer: {
      fromChain: number;
      toChain: number;
      asset: AssetInfo;
      amount: string;
      sender: string;
      recipient: string;
      nonce: string;
    },
    privateKey: string
  ): Promise<string> {
    const wallet = new Wallet(privateKey);
    const message = this.calculateTransferHash(transfer);
    return await wallet.signMessage(toUtf8Bytes(message));
  }
}

export class AmountUtils {
  /**
   * 格式化金额
   */
  static formatAmount(amount: string, decimals: number): string {
    return (parseFloat(amount) / Math.pow(10, decimals)).toString();
  }

  /**
   * 解析金额
   */
  static parseAmount(amount: string, decimals: number): string {
    return (parseFloat(amount) * Math.pow(10, decimals)).toString();
  }

  /**
   * 计算费用
   */
  static calculateFee(amount: string, feeRate: number): string {
    const fee = parseFloat(amount) * feeRate;
    return fee.toString();
  }

  /**
   * 验证金额范围
   */
  static validateAmount(amount: string, asset: AssetInfo): {
    isValid: boolean;
    error?: string;
  } {
    const numAmount = parseFloat(amount);
    
    if (isNaN(numAmount) || numAmount <= 0) {
      return { isValid: false, error: '无效的金额' };
    }

    const minAmount = parseFloat(asset.minAmount);
    const maxAmount = parseFloat(asset.maxAmount);

    if (numAmount < minAmount) {
      return { isValid: false, error: `金额小于最小限制 ${minAmount}` };
    }

    if (numAmount > maxAmount) {
      return { isValid: false, error: `金额超过最大限制 ${maxAmount}` };
    }

    return { isValid: true };
  }
}

export class ChainUtils {
  /**
   * 获取链配置
   */
  static getChainConfig(chainId: number): ChainConfig {
    const config = CHAIN_CONFIGS[chainId];
    if (!config) {
      throw new Error(`不支持的链ID: ${chainId}`);
    }
    return config;
  }

  /**
   * 验证链是否支持
   */
  static isChainSupported(chainId: number): boolean {
    return chainId in CHAIN_CONFIGS;
  }

  /**
   * 获取估计确认时间
   */
  static getEstimatedConfirmationTime(chainId: number, confirmations: number): number {
    const config = this.getChainConfig(chainId);
    return config.blockTime * confirmations * 1000; // 转换为毫秒
  }

  /**
   * 计算转移时间
   */
  static calculateTransferTime(fromChain: number, toChain: number): number {
    const fromConfig = this.getChainConfig(fromChain);
    const toConfig = this.getChainConfig(toChain);
    
    // 基础时间 + 确认时间 + 桥接时间
    const baseTime = 30000; // 30秒
    const confirmTime = Math.max(
      this.getEstimatedConfirmationTime(fromChain, fromConfig.confirmations),
      this.getEstimatedConfirmationTime(toChain, toConfig.confirmations)
    );
    const bridgeTime = 60000; // 1分钟
    
    return baseTime + confirmTime + bridgeTime;
  }
}

export class TimeUtils {
  /**
   * 检查是否超时
   */
  static isTimeout(startTime: number, timeout: number): boolean {
    return Date.now() - startTime > timeout;
  }

  /**
   * 获取剩余时间
   */
  static getRemainingTime(startTime: number, timeout: number): number {
    return Math.max(0, timeout - (Date.now() - startTime));
  }

  /**
   * 格式化时间
   */
  static formatTime(milliseconds: number): string {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}小时${minutes % 60}分钟${seconds % 60}秒`;
    } else if (minutes > 0) {
      return `${minutes}分钟${seconds % 60}秒`;
    } else {
      return `${seconds}秒`;
    }
  }

  /**
   * 等待指定时间
   */
  static async sleep(milliseconds: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
  }
}

export class ValidationUtils {
  /**
   * 验证地址格式
   */
  static isValidAddress(address: string): boolean {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  }

  /**
   * 验证交易哈希
   */
  static isValidTxHash(txHash: string): boolean {
    return /^0x([A-Fa-f0-9]{64})$/.test(txHash);
  }

  /**
   * 验证链ID
   */
  static isValidChainId(chainId: number): boolean {
    return Number.isInteger(chainId) && chainId > 0;
  }

  /**
   * 验证转移状态
   */
  static isValidTransferStatus(status: TransferStatus): boolean {
    return Object.values(TransferStatus).includes(status);
  }

  /**
   * 验证资产信息
   */
  static validateAssetInfo(asset: AssetInfo): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!asset.symbol || asset.symbol.trim() === '') {
      errors.push('资产符号不能为空');
    }

    if (!Number.isInteger(asset.decimals) || asset.decimals < 0 || asset.decimals > 18) {
      errors.push('小数位数必须是0-18之间的整数');
    }

    if (!Number.isInteger(asset.chainId) || asset.chainId <= 0) {
      errors.push('链ID必须是正整数');
    }

    if (asset.contractAddress && !this.isValidAddress(asset.contractAddress)) {
      errors.push('合约地址格式无效');
    }

    const minAmount = parseFloat(asset.minAmount);
    const maxAmount = parseFloat(asset.maxAmount);

    if (isNaN(minAmount) || minAmount <= 0) {
      errors.push('最小金额必须是正数');
    }

    if (isNaN(maxAmount) || maxAmount <= minAmount) {
      errors.push('最大金额必须大于最小金额');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

export class Logger {
  private static logLevel = 'info';
  private static levels = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3
  };

  static setLogLevel(level: string): void {
    this.logLevel = level;
  }

  static error(message: string, ...args: any[]): void {
    if (this.levels[this.logLevel] >= this.levels.error) {
      console.error(`[ERROR] ${new Date().toISOString()} - ${message}`, ...args);
    }
  }

  static warn(message: string, ...args: any[]): void {
    if (this.levels[this.logLevel] >= this.levels.warn) {
      console.warn(`[WARN] ${new Date().toISOString()} - ${message}`, ...args);
    }
  }

  static info(message: string, ...args: any[]): void {
    if (this.levels[this.logLevel] >= this.levels.info) {
      console.info(`[INFO] ${new Date().toISOString()} - ${message}`, ...args);
    }
  }

  static debug(message: string, ...args: any[]): void {
    if (this.levels[this.logLevel] >= this.levels.debug) {
      console.debug(`[DEBUG] ${new Date().toISOString()} - ${message}`, ...args);
    }
  }
}
/**
 * 跨链支付工具函数集合
 * 提供常用的工具函数和辅助方法
 */

import { ethers } from 'ethers';
import crypto from 'crypto';

/**
 * 地址验证和格式化
 */
export class AddressUtils {
  /**
   * 验证以太坊地址
   */
  static isValidEthereumAddress(address: string): boolean {
    return ethers.isAddress(address);
  }

  /**
   * 验证波卡地址
   */
  static isValidPolkadotAddress(address: string): boolean {
    // 简化的波卡地址验证
    return /^5[1-9A-HJ-NP-Za-km-z]{47}$/.test(address);
  }

  /**
   * 格式化以太坊地址
   */
  static formatEthereumAddress(address: string): string {
    if (!this.isValidEthereumAddress(address)) {
      throw new Error('无效的以太坊地址');
    }
    return ethers.getAddress(address);
  }

  /**
   * 格式化波卡地址
   */
  static formatPolkadotAddress(address: string): string {
    if (!this.isValidPolkadotAddress(address)) {
      throw new Error('无效的波卡地址');
    }
    return address;
  }

  /**
   * 地址类型检测
   */
  static detectAddressType(address: string): 'ethereum' | 'polkadot' | 'unknown' {
    if (this.isValidEthereumAddress(address)) {
      return 'ethereum';
    } else if (this.isValidPolkadotAddress(address)) {
      return 'polkadot';
    }
    return 'unknown';
  }
}

/**
 * 金额和单位处理
 */
export class AmountUtils {
  private static readonly ETHER_UNITS = {
    wei: '1',
    kwei: '1000',
    mwei: '1000000',
    gwei: '1000000000',
    szabo: '1000000000000',
    finney: '1000000000000000',
    ether: '1000000000000000000'
  };

  /**
   * 以太坊金额格式化
   */
  static formatEthereumAmount(amount: string | number, decimals: number = 18): string {
    const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    return (numAmount / Math.pow(10, decimals)).toString();
  }

  /**
   * 解析以太坊金额
   */
  static parseEthereumAmount(amount: string, decimals: number = 18): string {
    return ethers.parseUnits(amount, decimals).toString();
  }

  /**
   * 波卡金额格式化
   */
  static formatPolkadotAmount(amount: string | number, decimals: number = 12): string {
    const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    return (numAmount / Math.pow(10, decimals)).toString();
  }

  /**
   * 解析波卡金额
   */
  static parsePolkadotAmount(amount: string, decimals: number = 12): string {
    const numAmount = parseFloat(amount);
    return (numAmount * Math.pow(10, decimals)).toString();
  }

  /**
   * 金额比较
   */
  static compareAmounts(amount1: string, amount2: string): number {
    const num1 = parseFloat(amount1);
    const num2 = parseFloat(amount2);
    return num1 === num2 ? 0 : num1 > num2 ? 1 : -1;
  }

  /**
   * 检查金额是否有效
   */
  static isValidAmount(amount: string): boolean {
    const num = parseFloat(amount);
    return !isNaN(num) && num > 0;
  }
}

/**
 * 交易哈希和ID生成
 */
export class TransactionUtils {
  /**
   * 生成跨链转移ID
   */
  static generateTransferId(prefix: string = 'transfer'): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    return `${prefix}_${timestamp}_${random}`;
  }

  /**
   * 验证交易哈希
   */
  static isValidTransactionHash(hash: string): boolean {
    // 以太坊交易哈希 (0x开头，64位十六进制)
    if (hash.startsWith('0x') && hash.length === 66) {
      return /^0x[a-fA-F0-9]{64}$/.test(hash);
    }
    
    // 波卡交易哈希 (类似以0x开头的哈希)
    if (hash.startsWith('0x') && hash.length === 66) {
      return true;
    }
    
    return false;
  }

  /**
   * 格式化交易哈希
   */
  static formatTransactionHash(hash: string): string {
    if (!this.isValidTransactionHash(hash)) {
      throw new Error('无效的交易哈希');
    }
    return hash.toLowerCase();
  }

  /**
   * 生成证明ID
   */
  static generateProofId(): string {
    return this.generateTransferId('proof');
  }
}

/**
 * 加密和安全工具
 */
export class CryptoUtils {
  /**
   * 生成随机密钥
   */
  static generateRandomKey(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * 生成哈希
   */
  static generateHash(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * 生成HMAC
   */
  static generateHMAC(data: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(data).digest('hex');
  }

  /**
   * 验证HMAC
   */
  static verifyHMAC(data: string, hmac: string, secret: string): boolean {
    const expectedHmac = this.generateHMAC(data, secret);
    return crypto.timingSafeEqual(Buffer.from(hmac, 'hex'), Buffer.from(expectedHmac, 'hex'));
  }

  /**
   * 数据加密
   */
  static encrypt(data: string, key: string): string {
    const cipher = crypto.createCipher('aes-256-cbc', key);
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return encrypted;
  }

  /**
   * 数据解密
   */
  static decrypt(encryptedData: string, key: string): string {
    const decipher = crypto.createDecipher('aes-256-cbc', key);
    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }
}

/**
 * 时间工具
 */
export class TimeUtils {
  /**
   * 获取当前时间戳
   */
  static getCurrentTimestamp(): number {
    return Math.floor(Date.now() / 1000);
  }

  /**
   * 毫秒转秒
   */
  static msToSeconds(ms: number): number {
    return Math.floor(ms / 1000);
  }

  /**
   * 秒转毫秒
   */
  static secondsToMs(seconds: number): number {
    return seconds * 1000;
  }

  /**
   * 格式化时间
   */
  static formatTimestamp(timestamp: number): string {
    return new Date(timestamp * 1000).toISOString();
  }

  /**
   * 格式化持续时间
   */
  static formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}天${hours % 24}小时`;
    } else if (hours > 0) {
      return `${hours}小时${minutes % 60}分钟`;
    } else if (minutes > 0) {
      return `${minutes}分钟${seconds % 60}秒`;
    } else {
      return `${seconds}秒`;
    }
  }

  /**
   * 检查时间是否超时
   */
  static isExpired(timestamp: number, timeoutMs: number): boolean {
    return Date.now() - timestamp > timeoutMs;
  }
}

/**
 * 配置验证工具
 */
export class ConfigUtils {
  /**
   * 验证跨链配置
   */
  static validateCrossChainConfig(config: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 验证波卡配置
    if (!config.polkadot?.endpoint) {
      errors.push('缺少波卡端点配置');
    }
    if (!config.polkadot?.chainId) {
      errors.push('缺少波卡链ID配置');
    }
    if (!config.polkadot?.parachainId) {
      errors.push('缺少波卡平行链ID配置');
    }

    // 验证以太坊配置
    if (!config.ethereum?.endpoint) {
      errors.push('缺少以太坊端点配置');
    }
    if (!config.ethereum?.chainId) {
      errors.push('缺少以太坊链ID配置');
    }
    if (!config.ethereum?.bridgeAddress) {
      errors.push('缺少以太坊桥接地址配置');
    }

    // 验证安全配置
    if (!config.security?.maxTransferAmount) {
      errors.push('缺少最大转移金额配置');
    }
    if (!config.security?.minConfirmations) {
      errors.push('缺少最小确认数配置');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证转移请求
   */
  static validateTransferRequest(request: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!request.fromChain) {
      errors.push('缺少源链信息');
    }
    if (!request.toChain) {
      errors.push('缺少目标链信息');
    }
    if (!request.asset) {
      errors.push('缺少资产信息');
    }
    if (!request.amount) {
      errors.push('缺少转移金额');
    } else if (!AmountUtils.isValidAmount(request.amount)) {
      errors.push('无效的转移金额');
    }
    if (!request.recipient) {
      errors.push('缺少接收者地址');
    } else {
      const addressType = AddressUtils.detectAddressType(request.recipient);
      if (addressType === 'unknown') {
        errors.push('无效的接收者地址');
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

/**
 * 日志工具
 */
export class LogUtils {
  private static logLevels = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3
  };

  /**
   * 格式化日志消息
   */
  static formatLogMessage(level: string, message: string, data?: any): string {
    const timestamp = new Date().toISOString();
    const logData = data ? ` ${JSON.stringify(data)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${logData}`;
  }

  /**
   * 检查日志级别
   */
  static shouldLog(currentLevel: string, targetLevel: string): boolean {
    return this.logLevels[currentLevel] <= this.logLevels[targetLevel];
  }

  /**
   * 安全日志（隐藏敏感信息）
   */
  static safeLog(message: string, data?: any): any {
    const sanitizedData = this.sanitizeData(data);
    return {
      message,
      data: sanitizedData,
      timestamp: Date.now()
    };
  }

  /**
   * 数据脱敏
   */
  private static sanitizeData(data: any): any {
    if (!data || typeof data !== 'object') {
      return data;
    }

    const sensitiveFields = ['privateKey', 'password', 'secret', 'token', 'key'];
    const sanitized = { ...data };

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '***';
      }
    }

    return sanitized;
  }
}

/**
 * 错误处理工具
 */
export class ErrorUtils {
  /**
   * 创建跨链错误
   */
  static createCrossChainError(code: string, message: string, details?: any): Error {
    const error = new Error(message) as any;
    error.code = code;
    error.details = details;
    error.timestamp = Date.now();
    return error;
  }

  /**
   * 错误分类
   */
  static categorizeError(error: Error): 'validation' | 'network' | 'blockchain' | 'security' | 'system' | 'unknown' {
    const message = error.message.toLowerCase();

    if (message.includes('validation') || message.includes('invalid') || message.includes('格式')) {
      return 'validation';
    } else if (message.includes('network') || message.includes('connection') || message.includes('timeout')) {
      return 'network';
    } else if (message.includes('blockchain') || message.includes('transaction') || message.includes('block')) {
      return 'blockchain';
    } else if (message.includes('security') || message.includes('unauthorized') || message.includes('forbidden')) {
      return 'security';
    } else if (message.includes('system') || message.includes('internal')) {
      return 'system';
    } else {
      return 'unknown';
    }
  }

  /**
   * 错误恢复建议
   */
  static getRecoverySuggestion(error: Error): string {
    const category = this.categorizeError(error);

    switch (category) {
      case 'validation':
        return '请检查输入参数的正确性';
      case 'network':
        return '请检查网络连接或稍后重试';
      case 'blockchain':
        return '请检查区块链网络状态或交易参数';
      case 'security':
        return '请检查权限设置或联系管理员';
      case 'system':
        return '请联系技术支持团队';
      default:
        return '请稍后重试或联系技术支持';
    }
  }
}

/**
 * 性能监控工具
 */
export class PerformanceUtils {
  /**
   * 创建性能计时器
   */
  static createTimer(): () => number {
    const startTime = process.hrtime.bigint();
    return () => {
      const endTime = process.hrtime.bigint();
      return Number(endTime - startTime) / 1000000; // 转换为毫秒
    };
  }

  /**
   * 内存使用情况
   */
  static getMemoryUsage(): any {
    const usage = process.memoryUsage();
    return {
      rss: Math.round(usage.rss / 1024 / 1024 * 100) / 100, // MB
      heapTotal: Math.round(usage.heapTotal / 1024 / 1024 * 100) / 100, // MB
      heapUsed: Math.round(usage.heapUsed / 1024 / 1024 * 100) / 100, // MB
      external: Math.round(usage.external / 1024 / 1024 * 100) / 100, // MB
      arrayBuffers: Math.round(usage.arrayBuffers / 1024 / 1024 * 100) / 100 // MB
    };
  }

  /**
   * CPU使用情况
   */
  static getCpuUsage(): any {
    const usage = process.cpuUsage();
    return {
      user: usage.user,
      system: usage.system
    };
  }
}
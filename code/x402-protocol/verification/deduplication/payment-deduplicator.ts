/**
 * 防重复支付机制
 * 防止重复支付和双重支付攻击
 */

import { DeduplicationConfig, PaymentCache, PaymentRequest, Transaction } from '../types';
import { Logger } from '../utils/logger';

export interface DeduplicationResult {
  isDuplicate: boolean;
  cacheEntry?: PaymentCache;
  reason?: string;
  metadata?: Record<string, any>;
}

export interface PaymentFingerprint {
  paymentId: string;
  transactionHash?: string;
  amount: string;
  currency: string;
  from: string;
  to: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export interface DuplicateDetectionConfig {
  timeWindow: number; // 检测时间窗口，毫秒
  amountTolerance: number; // 金额容差
  addressSimilarity: number; // 地址相似度阈值
  metadataMatching: boolean; // 是否匹配元数据
  maxCacheSize: number;
  cleanupInterval: number;
}

export class PaymentDeduplicator {
  private logger: Logger;
  private config: DuplicateDetectionConfig;
  private cache: Map<string, PaymentCache> = new Map();
  private fingerprints: Map<string, PaymentFingerprint> = new Map();
  private cleanupTimer?: NodeJS.Timeout;

  constructor(config: Partial<DuplicateDetectionConfig> = {}) {
    this.logger = new Logger('PaymentDeduplicator');
    
    this.config = {
      timeWindow: 300000, // 5分钟
      amountTolerance: 0.001, // 0.1% 容差
      addressSimilarity: 0.9, // 90% 相似度
      metadataMatching: true,
      maxCacheSize: 10000,
      cleanupInterval: 60000, // 1分钟
      ...config
    };

    this.startCleanupTimer();
  }

  /**
   * 检查支付是否重复
   */
  checkDuplicate(paymentRequest: PaymentRequest): DeduplicationResult {
    try {
      this.logger.debug(`检查重复支付: ${paymentRequest.id}`);
      
      // 1. 直接通过 paymentId 检查
      const directCache = this.findByPaymentId(paymentRequest.id);
      if (directCache) {
        return {
          isDuplicate: true,
          cacheEntry: directCache,
          reason: 'Payment ID 已存在',
          metadata: { matchType: 'paymentId' }
        };
      }

      // 2. 通过交易哈希检查
      if (paymentRequest.metadata?.transactionHash) {
        const hashCache = this.findByTransactionHash(paymentRequest.metadata.transactionHash);
        if (hashCache) {
          return {
            isDuplicate: true,
            cacheEntry: hashCache,
            reason: '交易哈希已存在',
            metadata: { matchType: 'transactionHash' }
          };
        }
      }

      // 3. 通过指纹检查
      const fingerprint = this.generateFingerprint(paymentRequest);
      const fingerprintCache = this.findByFingerprint(fingerprint);
      if (fingerprintCache) {
        return {
          isDuplicate: true,
          cacheEntry: fingerprintCache,
          reason: '支付指纹匹配',
          metadata: { matchType: 'fingerprint' }
        };
      }

      // 4. 通过相似性检查
      const similarCache = this.findSimilarPayment(paymentRequest);
      if (similarCache) {
        return {
          isDuplicate: true,
          cacheEntry: similarCache,
          reason: '相似的支付已存在',
          metadata: { matchType: 'similarity' }
        };
      }

      // 5. 检查时间窗口内的重复
      const timeWindowCache = this.findInTimeWindow(paymentRequest);
      if (timeWindowCache) {
        return {
          isDuplicate: true,
          cacheEntry: timeWindowCache,
          reason: '时间窗口内存在相同支付',
          metadata: { matchType: 'timeWindow' }
        };
      }

      return {
        isDuplicate: false,
        metadata: { checkTime: Date.now() }
      };
    } catch (error) {
      this.logger.error(`检查重复支付失败: ${paymentRequest.id}`, error);
      return {
        isDuplicate: false,
        reason: `检查失败: ${error.message}`
      };
    }
  }

  /**
   * 记录支付
   */
  recordPayment(
    paymentRequest: PaymentRequest,
    transaction?: Transaction
  ): PaymentCache {
    try {
      this.logger.info(`记录支付: ${paymentRequest.id}`);
      
      const cacheEntry: PaymentCache = {
        transactionHash: transaction?.hash || paymentRequest.metadata?.transactionHash || '',
        paymentId: paymentRequest.id,
        status: transaction ? this.mapTransactionStatus(transaction.status) : 'pending',
        createdAt: Date.now(),
        lastChecked: Date.now(),
        confirmations: transaction?.confirmations || 0
      };

      // 存储到缓存
      this.cache.set(paymentRequest.id, cacheEntry);
      
      // 生成并存储指纹
      const fingerprint = this.generateFingerprint(paymentRequest);
      this.fingerprints.set(this.generateFingerprintKey(fingerprint), fingerprint);

      // 检查缓存大小，必要时清理
      if (this.cache.size > this.config.maxCacheSize) {
        this.cleanupOldEntries();
      }

      this.logger.debug(`支付已记录: ${paymentRequest.id}`, cacheEntry);
      return cacheEntry;
    } catch (error) {
      this.logger.error(`记录支付失败: ${paymentRequest.id}`, error);
      throw error;
    }
  }

  /**
   * 更新支付状态
   */
  updatePaymentStatus(
    paymentId: string,
    status: 'pending' | 'confirmed' | 'failed',
    transaction?: Transaction
  ): boolean {
    try {
      this.logger.debug(`更新支付状态: ${paymentId} -> ${status}`);
      
      const cacheEntry = this.cache.get(paymentId);
      if (!cacheEntry) {
        this.logger.warn(`支付记录不存在: ${paymentId}`);
        return false;
      }

      cacheEntry.status = status;
      cacheEntry.lastChecked = Date.now();
      
      if (transaction) {
        cacheEntry.transactionHash = transaction.hash;
        cacheEntry.confirmations = transaction.confirmations;
      }

      this.logger.debug(`支付状态已更新: ${paymentId}`, cacheEntry);
      return true;
    } catch (error) {
      this.logger.error(`更新支付状态失败: ${paymentId}`, error);
      return false;
    }
  }

  /**
   * 移除支付记录
   */
  removePayment(paymentId: string): boolean {
    try {
      this.logger.info(`移除支付记录: ${paymentId}`);
      
      const removed = this.cache.delete(paymentId);
      
      if (removed) {
        // 移除对应的指纹
        const cacheEntry = this.cache.get(paymentId);
        if (cacheEntry) {
          const fingerprint = this.generateFingerprint({
            id: paymentId,
            amount: '',
            currency: '',
            from: '',
            to: '',
            timestamp: 0
          });
          const fingerprintKey = this.generateFingerprintKey(fingerprint);
          this.fingerprints.delete(fingerprintKey);
        }
      }

      this.logger.debug(`支付记录已移除: ${paymentId}`);
      return removed;
    } catch (error) {
      this.logger.error(`移除支付记录失败: ${paymentId}`, error);
      return false;
    }
  }

  /**
   * 获取支付记录
   */
  getPaymentRecord(paymentId: string): PaymentCache | undefined {
    return this.cache.get(paymentId);
  }

  /**
   * 获取所有支付记录
   */
  getAllPaymentRecords(): PaymentCache[] {
    return Array.from(this.cache.values());
  }

  /**
   * 按状态获取支付记录
   */
  getPaymentsByStatus(status: 'pending' | 'confirmed' | 'failed'): PaymentCache[] {
    return Array.from(this.cache.values()).filter(entry => entry.status === status);
  }

  /**
   * 获取重复支付统计
   */
  getDuplicateStats(): {
    total: number;
    pending: number;
    confirmed: number;
    failed: number;
    duplicates: number;
    cacheSize: number;
  } {
    const allRecords = Array.from(this.cache.values());
    
    return {
      total: allRecords.length,
      pending: allRecords.filter(r => r.status === 'pending').length,
      confirmed: allRecords.filter(r => r.status === 'confirmed').length,
      failed: allRecords.filter(r => r.status === 'failed').length,
      duplicates: 0, // 在实际实现中，这里会计算真正的重复数量
      cacheSize: this.cache.size
    };
  }

  /**
   * 清理过期记录
   */
  cleanupExpiredRecords(): number {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [paymentId, cacheEntry] of this.cache) {
      // 检查记录是否过期（超过24小时且状态不是pending）
      const age = now - cacheEntry.createdAt;
      if (age > 86400000 && cacheEntry.status !== 'pending') { // 24小时
        this.cache.delete(paymentId);
        cleanedCount++;
        
        // 移除对应的指纹
        const fingerprint = this.generateFingerprint({
          id: paymentId,
          amount: '',
          currency: '',
          from: '',
          to: '',
          timestamp: 0
        });
        const fingerprintKey = this.generateFingerprintKey(fingerprint);
        this.fingerprints.delete(fingerprintKey);
      }
    }

    if (cleanedCount > 0) {
      this.logger.info(`清理了 ${cleanedCount} 个过期记录`);
    }

    return cleanedCount;
  }

  /**
   * 清理旧记录
   */
  private cleanupOldEntries(): void {
    const entries = Array.from(this.cache.entries());
    entries.sort((a, b) => a[1].createdAt - b[1].createdAt); // 按创建时间排序
    
    // 移除最旧的50%记录
    const toRemove = Math.floor(entries.length * 0.5);
    for (let i = 0; i < toRemove; i++) {
      const [paymentId] = entries[i];
      this.removePayment(paymentId);
    }

    this.logger.debug(`清理了 ${toRemove} 个旧记录`);
  }

  /**
   * 通过Payment ID查找
   */
  private findByPaymentId(paymentId: string): PaymentCache | undefined {
    return this.cache.get(paymentId);
  }

  /**
   * 通过交易哈希查找
   */
  private findByTransactionHash(transactionHash: string): PaymentCache | undefined {
    return Array.from(this.cache.values()).find(entry => 
      entry.transactionHash === transactionHash
    );
  }

  /**
   * 通过指纹查找
   */
  private findByFingerprint(fingerprint: PaymentFingerprint): PaymentCache | undefined {
    const fingerprintKey = this.generateFingerprintKey(fingerprint);
    const storedFingerprint = this.fingerprints.get(fingerprintKey);
    
    if (storedFingerprint) {
      return this.cache.get(storedFingerprint.paymentId);
    }
    
    return undefined;
  }

  /**
   * 查找相似支付
   */
  private findSimilarPayment(paymentRequest: PaymentRequest): PaymentCache | undefined {
    const now = Date.now();
    const timeWindow = now - this.config.timeWindow;

    for (const cacheEntry of this.cache.values()) {
      // 检查时间窗口
      if (cacheEntry.createdAt < timeWindow) {
        continue;
      }

      // 检查金额相似性
      const amountSimilarity = this.calculateAmountSimilarity(
        paymentRequest.amount,
        cacheEntry.paymentId // 这里需要从其他地方获取金额信息
      );
      
      if (amountSimilarity < (1 - this.config.amountTolerance)) {
        continue;
      }

      // 检查地址相似性
      const addressSimilarity = this.calculateAddressSimilarity(
        paymentRequest.from,
        paymentRequest.to,
        '', // 需要获取原始地址信息
        ''
      );

      if (addressSimilarity < this.config.addressSimilarity) {
        continue;
      }

      // 如果启用元数据匹配
      if (this.config.metadataMatching) {
        const metadataMatch = this.compareMetadata(
          paymentRequest.metadata,
          {} // 需要获取原始元数据
        );
        
        if (!metadataMatch) {
          continue;
        }
      }

      return cacheEntry;
    }

    return undefined;
  }

  /**
   * 查找时间窗口内的支付
   */
  private findInTimeWindow(paymentRequest: PaymentRequest): PaymentCache | undefined {
    const now = Date.now();
    const timeWindow = now - this.config.timeWindow;

    return Array.from(this.cache.values()).find(entry => {
      // 检查时间窗口
      if (entry.createdAt < timeWindow) {
        return false;
      }

      // 检查基本属性匹配
      // 这里需要更完整的实现来比较实际属性
      return true; // 简化实现
    });
  }

  /**
   * 生成支付指纹
   */
  private generateFingerprint(paymentRequest: PaymentRequest): PaymentFingerprint {
    return {
      paymentId: paymentRequest.id,
      transactionHash: paymentRequest.metadata?.transactionHash,
      amount: paymentRequest.amount,
      currency: paymentRequest.currency,
      from: paymentRequest.from.toLowerCase(),
      to: paymentRequest.to.toLowerCase(),
      timestamp: paymentRequest.timestamp,
      metadata: paymentRequest.metadata
    };
  }

  /**
   * 生成指纹键
   */
  private generateFingerprintKey(fingerprint: PaymentFingerprint): string {
    const key = `${fingerprint.amount}_${fingerprint.currency}_${fingerprint.from}_${fingerprint.to}_${fingerprint.timestamp}`;
    return this.simpleHash(key);
  }

  /**
   * 计算金额相似性
   */
  private calculateAmountSimilarity(amount1: string, amount2: string): number {
    const num1 = parseFloat(amount1);
    const num2 = parseFloat(amount2);
    
    if (isNaN(num1) || isNaN(num2)) {
      return 0;
    }

    const maxAmount = Math.max(num1, num2);
    const minAmount = Math.min(num1, num2);
    
    return maxAmount > 0 ? minAmount / maxAmount : 1;
  }

  /**
   * 计算地址相似性
   */
  private calculateAddressSimilarity(
    from1: string, 
    to1: string, 
    from2: string, 
    to2: string
  ): number {
    // 简化实现，实际应该使用更复杂的相似性算法
    const fromMatch = from1.toLowerCase() === from2.toLowerCase();
    const toMatch = to1.toLowerCase() === to2.toLowerCase();
    
    return (fromMatch ? 0.5 : 0) + (toMatch ? 0.5 : 0);
  }

  /**
   * 比较元数据
   */
  private compareMetadata(metadata1?: Record<string, any>, metadata2?: Record<string, any>): boolean {
    if (!metadata1 && !metadata2) {
      return true;
    }
    
    if (!metadata1 || !metadata2) {
      return false;
    }

    // 简单的键值对比较
    const keys1 = Object.keys(metadata1).sort();
    const keys2 = Object.keys(metadata2).sort();
    
    if (keys1.length !== keys2.length) {
      return false;
    }

    for (let i = 0; i < keys1.length; i++) {
      if (keys1[i] !== keys2[i] || metadata1[keys1[i]] !== metadata2[keys2[i]]) {
        return false;
      }
    }

    return true;
  }

  /**
   * 简单哈希函数
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * 映射交易状态
   */
  private mapTransactionStatus(transactionStatus: string): 'pending' | 'confirmed' | 'failed' {
    switch (transactionStatus) {
      case 'confirmed':
        return 'confirmed';
      case 'failed':
        return 'failed';
      default:
        return 'pending';
    }
  }

  /**
   * 启动清理定时器
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      try {
        this.cleanupExpiredRecords();
      } catch (error) {
        this.logger.error('清理过期记录时发生错误', error);
      }
    }, this.config.cleanupInterval);

    this.logger.debug(`清理定时器已启动，间隔: ${this.config.cleanupInterval}ms`);
  }

  /**
   * 销毁防重复支付器
   */
  destroy(): void {
    this.logger.info('销毁防重复支付器');
    
    // 清除清理定时器
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    
    // 清除缓存
    this.cache.clear();
    this.fingerprints.clear();
  }
}
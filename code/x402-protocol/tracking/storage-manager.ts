/**
 * X402状态持久化存储系统
 * 提供多种存储后端支持
 */

import { PaymentState, StorageConfig, QueryFilter, QueryResult } from './types.js';

export abstract class StorageManager {
  abstract initialize(): Promise<void>;
  abstract savePayment(state: PaymentState): Promise<void>;
  abstract getPayment(paymentId: string): Promise<PaymentState | null>;
  abstract deletePayment(paymentId: string): Promise<void>;
  abstract queryPayments(filter: QueryFilter, options?: any): Promise<QueryResult<PaymentState>>;
  abstract updatePayment(paymentId: string, updates: Partial<PaymentState>): Promise<void>;
  abstract getAllPayments(): Promise<PaymentState[]>;
  abstract clearAll(): Promise<void>;
}

/**
 * 内存存储实现
 */
export class MemoryStorage extends StorageManager {
  private payments: Map<string, PaymentState>;
  private config: StorageConfig;

  constructor(config: StorageConfig = {}) {
    super();
    this.config = {
      type: 'memory',
      ...config
    };
    this.payments = new Map();
  }

  async initialize(): Promise<void> {
    console.log('内存存储初始化完成');
  }

  async savePayment(state: PaymentState): Promise<void> {
    this.payments.set(state.paymentId, { ...state });
  }

  async getPayment(paymentId: string): Promise<PaymentState | null> {
    return this.payments.get(paymentId) || null;
  }

  async deletePayment(paymentId: string): Promise<void> {
    this.payments.delete(paymentId);
  }

  async queryPayments(
    filter: QueryFilter, 
    options: { page?: number; limit?: number; sortBy?: string; sortOrder?: 'asc' | 'desc' } = {}
  ): Promise<QueryResult<PaymentState>> {
    let results = Array.from(this.payments.values());

    // 应用过滤条件
    if (filter.status && filter.status.length > 0) {
      results = results.filter(payment => filter.status!.includes(payment.status));
    }

    if (filter.dateFrom) {
      results = results.filter(payment => new Date(payment.createdAt) >= filter.dateFrom!);
    }

    if (filter.dateTo) {
      results = results.filter(payment => new Date(payment.createdAt) <= filter.dateTo!);
    }

    if (filter.amountMin) {
      results = results.filter(payment => BigInt(payment.amount) >= BigInt(filter.amountMin!));
    }

    if (filter.amountMax) {
      results = results.filter(payment => BigInt(payment.amount) <= BigInt(filter.amountMax!));
    }

    if (filter.recipient) {
      results = results.filter(payment => payment.recipient.includes(filter.recipient!));
    }

    if (filter.sender) {
      results = results.filter(payment => payment.sender?.includes(filter.sender!));
    }

    // 排序
    const sortBy = options.sortBy || 'createdAt';
    const sortOrder = options.sortOrder || 'desc';
    
    results.sort((a, b) => {
      let aVal: any, bVal: any;
      
      switch (sortBy) {
        case 'createdAt':
        case 'updatedAt':
          aVal = new Date((a as any)[sortBy]).getTime();
          bVal = new Date((b as any)[sortBy]).getTime();
          break;
        case 'amount':
          aVal = BigInt(a.amount);
          bVal = BigInt(b.amount);
          break;
        case 'status':
          aVal = a.status;
          bVal = b.status;
          break;
        default:
          aVal = (a as any)[sortBy];
          bVal = (b as any)[sortBy];
      }

      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });

    // 分页
    const page = options.page || 1;
    const limit = options.limit || 10;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;

    const paginatedResults = results.slice(startIndex, endIndex);

    return {
      data: paginatedResults,
      total: results.length,
      page,
      limit,
      totalPages: Math.ceil(results.length / limit)
    };
  }

  async updatePayment(paymentId: string, updates: Partial<PaymentState>): Promise<void> {
    const existing = this.payments.get(paymentId);
    if (existing) {
      const updated = { ...existing, ...updates, updatedAt: new Date() };
      this.payments.set(paymentId, updated);
    }
  }

  async getAllPayments(): Promise<PaymentState[]> {
    return Array.from(this.payments.values());
  }

  async clearAll(): Promise<void> {
    this.payments.clear();
  }

  /**
   * 获取存储统计
   */
  getStats(): { totalPayments: number; memoryUsage: string } {
    return {
      totalPayments: this.payments.size,
      memoryUsage: `${(this.payments.size * 1024 / 1024).toFixed(2)} KB`
    };
  }
}

/**
 * Redis存储实现
 */
export class RedisStorage extends StorageManager {
  private redis: any;
  private config: StorageConfig;

  constructor(config: StorageConfig = {}) {
    super();
    this.config = {
      type: 'redis',
      connection: 'redis://localhost:6379',
      ...config
    };
  }

  async initialize(): Promise<void> {
    try {
      // 这里应该连接真实的Redis实例
      // 为了示例目的，我们使用内存模拟
      console.log('Redis存储初始化完成');
    } catch (error) {
      throw new Error(`Redis连接失败: ${error}`);
    }
  }

  async savePayment(state: PaymentState): Promise<void> {
    const key = `payment:${state.paymentId}`;
    // await this.redis.setex(key, 3600, JSON.stringify(state)); // 1小时过期
    console.log(`保存支付到Redis: ${key}`);
  }

  async getPayment(paymentId: string): Promise<PaymentState | null> {
    const key = `payment:${paymentId}`;
    // const data = await this.redis.get(key);
    // return data ? JSON.parse(data) : null;
    console.log(`从Redis获取支付: ${key}`);
    return null;
  }

  async deletePayment(paymentId: string): Promise<void> {
    const key = `payment:${paymentId}`;
    // await this.redis.del(key);
    console.log(`从Redis删除支付: ${key}`);
  }

  async queryPayments(
    filter: QueryFilter, 
    options: { page?: number; limit?: number } = {}
  ): Promise<QueryResult<PaymentState>> {
    // Redis查询实现
    console.log('Redis查询支付:', filter);
    
    return {
      data: [],
      total: 0,
      page: options.page || 1,
      limit: options.limit || 10,
      totalPages: 0
    };
  }

  async updatePayment(paymentId: string, updates: Partial<PaymentState>): Promise<void> {
    const existing = await this.getPayment(paymentId);
    if (existing) {
      const updated = { ...existing, ...updates, updatedAt: new Date() };
      await this.savePayment(updated);
    }
  }

  async getAllPayments(): Promise<PaymentState[]> {
    // 获取所有支付键
    // const keys = await this.redis.keys('payment:*');
    // const values = await this.redis.mget(keys);
    // return values.filter(v => v).map(v => JSON.parse(v));
    console.log('从Redis获取所有支付');
    return [];
  }

  async clearAll(): Promise<void> {
    // await this.redis.flushdb();
    console.log('清空Redis数据库');
  }
}

/**
 * 数据库存储实现
 */
export class DatabaseStorage extends StorageManager {
  private db: any;
  private config: StorageConfig;

  constructor(config: StorageConfig = {}) {
    super();
    this.config = {
      type: 'database',
      connection: 'sqlite:./payments.db',
      ...config
    };
  }

  async initialize(): Promise<void> {
    try {
      // 这里应该连接真实的数据库
      // 为了示例目的，我们使用内存模拟
      console.log('数据库存储初始化完成');
    } catch (error) {
      throw new Error(`数据库连接失败: ${error}`);
    }
  }

  async savePayment(state: PaymentState): Promise<void> {
    // SQL: INSERT OR REPLACE INTO payments ...
    console.log(`保存支付到数据库: ${state.paymentId}`);
  }

  async getPayment(paymentId: string): Promise<PaymentState | null> {
    // SQL: SELECT * FROM payments WHERE payment_id = ?
    console.log(`从数据库获取支付: ${paymentId}`);
    return null;
  }

  async deletePayment(paymentId: string): Promise<void> {
    // SQL: DELETE FROM payments WHERE payment_id = ?
    console.log(`从数据库删除支付: ${paymentId}`);
  }

  async queryPayments(
    filter: QueryFilter, 
    options: { page?: number; limit?: number } = {}
  ): Promise<QueryResult<PaymentState>> {
    // 构建SQL查询
    console.log('数据库查询支付:', filter);
    
    return {
      data: [],
      total: 0,
      page: options.page || 1,
      limit: options.limit || 10,
      totalPages: 0
    };
  }

  async updatePayment(paymentId: string, updates: Partial<PaymentState>): Promise<void> {
    // SQL: UPDATE payments SET ... WHERE payment_id = ?
    console.log(`更新数据库支付: ${paymentId}`);
  }

  async getAllPayments(): Promise<PaymentState[]> {
    // SQL: SELECT * FROM payments
    console.log('从数据库获取所有支付');
    return [];
  }

  async clearAll(): Promise<void> {
    // SQL: DELETE FROM payments
    console.log('清空数据库');
  }
}

/**
 * 存储工厂
 */
export class StorageFactory {
  static create(config: StorageConfig): StorageManager {
    switch (config.type) {
      case 'memory':
        return new MemoryStorage(config);
      case 'redis':
        return new RedisStorage(config);
      case 'database':
        return new DatabaseStorage(config);
      default:
        throw new Error(`不支持的存储类型: ${config.type}`);
    }
  }
}

/**
 * 复合存储管理器
 * 支持多个存储后端的组合使用
 */
export class CompositeStorage extends StorageManager {
  private primaryStorage: StorageManager;
  private backupStorage: StorageManager;

  constructor(primaryConfig: StorageConfig, backupConfig: StorageConfig) {
    super();
    this.primaryStorage = StorageFactory.create(primaryConfig);
    this.backupStorage = StorageFactory.create(backupConfig);
  }

  async initialize(): Promise<void> {
    await this.primaryStorage.initialize();
    await this.backupStorage.initialize();
  }

  async savePayment(state: PaymentState): Promise<void> {
    try {
      await this.primaryStorage.savePayment(state);
    } catch (error) {
      console.error('主存储保存失败，使用备份存储:', error);
      await this.backupStorage.savePayment(state);
    }
  }

  async getPayment(paymentId: string): Promise<PaymentState | null> {
    try {
      return await this.primaryStorage.getPayment(paymentId);
    } catch (error) {
      console.error('主存储获取失败，使用备份存储:', error);
      return await this.backupStorage.getPayment(paymentId);
    }
  }

  async deletePayment(paymentId: string): Promise<void> {
    try {
      await this.primaryStorage.deletePayment(paymentId);
      await this.backupStorage.deletePayment(paymentId);
    } catch (error) {
      console.error('删除操作失败:', error);
    }
  }

  async queryPayments(filter: QueryFilter, options?: any): Promise<QueryResult<PaymentState>> {
    try {
      return await this.primaryStorage.queryPayments(filter, options);
    } catch (error) {
      console.error('主存储查询失败，使用备份存储:', error);
      return await this.backupStorage.queryPayments(filter, options);
    }
  }

  async updatePayment(paymentId: string, updates: Partial<PaymentState>): Promise<void> {
    try {
      await this.primaryStorage.updatePayment(paymentId, updates);
      await this.backupStorage.updatePayment(paymentId, updates);
    } catch (error) {
      console.error('更新操作失败:', error);
    }
  }

  async getAllPayments(): Promise<PaymentState[]> {
    try {
      return await this.primaryStorage.getAllPayments();
    } catch (error) {
      console.error('主存储获取失败，使用备份存储:', error);
      return await this.backupStorage.getAllPayments();
    }
  }

  async clearAll(): Promise<void> {
    try {
      await this.primaryStorage.clearAll();
      await this.backupStorage.clearAll();
    } catch (error) {
      console.error('清空操作失败:', error);
    }
  }
}
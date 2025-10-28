import LRUCache from 'lru-cache';
import { CacheConfig } from '../types';

export class CacheManager {
  private cache: LRUCache<string, any>;
  private config: CacheConfig;

  constructor(config: CacheConfig) {
    this.config = config;
    this.cache = new LRUCache({
      max: config.maxSize,
      ttl: config.ttl,
      updateAgeOnGet: true,
      updateAgeOnHas: true
    });
  }

  /**
   * 设置缓存
   */
  set(key: string, value: any, ttl?: number): void {
    try {
      if (ttl) {
        this.cache.set(key, value, { ttl });
      } else {
        this.cache.set(key, value);
      }
    } catch (error) {
      console.warn('Cache set error:', error);
    }
  }

  /**
   * 获取缓存
   */
  get<T>(key: string): T | undefined {
    try {
      return this.cache.get(key) as T;
    } catch (error) {
      console.warn('Cache get error:', error);
      return undefined;
    }
  }

  /**
   * 检查缓存是否存在
   */
  has(key: string): boolean {
    try {
      return this.cache.has(key);
    } catch (error) {
      console.warn('Cache has error:', error);
      return false;
    }
  }

  /**
   * 删除缓存
   */
  delete(key: string): boolean {
    try {
      return this.cache.delete(key);
    } catch (error) {
      console.warn('Cache delete error:', error);
      return false;
    }
  }

  /**
   * 清空缓存
   */
  clear(): void {
    try {
      this.cache.clear();
    } catch (error) {
      console.warn('Cache clear error:', error);
    }
  }

  /**
   * 获取缓存大小
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * 获取缓存统计信息
   */
  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.cache.max,
      ttl: this.config.ttl,
      usage: this.cache.size / this.cache.max
    };
  }

  /**
   * 预热缓存
   */
  async warmup(data: Record<string, any>): Promise<void> {
    try {
      for (const [key, value] of Object.entries(data)) {
        this.set(key, value);
      }
    } catch (error) {
      console.warn('Cache warmup error:', error);
    }
  }

  /**
   * 清理过期缓存
   */
  cleanup(): void {
    try {
      // LRUCache 自动处理过期，这里可以添加额外的清理逻辑
      const stats = this.getStats();
      if (stats.usage > 0.9) {
        console.warn('Cache usage is high:', stats.usage);
      }
    } catch (error) {
      console.warn('Cache cleanup error:', error);
    }
  }
}

// 全局缓存实例
let globalCache: CacheManager | null = null;

export const getCache = (config?: CacheConfig): CacheManager => {
  if (!globalCache && config) {
    globalCache = new CacheManager(config);
  }
  return globalCache!;
};

// 专用缓存实例
export const balanceCache = new CacheManager({
  ttl: 30000,
  maxSize: 10000,
  enableCompression: false
});

export const blockCache = new CacheManager({
  ttl: 60000,
  maxSize: 5000,
  enableCompression: false
});

export const transactionCache = new CacheManager({
  ttl: 120000,
  maxSize: 2000,
  enableCompression: false
});

export const metadataCache = new CacheManager({
  ttl: 3600000, // 1小时
  maxSize: 100,
  enableCompression: true
});
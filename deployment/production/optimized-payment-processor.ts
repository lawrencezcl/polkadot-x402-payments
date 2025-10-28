/**
 * 优化后的支付处理器
 * 实施异步处理、缓存、批处理等性能优化策略
 */

import { Redis } from 'ioredis';

// Redis缓存管理器
class CacheManager {
  private redis: Redis;
  private memoryCache: Map<string, any> = new Map();
  private cacheExpiry: Map<string, number> = new Map();

  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      db: 0,
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });

    // 定期清理过期内存缓存
    setInterval(() => this.cleanupMemoryCache(), 60000);
  }

  // 缓存用户交易列表
  async getUserTransactions(userId: string, status?: string, limit: number = 50): Promise<any[]> {
    const cacheKey = `transactions:${userId}:${status || 'all'}:${limit}`;
    
    // 先从内存缓存获取
    if (this.memoryCache.has(cacheKey)) {
      const expiry = this.cacheExpiry.get(cacheKey);
      if (expiry && expiry > Date.now()) {
        return this.memoryCache.get(cacheKey);
      }
    }

    // 再从Redis缓存获取
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        const data = JSON.parse(cached);
        // 回写到内存缓存
        this.memoryCache.set(cacheKey, data);
        this.cacheExpiry.set(cacheKey, Date.now() + 300000); // 5分钟
        return data;
      }
    } catch (error) {
      console.warn('Redis cache miss:', error);
    }

    // 缓存未命中，查询数据库
    const transactions = await this.fetchTransactionsFromDB(userId, status, limit);
    
    // 写入缓存
    await this.setCache(cacheKey, transactions, 300); // 5分钟缓存
    
    return transactions;
  }

  // 设置缓存
  async setCache(key: string, data: any, ttl: number = 300): Promise<void> {
    try {
      // 写入Redis
      await this.redis.setex(key, ttl, JSON.stringify(data));
      
      // 写入内存缓存
      this.memoryCache.set(key, data);
      this.cacheExpiry.set(key, Date.now() + ttl * 1000);
    } catch (error) {
      console.warn('Cache write failed:', error);
    }
  }

  // 失效缓存
  async invalidateCache(pattern: string): Promise<void> {
    try {
      const keys = await this.redis.keys(pattern);
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
      
      // 清理内存缓存
      for (const key of this.memoryCache.keys()) {
        if (key.includes(pattern.replace('*', ''))) {
          this.memoryCache.delete(key);
          this.cacheExpiry.delete(key);
        }
      }
    } catch (error) {
      console.warn('Cache invalidation failed:', error);
    }
  }

  // 延迟失效（防止缓存雪崩）
  async invalidateWithDelay(pattern: string, delay: number = 1000): Promise<void> {
    setTimeout(async () => {
      await this.invalidateCache(pattern);
    }, delay);
  }

  private async fetchTransactionsFromDB(userId: string, status?: string, limit: number = 50): Promise<any[]> {
    // 优化的数据库查询
    const query = `
      SELECT id, amount, asset_type, status, created_at, network, blockchain_hash
      FROM transactions 
      WHERE user_id = $1 
      ${status ? 'AND status = $2' : ''}
      ORDER BY created_at DESC 
      LIMIT $${status ? 3 : 2}
    `;
    
    const params = status ? [userId, status, limit] : [userId, limit];
    
    // 这里应该使用实际的数据库连接
    // const result = await db.query(query, params);
    // return result.rows;
    
    // 模拟数据
    return [];
  }

  private cleanupMemoryCache(): void {
    const now = Date.now();
    for (const [key, expiry] of this.cacheExpiry.entries()) {
      if (expiry < now) {
        this.memoryCache.delete(key);
        this.cacheExpiry.delete(key);
      }
    }
  }
}

// 并发限制器
class ConcurrencyLimiter {
  private maxConcurrent: number;
  private running: number = 0;
  private queue: Array<{ fn: Function; resolve: Function; reject: Function }> = [];

  constructor(maxConcurrent: number = 10) {
    this.maxConcurrent = maxConcurrent;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push({ fn, resolve, reject });
      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.running >= this.maxConcurrent || this.queue.length === 0) {
      return;
    }

    this.running++;
    const { fn, resolve, reject } = this.queue.shift()!;

    try {
      const result = await fn();
      resolve(result);
    } catch (error) {
      reject(error);
    } finally {
      this.running--;
      this.processQueue();
    }
  }
}

// 性能监控器
class PerformanceMonitor {
  private metrics: Map<string, number[]> = new Map();

  async recordMetric(name: string, value: number): Promise<void> {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }
    
    const values = this.metrics.get(name)!;
    values.push(value);
    
    // 保持最近1000个数据点
    if (values.length > 1000) {
      values.shift();
    }
  }

  getAverageMetric(name: string): number {
    const values = this.metrics.get(name) || [];
    if (values.length === 0) return 0;
    
    return values.reduce((sum, val) => sum + val, 0) / values.length;
  }

  getPercentileMetric(name: string, percentile: number): number {
    const values = this.metrics.get(name) || [];
    if (values.length === 0) return 0;
    
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    
    return sorted[Math.max(0, index)];
  }
}

// 优化后的支付处理器
Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-application-name, x-request-id, x-user-agent, x-forwarded-for',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
    'Access-Control-Max-Age': '86400',
    'Access-Control-Allow-Credentials': 'false'
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const startTime = Date.now();
  let performanceData: any = {};

  try {
    const requestData = await req.json();
    const { action } = requestData;

    // 初始化优化组件
    const cacheManager = new CacheManager();
    const concurrencyLimiter = new ConcurrencyLimiter(10);
    const performanceMonitor = new PerformanceMonitor();

    // 记录请求开始
    await performanceMonitor.recordMetric('requests_total', 1);

    if (action === 'create_payment') {
      const result = await concurrencyLimiter.execute(async () => {
        return await handleCreatePayment(requestData, cacheManager, performanceMonitor);
      });
      
      performanceData = result.performance;
      return new Response(JSON.stringify(result), {
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json',
          'X-Response-Time': `${Date.now() - startTime}ms`
        },
      });

    } else if (action === 'get_transactions') {
      const result = await concurrencyLimiter.execute(async () => {
        return await handleGetTransactions(requestData, cacheManager, performanceMonitor);
      });
      
      performanceData = result.performance;
      return new Response(JSON.stringify(result), {
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json',
          'X-Response-Time': `${Date.now() - startTime}ms`
        },
      });

    } else if (action === 'batch_create_payments') {
      const result = await concurrencyLimiter.execute(async () => {
        return await handleBatchCreatePayments(requestData, cacheManager, performanceMonitor);
      });
      
      performanceData = result.performance;
      return new Response(JSON.stringify(result), {
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json',
          'X-Response-Time': `${Date.now() - startTime}ms`
        },
      });

    } else {
      return new Response(JSON.stringify({
        error: { 
          code: 'INVALID_ACTION', 
          message: 'Invalid action. Use: create_payment, get_transactions, or batch_create_payments' 
        }
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      });
    }

  } catch (error) {
    console.error('Optimized Payment Processor error:', error);
    
    // 记录错误
    await recordError('payment_processor_error', error);
    
    return new Response(JSON.stringify({
      error: { 
        code: 'FUNCTION_ERROR', 
        message: error.message 
      }
    }), {
      headers: { 
        ...corsHeaders, 
        'Content-Type': 'application/json',
        'X-Response-Time': `${Date.now() - startTime}ms`
      },
      status: 500,
    });
  }
});

// 处理创建支付
async function handleCreatePayment(requestData: any, cacheManager: CacheManager, performanceMonitor: PerformanceMonitor) {
  const { user_id, amount, currency = 'USD', metadata = {} } = requestData;

  if (!user_id || !amount) {
    throw new Error('user_id and amount are required');
  }

  const transactionId = crypto.randomUUID();
  const now = new Date().toISOString();

  const paymentData = {
    transaction_id: transactionId,
    user_id: user_id,
    amount: parseFloat(amount),
    asset_type: currency,
    network: metadata.network || 'ethereum',
    status: 'pending',
    payment_payload: metadata || {},
    blockchain_hash: metadata.blockchain_hash || null,
    facilitator_url: metadata.facilitator_url || null,
    signature: metadata.signature || null,
    verified: false
  };

  const dbStartTime = Date.now();

  // 创建支付记录（优化后的数据库操作）
  const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/transactions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
      'apikey': Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal'
    },
    body: JSON.stringify(paymentData)
  });

  const dbTime = Date.now() - dbStartTime;
  await performanceMonitor.recordMetric('db_create_time', dbTime);

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to create payment: ${errorText}`);
  }

  // 异步记录日志（不阻塞响应）
  logPaymentCreation(transactionId, user_id, amount, currency).catch(console.error);

  // 异步更新缓存（不阻塞响应）
  updateUserTransactionsCache(cacheManager, user_id).catch(console.error);

  const responseTime = Date.now() - Date.now();

  return {
    success: true,
    message: 'Payment created successfully',
    transaction: optimizeTransactionResponse({
      id: transactionId,
      amount: amount,
      asset_type: currency,
      status: 'pending',
      created_at: now
    }),
    performance: {
      response_time: responseTime,
      db_time: dbTime,
      cached: false
    }
  };
}

// 处理获取交易列表
async function handleGetTransactions(requestData: any, cacheManager: CacheManager, performanceMonitor: PerformanceMonitor) {
  const { user_id, status, limit = 50, cursor } = requestData;

  if (!user_id) {
    throw new Error('user_id is required');
  }

  const cacheStartTime = Date.now();
  const transactions = await cacheManager.getUserTransactions(user_id, status, limit);
  const cacheTime = Date.now() - cacheStartTime;
  
  await performanceMonitor.recordMetric('cache_get_time', cacheTime);

  const responseTime = Date.now() - Date.now();

  return {
    success: true,
    transactions: optimizeTransactionsResponse(transactions),
    count: transactions.length,
    pagination: {
      limit: limit,
      cursor: cursor,
      has_more: transactions.length === limit
    },
    performance: {
      response_time: responseTime,
      cache_time: cacheTime,
      cached: transactions.length > 0 // 简单判断是否来自缓存
    }
  };
}

// 处理批量创建支付
async function handleBatchCreatePayments(requestData: any, cacheManager: CacheManager, performanceMonitor: PerformanceMonitor) {
  const { payments } = requestData;

  if (!payments || !Array.isArray(payments) || payments.length === 0) {
    throw new Error('payments array is required');
  }

  if (payments.length > 100) {
    throw new Error('Maximum 100 payments per batch');
  }

  const batchSize = 20;
  const results = [];
  const errors = [];

  // 分批处理
  for (let i = 0; i < payments.length; i += batchSize) {
    const batch = payments.slice(i, i + batchSize);
    
    try {
      const batchResults = await processBatch(batch, cacheManager);
      results.push(...batchResults);
    } catch (error) {
      errors.push({ batch_index: i / batchSize, error: error.message });
    }
  }

  const responseTime = Date.now() - Date.now();

  return {
    success: true,
    message: `Batch processing completed: ${results.length} successful, ${errors.length} failed`,
    results: {
      successful: results.length,
      failed: errors.length,
      total: payments.length
    },
    details: {
      results: results.slice(0, 10), // 只返回前10个结果
      errors: errors.slice(0, 10)    // 只返回前10个错误
    },
    performance: {
      response_time: responseTime,
      batch_size: payments.length,
      processed_batches: Math.ceil(payments.length / batchSize)
    }
  };
}

// 批量处理函数
async function processBatch(batch: any[], cacheManager: CacheManager): Promise<any[]> {
  const results = [];
  
  // 并行处理批次中的支付（限制并发数）
  const concurrencyLimiter = new ConcurrencyLimiter(5);
  
  const promises = batch.map(payment => 
    concurrencyLimiter.execute(async () => {
      try {
        const transactionId = crypto.randomUUID();
        const paymentData = {
          transaction_id: transactionId,
          user_id: payment.user_id,
          amount: parseFloat(payment.amount),
          asset_type: payment.currency || 'USD',
          network: payment.metadata?.network || 'ethereum',
          status: 'pending',
          payment_payload: payment.metadata || {},
          blockchain_hash: payment.metadata?.blockchain_hash || null,
          facilitator_url: payment.metadata?.facilitator_url || null,
          signature: payment.metadata?.signature || null,
          verified: false
        };

        const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/transactions`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            'apikey': Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal'
          },
          body: JSON.stringify(paymentData)
        });

        if (response.ok) {
          return {
            success: true,
            transaction_id: transactionId,
            amount: payment.amount,
            currency: payment.currency || 'USD'
          };
        } else {
          throw new Error(`Database error: ${response.status}`);
        }
      } catch (error) {
        return {
          success: false,
          error: error.message,
          payment_data: payment
        };
      }
    })
  );

  const batchResults = await Promise.all(promises);
  return batchResults;
}

// 优化交易响应
function optimizeTransactionResponse(transaction: any) {
  return {
    id: transaction.id,
    amount: transaction.amount,
    asset_type: transaction.asset_type,
    status: transaction.status,
    created_at: transaction.created_at,
    network: transaction.network
  };
}

// 优化交易列表响应
function optimizeTransactionsResponse(transactions: any[]) {
  return transactions.map(transaction => ({
    id: transaction.id,
    amount: transaction.amount,
    asset_type: transaction.asset_type,
    status: transaction.status,
    created_at: transaction.created_at,
    network: transaction.network,
    blockchain_hash: transaction.blockchain_hash
  }));
}

// 异步记录日志
async function logPaymentCreation(transactionId: string, userId: string, amount: number, currency: string): Promise<void> {
  try {
    await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/audit_logs`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        'apikey': Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({
        user_id: userId,
        action: 'payment_created',
        resource: 'transactions',
        metadata: {
          transaction_id: transactionId,
          amount: amount,
          asset_type: currency
        },
        created_at: new Date().toISOString()
      })
    });
  } catch (error) {
    console.error('Failed to log payment creation:', error);
  }
}

// 异步更新缓存
async function updateUserTransactionsCache(cacheManager: CacheManager, userId: string): Promise<void> {
  try {
    // 延迟失效，让新支付在下一次请求时更新缓存
    await cacheManager.invalidateWithDelay(`transactions:${userId}:*`, 2000);
  } catch (error) {
    console.error('Failed to update cache:', error);
  }
}

// 记录错误
async function recordError(action: string, error: any): Promise<void> {
  try {
    await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/audit_logs`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        'apikey': Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal'
      },
      body: JSON.stringify({
        user_id: 'system',
        action: action,
        resource: 'payment_processor',
        metadata: {
          level: 'error',
          error_message: error.message,
          error_stack: error.stack,
          timestamp: new Date().toISOString()
        },
        created_at: new Date().toISOString()
      })
    });
  } catch (logError) {
    console.error('Failed to record error:', logError);
  }
}
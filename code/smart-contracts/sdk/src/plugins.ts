import { SDKPlugin, ContractCall, TransactionResult, SDKError } from './types';

/**
 * 插件管理器
 */
export class PluginManager {
  private plugins: Map<string, SDKPlugin> = new Map();
  private initializedPlugins: Set<string> = new Set();
  private hooks: {
    beforeTransaction: ((call: ContractCall) => ContractCall | Promise<ContractCall>)[];
    afterTransaction: ((result: TransactionResult) => void | Promise<void>)[];
    onError: ((error: SDKError) => void | Promise<void>)[];
  } = {
    beforeTransaction: [],
    afterTransaction: [],
    onError: []
  };

  /**
   * 注册插件
   */
  async registerPlugin(plugin: SDKPlugin): Promise<void> {
    if (this.plugins.has(plugin.name)) {
      throw new Error(`插件已存在: ${plugin.name}`);
    }

    this.plugins.set(plugin.name, plugin);
    
    // 如果插件有钩子函数，添加到钩子列表
    if (plugin.hooks) {
      if (plugin.hooks.beforeTransaction) {
        this.hooks.beforeTransaction.push(plugin.hooks.beforeTransaction);
      }
      if (plugin.hooks.afterTransaction) {
        this.hooks.afterTransaction.push(plugin.hooks.afterTransaction);
      }
      if (plugin.hooks.onError) {
        this.hooks.onError.push(plugin.hooks.onError);
      }
    }
  }

  /**
   * 初始化插件
   */
  async initializePlugins(sdk: any): Promise<void> {
    const initPromises = Array.from(this.plugins.values()).map(async (plugin) => {
      try {
        await plugin.initialize(sdk);
        this.initializedPlugins.add(plugin.name);
        console.log(`插件初始化成功: ${plugin.name} v${plugin.version}`);
      } catch (error) {
        console.error(`插件初始化失败: ${plugin.name}`, error);
        throw error;
      }
    });

    await Promise.all(initPromises);
  }

  /**
   * 销毁插件
   */
  async destroyPlugins(): Promise<void> {
    const destroyPromises = Array.from(this.plugins.values())
      .filter(plugin => plugin.destroy)
      .map(async (plugin) => {
        try {
          if (plugin.destroy) {
            await plugin.destroy();
          }
          this.initializedPlugins.delete(plugin.name);
          console.log(`插件销毁成功: ${plugin.name}`);
        } catch (error) {
          console.error(`插件销毁失败: ${plugin.name}`, error);
        }
      });

    await Promise.all(destroyPromises);
  }

  /**
   * 注销插件
   */
  async unregisterPlugin(pluginName: string): Promise<void> {
    const plugin = this.plugins.get(pluginName);
    if (!plugin) {
      throw new Error(`插件不存在: ${pluginName}`);
    }

    // 如果插件已初始化，先销毁
    if (this.initializedPlugins.has(pluginName) && plugin.destroy) {
      await plugin.destroy();
      this.initializedPlugins.delete(pluginName);
    }

    this.plugins.delete(pluginName);

    // 移除钩子函数
    if (plugin.hooks) {
      if (plugin.hooks.beforeTransaction) {
        const index = this.hooks.beforeTransaction.indexOf(plugin.hooks.beforeTransaction);
        if (index > -1) {
          this.hooks.beforeTransaction.splice(index, 1);
        }
      }
      if (plugin.hooks.afterTransaction) {
        const index = this.hooks.afterTransaction.indexOf(plugin.hooks.afterTransaction);
        if (index > -1) {
          this.hooks.afterTransaction.splice(index, 1);
        }
      }
      if (plugin.hooks.onError) {
        const index = this.hooks.onError.indexOf(plugin.hooks.onError);
        if (index > -1) {
          this.hooks.onError.splice(index, 1);
        }
      }
    }
  }

  /**
   * 获取插件
   */
  getPlugin(pluginName: string): SDKPlugin | undefined {
    return this.plugins.get(pluginName);
  }

  /**
   * 获取所有插件
   */
  getAllPlugins(): SDKPlugin[] {
    return Array.from(this.plugins.values());
  }

  /**
   * 获取已初始化的插件
   */
  getInitializedPlugins(): SDKPlugin[] {
    return Array.from(this.plugins.values()).filter(plugin => 
      this.initializedPlugins.has(plugin.name)
    );
  }

  /**
   * 执行交易前钩子
   */
  async executeBeforeTransactionHooks(call: ContractCall): Promise<ContractCall> {
    let result = call;
    
    for (const hook of this.hooks.beforeTransaction) {
      try {
        result = await hook(result);
      } catch (error) {
        console.error('交易前钩子执行失败:', error);
      }
    }
    
    return result;
  }

  /**
   * 执行交易后钩子
   */
  async executeAfterTransactionHooks(result: TransactionResult): Promise<void> {
    for (const hook of this.hooks.afterTransaction) {
      try {
        await hook(result);
      } catch (error) {
        console.error('交易后钩子执行失败:', error);
      }
    }
  }

  /**
   * 执行错误钩子
   */
  async executeErrorHooks(error: SDKError): Promise<void> {
    for (const hook of this.hooks.onError) {
      try {
        await hook(error);
      } catch (hookError) {
        console.error('错误钩子执行失败:', hookError);
      }
    }
  }

  /**
   * 获取插件统计
   */
  getPluginStats(): {
    total: number;
    initialized: number;
    plugins: { name: string; version: string; initialized: boolean }[];
  } {
    const plugins = Array.from(this.plugins.values()).map(plugin => ({
      name: plugin.name,
      version: plugin.version,
      initialized: this.initializedPlugins.has(plugin.name)
    }));

    return {
      total: plugins.length,
      initialized: this.initializedPlugins.size,
      plugins
    };
  }
}

/**
 * 内置插件：日志插件
 */
export class LoggingPlugin implements SDKPlugin {
  name = 'logging';
  version = '1.0.0';
  private logLevel: 'debug' | 'info' | 'warn' | 'error' = 'info';

  constructor(logLevel: 'debug' | 'info' | 'warn' | 'error' = 'info') {
    this.logLevel = logLevel;
  }

  async initialize(sdk: any): Promise<void> {
    console.log('日志插件初始化');
  }

  hooks = {
    beforeTransaction: (call: ContractCall) => {
      this.log('info', '交易前', { method: call.method, args: call.args });
      return call;
    },
    afterTransaction: (result: TransactionResult) => {
      this.log('info', '交易后', { 
        hash: result.hash, 
        status: result.status,
        blockNumber: result.blockNumber 
      });
    },
    onError: (error: SDKError) => {
      this.log('error', 'SDK错误', error);
    }
  };

  private log(level: string, message: string, data?: any): void {
    const levels = { debug: 0, info: 1, warn: 2, error: 3 };
    const currentLevel = levels[this.logLevel];
    const messageLevel = levels[level as keyof typeof levels];

    if (messageLevel >= currentLevel) {
      const timestamp = new Date().toISOString();
      const logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
      
      if (data) {
        console.log(logMessage, data);
      } else {
        console.log(logMessage);
      }
    }
  }
}

/**
 * 内置插件：性能监控插件
 */
export class PerformanceMonitoringPlugin implements SDKPlugin {
  name = 'performance-monitoring';
  version = '1.0.0';
  private metrics: Map<string, number[]> = new Map();

  async initialize(sdk: any): Promise<void> {
    console.log('性能监控插件初始化');
  }

  hooks = {
    beforeTransaction: (call: ContractCall) => {
      const startTime = Date.now();
      (call as any)._startTime = startTime;
      return call;
    },
    afterTransaction: (result: TransactionResult) => {
      const endTime = Date.now();
      const call = result as any;
      
      if (call._startTime) {
        const duration = endTime - call._startTime;
        this.recordMetric('transaction_duration', duration);
        
        if (result.success) {
          this.recordMetric('successful_transactions', 1);
        } else {
          this.recordMetric('failed_transactions', 1);
        }
      }
    },
    onError: (error: SDKError) => {
      this.recordMetric('errors', 1);
    }
  };

  private recordMetric(name: string, value: number): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }
    
    const values = this.metrics.get(name)!;
    values.push(value);
    
    // 限制历史记录大小
    if (values.length > 1000) {
      values.shift();
    }
  }

  getMetrics(): { [name: string]: { average: number; count: number; latest: number } } {
    const result: { [name: string]: { average: number; count: number; latest: number } } = {};
    
    this.metrics.forEach((values, name) => {
      const sum = values.reduce((acc, val) => acc + val, 0);
      result[name] = {
        average: values.length > 0 ? sum / values.length : 0,
        count: values.length,
        latest: values[values.length - 1] || 0
      };
    });
    
    return result;
  }
}

/**
 * 内置插件：重试插件
 */
export class RetryPlugin implements SDKPlugin {
  name = 'retry';
  version = '1.0.0';
  private maxRetries: number = 3;
  private retryDelay: number = 1000;

  constructor(maxRetries: number = 3, retryDelay: number = 1000) {
    this.maxRetries = maxRetries;
    this.retryDelay = retryDelay;
  }

  async initialize(sdk: any): Promise<void> {
    console.log('重试插件初始化');
  }

  hooks = {
    beforeTransaction: async (call: ContractCall) => {
      // 添加重试计数
      (call as any)._retryCount = 0;
      return call;
    },
    afterTransaction: async (result: TransactionResult) => {
      const call = result as any;
      
      if (!result.success && call._retryCount < this.maxRetries) {
        call._retryCount++;
        
        // 延迟后重试
        await this.delay(this.retryDelay * call._retryCount);
        
        // 这里应该触发重试逻辑
        // 简化实现，实际需要重新执行交易
        console.log(`重试交易，第 ${call._retryCount} 次尝试`);
      }
    }
  };

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * 内置插件：缓存插件
 */
export class CachePlugin implements SDKPlugin {
  name = 'cache';
  version = '1.0.0';
  private cache: Map<string, { data: any; timestamp: number; ttl: number }> = new Map();
  private defaultTTL: number = 300000; // 5分钟

  constructor(defaultTTL: number = 300000) {
    this.defaultTTL = defaultTTL;
  }

  async initialize(sdk: any): Promise<void> {
    console.log('缓存插件初始化');
  }

  hooks = {
    beforeTransaction: (call: ContractCall) => {
      // 对于查询操作，尝试从缓存获取
      if (this.isQueryOperation(call)) {
        const cached = this.getFromCache(call);
        if (cached) {
          // 返回缓存结果，跳过实际调用
          (call as any)._cachedResult = cached;
        }
      }
      return call;
    },
    afterTransaction: (result: TransactionResult) => {
      const call = result as any;
      
      // 如果是查询操作且成功，缓存结果
      if (this.isQueryOperation(call) && result.success) {
        this.addToCache(call, result);
      }
    }
  };

  private isQueryOperation(call: ContractCall): boolean {
    // 简化实现，假设以 'get' 开头的方法是查询操作
    return call.method.startsWith('get') || call.method.startsWith('query');
  }

  private getFromCache(call: ContractCall): any | null {
    const key = this.generateCacheKey(call);
    const cached = this.cache.get(key);
    
    if (cached && Date.now() - cached.timestamp < cached.ttl) {
      return cached.data;
    }
    
    return null;
  }

  private addToCache(call: ContractCall, result: TransactionResult): void {
    const key = this.generateCacheKey(call);
    const ttl = (call as any).ttl || this.defaultTTL;
    
    this.cache.set(key, {
      data: result,
      timestamp: Date.now(),
      ttl
    });
  }

  private generateCacheKey(call: ContractCall): string {
    return `${call.method}_${JSON.stringify(call.args)}`;
  }

  clearCache(): void {
    this.cache.clear();
  }

  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    };
  }
}

/**
 * 内置插件：验证插件
 */
export class ValidationPlugin implements SDKPlugin {
  name = 'validation';
  version = '1.0.0';

  async initialize(sdk: any): Promise<void> {
    console.log('验证插件初始化');
  }

  hooks = {
    beforeTransaction: (call: ContractCall) => {
      this.validateCall(call);
      return call;
    }
  };

  private validateCall(call: ContractCall): void {
    if (!call.method) {
      throw new Error('交易方法名不能为空');
    }

    if (!Array.isArray(call.args)) {
      throw new Error('交易参数必须是数组');
    }

    // 添加更多验证逻辑
    if (call.method === 'createPayment') {
      this.validateCreatePayment(call);
    }
  }

  private validateCreatePayment(call: ContractCall): void {
    const [recipient, amount, expiry] = call.args;
    
    if (!recipient || typeof recipient !== 'string') {
      throw new Error('收款地址无效');
    }

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      throw new Error('支付金额无效');
    }

    if (!expiry || typeof expiry !== 'number' || expiry <= 0) {
      throw new Error('过期时间无效');
    }
  }
}

// 导出默认插件管理器
export const defaultPluginManager = new PluginManager();

// 注册内置插件
export function registerBuiltInPlugins(): void {
  defaultPluginManager.registerPlugin(new LoggingPlugin());
  defaultPluginManager.registerPlugin(new PerformanceMonitoringPlugin());
  defaultPluginManager.registerPlugin(new RetryPlugin());
  defaultPluginManager.registerPlugin(new CachePlugin());
  defaultPluginManager.registerPlugin(new ValidationPlugin());
}
/**
 * 跨链支付测试工具函数
 * 提供测试过程中使用的通用工具函数
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/**
 * 网络连接工具
 */
class NetworkUtils {
  /**
   * 测试网络连接
   */
  static async testConnection(endpoint, timeout = 5000) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      const response = await fetch(endpoint, {
        signal: controller.signal,
        method: 'HEAD'
      });
      
      clearTimeout(timeoutId);
      return response.ok;
    } catch (error) {
      return false;
    }
  }

  /**
   * 获取网络状态
   */
  static async getNetworkStatus(endpoint) {
    try {
      const startTime = Date.now();
      const isConnected = await this.testConnection(endpoint);
      const responseTime = Date.now() - startTime;
      
      return {
        connected: isConnected,
        responseTime,
        endpoint,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        connected: false,
        error: error.message,
        endpoint,
        timestamp: new Date().toISOString()
      };
    }
  }
}

/**
 * 数据验证工具
 */
class ValidationUtils {
  /**
   * 验证地址格式
   */
  static isValidAddress(address, type = 'ss58') {
    if (!address || typeof address !== 'string') {
      return false;
    }

    switch (type) {
      case 'ss58':
        // Substrate地址格式验证
        return /^5[1-9A-Ha-hJ-NP-Z]{47}$/.test(address);
      case 'ethereum':
        // Ethereum地址格式验证
        return /^0x[a-fA-F0-9]{40}$/.test(address);
      case 'bitcoin':
        // Bitcoin地址格式验证
        return /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address);
      default:
        return false;
    }
  }

  /**
   * 验证金额格式
   */
  static isValidAmount(amount, decimals = 18) {
    if (typeof amount === 'string') {
      amount = BigInt(amount);
    }
    
    if (typeof amount !== 'bigint') {
      return false;
    }
    
    return amount >= 0n && amount < (10n ** BigInt(decimals + 10));
  }

  /**
   * 验证交易哈希
   */
  static isValidTransactionHash(hash) {
    if (!hash || typeof hash !== 'string') {
      return false;
    }
    
    // 支持多种链的交易哈希格式
    return /^0x[a-fA-F0-9]{64}$/.test(hash) || // Ethereum格式
           /^[a-fA-F0-9]{64}$/.test(hash) ||  // 原始hex格式
           /^[a-zA-Z0-9]{44,88}$/.test(hash); // Base58格式
  }

  /**
   * 验证XCM消息格式
   */
  static validateXCMMessage(message) {
    try {
      if (!message || typeof message !== 'object') {
        return { valid: false, error: '消息格式无效' };
      }

      // 检查版本
      if (!message.V3) {
        return { valid: false, error: '不支持的XCM版本' };
      }

      // 检查指令
      if (!message.V3.instructions || !Array.isArray(message.V3.instructions)) {
        return { valid: false, error: 'XCM指令格式无效' };
      }

      // 检查指令类型
      const validInstructions = [
        'WithdrawAsset', 'ReserveAssetDeposited', 'DepositAsset',
        'DepositReserveAsset', 'ExchangeAsset', 'InitiateReserveWithdraw',
        'InitiateTeleport', 'QueryHolding', 'QueryResponse',
        'Transact', 'TransferAsset', 'TransferReserveAsset',
        'UnlockAsset', 'WithdrawReservation', 'ClearError',
        'ClaimAsset', 'Trap', 'SubscribeVersion', 'UnsubscribeVersion'
      ];

      for (const instruction of message.V3.instructions) {
        const instructionKeys = Object.keys(instruction);
        if (instructionKeys.length === 0) {
          return { valid: false, error: '空的XCM指令' };
        }

        const isValid = instructionKeys.some(key => validInstructions.includes(key));
        if (!isValid) {
          return { valid: false, error: `无效的XCM指令类型: ${instructionKeys.join(', ')}` };
        }
      }

      return { valid: true };
    } catch (error) {
      return { valid: false, error: error.message };
    }
  }
}

/**
 * 性能测试工具
 */
class PerformanceUtils {
  /**
   * 测量函数执行时间
   */
  static async measureExecutionTime(fn, ...args) {
    const startTime = process.hrtime.bigint();
    const result = await fn(...args);
    const endTime = process.hrtime.bigint();
    
    const executionTime = Number(endTime - startTime) / 1000000; // 转换为毫秒
    
    return {
      result,
      executionTime,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * 并发执行函数
   */
  static async executeConcurrently(functions, concurrency = 10) {
    const results = [];
    const executing = [];
    
    for (const [index, fn] of functions.entries()) {
      const promise = fn().then(result => {
        executing.splice(executing.indexOf(promise), 1);
        return result;
      });
      
      results.push(promise);
      executing.push(promise);
      
      if (executing.length >= concurrency) {
        await Promise.race(executing);
      }
    }
    
    return Promise.all(results);
  }

  /**
   * 生成负载测试配置
   */
  static generateLoadTestConfig(baseConfig = {}) {
    const defaultConfig = {
      rampUpTime: 30000, // 30秒
      steadyStateTime: 60000, // 60秒
      rampDownTime: 30000, // 30秒
      concurrency: 10,
      thinkTime: 1000,
      ...baseConfig
    };

    return {
      ...defaultConfig,
      totalDuration: defaultConfig.rampUpTime + defaultConfig.steadyStateTime + defaultConfig.rampDownTime
    };
  }

  /**
   * 计算统计指标
   */
  static calculateStatistics(values) {
    if (!values || values.length === 0) {
      return {
        count: 0,
        min: 0,
        max: 0,
        mean: 0,
        median: 0,
        stdDev: 0,
        p95: 0,
        p99: 0
      };
    }

    const sorted = [...values].sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const count = values.length;
    const mean = sum / count;
    const median = sorted[Math.floor(count / 2)];
    const min = sorted[0];
    const max = sorted[count - 1];
    
    // 计算标准差
    const variance = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / count;
    const stdDev = Math.sqrt(variance);
    
    // 计算百分位数
    const p95Index = Math.floor(count * 0.95);
    const p99Index = Math.floor(count * 0.99);
    
    return {
      count,
      min,
      max,
      mean: Number(mean.toFixed(2)),
      median: Number(median.toFixed(2)),
      stdDev: Number(stdDev.toFixed(2)),
      p95: Number(sorted[p95Index].toFixed(2)),
      p99: Number(sorted[p99Index].toFixed(2))
    };
  }
}

/**
 * 文件操作工具
 */
class FileUtils {
  /**
   * 确保目录存在
   */
  static ensureDirectory(dirPath) {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  /**
   * 保存JSON文件
   */
  static saveJSON(data, filePath, options = {}) {
    this.ensureDirectory(path.dirname(filePath));
    
    const defaultOptions = {
      spaces: 2,
      encoding: 'utf8',
      ...options
    };
    
    const content = JSON.stringify(data, null, defaultOptions.spaces);
    fs.writeFileSync(filePath, content, defaultOptions.encoding);
  }

  /**
   * 读取JSON文件
   */
  static readJSON(filePath, defaultValue = null) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(content);
    } catch (error) {
      return defaultValue;
    }
  }

  /**
   * 追加日志文件
   */
  static appendLog(message, logPath, timestamp = true) {
    this.ensureDirectory(path.dirname(logPath));
    
    const logEntry = timestamp 
      ? `[${new Date().toISOString()}] ${message}\n`
      : `${message}\n`;
    
    fs.appendFileSync(logPath, logEntry);
  }

  /**
   * 生成唯一文件名
   */
  static generateUniqueFileName(baseName, extension = '', directory = '') {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const fileName = `${baseName}-${timestamp}-${random}${extension}`;
    
    return directory ? path.join(directory, fileName) : fileName;
  }
}

/**
 * 随机数据生成工具
 */
class RandomUtils {
  /**
   * 生成随机地址
   */
  static generateRandomAddress(type = 'ss58') {
    switch (type) {
      case 'ss58':
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz123456789';
        let result = '5';
        for (let i = 0; i < 47; i++) {
          result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
      case 'ethereum':
        return '0x' + crypto.randomBytes(20).toString('hex');
      default:
        return crypto.randomBytes(32).toString('hex');
    }
  }

  /**
   * 生成随机金额
   */
  static generateRandomAmount(min = 1000000n, max = 1000000000000n) {
    const range = max - min;
    const random = BigInt(Math.floor(Math.random() * Number(range)));
    return min + random;
  }

  /**
   * 生成随机交易哈希
   */
  static generateRandomTransactionHash() {
    return '0x' + crypto.randomBytes(32).toString('hex');
  }

  /**
   * 生成随机链ID
   */
  static generateRandomChainId() {
    const chains = ['polkadot', 'kusama', 'ethereum', 'binance', 'avalanche', 'fantom'];
    return chains[Math.floor(Math.random() * chains.length)];
  }
}

/**
 * 时间工具
 */
class TimeUtils {
  /**
   * 格式化持续时间
   */
  static formatDuration(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  /**
   * 等待指定时间
   */
  static sleep(milliseconds) {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
  }

  /**
   * 获取时间戳
   */
  static getTimestamp() {
    return Date.now();
  }

  /**
   * 获取ISO时间字符串
   */
  static getISOString() {
    return new Date().toISOString();
  }
}

/**
 * 错误处理工具
 */
class ErrorUtils {
  /**
   * 创建自定义错误
   */
  static createError(message, code = null, details = null) {
    const error = new Error(message);
    if (code) error.code = code;
    if (details) error.details = details;
    return error;
  }

  /**
   * 错误分类
   */
  static categorizeError(error) {
    const message = error.message.toLowerCase();
    
    if (message.includes('network') || message.includes('connection')) {
      return 'network';
    } else if (message.includes('timeout')) {
      return 'timeout';
    } else if (message.includes('validation') || message.includes('format')) {
      return 'validation';
    } else if (message.includes('permission') || message.includes('unauthorized')) {
      return 'authorization';
    } else if (message.includes('balance') || message.includes('funds')) {
      return 'funds';
    } else {
      return 'unknown';
    }
  }

  /**
   * 重试装饰器
   */
  static retry(fn, maxAttempts = 3, delay = 1000) {
    return async (...args) => {
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          return await fn(...args);
        } catch (error) {
          if (attempt === maxAttempts) {
            throw error;
          }
          
          const backoffDelay = delay * Math.pow(2, attempt - 1);
          console.warn(`Attempt ${attempt} failed, retrying in ${backoffDelay}ms...`);
          await TimeUtils.sleep(backoffDelay);
        }
      }
    };
  }
}

module.exports = {
  NetworkUtils,
  ValidationUtils,
  PerformanceUtils,
  FileUtils,
  RandomUtils,
  TimeUtils,
  ErrorUtils
};
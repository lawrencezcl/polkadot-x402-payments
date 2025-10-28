import { LogEntry, LogLevel, LogCallback } from './types';

/**
 * 日志级别
 */
export const LOG_LEVELS: LogLevel = {
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error'
};

/**
 * 日志格式化器
 */
export interface LogFormatter {
  format(entry: LogEntry): string;
}

/**
 * 默认日志格式化器
 */
export class DefaultLogFormatter implements LogFormatter {
  format(entry: LogEntry): string {
    const timestamp = new Date(entry.timestamp).toISOString();
    const level = entry.level.toUpperCase().padEnd(5);
    const module = entry.module ? `[${entry.module}]` : '';
    
    let message = `[${timestamp}] ${level} ${module}${entry.message}`;
    
    if (entry.data) {
      message += ` ${JSON.stringify(entry.data, null, 2)}`;
    }
    
    return message;
  }
}

/**
 * 简洁日志格式化器
 */
export class SimpleLogFormatter implements LogFormatter {
  format(entry: LogEntry): string {
    const level = entry.level.toUpperCase().charAt(0);
    const time = new Date(entry.timestamp).toLocaleTimeString();
    
    let message = `${time} ${level} ${entry.message}`;
    
    if (entry.data) {
      message += ` ${JSON.stringify(entry.data)}`;
    }
    
    return message;
  }
}

/**
 * 日志输出器
 */
export interface LogAppender {
  append(entry: LogEntry): void;
}

/**
 * 控制台输出器
 */
export class ConsoleAppender implements LogAppender {
  append(entry: LogEntry): void {
    const message = `[${entry.module || 'SDK'}] ${entry.message}`;
    
    switch (entry.level) {
      case 'debug':
        console.debug(message, entry.data);
        break;
      case 'info':
        console.info(message, entry.data);
        break;
      case 'warn':
        console.warn(message, entry.data);
        break;
      case 'error':
        console.error(message, entry.data);
        break;
    }
  }
}

/**
 * 文件输出器
 */
export class FileAppender implements LogAppender {
  private filePath: string;
  private buffer: LogEntry[] = [];
  private flushInterval: number;
  private maxBufferSize: number;
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(
    filePath: string,
    flushInterval: number = 5000,
    maxBufferSize: number = 100
  ) {
    this.filePath = filePath;
    this.flushInterval = flushInterval;
    this.maxBufferSize = maxBufferSize;
    
    this.startFlushTimer();
  }

  append(entry: LogEntry): void {
    this.buffer.push(entry);
    
    if (this.buffer.length >= this.maxBufferSize) {
      this.flush();
    }
  }

  private startFlushTimer(): void {
    this.flushTimer = setInterval(() => {
      this.flush();
    }, this.flushInterval);
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return;

    const entries = [...this.buffer];
    this.buffer = [];

    try {
      // 这里应该实现文件写入逻辑
      // 简化实现，使用 fs 模块
      const fs = await import('fs');
      const content = entries.map(entry => JSON.stringify(entry)).join('\n') + '\n';
      fs.appendFileSync(this.filePath, content);
    } catch (error) {
      console.error('日志文件写入失败:', error);
      // 如果写入失败，将日志重新放回缓冲区
      this.buffer.unshift(...entries);
    }
  }

  destroy(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    this.flush();
  }
}

/**
 * 日志管理器
 */
export class Logger {
  private name: string;
  private level: keyof LogLevel;
  private appenders: LogAppender[] = [];
  private formatter: LogFormatter;
  private callbacks: LogCallback[] = [];
  private history: LogEntry[] = [];
  private maxHistorySize: number = 1000;

  constructor(
    name: string = 'SDK',
    level: keyof LogLevel = 'info',
    formatter?: LogFormatter,
    appender?: LogAppender
  ) {
    this.name = name;
    this.level = level;
    this.formatter = formatter || new DefaultLogFormatter();
    
    if (appender) {
      this.addAppender(appender);
    } else {
      this.addAppender(new ConsoleAppender());
    }
  }

  /**
   * 记录调试日志
   */
  debug(message: string, data?: any): void {
    this.log('debug', message, data);
  }

  /**
   * 记录信息日志
   */
  info(message: string, data?: any): void {
    this.log('info', message, data);
  }

  /**
   * 记录警告日志
   */
  warn(message: string, data?: any): void {
    this.log('warn', message, data);
  }

  /**
   * 记录错误日志
   */
  error(message: string, data?: any): void {
    this.log('error', message, data);
  }

  /**
   * 记录日志
   */
  private log(level: keyof LogLevel, message: string, data?: any): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      level,
      message,
      data,
      timestamp: Date.now(),
      module: this.name
    };

    // 添加到历史记录
    this.addToHistory(entry);

    // 调用回调
    this.callbacks.forEach(callback => {
      try {
        callback(entry);
      } catch (error) {
        console.error('日志回调执行失败:', error);
      }
    });

    // 输出到所有输出器
    this.appenders.forEach(appender => {
      try {
        appender.append(entry);
      } catch (error) {
        console.error('日志输出失败:', error);
      }
    });
  }

  /**
   * 检查是否应该记录此级别的日志
   */
  private shouldLog(level: keyof LogLevel): boolean {
    const levels = { debug: 0, info: 1, warn: 2, error: 3 };
    return levels[level] >= levels[this.level];
  }

  /**
   * 设置日志级别
   */
  setLevel(level: keyof LogLevel): void {
    this.level = level;
  }

  /**
   * 获取日志级别
   */
  getLevel(): keyof LogLevel {
    return this.level;
  }

  /**
   * 添加输出器
   */
  addAppender(appender: LogAppender): void {
    this.appenders.push(appender);
  }

  /**
   * 移除输出器
   */
  removeAppender(appender: LogAppender): void {
    const index = this.appenders.indexOf(appender);
    if (index > -1) {
      this.appenders.splice(index, 1);
    }
  }

  /**
   * 设置格式化器
   */
  setFormatter(formatter: LogFormatter): void {
    this.formatter = formatter;
  }

  /**
   * 添加日志回调
   */
  addCallback(callback: LogCallback): void {
    this.callbacks.push(callback);
  }

  /**
   * 移除日志回调
   */
  removeCallback(callback: LogCallback): void {
    const index = this.callbacks.indexOf(callback);
    if (index > -1) {
      this.callbacks.splice(index, 1);
    }
  }

  /**
   * 获取日志历史
   */
  getHistory(limit?: number): LogEntry[] {
    const history = this.history;
    return limit ? history.slice(-limit) : history;
  }

  /**
   * 清空日志历史
   */
  clearHistory(): void {
    this.history = [];
  }

  /**
   * 添加到历史记录
   */
  private addToHistory(entry: LogEntry): void {
    this.history.push(entry);
    
    if (this.history.length > this.maxHistorySize) {
      this.history = this.history.slice(-this.maxHistorySize);
    }
  }

  /**
   * 获取统计信息
   */
  getStats(): {
    totalLogs: number;
    byLevel: { [level: string]: number };
    oldestEntry?: number;
    newestEntry?: number;
  } {
    const stats = {
      totalLogs: this.history.length,
      byLevel: {} as { [level: string]: number },
      oldestEntry: this.history[0]?.timestamp,
      newestEntry: this.history[this.history.length - 1]?.timestamp
    };

    this.history.forEach(entry => {
      stats.byLevel[entry.level] = (stats.byLevel[entry.level] || 0) + 1;
    });

    return stats;
  }

  /**
   * 格式化日志条目
   */
  formatEntry(entry: LogEntry): string {
    return this.formatter.format(entry);
  }

  /**
   * 导出日志
   */
  exportLogs(format: 'json' | 'text' = 'json'): string {
    if (format === 'json') {
      return JSON.stringify(this.history, null, 2);
    } else {
      return this.history.map(entry => this.formatEntry(entry)).join('\n');
    }
  }

  /**
   * 销毁日志器
   */
  destroy(): void {
    this.clearHistory();
    this.callbacks = [];
    
    // 销毁文件输出器
    this.appenders.forEach(appender => {
      if (appender instanceof FileAppender) {
        appender.destroy();
      }
    });
    
    this.appenders = [];
  }
}

/**
 * 日志工厂
 */
export class LoggerFactory {
  private loggers: Map<string, Logger> = new Map();
  private defaultLevel: keyof LogLevel = 'info';

  /**
   * 创建或获取日志器
   */
  getLogger(name: string): Logger {
    if (!this.loggers.has(name)) {
      const logger = new Logger(name, this.defaultLevel);
      this.loggers.set(name, logger);
    }
    return this.loggers.get(name)!;
  }

  /**
   * 设置默认日志级别
   */
  setDefaultLevel(level: keyof LogLevel): void {
    this.defaultLevel = level;
  }

  /**
   * 获取所有日志器
   */
  getAllLoggers(): Logger[] {
    return Array.from(this.loggers.values());
  }

  /**
   * 销毁所有日志器
   */
  destroyAll(): void {
    this.loggers.forEach(logger => logger.destroy());
    this.loggers.clear();
  }
}

/**
 * 性能日志装饰器
 */
export function performanceLogger(
  logger: Logger,
  operationName: string
) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const startTime = Date.now();
      const logData = {
        args: args.length > 0 ? args : undefined,
        timestamp: startTime
      };

      logger.debug(`开始执行 ${operationName}`, logData);

      try {
        const result = await method.apply(this, args);
        const duration = Date.now() - startTime;
        
        logger.info(`完成执行 ${operationName}`, {
          duration,
          success: true
        });

        return result;
      } catch (error) {
        const duration = Date.now() - startTime;
        
        logger.error(`执行 ${operationName} 失败`, {
          duration,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined
        });

        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * 错误日志装饰器
 */
export function errorLogger(
  logger: Logger,
  context?: string
) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      try {
        return await method.apply(this, args);
      } catch (error) {
        const errorContext = context || propertyName;
        
        logger.error(`${errorContext} 发生错误`, {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          args: args.length > 0 ? args : undefined
        });

        throw error;
      }
    };

    return descriptor;
  };
}

// 导出默认实例
export const defaultLoggerFactory = new LoggerFactory();
export const defaultLogger = defaultLoggerFactory.getLogger('SDK');
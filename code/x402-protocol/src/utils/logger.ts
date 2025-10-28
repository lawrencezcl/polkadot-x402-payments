/**
 * X402日志记录器
 * 提供统一的日志记录功能
 */

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  levelName: string;
  logger: string;
  message: string;
  data?: any;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

export class X402Logger {
  private loggerName: string;
  private minLevel: LogLevel;
  private outputs: Array<(entry: LogEntry) => void>;

  constructor(loggerName: string, minLevel: LogLevel = LogLevel.INFO) {
    this.loggerName = loggerName;
    this.minLevel = minLevel;
    this.outputs = [console.log];
  }

  /**
   * 设置日志级别
   */
  setLevel(level: LogLevel): void {
    this.minLevel = level;
  }

  /**
   * 添加输出目标
   */
  addOutput(output: (entry: LogEntry) => void): void {
    this.outputs.push(output);
  }

  /**
   * 调试日志
   */
  debug(message: string, data?: any): void {
    this.log(LogLevel.DEBUG, message, data);
  }

  /**
   * 信息日志
   */
  info(message: string, data?: any): void {
    this.log(LogLevel.INFO, message, data);
  }

  /**
   * 警告日志
   */
  warn(message: string, data?: any): void {
    this.log(LogLevel.WARN, message, data);
  }

  /**
   * 错误日志
   */
  error(message: string, error?: Error | any, data?: any): void {
    const errorObj = error instanceof Error ? {
      name: error.name,
      message: error.message,
      stack: error.stack
    } : error;

    this.log(LogLevel.ERROR, message, data, errorObj);
  }

  /**
   * 记录日志
   */
  private log(level: LogLevel, message: string, data?: any, error?: any): void {
    if (level < this.minLevel) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      levelName: LogLevel[level],
      logger: this.loggerName,
      message,
      data,
      error
    };

    // 输出到所有目标
    this.outputs.forEach(output => {
      try {
        output(entry);
      } catch (err) {
        console.error('日志输出失败:', err);
      }
    });
  }

  /**
   * 创建子记录器
   */
  child(name: string): X402Logger {
    return new X402Logger(`${this.loggerName}.${name}`, this.minLevel);
  }

  /**
   * 性能计时器
   */
  timer(label: string): () => void {
    const start = Date.now();
    return () => {
      const duration = Date.now() - start;
      this.debug(`Timer ${label} completed`, { duration });
    };
  }
}

/**
 * 全局日志记录器
 */
class GlobalLogger {
  private loggers: Map<string, X402Logger> = new Map();
  private defaultLevel: LogLevel = LogLevel.INFO;

  /**
   * 获取记录器
   */
  getLogger(name: string): X402Logger {
    if (!this.loggers.has(name)) {
      const logger = new X402Logger(name, this.defaultLevel);
      this.loggers.set(name, logger);
    }
    return this.loggers.get(name)!;
  }

  /**
   * 设置默认日志级别
   */
  setDefaultLevel(level: LogLevel): void {
    this.defaultLevel = level;
    for (const logger of this.loggers.values()) {
      logger.setLevel(level);
    }
  }

  /**
   * 添加全局输出
   */
  addGlobalOutput(output: (entry: LogEntry) => void): void {
    for (const logger of this.loggers.values()) {
      logger.addOutput(output);
    }
  }
}

// 导出全局日志记录器实例
export const globalLogger = new GlobalLogger();
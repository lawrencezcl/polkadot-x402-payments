/**
 * 日志工具
 */

import winston from 'winston';

export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  DEBUG = 'debug',
}

export interface LogContext {
  [key: string]: any;
}

export class Logger {
  private winston: winston.Logger;
  private context: string;

  constructor(context: string) {
    this.context = context;
    this.winston = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: winston.format.combine(
        winston.format.timestamp({
          format: 'YYYY-MM-DD HH:mm:ss'
        }),
        winston.format.errors({ stack: true }),
        winston.format.json(),
        winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
          const contextStr = this.context ? `[${this.context}]` : '';
          const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
          const stackStr = stack ? `\n${stack}` : '';
          return `${timestamp} [${level.toUpperCase()}] ${contextStr} ${message}${metaStr}${stackStr}`;
        })
      ),
      defaultMeta: { service: 'x402-protocol' },
      transports: [
        // 控制台输出
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.printf(({ timestamp, level, message, ...meta }) => {
              const contextStr = this.context ? `[${this.context}]` : '';
              const metaStr = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta, null, 2)}` : '';
              return `${timestamp} [${level}] ${contextStr} ${message}${metaStr}`;
            })
          )
        }),
        // 文件输出
        new winston.transports.File({
          filename: 'logs/error.log',
          level: 'error',
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),
        new winston.transports.File({
          filename: 'logs/combined.log',
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),
      ],
      // 异常处理
      exceptionHandlers: [
        new winston.transports.File({ filename: 'logs/exceptions.log' })
      ],
      rejectionHandlers: [
        new winston.transports.File({ filename: 'logs/rejections.log' })
      ]
    });
  }

  /**
   * 记录错误日志
   */
  public error(message: string, error?: any, context?: LogContext): void {
    if (error instanceof Error) {
      this.winston.error(message, {
        error: error.message,
        stack: error.stack,
        ...context
      });
    } else {
      this.winston.error(message, { error, ...context });
    }
  }

  /**
   * 记录警告日志
   */
  public warn(message: string, context?: LogContext): void {
    this.winston.warn(message, context);
  }

  /**
   * 记录信息日志
   */
  public info(message: string, context?: LogContext): void {
    this.winston.info(message, context);
  }

  /**
   * 记录调试日志
   */
  public debug(message: string, context?: LogContext): void {
    this.winston.debug(message, context);
  }

  /**
   * 记录HTTP请求日志
   */
  public httpRequest(method: string, url: string, statusCode: number, responseTime: number, context?: LogContext): void {
    this.info('HTTP Request', {
      method,
      url,
      statusCode,
      responseTime,
      ...context
    });
  }

  /**
   * 记录交易日志
   */
  public transaction(action: string, transactionId: string, details?: LogContext): void {
    this.info(`Transaction ${action}`, {
      transactionId,
      ...details
    });
  }

  /**
   * 记录网络状态日志
   */
  public networkStatus(status: string, details?: LogContext): void {
    this.info('Network Status', {
      status,
      ...details
    });
  }

  /**
   * 记录支付日志
   */
  public payment(action: string, paymentId: string, details?: LogContext): void {
    this.info(`Payment ${action}`, {
      paymentId,
      ...details
    });
  }

  /**
   * 记录安全事件日志
   */
  public security(event: string, details?: LogContext): void {
    this.warn(`Security Event: ${event}`, {
      event,
      timestamp: Date.now(),
      ...details
    });
  }

  /**
   * 记录性能指标日志
   */
  public performance(metric: string, value: number, unit: string, context?: LogContext): void {
    this.debug('Performance Metric', {
      metric,
      value,
      unit,
      ...context
    });
  }

  /**
   * 创建子日志器
   */
  public child(context: string): Logger {
    return new Logger(`${this.context}:${context}`);
  }

  /**
   * 设置日志级别
   */
  public setLevel(level: LogLevel): void {
    this.winston.level = level;
  }

  /**
   * 添加日志传输
   */
  public addTransport(transport: winston.transport): void {
    this.winston.add(transport);
  }

  /**
   * 移除日志传输
   */
  public removeTransport(transport: winston.transport): void {
    this.winston.remove(transport);
  }

  /**
   * 获取日志器实例
   */
  public getWinstonLogger(): winston.Logger {
    return this.winston;
  }
}
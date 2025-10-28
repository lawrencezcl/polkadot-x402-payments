/**
 * 错误处理和日志记录
 * 统一的错误处理和日志记录系统
 */

import { ErrorLog, MiddlewareContext } from './types.js';

interface LogConfig {
  enabled: boolean;
  level: 'debug' | 'info' | 'warn' | 'error';
  output: 'console' | 'file' | 'both';
  filePath?: string;
  maxFileSize?: number;
  maxFiles?: number;
}

export class X402ErrorHandler {
  private config: LogConfig;
  private logBuffer: ErrorLog[] = [];
  private readonly MAX_BUFFER_SIZE = 1000;
  private errorCounts: Map<string, number> = new Map();

  constructor(config: LogConfig) {
    this.config = config;
  }

  /**
   * 处理错误
   */
  async handleError(error: Error, context?: MiddlewareContext): Promise<void> {
    const errorLog: ErrorLog = {
      timestamp: Date.now(),
      level: 'error',
      message: error.message,
      code: this.extractErrorCode(error),
      details: {
        name: error.name,
        stack: error.stack,
        ...(context && this.extractContextDetails(context))
      },
      stack: error.stack
    };

    // 记录错误
    await this.log(errorLog);

    // 更新错误计数
    this.updateErrorCount(errorLog.code || 'UNKNOWN');

    // 如果有上下文，尝试恢复
    if (context && this.shouldAttemptRecovery(error)) {
      await this.attemptRecovery(error, context);
    }
  }

  /**
   * 记录警告
   */
  async logWarning(message: string, details?: Record<string, any>): Promise<void> {
    const log: ErrorLog = {
      timestamp: Date.now(),
      level: 'warn',
      message,
      details
    };

    await this.log(log);
  }

  /**
   * 记录信息
   */
  async logInfo(message: string, details?: Record<string, any>): Promise<void> {
    const log: ErrorLog = {
      timestamp: Date.now(),
      level: 'info',
      message,
      details
    };

    await this.log(log);
  }

  /**
   * 记录调试信息
   */
  async logDebug(message: string, details?: Record<string, any>): Promise<void> {
    if (this.config.level === 'debug') {
      const log: ErrorLog = {
        timestamp: Date.now(),
        level: 'debug',
        message,
        details
      };

      await this.log(log);
    }
  }

  /**
   * 实际记录日志
   */
  private async log(log: ErrorLog): Promise<void> {
    if (!this.config.enabled) return;

    // 添加到缓冲区
    this.logBuffer.push(log);
    if (this.logBuffer.length > this.MAX_BUFFER_SIZE) {
      this.logBuffer.shift();
    }

    // 输出到控制台
    if (this.config.output === 'console' || this.config.output === 'both') {
      this.outputToConsole(log);
    }

    // 输出到文件
    if (this.config.output === 'file' || this.config.output === 'both') {
      await this.outputToFile(log);
    }
  }

  /**
   * 输出到控制台
   */
  private outputToConsole(log: ErrorLog): void {
    const timestamp = new Date(log.timestamp).toISOString();
    const formatted = `[${timestamp}] [${log.level.toUpperCase()}] ${log.message}`;
    
    switch (log.level) {
      case 'error':
        console.error(formatted, log.details);
        break;
      case 'warn':
        console.warn(formatted, log.details);
        break;
      case 'info':
        console.info(formatted, log.details);
        break;
      case 'debug':
        console.debug(formatted, log.details);
        break;
    }
  }

  /**
   * 输出到文件
   */
  private async outputToFile(log: ErrorLog): Promise<void> {
    if (!this.config.filePath) return;

    try {
      const line = JSON.stringify(log) + '\n';
      // 这里应该实现文件写入逻辑
      // 由于在浏览器环境中，我们使用模拟实现
      await this.appendToFile(this.config.filePath, line);
    } catch (error) {
      console.error('Failed to write log to file:', error);
    }
  }

  /**
   * 模拟文件追加
   */
  private async appendToFile(filePath: string, content: string): Promise<void> {
    // 在实际环境中，这里应该使用 fs.appendFile
    // 现在只是记录到控制台
    console.log(`[FILE] ${filePath}: ${content.trim()}`);
  }

  /**
   * 提取错误代码
   */
  private extractErrorCode(error: Error): string {
    // 从错误消息中提取错误代码
    const match = error.message.match(/\[([A-Z_]+)\]/);
    return match ? match[1] : 'UNKNOWN_ERROR';
  }

  /**
   * 提取上下文详情
   */
  private extractContextDetails(context: MiddlewareContext): Record<string, any> {
    const details: Record<string, any> = {};

    if (context.request) {
      details.method = context.request.method;
      details.url = context.request.url;
      details.ip = context.request.ip;
      details.userAgent = context.request.headers?.['user-agent'];
    }

    if (context.response) {
      details.statusCode = context.response.statusCode;
    }

    if (context.paymentRequest) {
      details.paymentRequest = {
        amount: context.paymentRequest.amount,
        currency: context.paymentRequest.currency,
        network: context.paymentRequest.network,
        paymentId: context.paymentRequest.paymentId
      };
    }

    details.isPaymentRequired = context.isPaymentRequired;

    return details;
  }

  /**
   * 检查是否应该尝试恢复
   */
  private shouldAttemptRecovery(error: Error): boolean {
    // 某些错误类型可以尝试恢复
    const recoverableErrors = [
      'NETWORK_ERROR',
      'TIMEOUT',
      'RATE_LIMIT'
    ];

    const errorCode = this.extractErrorCode(error);
    return recoverableErrors.includes(errorCode);
  }

  /**
   * 尝试恢复
   */
  private async attemptRecovery(error: Error, context: MiddlewareContext): Promise<void> {
    const errorCode = this.extractErrorCode(error);

    try {
      switch (errorCode) {
        case 'NETWORK_ERROR':
          await this.recoverFromNetworkError(context);
          break;
        case 'TIMEOUT':
          await this.recoverFromTimeout(context);
          break;
        case 'RATE_LIMIT':
          await this.recoverFromRateLimit(context);
          break;
      }
    } catch (recoveryError) {
      await this.logWarning('Recovery attempt failed', {
        originalError: error.message,
        recoveryError: recoveryError instanceof Error ? recoveryError.message : 'Unknown'
      });
    }
  }

  /**
   * 从网络错误中恢复
   */
  private async recoverFromNetworkError(context: MiddlewareContext): Promise<void> {
    await this.logInfo('Attempting network error recovery', {
      context: this.extractContextDetails(context)
    });

    // 模拟重试逻辑
    if (context.response && !context.response.headersSent) {
      context.response.setHeader('X-Recovery-Attempt', 'network');
    }
  }

  /**
   * 从超时中恢复
   */
  private async recoverFromTimeout(context: MiddlewareContext): Promise<void> {
    await this.logInfo('Attempting timeout recovery', {
      context: this.extractContextDetails(context)
    });

    if (context.response && !context.response.headersSent) {
      context.response.setHeader('X-Recovery-Attempt', 'timeout');
    }
  }

  /**
   * 从速率限制中恢复
   */
  private async recoverFromRateLimit(context: MiddlewareContext): Promise<void> {
    await this.logInfo('Attempting rate limit recovery', {
      context: this.extractContextDetails(context)
    });

    if (context.response && !context.response.headersSent) {
      context.response.setHeader('X-Recovery-Attempt', 'rate_limit');
      context.response.setHeader('Retry-After', '60'); // 1分钟
    }
  }

  /**
   * 更新错误计数
   */
  private updateErrorCount(errorCode: string): void {
    const current = this.errorCounts.get(errorCode) || 0;
    this.errorCounts.set(errorCode, current + 1);
  }

  /**
   * 获取错误统计
   */
  getErrorStats(): {
    totalErrors: number;
    errorCounts: Record<string, number>;
    recentErrors: ErrorLog[];
  } {
    const totalErrors = Array.from(this.errorCounts.values()).reduce((sum, count) => sum + count, 0);
    const recentErrors = this.logBuffer
      .filter(log => log.level === 'error')
      .slice(-10); // 最近10个错误

    return {
      totalErrors,
      errorCounts: Object.fromEntries(this.errorCounts),
      recentErrors
    };
  }

  /**
   * 获取日志缓冲区
   */
  getLogBuffer(): ErrorLog[] {
    return [...this.logBuffer];
  }

  /**
   * 清理日志缓冲区
   */
  clearLogBuffer(): void {
    this.logBuffer = [];
  }

  /**
   * 导出日志
   */
  exportLogs(format: 'json' | 'text' = 'json'): string {
    if (format === 'json') {
      return JSON.stringify(this.logBuffer, null, 2);
    } else {
      return this.logBuffer
        .map(log => {
          const timestamp = new Date(log.timestamp).toISOString();
          return `[${timestamp}] [${log.level.toUpperCase()}] ${log.message}`;
        })
        .join('\n');
    }
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<LogConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }
}

export default X402ErrorHandler;
/**
 * 错误处理器
 * 负责处理Polkadot API相关的各种错误
 */

export interface ErrorInfo {
  message: string;
  code?: string;
  stack?: string;
  timestamp: number;
  context?: string;
  recoverable: boolean;
}

export class ErrorHandler {
  private errors: ErrorInfo[] = [];
  private maxErrors = 100;

  /**
   * 处理错误
   */
  handleError(error: any, context?: string): ErrorInfo {
    const errorInfo: ErrorInfo = {
      message: this.extractErrorMessage(error),
      code: this.extractErrorCode(error),
      stack: error?.stack,
      timestamp: Date.now(),
      context,
      recoverable: this.isRecoverableError(error),
    };

    // 记录错误
    this.errors.push(errorInfo);
    
    // 保持错误列表大小
    if (this.errors.length > this.maxErrors) {
      this.errors = this.errors.slice(-this.maxErrors);
    }

    // 打印错误日志
    this.logError(errorInfo);

    return errorInfo;
  }

  /**
   * 提取错误消息
   */
  private extractErrorMessage(error: any): string {
    if (typeof error === 'string') {
      return error;
    }
    
    if (error?.message) {
      return error.message;
    }
    
    if (error?.error) {
      return error.error;
    }
    
    return '未知错误';
  }

  /**
   * 提取错误代码
   */
  private extractErrorCode(error: any): string | undefined {
    if (error?.code) {
      return error.code;
    }
    
    if (error?.name) {
      return error.name;
    }
    
    return undefined;
  }

  /**
   * 判断错误是否可恢复
   */
  private isRecoverableError(error: any): boolean {
    const message = this.extractErrorMessage(error).toLowerCase();
    const code = this.extractErrorCode(error)?.toLowerCase();

    // 网络相关错误通常可恢复
    const networkErrors = [
      'connection',
      'network',
      'timeout',
      'econnrefused',
      'econnreset',
      'enotfound',
      'socket',
      'ws',
      'http',
    ];

    // Polkadot特定错误
    const polkadotErrors = [
      'provider',
      'rpc',
      'chain',
      'system',
      'extrinsic',
    ];

    // 检查消息和代码
    for (const keyword of [...networkErrors, ...polkadotErrors]) {
      if (message.includes(keyword) || code?.includes(keyword)) {
        return true;
      }
    }

    return false;
  }

  /**
   * 记录错误
   */
  private logError(errorInfo: ErrorInfo): void {
    const level = errorInfo.recoverable ? 'warn' : 'error';
    const prefix = errorInfo.recoverable ? '⚠️' : '❌';
    
    console[level](`${prefix} [${errorInfo.context || 'Unknown'}] ${errorInfo.message}`, {
      code: errorInfo.code,
      timestamp: new Date(errorInfo.timestamp).toISOString(),
      recoverable: errorInfo.recoverable,
    });
  }

  /**
   * 获取错误历史
   */
  getErrorHistory(limit?: number): ErrorInfo[] {
    if (limit) {
      return this.errors.slice(-limit);
    }
    return [...this.errors];
  }

  /**
   * 获取最新错误
   */
  getLatestError(): ErrorInfo | null {
    return this.errors.length > 0 ? this.errors[this.errors.length - 1] : null;
  }

  /**
   * 清除错误历史
   */
  clearErrors(): void {
    this.errors = [];
  }

  /**
   * 获取错误统计
   */
  getErrorStats(): {
    total: number;
    recoverable: number;
    nonRecoverable: number;
    recentErrors: ErrorInfo[];
  } {
    const recoverable = this.errors.filter(e => e.recoverable).length;
    const nonRecoverable = this.errors.length - recoverable;
    
    return {
      total: this.errors.length,
      recoverable,
      nonRecoverable,
      recentErrors: this.errors.slice(-10),
    };
  }

  /**
   * 检查是否频繁出错
   */
  isFrequentErrors(timeWindowMs: number = 60000, threshold: number = 5): boolean {
    const now = Date.now();
    const recentErrors = this.errors.filter(
      e => now - e.timestamp <= timeWindowMs
    );
    
    return recentErrors.length >= threshold;
  }

  /**
   * 获取错误模式分析
   */
  analyzeErrorPatterns(): {
    mostCommonError: string | null;
    errorRate: number;
    lastErrorTime: number | null;
    errorTypes: Record<string, number>;
  } {
    if (this.errors.length === 0) {
      return {
        mostCommonError: null,
        errorRate: 0,
        lastErrorTime: null,
        errorTypes: {},
      };
    }

    // 统计错误类型
    const errorTypes: Record<string, number> = {};
    this.errors.forEach(error => {
      const key = `${error.context || 'unknown'}:${error.code || error.message}`;
      errorTypes[key] = (errorTypes[key] || 0) + 1;
    });

    // 找到最常见的错误
    const mostCommonError = Object.entries(errorTypes)
      .sort(([,a], [,b]) => b - a)[0]?.[0] || null;

    // 计算错误率（每分钟错误数）
    const timeSpan = this.errors.length > 1 
      ? this.errors[this.errors.length - 1].timestamp - this.errors[0].timestamp
      : 0;
    const errorRate = timeSpan > 0 
      ? (this.errors.length / (timeSpan / 60000)) 
      : 0;

    return {
      mostCommonError,
      errorRate,
      lastErrorTime: this.errors[this.errors.length - 1]?.timestamp || null,
      errorTypes,
    };
  }

  /**
   * 创建错误报告
   */
  createErrorReport(): string {
    const stats = this.getErrorStats();
    const patterns = this.analyzeErrorPatterns();
    
    return `
错误报告:
- 总错误数: ${stats.total}
- 可恢复错误: ${stats.recoverable}
- 不可恢复错误: ${stats.nonRecoverable}
- 错误率: ${patterns.errorRate.toFixed(2)}/分钟
- 最常见错误: ${patterns.mostCommonError || '无'}
- 最近错误: ${stats.recentErrors.length}个
    `.trim();
  }
}
/**
 * 重连管理器
 * 负责管理Polkadot API的重连机制
 */

import EventEmitter from 'eventemitter3';
import { ConnectionManager } from './connection-manager';
import { ReconnectConfig } from './types';

export class ReconnectManager extends EventEmitter {
  private config: ReconnectConfig;
  private isReconnecting = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000; // 1秒
  private backoffMultiplier = 1.5;
  private maxReconnectDelay = 30000; // 30秒
  private reconnectTimer: NodeJS.Timeout | null = null;

  constructor(
    private connectionManager: ConnectionManager,
    config?: Partial<ReconnectConfig>
  ) {
    super();
    
    this.config = {
      maxAttempts: config?.maxAttempts || 10,
      delay: config?.delay || 1000,
      backoffMultiplier: config?.backoffMultiplier || 1.5,
      maxDelay: config?.maxDelay || 30000,
    };

    this.maxReconnectAttempts = this.config.maxAttempts;
    this.reconnectDelay = this.config.delay;
    this.maxReconnectDelay = this.config.maxDelay;
  }

  /**
   * 启动重连
   */
  async reconnect(): Promise<void> {
    if (this.isReconnecting) {
      console.log('重连正在进行中，跳过重复请求');
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts = 0;

    try {
      await this.performReconnect();
    } finally {
      this.isReconnecting = false;
    }
  }

  /**
   * 执行重连
   */
  private async performReconnect(): Promise<void> {
    while (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      
      const delay = this.calculateDelay();
      console.log(`尝试重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts}), 延迟 ${delay}ms`);
      
      this.emit('reconnectAttempt', this.reconnectAttempts);
      
      // 等待延迟
      await this.delay(delay);
      
      try {
        // 尝试重连
        await this.attemptReconnect();
        
        console.log('重连成功');
        this.emit('reconnected');
        this.resetReconnectState();
        return;
        
      } catch (error) {
        console.warn(`重连尝试 ${this.reconnectAttempts} 失败:`, error);
        
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
          console.error('达到最大重连次数，停止重连');
          this.emit('reconnectFailed', error as Error);
          this.resetReconnectState();
          return;
        }
      }
    }
  }

  /**
   * 尝试重连
   */
  private async attemptReconnect(): Promise<void> {
    // 这里应该调用连接管理器的重连方法
    // 由于连接管理器可能没有公开的重连方法，我们通过事件来触发
    
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('重连超时'));
      }, 10000); // 10秒超时

      // 监听连接成功事件
      const onConnected = () => {
        clearTimeout(timeout);
        this.connectionManager.removeListener('statusChanged', onStatusChanged);
        resolve();
      };

      // 监听连接状态变化
      const onStatusChanged = (status: any) => {
        if (status === 'connected') {
          onConnected();
        } else if (status === 'error') {
          clearTimeout(timeout);
          this.connectionManager.removeListener('statusChanged', onStatusChanged);
          reject(new Error('连接状态变为错误'));
        }
      };

      this.connectionManager.on('statusChanged', onStatusChanged);
      
      // 触发重连事件（实际实现中可能需要连接管理器支持）
      this.emit('triggerReconnect');
    });
  }

  /**
   * 计算重连延迟
   */
  private calculateDelay(): number {
    const delay = this.reconnectDelay * 
      Math.pow(this.backoffMultiplier, this.reconnectAttempts - 1);
    
    return Math.min(delay, this.maxReconnectDelay);
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 重置重连状态
   */
  private resetReconnectState(): void {
    this.reconnectAttempts = 0;
    this.reconnectDelay = this.config.delay;
  }

  /**
   * 停止重连
   */
  stopReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.isReconnecting = false;
  }

  /**
   * 获取重连状态
   */
  getReconnectStatus(): {
    isReconnecting: boolean;
    attempts: number;
    maxAttempts: number;
    nextDelay: number;
  } {
    return {
      isReconnecting: this.isReconnecting,
      attempts: this.reconnectAttempts,
      maxAttempts: this.maxReconnectAttempts,
      nextDelay: this.calculateDelay(),
    };
  }

  /**
   * 设置重连配置
   */
  updateConfig(config: Partial<ReconnectConfig>): void {
    if (config.maxAttempts !== undefined) {
      this.maxReconnectAttempts = config.maxAttempts;
    }
    
    if (config.delay !== undefined) {
      this.reconnectDelay = config.delay;
    }
    
    if (config.backoffMultiplier !== undefined) {
      this.backoffMultiplier = config.backoffMultiplier;
    }
    
    if (config.maxDelay !== undefined) {
      this.maxReconnectDelay = config.maxDelay;
    }
  }

  /**
   * 自动重连（监听连接断开）
   */
  enableAutoReconnect(): void {
    this.connectionManager.on('disconnected', () => {
      if (!this.isReconnecting) {
        console.log('检测到连接断开，启动自动重连');
        this.reconnect();
      }
    });
  }

  /**
   * 禁用自动重连
   */
  disableAutoReconnect(): void {
    this.connectionManager.removeAllListeners('disconnected');
  }

  /**
   * 获取重连统计
   */
  getReconnectStats(): {
    totalAttempts: number;
    successfulReconnects: number;
    failedReconnects: number;
    averageDelay: number;
    lastReconnectTime: number | null;
  } {
    // 这里可以实现更详细的统计
    // 目前返回基本信息
    return {
      totalAttempts: this.reconnectAttempts,
      successfulReconnects: 0, // 需要在成功时记录
      failedReconnects: 0, // 需要在失败时记录
      averageDelay: this.reconnectDelay,
      lastReconnectTime: null, // 需要在成功时记录
    };
  }

  /**
   * 重置统计信息
   */
  resetStats(): void {
    // 重置重连统计
  }
}
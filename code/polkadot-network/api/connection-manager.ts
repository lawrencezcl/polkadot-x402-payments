/**
 * 连接管理器
 * 负责管理Polkadot网络的连接状态和事件
 */

import { ApiPromise } from '@polkadot/api';
import EventEmitter from 'eventemitter3';
import { ConnectionStatus, NetworkConfig } from './types';

export class ConnectionManager extends EventEmitter {
  private status: ConnectionStatus = ConnectionStatus.DISCONNECTED;
  private lastError: Error | null = null;
  private connectionTime: number | null = null;

  constructor(private config: NetworkConfig) {
    super();
  }

  /**
   * 设置连接监听器
   */
  setupConnectionListeners(api: ApiPromise): void {
    // 连接事件
    api.on('connected', () => {
      this.handleConnected();
    });

    // 断开连接事件
    api.on('disconnected', () => {
      this.handleDisconnected();
    });

    // 错误事件
    api.on('error', (error: Error) => {
      this.handleError(error);
    });

    // RPC错误事件
    api.on('error', (error: any) => {
      console.warn('RPC错误:', error);
    });
  }

  /**
   * 处理连接成功
   */
  private handleConnected(): void {
    const previousStatus = this.status;
    this.status = ConnectionStatus.CONNECTED;
    this.connectionTime = Date.now();
    this.lastError = null;

    console.log(`Polkadot网络连接成功: ${this.config.network}`);
    
    this.emit('statusChanged', this.status);
    
    if (previousStatus !== ConnectionStatus.CONNECTED) {
      this.emit('connected');
    }
  }

  /**
   * 处理断开连接
   */
  private handleDisconnected(): void {
    const previousStatus = this.status;
    this.status = ConnectionStatus.DISCONNECTED;
    this.connectionTime = null;

    console.log(`Polkadot网络连接断开: ${this.config.network}`);
    
    this.emit('statusChanged', this.status);
    
    if (previousStatus === ConnectionStatus.CONNECTED) {
      this.emit('disconnected');
    }
  }

  /**
   * 处理连接错误
   */
  private handleError(error: Error): void {
    const previousStatus = this.status;
    this.status = ConnectionStatus.ERROR;
    this.lastError = error;

    console.error(`Polkadot网络连接错误:`, error);
    
    this.emit('statusChanged', this.status);
    this.emit('error', error);
    
    if (previousStatus === ConnectionStatus.CONNECTED) {
      this.emit('disconnected');
    }
  }

  /**
   * 获取当前连接状态
   */
  getStatus(): ConnectionStatus {
    return this.status;
  }

  /**
   * 获取最后错误
   */
  getLastError(): Error | null {
    return this.lastError;
  }

  /**
   * 获取连接时间
   */
  getConnectionTime(): number | null {
    return this.connectionTime;
  }

  /**
   * 检查是否已连接
   */
  isConnected(): boolean {
    return this.status === ConnectionStatus.CONNECTED;
  }

  /**
   * 检查是否正在连接
   */
  isConnecting(): boolean {
    return this.status === ConnectionStatus.CONNECTING;
  }

  /**
   * 检查是否有错误
   */
  hasError(): boolean {
    return this.status === ConnectionStatus.ERROR;
  }

  /**
   * 获取连接状态信息
   */
  getConnectionInfo(): {
    status: ConnectionStatus;
    lastError: Error | null;
    connectionTime: number | null;
    uptime: number;
  } {
    return {
      status: this.status,
      lastError: this.lastError,
      connectionTime: this.connectionTime,
      uptime: this.connectionTime ? Date.now() - this.connectionTime : 0,
    };
  }

  /**
   * 重置错误状态
   */
  resetError(): void {
    if (this.status === ConnectionStatus.ERROR) {
      this.status = ConnectionStatus.DISCONNECTED;
      this.lastError = null;
      this.emit('statusChanged', this.status);
    }
  }

  /**
   * 设置连接状态（用于测试）
   */
  setStatus(status: ConnectionStatus): void {
    this.status = status;
    this.emit('statusChanged', status);
  }
}
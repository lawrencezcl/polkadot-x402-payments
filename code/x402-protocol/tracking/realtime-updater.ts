/**
 * X402实时状态更新系统
 * 通过WebSocket提供实时状态推送
 */

import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { StatusChangeEvent, PaymentState, WebSocketMessage, PaymentMetrics } from './types.js';

export interface ClientConnection {
  id: string;
  socket: WebSocket;
  subscriptions: Set<string>;
  lastPing: Date;
  isAlive: boolean;
}

export interface RealtimeUpdateConfig {
  port: number;
  host?: string;
  path?: string;
  heartbeatInterval?: number;
  maxConnections?: number;
  messageQueueSize?: number;
}

export class RealtimeStatusUpdater {
  private wss: WebSocketServer;
  private clients: Map<string, ClientConnection>;
  private config: RealtimeUpdateConfig;
  private messageQueue: Map<string, any[]>;
  private heartbeatTimer?: NodeJS.Timeout;

  constructor(config: RealtimeUpdateConfig) {
    this.config = {
      port: 8080,
      host: 'localhost',
      path: '/ws',
      heartbeatInterval: 30000,
      maxConnections: 1000,
      messageQueueSize: 100,
      ...config
    };

    this.clients = new Map();
    this.messageQueue = new Map();
  }

  /**
   * 启动WebSocket服务器
   */
  public start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.wss = new WebSocketServer({
          port: this.config.port,
          host: this.config.host,
          path: this.config.path
        });

        this.wss.on('connection', this.handleConnection.bind(this));
        this.wss.on('error', this.handleError.bind(this));

        console.log(`WebSocket服务器启动在 ${this.config.host}:${this.config.port}${this.config.path}`);
        
        this.startHeartbeat();
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 停止WebSocket服务器
   */
  public stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
      }

      // 关闭所有客户端连接
      for (const client of this.clients.values()) {
        client.socket.close();
      }

      this.clients.clear();

      if (this.wss) {
        this.wss.close(() => {
          console.log('WebSocket服务器已停止');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * 处理新的WebSocket连接
   */
  private handleConnection(ws: WebSocket): void {
    const clientId = this.generateClientId();
    
    const client: ClientConnection = {
      id: clientId,
      socket: ws,
      subscriptions: new Set(),
      lastPing: new Date(),
      isAlive: true
    };

    this.clients.set(clientId, client);
    this.messageQueue.set(clientId, []);

    // 处理消息
    ws.on('message', (data: Buffer) => {
      this.handleMessage(clientId, data);
    });

    // 处理关闭
    ws.on('close', () => {
      this.handleDisconnection(clientId);
    });

    // 处理错误
    ws.on('error', (error) => {
      console.error(`客户端 ${clientId} 连接错误:`, error);
      this.handleDisconnection(clientId);
    });

    // 发送欢迎消息
    this.sendToClient(clientId, {
      type: 'welcome',
      data: {
        clientId,
        timestamp: new Date(),
        message: '已连接到X402状态追踪系统'
      }
    });

    console.log(`新客户端连接: ${clientId}，总连接数: ${this.clients.size}`);
  }

  /**
   * 处理客户端消息
   */
  private handleMessage(clientId: string, data: Buffer): void {
    try {
      const message = JSON.parse(data.toString());
      const client = this.clients.get(clientId);
      
      if (!client) return;

      switch (message.type) {
        case 'subscribe':
          this.handleSubscription(clientId, message.data);
          break;
        case 'unsubscribe':
          this.handleUnsubscription(clientId, message.data);
          break;
        case 'ping':
          this.handlePing(clientId);
          break;
        case 'get_status':
          this.handleStatusRequest(clientId, message.data);
          break;
        default:
          console.warn(`未知消息类型: ${message.type}`);
      }
    } catch (error) {
      console.error(`处理消息错误 (客户端 ${clientId}):`, error);
    }
  }

  /**
   * 处理订阅请求
   */
  private handleSubscription(clientId: string, data: any): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { type, id } = data;

    switch (type) {
      case 'payment':
        client.subscriptions.add(`payment:${id}`);
        break;
      case 'status':
        client.subscriptions.add(`status:${id}`);
        break;
      case 'all':
        client.subscriptions.add('all');
        break;
    }

    this.sendToClient(clientId, {
      type: 'subscription_confirmed',
      data: {
        subscription: data,
        timestamp: new Date()
      }
    });
  }

  /**
   * 处理取消订阅请求
   */
  private handleUnsubscription(clientId: string, data: any): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { type, id } = data;

    switch (type) {
      case 'payment':
        client.subscriptions.delete(`payment:${id}`);
        break;
      case 'status':
        client.subscriptions.delete(`status:${id}`);
        break;
      case 'all':
        client.subscriptions.delete('all');
        break;
    }

    this.sendToClient(clientId, {
      type: 'unsubscription_confirmed',
      data: {
        subscription: data,
        timestamp: new Date()
      }
    });
  }

  /**
   * 处理ping消息
   */
  private handlePing(clientId: string): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    client.lastPing = new Date();
    this.sendToClient(clientId, {
      type: 'pong',
      data: {
        timestamp: new Date()
      }
    });
  }

  /**
   * 处理状态请求
   */
  private handleStatusRequest(clientId: string, data: any): void {
    // 这里应该从状态管理器获取状态
    this.sendToClient(clientId, {
      type: 'status_response',
      data: {
        request: data,
        timestamp: new Date()
      }
    });
  }

  /**
   * 处理客户端断开连接
   */
  private handleDisconnection(clientId: string): void {
    this.clients.delete(clientId);
    this.messageQueue.delete(clientId);
    console.log(`客户端断开连接: ${clientId}，剩余连接数: ${this.clients.size}`);
  }

  /**
   * 处理错误
   */
  private handleError(error: Error): void {
    console.error('WebSocket服务器错误:', error);
  }

  /**
   * 发送状态更新到客户端
   */
  public broadcastStatusUpdate(event: StatusChangeEvent): void {
    const message: WebSocketMessage = {
      type: 'status_update',
      data: event,
      timestamp: new Date()
    };

    for (const [clientId, client] of this.clients.entries()) {
      if (this.shouldSendToClient(client, event)) {
        this.sendToClient(clientId, message);
      }
    }
  }

  /**
   * 广播支付状态更新
   */
  public broadcastPaymentUpdate(paymentId: string, state: PaymentState): void {
    const message: WebSocketMessage = {
      type: 'status_update',
      data: {
        paymentId,
        state,
        timestamp: new Date()
      },
      timestamp: new Date()
    };

    for (const [clientId, client] of this.clients.entries()) {
      if (client.subscriptions.has('all') || 
          client.subscriptions.has(`payment:${paymentId}`)) {
        this.sendToClient(clientId, message);
      }
    }
  }

  /**
   * 广播指标更新
   */
  public broadcastMetricsUpdate(metrics: PaymentMetrics): void {
    const message: WebSocketMessage = {
      type: 'metrics',
      data: metrics,
      timestamp: new Date()
    };

    for (const [clientId, client] of this.clients.entries()) {
      if (client.subscriptions.has('all') || 
          client.subscriptions.has('metrics')) {
        this.sendToClient(clientId, message);
      }
    }
  }

  /**
   * 发送错误消息
   */
  public sendError(clientId: string, error: string, details?: any): void {
    this.sendToClient(clientId, {
      type: 'error',
      data: {
        error,
        details,
        timestamp: new Date()
      },
      timestamp: new Date()
    });
  }

  /**
   * 发送消息到特定客户端
   */
  private sendToClient(clientId: string, message: any): void {
    const client = this.clients.get(clientId);
    if (!client || client.socket.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      const messageStr = JSON.stringify(message);
      client.socket.send(messageStr);
    } catch (error) {
      console.error(`发送消息到客户端 ${clientId} 失败:`, error);
      this.handleDisconnection(clientId);
    }
  }

  /**
   * 检查是否应该发送消息给客户端
   */
  private shouldSendToClient(client: ClientConnection, event: StatusChangeEvent): boolean {
    // 如果订阅了所有事件
    if (client.subscriptions.has('all')) {
      return true;
    }

    // 如果订阅了特定支付
    if (client.subscriptions.has(`payment:${event.paymentId}`)) {
      return true;
    }

    // 如果订阅了特定状态
    if (client.subscriptions.has(`status:${event.toStatus}`)) {
      return true;
    }

    return false;
  }

  /**
   * 启动心跳检测
   */
  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      this.performHeartbeat();
    }, this.config.heartbeatInterval!);
  }

  /**
   * 执行心跳检测
   */
  private performHeartbeat(): void {
    const now = new Date();
    
    for (const [clientId, client] of this.clients.entries()) {
      if (now.getTime() - client.lastPing.getTime() > this.config.heartbeatInterval! * 2) {
        console.log(`客户端 ${clientId} 心跳超时，关闭连接`);
        client.socket.terminate();
        this.handleDisconnection(clientId);
      } else {
        // 发送ping
        this.sendToClient(clientId, {
          type: 'ping',
          data: {
            timestamp: now
          }
        });
      }
    }
  }

  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 获取连接统计
   */
  public getConnectionStats(): {
    totalConnections: number;
    activeConnections: number;
    subscriptions: Record<string, number>;
  } {
    const stats = {
      totalConnections: this.clients.size,
      activeConnections: 0,
      subscriptions: {} as Record<string, number>
    };

    for (const client of this.clients.values()) {
      if (client.isAlive) {
        stats.activeConnections++;
      }

      for (const subscription of client.subscriptions) {
        stats.subscriptions[subscription] = (stats.subscriptions[subscription] || 0) + 1;
      }
    }

    return stats;
  }
}
/**
 * 确认状态实时通知系统
 * 支持WebSocket、Webhook、邮件等多种通知渠道
 */

import { ConfigManager } from '../config/confirmation-config';
import { Logger } from '../utils/logger';
import WebSocket from 'ws';
import axios from 'axios';
import nodemailer from 'nodemailer';

export interface NotificationEvent {
  id: string;
  type: 'confirmation' | 'timeout' | 'failure' | 'success' | 'retry';
  paymentId: string;
  transactionHash: string;
  network: string;
  status: 'pending' | 'confirmed' | 'failed';
  message: string;
  data?: any;
  timestamp: number;
  severity: 'info' | 'warning' | 'error' | 'success';
}

export interface NotificationChannel {
  type: 'websocket' | 'webhook' | 'email';
  enabled: boolean;
  config: any;
}

export interface NotificationResult {
  channel: string;
  success: boolean;
  error?: string;
  timestamp: number;
}

export class NotificationSystem {
  private config: ConfigManager;
  private logger: Logger;
  private websocketServer?: WebSocket.Server;
  private websocketClients: Set<WebSocket> = new Set();
  private emailTransporter?: nodemailer.Transporter;
  private notificationHistory: NotificationEvent[] = [];
  private channelStats: Map<string, {
    sent: number;
    failed: number;
    lastSent?: number;
    lastFailed?: number;
  }> = new Map();

  constructor(config: ConfigManager) {
    this.config = config;
    this.logger = new Logger('NotificationSystem');
    this.initializeChannels();
  }

  /**
   * 初始化通知渠道
   */
  private initializeChannels(): void {
    const notificationConfig = this.config.getConfig().notification;

    if (notificationConfig.channels.websocket.enabled) {
      this.initializeWebSocket();
    }

    if (notificationConfig.channels.email.enabled) {
      this.initializeEmail();
    }

    this.logger.info('Notification channels initialized');
  }

  /**
   * 初始化WebSocket服务器
   */
  private initializeWebSocket(): void {
    try {
      const config = this.config.getConfig().notification.channels.websocket;
      
      this.websocketServer = new WebSocket.Server({ port: 8080 });
      
      this.websocketServer.on('connection', (ws: WebSocket) => {
        this.websocketClients.add(ws);
        this.logger.info('WebSocket client connected');

        ws.on('close', () => {
          this.websocketClients.delete(ws);
          this.logger.info('WebSocket client disconnected');
        });

        ws.on('error', (error) => {
          this.logger.error('WebSocket error:', error);
          this.websocketClients.delete(ws);
        });

        // 发送连接确认
        ws.send(JSON.stringify({
          type: 'connection',
          message: 'Connected to notification system',
          timestamp: Date.now()
        }));
      });

      this.logger.info(`WebSocket server started on port 8080`);
    } catch (error) {
      this.logger.error('Failed to initialize WebSocket server:', error);
    }
  }

  /**
   * 初始化邮件服务
   */
  private initializeEmail(): void {
    try {
      const emailConfig = this.config.getConfig().notification.channels.email.smtpConfig;
      
      if (!emailConfig) {
        this.logger.warn('Email configuration missing, email notifications disabled');
        return;
      }

      this.emailTransporter = nodemailer.createTransporter({
        host: emailConfig.host,
        port: emailConfig.port,
        secure: emailConfig.port === 465,
        auth: {
          user: emailConfig.username,
          pass: emailConfig.password
        }
      });

      this.logger.info('Email transporter initialized');
    } catch (error) {
      this.logger.error('Failed to initialize email transporter:', error);
    }
  }

  /**
   * 发送通知
   */
  public async sendNotification(event: NotificationEvent): Promise<NotificationResult[]> {
    const results: NotificationResult[] = [];
    const notificationConfig = this.config.getConfig().notification;

    if (!notificationConfig.enabled) {
      this.logger.info('Notifications disabled, skipping notification');
      return results;
    }

    // 记录通知历史
    this.notificationHistory.push(event);
    this.trimNotificationHistory();

    // 发送到各个启用的渠道
    const channels = [
      { name: 'websocket', config: notificationConfig.channels.websocket },
      { name: 'webhook', config: notificationConfig.channels.webhook },
      { name: 'email', config: notificationConfig.channels.email }
    ];

    for (const channel of channels) {
      if (channel.config.enabled) {
        try {
          const result = await this.sendToChannel(channel.name, channel.config, event);
          results.push(result);
          this.updateChannelStats(channel.name, result.success);
        } catch (error) {
          const result: NotificationResult = {
            channel: channel.name,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            timestamp: Date.now()
          };
          results.push(result);
          this.updateChannelStats(channel.name, false);
        }
      }
    }

    this.logger.info(`Notification sent for event ${event.id} via ${results.length} channels`);
    return results;
  }

  /**
   * 发送到指定渠道
   */
  private async sendToChannel(channelName: string, config: any, event: NotificationEvent): Promise<NotificationResult> {
    const timestamp = Date.now();

    try {
      switch (channelName) {
        case 'websocket':
          return await this.sendWebSocketNotification(config, event, timestamp);
        
        case 'webhook':
          return await this.sendWebhookNotification(config, event, timestamp);
        
        case 'email':
          return await this.sendEmailNotification(config, event, timestamp);
        
        default:
          throw new Error(`Unknown channel: ${channelName}`);
      }
    } catch (error) {
      return {
        channel: channelName,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp
      };
    }
  }

  /**
   * 发送WebSocket通知
   */
  private async sendWebSocketNotification(config: any, event: NotificationEvent, timestamp: number): Promise<NotificationResult> {
    if (!this.websocketServer || this.websocketClients.size === 0) {
      throw new Error('WebSocket server not available or no clients connected');
    }

    const message = JSON.stringify({
      type: 'notification',
      event,
      timestamp
    });

    // 发送到所有连接的客户端
    const failedClients: WebSocket[] = [];
    
    for (const client of this.websocketClients) {
      try {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        } else {
          failedClients.push(client);
        }
      } catch (error) {
        failedClients.push(client);
      }
    }

    // 清理失败的连接
    for (const client of failedClients) {
      this.websocketClients.delete(client);
    }

    return {
      channel: 'websocket',
      success: true,
      timestamp
    };
  }

  /**
   * 发送Webhook通知
   */
  private async sendWebhookNotification(config: any, event: NotificationEvent, timestamp: number): Promise<NotificationResult> {
    if (!config.url) {
      throw new Error('Webhook URL not configured');
    }

    const payload = {
      event,
      timestamp,
      source: 'x402-confirmation-system'
    };

    const headers = {
      'Content-Type': 'application/json',
      ...config.headers
    };

    const response = await axios.post(config.url, payload, {
      headers,
      timeout: 10000
    });

    if (response.status >= 200 && response.status < 300) {
      return {
        channel: 'webhook',
        success: true,
        timestamp
      };
    } else {
      throw new Error(`Webhook request failed with status ${response.status}`);
    }
  }

  /**
   * 发送邮件通知
   */
  private async sendEmailNotification(config: any, event: NotificationEvent, timestamp: number): Promise<NotificationResult> {
    if (!this.emailTransporter) {
      throw new Error('Email transporter not available');
    }

    const subject = this.getEmailSubject(event);
    const body = this.getEmailBody(event);

    const mailOptions = {
      from: 'noreply@x402-protocol.com',
      to: config.recipients || [],
      subject,
      html: body
    };

    const info = await this.emailTransporter.sendMail(mailOptions);

    return {
      channel: 'email',
      success: true,
      timestamp
    };
  }

  /**
   * 获取邮件主题
   */
  private getEmailSubject(event: NotificationEvent): string {
    const prefix = '[X402 Protocol]';
    
    switch (event.type) {
      case 'confirmation':
        return `${prefix} Payment Confirmed - ${event.paymentId}`;
      case 'timeout':
        return `${prefix} Payment Timeout - ${event.paymentId}`;
      case 'failure':
        return `${prefix} Payment Failed - ${event.paymentId}`;
      case 'success':
        return `${prefix} Payment Success - ${event.paymentId}`;
      case 'retry':
        return `${prefix} Payment Retry - ${event.paymentId}`;
      default:
        return `${prefix} Payment Update - ${event.paymentId}`;
    }
  }

  /**
   * 获取邮件正文
   */
  private getEmailBody(event: NotificationEvent): string {
    return `
      <h2>X402 Protocol Payment Notification</h2>
      <p><strong>Payment ID:</strong> ${event.paymentId}</p>
      <p><strong>Transaction Hash:</strong> ${event.transactionHash}</p>
      <p><strong>Network:</strong> ${event.network}</p>
      <p><strong>Status:</strong> ${event.status}</p>
      <p><strong>Type:</strong> ${event.type}</p>
      <p><strong>Message:</strong> ${event.message}</p>
      <p><strong>Timestamp:</strong> ${new Date(event.timestamp).toLocaleString()}</p>
      ${event.data ? `<pre>${JSON.stringify(event.data, null, 2)}</pre>` : ''}
    `;
  }

  /**
   * 更新渠道统计
   */
  private updateChannelStats(channel: string, success: boolean): void {
    const stats = this.channelStats.get(channel) || { sent: 0, failed: 0 };
    
    if (success) {
      stats.sent++;
      stats.lastSent = Date.now();
    } else {
      stats.failed++;
      stats.lastFailed = Date.now();
    }
    
    this.channelStats.set(channel, stats);
  }

  /**
   * 修剪通知历史
   */
  private trimNotificationHistory(): void {
    const maxHistory = 1000; // 保留最近1000条通知
    
    if (this.notificationHistory.length > maxHistory) {
      this.notificationHistory = this.notificationHistory.slice(-maxHistory);
    }
  }

  /**
   * 获取通知历史
   */
  public getNotificationHistory(limit?: number): NotificationEvent[] {
    if (limit) {
      return this.notificationHistory.slice(-limit);
    }
    return [...this.notificationHistory];
  }

  /**
   * 获取渠道统计
   */
  public getChannelStats(): Record<string, ReturnType<NotificationSystem['channelStats']['get']>> {
    const stats: Record<string, ReturnType<NotificationSystem['channelStats']['get']>> = {};
    
    for (const [channel, stat] of this.channelStats) {
      stats[channel] = { ...stat };
    }
    
    return stats;
  }

  /**
   * 获取连接的WebSocket客户端数量
   */
  public getWebSocketClientCount(): number {
    return this.websocketClients.size;
  }

  /**
   * 广播消息到所有WebSocket客户端
   */
  public broadcastMessage(message: any): void {
    if (!this.websocketServer) return;

    const messageStr = JSON.stringify({
      type: 'broadcast',
      message,
      timestamp: Date.now()
    });

    for (const client of this.websocketClients) {
      try {
        if (client.readyState === WebSocket.OPEN) {
          client.send(messageStr);
        }
      } catch (error) {
        this.logger.error('Failed to broadcast message to client:', error);
        this.websocketClients.delete(client);
      }
    }
  }

  /**
   * 清理资源
   */
  public cleanup(): void {
    // 关闭WebSocket服务器
    if (this.websocketServer) {
      this.websocketServer.close();
      this.websocketClients.clear();
    }

    // 关闭邮件连接
    if (this.emailTransporter) {
      this.emailTransporter.close();
    }

    this.logger.info('Notification system cleanup completed');
  }
}
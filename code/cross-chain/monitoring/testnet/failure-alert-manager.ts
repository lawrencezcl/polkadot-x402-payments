/**
 * 交易失败处理和告警系统
 */

import { EventEmitter } from 'events';
import {
  TransactionStatus,
  TransactionState,
  Alert,
  AlertConfig,
  AlertChannel,
  AlertThresholds
} from './types.js';

export class FailureAlertManager extends EventEmitter {
  private config: AlertConfig;
  private activeAlerts: Map<string, Alert> = new Map();
  private alertHistory: Alert[] = [];
  private alertCooldowns: Map<string, number> = new Map();
  private statistics: AlertStatistics = this.initializeStatistics();
  private channels: Map<string, AlertChannel> = new Map();

  constructor(config: AlertConfig) {
    super();
    this.config = config;
    this.initializeChannels();
  }

  /**
   * 初始化告警渠道
   */
  private initializeChannels(): void {
    for (const channel of this.config.channels) {
      if (channel.enabled) {
        this.channels.set(channel.type, channel);
      }
    }
  }

  /**
   * 处理交易失败
   */
  handleTransactionFailure(transaction: TransactionStatus, error?: Error): void {
    const alert = this.createFailureAlert(transaction, error);
    
    // 检查是否需要发送告警
    if (this.shouldSendAlert(alert)) {
      this.sendAlert(alert);
    }

    // 更新统计信息
    this.updateFailureStatistics(transaction, error);

    // 触发失败处理事件
    this.emit('transactionFailed', transaction, alert);
  }

  /**
   * 处理交易超时
   */
  handleTransactionTimeout(transaction: TransactionStatus): void {
    const alert: Alert = {
      id: this.generateAlertId('timeout'),
      type: 'timeout',
      severity: 'high',
      title: '交易超时',
      message: `交易 ${transaction.id} 超时未确认`,
      timestamp: Date.now(),
      resolved: false,
      transactionId: transaction.id,
      chain: transaction.fromChain,
      metadata: {
        hash: transaction.hash,
        amount: transaction.amount,
        asset: transaction.asset,
        timeoutDuration: transaction.timeout ? transaction.timeout - transaction.timestamp : undefined
      }
    };

    if (this.shouldSendAlert(alert)) {
      this.sendAlert(alert);
    }

    this.emit('transactionTimeout', transaction, alert);
  }

  /**
   * 处理链连接断开
   */
  handleChainDisconnection(chainName: string, error?: Error): void {
    const alert: Alert = {
      id: this.generateAlertId('chain_disconnected'),
      type: 'chain_disconnected',
      severity: 'critical',
      title: '链连接断开',
      message: `${chainName} 链连接已断开`,
      timestamp: Date.now(),
      resolved: false,
      chain: chainName,
      metadata: {
        error: error?.message,
        timestamp: Date.now()
      }
    };

    if (this.shouldSendAlert(alert)) {
      this.sendAlert(alert);
    }

    this.emit('chainDisconnected', chainName, alert);
  }

  /**
   * 处理高错误率
   */
  handleHighErrorRate(errorRate: number, threshold: number): void {
    const alert: Alert = {
      id: this.generateAlertId('high_error_rate'),
      type: 'high_error_rate',
      severity: errorRate > threshold * 2 ? 'critical' : 'high',
      title: '错误率过高',
      message: `当前错误率 ${(errorRate * 100).toFixed(2)}% 超过阈值 ${(threshold * 100).toFixed(2)}%`,
      timestamp: Date.now(),
      resolved: false,
      metadata: {
        errorRate,
        threshold,
        timestamp: Date.now()
      }
    };

    if (this.shouldSendAlert(alert)) {
      this.sendAlert(alert);
    }

    this.emit('highErrorRate', errorRate, threshold, alert);
  }

  /**
   * 检查告警阈值
   */
  checkThresholds(metrics: {
    failedTransactionRate: number;
    averageConfirmationTime: number;
    pendingTransactionCount: number;
    errorRate: number;
  }): void {
    const { failedTransactionRate, averageConfirmationTime, pendingTransactionCount, errorRate } = metrics;
    const thresholds = this.config.thresholds;

    // 检查失败交易率
    if (failedTransactionRate > thresholds.failedTransactionRate) {
      this.handleHighErrorRate(failedTransactionRate, thresholds.failedTransactionRate);
    }

    // 检查平均确认时间
    if (averageConfirmationTime > thresholds.averageConfirmationTime) {
      const alert: Alert = {
        id: this.generateAlertId('slow_confirmation'),
        type: 'high_error_rate',
        severity: 'medium',
        title: '确认时间过长',
        message: `平均确认时间 ${averageConfirmationTime}ms 超过阈值 ${thresholds.averageConfirmationTime}ms`,
        timestamp: Date.now(),
        resolved: false,
        metadata: {
          averageConfirmationTime,
          threshold: thresholds.averageConfirmationTime
        }
      };

      if (this.shouldSendAlert(alert)) {
        this.sendAlert(alert);
      }
    }

    // 检查待处理交易数量
    if (pendingTransactionCount > thresholds.pendingTransactionCount) {
      const alert: Alert = {
        id: this.generateAlertId('too_many_pending'),
        type: 'high_error_rate',
        severity: pendingTransactionCount > thresholds.pendingTransactionCount * 2 ? 'high' : 'medium',
        title: '待处理交易过多',
        message: `待处理交易数量 ${pendingTransactionCount} 超过阈值 ${thresholds.pendingTransactionCount}`,
        timestamp: Date.now(),
        resolved: false,
        metadata: {
          pendingTransactionCount,
          threshold: thresholds.pendingTransactionCount
        }
      };

      if (this.shouldSendAlert(alert)) {
        this.sendAlert(alert);
      }
    }

    // 检查错误率
    if (errorRate > thresholds.errorRate) {
      this.handleHighErrorRate(errorRate, thresholds.errorRate);
    }
  }

  /**
   * 创建失败告警
   */
  private createFailureAlert(transaction: TransactionStatus, error?: Error): Alert {
    const severity = this.getFailureSeverity(transaction, error);
    
    return {
      id: this.generateAlertId('transaction_failed'),
      type: 'transaction_failed',
      severity,
      title: '交易失败',
      message: `交易 ${transaction.id} 失败: ${error?.message || transaction.error || '未知错误'}`,
      timestamp: Date.now(),
      resolved: false,
      transactionId: transaction.id,
      chain: transaction.fromChain,
      metadata: {
        hash: transaction.hash,
        amount: transaction.amount,
        asset: transaction.asset,
        sender: transaction.sender,
        recipient: transaction.recipient,
        retryCount: transaction.retryCount,
        error: error?.message || transaction.error,
        stack: error?.stack
      }
    };
  }

  /**
   * 获取失败严重程度
   */
  private getFailureSeverity(transaction: TransactionStatus, error?: Error): Alert['severity'] {
    const amount = parseFloat(transaction.amount);
    
    // 根据交易金额判断严重程度
    if (amount > 10000) return 'critical';
    if (amount > 1000) return 'high';
    if (amount > 100) return 'medium';
    
    // 根据错误类型判断
    if (error?.message.includes('revert')) return 'high';
    if (error?.message.includes('out of gas')) return 'medium';
    
    return 'low';
  }

  /**
   * 检查是否应该发送告警
   */
  private shouldSendAlert(alert: Alert): boolean {
    if (!this.config.enabled) {
      return false;
    }

    // 检查冷却时间
    const cooldownKey = `${alert.type}_${alert.title}`;
    const lastAlert = this.alertCooldowns.get(cooldownKey);
    const now = Date.now();

    if (lastAlert && now - lastAlert < this.config.cooldown) {
      return false;
    }

    // 检查是否已有相同的未解决告警
    const existingAlert = Array.from(this.activeAlerts.values()).find(
      a => a.type === alert.type && 
           a.title === alert.title && 
           a.transactionId === alert.transactionId &&
           !a.resolved
    );

    if (existingAlert) {
      return false;
    }

    return true;
  }

  /**
   * 发送告警
   */
  private async sendAlert(alert: Alert): Promise<void> {
    try {
      // 添加到活动告警列表
      this.activeAlerts.set(alert.id, alert);
      this.alertHistory.push(alert);

      // 设置冷却时间
      const cooldownKey = `${alert.type}_${alert.title}`;
      this.alertCooldowns.set(cooldownKey, Date.now());

      // 发送到各个渠道
      for (const [channelType, channel] of this.channels) {
        try {
          await this.sendToChannel(channel, alert);
          console.log(`告警已发送到 ${channelType}: ${alert.title}`);
        } catch (error) {
          console.error(`发送告警到 ${channelType} 失败:`, error);
        }
      }

      // 触发告警事件
      this.emit('alertSent', alert);

      // 记录告警
      this.logAlert(alert);

    } catch (error) {
      console.error('发送告警失败:', error);
      this.emit('alertFailed', alert, error);
    }
  }

  /**
   * 发送到指定渠道
   */
  private async sendToChannel(channel: AlertChannel, alert: Alert): Promise<void> {
    switch (channel.type) {
      case 'email':
        await this.sendEmail(channel, alert);
        break;
      case 'webhook':
        await this.sendWebhook(channel, alert);
        break;
      case 'slack':
        await this.sendSlack(channel, alert);
        break;
      case 'telegram':
        await this.sendTelegram(channel, alert);
        break;
    }
  }

  /**
   * 发送邮件
   */
  private async sendEmail(channel: AlertChannel, alert: Alert): Promise<void> {
    const config = channel.config;
    const recipients = config.recipients || [];
    
    if (recipients.length === 0) {
      throw new Error('邮件收件人列表为空');
    }

    // 这里应该实现实际的邮件发送逻辑
    // 例如使用 nodemailer 或其他邮件服务
    console.log(`发送邮件告警到: ${recipients.join(', ')}`);
    console.log(`主题: [${alert.severity.toUpperCase()}] ${alert.title}`);
    console.log(`内容: ${alert.message}`);

    // 模拟异步发送
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * 发送Webhook
   */
  private async sendWebhook(channel: AlertChannel, alert: Alert): Promise<void> {
    const config = channel.config;
    const url = config.url;
    
    if (!url) {
      throw new Error('Webhook URL 未配置');
    }

    const payload = {
      id: alert.id,
      type: alert.type,
      severity: alert.severity,
      title: alert.title,
      message: alert.message,
      timestamp: alert.timestamp,
      transactionId: alert.transactionId,
      chain: alert.chain,
      metadata: alert.metadata
    };

    // 这里应该实现实际的HTTP请求
    console.log(`发送Webhook到: ${url}`);
    console.log(`负载:`, payload);

    // 模拟异步请求
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * 发送Slack消息
   */
  private async sendSlack(channel: AlertChannel, alert: Alert): Promise<void> {
    const config = channel.config;
    const webhookUrl = config.webhookUrl;
    const channel_name = config.channel || '#alerts';
    
    if (!webhookUrl) {
      throw new Error('Slack Webhook URL 未配置');
    }

    const color = this.getSlackColor(alert.severity);
    const payload = {
      channel: channel_name,
      username: 'CrossChain Monitor',
      attachments: [
        {
          color,
          title: alert.title,
          text: alert.message,
          fields: [
            {
              title: '严重程度',
              value: alert.severity.toUpperCase(),
              short: true
            },
            {
              title: '时间',
              value: new Date(alert.timestamp).toISOString(),
              short: true
            }
          ],
          footer: 'CrossChain Monitoring System',
          ts: Math.floor(alert.timestamp / 1000)
        }
      ]
    };

    // 这里应该实现实际的Slack API调用
    console.log(`发送Slack消息到 ${channel_name}`);
    console.log(`负载:`, payload);

    // 模拟异步请求
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * 发送Telegram消息
   */
  private async sendTelegram(channel: AlertChannel, alert: Alert): Promise<void> {
    const config = channel.config;
    const botToken = config.botToken;
    const chatId = config.chatId;
    
    if (!botToken || !chatId) {
      throw new Error('Telegram Bot Token 或 Chat ID 未配置');
    }

    const message = `🚨 *${alert.title}*\n\n` +
                   `严重程度: ${alert.severity.toUpperCase()}\n` +
                   `消息: ${alert.message}\n` +
                   `时间: ${new Date(alert.timestamp).toISOString()}`;

    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;

    // 这里应该实现实际的Telegram API调用
    console.log(`发送Telegram消息到 Chat ${chatId}`);
    console.log(`消息: ${message}`);

    // 模拟异步请求
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  /**
   * 获取Slack颜色
   */
  private getSlackColor(severity: Alert['severity']): string {
    switch (severity) {
      case 'critical': return 'danger';
      case 'high': return 'warning';
      case 'medium': return '#ffaa00';
      case 'low': return 'good';
      default: return '#cccccc';
    }
  }

  /**
   * 解决告警
   */
  resolveAlert(alertId: string, resolvedBy?: string): void {
    const alert = this.activeAlerts.get(alertId);
    if (alert) {
      alert.resolved = true;
      
      if (resolvedBy) {
        alert.metadata = {
          ...alert.metadata,
          resolvedBy,
          resolvedAt: Date.now()
        };
      }

      this.emit('alertResolved', alert);
      console.log(`告警已解决: ${alert.title}`);
    }
  }

  /**
   * 获取活动告警
   */
  getActiveAlerts(): Alert[] {
    return Array.from(this.activeAlerts.values()).filter(alert => !alert.resolved);
  }

  /**
   * 获取告警历史
   */
  getAlertHistory(limit?: number): Alert[] {
    const history = [...this.alertHistory];
    history.sort((a, b) => b.timestamp - a.timestamp);
    
    if (limit) {
      return history.slice(0, limit);
    }
    
    return history;
  }

  /**
   * 获取告警统计
   */
  getStatistics(): AlertStatistics {
    return { ...this.statistics };
  }

  /**
   * 更新失败统计
   */
  private updateFailureStatistics(transaction: TransactionStatus, error?: Error): void {
    this.statistics.totalFailures++;
    
    if (error?.message.includes('timeout')) {
      this.statistics.timeouts++;
    } else if (error?.message.includes('revert')) {
      this.statistics.reverts++;
    } else if (error?.message.includes('out of gas')) {
      this.statistics.gasErrors++;
    } else {
      this.statistics.otherErrors++;
    }

    this.statistics.lastFailureTime = Date.now();
  }

  /**
   * 初始化统计信息
   */
  private initializeStatistics(): AlertStatistics {
    return {
      totalAlerts: 0,
      activeAlerts: 0,
      resolvedAlerts: 0,
      totalFailures: 0,
      timeouts: 0,
      reverts: 0,
      gasErrors: 0,
      otherErrors: 0,
      lastAlertTime: 0,
      lastFailureTime: 0
    };
  }

  /**
   * 生成告警ID
   */
  private generateAlertId(type: string): string {
    return `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 记录告警
   */
  private logAlert(alert: Alert): void {
    this.statistics.totalAlerts++;
    this.statistics.activeAlerts = this.activeAlerts.size;
    this.statistics.lastAlertTime = alert.timestamp;

    console.log(`[ALERT] ${alert.severity.toUpperCase()}: ${alert.title} - ${alert.message}`);
  }

  /**
   * 清理过期告警
   */
  cleanupExpiredAlerts(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24小时

    for (const [id, alert] of this.activeAlerts) {
      if (now - alert.timestamp > maxAge) {
        this.activeAlerts.delete(id);
      }
    }

    // 清理告警历史
    this.alertHistory = this.alertHistory.filter(
      alert => now - alert.timestamp <= maxAge * 7 // 保留7天历史
    );

    // 清理冷却时间
    for (const [key, timestamp] of this.alertCooldowns) {
      if (now - timestamp > maxAge) {
        this.alertCooldowns.delete(key);
      }
    }
  }

  /**
   * 获取配置
   */
  getConfig(): AlertConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<AlertConfig>): void {
    this.config = { ...this.config, ...config };
    this.initializeChannels();
    this.emit('configUpdated', this.config);
  }
}

/**
 * 告警统计接口
 */
interface AlertStatistics {
  totalAlerts: number;
  activeAlerts: number;
  resolvedAlerts: number;
  totalFailures: number;
  timeouts: number;
  reverts: number;
  gasErrors: number;
  otherErrors: number;
  lastAlertTime: number;
  lastFailureTime: number;
}
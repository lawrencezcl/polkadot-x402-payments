const EventEmitter = require('events');
const cron = require('node-cron');

class PaymentEventSystem extends EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.eventHandlers = new Map();
        this.notificationChannels = new Map();
        this.eventHistory = [];
        this.maxHistorySize = 10000;
        this.retryQueue = [];
        this.isProcessing = false;
        
        this.initializeEventTypes();
        this.initializeNotificationChannels();
        this.startEventProcessor();
        this.startRetryProcessor();
    }

    /**
     * 初始化事件类型
     */
    initializeEventTypes() {
        this.eventTypes = {
            PAYMENT_CREATED: 'payment_created',
            PAYMENT_UPDATED: 'payment_updated',
            PAYMENT_CONFIRMED: 'payment_confirmed',
            PAYMENT_COMPLETED: 'payment_completed',
            PAYMENT_FAILED: 'payment_failed',
            PAYMENT_CANCELLED: 'payment_cancelled',
            PAYMENT_REFUNDED: 'payment_refunded',
            BLOCKCHAIN_CONFIRMATION: 'blockchain_confirmation',
            WEBHOOK_DELIVERY: 'webhook_delivery',
            SYSTEM_ALERT: 'system_alert'
        };

        // 注册默认事件处理器
        this.registerDefaultHandlers();
    }

    /**
     * 初始化通知渠道
     */
    initializeNotificationChannels() {
        // Webhook渠道
        this.notificationChannels.set('webhook', {
            type: 'webhook',
            enabled: this.config.notifications.webhook_enabled,
            url: this.config.notifications.webhook_url,
            retryAttempts: this.config.notifications.retry_attempts,
            retryDelay: this.config.notifications.retry_delay
        });

        // 邮件渠道
        this.notificationChannels.set('email', {
            type: 'email',
            enabled: this.config.notifications.email_enabled,
            config: this.config.notifications.email_config,
            retryAttempts: 3,
            retryDelay: 10000
        });

        // 日志渠道
        this.notificationChannels.set('log', {
            type: 'log',
            enabled: true,
            level: 'info'
        });

        // 数据库渠道
        this.notificationChannels.set('database', {
            type: 'database',
            enabled: true,
            batchSize: 100,
            flushInterval: 5000
        });
    }

    /**
     * 注册默认事件处理器
     */
    registerDefaultHandlers() {
        // 支付状态变更处理器
        this.on(this.eventTypes.PAYMENT_UPDATED, async (event) => {
            await this.handlePaymentUpdate(event);
        });

        // 区块链确认处理器
        this.on(this.eventTypes.BLOCKCHAIN_CONFIRMATION, async (event) => {
            await this.handleBlockchainConfirmation(event);
        });

        // 系统告警处理器
        this.on(this.eventTypes.SYSTEM_ALERT, async (event) => {
            await this.handleSystemAlert(event);
        });
    }

    /**
     * 触发事件
     */
    async triggerEvent(eventType, data, options = {}) {
        try {
            const event = {
                id: this.generateEventId(),
                type: eventType,
                timestamp: new Date().toISOString(),
                data,
                metadata: {
                    source: options.source || 'system',
                    priority: options.priority || 'normal',
                    retry_count: 0,
                    ...options.metadata
                }
            };

            // 添加到历史记录
            this.addToHistory(event);

            // 发送事件到所有注册的处理器
            this.emit(eventType, event);

            // 处理通知
            await this.processNotifications(event);

            console.log(`事件触发: ${eventType}`, { eventId: event.id });
            return event;

        } catch (error) {
            console.error(`触发事件失败 ${eventType}:`, error);
            this.emit('event_error', { eventType, error: error.message, data });
            throw error;
        }
    }

    /**
     * 处理支付更新事件
     */
    async handlePaymentUpdate(event) {
        const { data } = event;
        const { paymentId, oldStatus, newStatus } = data;

        // 记录状态变更
        await this.logStatusChange(paymentId, oldStatus, newStatus);

        // 检查是否需要特殊处理
        if (newStatus === 'failed') {
            await this.triggerEvent(this.eventTypes.PAYMENT_FAILED, {
                paymentId,
                reason: data.reason || 'Unknown error',
                details: data
            });
        }

        if (newStatus === 'completed') {
            await this.triggerEvent(this.eventTypes.PAYMENT_COMPLETED, {
                paymentId,
                completedAt: new Date().toISOString(),
                details: data
            });
        }

        // 发送状态变更通知
        await this.sendStatusChangeNotification(paymentId, oldStatus, newStatus);
    }

    /**
     * 处理区块链确认事件
     */
    async handleBlockchainConfirmation(event) {
        const { data } = event;
        const { paymentId, confirmations, required } = data;

        // 检查确认数是否足够
        if (confirmations >= required) {
            await this.triggerEvent(this.eventTypes.PAYMENT_CONFIRMED, {
                paymentId,
                confirmations,
                confirmedAt: new Date().toISOString()
            });
        }

        // 更新确认进度通知
        await this.sendConfirmationProgressNotification(paymentId, confirmations, required);
    }

    /**
     * 处理系统告警事件
     */
    async handleSystemAlert(event) {
        const { data } = event;
        const { alertType, message, severity } = data;

        // 根据严重程度决定通知方式
        const channels = this.getNotificationChannelsForSeverity(severity);
        
        for (const channelName of channels) {
            await this.sendToChannel(channelName, {
                type: 'system_alert',
                alertType,
                message,
                severity,
                timestamp: event.timestamp
            });
        }
    }

    /**
     * 处理通知
     */
    async processNotifications(event) {
        const channels = this.getNotificationChannelsForEvent(event);
        
        for (const channelName of channels) {
            try {
                await this.sendToChannel(channelName, event);
            } catch (error) {
                console.error(`发送通知到渠道 ${channelName} 失败:`, error);
                this.addToRetryQueue(channelName, event, error);
            }
        }
    }

    /**
     * 发送到指定渠道
     */
    async sendToChannel(channelName, event) {
        const channel = this.notificationChannels.get(channelName);
        if (!channel || !channel.enabled) {
            return;
        }

        switch (channel.type) {
            case 'webhook':
                await this.sendWebhook(channel, event);
                break;
            case 'email':
                await this.sendEmail(channel, event);
                break;
            case 'log':
                this.logEvent(channel, event);
                break;
            case 'database':
                await this.saveToDatabase(channel, event);
                break;
            default:
                console.warn(`未知的通知渠道类型: ${channel.type}`);
        }
    }

    /**
     * 发送Webhook通知
     */
    async sendWebhook(channel, event) {
        const axios = require('axios');
        const payload = {
            event_id: event.id,
            event_type: event.type,
            timestamp: event.timestamp,
            data: event.data,
            metadata: event.metadata
        };

        const response = await axios.post(channel.url, payload, {
            timeout: 10000,
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'PaymentEventSystem/1.0',
                'X-Event-ID': event.id
            }
        });

        // 记录发送成功
        await this.triggerEvent(this.eventTypes.WEBHOOK_DELIVERY, {
            eventId: event.id,
            channel: channelName,
            status: 'success',
            responseStatus: response.status
        });

        return response.data;
    }

    /**
     * 发送邮件通知
     */
    async sendEmail(channel, event) {
        // 邮件发送实现
        console.log(`发送邮件通知: ${event.type} (${event.id})`);
        
        // 这里可以集成真实的邮件服务，如 nodemailer
        // const nodemailer = require('nodemailer');
        // const transporter = nodemailer.createTransporter(channel.config);
        // await transporter.sendMail(mailOptions);
    }

    /**
     * 记录事件日志
     */
    logEvent(channel, event) {
        const logLevel = channel.level || 'info';
        const logMessage = `[${event.timestamp}] ${event.type}: ${JSON.stringify(event.data)}`;
        
        switch (logLevel) {
            case 'error':
                console.error(logMessage);
                break;
            case 'warn':
                console.warn(logMessage);
                break;
            case 'debug':
                console.debug(logMessage);
                break;
            default:
                console.log(logMessage);
        }
    }

    /**
     * 保存到数据库
     */
    async saveToDatabase(channel, event) {
        // 数据库保存实现
        this.emit('database_save', event);
    }

    /**
     * 获取事件的通知渠道
     */
    getNotificationChannelsForEvent(event) {
        const channels = [];

        // 根据事件类型确定渠道
        switch (event.type) {
            case this.eventTypes.PAYMENT_UPDATED:
            case this.eventTypes.PAYMENT_COMPLETED:
            case this.eventTypes.PAYMENT_FAILED:
                channels.push('webhook', 'log', 'database');
                if (this.config.notifications.email_enabled) {
                    channels.push('email');
                }
                break;
            case this.eventTypes.BLOCKCHAIN_CONFIRMATION:
                channels.push('log', 'database');
                break;
            case this.eventTypes.SYSTEM_ALERT:
                channels.push('webhook', 'email', 'log', 'database');
                break;
            default:
                channels.push('log', 'database');
        }

        return channels;
    }

    /**
     * 根据严重程度获取通知渠道
     */
    getNotificationChannelsForSeverity(severity) {
        const channels = ['log', 'database'];

        switch (severity) {
            case 'critical':
                channels.push('webhook', 'email');
                break;
            case 'high':
                channels.push('webhook');
                break;
            case 'medium':
                channels.push('log');
                break;
            case 'low':
                channels.push('log');
                break;
        }

        return channels;
    }

    /**
     * 发送状态变更通知
     */
    async sendStatusChangeNotification(paymentId, oldStatus, newStatus) {
        await this.triggerEvent('status_change_notification', {
            paymentId,
            oldStatus,
            newStatus,
            changedAt: new Date().toISOString()
        }, {
            priority: 'high'
        });
    }

    /**
     * 发送确认进度通知
     */
    async sendConfirmationProgressNotification(paymentId, confirmations, required) {
        await this.triggerEvent('confirmation_progress', {
            paymentId,
            confirmations,
            required,
            progress: Math.round((confirmations / required) * 100)
        });
    }

    /**
     * 记录状态变更
     */
    async logStatusChange(paymentId, oldStatus, newStatus) {
        const logEntry = {
            paymentId,
            oldStatus,
            newStatus,
            timestamp: new Date().toISOString(),
            changeId: this.generateChangeId()
        };

        this.emit('status_change_logged', logEntry);
    }

    /**
     * 添加到重试队列
     */
    addToRetryQueue(channelName, event, error) {
        this.retryQueue.push({
            channelName,
            event,
            error: error.message,
            retryCount: 0,
            nextRetryTime: new Date(Date.now() + 5000) // 5秒后重试
        });
    }

    /**
     * 启动事件处理器
     */
    startEventProcessor() {
        setInterval(() => {
            this.processEventQueue();
        }, 1000);
    }

    /**
     * 启动重试处理器
     */
    startRetryProcessor() {
        setInterval(() => {
            this.processRetryQueue();
        }, 5000);
    }

    /**
     * 处理事件队列
     */
    async processEventQueue() {
        if (this.isProcessing) return;
        
        this.isProcessing = true;
        try {
            // 处理待处理的事件
            const pendingEvents = this.getPendingEvents();
            for (const event of pendingEvents) {
                await this.processEvent(event);
            }
        } catch (error) {
            console.error('处理事件队列失败:', error);
        } finally {
            this.isProcessing = false;
        }
    }

    /**
     * 处理重试队列
     */
    async processRetryQueue() {
        const now = new Date();
        const readyRetries = this.retryQueue.filter(item => 
            item.nextRetryTime <= now && item.retryCount < 3
        );

        for (const retryItem of readyRetries) {
            try {
                await this.sendToChannel(retryItem.channelName, retryItem.event);
                // 移除成功的重试项
                this.retryQueue = this.retryQueue.filter(item => item !== retryItem);
            } catch (error) {
                retryItem.retryCount++;
                retryItem.nextRetryTime = new Date(Date.now() + retryItem.retryCount * 10000);
                
                if (retryItem.retryCount >= 3) {
                    console.error(`重试失败，已达最大次数: ${retryItem.channelName}`);
                    this.retryQueue = this.retryQueue.filter(item => item !== retryItem);
                }
            }
        }
    }

    /**
     * 添加到历史记录
     */
    addToHistory(event) {
        this.eventHistory.push(event);
        
        // 限制历史记录大小
        if (this.eventHistory.length > this.maxHistorySize) {
            this.eventHistory.shift();
        }
    }

    /**
     * 获取事件历史
     */
    getEventHistory(limit = 100, offset = 0) {
        return this.eventHistory.slice(offset, offset + limit);
    }

    /**
     * 获取事件统计
     */
    getEventStatistics() {
        const stats = {
            total_events: this.eventHistory.length,
            by_type: {},
            by_hour: {},
            recent_events: this.eventHistory.slice(-10)
        };

        // 按类型统计
        this.eventHistory.forEach(event => {
            stats.by_type[event.type] = (stats.by_type[event.type] || 0) + 1;
            
            // 按小时统计
            const hour = new Date(event.timestamp).getHours();
            stats.by_hour[hour] = (stats.by_hour[hour] || 0) + 1;
        });

        return stats;
    }

    /**
     * 生成事件ID
     */
    generateEventId() {
        return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * 生成变更ID
     */
    generateChangeId() {
        return `chg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * 清理过期数据
     */
    async cleanup(maxAgeHours = 24) {
        const cutoffTime = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);
        
        this.eventHistory = this.eventHistory.filter(event => 
            new Date(event.timestamp) > cutoffTime
        );

        console.log(`清理完成，保留 ${this.eventHistory.length} 个事件`);
    }

    /**
     * 关闭事件系统
     */
    async close() {
        try {
            // 处理剩余的重试队列
            await this.processRetryQueue();
            
            // 清理定时器
            // (如果有的话)
            
            console.log('支付事件系统已关闭');
        } catch (error) {
            console.error('关闭事件系统失败:', error);
        }
    }
}

module.exports = PaymentEventSystem;
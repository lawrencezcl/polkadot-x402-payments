const EventEmitter = require('events');
const WebSocket = require('ws');
const axios = require('axios');

class PaymentStatusTracker extends EventEmitter {
    constructor(config) {
        super();
        this.config = config;
        this.activePayments = new Map();
        this.eventQueue = [];
        this.websocket = null;
        this.isConnected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 10;
        
        this.initializeEventBuffer();
        this.startCleanupTimer();
    }

    /**
     * 初始化事件缓冲区
     */
    initializeEventBuffer() {
        this.eventBuffer = [];
        this.eventBufferSize = this.config.tracking.event_buffer_size || 1000;
        
        // 定期处理事件缓冲区
        setInterval(() => {
            this.processEventBuffer();
        }, 1000);
    }

    /**
     * 开始追踪支付
     */
    async startTracking(paymentId, initialData = {}) {
        try {
            const paymentData = {
                id: paymentId,
                status: 'pending',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                confirmations: 0,
                required_confirmations: this.config.testnet.confirmation_blocks || 3,
                blockchain_tx: null,
                metadata: initialData,
                history: []
            };

            this.activePayments.set(paymentId, paymentData);
            
            // 添加到历史记录
            this.addToHistory(paymentId, 'tracking_started', paymentData);
            
            // 发送事件
            this.emit('payment_tracking_started', paymentData);
            
            // 如果配置了实时连接，发送到区块链网络
            if (this.config.tracking.real_time_enabled) {
                await this.subscribeToBlockchain(paymentId);
            }

            console.log(`开始追踪支付: ${paymentId}`);
            return paymentData;
        } catch (error) {
            console.error(`追踪支付失败 ${paymentId}:`, error);
            this.emit('tracking_error', { paymentId, error: error.message });
            throw error;
        }
    }

    /**
     * 更新支付状态
     */
    async updatePaymentStatus(paymentId, status, additionalData = {}) {
        try {
            const payment = this.activePayments.get(paymentId);
            if (!payment) {
                throw new Error(`支付不存在: ${paymentId}`);
            }

            const oldStatus = payment.status;
            const updateData = {
                status,
                updated_at: new Date().toISOString(),
                ...additionalData
            };

            // 更新支付数据
            Object.assign(payment, updateData);
            
            // 添加到历史记录
            this.addToHistory(paymentId, 'status_changed', {
                from: oldStatus,
                to: status,
                data: additionalData
            });

            // 添加到事件缓冲区
            this.addToEventBuffer({
                type: 'status_update',
                paymentId,
                oldStatus,
                newStatus: status,
                timestamp: new Date().toISOString(),
                data: additionalData
            });

            // 发送实时事件
            this.emit('payment_status_updated', {
                paymentId,
                oldStatus,
                newStatus: status,
                data: payment
            });

            // 如果状态完成，清理追踪
            if (['completed', 'failed', 'cancelled'].includes(status)) {
                await this.stopTracking(paymentId);
            }

            console.log(`支付状态更新 ${paymentId}: ${oldStatus} -> ${status}`);
            return payment;
        } catch (error) {
            console.error(`更新支付状态失败 ${paymentId}:`, error);
            this.emit('status_update_error', { paymentId, error: error.message });
            throw error;
        }
    }

    /**
     * 添加确认数
     */
    async addConfirmation(paymentId, confirmations) {
        try {
            const payment = this.activePayments.get(paymentId);
            if (!payment) {
                throw new Error(`支付不存在: ${paymentId}`);
            }

            payment.confirmations = confirmations;
            payment.updated_at = new Date().toISOString();

            // 检查是否达到所需确认数
            if (confirmations >= payment.required_confirmations && payment.status === 'pending') {
                await this.updatePaymentStatus(paymentId, 'confirmed');
            }

            // 添加到历史记录
            this.addToHistory(paymentId, 'confirmation_added', {
                confirmations,
                required: payment.required_confirmations
            });

            this.emit('confirmation_added', { paymentId, confirmations });
            
            return payment;
        } catch (error) {
            console.error(`添加确认失败 ${paymentId}:`, error);
            throw error;
        }
    }

    /**
     * 订阅区块链网络
     */
    async subscribeToBlockchain(paymentId) {
        try {
            if (!this.config.testnet.blockchain_rpc) {
                console.warn('未配置区块链RPC端点');
                return;
            }

            // 模拟区块链订阅
            // 在实际实现中，这里会连接到真实的区块链网络
            console.log(`订阅区块链网络支付: ${paymentId}`);
            
            // 模拟定期检查
            this.blockchainCheckInterval = setInterval(async () => {
                await this.checkBlockchainStatus(paymentId);
            }, 30000); // 每30秒检查一次

        } catch (error) {
            console.error(`订阅区块链失败 ${paymentId}:`, error);
        }
    }

    /**
     * 检查区块链状态
     */
    async checkBlockchainStatus(paymentId) {
        try {
            const payment = this.activePayments.get(paymentId);
            if (!payment) return;

            // 模拟区块链状态检查
            // 在实际实现中，这里会调用真实的区块链API
            const mockConfirmations = Math.floor(Math.random() * 10);
            
            if (mockConfirmations > payment.confirmations) {
                await this.addConfirmation(paymentId, mockConfirmations);
            }

            // 模拟交易状态
            if (payment.status === 'pending' && Math.random() > 0.8) {
                await this.updatePaymentStatus(paymentId, 'confirmed', {
                    blockchain_tx: `tx_${paymentId}_${Date.now()}`
                });
            }

        } catch (error) {
            console.error(`检查区块链状态失败 ${paymentId}:`, error);
        }
    }

    /**
     * 停止追踪
     */
    async stopTracking(paymentId) {
        try {
            const payment = this.activePayments.get(paymentId);
            if (!payment) return;

            // 清理区块链检查定时器
            if (this.blockchainCheckInterval) {
                clearInterval(this.blockchainCheckInterval);
            }

            // 移动到历史记录
            this.addToHistory(paymentId, 'tracking_stopped', payment);
            
            // 从活动追踪中移除
            this.activePayments.delete(paymentId);

            this.emit('payment_tracking_stopped', { paymentId, finalStatus: payment.status });
            
            console.log(`停止追踪支付: ${paymentId}`);
        } catch (error) {
            console.error(`停止追踪失败 ${paymentId}:`, error);
        }
    }

    /**
     * 添加到历史记录
     */
    addToHistory(paymentId, event, data) {
        if (!this.history) {
            this.history = new Map();
        }

        if (!this.history.has(paymentId)) {
            this.history.set(paymentId, []);
        }

        this.history.get(paymentId).push({
            event,
            timestamp: new Date().toISOString(),
            data
        });

        // 限制历史记录大小
        const history = this.history.get(paymentId);
        if (history.length > 100) {
            history.shift();
        }
    }

    /**
     * 添加到事件缓冲区
     */
    addToEventBuffer(event) {
        this.eventBuffer.push(event);
        
        // 限制缓冲区大小
        if (this.eventBuffer.length > this.eventBufferSize) {
            this.eventBuffer.shift();
        }
    }

    /**
     * 处理事件缓冲区
     */
    processEventBuffer() {
        if (this.eventBuffer.length === 0) return;

        const events = this.eventBuffer.splice(0, this.eventBuffer.length);
        
        events.forEach(event => {
            // 发送通知
            this.sendNotifications(event);
            
            // 记录到数据库
            this.persistEvent(event);
        });
    }

    /**
     * 发送通知
     */
    async sendNotifications(event) {
        try {
            if (this.config.notifications.webhook_enabled && this.config.notifications.webhook_url) {
                await this.sendWebhookNotification(event);
            }

            if (this.config.notifications.email_enabled) {
                await this.sendEmailNotification(event);
            }

        } catch (error) {
            console.error('发送通知失败:', error);
        }
    }

    /**
     * 发送Webhook通知
     */
    async sendWebhookNotification(event) {
        try {
            const payload = {
                event_type: event.type,
                payment_id: event.paymentId,
                timestamp: event.timestamp,
                data: event.data
            };

            await axios.post(this.config.notifications.webhook_url, payload, {
                timeout: 5000,
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'PaymentTracker/1.0'
                }
            });

        } catch (error) {
            console.error('Webhook通知失败:', error);
            throw error;
        }
    }

    /**
     * 发送邮件通知
     */
    async sendEmailNotification(event) {
        // 邮件通知实现
        console.log(`发送邮件通知: ${event.type} for payment ${event.paymentId}`);
    }

    /**
     * 持久化事件
     */
    persistEvent(event) {
        // 事件持久化到数据库
        this.emit('event_persisted', event);
    }

    /**
     * 启动清理定时器
     */
    startCleanupTimer() {
        const cleanupInterval = this.config.tracking.cleanup_interval || 86400; // 24小时
        
        setInterval(() => {
            this.performCleanup();
        }, cleanupInterval * 1000);
    }

    /**
     * 执行清理
     */
    performCleanup() {
        try {
            const maxHistoryDays = this.config.tracking.max_history_days || 30;
            const cutoffDate = new Date(Date.now() - maxHistoryDays * 24 * 60 * 60 * 1000);

            // 清理过期的历史记录
            if (this.history) {
                for (const [paymentId, history] of this.history.entries()) {
                    const recentHistory = history.filter(h => 
                        new Date(h.timestamp) > cutoffDate
                    );
                    
                    if (recentHistory.length === 0) {
                        this.history.delete(paymentId);
                    } else {
                        this.history.set(paymentId, recentHistory);
                    }
                }
            }

            console.log('清理过期数据完成');
        } catch (error) {
            console.error('清理数据失败:', error);
        }
    }

    /**
     * 获取支付状态
     */
    getPaymentStatus(paymentId) {
        return this.activePayments.get(paymentId) || this.history?.get(paymentId)?.slice(-1)[0];
    }

    /**
     * 获取所有活动支付
     */
    getActivePayments() {
        return Array.from(this.activePayments.values());
    }

    /**
     * 获取支付历史
     */
    getPaymentHistory(paymentId) {
        return this.history?.get(paymentId) || [];
    }

    /**
     * 获取统计信息
     */
    getStatistics() {
        const activePayments = this.getActivePayments();
        const stats = {
            total_active: activePayments.length,
            by_status: {},
            total_history: 0,
            recent_events: this.eventBuffer.length
        };

        // 按状态统计
        activePayments.forEach(payment => {
            stats.by_status[payment.status] = (stats.by_status[payment.status] || 0) + 1;
        });

        // 历史记录总数
        if (this.history) {
            stats.total_history = Array.from(this.history.values())
                .reduce((total, history) => total + history.length, 0);
        }

        return stats;
    }

    /**
     * 关闭追踪器
     */
    async close() {
        try {
            // 停止所有活动追踪
            for (const paymentId of this.activePayments.keys()) {
                await this.stopTracking(paymentId);
            }

            // 清理定时器
            if (this.blockchainCheckInterval) {
                clearInterval(this.blockchainCheckInterval);
            }

            // 关闭WebSocket连接
            if (this.websocket) {
                this.websocket.close();
            }

            console.log('支付状态追踪器已关闭');
        } catch (error) {
            console.error('关闭追踪器失败:', error);
        }
    }
}

module.exports = PaymentStatusTracker;
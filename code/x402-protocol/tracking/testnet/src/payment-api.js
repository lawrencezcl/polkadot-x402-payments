const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const morgan = require('morgan');

class PaymentAPI {
    constructor(config, tracker, eventSystem, storage) {
        this.config = config;
        this.tracker = tracker;
        this.eventSystem = eventSystem;
        this.storage = storage;
        this.app = express();
        this.server = null;
        
        this.initializeMiddleware();
        this.initializeRoutes();
        this.initializeErrorHandling();
    }

    /**
     * 初始化中间件
     */
    initializeMiddleware() {
        // 安全中间件
        this.app.use(helmet());
        
        // CORS配置
        if (this.config.api.cors_enabled) {
            this.app.use(cors({
                origin: ['http://localhost:3000', 'http://localhost:8080'],
                credentials: true
            }));
        }

        // 请求解析
        this.app.use(express.json({ limit: '10mb' }));
        this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

        // 日志记录
        this.app.use(morgan('combined'));

        // 速率限制
        const limiter = rateLimit({
            windowMs: 60 * 1000, // 1分钟
            max: this.config.api.rate_limit?.requests_per_minute || 100,
            message: {
                error: 'Too many requests',
                message: '请求过于频繁，请稍后再试'
            }
        });
        this.app.use('/api/', limiter);

        // 请求日志中间件
        this.app.use((req, res, next) => {
            req.startTime = Date.now();
            console.log(`${req.method} ${req.path} - ${req.ip}`);
            next();
        });
    }

    /**
     * 初始化路由
     */
    initializeRoutes() {
        // 健康检查
        this.app.get('/health', this.handleHealthCheck.bind(this));
        
        // API版本信息
        this.app.get('/api/version', this.handleVersion.bind(this));

        // 支付相关路由
        this.initializePaymentRoutes();
        
        // 统计相关路由
        this.initializeStatisticsRoutes();
        
        // 事件相关路由
        this.initializeEventRoutes();
        
        // 监控相关路由
        this.initializeMonitoringRoutes();
    }

    /**
     * 初始化支付路由
     */
    initializePaymentRoutes() {
        const router = express.Router();

        // 创建支付追踪
        router.post('/payments', this.createPaymentTracking.bind(this));
        
        // 获取支付状态
        router.get('/payments/:paymentId', this.getPaymentStatus.bind(this));
        
        // 获取支付列表
        router.get('/payments', this.getPaymentList.bind(this));
        
        // 更新支付状态
        router.patch('/payments/:paymentId/status', this.updatePaymentStatus.bind(this));
        
        // 获取支付历史
        router.get('/payments/:paymentId/history', this.getPaymentHistory.bind(this));
        
        // 停止支付追踪
        router.delete('/payments/:paymentId', this.stopPaymentTracking.bind(this));

        this.app.use('/api', router);
    }

    /**
     * 初始化统计路由
     */
    initializeStatisticsRoutes() {
        const router = express.Router();

        // 获取总体统计
        router.get('/statistics', this.getOverallStatistics.bind(this));
        
        // 获取支付统计
        router.get('/statistics/payments', this.getPaymentStatistics.bind(this));
        
        // 获取事件统计
        router.get('/statistics/events', this.getEventStatistics.bind(this));
        
        // 获取时间范围统计
        router.get('/statistics/range', this.getRangeStatistics.bind(this));

        this.app.use('/api', router);
    }

    /**
     * 初始化事件路由
     */
    initializeEventRoutes() {
        const router = express.Router();

        // 获取事件列表
        router.get('/events', this.getEvents.bind(this));
        
        // 获取事件详情
        router.get('/events/:eventId', this.getEventDetails.bind(this));
        
        // 手动触发事件
        router.post('/events/trigger', this.triggerEvent.bind(this));

        this.app.use('/api', router);
    }

    /**
     * 初始化监控路由
     */
    initializeMonitoringRoutes() {
        const router = express.Router();

        // 获取系统状态
        router.get('/monitor/status', this.getSystemStatus.bind(this));
        
        // 获取性能指标
        router.get('/monitor/metrics', this.getPerformanceMetrics.bind(this));
        
        // 获取数据库统计
        router.get('/monitor/database', this.getDatabaseStats.bind(this));

        this.app.use('/api', router);
    }

    /**
     * 创建支付追踪
     */
    async createPaymentTracking(req, res) {
        try {
            const { paymentId, amount, currency, metadata } = req.body;

            if (!paymentId) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'paymentId is required'
                });
            }

            const paymentData = await this.tracker.startTracking(paymentId, {
                amount,
                currency,
                metadata
            });

            // 保存到数据库
            await this.storage.savePayment(paymentData);

            res.status(201).json({
                success: true,
                data: paymentData,
                message: '支付追踪创建成功'
            });

        } catch (error) {
            console.error('创建支付追踪失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '创建支付追踪失败',
                details: error.message
            });
        }
    }

    /**
     * 获取支付状态
     */
    async getPaymentStatus(req, res) {
        try {
            const { paymentId } = req.params;

            const payment = await this.storage.getPayment(paymentId);
            
            if (!payment) {
                return res.status(404).json({
                    error: 'Not Found',
                    message: '支付不存在'
                });
            }

            // 获取实时状态
            const realTimeStatus = this.tracker.getPaymentStatus(paymentId);
            
            // 合并数据
            const statusData = {
                ...payment,
                real_time: realTimeStatus
            };

            res.json({
                success: true,
                data: statusData
            });

        } catch (error) {
            console.error('获取支付状态失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取支付状态失败',
                details: error.message
            });
        }
    }

    /**
     * 获取支付列表
     */
    async getPaymentList(req, res) {
        try {
            const { 
                status, 
                limit = 20, 
                offset = 0,
                created_after,
                created_before 
            } = req.query;

            const filters = {};
            if (status) filters.status = status;
            if (created_after) filters.created_after = created_after;
            if (created_before) filters.created_before = created_before;

            const payments = await this.storage.getPayments(filters, parseInt(limit), parseInt(offset));

            res.json({
                success: true,
                data: payments,
                pagination: {
                    limit: parseInt(limit),
                    offset: parseInt(offset),
                    total: payments.length
                }
            });

        } catch (error) {
            console.error('获取支付列表失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取支付列表失败',
                details: error.message
            });
        }
    }

    /**
     * 更新支付状态
     */
    async updatePaymentStatus(req, res) {
        try {
            const { paymentId } = req.params;
            const { status, metadata } = req.body;

            if (!status) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'status is required'
                });
            }

            const validStatuses = ['pending', 'confirmed', 'completed', 'failed', 'cancelled'];
            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'Invalid status',
                    validStatuses
                });
            }

            const updatedPayment = await this.tracker.updatePaymentStatus(paymentId, status, metadata);
            
            // 保存到数据库
            await this.storage.savePayment(updatedPayment);

            // 触发事件
            await this.eventSystem.triggerEvent('payment_status_updated', {
                paymentId,
                oldStatus: updatedPayment.status,
                newStatus: status,
                metadata
            });

            res.json({
                success: true,
                data: updatedPayment,
                message: '支付状态更新成功'
            });

        } catch (error) {
            console.error('更新支付状态失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '更新支付状态失败',
                details: error.message
            });
        }
    }

    /**
     * 获取支付历史
     */
    async getPaymentHistory(req, res) {
        try {
            const { paymentId } = req.params;
            const { limit = 50 } = req.query;

            // 从数据库获取历史
            const dbHistory = await this.storage.getPaymentHistory(paymentId, parseInt(limit));
            
            // 从追踪器获取实时历史
            const realTimeHistory = this.tracker.getPaymentHistory(paymentId);

            // 合并历史记录
            const mergedHistory = [
                ...dbHistory.map(h => ({ ...h, source: 'database' })),
                ...realTimeHistory.map(h => ({ ...h, source: 'realtime' }))
            ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

            res.json({
                success: true,
                data: mergedHistory.slice(0, parseInt(limit))
            });

        } catch (error) {
            console.error('获取支付历史失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取支付历史失败',
                details: error.message
            });
        }
    }

    /**
     * 停止支付追踪
     */
    async stopPaymentTracking(req, res) {
        try {
            const { paymentId } = req.params;

            await this.tracker.stopTracking(paymentId);

            res.json({
                success: true,
                message: '支付追踪已停止'
            });

        } catch (error) {
            console.error('停止支付追踪失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '停止支付追踪失败',
                details: error.message
            });
        }
    }

    /**
     * 获取总体统计
     */
    async getOverallStatistics(req, res) {
        try {
            const trackerStats = this.tracker.getStatistics();
            const eventStats = this.eventSystem.getEventStatistics();
            const dbStats = await this.storage.getDatabaseStats();

            const overallStats = {
                tracking: trackerStats,
                events: eventStats,
                database: dbStats,
                system: {
                    uptime: process.uptime(),
                    memory: process.memoryUsage(),
                    timestamp: new Date().toISOString()
                }
            };

            res.json({
                success: true,
                data: overallStats
            });

        } catch (error) {
            console.error('获取总体统计失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取统计失败',
                details: error.message
            });
        }
    }

    /**
     * 获取支付统计
     */
    async getPaymentStatistics(req, res) {
        try {
            const { period = '24h' } = req.query;
            
            // 计算时间范围
            const now = new Date();
            let startTime;
            
            switch (period) {
                case '1h':
                    startTime = new Date(now.getTime() - 60 * 60 * 1000);
                    break;
                case '24h':
                    startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
                    break;
                case '7d':
                    startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                    break;
                case '30d':
                    startTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                    break;
                default:
                    startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
            }

            const activePayments = this.tracker.getActivePayments();
            const recentPayments = activePayments.filter(p => 
                new Date(p.created_at) > startTime
            );

            const stats = {
                period,
                total_payments: activePayments.length,
                recent_payments: recentPayments.length,
                by_status: {},
                average_confirmations: 0,
                success_rate: 0
            };

            // 按状态统计
            activePayments.forEach(payment => {
                stats.by_status[payment.status] = (stats.by_status[payment.status] || 0) + 1;
            });

            // 计算平均确认数
            const confirmedPayments = activePayments.filter(p => p.confirmations > 0);
            if (confirmedPayments.length > 0) {
                stats.average_confirmations = confirmedPayments.reduce((sum, p) => 
                    sum + p.confirmations, 0) / confirmedPayments.length;
            }

            // 计算成功率
            const completedPayments = activePayments.filter(p => p.status === 'completed');
            const failedPayments = activePayments.filter(p => p.status === 'failed');
            const totalCompleted = completedPayments.length + failedPayments.length;
            
            if (totalCompleted > 0) {
                stats.success_rate = completedPayments.length / totalCompleted;
            }

            res.json({
                success: true,
                data: stats
            });

        } catch (error) {
            console.error('获取支付统计失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取支付统计失败',
                details: error.message
            });
        }
    }

    /**
     * 获取事件统计
     */
    async getEventStatistics(req, res) {
        try {
            const eventStats = this.eventSystem.getEventStatistics();
            
            res.json({
                success: true,
                data: eventStats
            });

        } catch (error) {
            console.error('获取事件统计失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取事件统计失败',
                details: error.message
            });
        }
    }

    /**
     * 获取时间范围统计
     */
    async getRangeStatistics(req, res) {
        try {
            const { start, end, metrics } = req.query;
            
            if (!start || !end) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'start and end parameters are required'
                });
            }

            const metricList = metrics ? metrics.split(',') : ['payments_count', 'events_count'];
            const stats = {};

            for (const metric of metricList) {
                stats[metric] = await this.storage.getStatistics(metric, start, end);
            }

            res.json({
                success: true,
                data: stats
            });

        } catch (error) {
            console.error('获取范围统计失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取范围统计失败',
                details: error.message
            });
        }
    }

    /**
     * 获取事件列表
     */
    async getEvents(req, res) {
        try {
            const { type, limit = 50, processed } = req.query;
            
            const filters = {};
            if (type) filters.type = type;
            if (processed !== undefined) filters.processed = processed === 'true';

            const events = await this.storage.getEvents(filters, parseInt(limit));

            res.json({
                success: true,
                data: events
            });

        } catch (error) {
            console.error('获取事件列表失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取事件列表失败',
                details: error.message
            });
        }
    }

    /**
     * 获取事件详情
     */
    async getEventDetails(req, res) {
        try {
            const { eventId } = req.params;
            
            const events = await this.storage.getEvents({ id: eventId }, 1);
            
            if (events.length === 0) {
                return res.status(404).json({
                    error: 'Not Found',
                    message: '事件不存在'
                });
            }

            res.json({
                success: true,
                data: events[0]
            });

        } catch (error) {
            console.error('获取事件详情失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取事件详情失败',
                details: error.message
            });
        }
    }

    /**
     * 手动触发事件
     */
    async triggerEvent(req, res) {
        try {
            const { type, data } = req.body;
            
            if (!type) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'type is required'
                });
            }

            const event = await this.eventSystem.triggerEvent(type, data);
            
            // 保存到数据库
            await this.storage.saveEvent(event);

            res.status(201).json({
                success: true,
                data: event,
                message: '事件触发成功'
            });

        } catch (error) {
            console.error('触发事件失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '触发事件失败',
                details: error.message
            });
        }
    }

    /**
     * 获取系统状态
     */
    async getSystemStatus(req, res) {
        try {
            const status = {
                status: 'healthy',
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                cpu: process.cpuUsage(),
                components: {
                    tracker: 'healthy',
                    eventSystem: 'healthy',
                    storage: 'healthy',
                    api: 'healthy'
                },
                alerts: []
            };

            // 检查内存使用
            const memUsage = process.memoryUsage();
            if (memUsage.heapUsed / memUsage.heapTotal > 0.9) {
                status.alerts.push({
                    type: 'memory',
                    message: '内存使用率过高',
                    severity: 'warning'
                });
            }

            // 检查追踪器状态
            const activePayments = this.tracker.getActivePayments();
            if (activePayments.length > 1000) {
                status.alerts.push({
                    type: 'load',
                    message: '活动支付数量过多',
                    severity: 'warning'
                });
            }

            res.json({
                success: true,
                data: status
            });

        } catch (error) {
            console.error('获取系统状态失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取系统状态失败',
                details: error.message
            });
        }
    }

    /**
     * 获取性能指标
     */
    async getPerformanceMetrics(req, res) {
        try {
            const metrics = {
                timestamp: new Date().toISOString(),
                performance: {
                    response_time_avg: 0,
                    requests_per_minute: 0,
                    error_rate: 0
                },
                system: {
                    cpu_usage: process.cpuUsage(),
                    memory_usage: process.memoryUsage(),
                    uptime: process.uptime()
                },
                business: {
                    active_payments: this.tracker.getActivePayments().length,
                    events_per_minute: this.eventSystem.getEventStatistics().total_events,
                    database_connections: 1
                }
            };

            res.json({
                success: true,
                data: metrics
            });

        } catch (error) {
            console.error('获取性能指标失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取性能指标失败',
                details: error.message
            });
        }
    }

    /**
     * 获取数据库统计
     */
    async getDatabaseStats(req, res) {
        try {
            const stats = await this.storage.getDatabaseStats();
            
            res.json({
                success: true,
                data: stats
            });

        } catch (error) {
            console.error('获取数据库统计失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取数据库统计失败',
                details: error.message
            });
        }
    }

    /**
     * 健康检查
     */
    async handleHealthCheck(req, res) {
        const health = {
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            version: '1.0.0'
        };

        res.json(health);
    }

    /**
     * 版本信息
     */
    handleVersion(req, res) {
        res.json({
            version: '1.0.0',
            name: 'Payment Status Tracker API',
            description: 'X402 Protocol Payment Status Tracking System',
            timestamp: new Date().toISOString()
        });
    }

    /**
     * 初始化错误处理
     */
    initializeErrorHandling() {
        // 404处理
        this.app.use('*', (req, res) => {
            res.status(404).json({
                error: 'Not Found',
                message: '接口不存在',
                path: req.originalUrl
            });
        });

        // 全局错误处理
        this.app.use((error, req, res, next) => {
            console.error('API错误:', error);
            
            res.status(error.status || 500).json({
                error: 'Internal Server Error',
                message: error.message || '服务器内部错误',
                timestamp: new Date().toISOString()
            });
        });
    }

    /**
     * 启动服务器
     */
    async start() {
        return new Promise((resolve, reject) => {
            try {
                const port = this.config.api.port || 3000;
                const host = this.config.api.host || '0.0.0.0';
                
                this.server = this.app.listen(port, host, () => {
                    console.log(`支付状态追踪API服务器启动: http://${host}:${port}`);
                    resolve(this.server);
                });

            } catch (error) {
                console.error('启动API服务器失败:', error);
                reject(error);
            }
        });
    }

    /**
     * 停止服务器
     */
    async stop() {
        return new Promise((resolve) => {
            if (this.server) {
                this.server.close(() => {
                    console.log('API服务器已停止');
                    resolve();
                });
            } else {
                resolve();
            }
        });
    }
}

module.exports = PaymentAPI;
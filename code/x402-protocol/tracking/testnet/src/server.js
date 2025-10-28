const fs = require('fs');
const path = require('path');

// 导入模块
const PaymentStatusTracker = require('./payment-status-tracker');
const PaymentEventSystem = require('./payment-event-system');
const PaymentStorage = require('./payment-storage');
const PaymentAPI = require('./payment-api');
const PaymentDashboard = require('./payment-dashboard');

class PaymentTrackingServer {
    constructor(configPath) {
        this.configPath = configPath;
        this.config = null;
        this.tracker = null;
        this.eventSystem = null;
        this.storage = null;
        this.api = null;
        this.dashboard = null;
        this.isRunning = false;
        
        this.loadConfiguration();
    }

    /**
     * 加载配置
     */
    loadConfiguration() {
        try {
            const configFile = this.configPath || path.join(__dirname, '../config/payment-tracker-config.json');
            
            if (!fs.existsSync(configFile)) {
                throw new Error(`配置文件不存在: ${configFile}`);
            }
            
            const configData = fs.readFileSync(configFile, 'utf8');
            this.config = JSON.parse(configData);
            
            console.log('配置加载成功');
        } catch (error) {
            console.error('加载配置失败:', error);
            throw error;
        }
    }

    /**
     * 初始化组件
     */
    async initialize() {
        try {
            console.log('初始化支付状态追踪系统...');
            
            // 初始化存储
            this.storage = new PaymentStorage(this.config);
            await this.waitForDatabase();
            
            // 初始化事件系统
            this.eventSystem = new PaymentEventSystem(this.config);
            
            // 初始化追踪器
            this.tracker = new PaymentStatusTracker(this.config);
            
            // 初始化API
            this.api = new PaymentAPI(this.config, this.tracker, this.eventSystem, this.storage);
            
            // 初始化仪表板
            this.dashboard = new PaymentDashboard(this.config, this.tracker, this.eventSystem, this.storage);
            
            // 设置组件间的事件连接
            this.setupEventConnections();
            
            console.log('组件初始化完成');
        } catch (error) {
            console.error('初始化失败:', error);
            throw error;
        }
    }

    /**
     * 等待数据库就绪
     */
    async waitForDatabase() {
        return new Promise((resolve) => {
            const checkInterval = setInterval(() => {
                if (this.storage.isInitialized) {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 100);
        });
    }

    /**
     * 设置事件连接
     */
    setupEventConnections() {
        // 追踪器事件 -> 事件系统
        this.tracker.on('payment_status_updated', async (data) => {
            await this.eventSystem.triggerEvent('payment_status_updated', data);
        });

        this.tracker.on('confirmation_added', async (data) => {
            await this.eventSystem.triggerEvent('blockchain_confirmation', data);
        });

        this.tracker.on('tracking_error', async (data) => {
            await this.eventSystem.triggerEvent('system_alert', {
                alertType: 'tracking_error',
                message: `支付追踪错误: ${data.error}`,
                severity: 'high',
                data
            });
        });

        // 事件系统事件 -> 存储
        this.eventSystem.on('event_persisted', async (event) => {
            await this.storage.saveEvent(event);
        });

        this.eventSystem.on('database_save', async (event) => {
            await this.storage.saveEvent(event);
        });

        // 通用错误处理
        this.tracker.on('error', (error) => {
            console.error('追踪器错误:', error);
        });

        this.eventSystem.on('error', (error) => {
            console.error('事件系统错误:', error);
        });
    }

    /**
     * 启动服务器
     */
    async start() {
        try {
            if (this.isRunning) {
                console.log('服务器已经在运行中');
                return;
            }

            console.log('启动支付状态追踪服务器...');
            
            // 启动API服务器
            await this.api.start();
            
            // 启动仪表板
            await this.dashboard.start();
            
            // 启动示例数据生成器（仅在测试环境中）
            if (this.config.testnet && this.config.testnet.network === 'testnet') {
                this.startSampleDataGenerator();
            }
            
            this.isRunning = true;
            
            console.log('✅ 支付状态追踪服务器启动成功!');
            console.log(`📊 监控仪表板: http://localhost:${this.config.monitoring?.metrics_port || 8080}`);
            console.log(`🔌 API服务: http://localhost:${this.config.api.port || 3000}`);
            console.log(`💾 数据存储: ${this.config.database.database}`);
            
            // 优雅关闭处理
            this.setupGracefulShutdown();
            
        } catch (error) {
            console.error('启动服务器失败:', error);
            throw error;
        }
    }

    /**
     * 启动示例数据生成器
     */
    startSampleDataGenerator() {
        console.log('启动示例数据生成器...');
        
        // 每30秒创建一个示例支付
        this.sampleInterval = setInterval(async () => {
            try {
                const paymentId = `sample_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
                const amount = Math.random() * 1000;
                
                await this.tracker.startTracking(paymentId, {
                    amount,
                    currency: 'USD',
                    metadata: { source: 'sample_generator' }
                });
                
                console.log(`创建示例支付: ${paymentId} ($${amount.toFixed(2)})`);
                
                // 模拟状态变化
                setTimeout(async () => {
                    await this.tracker.updatePaymentStatus(paymentId, 'confirmed', {
                        blockchain_tx: `tx_${paymentId}`
                    });
                }, 5000);
                
                setTimeout(async () => {
                    await this.tracker.updatePaymentStatus(paymentId, 'completed');
                }, 10000);
                
            } catch (error) {
                console.error('创建示例支付失败:', error);
            }
        }, 30000);
    }

    /**
     * 设置优雅关闭
     */
    setupGracefulShutdown() {
        const gracefulShutdown = async (signal) => {
            console.log(`\n收到 ${signal} 信号，开始优雅关闭...`);
            
            this.isRunning = false;
            
            try {
                // 停止示例数据生成器
                if (this.sampleInterval) {
                    clearInterval(this.sampleInterval);
                }
                
                // 关闭API服务器
                if (this.api) {
                    await this.api.stop();
                }
                
                // 关闭仪表板
                if (this.dashboard) {
                    await this.dashboard.stop();
                }
                
                // 关闭追踪器
                if (this.tracker) {
                    await this.tracker.close();
                }
                
                // 关闭事件系统
                if (this.eventSystem) {
                    await this.eventSystem.close();
                }
                
                // 关闭存储
                if (this.storage) {
                    await this.storage.close();
                }
                
                console.log('服务器已优雅关闭');
                process.exit(0);
                
            } catch (error) {
                console.error('关闭过程中发生错误:', error);
                process.exit(1);
            }
        };

        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));
        
        process.on('uncaughtException', (error) => {
            console.error('未捕获的异常:', error);
            gracefulShutdown('uncaughtException');
        });
        
        process.on('unhandledRejection', (reason, promise) => {
            console.error('未处理的Promise拒绝:', reason);
            gracefulShutdown('unhandledRejection');
        });
    }

    /**
     * 停止服务器
     */
    async stop() {
        try {
            if (!this.isRunning) {
                console.log('服务器已经停止');
                return;
            }

            console.log('停止支付状态追踪服务器...');
            
            this.isRunning = false;
            
            // 停止所有组件
            if (this.api) await this.api.stop();
            if (this.dashboard) await this.dashboard.stop();
            if (this.tracker) await this.tracker.close();
            if (this.eventSystem) await this.eventSystem.close();
            if (this.storage) await this.storage.close();
            
            console.log('服务器已停止');
            
        } catch (error) {
            console.error('停止服务器失败:', error);
            throw error;
        }
    }

    /**
     * 重启服务器
     */
    async restart() {
        console.log('重启服务器...');
        await this.stop();
        await this.start();
    }

    /**
     * 获取服务器状态
     */
    getStatus() {
        return {
            running: this.isRunning,
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            components: {
                tracker: this.tracker ? 'active' : 'inactive',
                eventSystem: this.eventSystem ? 'active' : 'inactive',
                storage: this.storage ? 'active' : 'inactive',
                api: this.api ? 'active' : 'inactive',
                dashboard: this.dashboard ? 'active' : 'inactive'
            },
            config: {
                network: this.config?.testnet?.network,
                apiPort: this.config?.api?.port,
                dashboardPort: this.config?.monitoring?.metrics_port
            }
        };
    }

    /**
     * 获取统计信息
     */
    async getStatistics() {
        try {
            const stats = {
                server: this.getStatus(),
                tracking: this.tracker?.getStatistics() || {},
                events: this.eventSystem?.getEventStatistics() || {},
                database: await this.storage?.getDatabaseStats() || {},
                timestamp: new Date().toISOString()
            };
            
            return stats;
        } catch (error) {
            console.error('获取统计信息失败:', error);
            throw error;
        }
    }

    /**
     * 执行健康检查
     */
    async healthCheck() {
        const health = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            checks: {}
        };

        try {
            // 检查数据库
            if (this.storage) {
                await this.storage.getDatabaseStats();
                health.checks.database = 'healthy';
            } else {
                health.checks.database = 'unhealthy';
                health.status = 'unhealthy';
            }
        } catch (error) {
            health.checks.database = 'unhealthy';
            health.status = 'unhealthy';
            health.error = error.message;
        }

        try {
            // 检查追踪器
            if (this.tracker) {
                this.tracker.getActivePayments();
                health.checks.tracker = 'healthy';
            } else {
                health.checks.tracker = 'unhealthy';
                health.status = 'unhealthy';
            }
        } catch (error) {
            health.checks.tracker = 'unhealthy';
            health.status = 'unhealthy';
        }

        try {
            // 检查事件系统
            if (this.eventSystem) {
                this.eventSystem.getEventHistory(1);
                health.checks.eventSystem = 'healthy';
            } else {
                health.checks.eventSystem = 'unhealthy';
                health.status = 'unhealthy';
            }
        } catch (error) {
            health.checks.eventSystem = 'unhealthy';
            health.status = 'unhealthy';
        }

        return health;
    }
}

// 主程序入口
async function main() {
    const configPath = process.argv[2];
    
    try {
        const server = new PaymentTrackingServer(configPath);
        await server.initialize();
        await server.start();
        
        // 保持进程运行
        console.log('按 Ctrl+C 停止服务器');
        
    } catch (error) {
        console.error('启动失败:', error);
        process.exit(1);
    }
}

// 如果直接运行此文件
if (require.main === module) {
    main();
}

module.exports = PaymentTrackingServer;
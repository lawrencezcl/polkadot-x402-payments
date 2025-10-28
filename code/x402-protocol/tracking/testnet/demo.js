#!/usr/bin/env node

/**
 * X402 Protocol Payment Tracker 快速演示脚本
 * 用于快速测试和演示系统功能
 */

const PaymentStatusTracker = require('./src/payment-status-tracker');
const PaymentEventSystem = require('./src/payment-event-system');
const PaymentStorage = require('./src/payment-storage');
const PaymentAPI = require('./src/payment-api');

class QuickDemo {
    constructor() {
        this.config = {
            database: {
                type: 'sqlite',
                database: './demo_data/payment_tracker_demo.db',
                backup_interval: 3600
            },
            tracking: {
                real_time_enabled: true,
                event_buffer_size: 100,
                cleanup_interval: 86400,
                max_history_days: 30
            },
            notifications: {
                webhook_enabled: false,
                email_enabled: false
            },
            api: {
                port: 3002,
                host: '127.0.0.1',
                rate_limit: { requests_per_minute: 1000 },
                cors_enabled: false
            },
            monitoring: {
                metrics_enabled: true,
                metrics_port: 8082,
                health_check_interval: 30
            },
            testnet: {
                network: 'testnet',
                confirmation_blocks: 3,
                auto_retry_failed: true
            }
        };
        
        this.components = {};
    }

    /**
     * 初始化组件
     */
    async initialize() {
        console.log('🚀 初始化演示环境...');
        
        // 初始化存储
        this.components.storage = new PaymentStorage(this.config);
        await this.waitForStorage();
        
        // 初始化事件系统
        this.components.eventSystem = new PaymentEventSystem(this.config);
        
        // 初始化追踪器
        this.components.tracker = new PaymentStatusTracker(this.config);
        
        // 设置事件连接
        this.setupEventConnections();
        
        console.log('✅ 组件初始化完成\n');
    }

    /**
     * 等待存储就绪
     */
    async waitForStorage() {
        return new Promise((resolve) => {
            const checkInterval = setInterval(() => {
                if (this.components.storage.isInitialized) {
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
        this.components.tracker.on('payment_status_updated', async (data) => {
            await this.components.eventSystem.triggerEvent('payment_status_updated', data);
        });
        
        this.components.tracker.on('confirmation_added', async (data) => {
            await this.components.eventSystem.triggerEvent('blockchain_confirmation', data);
        });
    }

    /**
     * 运行演示场景1: 基本支付流程
     */
    async demoBasicPaymentFlow() {
        console.log('📊 演示场景1: 基本支付流程');
        console.log('=' .repeat(50));
        
        const paymentId = `demo_payment_${Date.now()}`;
        
        try {
            // 1. 创建支付追踪
            console.log('1️⃣ 创建支付追踪...');
            const paymentData = await this.components.tracker.startTracking(paymentId, {
                amount: 150.00,
                currency: 'USD',
                metadata: { source: 'demo', user_id: 'user_123' }
            });
            
            // 保存到数据库
            await this.components.storage.savePayment(paymentData);
            console.log(`   ✅ 支付创建: ${paymentId} ($${paymentData.amount})`);
            
            // 2. 模拟区块链确认
            console.log('2️⃣ 模拟区块链确认...');
            await this.sleep(1000);
            await this.components.tracker.updatePaymentStatus(paymentId, 'confirmed', {
                blockchain_tx: `demo_tx_${paymentId}`
            });
            console.log('   ✅ 支付已确认');
            
            // 3. 添加确认数
            console.log('3️⃣ 添加区块链确认数...');
            for (let i = 1; i <= 3; i++) {
                await this.sleep(500);
                await this.components.tracker.addConfirmation(paymentId, i);
                console.log(`   ✅ 确认数: ${i}/3`);
            }
            
            // 4. 完成支付
            console.log('4️⃣ 完成支付...');
            await this.sleep(1000);
            await this.components.tracker.updatePaymentStatus(paymentId, 'completed');
            console.log('   ✅ 支付完成');
            
            // 5. 获取最终状态
            const finalPayment = await this.components.storage.getPayment(paymentId);
            const history = await this.components.storage.getPaymentHistory(paymentId);
            
            console.log('\n📋 最终状态:');
            console.log(`   状态: ${finalPayment.status}`);
            console.log(`   确认数: ${finalPayment.confirmations}/${finalPayment.required_confirmations}`);
            console.log(`   历史记录: ${history.length} 条\n`);
            
        } catch (error) {
            console.error('❌ 演示场景1失败:', error.message);
        }
    }

    /**
     * 运行演示场景2: 批量支付处理
     */
    async demoBatchPayments() {
        console.log('📊 演示场景2: 批量支付处理');
        console.log('=' .repeat(50));
        
        const paymentCount = 5;
        const payments = [];
        
        try {
            // 1. 创建多个支付
            console.log(`1️⃣ 创建 ${paymentCount} 个支付...`);
            for (let i = 0; i < paymentCount; i++) {
                const paymentId = `batch_payment_${Date.now()}_${i}`;
                const amount = Math.random() * 500 + 50; // $50-$550
                
                const paymentData = await this.components.tracker.startTracking(paymentId, {
                    amount,
                    currency: 'USD',
                    metadata: { batch: true, index: i }
                });
                
                await this.components.storage.savePayment(paymentData);
                payments.push({ id: paymentId, amount });
                
                console.log(`   ✅ 支付 ${i + 1}: ${paymentId} ($${amount.toFixed(2)})`);
            }
            
            // 2. 批量更新状态
            console.log('2️⃣ 批量更新支付状态...');
            for (const payment of payments) {
                await this.sleep(200);
                await this.components.tracker.updatePaymentStatus(payment.id, 'confirmed', {
                    blockchain_tx: `batch_tx_${payment.id}`
                });
            }
            console.log('   ✅ 所有支付已确认');
            
            // 3. 模拟不同结果
            console.log('3️⃣ 模拟不同的支付结果...');
            for (let i = 0; i < payments.length; i++) {
                await this.sleep(500);
                const payment = payments[i];
                
                if (i < 3) {
                    // 前3个成功完成
                    await this.components.tracker.updatePaymentStatus(payment.id, 'completed');
                    console.log(`   ✅ 支付 ${i + 1} 完成`);
                } else {
                    // 后2个失败
                    await this.components.tracker.updatePaymentStatus(payment.id, 'failed', {
                        reason: 'Insufficient funds'
                    });
                    console.log(`   ❌ 支付 ${i + 1} 失败`);
                }
            }
            
            // 4. 统计结果
            const stats = this.components.tracker.getStatistics();
            console.log('\n📈 批量处理统计:');
            console.log(`   总支付数: ${stats.total_active}`);
            console.log(`   按状态分布:`, stats.by_status);
            
        } catch (error) {
            console.error('❌ 演示场景2失败:', error.message);
        }
    }

    /**
     * 运行演示场景3: 事件系统
     */
    async demoEventSystem() {
        console.log('📊 演示场景3: 事件系统');
        console.log('=' .repeat(50));
        
        try {
            // 1. 触发各种事件
            console.log('1️⃣ 触发测试事件...');
            
            const events = [
                { type: 'payment_created', data: { paymentId: 'event_test_001', amount: 100 } },
                { type: 'payment_updated', data: { paymentId: 'event_test_002', oldStatus: 'pending', newStatus: 'confirmed' } },
                { type: 'blockchain_confirmation', data: { paymentId: 'event_test_003', confirmations: 2, required: 3 } },
                { type: 'payment_completed', data: { paymentId: 'event_test_004', completedAt: new Date().toISOString() } },
                { type: 'system_alert', data: { alertType: 'test_alert', message: '这是一个测试告警', severity: 'low' } }
            ];
            
            for (const event of events) {
                await this.components.eventSystem.triggerEvent(event.type, event.data);
                console.log(`   ✅ 事件触发: ${event.type}`);
                await this.sleep(300);
            }
            
            // 2. 获取事件统计
            console.log('2️⃣ 获取事件统计...');
            const eventStats = this.components.eventSystem.getEventStatistics();
            console.log(`   总事件数: ${eventStats.total_events}`);
            console.log(`   按类型分布:`, eventStats.by_type);
            
            // 3. 获取事件历史
            console.log('3️⃣ 获取事件历史...');
            const eventHistory = this.components.eventSystem.getEventHistory(10);
            console.log(`   最近事件: ${eventHistory.length} 条`);
            
            eventHistory.forEach((event, index) => {
                console.log(`   ${index + 1}. ${event.type} - ${new Date(event.timestamp).toLocaleTimeString()}`);
            });
            
        } catch (error) {
            console.error('❌ 演示场景3失败:', error.message);
        }
    }

    /**
     * 运行演示场景4: 数据查询和分析
     */
    async demoDataAnalysis() {
        console.log('📊 演示场景4: 数据查询和分析');
        console.log('=' .repeat(50));
        
        try {
            // 1. 获取数据库统计
            console.log('1️⃣ 数据库统计...');
            const dbStats = await this.components.storage.getDatabaseStats();
            console.log('   数据库表统计:');
            Object.keys(dbStats).forEach(table => {
                console.log(`     ${table}: ${dbStats[table].count} 条记录`);
            });
            
            // 2. 获取支付列表
            console.log('2️⃣ 获取支付列表...');
            const payments = await this.components.storage.getPayments({}, 20, 0);
            console.log(`   总支付数: ${payments.length}`);
            
            if (payments.length > 0) {
                console.log('   最新支付:');
                payments.slice(0, 5).forEach(payment => {
                    console.log(`     ${payment.id} - ${payment.status} - $${payment.amount} (${payment.currency})`);
                });
            }
            
            // 3. 获取统计摘要
            console.log('3️⃣ 统计摘要...');
            const summary = await this.components.storage.getStatisticsSummary();
            console.log(`   指标数量: ${summary.length}`);
            
            // 4. 系统性能
            console.log('4️⃣ 系统性能...');
            const performance = {
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                timestamp: new Date().toISOString()
            };
            
            console.log(`   运行时间: ${Math.floor(performance.uptime / 60)} 分钟`);
            console.log(`   内存使用: ${Math.round(performance.memory.heapUsed / 1024 / 1024)} MB`);
            
        } catch (error) {
            console.error('❌ 演示场景4失败:', error.message);
        }
    }

    /**
     * 运行完整演示
     */
    async runFullDemo() {
        console.log('🎬 X402 Protocol Payment Tracker 完整演示');
        console.log('=' .repeat(60));
        console.log('此演示将展示系统的核心功能\n');
        
        await this.initialize();
        
        // 运行所有演示场景
        await this.demoBasicPaymentFlow();
        console.log('\n');
        
        await this.demoBatchPayments();
        console.log('\n');
        
        await this.demoEventSystem();
        console.log('\n');
        
        await this.demoDataAnalysis();
        console.log('\n');
        
        // 清理资源
        await this.cleanup();
        
        console.log('🎉 演示完成！');
        console.log('\n📚 更多信息:');
        console.log('   - API文档: http://localhost:3000/api/version');
        console.log('   - 监控仪表板: http://localhost:8080');
        console.log('   - 完整文档: docs/README.md');
    }

    /**
     * 清理资源
     */
    async cleanup() {
        console.log('🧹 清理演示资源...');
        
        if (this.components.tracker) {
            await this.components.tracker.close();
        }
        
        if (this.components.eventSystem) {
            await this.components.eventSystem.close();
        }
        
        if (this.components.storage) {
            await this.components.storage.close();
        }
        
        console.log('✅ 清理完成');
    }

    /**
     * 工具方法：延迟
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 显示帮助信息
     */
    showHelp() {
        console.log('X402 Protocol Payment Tracker 快速演示');
        console.log('');
        console.log('用法:');
        console.log('  node demo.js [场景]');
        console.log('');
        console.log('场景选项:');
        console.log('  basic      - 基本支付流程演示');
        console.log('  batch      - 批量支付处理演示');
        console.log('  events     - 事件系统演示');
        console.log('  analysis   - 数据分析演示');
        console.log('  all        - 完整演示 (默认)');
        console.log('  help       - 显示此帮助信息');
        console.log('');
        console.log('示例:');
        console.log('  node demo.js basic    # 运行基本支付流程演示');
        console.log('  node demo.js all      # 运行完整演示');
    }
}

// 主程序
async function main() {
    const demo = new QuickDemo();
    const scenario = process.argv[2] || 'all';
    
    try {
        switch (scenario) {
            case 'basic':
                await demo.initialize();
                await demo.demoBasicPaymentFlow();
                await demo.cleanup();
                break;
                
            case 'batch':
                await demo.initialize();
                await demo.demoBatchPayments();
                await demo.cleanup();
                break;
                
            case 'events':
                await demo.initialize();
                await demo.demoEventSystem();
                await demo.cleanup();
                break;
                
            case 'analysis':
                await demo.initialize();
                await demo.demoDataAnalysis();
                await demo.cleanup();
                break;
                
            case 'all':
                await demo.runFullDemo();
                break;
                
            case 'help':
            case '-h':
            case '--help':
                demo.showHelp();
                break;
                
            default:
                console.error(`未知场景: ${scenario}`);
                demo.showHelp();
                process.exit(1);
        }
        
    } catch (error) {
        console.error('演示运行失败:', error);
        process.exit(1);
    }
}

// 如果直接运行此文件
if (require.main === module) {
    main();
}

module.exports = QuickDemo;
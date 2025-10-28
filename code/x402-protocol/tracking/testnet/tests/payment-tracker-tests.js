const assert = require('assert');
const PaymentStatusTracker = require('../src/payment-status-tracker');
const PaymentEventSystem = require('../src/payment-event-system');
const PaymentStorage = require('../src/payment-storage');
const PaymentAPI = require('../src/payment-api');
const PaymentDashboard = require('../src/payment-dashboard');

/**
 * 支付状态追踪系统测试套件
 */
class PaymentTrackerTests {
    constructor() {
        this.config = {
            database: {
                type: 'sqlite',
                database: './test_data/payment_tracker_test.db',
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
                port: 3001,
                host: '127.0.0.1',
                rate_limit: { requests_per_minute: 1000 },
                cors_enabled: false
            },
            monitoring: {
                metrics_enabled: true,
                metrics_port: 8081,
                health_check_interval: 30
            },
            testnet: {
                network: 'testnet',
                confirmation_blocks: 3,
                auto_retry_failed: true
            }
        };
        
        this.testResults = {
            passed: 0,
            failed: 0,
            total: 0,
            tests: []
        };
    }

    /**
     * 运行所有测试
     */
    async runAllTests() {
        console.log('🚀 开始运行支付状态追踪系统测试...\n');
        
        try {
            await this.testPaymentStatusTracker();
            await this.testPaymentEventSystem();
            await this.testPaymentStorage();
            await this.testPaymentAPI();
            await this.testPaymentDashboard();
            await this.testIntegration();
            
            this.printTestResults();
            
        } catch (error) {
            console.error('测试运行失败:', error);
            throw error;
        }
    }

    /**
     * 测试支付状态追踪器
     */
    async testPaymentStatusTracker() {
        console.log('📊 测试支付状态追踪器...');
        
        const tracker = new PaymentStatusTracker(this.config);
        
        // 测试1: 创建支付追踪
        await this.runTest('创建支付追踪', async () => {
            const paymentId = 'test_payment_001';
            const paymentData = await tracker.startTracking(paymentId, {
                amount: 100,
                currency: 'USD'
            });
            
            assert.strictEqual(paymentData.id, paymentId);
            assert.strictEqual(paymentData.status, 'pending');
            assert.strictEqual(paymentData.amount, 100);
            assert.strictEqual(paymentData.currency, 'USD');
        });
        
        // 测试2: 更新支付状态
        await this.runTest('更新支付状态', async () => {
            const paymentId = 'test_payment_001';
            const updatedPayment = await tracker.updatePaymentStatus(paymentId, 'confirmed', {
                blockchain_tx: 'tx_123456'
            });
            
            assert.strictEqual(updatedPayment.status, 'confirmed');
            assert.strictEqual(updatedPayment.blockchain_tx, 'tx_123456');
        });
        
        // 测试3: 添加确认数
        await this.runTest('添加确认数', async () => {
            const paymentId = 'test_payment_001';
            await tracker.addConfirmation(paymentId, 1);
            await tracker.addConfirmation(paymentId, 2);
            await tracker.addConfirmation(paymentId, 3);
            
            const payment = tracker.getPaymentStatus(paymentId);
            assert.strictEqual(payment.confirmations, 3);
        });
        
        // 测试4: 获取活动支付
        await this.runTest('获取活动支付', async () => {
            const activePayments = tracker.getActivePayments();
            assert.ok(activePayments.length > 0);
            
            const testPayment = activePayments.find(p => p.id === 'test_payment_001');
            assert.ok(testPayment);
        });
        
        // 测试5: 获取统计信息
        await this.runTest('获取统计信息', async () => {
            const stats = tracker.getStatistics();
            assert.ok(typeof stats.total_active === 'number');
            assert.ok(typeof stats.by_status === 'object');
        });
        
        // 测试6: 停止追踪
        await this.runTest('停止支付追踪', async () => {
            const paymentId = 'test_payment_001';
            await tracker.stopTracking(paymentId);
            
            const payment = tracker.getPaymentStatus(paymentId);
            assert.strictEqual(payment.status, 'completed');
        });
        
        await tracker.close();
        console.log('✅ 支付状态追踪器测试完成\n');
    }

    /**
     * 测试支付事件系统
     */
    async testPaymentEventSystem() {
        console.log('⚡ 测试支付事件系统...');
        
        const eventSystem = new PaymentEventSystem(this.config);
        
        // 测试1: 触发事件
        await this.runTest('触发事件', async () => {
            const event = await eventSystem.triggerEvent('payment_created', {
                paymentId: 'test_event_001',
                amount: 200
            });
            
            assert.ok(event.id);
            assert.strictEqual(event.type, 'payment_created');
            assert.strictEqual(event.data.paymentId, 'test_event_001');
        });
        
        // 测试2: 获取事件历史
        await this.runTest('获取事件历史', async () => {
            const history = eventSystem.getEventHistory(10);
            assert.ok(history.length > 0);
            
            const recentEvent = history[0];
            assert.ok(recentEvent.id);
            assert.ok(recentEvent.timestamp);
        });
        
        // 测试3: 获取事件统计
        await this.runTest('获取事件统计', async () => {
            const stats = eventSystem.getEventStatistics();
            assert.ok(typeof stats.total_events === 'number');
            assert.ok(typeof stats.by_type === 'object');
        });
        
        // 测试4: 事件类型验证
        await this.runTest('事件类型验证', async () => {
            const validTypes = [
                'payment_created',
                'payment_updated',
                'payment_confirmed',
                'payment_completed',
                'payment_failed'
            ];
            
            for (const type of validTypes) {
                const event = await eventSystem.triggerEvent(type, { test: true });
                assert.strictEqual(event.type, type);
            }
        });
        
        await eventSystem.close();
        console.log('✅ 支付事件系统测试完成\n');
    }

    /**
     * 测试支付存储
     */
    async testPaymentStorage() {
        console.log('💾 测试支付存储...');
        
        const storage = new PaymentStorage(this.config);
        
        // 等待数据库初始化
        await new Promise(resolve => {
            const checkInterval = setInterval(() => {
                if (storage.isInitialized) {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 100);
        });
        
        // 测试1: 保存支付数据
        await this.runTest('保存支付数据', async () => {
            const paymentData = {
                id: 'test_storage_001',
                status: 'pending',
                amount: 150,
                currency: 'USD',
                metadata: { test: true }
            };
            
            const result = await storage.savePayment(paymentData);
            assert.strictEqual(result.id, 'test_storage_001');
        });
        
        // 测试2: 获取支付数据
        await this.runTest('获取支付数据', async () => {
            const payment = await storage.getPayment('test_storage_001');
            assert.strictEqual(payment.id, 'test_storage_001');
            assert.strictEqual(payment.status, 'pending');
            assert.strictEqual(payment.amount, 150);
        });
        
        // 测试3: 获取支付列表
        await this.runTest('获取支付列表', async () => {
            const payments = await storage.getPayments({}, 10, 0);
            assert.ok(payments.length > 0);
            
            const testPayment = payments.find(p => p.id === 'test_storage_001');
            assert.ok(testPayment);
        });
        
        // 测试4: 保存支付历史
        await this.runTest('保存支付历史', async () => {
            const result = await storage.savePaymentHistory('test_storage_001', 'status_changed', {
                from: 'pending',
                to: 'confirmed'
            });
            
            assert.ok(result.id);
            assert.strictEqual(result.paymentId, 'test_storage_001');
        });
        
        // 测试5: 获取支付历史
        await this.runTest('获取支付历史', async () => {
            const history = await storage.getPaymentHistory('test_storage_001', 10);
            assert.ok(history.length > 0);
        });
        
        // 测试6: 保存事件
        await this.runTest('保存事件', async () => {
            const event = {
                id: 'test_event_001',
                type: 'test_event',
                timestamp: new Date().toISOString(),
                data: { test: true },
                metadata: { source: 'test' }
            };
            
            const result = await storage.saveEvent(event);
            assert.strictEqual(result.id, 'test_event_001');
        });
        
        // 测试7: 获取事件
        await this.runTest('获取事件', async () => {
            const events = await storage.getEvents({ type: 'test_event' }, 10);
            assert.ok(events.length > 0);
        });
        
        // 测试8: 保存统计数据
        await this.runTest('保存统计数据', async () => {
            const today = new Date().toISOString().split('T')[0];
            const result = await storage.saveStatistics({
                date: today,
                metric_name: 'test_metric',
                metric_value: 100
            });
            
            assert.ok(result.id);
        });
        
        // 测试9: 获取统计摘要
        await this.runTest('获取统计摘要', async () => {
            const summary = await storage.getStatisticsSummary();
            assert.ok(Array.isArray(summary));
        });
        
        // 测试10: 获取数据库统计
        await this.runTest('获取数据库统计', async () => {
            const stats = await storage.getDatabaseStats();
            assert.ok(typeof stats.payments === 'object');
            assert.ok(typeof stats.events === 'object');
        });
        
        await storage.close();
        console.log('✅ 支付存储测试完成\n');
    }

    /**
     * 测试支付API
     */
    async testPaymentAPI() {
        console.log('🔌 测试支付API...');
        
        const tracker = new PaymentStatusTracker(this.config);
        const eventSystem = new PaymentEventSystem(this.config);
        const storage = new PaymentStorage(this.config);
        const api = new PaymentAPI(this.config, tracker, eventSystem, storage);
        
        // 等待存储初始化
        await new Promise(resolve => {
            const checkInterval = setInterval(() => {
                if (storage.isInitialized) {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 100);
        });
        
        // 测试1: API服务器启动
        await this.runTest('API服务器启动', async () => {
            const server = await api.start();
            assert.ok(server);
            
            await api.stop();
        });
        
        // 测试2: 健康检查
        await this.runTest('API健康检查', async () => {
            const server = await api.start();
            
            // 模拟HTTP请求
            const request = {
                method: 'GET',
                path: '/health',
                headers: {},
                body: ''
            };
            
            const response = {
                statusCode: 200,
                headers: {},
                body: '',
                setHeader: function(name, value) {
                    this.headers[name] = value;
                },
                json: function(data) {
                    this.body = JSON.stringify(data);
                },
                send: function(data) {
                    this.body = data;
                }
            };
            
            await api.handleHealthCheck(request, response);
            assert.strictEqual(response.statusCode, 200);
            
            await api.stop();
        });
        
        tracker.close();
        eventSystem.close();
        console.log('✅ 支付API测试完成\n');
    }

    /**
     * 测试支付仪表板
     */
    async testPaymentDashboard() {
        console.log('📊 测试支付仪表板...');
        
        const tracker = new PaymentStatusTracker(this.config);
        const eventSystem = new PaymentEventSystem(this.config);
        const storage = new PaymentStorage(this.config);
        const dashboard = new PaymentDashboard(this.config, tracker, eventSystem, storage);
        
        // 等待存储初始化
        await new Promise(resolve => {
            const checkInterval = setInterval(() => {
                if (storage.isInitialized) {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 100);
        });
        
        // 测试1: 仪表板服务器启动
        await this.runTest('仪表板服务器启动', async () => {
            const server = await dashboard.start();
            assert.ok(server);
            
            await dashboard.stop();
        });
        
        // 测试2: 实时数据API
        await this.runTest('实时数据API', async () => {
            const server = await dashboard.start();
            
            const mockReq = {};
            const mockRes = {
                json: function(data) {
                    this.responseData = data;
                }
            };
            
            await dashboard.getRealtimeData(mockReq, mockRes);
            assert.ok(mockRes.responseData.success);
            
            await dashboard.stop();
        });
        
        tracker.close();
        eventSystem.close();
        console.log('✅ 支付仪表板测试完成\n');
    }

    /**
     * 测试集成功能
     */
    async testIntegration() {
        console.log('🔗 测试集成功能...');
        
        const tracker = new PaymentStatusTracker(this.config);
        const eventSystem = new PaymentEventSystem(this.config);
        const storage = new PaymentStorage(this.config);
        
        // 等待存储初始化
        await new Promise(resolve => {
            const checkInterval = setInterval(() => {
                if (storage.isInitialized) {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 100);
        });
        
        // 设置事件连接
        tracker.on('payment_status_updated', async (data) => {
            await eventSystem.triggerEvent('payment_status_updated', data);
        });
        
        // 测试1: 完整支付流程
        await this.runTest('完整支付流程', async () => {
            const paymentId = 'integration_test_001';
            
            // 1. 创建支付追踪
            const paymentData = await tracker.startTracking(paymentId, {
                amount: 300,
                currency: 'USD'
            });
            
            // 2. 保存到数据库
            await storage.savePayment(paymentData);
            
            // 3. 更新状态
            await tracker.updatePaymentStatus(paymentId, 'confirmed', {
                blockchain_tx: 'integration_tx_001'
            });
            
            // 4. 添加确认
            await tracker.addConfirmation(paymentId, 1);
            await tracker.addConfirmation(paymentId, 2);
            await tracker.addConfirmation(paymentId, 3);
            
            // 5. 完成支付
            await tracker.updatePaymentStatus(paymentId, 'completed');
            
            // 验证结果
            const finalPayment = await storage.getPayment(paymentId);
            assert.strictEqual(finalPayment.status, 'completed');
            assert.strictEqual(finalPayment.confirmations, 3);
        });
        
        // 测试2: 事件流处理
        await this.runTest('事件流处理', async () => {
            const events = eventSystem.getEventHistory(50);
            assert.ok(events.length > 0);
            
            // 验证事件顺序
            for (let i = 1; i < events.length; i++) {
                assert.ok(new Date(events[i-1].timestamp) >= new Date(events[i].timestamp));
            }
        });
        
        // 测试3: 数据一致性
        await this.runTest('数据一致性', async () => {
            const payments = await storage.getPayments({}, 100, 0);
            const activePayments = tracker.getActivePayments();
            
            // 检查数据库中的支付在追踪器中也存在
            for (const dbPayment of payments) {
                if (dbPayment.status !== 'completed' && dbPayment.status !== 'failed') {
                    const trackedPayment = activePayments.find(p => p.id === dbPayment.id);
                    assert.ok(trackedPayment);
                }
            }
        });
        
        tracker.close();
        eventSystem.close();
        console.log('✅ 集成测试完成\n');
    }

    /**
     * 运行单个测试
     */
    async runTest(testName, testFunction) {
        this.testResults.total++;
        
        try {
            await testFunction();
            this.testResults.passed++;
            this.testResults.tests.push({
                name: testName,
                status: 'passed',
                duration: 0
            });
            console.log(`  ✅ ${testName}`);
        } catch (error) {
            this.testResults.failed++;
            this.testResults.tests.push({
                name: testName,
                status: 'failed',
                error: error.message,
                duration: 0
            });
            console.log(`  ❌ ${testName}: ${error.message}`);
        }
    }

    /**
     * 打印测试结果
     */
    printTestResults() {
        console.log('📋 测试结果汇总:');
        console.log(`总测试数: ${this.testResults.total}`);
        console.log(`通过: ${this.testResults.passed} ✅`);
        console.log(`失败: ${this.testResults.failed} ❌`);
        console.log(`成功率: ${((this.testResults.passed / this.testResults.total) * 100).toFixed(1)}%`);
        
        if (this.testResults.failed > 0) {
            console.log('\n失败的测试:');
            this.testResults.tests
                .filter(test => test.status === 'failed')
                .forEach(test => {
                    console.log(`  ❌ ${test.name}: ${test.error}`);
                });
        }
        
        console.log('\n🎉 测试完成!');
    }
}

// 运行测试
async function runTests() {
    const tests = new PaymentTrackerTests();
    await tests.runAllTests();
}

// 如果直接运行此文件
if (require.main === module) {
    runTests().catch(error => {
        console.error('测试运行失败:', error);
        process.exit(1);
    });
}

module.exports = PaymentTrackerTests;
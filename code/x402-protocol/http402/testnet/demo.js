/**
 * HTTP 402 测试演示脚本
 * 展示如何使用各种测试工具和功能
 */

const HTTP402TestSuite = require('./test-suite');
const HTTP402Validator = require('./validator');
const HTTPServer402 = require('./server');
const HTTPClient402 = require('./client');

class HTTPDemo {
    constructor() {
        this.server = null;
        this.client = null;
    }

    /**
     * 运行完整演示
     */
    async runFullDemo() {
        console.log('🎬 HTTP 402 Payment Required 完整演示');
        console.log('=' .repeat(60));
        console.log('演示开始时间:', new Date().toISOString());
        console.log('');

        try {
            // 1. 启动服务器
            await this.startServer();
            
            // 2. 基本功能演示
            await this.demoBasicFunctionality();
            
            // 3. 支付流程演示
            await this.demoPaymentFlow();
            
            // 4. 错误处理演示
            await this.demoErrorHandling();
            
            // 5. 性能测试演示
            await this.demoPerformanceTest();
            
            // 6. 并发测试演示
            await this.demoConcurrencyTest();
            
            // 7. 运行快速测试套件
            await this.demoQuickTestSuite();
            
            // 8. 运行验证工具
            await this.demoValidationTool();
            
        } catch (error) {
            console.error('❌ 演示过程中出现错误:', error.message);
        } finally {
            await this.cleanup();
        }
    }

    /**
     * 启动服务器
     */
    async startServer() {
        console.log('\n🚀 1. 启动HTTP 402服务器');
        console.log('-'.repeat(40));
        
        this.server = new HTTPServer402(8080);
        this.server.start();
        
        // 等待服务器启动
        await this.delay(1000);
        
        this.client = new HTTPClient402({
            baseURL: 'http://localhost:8080',
            userId: 'demo-user-001'
        });
        
        console.log('✅ 服务器已启动在端口8080');
    }

    /**
     * 基本功能演示
     */
    async demoBasicFunctionality() {
        console.log('\n📋 2. 基本功能演示');
        console.log('-'.repeat(40));
        
        // 演示免费资源访问
        console.log('\n📄 访问免费资源:');
        const freeResponse = await this.client.getPremiumContent('free-document');
        console.log(`   状态码: ${freeResponse.statusCode}`);
        console.log(`   响应: ${JSON.stringify(freeResponse.json(), null, 2).substring(0, 100)}...`);
        
        // 添加付费资源
        console.log('\n💰 添加付费资源:');
        await this.addPaymentResource('premium-article', 9.99);
        console.log('   ✅ 付费资源添加成功');
        
        // 演示未支付访问
        console.log('\n🔒 尝试访问未付费资源:');
        const lockedResponse = await this.client.getPremiumContent('premium-article');
        console.log(`   状态码: ${lockedResponse.statusCode}`);
        console.log(`   错误消息: ${lockedResponse.json().error.message}`);
        console.log(`   所需支付: ${lockedResponse.headers['x-required-payment']}`);
    }

    /**
     * 支付流程演示
     */
    async demoPaymentFlow() {
        console.log('\n💳 3. 支付流程演示');
        console.log('-'.repeat(40));
        
        const resourceId = 'demo-premium-content';
        await this.addPaymentResource(resourceId, 5.99);
        
        // 步骤1: 检查支付状态（应该未支付）
        console.log('\n📊 步骤1: 检查支付状态');
        let statusResponse = await this.client.checkPaymentStatus(resourceId);
        console.log(`   支付状态: ${statusResponse.json().data.paymentStatus}`);
        
        // 步骤2: 模拟支付
        console.log('\n💰 步骤2: 执行支付');
        const paymentResponse = await this.client.makePayment(
            resourceId, 
            'demo_credit_card', 
            5.99
        );
        console.log(`   支付状态: ${paymentResponse.statusCode}`);
        console.log(`   交易ID: ${paymentResponse.json().data.transactionId}`);
        
        // 步骤3: 再次检查支付状态
        console.log('\n📊 步骤3: 确认支付状态');
        statusResponse = await this.client.checkPaymentStatus(resourceId);
        console.log(`   支付状态: ${statusResponse.json().data.paymentStatus}`);
        
        // 步骤4: 访问付费内容
        console.log('\n🔓 步骤4: 访问付费内容');
        const contentResponse = await this.client.getPremiumContent(resourceId);
        console.log(`   访问状态: ${contentResponse.statusCode}`);
        console.log(`   内容类型: ${contentResponse.json().data.accessLevel}`);
    }

    /**
     * 错误处理演示
     */
    async demoErrorHandling() {
        console.log('\n🛠️ 4. 错误处理演示');
        console.log('-'.repeat(40));
        
        // 添加高价值资源（不会自动支付）
        const expensiveResource = 'expensive-content';
        await this.addPaymentResource(expensiveResource, 99.99);
        
        console.log('\n🔄 演示重试机制（高价值资源）:');
        this.client.clearHistory();
        
        try {
            const response = await this.client.getPremiumContent(expensiveResource);
            console.log(`   最终状态: ${response.statusCode}`);
        } catch (error) {
            console.log(`   重试失败: ${error.message}`);
        }
        
        // 显示统计信息
        const stats = this.client.getStatistics();
        console.log('\n📊 客户端统计:');
        console.log(`   总请求数: ${stats.totalRequests}`);
        console.log(`   402响应数: ${stats.requests402}`);
        console.log(`   成功率: ${stats.successRate}`);
    }

    /**
     * 性能测试演示
     */
    async demoPerformanceTest() {
        console.log('\n⚡ 5. 性能测试演示');
        console.log('-'.repeat(40));
        
        const resourceId = 'performance-test';
        await this.addPaymentResource(resourceId, 1.99);
        await this.client.makePayment(resourceId, 'test_payment', 1.99);
        
        console.log('\n🏃 执行10次连续请求:');
        const startTime = Date.now();
        
        const promises = [];
        for (let i = 0; i < 10; i++) {
            promises.push(this.client.getPremiumContent(resourceId));
        }
        
        const responses = await Promise.all(promises);
        const endTime = Date.now();
        
        const successfulResponses = responses.filter(r => r.statusCode === 200).length;
        const totalTime = endTime - startTime;
        const averageTime = totalTime / 10;
        
        console.log(`   成功请求: ${successfulResponses}/10`);
        console.log(`   总耗时: ${totalTime}ms`);
        console.log(`   平均响应时间: ${averageTime.toFixed(2)}ms`);
        console.log(`   吞吐量: ${(10 / (totalTime / 1000)).toFixed(2)} 请求/秒`);
    }

    /**
     * 并发测试演示
     */
    async demoConcurrencyTest() {
        console.log('\n🔀 6. 并发测试演示');
        console.log('-'.repeat(40));
        
        const resourceId = 'concurrency-test';
        await this.addPaymentResource(resourceId, 2.99);
        await this.client.makePayment(resourceId, 'test_payment', 2.99);
        
        const concurrency = 3;
        const requestsPerThread = 3;
        
        console.log(`\n🚀 执行${concurrency}个线程，每个${requestsPerThread}次请求:`);
        
        const allPromises = [];
        for (let i = 0; i < concurrency; i++) {
            for (let j = 0; j < requestsPerThread; j++) {
                allPromises.push(this.client.getPremiumContent(resourceId));
            }
        }
        
        const startTime = Date.now();
        const responses = await Promise.all(allPromises);
        const endTime = Date.now();
        
        const successfulResponses = responses.filter(r => r.statusCode === 200).length;
        const totalRequests = allPromises.length;
        const totalTime = endTime - startTime;
        
        console.log(`   总请求数: ${totalRequests}`);
        console.log(`   成功请求: ${successfulResponses}`);
        console.log(`   成功率: ${(successfulResponses / totalRequests * 100).toFixed(1)}%`);
        console.log(`   总耗时: ${totalTime}ms`);
        console.log(`   并发吞吐量: ${(totalRequests / (totalTime / 1000)).toFixed(2)} 请求/秒`);
    }

    /**
     * 快速测试套件演示
     */
    async demoQuickTestSuite() {
        console.log('\n🧪 7. 快速测试套件演示');
        console.log('-'.repeat(40));
        
        const testSuite = new HTTP402TestSuite();
        await testSuite.initialize({ port: 8081 }); // 使用不同端口避免冲突
        
        // 运行核心测试
        const coreTests = [
            { name: '免费资源访问', test: () => testSuite.testFreeResourceAccess() },
            { name: '付费资源未支付', test: () => testSuite.testPremiumResourceWithoutPayment() },
            { name: '付费资源已支付', test: () => testSuite.testPremiumResourceWithPayment() }
        ];
        
        let passedTests = 0;
        for (const test of coreTests) {
            try {
                console.log(`\n🔬 运行测试: ${test.name}`);
                await test.test();
                console.log(`   ✅ 通过`);
                passedTests++;
            } catch (error) {
                console.log(`   ❌ 失败: ${error.message}`);
            }
        }
        
        console.log(`\n📊 测试结果: ${passedTests}/${coreTests.length} 通过`);
        
        await testSuite.cleanup();
    }

    /**
     * 验证工具演示
     */
    async demoValidationTool() {
        console.log('\n🔍 8. 验证工具演示');
        console.log('-'.repeat(40));
        
        const validator = new HTTP402Validator({
            baseURL: 'http://localhost:8080'
        });
        
        // 运行核心验证
        const coreValidations = [
            { name: '状态码验证', test: () => validator.validateStatusCode() },
            { name: '响应头验证', test: () => validator.validateResponseHeaders() },
            { name: '响应体验证', test: () => validator.validateResponseBody() }
        ];
        
        let passedValidations = 0;
        for (const validation of coreValidations) {
            try {
                console.log(`\n🔬 运行验证: ${validation.name}`);
                await validation.test();
                console.log(`   ✅ 通过`);
                passedValidations++;
            } catch (error) {
                console.log(`   ❌ 失败: ${error.message}`);
            }
        }
        
        console.log(`\n📊 验证结果: ${passedValidations}/${coreValidations.length} 通过`);
    }

    /**
     * 辅助方法：添加付费资源
     */
    async addPaymentResource(resourceId, requiredPayment) {
        const response = await this.client.request({
            url: '/api/admin/add-payment-resource',
            method: 'POST',
            body: { resourceId, requiredPayment }
        });
        
        if (response.statusCode !== 200) {
            throw new Error(`添加付费资源失败: ${response.statusCode}`);
        }
    }

    /**
     * 延迟函数
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 清理资源
     */
    async cleanup() {
        console.log('\n🧹 清理演示环境');
        console.log('-'.repeat(40));
        
        if (this.server) {
            this.server.stop();
        }
        
        console.log('✅ 演示完成');
        console.log('演示结束时间:', new Date().toISOString());
    }
}

// 如果直接运行此文件，执行演示
if (require.main === module) {
    const demo = new HTTPDemo();
    demo.runFullDemo().catch(console.error);
}

module.exports = HTTPDemo;
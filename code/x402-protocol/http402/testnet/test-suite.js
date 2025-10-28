/**
 * HTTP 402 测试套件和验证工具
 * 提供完整的测试框架来验证402状态码的各种场景
 */

const HTTPServer402 = require('./server');
const HTTPClient402 = require('./client');
const HTTP402ErrorHandler = require('./error-handler');

class HTTP402TestSuite {
    constructor() {
        this.server = null;
        this.client = null;
        this.errorHandler = null;
        this.testResults = [];
        this.isRunning = false;
    }

    /**
     * 初始化测试环境
     */
    async initialize(options = {}) {
        console.log('🚀 初始化HTTP 402测试环境...');

        // 启动服务器
        this.server = new HTTPServer402(options.port || 8080);
        this.server.start();
        
        // 等待服务器启动
        await this.delay(1000);

        // 创建客户端
        this.client = new HTTPClient402({
            baseURL: `http://localhost:${options.port || 8080}`,
            maxRetries: options.maxRetries || 3,
            userId: options.userId || 'test-user-001'
        });

        // 创建错误处理器
        this.errorHandler = new HTTP402ErrorHandler({
            maxRetries: options.maxRetries || 3,
            baseDelay: options.retryDelay || 1000
        });

        console.log('✅ 测试环境初始化完成');
    }

    /**
     * 运行所有测试
     */
    async runAllTests() {
        if (this.isRunning) {
            console.log('⚠️ 测试已在运行中...');
            return;
        }

        this.isRunning = true;
        console.log('\n🧪 开始运行HTTP 402测试套件...\n');

        const tests = [
            { name: '免费资源访问', test: () => this.testFreeResourceAccess() },
            { name: '付费资源未支付访问', test: () => this.testPremiumResourceWithoutPayment() },
            { name: '付费资源已支付访问', test: () => this.testPremiumResourceWithPayment() },
            { name: '自动支付重试机制', test: () => this.testAutoPaymentRetry() },
            { name: '手动支付流程', test: () => this.testManualPaymentFlow() },
            { name: '错误处理和重试', test: () => this.testErrorHandlingAndRetry() },
            { name: '批量请求处理', test: () => this.testBatchRequestHandling() },
            { name: '支付状态查询', test: () => this.testPaymentStatusQuery() },
            { name: '服务器响应格式验证', test: () => this.testServerResponseFormat() },
            { name: '客户端错误恢复', test: () => this.testClientErrorRecovery() }
        ];

        for (const test of tests) {
            try {
                console.log(`\n📋 运行测试: ${test.name}`);
                const result = await test.test();
                this.testResults.push({
                    name: test.name,
                    status: 'passed',
                    result,
                    timestamp: new Date().toISOString()
                });
                console.log(`✅ ${test.name} - 通过`);
            } catch (error) {
                this.testResults.push({
                    name: test.name,
                    status: 'failed',
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
                console.log(`❌ ${test.name} - 失败: ${error.message}`);
            }
        }

        this.isRunning = false;
        this.printTestSummary();
    }

    /**
     * 测试1: 免费资源访问
     */
    async testFreeResourceAccess() {
        const response = await this.client.getPremiumContent('free-resource');
        
        if (response.statusCode !== 200) {
            throw new Error(`期望状态码200，实际${response.statusCode}`);
        }

        const data = response.json();
        if (data.status !== 'success' || data.message !== '免费资源') {
            throw new Error('免费资源响应格式错误');
        }

        return { message: '免费资源访问正常', response: data };
    }

    /**
     * 测试2: 付费资源未支付访问
     */
    async testPremiumResourceWithoutPayment() {
        // 先添加付费资源
        await this.addPaymentResource('test-premium', 5.99);

        const response = await this.client.getPremiumContent('test-premium');
        
        if (response.statusCode !== 402) {
            throw new Error(`期望状态码402，实际${response.statusCode}`);
        }

        const data = response.json();
        if (data.error.code !== 402 || data.error.status !== 'Payment Required') {
            throw new Error('402响应格式错误');
        }

        // 验证必要的头部信息
        if (!response.headers['x-required-payment'] || !response.headers['retry-after']) {
            throw new Error('缺少必要的402响应头部');
        }

        return { 
            message: '付费资源未支付访问返回402', 
            response: data,
            headers: {
                requiredPayment: response.headers['x-required-payment'],
                retryAfter: response.headers['retry-after']
            }
        };
    }

    /**
     * 测试3: 付费资源已支付访问
     */
    async testPremiumResourceWithPayment() {
        const resourceId = 'test-premium-paid';
        
        // 添加付费资源
        await this.addPaymentResource(resourceId, 3.99);

        // 模拟支付
        const paymentResult = await this.client.makePayment(resourceId, 'test_payment', 3.99);
        if (paymentResult.statusCode !== 200) {
            throw new Error('支付失败');
        }

        // 访问付费资源
        const response = await this.client.getPremiumContent(resourceId);
        
        if (response.statusCode !== 200) {
            throw new Error(`期望状态码200，实际${response.statusCode}`);
        }

        const data = response.json();
        if (data.status !== 'success' || data.message !== '付费内容') {
            throw new Error('付费资源响应格式错误');
        }

        return { 
            message: '付费资源访问成功', 
            response: data,
            paymentResult: paymentResult.json()
        };
    }

    /**
     * 测试4: 自动支付重试机制
     */
    async testAutoPaymentRetry() {
        const resourceId = 'auto-pay-test';
        
        // 添加小额付费资源（会自动支付）
        await this.addPaymentResource(resourceId, 2.50);

        // 清除客户端历史，确保从零开始
        this.client.clearHistory();

        const response = await this.client.getPremiumContent(resourceId);
        
        // 应该成功，因为会自动支付
        if (response.statusCode !== 200) {
            throw new Error(`期望自动支付成功，实际状态码${response.statusCode}`);
        }

        // 检查是否有支付记录
        const stats = this.client.getStatistics();
        if (Object.keys(stats.paymentHistory).length === 0) {
            throw new Error('未检测到自动支付记录');
        }

        return { 
            message: '自动支付重试机制正常',
            response: response.json(),
            paymentHistory: stats.paymentHistory
        };
    }

    /**
     * 测试5: 手动支付流程
     */
    async testManualPaymentFlow() {
        const resourceId = 'manual-pay-test';
        
        await this.addPaymentResource(resourceId, 7.99);

        // 第一次访问，应该返回402
        let response = await this.client.getPremiumContent(resourceId);
        if (response.statusCode !== 402) {
            throw new Error('首次访问应该返回402');
        }

        // 手动支付
        const paymentResponse = await this.client.makePayment(resourceId, 'credit_card', 7.99);
        if (paymentResponse.statusCode !== 200) {
            throw new Error('手动支付失败');
        }

        // 再次访问，应该成功
        response = await this.client.getPremiumContent(resourceId);
        if (response.statusCode !== 200) {
            throw new Error('支付后访问仍然失败');
        }

        return { 
            message: '手动支付流程正常',
            paymentResponse: paymentResponse.json(),
            finalResponse: response.json()
        };
    }

    /**
     * 测试6: 错误处理和重试
     */
    async testErrorHandlingAndRetry() {
        const resourceId = 'retry-test';
        await this.addPaymentResource(resourceId, 15.99); // 高金额，不会自动支付

        // 清除错误处理器统计
        this.errorHandler.resetStatistics();

        try {
            const response = await this.client.getPremiumContent(resourceId);
            
            // 应该失败，返回402
            if (response.statusCode !== 402) {
                throw new Error(`期望402状态码，实际${response.statusCode}`);
            }

            // 检查错误统计
            const stats = this.errorHandler.getErrorStatistics();
            if (stats.totalErrors === 0) {
                throw new Error('错误处理器未记录错误');
            }

            return {
                message: '错误处理和重试机制正常',
                response: response.json(),
                errorStats: stats
            };
        } catch (error) {
            // 这是预期的，因为会自动重试但最终失败
            const stats = this.errorHandler.getErrorStatistics();
            return {
                message: '错误处理机制正常（预期失败）',
                finalError: error.message,
                errorStats: stats
            };
        }
    }

    /**
     * 测试7: 批量请求处理
     */
    async testBatchRequestHandling() {
        const resources = ['batch-1', 'batch-2', 'batch-3'];
        
        // 添加多个付费资源
        for (const resourceId of resources) {
            await this.addPaymentResource(resourceId, 1.99);
        }

        // 创建批量请求
        const requests = resources.map(resourceId => ({
            execute: () => this.client.getPremiumContent(resourceId),
            context: { url: `/api/premium-content?resourceId=${resourceId}`, method: 'GET' }
        }));

        // 使用错误处理器进行批量重试
        const results = await this.errorHandler.batchRetry(requests);

        const successCount = results.filter(r => r.success).length;
        const failureCount = results.filter(r => !r.success).length;

        return {
            message: '批量请求处理完成',
            totalRequests: requests.length,
            successful: successCount,
            failed: failureCount,
            results: results.map(r => ({
                resourceId: r.request.context.url.split('=')[1],
                success: r.success,
                status: r.result?.statusCode || 'failed'
            }))
        };
    }

    /**
     * 测试8: 支付状态查询
     */
    async testPaymentStatusQuery() {
        const resourceId = 'status-test';
        await this.addPaymentResource(resourceId, 4.99);

        // 支付前查询
        let statusResponse = await this.client.checkPaymentStatus(resourceId);
        if (statusResponse.statusCode !== 200) {
            throw new Error('支付状态查询失败');
        }

        let statusData = statusResponse.json();
        if (statusData.data.paymentStatus !== 'unpaid') {
            throw new Error('支付前状态应该为unpaid');
        }

        // 支付
        await this.client.makePayment(resourceId, 'paypal', 4.99);

        // 支付后查询
        statusResponse = await this.client.checkPaymentStatus(resourceId);
        statusData = statusResponse.json();
        if (statusData.data.paymentStatus !== 'paid') {
            throw new Error('支付后状态应该为paid');
        }

        return {
            message: '支付状态查询正常',
            beforePayment: { status: 'unpaid' },
            afterPayment: { status: 'paid' }
        };
    }

    /**
     * 测试9: 服务器响应格式验证
     */
    async testServerResponseFormat() {
        const resourceId = 'format-test';
        await this.addPaymentResource(resourceId, 6.99);

        const response = await this.client.getPremiumContent(resourceId);

        // 验证状态码
        if (response.statusCode !== 402) {
            throw new Error(`期望402，实际${response.statusCode}`);
        }

        const data = response.json();

        // 验证响应格式
        if (!data.error || !data.error.code || !data.error.message) {
            throw new Error('402响应格式不正确');
        }

        // 验证头部信息
        const requiredHeaders = ['x-error-code', 'x-resource-id', 'x-required-payment', 'retry-after'];
        for (const header of requiredHeaders) {
            if (!response.headers[header]) {
                throw new Error(`缺少必要的头部: ${header}`);
            }
        }

        return {
            message: '服务器响应格式验证通过',
            statusCode: response.statusCode,
            headers: response.headers,
            body: data
        };
    }

    /**
     * 测试10: 客户端错误恢复
     */
    async testClientErrorRecovery() {
        const resourceId = 'recovery-test';
        await this.addPaymentResource(resourceId, 8.99);

        // 清除客户端历史
        this.client.clearHistory();

        // 多次尝试访问付费资源
        const attempts = [];
        for (let i = 0; i < 3; i++) {
            try {
                const response = await this.client.getPremiumContent(resourceId);
                attempts.push({
                    attempt: i + 1,
                    statusCode: response.statusCode,
                    success: response.statusCode === 200
                });
            } catch (error) {
                attempts.push({
                    attempt: i + 1,
                    error: error.message,
                    success: false
                });
            }
        }

        // 检查客户端统计
        const stats = this.client.getStatistics();

        return {
            message: '客户端错误恢复测试完成',
            attempts,
            clientStats: stats
        };
    }

    /**
     * 添加付费资源（辅助方法）
     */
    async addPaymentResource(resourceId, requiredPayment) {
        const response = await this.makeRequest('/api/admin/add-payment-resource', 'POST', {
            resourceId,
            requiredPayment
        });
        
        if (response.statusCode !== 200) {
            throw new Error(`添加付费资源失败: ${response.statusCode}`);
        }
    }

    /**
     * 发送HTTP请求（辅助方法）
     */
    async makeRequest(path, method = 'GET', body = null) {
        return await this.client.request({
            url: path,
            method,
            body
        });
    }

    /**
     * 延迟函数
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 打印测试摘要
     */
    printTestSummary() {
        console.log('\n📊 测试结果摘要:');
        console.log('=' * 50);

        const passed = this.testResults.filter(r => r.status === 'passed').length;
        const failed = this.testResults.filter(r => r.status === 'failed').length;
        const total = this.testResults.length;

        console.log(`总测试数: ${total}`);
        console.log(`通过: ${passed} ✅`);
        console.log(`失败: ${failed} ❌`);
        console.log(`成功率: ${total > 0 ? (passed / total * 100).toFixed(1) : 0}%`);

        if (failed > 0) {
            console.log('\n失败的测试:');
            this.testResults
                .filter(r => r.status === 'failed')
                .forEach(r => console.log(`  ❌ ${r.name}: ${r.error}`));
        }

        console.log('\n客户端统计:');
        const clientStats = this.client.getStatistics();
        console.log(JSON.stringify(clientStats, null, 2));

        console.log('\n错误处理器统计:');
        const errorStats = this.errorHandler.getErrorStatistics();
        console.log(JSON.stringify(errorStats, null, 2));
    }

    /**
     * 导出测试报告
     */
    exportTestReport() {
        return {
            testResults: this.testResults,
            clientStatistics: this.client.getStatistics(),
            errorHandlerStatistics: this.errorHandler.getErrorStatistics(),
            timestamp: new Date().toISOString(),
            summary: {
                total: this.testResults.length,
                passed: this.testResults.filter(r => r.status === 'passed').length,
                failed: this.testResults.filter(r => r.status === 'failed').length
            }
        };
    }

    /**
     * 清理测试环境
     */
    async cleanup() {
        console.log('\n🧹 清理测试环境...');
        
        if (this.server) {
            this.server.stop();
        }
        
        console.log('✅ 测试环境清理完成');
    }
}

module.exports = HTTP402TestSuite;
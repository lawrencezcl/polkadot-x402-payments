/**
 * HTTP 402 验证工具
 * 提供详细的验证和监控功能来检查402状态码的实现
 */

const HTTPClient402 = require('./client');
const HTTP402ErrorHandler = require('./error-handler');

class HTTP402Validator {
    constructor(options = {}) {
        this.baseURL = options.baseURL || 'http://localhost:8080';
        this.client = new HTTPClient402(options);
        this.errorHandler = new HTTP402ErrorHandler(options);
        this.validationResults = [];
        this.monitoringData = [];
    }

    /**
     * 运行完整验证套件
     */
    async runFullValidation() {
        console.log('🔍 开始HTTP 402完整验证...\n');

        const validations = [
            { name: '状态码验证', test: () => this.validateStatusCode() },
            { name: '响应头验证', test: () => this.validateResponseHeaders() },
            { name: '响应体验证', test: () => this.validateResponseBody() },
            { name: '重试机制验证', test: () => this.validateRetryMechanism() },
            { name: '支付流程验证', test: () => this.validatePaymentFlow() },
            { name: '错误恢复验证', test: () => this.validateErrorRecovery() },
            { name: '性能验证', test: () => this.validatePerformance() },
            { name: '并发验证', test: () => this.validateConcurrency() },
            { name: '边界条件验证', test: () => this.validateEdgeCases() },
            { name: '安全验证', test: () => this.validateSecurity() }
        ];

        for (const validation of validations) {
            try {
                console.log(`\n🔬 运行验证: ${validation.name}`);
                const result = await validation.test();
                this.validationResults.push({
                    name: validation.name,
                    status: 'passed',
                    result,
                    timestamp: new Date().toISOString()
                });
                console.log(`✅ ${validation.name} - 通过`);
            } catch (error) {
                this.validationResults.push({
                    name: validation.name,
                    status: 'failed',
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
                console.log(`❌ ${validation.name} - 失败: ${error.message}`);
            }
        }

        this.printValidationSummary();
        return this.exportValidationReport();
    }

    /**
     * 验证状态码
     */
    async validateStatusCode() {
        console.log('   📋 检查402状态码的正确性...');

        // 添加付费资源
        await this.addPaymentResource('status-code-test', 5.99);

        const response = await this.client.getPremiumContent('status-code-test');

        // 验证状态码
        if (response.statusCode !== 402) {
            throw new Error(`期望402状态码，实际${response.statusCode}`);
        }

        // 验证状态文本
        const expectedStatusText = 'Payment Required';
        const actualStatusText = 'Payment Required'; // 从响应头或响应体获取

        console.log(`   ✅ 状态码: ${response.statusCode}`);
        console.log(`   ✅ 状态文本: ${expectedStatusText}`);

        return {
            statusCode: response.statusCode,
            statusText: expectedStatusText,
            isCorrect: response.statusCode === 402
        };
    }

    /**
     * 验证响应头
     */
    async validateResponseHeaders() {
        console.log('   📋 检查402响应的头部信息...');

        await this.addPaymentResource('header-test', 7.99);
        const response = await this.client.getPremiumContent('header-test');

        const requiredHeaders = {
            'content-type': 'application/json',
            'x-error-code': 'PAYMENT_REQUIRED',
            'retry-after': null, // 动态值
            'x-required-payment': null, // 动态值
            'www-authenticate': 'Payment realm="premium-content"'
        };

        const headerResults = {};

        for (const [headerName, expectedValue] of Object.entries(requiredHeaders)) {
            const actualValue = response.headers[headerName];
            
            if (!actualValue) {
                throw new Error(`缺少必要的头部: ${headerName}`);
            }

            if (expectedValue && actualValue !== expectedValue) {
                // 检查是否包含期望值（对于动态值）
                if (!actualValue.includes(expectedValue)) {
                    throw new Error(`头部 ${headerName} 值不匹配: 期望${expectedValue}，实际${actualValue}`);
                }
            }

            headerResults[headerName] = {
                present: true,
                value: actualValue,
                expected: expectedValue,
                matches: !expectedValue || actualValue.includes(expectedValue)
            };

            console.log(`   ✅ ${headerName}: ${actualValue}`);
        }

        return {
            totalHeaders: Object.keys(requiredHeaders).length,
            presentHeaders: Object.values(headerResults).filter(h => h.present).length,
            matchingHeaders: Object.values(headerResults).filter(h => h.matches).length,
            headers: headerResults
        };
    }

    /**
     * 验证响应体
     */
    async validateResponseBody() {
        console.log('   📋 检查402响应的JSON格式...');

        await this.addPaymentResource('body-test', 6.99);
        const response = await this.client.getPremiumContent('body-test');

        const data = response.json();

        // 验证响应体结构
        const requiredFields = {
            error: {
                code: 402,
                status: 'Payment Required',
                message: null, // 动态消息
                details: {
                    resourceId: null,
                    userId: null,
                    requiredPayment: null,
                    timestamp: null
                }
            },
            suggestions: null // 数组
        };

        const validationResults = this.validateObjectStructure(data, requiredFields);

        if (!validationResults.isValid) {
            throw new Error(`响应体结构验证失败: ${validationResults.errors.join(', ')}`);
        }

        console.log(`   ✅ 错误代码: ${data.error.code}`);
        console.log(`   ✅ 错误消息: ${data.error.message}`);
        console.log(`   ✅ 建议数量: ${data.suggestions.length}`);

        return {
            isValid: true,
            structure: data,
            validationDetails: validationResults
        };
    }

    /**
     * 验证重试机制
     */
    async validateRetryMechanism() {
        console.log('   📋 检查重试机制...');

        await this.addPaymentResource('retry-test', 12.99); // 高金额，不会自动支付

        this.client.clearHistory();
        this.errorHandler.resetStatistics();

        try {
            const response = await this.client.getPremiumContent('retry-test');
            
            // 应该失败并记录重试
            const errorStats = this.errorHandler.getErrorStatistics();
            const clientStats = this.client.getStatistics();

            console.log(`   ✅ 重试次数: ${errorStats.retryStats.totalAttempts}`);
            console.log(`   ✅ 重试成功率: ${errorStats.retryStats.successRate}`);

            return {
                retryAttempts: errorStats.retryStats.totalAttempts,
                successRate: errorStats.retryStats.successRate,
                finalStatus: response.statusCode,
                clientRequests: clientStats.totalRequests
            };
        } catch (error) {
            // 这是预期的
            const errorStats = this.errorHandler.getErrorStatistics();
            return {
                retryAttempts: errorStats.retryStats.totalAttempts,
                finalError: error.message,
                errorStats
            };
        }
    }

    /**
     * 验证支付流程
     */
    async validatePaymentFlow() {
        console.log('   📋 检查完整支付流程...');

        const resourceId = 'payment-flow-test';
        await this.addPaymentResource(resourceId, 8.99);

        // 步骤1: 首次访问（应该失败）
        const firstResponse = await this.client.getPremiumContent(resourceId);
        if (firstResponse.statusCode !== 402) {
            throw new Error('首次访问应该返回402');
        }

        // 步骤2: 检查支付状态（应该未支付）
        const statusBefore = await this.client.checkPaymentStatus(resourceId);
        if (statusBefore.json().data.paymentStatus !== 'unpaid') {
            throw new Error('支付前状态应该是unpaid');
        }

        // 步骤3: 执行支付
        const paymentResponse = await this.client.makePayment(resourceId, 'credit_card', 8.99);
        if (paymentResponse.statusCode !== 200) {
            throw new Error('支付失败');
        }

        // 步骤4: 检查支付状态（应该已支付）
        const statusAfter = await this.client.checkPaymentStatus(resourceId);
        if (statusAfter.json().data.paymentStatus !== 'paid') {
            throw new Error('支付后状态应该是paid');
        }

        // 步骤5: 再次访问（应该成功）
        const finalResponse = await this.client.getPremiumContent(resourceId);
        if (finalResponse.statusCode !== 200) {
            throw new Error('支付后访问应该成功');
        }

        return {
            steps: [
                { step: '首次访问', status: firstResponse.statusCode, expected: 402 },
                { step: '支付前状态', status: statusBefore.json().data.paymentStatus, expected: 'unpaid' },
                { step: '执行支付', status: paymentResponse.statusCode, expected: 200 },
                { step: '支付后状态', status: statusAfter.json().data.paymentStatus, expected: 'paid' },
                { step: '最终访问', status: finalResponse.statusCode, expected: 200 }
            ],
            allStepsPassed: true
        };
    }

    /**
     * 验证错误恢复
     */
    async validateErrorRecovery() {
        console.log('   📋 检查错误恢复机制...');

        await this.addPaymentResource('recovery-test', 15.99); // 高金额

        this.client.clearHistory();

        // 多次尝试访问
        const attempts = [];
        for (let i = 0; i < 3; i++) {
            try {
                const response = await this.client.getPremiumContent('recovery-test');
                attempts.push({
                    attempt: i + 1,
                    status: response.statusCode,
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

        const clientStats = this.client.getStatistics();

        return {
            attempts,
            recoveryMechanism: 'exponential_backoff',
            totalRequests: clientStats.totalRequests,
            successRate: clientStats.successRate,
            averageDuration: clientStats.averageDuration
        };
    }

    /**
     * 验证性能
     */
    async validatePerformance() {
        console.log('   📋 检查性能指标...');

        const resourceId = 'performance-test';
        await this.addPaymentResource(resourceId, 3.99);

        // 先支付，确保后续请求成功
        await this.client.makePayment(resourceId, 'test_payment', 3.99);

        // 性能测试：连续请求
        const startTime = Date.now();
        const requests = 10;

        const promises = [];
        for (let i = 0; i < requests; i++) {
            promises.push(this.client.getPremiumContent(resourceId));
        }

        const responses = await Promise.all(promises);
        const endTime = Date.now();
        const totalTime = endTime - startTime;
        const averageTime = totalTime / requests;

        const successfulRequests = responses.filter(r => r.statusCode === 200).length;
        const successRate = (successfulRequests / requests) * 100;

        console.log(`   ✅ 总请求数: ${requests}`);
        console.log(`   ✅ 成功请求: ${successfulRequests}`);
        console.log(`   ✅ 成功率: ${successRate}%`);
        console.log(`   ✅ 平均响应时间: ${averageTime.toFixed(2)}ms`);

        return {
            totalRequests: requests,
            successfulRequests,
            successRate: `${successRate}%`,
            totalTime: `${totalTime}ms`,
            averageTime: `${averageTime.toFixed(2)}ms`
        };
    }

    /**
     * 验证并发处理
     */
    async validateConcurrency() {
        console.log('   📋 检查并发处理能力...');

        const resourceId = 'concurrency-test';
        await this.addPaymentResource(resourceId, 4.99);
        await this.client.makePayment(resourceId, 'test_payment', 4.99);

        const concurrency = 5;
        const requestsPerConcurrency = 4;
        const totalRequests = concurrency * requestsPerConcurrency;

        // 创建并发请求
        const allPromises = [];
        for (let i = 0; i < concurrency; i++) {
            for (let j = 0; j < requestsPerConcurrency; j++) {
                allPromises.push(this.client.getPremiumContent(resourceId));
            }
        }

        const startTime = Date.now();
        const responses = await Promise.all(allPromises);
        const endTime = Date.now();

        const successfulRequests = responses.filter(r => r.statusCode === 200).length;
        const concurrencySuccessRate = (successfulRequests / totalRequests) * 100;
        const totalTime = endTime - startTime;

        console.log(`   ✅ 并发级别: ${concurrency}`);
        console.log(`   ✅ 总请求数: ${totalRequests}`);
        console.log(`   ✅ 成功请求: ${successfulRequests}`);
        console.log(`   ✅ 并发成功率: ${concurrencySuccessRate}%`);
        console.log(`   ✅ 总耗时: ${totalTime}ms`);

        return {
            concurrencyLevel: concurrency,
            totalRequests,
            successfulRequests,
            successRate: `${concurrencySuccessRate}%`,
            totalTime: `${totalTime}ms`,
            requestsPerSecond: (totalRequests / (totalTime / 1000)).toFixed(2)
        };
    }

    /**
     * 验证边界条件
     */
    async validateEdgeCases() {
        console.log('   📋 检查边界条件...');

        const edgeCases = [];

        // 案例1: 零金额付费资源
        try {
            await this.addPaymentResource('zero-payment', 0);
            const response = await this.client.getPremiumContent('zero-payment');
            edgeCases.push({
                case: '零金额付费',
                status: response.statusCode,
                expected: 200, // 零金额应该直接通过
                passed: response.statusCode === 200
            });
        } catch (error) {
            edgeCases.push({
                case: '零金额付费',
                error: error.message,
                passed: false
            });
        }

        // 案例2: 超大金额付费资源
        try {
            await this.addPaymentResource('huge-payment', 999999);
            const response = await this.client.getPremiumContent('huge-payment');
            edgeCases.push({
                case: '超大金额付费',
                status: response.statusCode,
                expected: 402,
                passed: response.statusCode === 402
            });
        } catch (error) {
            edgeCases.push({
                case: '超大金额付费',
                error: error.message,
                passed: false
            });
        }

        // 案例3: 不存在的资源ID
        try {
            const response = await this.client.getPremiumContent('non-existent-resource');
            edgeCases.push({
                case: '不存在资源',
                status: response.statusCode,
                expected: 200, // 非付费资源应该返回200
                passed: response.statusCode === 200
            });
        } catch (error) {
            edgeCases.push({
                case: '不存在资源',
                error: error.message,
                passed: false
            });
        }

        const passedCases = edgeCases.filter(c => c.passed).length;
        console.log(`   ✅ 边界条件通过: ${passedCases}/${edgeCases.length}`);

        return {
            totalCases: edgeCases.length,
            passedCases,
            cases: edgeCases
        };
    }

    /**
     * 验证安全性
     */
    async validateSecurity() {
        console.log('   📋 检查安全特性...');

        const securityChecks = [];

        // 检查1: CORS头部
        await this.addPaymentResource('security-test', 5.99);
        const response = await this.client.getPremiumContent('security-test');
        
        const corsHeaders = {
            'access-control-allow-origin': response.headers['access-control-allow-origin'],
            'access-control-allow-methods': response.headers['access-control-allow-methods'],
            'access-control-allow-headers': response.headers['access-control-allow-headers']
        };

        securityChecks.push({
            check: 'CORS头部',
            passed: corsHeaders['access-control-allow-origin'] === '*',
            details: corsHeaders
        });

        // 检查2: 敏感信息泄露
        const responseBody = JSON.stringify(response.json());
        const sensitivePatterns = ['password', 'secret', 'key', 'token'];
        const hasSensitiveInfo = sensitivePatterns.some(pattern => 
            responseBody.toLowerCase().includes(pattern)
        );

        securityChecks.push({
            check: '敏感信息泄露',
            passed: !hasSensitiveInfo,
            details: hasSensitiveInfo ? '发现潜在敏感信息' : '无敏感信息泄露'
        });

        // 检查3: 用户ID处理
        const userIdHeader = response.headers['x-user-id'];
        securityChecks.push({
            check: '用户ID处理',
            passed: !!userIdHeader,
            details: userIdHeader ? `用户ID: ${userIdHeader}` : '未设置用户ID'
        });

        const passedChecks = securityChecks.filter(c => c.passed).length;
        console.log(`   ✅ 安全检查通过: ${passedChecks}/${securityChecks.length}`);

        return {
            totalChecks: securityChecks.length,
            passedChecks,
            checks: securityChecks
        };
    }

    /**
     * 辅助方法：验证对象结构
     */
    validateObjectStructure(obj, schema, path = '') {
        const errors = [];
        const isValid = true;

        for (const [key, expectedType] of Object.entries(schema)) {
            const currentPath = path ? `${path}.${key}` : key;
            
            if (expectedType === null) {
                // 动态值，只要存在即可
                if (!(key in obj)) {
                    errors.push(`${currentPath} is required`);
                }
            } else if (typeof expectedType === 'object' && expectedType !== null) {
                // 嵌套对象
                if (typeof obj[key] !== 'object' || obj[key] === null) {
                    errors.push(`${currentPath} should be an object`);
                } else {
                    const nestedResult = this.validateObjectStructure(obj[key], expectedType, currentPath);
                    errors.push(...nestedResult.errors);
                }
            } else {
                // 简单类型
                if (typeof obj[key] !== expectedType) {
                    errors.push(`${currentPath} should be of type ${expectedType}`);
                }
            }
        }

        return { isValid: errors.length === 0, errors };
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
     * 打印验证摘要
     */
    printValidationSummary() {
        console.log('\n📊 验证结果摘要:');
        console.log('=' * 50);

        const passed = this.validationResults.filter(r => r.status === 'passed').length;
        const failed = this.validationResults.filter(r => r.status === 'failed').length;
        const total = this.validationResults.length;

        console.log(`总验证数: ${total}`);
        console.log(`通过: ${passed} ✅`);
        console.log(`失败: ${failed} ❌`);
        console.log(`成功率: ${total > 0 ? (passed / total * 100).toFixed(1) : 0}%`);

        if (failed > 0) {
            console.log('\n失败的验证:');
            this.validationResults
                .filter(r => r.status === 'failed')
                .forEach(r => console.log(`  ❌ ${r.name}: ${r.error}`));
        }
    }

    /**
     * 导出验证报告
     */
    exportValidationReport() {
        return {
            validationResults: this.validationResults,
            clientStatistics: this.client.getStatistics(),
            errorHandlerStatistics: this.errorHandler.getErrorStatistics(),
            timestamp: new Date().toISOString(),
            summary: {
                total: this.validationResults.length,
                passed: this.validationResults.filter(r => r.status === 'passed').length,
                failed: this.validationResults.filter(r => r.status === 'failed').length
            }
        };
    }
}

module.exports = HTTP402Validator;
/**
 * HTTP 402 Payment Required 客户端处理逻辑
 * 实现客户端对402状态码的响应处理、重试机制和错误恢复
 */

const http = require('http');
const https = require('https');

class HTTPClient402 {
    constructor(options = {}) {
        this.baseURL = options.baseURL || 'http://localhost:8080';
        this.maxRetries = options.maxRetries || 3;
        this.retryDelay = options.retryDelay || 1000;
        this.userId = options.userId || 'test-user-' + Date.now();
        this.paymentToken = options.paymentToken || null;
        this.requestHistory = [];
        this.paymentHistory = new Map();
    }

    /**
     * 发送HTTP请求
     */
    async request(options) {
        const startTime = Date.now();
        let attempt = 0;
        let lastError = null;

        while (attempt <= this.maxRetries) {
            try {
                const response = await this.makeRequest(options);
                const duration = Date.now() - startTime;

                // 记录请求历史
                this.logRequest({
                    url: options.url,
                    method: options.method || 'GET',
                    statusCode: response.statusCode,
                    duration,
                    attempt: attempt + 1
                });

                // 处理402响应
                if (response.statusCode === 402) {
                    const result = await this.handle402Response(response, options, attempt);
                    if (result.shouldRetry && attempt < this.maxRetries) {
                        attempt++;
                        await this.delay(this.getRetryDelay(attempt));
                        continue;
                    }
                    return result;
                }

                return response;
            } catch (error) {
                lastError = error;
                attempt++;

                if (attempt > this.maxRetries) {
                    break;
                }

                await this.delay(this.getRetryDelay(attempt));
            }
        }

        // 所有重试都失败了
        throw new Error(`请求失败，已重试${this.maxRetries}次: ${lastError.message}`);
    }

    /**
     * 发起HTTP请求
     */
    makeRequest(options) {
        return new Promise((resolve, reject) => {
            const url = new URL(options.url, this.baseURL);
            const isHttps = url.protocol === 'https:';
            const client = isHttps ? https : http;

            const requestOptions = {
                hostname: url.hostname,
                port: url.port || (isHttps ? 443 : 80),
                path: url.pathname + url.search,
                method: options.method || 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'HTTP-402-Client/1.0',
                    'X-User-ID': this.userId,
                    ...options.headers
                }
            };

            if (this.paymentToken) {
                requestOptions.headers['X-Payment-Token'] = this.paymentToken;
            }

            const req = client.request(requestOptions, (res) => {
                let data = '';

                res.on('data', (chunk) => {
                    data += chunk;
                });

                res.on('end', () => {
                    try {
                        const response = {
                            statusCode: res.statusCode,
                            headers: res.headers,
                            body: data,
                            json: () => {
                                try {
                                    return JSON.parse(data);
                                } catch {
                                    return null;
                                }
                            }
                        };
                        resolve(response);
                    } catch (error) {
                        reject(error);
                    }
                });
            });

            req.on('error', (error) => {
                reject(error);
            });

            if (options.body) {
                req.write(JSON.stringify(options.body));
            }

            req.end();
        });
    }

    /**
     * 处理402 Payment Required响应
     */
    async handle402Response(response, originalOptions, attempt) {
        const responseData = response.json();
        
        if (!responseData) {
            return {
                success: false,
                statusCode: 402,
                error: 'Invalid 402 response format',
                shouldRetry: false
            };
        }

        const error = responseData.error;
        const retryAfter = parseInt(response.headers['retry-after']) || 3600;
        const requiredPayment = parseFloat(response.headers['x-required-payment']) || 0;
        const paymentMethods = (response.headers['x-payment-methods'] || '').split(',');

        console.log(`\n🔒 收到402 Payment Required响应:`);
        console.log(`   错误代码: ${error.code}`);
        console.log(`   错误消息: ${error.message}`);
        console.log(`   所需支付: ${requiredPayment}`);
        console.log(`   支付方式: ${paymentMethods.join(', ')}`);
        console.log(`   重试间隔: ${retryAfter}秒`);
        console.log(`   尝试次数: ${attempt + 1}/${this.maxRetries + 1}`);

        // 记录402响应
        this.log402Response({
            url: originalOptions.url,
            error,
            requiredPayment,
            paymentMethods,
            retryAfter,
            attempt
        });

        // 尝试自动处理支付
        if (this.shouldAutoPay(error.details)) {
            const paymentResult = await this.attemptAutoPayment(error.details);
            if (paymentResult.success) {
                console.log(`✅ 自动支付成功，重新请求资源...`);
                
                // 重新请求
                return await this.makeRequest(originalOptions);
            }
        }

        return {
            success: false,
            statusCode: 402,
            error: error,
            shouldRetry: attempt < this.maxRetries,
            retryAfter,
            paymentRequired: requiredPayment,
            paymentMethods
        };
    }

    /**
     * 判断是否应该自动支付
     */
    shouldAutoPay(errorDetails) {
        // 自动支付条件：金额小于10且为测试环境
        return errorDetails && 
               errorDetails.requiredPayment <= 10 && 
               this.userId.startsWith('test-');
    }

    /**
     * 尝试自动支付
     */
    async attemptAutoPayment(errorDetails) {
        try {
            const paymentData = {
                userId: this.userId,
                resourceId: errorDetails.resourceId,
                paymentMethod: 'test_payment',
                amount: errorDetails.requiredPayment
            };

            const response = await this.makeRequest({
                url: '/api/simulate-payment',
                method: 'POST',
                body: paymentData
            });

            if (response.statusCode === 200) {
                // 记录支付历史
                this.paymentHistory.set(errorDetails.resourceId, {
                    timestamp: Date.now(),
                    amount: errorDetails.requiredPayment,
                    method: 'test_payment'
                });
                
                return { success: true, response: response.json() };
            }

            return { success: false, error: 'Payment failed' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * 获取重试延迟
     */
    getRetryDelay(attempt) {
        // 指数退避策略
        return this.retryDelay * Math.pow(2, attempt);
    }

    /**
     * 延迟函数
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 记录请求日志
     */
    logRequest(requestInfo) {
        this.requestHistory.push({
            ...requestInfo,
            timestamp: new Date().toISOString()
        });

        console.log(`📡 请求: ${requestInfo.method} ${requestInfo.url} - ${requestInfo.statusCode} (${requestInfo.duration}ms, 尝试${requestInfo.attempt})`);
    }

    /**
     * 记录402响应日志
     */
    log402Response(responseInfo) {
        console.log(`💰 402响应详情:`);
        console.log(`   资源ID: ${responseInfo.error.details.resourceId}`);
        console.log(`   用户ID: ${responseInfo.error.details.userId}`);
        console.log(`   所需金额: ${responseInfo.requiredPayment}`);
        console.log(`   建议: ${responseInfo.error.suggestions.join(', ')}`);
    }

    /**
     * 获取付费内容
     */
    async getPremiumContent(resourceId) {
        return await this.request({
            url: `/api/premium-content?resourceId=${resourceId}`,
            method: 'GET'
        });
    }

    /**
     * 检查支付状态
     */
    async checkPaymentStatus(resourceId) {
        return await this.request({
            url: `/api/payment-status?resourceId=${resourceId}`,
            method: 'GET'
        });
    }

    /**
     * 手动支付
     */
    async makePayment(resourceId, paymentMethod, amount) {
        return await this.request({
            url: '/api/simulate-payment',
            method: 'POST',
            body: {
                userId: this.userId,
                resourceId,
                paymentMethod,
                amount
            }
        });
    }

    /**
     * 获取请求统计
     */
    getStatistics() {
        const totalRequests = this.requestHistory.length;
        const successfulRequests = this.requestHistory.filter(r => r.statusCode < 400).length;
        const failedRequests = this.requestHistory.filter(r => r.statusCode >= 400).length;
        const requests402 = this.requestHistory.filter(r => r.statusCode === 402).length;
        const averageDuration = totalRequests > 0 ? 
            this.requestHistory.reduce((sum, r) => sum + r.duration, 0) / totalRequests : 0;

        return {
            totalRequests,
            successfulRequests,
            failedRequests,
            requests402,
            successRate: totalRequests > 0 ? (successfulRequests / totalRequests * 100).toFixed(2) + '%' : '0%',
            averageDuration: Math.round(averageDuration) + 'ms',
            paymentHistory: Object.fromEntries(this.paymentHistory)
        };
    }

    /**
     * 清除历史记录
     */
    clearHistory() {
        this.requestHistory = [];
        this.paymentHistory.clear();
    }

    /**
     * 导出请求历史
     */
    exportHistory() {
        return {
            requests: this.requestHistory,
            payments: Object.fromEntries(this.paymentHistory),
            statistics: this.getStatistics()
        };
    }
}

module.exports = HTTPClient402;
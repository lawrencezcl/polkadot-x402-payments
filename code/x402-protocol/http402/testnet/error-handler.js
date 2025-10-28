/**
 * HTTP 402 错误处理和重试机制
 * 实现复杂的错误处理逻辑、重试策略和恢复机制
 */

class HTTP402ErrorHandler {
    constructor(options = {}) {
        this.maxRetries = options.maxRetries || 3;
        this.baseDelay = options.baseDelay || 1000;
        this.maxDelay = options.maxDelay || 30000;
        this.jitter = options.jitter !== false; // 是否添加随机抖动
        this.backoffStrategy = options.backoffStrategy || 'exponential'; // exponential, linear, fixed
        this.retryableStatuses = options.retryableStatuses || [402, 429, 500, 502, 503, 504];
        
        // 错误统计
        this.errorStats = {
            totalErrors: 0,
            errorsByCode: new Map(),
            retryAttempts: 0,
            successfulRetries: 0,
            failedRetries: 0
        };

        // 重试历史
        this.retryHistory = [];
    }

    /**
     * 处理HTTP响应错误
     */
    async handleError(response, context = {}) {
        const { url, method, attempt = 1 } = context;
        const statusCode = response.statusCode;

        this.errorStats.totalErrors++;
        this.incrementErrorCount(statusCode);

        console.log(`\n❌ 错误处理: ${method} ${url}`);
        console.log(`   状态码: ${statusCode}`);
        console.log(`   尝试次数: ${attempt}/${this.maxRetries + 1}`);

        // 根据状态码分类处理
        switch (statusCode) {
            case 402:
                return await this.handle402Error(response, context);
            case 429:
                return await this.handle429Error(response, context);
            case 500:
            case 502:
            case 503:
            case 504:
                return await this.handleServerError(response, context);
            default:
                return await this.handleGenericError(response, context);
        }
    }

    /**
     * 处理402 Payment Required错误
     */
    async handle402Error(response, context) {
        const responseData = response.json();
        const error = responseData?.error;
        
        if (!error) {
            return {
                shouldRetry: false,
                reason: 'Invalid 402 response format',
                action: 'abort'
            };
        }

        const retryAfter = parseInt(response.headers['retry-after']) || 3600;
        const requiredPayment = parseFloat(response.headers['x-required-payment']) || 0;

        console.log(`💰 402 Payment Required 处理:`);
        console.log(`   错误消息: ${error.message}`);
        console.log(`   所需支付: ${requiredPayment}`);
        console.log(`   重试间隔: ${retryAfter}秒`);

        // 记录402错误
        this.recordError('402', {
            url: context.url,
            requiredPayment,
            retryAfter,
            errorDetails: error.details
        });

        // 判断是否应该重试
        const shouldRetry = this.shouldRetry402(error, context.attempt);
        const retryDelay = shouldRetry ? this.calculateRetryDelay(context.attempt, retryAfter) : 0;

        return {
            shouldRetry,
            reason: shouldRetry ? 'Payment required, will retry after payment or delay' : 'Max retries reached',
            retryDelay,
            action: shouldRetry ? 'retry' : 'abort',
            paymentRequired: requiredPayment,
            errorDetails: error
        };
    }

    /**
     * 处理429 Too Many Requests错误
     */
    async handle429Error(response, context) {
        const retryAfter = parseInt(response.headers['retry-after']) || 60;
        
        console.log(`⏱️ 429 Too Many Requests 处理:`);
        console.log(`   重试间隔: ${retryAfter}秒`);

        this.recordError('429', {
            url: context.url,
            retryAfter
        });

        const shouldRetry = context.attempt <= this.maxRetries;
        const retryDelay = shouldRetry ? Math.max(retryAfter * 1000, this.calculateRetryDelay(context.attempt)) : 0;

        return {
            shouldRetry,
            reason: 'Rate limited, waiting before retry',
            retryDelay,
            action: shouldRetry ? 'retry' : 'abort'
        };
    }

    /**
     * 处理服务器错误（5xx）
     */
    async handleServerError(response, context) {
        const statusCode = response.statusCode;
        
        console.log(`🔧 ${statusCode} 服务器错误处理:`);
        console.log(`   错误详情: ${response.body}`);

        this.recordError(statusCode.toString(), {
            url: context.url,
            responseBody: response.body
        });

        const shouldRetry = context.attempt <= this.maxRetries;
        const retryDelay = shouldRetry ? this.calculateRetryDelay(context.attempt) : 0;

        return {
            shouldRetry,
            reason: 'Server error, retrying with backoff',
            retryDelay,
            action: shouldRetry ? 'retry' : 'abort'
        };
    }

    /**
     * 处理通用错误
     */
    async handleGenericError(response, context) {
        console.log(`❓ 通用错误处理: ${response.statusCode}`);
        
        const shouldRetry = this.retryableStatuses.includes(response.statusCode) && 
                          context.attempt <= this.maxRetries;
        
        return {
            shouldRetry,
            reason: `Unhandled error status: ${response.statusCode}`,
            retryDelay: shouldRetry ? this.calculateRetryDelay(context.attempt) : 0,
            action: shouldRetry ? 'retry' : 'abort'
        };
    }

    /**
     * 判断是否应该重试402错误
     */
    shouldRetry402(error, attempt) {
        // 不重试的情况：
        // 1. 超过最大重试次数
        // 2. 支付金额过高（>$100）
        // 3. 用户拒绝支付
        
        if (attempt > this.maxRetries) {
            return false;
        }

        const requiredPayment = error?.details?.requiredPayment || 0;
        if (requiredPayment > 100) {
            return false;
        }

        // 可以重试的情况：
        // 1. 支付金额较低
        // 2. 还在重试次数范围内
        // 3. 有自动支付选项
        
        return requiredPayment <= 10 || attempt <= 2;
    }

    /**
     * 计算重试延迟
     */
    calculateRetryDelay(attempt, maxDelay = null) {
        let delay;

        switch (this.backoffStrategy) {
            case 'exponential':
                delay = this.baseDelay * Math.pow(2, attempt - 1);
                break;
            case 'linear':
                delay = this.baseDelay * attempt;
                break;
            case 'fixed':
                delay = this.baseDelay;
                break;
            default:
                delay = this.baseDelay * Math.pow(2, attempt - 1);
        }

        // 限制最大延迟
        const effectiveMaxDelay = maxDelay ? maxDelay * 1000 : this.maxDelay;
        delay = Math.min(delay, effectiveMaxDelay);

        // 添加随机抖动
        if (this.jitter) {
            const jitterRange = delay * 0.1; // 10%的抖动
            delay += (Math.random() - 0.5) * 2 * jitterRange;
        }

        return Math.max(delay, 0);
    }

    /**
     * 记录错误统计
     */
    incrementErrorCount(statusCode) {
        const current = this.errorStats.errorsByCode.get(statusCode) || 0;
        this.errorStats.errorsByCode.set(statusCode, current + 1);
    }

    /**
     * 记录错误详情
     */
    recordError(errorCode, details) {
        this.retryHistory.push({
            errorCode,
            timestamp: new Date().toISOString(),
            ...details
        });
    }

    /**
     * 记录重试尝试
     */
    recordRetryAttempt(success = true) {
        this.errorStats.retryAttempts++;
        if (success) {
            this.errorStats.successfulRetries++;
        } else {
            this.errorStats.failedRetries++;
        }
    }

    /**
     * 批量重试机制
     */
    async batchRetry(requests, options = {}) {
        const results = [];
        const concurrency = options.concurrency || 5;
        const delayBetweenBatches = options.delayBetweenBatches || 1000;

        for (let i = 0; i < requests.length; i += concurrency) {
            const batch = requests.slice(i, i + concurrency);
            const batchPromises = batch.map(async (request, index) => {
                try {
                    const result = await this.retryRequest(request);
                    return { success: true, request, result };
                } catch (error) {
                    return { success: false, request, error: error.message };
                }
            });

            const batchResults = await Promise.all(batchPromises);
            results.push(...batchResults);

            // 批次间延迟
            if (i + concurrency < requests.length) {
                await this.delay(delayBetweenBatches);
            }
        }

        return results;
    }

    /**
     * 单个请求重试
     */
    async retryRequest(request, attempt = 1) {
        try {
            const response = await request.execute();
            
            if (response.statusCode >= 400) {
                const errorResult = await this.handleError(response, {
                    ...request.context,
                    attempt
                });

                if (errorResult.shouldRetry && attempt <= this.maxRetries) {
                    this.recordRetryAttempt(false);
                    
                    // 等待重试延迟
                    await this.delay(errorResult.retryDelay);
                    
                    // 递归重试
                    return await this.retryRequest(request, attempt + 1);
                } else {
                    throw new Error(`Request failed: ${errorResult.reason}`);
                }
            }

            this.recordRetryAttempt(true);
            return response;
        } catch (error) {
            if (attempt <= this.maxRetries) {
                this.recordRetryAttempt(false);
                await this.delay(this.calculateRetryDelay(attempt));
                return await this.retryRequest(request, attempt + 1);
            }
            throw error;
        }
    }

    /**
     * 延迟函数
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * 获取错误统计信息
     */
    getErrorStatistics() {
        const errorBreakdown = Object.fromEntries(this.errorStats.errorsByCode);
        const retrySuccessRate = this.errorStats.retryAttempts > 0 ? 
            (this.errorStats.successfulRetries / this.errorStats.retryAttempts * 100).toFixed(2) + '%' : '0%';

        return {
            totalErrors: this.errorStats.totalErrors,
            errorBreakdown,
            retryStats: {
                totalAttempts: this.errorStats.retryAttempts,
                successful: this.errorStats.successfulRetries,
                failed: this.errorStats.failedRetries,
                successRate: retrySuccessRate
            },
            recentErrors: this.retryHistory.slice(-10) // 最近10个错误
        };
    }

    /**
     * 重置统计信息
     */
    resetStatistics() {
        this.errorStats = {
            totalErrors: 0,
            errorsByCode: new Map(),
            retryAttempts: 0,
            successfulRetries: 0,
            failedRetries: 0
        };
        this.retryHistory = [];
    }

    /**
     * 导出错误报告
     */
    exportErrorReport() {
        return {
            statistics: this.getErrorStatistics(),
            retryHistory: this.retryHistory,
            configuration: {
                maxRetries: this.maxRetries,
                baseDelay: this.baseDelay,
                maxDelay: this.maxDelay,
                backoffStrategy: this.backoffStrategy,
                jitter: this.jitter
            }
        };
    }
}

module.exports = HTTP402ErrorHandler;
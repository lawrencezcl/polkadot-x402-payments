/**
 * HTTP 402 测试套件配置文件
 * 集中管理所有配置参数
 */

module.exports = {
    // 服务器配置
    server: {
        port: 8080,
        host: 'localhost',
        timeout: 30000,
        maxConnections: 1000,
        cors: {
            origin: '*',
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization', 'X-User-ID', 'X-Payment-Token']
        }
    },

    // 客户端配置
    client: {
        baseURL: 'http://localhost:8080',
        timeout: 10000,
        maxRetries: 3,
        retryDelay: 1000,
        userId: 'test-user-001',
        paymentToken: null,
        defaultHeaders: {
            'User-Agent': 'HTTP-402-Client/1.0',
            'Accept': 'application/json'
        }
    },

    // 错误处理器配置
    errorHandler: {
        maxRetries: 3,
        baseDelay: 1000,
        maxDelay: 30000,
        backoffStrategy: 'exponential', // exponential, linear, fixed
        jitter: true,
        retryableStatuses: [402, 429, 500, 502, 503, 504],
        nonRetryableStatuses: [400, 401, 403, 404]
    },

    // 测试配置
    test: {
        // 测试资源配置
        resources: {
            free: {
                id: 'free-resource',
                requiredPayment: 0,
                description: '免费资源'
            },
            lowCost: {
                id: 'low-cost-premium',
                requiredPayment: 2.50,
                description: '低价付费资源'
            },
            mediumCost: {
                id: 'medium-cost-premium',
                requiredPayment: 9.99,
                description: '中价付费资源'
            },
            highCost: {
                id: 'high-cost-premium',
                requiredPayment: 99.99,
                description: '高价付费资源'
            }
        },

        // 测试用户配置
        users: {
            freeUser: {
                id: 'free-user',
                paymentHistory: []
            },
            paidUser: {
                id: 'paid-user',
                paymentHistory: []
            }
        },

        // 测试场景配置
        scenarios: {
            basicAccess: {
                enabled: true,
                timeout: 5000
            },
            paymentFlow: {
                enabled: true,
                timeout: 10000,
                autoPaymentThreshold: 10.0
            },
            errorHandling: {
                enabled: true,
                timeout: 15000,
                maxRetries: 3
            },
            performance: {
                enabled: true,
                concurrentUsers: 5,
                requestsPerUser: 10,
                timeout: 30000
            },
            security: {
                enabled: true,
                timeout: 5000,
                checkCORS: true,
                checkSensitiveData: true
            }
        }
    },

    // 验证配置
    validation: {
        // 必需的头部信息
        requiredHeaders: [
            'content-type',
            'x-error-code',
            'x-resource-id',
            'x-required-payment',
            'retry-after',
            'www-authenticate'
        ],

        // 响应体结构验证
        responseStructure: {
            error: {
                code: 402,
                status: 'Payment Required',
                message: 'string',
                details: {
                    resourceId: 'string',
                    userId: 'string',
                    requiredPayment: 'number',
                    timestamp: 'string'
                }
            },
            suggestions: 'array'
        },

        // 性能基准
        performance: {
            maxResponseTime: 1000, // ms
            minThroughput: 10, // requests/second
            maxErrorRate: 5 // percentage
        },

        // 安全检查
        security: {
            checkCORS: true,
            checkSensitiveData: true,
            checkUserAuth: true,
            allowedOrigins: ['*'],
            forbiddenHeaders: ['password', 'secret', 'private-key']
        }
    },

    // 支付配置
    payment: {
        // 支持的支付方式
        methods: [
            'credit_card',
            'paypal',
            'crypto',
            'bank_transfer',
            'test_payment'
        ],

        // 货币配置
        currency: {
            code: 'USD',
            symbol: '$',
            decimalPlaces: 2
        },

        // 自动支付配置
        autoPayment: {
            enabled: true,
            threshold: 10.0, // 自动支付的最高金额
            methods: ['test_payment'],
            users: ['test-*'] // 匹配用户ID模式
        },

        // 支付模拟配置
        simulation: {
            successRate: 0.95, // 95%成功率
            processingTime: 1000, // ms
            failureReasons: [
                'insufficient_funds',
                'card_declined',
                'network_error'
            ]
        }
    },

    // 日志配置
    logging: {
        level: 'info', // debug, info, warn, error
        format: 'json', // json, text
        output: 'console', // console, file, both
        file: {
            path: './logs',
            maxSize: '10MB',
            maxFiles: 5
        },
        includeStackTrace: false,
        includeHeaders: false,
        includeBody: false
    },

    // 报告配置
    reporting: {
        outputDirectory: './reports',
        formats: ['json', 'html'], // json, html, csv
        includeCharts: true,
        includeStatistics: true,
        includeRecommendations: true,
        
        // 报告内容配置
        sections: {
            summary: true,
            testResults: true,
            validationResults: true,
            performanceMetrics: true,
            errorAnalysis: true,
            recommendations: true
        }
    },

    // 环境配置
    environment: {
        name: 'test',
        debug: false,
        strict: false, // 严格模式，更严格的验证
        mockExternalServices: true,
        
        // 特定环境的配置覆盖
        overrides: {
            development: {
                logging: { level: 'debug' },
                test: { scenarios: { errorHandling: { maxRetries: 1 } } }
            },
            production: {
                logging: { level: 'warn' },
                payment: { autoPayment: { enabled: false } }
            }
        }
    },

    // 插件配置
    plugins: {
        enabled: [],
        loadPath: './plugins',
        config: {
            // 插件特定配置
        }
    },

    // 扩展配置
    extensions: {
        // 自定义头部
        customHeaders: {
            'X-Test-Environment': 'http402-test',
            'X-Client-Version': '1.0.0'
        },

        // 自定义中间件
        middleware: {
            requestLogging: true,
            responseTiming: true,
            errorCapture: true
        },

        // 集成配置
        integrations: {
            monitoring: {
                enabled: false,
                endpoint: null,
                apiKey: null
            },
            alerting: {
                enabled: false,
                email: null,
                slack: null
            }
        }
    },

    // 默认值
    defaults: {
        resourceId: 'default-resource',
        requiredPayment: 5.99,
        userId: 'anonymous',
        paymentMethod: 'test_payment',
        timeout: 5000,
        retries: 3
    },

    // 限制配置
    limits: {
        maxResourceIdLength: 100,
        maxPaymentAmount: 999999.99,
        minPaymentAmount: 0,
        maxRetries: 10,
        maxConcurrentRequests: 100,
        maxRequestSize: '1MB'
    },

    // 消息和文本
    messages: {
        zh: {
            errors: {
                payment_required: '此资源需要付费才能访问',
                payment_failed: '支付失败，请重试',
                access_denied: '访问被拒绝',
                resource_not_found: '资源不存在',
                invalid_request: '无效请求'
            },
            success: {
                payment_completed: '支付完成',
                access_granted: '访问已授权',
                resource_added: '资源添加成功'
            }
        },
        en: {
            errors: {
                payment_required: 'Payment required to access this resource',
                payment_failed: 'Payment failed, please try again',
                access_denied: 'Access denied',
                resource_not_found: 'Resource not found',
                invalid_request: 'Invalid request'
            },
            success: {
                payment_completed: 'Payment completed',
                access_granted: 'Access granted',
                resource_added: 'Resource added successfully'
            }
        }
    }
};
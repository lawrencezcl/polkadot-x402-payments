/**
 * HTTP 402 Payment Required 服务器端实现
 * 实现服务器端对402状态码的处理逻辑
 */

const http = require('http');
const url = require('url');

class HTTPServer402 {
    constructor(port = 8080) {
        this.port = port;
        this.server = null;
        this.paymentRequired = new Map(); // 存储需要付费的资源
        this.userPayments = new Map(); // 存储用户支付状态
    }

    /**
     * 创建HTTP服务器
     */
    createServer() {
        this.server = http.createServer((req, res) => {
            this.handleRequest(req, res);
        });
        return this.server;
    }

    /**
     * 处理HTTP请求
     */
    handleRequest(req, res) {
        const parsedUrl = url.parse(req.url, true);
        const path = parsedUrl.pathname;
        const method = req.method;

        // 添加CORS头部
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Payment-Token');

        if (method === 'OPTIONS') {
            res.writeHead(200);
            res.end();
            return;
        }

        // 路由处理
        switch (path) {
            case '/api/premium-content':
                this.handlePremiumContent(req, res);
                break;
            case '/api/payment-status':
                this.handlePaymentStatus(req, res);
                break;
            case '/api/simulate-payment':
                this.handleSimulatePayment(req, res);
                break;
            case '/api/admin/add-payment-resource':
                this.handleAddPaymentResource(req, res);
                break;
            default:
                this.handle404(req, res);
        }
    }

    /**
     * 处理需要付费的内容请求
     */
    handlePremiumContent(req, res) {
        const userId = this.getUserId(req);
        const resourceId = this.getResourceId(req);

        // 检查资源是否需要付费
        if (!this.paymentRequired.has(resourceId)) {
            this.sendResponse(res, 200, {
                status: 'success',
                message: '免费资源',
                data: { content: '这是免费内容', resourceId }
            });
            return;
        }

        // 检查用户是否已支付
        if (!this.userPayments.has(userId) || !this.userPayments.get(userId).has(resourceId)) {
            this.send402Response(res, {
                resourceId,
                userId,
                requiredPayment: this.paymentRequired.get(resourceId),
                paymentMethods: ['credit_card', 'paypal', 'crypto'],
                retryAfter: 3600, // 1小时后可以重试
                errorCode: 'PAYMENT_REQUIRED',
                message: '此资源需要付费才能访问'
            });
            return;
        }

        // 用户已支付，返回内容
        this.sendResponse(res, 200, {
            status: 'success',
            message: '付费内容',
            data: { 
                content: '这是付费内容',
                resourceId,
                accessLevel: 'premium'
            }
        });
    }

    /**
     * 发送HTTP 402响应
     */
    send402Response(res, options) {
        const {
            resourceId,
            userId,
            requiredPayment,
            paymentMethods,
            retryAfter,
            errorCode,
            message
        } = options;

        // 设置402状态码和相关的HTTP头部
        res.writeHead(402, {
            'Content-Type': 'application/json',
            'X-Error-Code': errorCode,
            'X-Resource-ID': resourceId,
            'X-User-ID': userId,
            'X-Required-Payment': requiredPayment.toString(),
            'X-Payment-Methods': paymentMethods.join(','),
            'Retry-After': retryAfter.toString(),
            'WWW-Authenticate': 'Payment realm="premium-content"',
            'X-402-Status': 'payment_required',
            'X-Retry-Possible': 'true'
        });

        const response = {
            error: {
                code: 402,
                status: 'Payment Required',
                message: message,
                details: {
                    resourceId,
                    userId,
                    requiredPayment,
                    paymentMethods,
                    retryAfter,
                    timestamp: new Date().toISOString()
                }
            },
            suggestions: [
                '请完成支付后重试',
                '支持的支付方式: ' + paymentMethods.join(', '),
                `重试时间: ${retryAfter}秒后`
            ]
        };

        res.end(JSON.stringify(response, null, 2));
    }

    /**
     * 处理支付状态查询
     */
    handlePaymentStatus(req, res) {
        const userId = this.getUserId(req);
        const resourceId = this.getResourceId(req);

        const hasPayment = this.userPayments.has(userId) && 
                          this.userPayments.get(userId).has(resourceId);

        this.sendResponse(res, 200, {
            status: 'success',
            data: {
                userId,
                resourceId,
                hasPayment,
                paymentStatus: hasPayment ? 'paid' : 'unpaid'
            }
        });
    }

    /**
     * 模拟支付处理
     */
    async handleSimulatePayment(req, res) {
        if (req.method !== 'POST') {
            this.sendResponse(res, 405, {
                error: 'Method Not Allowed'
            });
            return;
        }

        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });

        req.on('end', () => {
            try {
                const paymentData = JSON.parse(body);
                const { userId, resourceId, paymentMethod, amount } = paymentData;

                // 模拟支付处理
                if (!this.userPayments.has(userId)) {
                    this.userPayments.set(userId, new Map());
                }

                this.userPayments.get(userId).set(resourceId, {
                    paymentMethod,
                    amount,
                    timestamp: new Date().toISOString(),
                    transactionId: 'txn_' + Date.now()
                });

                this.sendResponse(res, 200, {
                    status: 'success',
                    message: '支付成功',
                    data: {
                        userId,
                        resourceId,
                        transactionId: 'txn_' + Date.now(),
                        amount
                    }
                });
            } catch (error) {
                this.sendResponse(res, 400, {
                    error: 'Invalid JSON'
                });
            }
        });
    }

    /**
     * 添加付费资源（管理员功能）
     */
    handleAddPaymentResource(req, res) {
        if (req.method !== 'POST') {
            this.sendResponse(res, 405, {
                error: 'Method Not Allowed'
            });
            return;
        }

        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });

        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { resourceId, requiredPayment } = data;

                this.paymentRequired.set(resourceId, requiredPayment);

                this.sendResponse(res, 200, {
                    status: 'success',
                    message: '付费资源添加成功',
                    data: { resourceId, requiredPayment }
                });
            } catch (error) {
                this.sendResponse(res, 400, {
                    error: 'Invalid JSON'
                });
            }
        });
    }

    /**
     * 404处理
     */
    handle404(req, res) {
        this.sendResponse(res, 404, {
            error: 'Not Found',
            message: '请求的资源不存在'
        });
    }

    /**
     * 通用响应发送
     */
    sendResponse(res, statusCode, data) {
        res.writeHead(statusCode, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify(data, null, 2));
    }

    /**
     * 获取用户ID
     */
    getUserId(req) {
        return req.headers['x-user-id'] || 'anonymous';
    }

    /**
     * 获取资源ID
     */
    getResourceId(req) {
        const parsedUrl = url.parse(req.url, true);
        return parsedUrl.query.resourceId || 'default';
    }

    /**
     * 启动服务器
     */
    start() {
        this.createServer();
        this.server.listen(this.port, () => {
            console.log(`HTTP 402服务器运行在端口 ${this.port}`);
            console.log(`访问 http://localhost:${this.port}/api/premium-content?resourceId=premium1`);
        });
    }

    /**
     * 停止服务器
     */
    stop() {
        if (this.server) {
            this.server.close();
            console.log('服务器已停止');
        }
    }
}

module.exports = HTTPServer402;
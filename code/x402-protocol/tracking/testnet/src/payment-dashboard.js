const express = require('express');
const path = require('path');
const fs = require('fs');

class PaymentDashboard {
    constructor(config, tracker, eventSystem, storage) {
        this.config = config;
        this.tracker = tracker;
        this.eventSystem = eventSystem;
        this.storage = storage;
        this.app = express();
        this.server = null;
        this.metrics = {
            requests: [],
            errors: [],
            performance: []
        };
        
        this.initializeMiddleware();
        this.initializeRoutes();
        this.initializeWebSocket();
        this.startMetricsCollector();
    }

    /**
     * 初始化中间件
     */
    initializeMiddleware() {
        this.app.use(express.static(path.join(__dirname, '../public')));
        this.app.use(express.json());
        this.app.use(express.urlencoded({ extended: true }));
    }

    /**
     * 初始化路由
     */
    initializeRoutes() {
        // 主页面
        this.app.get('/', this.serveMainPage.bind(this));
        
        // 仪表板页面
        this.app.get('/dashboard', this.serveDashboardPage.bind(this));
        
        // 实时数据API
        this.app.get('/api/realtime', this.getRealtimeData.bind(this));
        
        // 支付列表API
        this.app.get('/api/payments', this.getPaymentsAPI.bind(this));
        
        // 事件流API
        this.app.get('/api/events', this.getEventsAPI.bind(this));
        
        // 统计API
        this.app.get('/api/stats', this.getStatsAPI.bind(this));
        
        // 系统状态API
        this.app.get('/api/system', this.getSystemStatusAPI.bind(this));
    }

    /**
     * 初始化WebSocket
     */
    initializeWebSocket() {
        const WebSocket = require('ws');
        this.wss = new WebSocket.Server({ port: 8080 });
        
        this.wss.on('connection', (ws) => {
            console.log('仪表板客户端连接');
            
            // 发送初始数据
            ws.send(JSON.stringify({
                type: 'connection',
                message: '连接成功',
                timestamp: new Date().toISOString()
            }));
            
            // 定期发送实时数据
            ws.interval = setInterval(() => {
                this.sendRealtimeUpdate(ws);
            }, 5000);
            
            ws.on('close', () => {
                if (ws.interval) {
                    clearInterval(ws.interval);
                }
                console.log('仪表板客户端断开连接');
            });
        });
    }

    /**
     * 启动指标收集器
     */
    startMetricsCollector() {
        // 每分钟收集一次指标
        setInterval(() => {
            this.collectMetrics();
        }, 60000);
    }

    /**
     * 收集指标
     */
    collectMetrics() {
        const metrics = {
            timestamp: new Date().toISOString(),
            payments: {
                active: this.tracker.getActivePayments().length,
                by_status: this.tracker.getStatistics().by_status
            },
            events: {
                total: this.eventSystem.getEventStatistics().total_events,
                recent: this.eventSystem.getEventHistory(10).length
            },
            system: {
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                cpu: process.cpuUsage()
            }
        };

        this.metrics.performance.push(metrics);
        
        // 保留最近1小时的指标
        const oneHourAgo = Date.now() - 60 * 60 * 1000;
        this.metrics.performance = this.metrics.performance.filter(m => 
            new Date(m.timestamp).getTime() > oneHourAgo
        );
    }

    /**
     * 发送实时更新
     */
    sendRealtimeUpdate(ws) {
        try {
            const data = {
                type: 'realtime_update',
                timestamp: new Date().toISOString(),
                data: {
                    payments: this.tracker.getActivePayments(),
                    stats: this.tracker.getStatistics(),
                    events: this.eventSystem.getEventHistory(5)
                }
            };
            
            if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify(data));
            }
        } catch (error) {
            console.error('发送实时更新失败:', error);
        }
    }

    /**
     * 服务主页面
     */
    serveMainPage(req, res) {
        const html = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>支付状态追踪系统</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: #333;
            min-height: 100vh;
        }
        
        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }
        
        .header {
            text-align: center;
            color: white;
            margin-bottom: 40px;
        }
        
        .header h1 {
            font-size: 2.5rem;
            margin-bottom: 10px;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
        }
        
        .header p {
            font-size: 1.2rem;
            opacity: 0.9;
        }
        
        .dashboard-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 20px;
            margin-bottom: 40px;
        }
        
        .card {
            background: white;
            border-radius: 12px;
            padding: 24px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255,255,255,0.2);
            transition: transform 0.3s ease;
        }
        
        .card:hover {
            transform: translateY(-5px);
        }
        
        .card h3 {
            color: #4a5568;
            margin-bottom: 16px;
            font-size: 1.3rem;
        }
        
        .stat-number {
            font-size: 2.5rem;
            font-weight: bold;
            color: #667eea;
            margin-bottom: 8px;
        }
        
        .stat-label {
            color: #718096;
            font-size: 0.9rem;
        }
        
        .btn {
            display: inline-block;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 12px 24px;
            text-decoration: none;
            border-radius: 8px;
            transition: all 0.3s ease;
            border: none;
            cursor: pointer;
            font-size: 1rem;
        }
        
        .btn:hover {
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }
        
        .status-indicator {
            display: inline-block;
            width: 12px;
            height: 12px;
            border-radius: 50%;
            margin-right: 8px;
        }
        
        .status-online {
            background-color: #48bb78;
        }
        
        .status-offline {
            background-color: #f56565;
        }
        
        .features {
            background: white;
            border-radius: 12px;
            padding: 32px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
            margin-bottom: 40px;
        }
        
        .features h2 {
            color: #4a5568;
            margin-bottom: 24px;
            text-align: center;
        }
        
        .feature-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 24px;
        }
        
        .feature-item {
            text-align: center;
            padding: 20px;
        }
        
        .feature-icon {
            font-size: 3rem;
            margin-bottom: 16px;
        }
        
        .feature-title {
            font-weight: bold;
            color: #4a5568;
            margin-bottom: 8px;
        }
        
        .feature-desc {
            color: #718096;
            font-size: 0.9rem;
        }
        
        .footer {
            text-align: center;
            color: white;
            opacity: 0.8;
            margin-top: 40px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔄 支付状态追踪系统</h1>
            <p>X402 Protocol Testnet - 实时支付监控与状态管理</p>
        </div>
        
        <div class="dashboard-grid">
            <div class="card">
                <h3><span class="status-indicator status-online"></span>系统状态</h3>
                <div class="stat-number" id="system-status">正常</div>
                <div class="stat-label">运行时间: <span id="uptime">计算中...</span></div>
            </div>
            
            <div class="card">
                <h3>📊 活动支付</h3>
                <div class="stat-number" id="active-payments">0</div>
                <div class="stat-label">正在追踪的支付数量</div>
            </div>
            
            <div class="card">
                <h3>⚡ 事件处理</h3>
                <div class="stat-number" id="events-processed">0</div>
                <div class="stat-label">已处理事件总数</div>
            </div>
            
            <div class="card">
                <h3>💾 数据库</h3>
                <div class="stat-number" id="db-status">正常</div>
                <div class="stat-label">数据库连接状态</div>
            </div>
        </div>
        
        <div class="features">
            <h2>🚀 系统功能</h2>
            <div class="feature-grid">
                <div class="feature-item">
                    <div class="feature-icon">📡</div>
                    <div class="feature-title">实时追踪</div>
                    <div class="feature-desc">实时监控支付状态变化，支持区块链确认数跟踪</div>
                </div>
                
                <div class="feature-item">
                    <div class="feature-icon">🔔</div>
                    <div class="feature-title">事件通知</div>
                    <div class="feature-desc">支持Webhook、邮件等多种通知方式</div>
                </div>
                
                <div class="feature-item">
                    <div class="feature-icon">📈</div>
                    <div class="feature-title">数据统计</div>
                    <div class="feature-desc">完整的支付统计和趋势分析</div>
                </div>
                
                <div class="feature-item">
                    <div class="feature-icon">🔒</div>
                    <div class="feature-title">安全可靠</div>
                    <div class="feature-desc">数据持久化存储，自动备份机制</div>
                </div>
            </div>
        </div>
        
        <div style="text-align: center;">
            <a href="/dashboard" class="btn">进入监控仪表板</a>
            <a href="/api/health" class="btn" style="margin-left: 16px;">API 健康检查</a>
        </div>
        
        <div class="footer">
            <p>&copy; 2025 X402 Protocol Payment Tracker. Testnet Environment.</p>
        </div>
    </div>
    
    <script>
        // 更新系统信息
        async function updateSystemInfo() {
            try {
                const response = await fetch('/api/system');
                const data = await response.json();
                
                if (data.success) {
                    document.getElementById('uptime').textContent = 
                        Math.floor(data.data.uptime / 3600) + '小时';
                }
            } catch (error) {
                console.error('获取系统信息失败:', error);
            }
        }
        
        // 更新统计数据
        async function updateStats() {
            try {
                const response = await fetch('/api/stats');
                const data = await response.json();
                
                if (data.success) {
                    document.getElementById('active-payments').textContent = 
                        data.data.tracking.total_active;
                    document.getElementById('events-processed').textContent = 
                        data.data.events.total_events;
                }
            } catch (error) {
                console.error('获取统计数据失败:', error);
            }
        }
        
        // 定期更新
        setInterval(() => {
            updateSystemInfo();
            updateStats();
        }, 10000);
        
        // 页面加载时更新
        updateSystemInfo();
        updateStats();
    </script>
</body>
</html>
        `;
        
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
    }

    /**
     * 服务仪表板页面
     */
    serveDashboardPage(req, res) {
        const html = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>支付监控仪表板</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: #f7fafc;
            color: #2d3748;
        }
        
        .header {
            background: white;
            padding: 16px 24px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .header h1 {
            color: #2d3748;
            font-size: 1.5rem;
        }
        
        .nav-links {
            display: flex;
            gap: 16px;
        }
        
        .nav-links a {
            color: #4a5568;
            text-decoration: none;
            padding: 8px 16px;
            border-radius: 6px;
            transition: background 0.2s;
        }
        
        .nav-links a:hover {
            background: #edf2f7;
        }
        
        .container {
            max-width: 1400px;
            margin: 0 auto;
            padding: 24px;
        }
        
        .dashboard-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 24px;
            margin-bottom: 24px;
        }
        
        .card {
            background: white;
            border-radius: 8px;
            padding: 24px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        
        .card h3 {
            color: #2d3748;
            margin-bottom: 16px;
            font-size: 1.1rem;
        }
        
        .stat-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 16px;
        }
        
        .stat-item {
            text-align: center;
        }
        
        .stat-number {
            font-size: 2rem;
            font-weight: bold;
            color: #3182ce;
        }
        
        .stat-label {
            color: #718096;
            font-size: 0.875rem;
        }
        
        .table-container {
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        
        .table {
            width: 100%;
            border-collapse: collapse;
        }
        
        .table th,
        .table td {
            padding: 12px 16px;
            text-align: left;
            border-bottom: 1px solid #e2e8f0;
        }
        
        .table th {
            background: #f7fafc;
            font-weight: 600;
            color: #4a5568;
        }
        
        .status-badge {
            display: inline-block;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 0.75rem;
            font-weight: 600;
            text-transform: uppercase;
        }
        
        .status-pending {
            background: #fef5e7;
            color: #d69e2e;
        }
        
        .status-confirmed {
            background: #e6fffa;
            color: #319795;
        }
        
        .status-completed {
            background: #f0fff4;
            color: #38a169;
        }
        
        .status-failed {
            background: #fed7d7;
            color: #e53e3e;
        }
        
        .refresh-btn {
            background: #3182ce;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 0.875rem;
        }
        
        .refresh-btn:hover {
            background: #2c5282;
        }
        
        .loading {
            text-align: center;
            padding: 40px;
            color: #718096;
        }
        
        .error {
            background: #fed7d7;
            color: #c53030;
            padding: 16px;
            border-radius: 6px;
            margin-bottom: 16px;
        }
        
        .success {
            background: #c6f6d5;
            color: #22543d;
            padding: 16px;
            border-radius: 6px;
            margin-bottom: 16px;
        }
        
        .chart-container {
            height: 300px;
            margin-top: 16px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🔍 支付监控仪表板</h1>
        <div class="nav-links">
            <a href="/">首页</a>
            <a href="/api/health">API状态</a>
            <button class="refresh-btn" onclick="refreshData()">刷新数据</button>
        </div>
    </div>
    
    <div class="container">
        <!-- 实时统计 -->
        <div class="dashboard-grid">
            <div class="card">
                <h3>📊 实时统计</h3>
                <div class="stat-grid">
                    <div class="stat-item">
                        <div class="stat-number" id="total-payments">0</div>
                        <div class="stat-label">总支付数</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="active-tracked">0</div>
                        <div class="stat-label">活跃追踪</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="completed-today">0</div>
                        <div class="stat-label">今日完成</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="success-rate">0%</div>
                        <div class="stat-label">成功率</div>
                    </div>
                </div>
            </div>
            
            <div class="card">
                <h3>⚡ 事件处理</h3>
                <div class="stat-grid">
                    <div class="stat-item">
                        <div class="stat-number" id="events-total">0</div>
                        <div class="stat-label">事件总数</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="events-recent">0</div>
                        <div class="stat-label">最近事件</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="notifications-sent">0</div>
                        <div class="stat-label">通知已发送</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="error-rate">0%</div>
                        <div class="stat-label">错误率</div>
                    </div>
                </div>
            </div>
            
            <div class="card">
                <h3>💾 系统状态</h3>
                <div class="stat-grid">
                    <div class="stat-item">
                        <div class="stat-number" id="uptime-hours">0</div>
                        <div class="stat-label">运行时间(小时)</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="memory-usage">0</div>
                        <div class="stat-label">内存使用(MB)</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="db-connections">1</div>
                        <div class="stat-label">数据库连接</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-number" id="backup-status">正常</div>
                        <div class="stat-label">备份状态</div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- 支付列表 -->
        <div class="table-container">
            <div style="padding: 24px; border-bottom: 1px solid #e2e8f0;">
                <h3>💳 最近支付</h3>
            </div>
            <div id="payments-table">
                <div class="loading">加载中...</div>
            </div>
        </div>
        
        <!-- 事件日志 -->
        <div class="table-container" style="margin-top: 24px;">
            <div style="padding: 24px; border-bottom: 1px solid #e2e8f0;">
                <h3>📋 事件日志</h3>
            </div>
            <div id="events-table">
                <div class="loading">加载中...</div>
            </div>
        </div>
    </div>
    
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script>
        let ws = null;
        let refreshInterval = null;
        
        // WebSocket连接
        function connectWebSocket() {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            ws = new WebSocket(protocol + '//' + window.location.host + ':8080');
            
            ws.onopen = function() {
                console.log('WebSocket连接已建立');
            };
            
            ws.onmessage = function(event) {
                const data = JSON.parse(event.data);
                if (data.type === 'realtime_update') {
                    updateDashboard(data.data);
                }
            };
            
            ws.onclose = function() {
                console.log('WebSocket连接已断开，5秒后重连');
                setTimeout(connectWebSocket, 5000);
            };
            
            ws.onerror = function(error) {
                console.error('WebSocket错误:', error);
            };
        }
        
        // 获取实时数据
        async function fetchRealtimeData() {
            try {
                const response = await fetch('/api/realtime');
                const data = await response.json();
                
                if (data.success) {
                    updateDashboard(data.data);
                }
            } catch (error) {
                console.error('获取实时数据失败:', error);
            }
        }
        
        // 更新仪表板
        function updateDashboard(data) {
            // 更新统计数字
            if (data.stats) {
                document.getElementById('total-payments').textContent = data.stats.total_active || 0;
                document.getElementById('active-tracked').textContent = data.stats.total_active || 0;
            }
            
            // 更新支付列表
            if (data.payments) {
                updatePaymentsTable(data.payments);
            }
            
            // 更新事件列表
            if (data.events) {
                updateEventsTable(data.events);
            }
        }
        
        // 更新支付表格
        function updatePaymentsTable(payments) {
            const container = document.getElementById('payments-table');
            
            if (payments.length === 0) {
                container.innerHTML = '<div style="padding: 40px; text-align: center; color: #718096;">暂无支付数据</div>';
                return;
            }
            
            let html = '<table class="table"><thead><tr>';
            html += '<th>支付ID</th><th>状态</th><th>确认数</th><th>创建时间</th><th>更新时间</th>';
            html += '</tr></thead><tbody>';
            
            payments.slice(0, 10).forEach(payment => {
                html += '<tr>';
                html += '<td>' + payment.id + '</td>';
                html += '<td><span class="status-badge status-' + payment.status + '">' + payment.status + '</span></td>';
                html += '<td>' + payment.confirmances + '/' + payment.required_confirmances + '</td>';
                html += '<td>' + new Date(payment.created_at).toLocaleString() + '</td>';
                html += '<td>' + new Date(payment.updated_at).toLocaleString() + '</td>';
                html += '</tr>';
            });
            
            html += '</tbody></table>';
            container.innerHTML = html;
        }
        
        // 更新事件表格
        function updateEventsTable(events) {
            const container = document.getElementById('events-table');
            
            if (events.length === 0) {
                container.innerHTML = '<div style="padding: 40px; text-align: center; color: #718096;">暂无事件数据</div>';
                return;
            }
            
            let html = '<table class="table"><thead><tr>';
            html += '<th>时间</th><th>事件类型</th><th>支付ID</th><th>数据</th>';
            html += '</tr></thead><tbody>';
            
            events.slice(0, 10).forEach(event => {
                html += '<tr>';
                html += '<td>' + new Date(event.timestamp).toLocaleString() + '</td>';
                html += '<td>' + event.event + '</td>';
                html += '<td>' + (event.data?.paymentId || 'N/A') + '</td>';
                html += '<td>' + JSON.stringify(event.data).substring(0, 50) + '...</td>';
                html += '</tr>';
            });
            
            html += '</tbody></table>';
            container.innerHTML = html;
        }
        
        // 刷新数据
        function refreshData() {
            fetchRealtimeData();
        }
        
        // 初始化
        document.addEventListener('DOMContentLoaded', function() {
            connectWebSocket();
            fetchRealtimeData();
            
            // 每30秒刷新一次
            refreshInterval = setInterval(fetchRealtimeData, 30000);
        });
        
        // 页面卸载时清理
        window.addEventListener('beforeunload', function() {
            if (ws) {
                ws.close();
            }
            if (refreshInterval) {
                clearInterval(refreshInterval);
            }
        });
    </script>
</body>
</html>
        `;
        
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
    }

    /**
     * 获取实时数据API
     */
    async getRealtimeData(req, res) {
        try {
            const data = {
                payments: this.tracker.getActivePayments(),
                stats: this.tracker.getStatistics(),
                events: this.eventSystem.getEventHistory(20),
                system: {
                    uptime: process.uptime(),
                    memory: process.memoryUsage(),
                    timestamp: new Date().toISOString()
                }
            };

            res.json({
                success: true,
                data
            });

        } catch (error) {
            console.error('获取实时数据失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取实时数据失败',
                details: error.message
            });
        }
    }

    /**
     * 获取支付API
     */
    async getPaymentsAPI(req, res) {
        try {
            const { limit = 20, status } = req.query;
            
            let payments = this.tracker.getActivePayments();
            
            if (status) {
                payments = payments.filter(p => p.status === status);
            }
            
            payments = payments.slice(0, parseInt(limit));

            res.json({
                success: true,
                data: payments
            });

        } catch (error) {
            console.error('获取支付列表失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取支付列表失败',
                details: error.message
            });
        }
    }

    /**
     * 获取事件API
     */
    async getEventsAPI(req, res) {
        try {
            const { limit = 20 } = req.query;
            
            const events = this.eventSystem.getEventHistory(parseInt(limit));

            res.json({
                success: true,
                data: events
            });

        } catch (error) {
            console.error('获取事件列表失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取事件列表失败',
                details: error.message
            });
        }
    }

    /**
     * 获取统计API
     */
    async getStatsAPI(req, res) {
        try {
            const stats = {
                tracking: this.tracker.getStatistics(),
                events: this.eventSystem.getEventStatistics(),
                system: {
                    uptime: process.uptime(),
                    memory: process.memoryUsage(),
                    cpu: process.cpuUsage()
                }
            };

            res.json({
                success: true,
                data: stats
            });

        } catch (error) {
            console.error('获取统计失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取统计失败',
                details: error.message
            });
        }
    }

    /**
     * 获取系统状态API
     */
    async getSystemStatusAPI(req, res) {
        try {
            const status = {
                status: 'healthy',
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                cpu: process.cpuUsage(),
                components: {
                    tracker: 'healthy',
                    eventSystem: 'healthy',
                    storage: 'healthy'
                }
            };

            res.json({
                success: true,
                data: status
            });

        } catch (error) {
            console.error('获取系统状态失败:', error);
            res.status(500).json({
                error: 'Internal Server Error',
                message: '获取系统状态失败',
                details: error.message
            });
        }
    }

    /**
     * 启动仪表板服务器
     */
    async start() {
        return new Promise((resolve, reject) => {
            try {
                const port = this.config.monitoring?.metrics_port || 8080;
                
                this.server = this.app.listen(port, () => {
                    console.log(`支付监控仪表板启动: http://localhost:${port}`);
                    resolve(this.server);
                });

            } catch (error) {
                console.error('启动仪表板服务器失败:', error);
                reject(error);
            }
        });
    }

    /**
     * 停止仪表板服务器
     */
    async stop() {
        return new Promise((resolve) => {
            if (this.server) {
                this.server.close(() => {
                    console.log('仪表板服务器已停止');
                    resolve();
                });
            } else {
                resolve();
            }
            
            if (this.wss) {
                this.wss.close();
            }
        });
    }
}

module.exports = PaymentDashboard;
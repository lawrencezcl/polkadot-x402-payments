/**
 * 路由管理界面
 */
import express from 'express';
import path from 'path';

export class RoutingDashboard {
  private app: express.Application;

  constructor() {
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
  }

  private setupMiddleware(): void {
    this.app.use(express.static(path.join(__dirname, '../../public')));
    this.app.use(express.json());
  }

  private setupRoutes(): void {
    // 主页面
    this.app.get('/', (req, res) => {
      res.send(this.getDashboardHTML());
    });

    // 实时监控页面
    this.app.get('/monitoring', (req, res) => {
      res.send(this.getMonitoringHTML());
    });

    // 路由管理页面
    this.app.get('/routing', (req, res) => {
      res.send(this.getRoutingHTML());
    });

    // 性能分析页面
    this.app.get('/performance', (req, res) => {
      res.send(this.getPerformanceHTML());
    });

    // 故障转移页面
    this.app.get('/failover', (req, res) => {
      res.send(this.getFailoverHTML());
    });

    // 配置页面
    this.app.get('/config', (req, res) => {
      res.send(this.getConfigHTML());
    });
  }

  private getDashboardHTML(): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>跨链路由管理系统</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://cdn.socket.io/4.7.2/socket.io.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        .status-indicator { width: 12px; height: 12px; border-radius: 50%; display: inline-block; }
        .status-online { background-color: #10b981; }
        .status-offline { background-color: #ef4444; }
        .status-degraded { background-color: #f59e0b; }
        .metric-card { transition: all 0.3s ease; }
        .metric-card:hover { transform: translateY(-2px); box-shadow: 0 10px 25px rgba(0,0,0,0.1); }
    </style>
</head>
<body class="bg-gray-50">
    <!-- 导航栏 -->
    <nav class="bg-white shadow-lg">
        <div class="max-w-7xl mx-auto px-4">
            <div class="flex justify-between h-16">
                <div class="flex items-center">
                    <h1 class="text-xl font-bold text-gray-900">跨链路由管理系统</h1>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">概览</a>
                    <a href="/monitoring" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">监控</a>
                    <a href="/routing" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">路由</a>
                    <a href="/performance" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">性能</a>
                    <a href="/failover" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">故障转移</a>
                    <a href="/config" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">配置</a>
                </div>
            </div>
        </div>
    </nav>

    <!-- 主要内容 -->
    <main class="max-w-7xl mx-auto py-6 px-4">
        <!-- 状态概览 -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div class="metric-card bg-white rounded-lg shadow p-6">
                <div class="flex items-center">
                    <div class="flex-shrink-0">
                        <div class="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                            <svg class="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"></path>
                            </svg>
                        </div>
                    </div>
                    <div class="ml-5 w-0 flex-1">
                        <dl>
                            <dt class="text-sm font-medium text-gray-500 truncate">活跃路径</dt>
                            <dd class="text-lg font-medium text-gray-900" id="active-paths">12</dd>
                        </dl>
                    </div>
                </div>
            </div>

            <div class="metric-card bg-white rounded-lg shadow p-6">
                <div class="flex items-center">
                    <div class="flex-shrink-0">
                        <div class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <svg class="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z"></path>
                            </svg>
                        </div>
                    </div>
                    <div class="ml-5 w-0 flex-1">
                        <dl>
                            <dt class="text-sm font-medium text-gray-500 truncate">今日路由</dt>
                            <dd class="text-lg font-medium text-gray-900" id="daily-routes">1,234</dd>
                        </dl>
                    </div>
                </div>
            </div>

            <div class="metric-card bg-white rounded-lg shadow p-6">
                <div class="flex items-center">
                    <div class="flex-shrink-0">
                        <div class="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                            <svg class="w-5 h-5 text-yellow-600" fill="currentColor" viewBox="0 0 20 20">
                                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clip-rule="evenodd"></path>
                            </svg>
                        </div>
                    </div>
                    <div class="ml-5 w-0 flex-1">
                        <dl>
                            <dt class="text-sm font-medium text-gray-500 truncate">平均延迟</dt>
                            <dd class="text-lg font-medium text-gray-900" id="avg-latency">2.3s</dd>
                        </dl>
                    </div>
                </div>
            </div>

            <div class="metric-card bg-white rounded-lg shadow p-6">
                <div class="flex items-center">
                    <div class="flex-shrink-0">
                        <div class="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                            <svg class="w-5 h-5 text-purple-600" fill="currentColor" viewBox="0 0 20 20">
                                <path fill-rule="evenodd" d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" clip-rule="evenodd"></path>
                            </svg>
                        </div>
                    </div>
                    <div class="ml-5 w-0 flex-1">
                        <dl>
                            <dt class="text-sm font-medium text-gray-500 truncate">成功率</dt>
                            <dd class="text-lg font-medium text-gray-900" id="success-rate">99.2%</dd>
                        </dl>
                    </div>
                </div>
            </div>
        </div>

        <!-- 实时图表 -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <div class="bg-white rounded-lg shadow p-6">
                <h3 class="text-lg font-medium text-gray-900 mb-4">路由请求趋势</h3>
                <canvas id="routeTrendChart" width="400" height="200"></canvas>
            </div>
            <div class="bg-white rounded-lg shadow p-6">
                <h3 class="text-lg font-medium text-gray-900 mb-4">延迟分布</h3>
                <canvas id="latencyChart" width="400" height="200"></canvas>
            </div>
        </div>

        <!-- 活跃路径列表 -->
        <div class="bg-white rounded-lg shadow">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">活跃路径</h3>
            </div>
            <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">路径ID</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">源链</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">目标链</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">状态</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">延迟</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">成功率</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200" id="paths-table">
                        <!-- 路径数据将通过JavaScript填充 -->
                    </tbody>
                </table>
            </div>
        </div>
    </main>

    <script>
        // 初始化图表
        const routeTrendCtx = document.getElementById('routeTrendChart').getContext('2d');
        const latencyCtx = document.getElementById('latencyChart').getContext('2d');

        const routeTrendChart = new Chart(routeTrendCtx, {
            type: 'line',
            data: {
                labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
                datasets: [{
                    label: '路由请求数',
                    data: [120, 190, 300, 500, 200, 300],
                    borderColor: 'rgb(59, 130, 246)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });

        const latencyChart = new Chart(latencyCtx, {
            type: 'doughnut',
            data: {
                labels: ['< 1s', '1-3s', '3-5s', '> 5s'],
                datasets: [{
                    data: [45, 30, 15, 10],
                    backgroundColor: [
                        'rgb(34, 197, 94)',
                        'rgb(59, 130, 246)',
                        'rgb(245, 158, 11)',
                        'rgb(239, 68, 68)'
                    ]
                }]
            },
            options: {
                responsive: true
            }
        });

        // 加载路径数据
        function loadPaths() {
            fetch('/api/v1/paths')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        updatePathsTable(data.data.paths);
                    }
                })
                .catch(error => console.error('加载路径失败:', error));
        }

        function updatePathsTable(paths) {
            const table = document.getElementById('paths-table');
            table.innerHTML = '';
            
            paths.forEach(path => {
                const row = document.createElement('tr');
                row.innerHTML = \`
                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">\${path.id}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${path.sourceChain}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${path.destinationChain}</td>
                    <td class="px-6 py-4 whitespace-nowrap">
                        <span class="status-indicator status-\${path.status}"></span>
                        <span class="ml-2 text-sm text-gray-900">\${path.status}</span>
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${(path.totalLatency / 1000).toFixed(1)}s</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${(path.reliability * 100).toFixed(1)}%</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button class="text-indigo-600 hover:text-indigo-900 mr-2">详情</button>
                        <button class="text-red-600 hover:text-red-900">禁用</button>
                    </td>
                \`;
                table.appendChild(row);
            });
        }

        // WebSocket连接
        const socket = io();
        socket.on('alert', function(alert) {
            console.log('新告警:', alert);
            // 显示告警通知
        });

        socket.on('recommendation', function(recommendation) {
            console.log('新建议:', recommendation);
            // 显示建议通知
        });

        // 初始化
        document.addEventListener('DOMContentLoaded', function() {
            loadPaths();
            // 每30秒刷新一次数据
            setInterval(loadPaths, 30000);
        });
    </script>
</body>
</html>
    `;
  }

  private getMonitoringHTML(): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>实时监控 - 跨链路由管理系统</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://cdn.socket.io/4.7.2/socket.io.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
</head>
<body class="bg-gray-50">
    <nav class="bg-white shadow-lg">
        <div class="max-w-7xl mx-auto px-4">
            <div class="flex justify-between h-16">
                <div class="flex items-center">
                    <h1 class="text-xl font-bold text-gray-900">实时监控</h1>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">概览</a>
                    <a href="/monitoring" class="text-blue-600 px-3 py-2 rounded-md text-sm font-medium">监控</a>
                    <a href="/routing" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">路由</a>
                    <a href="/performance" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">性能</a>
                    <a href="/failover" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">故障转移</a>
                    <a href="/config" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">配置</a>
                </div>
            </div>
        </div>
    </nav>

    <main class="max-w-7xl mx-auto py-6 px-4">
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <!-- 实时指标 -->
            <div class="lg:col-span-2">
                <div class="bg-white rounded-lg shadow p-6">
                    <h3 class="text-lg font-medium text-gray-900 mb-4">实时路由指标</h3>
                    <canvas id="realtimeChart" width="800" height="400"></canvas>
                </div>
            </div>
            
            <!-- 告警面板 -->
            <div class="bg-white rounded-lg shadow">
                <div class="px-6 py-4 border-b border-gray-200">
                    <h3 class="text-lg font-medium text-gray-900">实时告警</h3>
                </div>
                <div class="p-6" id="alerts-panel">
                    <div class="text-center text-gray-500">暂无告警</div>
                </div>
            </div>
        </div>

        <!-- 节点状态 -->
        <div class="mt-8 bg-white rounded-lg shadow">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">节点状态</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" id="nodes-grid">
                    <!-- 节点状态将通过JavaScript填充 -->
                </div>
            </div>
        </div>
    </main>

    <script>
        const socket = io();
        
        // 实时图表
        const ctx = document.getElementById('realtimeChart').getContext('2d');
        const realtimeChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '请求数/分钟',
                        data: [],
                        borderColor: 'rgb(59, 130, 246)',
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        yAxisID: 'y'
                    },
                    {
                        label: '平均延迟(ms)',
                        data: [],
                        borderColor: 'rgb(245, 158, 11)',
                        backgroundColor: 'rgba(245, 158, 11, 0.1)',
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                scales: {
                    x: {
                        display: true
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        grid: {
                            drawOnChartArea: false,
                        },
                    }
                }
            }
        });

        // WebSocket事件处理
        socket.on('metrics-update', function(data) {
            updateRealtimeChart(data);
        });

        socket.on('alert', function(alert) {
            addAlert(alert);
        });

        socket.on('nodeStatusChanged', function(data) {
            updateNodeStatus(data);
        });

        function updateRealtimeChart(data) {
            const now = new Date().toLocaleTimeString();
            
            realtimeChart.data.labels.push(now);
            realtimeChart.data.datasets[0].data.push(data.requests);
            realtimeChart.data.datasets[1].data.push(data.avgLatency);
            
            // 保持最近20个数据点
            if (realtimeChart.data.labels.length > 20) {
                realtimeChart.data.labels.shift();
                realtimeChart.data.datasets[0].data.shift();
                realtimeChart.data.datasets[1].data.shift();
            }
            
            realtimeChart.update('none');
        }

        function addAlert(alert) {
            const panel = document.getElementById('alerts-panel');
            const alertElement = document.createElement('div');
            alertElement.className = 'mb-4 p-3 rounded-md border-l-4 ' + 
                (alert.severity === 'critical' ? 'border-red-500 bg-red-50' :
                 alert.severity === 'high' ? 'border-orange-500 bg-orange-50' :
                 alert.severity === 'medium' ? 'border-yellow-500 bg-yellow-50' :
                 'border-blue-500 bg-blue-50');
            
            alertElement.innerHTML = \`
                <div class="flex">
                    <div class="flex-shrink-0">
                        <svg class="h-5 w-5 \${alert.severity === 'critical' ? 'text-red-400' : 'text-yellow-400'}" viewBox="0 0 20 20" fill="currentColor">
                            <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path>
                        </svg>
                    </div>
                    <div class="ml-3">
                        <p class="text-sm text-gray-700">\${alert.message}</p>
                        <p class="text-xs text-gray-500">\${new Date(alert.timestamp).toLocaleString()}</p>
                    </div>
                </div>
            \`;
            
            panel.insertBefore(alertElement, panel.firstChild);
            
            // 保持最近10个告警
            while (panel.children.length > 11) {
                panel.removeChild(panel.lastChild);
            }
        }

        function updateNodeStatus(data) {
            // 更新节点状态显示
            console.log('节点状态更新:', data);
        }

        // 加载初始数据
        function loadInitialData() {
            fetch('/api/v1/nodes')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        updateNodesGrid(data.data.nodes);
                    }
                });
        }

        function updateNodesGrid(nodes) {
            const grid = document.getElementById('nodes-grid');
            grid.innerHTML = '';
            
            nodes.forEach(node => {
                const nodeCard = document.createElement('div');
                nodeCard.className = 'border rounded-lg p-4';
                nodeCard.innerHTML = \`
                    <div class="flex items-center justify-between">
                        <h4 class="font-medium text-gray-900">\${node.id}</h4>
                        <span class="status-indicator status-\${node.status}"></span>
                    </div>
                    <div class="mt-2 text-sm text-gray-500">
                        <div>类型: \${node.type}</div>
                        <div>健康度: \${node.health}%</div>
                        <div>延迟: \${node.latency}ms</div>
                        <div>负载: \${(node.load * 100).toFixed(0)}%</div>
                    </div>
                \`;
                grid.appendChild(nodeCard);
            });
        }

        document.addEventListener('DOMContentLoaded', function() {
            loadInitialData();
        });
    </script>
</body>
</html>
    `;
  }

  private getRoutingHTML(): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>路由管理 - 跨链路由管理系统</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-50">
    <nav class="bg-white shadow-lg">
        <div class="max-w-7xl mx-auto px-4">
            <div class="flex justify-between h-16">
                <div class="flex items-center">
                    <h1 class="text-xl font-bold text-gray-900">路由管理</h1>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">概览</a>
                    <a href="/monitoring" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">监控</a>
                    <a href="/routing" class="text-blue-600 px-3 py-2 rounded-md text-sm font-medium">路由</a>
                    <a href="/performance" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">性能</a>
                    <a href="/failover" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">故障转移</a>
                    <a href="/config" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">配置</a>
                </div>
            </div>
        </div>
    </nav>

    <main class="max-w-7xl mx-auto py-6 px-4">
        <!-- 路由请求表单 -->
        <div class="bg-white rounded-lg shadow mb-8">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">创建路由请求</h3>
            </div>
            <div class="p-6">
                <form id="route-form" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                        <label class="block text-sm font-medium text-gray-700">源链</label>
                        <select id="source-chain" class="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md">
                            <option value="">选择源链</option>
                            <option value="polkadot-testnet">Polkadot Testnet</option>
                            <option value="sepolia">Ethereum Sepolia</option>
                            <option value="arbitrum-sepolia">Arbitrum Sepolia</option>
                            <option value="optimism-sepolia">Optimism Sepolia</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">目标链</label>
                        <select id="destination-chain" class="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md">
                            <option value="">选择目标链</option>
                            <option value="polkadot-testnet">Polkadot Testnet</option>
                            <option value="sepolia">Ethereum Sepolia</option>
                            <option value="arbitrum-sepolia">Arbitrum Sepolia</option>
                            <option value="optimism-sepolia">Optimism Sepolia</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">优先级</label>
                        <select id="priority" class="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md">
                            <option value="normal">普通</option>
                            <option value="high">高</option>
                            <option value="urgent">紧急</option>
                        </select>
                    </div>
                    <div class="flex items-end">
                        <button type="submit" class="w-full bg-indigo-600 border border-transparent rounded-md py-2 px-4 flex items-center justify-center text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                            创建路由
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- 路由建议 -->
        <div class="bg-white rounded-lg shadow mb-8">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">路由建议</h3>
            </div>
            <div class="p-6">
                <div id="route-suggestions" class="space-y-4">
                    <div class="text-center text-gray-500">请先创建路由请求</div>
                </div>
            </div>
        </div>

        <!-- 活跃路径 -->
        <div class="bg-white rounded-lg shadow">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">活跃路径</h3>
            </div>
            <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">路径ID</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">源链 → 目标链</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">节点数</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">总延迟</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">总成本</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">可靠性</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">状态</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200" id="active-paths-table">
                        <!-- 数据将通过JavaScript填充 -->
                    </tbody>
                </table>
            </div>
        </div>
    </main>

    <script>
        document.getElementById('route-form').addEventListener('submit', function(e) {
            e.preventDefault();
            
            const sourceChain = document.getElementById('source-chain').value;
            const destinationChain = document.getElementById('destination-chain').value;
            const priority = document.getElementById('priority').value;
            
            if (!sourceChain || !destinationChain || sourceChain === destinationChain) {
                alert('请选择不同的源链和目标链');
                return;
            }
            
            fetch('/api/v1/route/suggestions', {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    displayRouteSuggestions(data.data.suggestions);
                }
            })
            .catch(error => {
                console.error('获取路由建议失败:', error);
            });
        });

        function displayRouteSuggestions(suggestions) {
            const container = document.getElementById('route-suggestions');
            container.innerHTML = '';
            
            if (suggestions.length === 0) {
                container.innerHTML = '<div class="text-center text-gray-500">未找到合适的路由建议</div>';
                return;
            }
            
            suggestions.forEach((suggestion, index) => {
                const card = document.createElement('div');
                card.className = 'border rounded-lg p-4 hover:shadow-md transition-shadow';
                card.innerHTML = \`
                    <div class="flex justify-between items-start">
                        <div>
                            <h4 class="font-medium text-gray-900">建议路径 \${index + 1}</h4>
                            <p class="text-sm text-gray-500 mt-1">
                                \${suggestion.sourceChain} → \${suggestion.destinationChain}
                            </p>
                            <div class="mt-2 text-sm text-gray-600">
                                <span class="mr-4">延迟: \${(suggestion.totalLatency / 1000).toFixed(1)}s</span>
                                <span class="mr-4">成本: \${suggestion.totalCost.toFixed(4)} ETH</span>
                                <span class="mr-4">可靠性: \${(suggestion.reliability * 100).toFixed(1)}%</span>
                            </div>
                        </div>
                        <button class="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm hover:bg-indigo-700">
                            选择此路径
                        </button>
                    </div>
                \`;
                container.appendChild(card);
            });
        }

        function loadActivePaths() {
            fetch('/api/v1/paths')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        updateActivePathsTable(data.data.paths);
                    }
                })
                .catch(error => console.error('加载路径失败:', error));
        }

        function updateActivePathsTable(paths) {
            const table = document.getElementById('active-paths-table');
            table.innerHTML = '';
            
            paths.forEach(path => {
                const row = document.createElement('tr');
                row.innerHTML = \`
                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">\${path.id}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${path.sourceChain} → \${path.destinationChain}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${path.nodes.length}</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${(path.totalLatency / 1000).toFixed(1)}s</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${path.totalCost.toFixed(4)} ETH</td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">\${(path.reliability * 100).toFixed(1)}%</td>
                    <td class="px-6 py-4 whitespace-nowrap">
                        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium \${path.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">
                            \${path.status}
                        </span>
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button class="text-indigo-600 hover:text-indigo-900 mr-2">详情</button>
                        <button class="text-red-600 hover:text-red-900">禁用</button>
                    </td>
                \`;
                table.appendChild(row);
            });
        }

        document.addEventListener('DOMContentLoaded', function() {
            loadActivePaths();
            setInterval(loadActivePaths, 30000);
        });
    </script>
</body>
</html>
    `;
  }

  private getPerformanceHTML(): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>性能分析 - 跨链路由管理系统</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
</head>
<body class="bg-gray-50">
    <nav class="bg-white shadow-lg">
        <div class="max-w-7xl mx-auto px-4">
            <div class="flex justify-between h-16">
                <div class="flex items-center">
                    <h1 class="text-xl font-bold text-gray-900">性能分析</h1>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">概览</a>
                    <a href="/monitoring" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">监控</a>
                    <a href="/routing" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">路由</a>
                    <a href="/performance" class="text-blue-600 px-3 py-2 rounded-md text-sm font-medium">性能</a>
                    <a href="/failover" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">故障转移</a>
                    <a href="/config" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">配置</a>
                </div>
            </div>
        </div>
    </nav>

    <main class="max-w-7xl mx-auto py-6 px-4">
        <!-- 性能概览 -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div class="bg-white rounded-lg shadow p-6">
                <h3 class="text-sm font-medium text-gray-500">总路由数</h3>
                <p class="text-2xl font-semibold text-gray-900" id="total-routes">0</p>
                <p class="text-sm text-green-600">↗ +12% 较昨日</p>
            </div>
            <div class="bg-white rounded-lg shadow p-6">
                <h3 class="text-sm font-medium text-gray-500">成功率</h3>
                <p class="text-2xl font-semibold text-gray-900" id="success-rate">0%</p>
                <p class="text-sm text-green-600">↗ +0.5% 较昨日</p>
            </div>
            <div class="bg-white rounded-lg shadow p-6">
                <h3 class="text-sm font-medium text-gray-500">平均延迟</h3>
                <p class="text-2xl font-semibold text-gray-900" id="avg-latency">0ms</p>
                <p class="text-sm text-red-600">↘ -5% 较昨日</p>
            </div>
            <div class="bg-white rounded-lg shadow p-6">
                <h3 class="text-sm font-medium text-gray-500">平均成本</h3>
                <p class="text-2xl font-semibold text-gray-900" id="avg-cost">0 ETH</p>
                <p class="text-sm text-green-600">↘ -2% 较昨日</p>
            </div>
        </div>

        <!-- 性能图表 -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <div class="bg-white rounded-lg shadow p-6">
                <h3 class="text-lg font-medium text-gray-900 mb-4">延迟趋势</h3>
                <canvas id="latencyTrendChart" width="400" height="200"></canvas>
            </div>
            <div class="bg-white rounded-lg shadow p-6">
                <h3 class="text-lg font-medium text-gray-900 mb-4">成功率趋势</h3>
                <canvas id="successRateChart" width="400" height="200"></canvas>
            </div>
        </div>

        <!-- 优化建议 -->
        <div class="bg-white rounded-lg shadow">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">优化建议</h3>
            </div>
            <div class="p-6">
                <div id="recommendations-list" class="space-y-4">
                    <div class="text-center text-gray-500">正在加载优化建议...</div>
                </div>
            </div>
        </div>
    </main>

    <script>
        // 初始化图表
        const latencyTrendCtx = document.getElementById('latencyTrendChart').getContext('2d');
        const successRateCtx = document.getElementById('successRateChart').getContext('2d');

        const latencyTrendChart = new Chart(latencyTrendCtx, {
            type: 'line',
            data: {
                labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
                datasets: [{
                    label: '平均延迟 (ms)',
                    data: [2500, 2200, 2800, 2100, 2400, 2300],
                    borderColor: 'rgb(59, 130, 246)',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });

        const successRateChart = new Chart(successRateCtx, {
            type: 'line',
            data: {
                labels: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'],
                datasets: [{
                    label: '成功率 (%)',
                    data: [99.2, 99.5, 98.8, 99.7, 99.3, 99.4],
                    borderColor: 'rgb(34, 197, 94)',
                    backgroundColor: 'rgba(34, 197, 94, 0.1)',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        min: 95,
                        max: 100
                    }
                }
            }
        });

        function loadPerformanceStats() {
            fetch('/api/v1/stats/performance')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        updatePerformanceStats(data.data.stats);
                    }
                })
                .catch(error => console.error('加载性能统计失败:', error));
        }

        function updatePerformanceStats(stats) {
            document.getElementById('total-routes').textContent = stats.totalRoutes.toLocaleString();
            document.getElementById('success-rate').textContent = (stats.totalRoutes > 0 ? 
                (stats.successfulRoutes / stats.totalRoutes * 100).toFixed(1) : 0) + '%';
            document.getElementById('avg-latency').textContent = Math.round(stats.averageLatency) + 'ms';
            document.getElementById('avg-cost').textContent = stats.averageCost.toFixed(4) + ' ETH';
        }

        function loadRecommendations() {
            fetch('/api/v1/recommendations')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        displayRecommendations(data.data.recommendations);
                    }
                })
                .catch(error => console.error('加载优化建议失败:', error));
        }

        function displayRecommendations(recommendations) {
            const container = document.getElementById('recommendations-list');
            container.innerHTML = '';
            
            if (recommendations.length === 0) {
                container.innerHTML = '<div class="text-center text-gray-500">暂无优化建议</div>';
                return;
            }
            
            recommendations.forEach(recommendation => {
                const card = document.createElement('div');
                card.className = 'border rounded-lg p-4';
                card.innerHTML = \`
                    <div class="flex justify-between items-start">
                        <div>
                            <h4 class="font-medium text-gray-900">\${recommendation.description}</h4>
                            <p class="text-sm text-gray-500 mt-1">
                                优先级: <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium \${getPriorityColor(recommendation.priority)}">
                                    \${recommendation.priority}
                                </span>
                                预期改善: \${recommendation.expectedImprovement}%
                            </p>
                        </div>
                        <button class="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm hover:bg-indigo-700" 
                                onclick="applyRecommendation('\${recommendation.id}')">
                            应用建议
                        </button>
                    </div>
                \`;
                container.appendChild(card);
            });
        }

        function getPriorityColor(priority) {
            switch (priority) {
                case 'high': return 'bg-red-100 text-red-800';
                case 'medium': return 'bg-yellow-100 text-yellow-800';
                case 'low': return 'bg-green-100 text-green-800';
                default: return 'bg-gray-100 text-gray-800';
            }
        }

        function applyRecommendation(recommendationId) {
            fetch(\`/api/v1/recommendations/\${recommendationId}/apply\`, {
                method: 'POST'
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    alert('优化建议已应用');
                    loadRecommendations(); // 重新加载建议列表
                }
            })
            .catch(error => {
                console.error('应用优化建议失败:', error);
                alert('应用失败，请重试');
            });
        }

        document.addEventListener('DOMContentLoaded', function() {
            loadPerformanceStats();
            loadRecommendations();
            
            // 定期刷新数据
            setInterval(loadPerformanceStats, 60000);
            setInterval(loadRecommendations, 300000);
        });
    </script>
</body>
</html>
    `;
  }

  private getFailoverHTML(): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>故障转移 - 跨链路由管理系统</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://cdn.socket.io/4.7.2/socket.io.min.js"></script>
</head>
<body class="bg-gray-50">
    <nav class="bg-white shadow-lg">
        <div class="max-w-7xl mx-auto px-4">
            <div class="flex justify-between h-16">
                <div class="flex items-center">
                    <h1 class="text-xl font-bold text-gray-900">故障转移管理</h1>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">概览</a>
                    <a href="/monitoring" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">监控</a>
                    <a href="/routing" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">路由</a>
                    <a href="/performance" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">性能</a>
                    <a href="/failover" class="text-blue-600 px-3 py-2 rounded-md text-sm font-medium">故障转移</a>
                    <a href="/config" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">配置</a>
                </div>
            </div>
        </div>
    </nav>

    <main class="max-w-7xl mx-auto py-6 px-4">
        <!-- 故障转移状态 -->
        <div class="bg-white rounded-lg shadow mb-8">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">故障转移状态</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div class="text-center">
                        <div class="text-3xl font-bold text-green-600" id="failover-status">正常</div>
                        <div class="text-sm text-gray-500">当前状态</div>
                    </div>
                    <div class="text-center">
                        <div class="text-3xl font-bold text-gray-900" id="last-failover">--</div>
                        <div class="text-sm text-gray-500">上次故障转移</div>
                    </div>
                    <div class="text-center">
                        <div class="text-3xl font-bold text-gray-900" id="backup-paths-count">0</div>
                        <div class="text-sm text-gray-500">备份路径数量</div>
                    </div>
                </div>
                
                <div class="mt-6 flex justify-center space-x-4">
                    <button id="manual-failover" class="bg-red-600 text-white px-4 py-2 rounded-md text-sm hover:bg-red-700">
                        手动触发故障转移
                    </button>
                    <button id="manual-recovery" class="bg-green-600 text-white px-4 py-2 rounded-md text-sm hover:bg-green-700">
                        手动恢复
                    </button>
                </div>
            </div>
        </div>

        <!-- 路径健康状态 -->
        <div class="bg-white rounded-lg shadow mb-8">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">路径健康状态</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="paths-health">
                    <!-- 路径健康状态将通过JavaScript填充 -->
                </div>
            </div>
        </div>

        <!-- 故障转移历史 -->
        <div class="bg-white rounded-lg shadow">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">故障转移历史</h3>
            </div>
            <div class="overflow-x-auto">
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">时间</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">事件类型</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">路径ID</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">原因</th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">状态</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200" id="failover-history">
                        <!-- 故障转移历史将通过JavaScript填充 -->
                    </tbody>
                </table>
            </div>
        </div>
    </main>

    <script>
        const socket = io();
        
        // WebSocket事件处理
        socket.on('failoverEvent', function(event) {
            addFailoverEvent(event);
            updateFailoverStatus();
        });

        socket.on('nodeStatusChanged', function(data) {
            updateNodeHealth(data);
        });

        function loadFailoverStatus() {
            fetch('/api/v1/failover/status')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        updateFailoverDisplay(data.data.state);
                    }
                })
                .catch(error => console.error('加载故障转移状态失败:', error));
        }

        function updateFailoverDisplay(state) {
            document.getElementById('failover-status').textContent = state.isFailoverActive ? '故障转移中' : '正常';
            document.getElementById('failover-status').className = 'text-3xl font-bold ' + 
                (state.isFailoverActive ? 'text-red-600' : 'text-green-600');
            
            document.getElementById('last-failover').textContent = state.lastFailover > 0 ? 
                new Date(state.lastFailover).toLocaleString() : '--';
            
            document.getElementById('backup-paths-count').textContent = state.backupPaths.length;
        }

        function updateFailoverStatus() {
            loadFailoverStatus();
        }

        function loadPathsHealth() {
            fetch('/api/v1/paths')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        updatePathsHealth(data.data.paths);
                    }
                })
                .catch(error => console.error('加载路径健康状态失败:', error));
        }

        function updatePathsHealth(paths) {
            const container = document.getElementById('paths-health');
            container.innerHTML = '';
            
            paths.forEach(path => {
                const healthCard = document.createElement('div');
                healthCard.className = 'border rounded-lg p-4';
                
                const healthPercentage = Math.round(path.reliability * 100);
                const healthColor = healthPercentage >= 90 ? 'text-green-600' : 
                                  healthPercentage >= 70 ? 'text-yellow-600' : 'text-red-600';
                
                healthCard.innerHTML = \`
                    <div class="flex justify-between items-start">
                        <div>
                            <h4 class="font-medium text-gray-900">\${path.id}</h4>
                            <p class="text-sm text-gray-500">\${path.sourceChain} → \${path.destinationChain}</p>
                        </div>
                        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium \${getHealthStatusColor(path.status)}">
                            \${path.status}
                        </span>
                    </div>
                    <div class="mt-2">
                        <div class="flex justify-between text-sm">
                            <span>健康度:</span>
                            <span class="\${healthColor}">\${healthPercentage}%</span>
                        </div>
                        <div class="w-full bg-gray-200 rounded-full h-2 mt-1">
                            <div class="h-2 rounded-full \${getHealthBarColor(healthPercentage)}" 
                                 style="width: \${healthPercentage}%"></div>
                        </div>
                    </div>
                \`;
                container.appendChild(healthCard);
            });
        }

        function getHealthStatusColor(status) {
            switch (status) {
                case 'active': return 'bg-green-100 text-green-800';
                case 'inactive': return 'bg-red-100 text-red-800';
                case 'maintenance': return 'bg-yellow-100 text-yellow-800';
                default: return 'bg-gray-100 text-gray-800';
            }
        }

        function getHealthBarColor(percentage) {
            if (percentage >= 90) return 'bg-green-500';
            if (percentage >= 70) return 'bg-yellow-500';
            return 'bg-red-500';
        }

        function addFailoverEvent(event) {
            const table = document.getElementById('failover-history');
            const row = document.createElement('tr');
            
            const eventTypeText = {
                'failover-initiated': '故障转移启动',
                'failover-recovered': '故障转移恢复',
                'node-offline': '节点离线',
                'node-online': '节点上线'
            };
            
            row.innerHTML = \`
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    \${new Date(event.timestamp).toLocaleString()}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    \${eventTypeText[event.type] || event.type}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    \${event.routeId || '--'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    \${event.data?.reason || '--'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium \${getEventSeverityColor(event.severity)}">
                        \${event.severity}
                    </span>
                </td>
            \`;
            
            table.insertBefore(row, table.firstChild);
            
            // 保持最近20条记录
            while (table.children.length > 20) {
                table.removeChild(table.lastChild);
            }
        }

        function getEventSeverityColor(severity) {
            switch (severity) {
                case 'critical': return 'bg-red-100 text-red-800';
                case 'error': return 'bg-red-100 text-red-800';
                case 'warning': return 'bg-yellow-100 text-yellow-800';
                case 'info': return 'bg-blue-100 text-blue-800';
                default: return 'bg-gray-100 text-gray-800';
            }
        }

        // 手动操作
        document.getElementById('manual-failover').addEventListener('click', function() {
            if (confirm('确定要手动触发故障转移吗？')) {
                fetch('/api/v1/failover/trigger', { method: 'POST' })
                    .then(response => response.json())
                    .then(data => {
                        if (data.success) {
                            alert('故障转移已触发');
                        }
                    })
                    .catch(error => {
                        console.error('触发故障转移失败:', error);
                        alert('操作失败，请重试');
                    });
            }
        });

        document.getElementById('manual-recovery').addEventListener('click', function() {
            if (confirm('确定要手动恢复吗？')) {
                fetch('/api/v1/failover/recover', { method: 'POST' })
                    .then(response => response.json())
                    .then(data => {
                        if (data.success) {
                            alert('恢复操作已执行');
                        }
                    })
                    .catch(error => {
                        console.error('恢复操作失败:', error);
                        alert('操作失败，请重试');
                    });
            }
        });

        document.addEventListener('DOMContentLoaded', function() {
            loadFailoverStatus();
            loadPathsHealth();
            
            // 定期刷新数据
            setInterval(loadFailoverStatus, 10000);
            setInterval(loadPathsHealth, 30000);
        });
    </script>
</body>
</html>
    `;
  }

  private getConfigHTML(): string {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>系统配置 - 跨链路由管理系统</title>
    <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-50">
    <nav class="bg-white shadow-lg">
        <div class="max-w-7xl mx-auto px-4">
            <div class="flex justify-between h-16">
                <div class="flex items-center">
                    <h1 class="text-xl font-bold text-gray-900">系统配置</h1>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">概览</a>
                    <a href="/monitoring" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">监控</a>
                    <a href="/routing" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">路由</a>
                    <a href="/performance" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">性能</a>
                    <a href="/failover" class="text-gray-700 hover:text-blue-600 px-3 py-2 rounded-md text-sm font-medium">故障转移</a>
                    <a href="/config" class="text-blue-600 px-3 py-2 rounded-md text-sm font-medium">配置</a>
                </div>
            </div>
        </div>
    </nav>

    <main class="max-w-7xl mx-auto py-6 px-4">
        <!-- 路由算法配置 -->
        <div class="bg-white rounded-lg shadow mb-8">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">路由算法配置</h3>
            </div>
            <div class="p-6">
                <div class="space-y-4" id="algorithms-config">
                    <!-- 算法配置将通过JavaScript填充 -->
                </div>
            </div>
        </div>

        <!-- 负载均衡配置 -->
        <div class="bg-white rounded-lg shadow mb-8">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">负载均衡配置</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-700">负载均衡策略</label>
                        <select id="load-balancing-type" class="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md">
                            <option value="round-robin">轮询</option>
                            <option value="weighted">加权</option>
                            <option value="least-connections">最少连接</option>
                            <option value="latency-based">基于延迟</option>
                            <option value="cost-based">基于成本</option>
                        </select>
                    </div>
                    <div class="flex items-center">
                        <input id="load-balancing-enabled" type="checkbox" class="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded">
                        <label for="load-balancing-enabled" class="ml-2 block text-sm text-gray-900">
                            启用负载均衡
                        </label>
                    </div>
                </div>
            </div>
        </div>

        <!-- 故障转移配置 -->
        <div class="bg-white rounded-lg shadow mb-8">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">故障转移配置</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-700">健康检查间隔 (秒)</label>
                        <input type="number" id="health-check-interval" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" value="30">
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">故障阈值</label>
                        <input type="number" id="failure-threshold" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" value="3">
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">恢复阈值</label>
                        <input type="number" id="recovery-threshold" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" value="2">
                    </div>
                </div>
                <div class="mt-4 flex items-center">
                    <input id="failover-enabled" type="checkbox" class="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded">
                    <label for="failover-enabled" class="ml-2 block text-sm text-gray-900">
                        启用故障转移
                    </label>
                </div>
            </div>
        </div>

        <!-- 监控配置 -->
        <div class="bg-white rounded-lg shadow mb-8">
            <div class="px-6 py-4 border-b border-gray-200">
                <h3 class="text-lg font-medium text-gray-900">监控配置</h3>
            </div>
            <div class="p-6">
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-700">指标收集间隔 (秒)</label>
                        <input type="number" id="metrics-interval" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" value="10">
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">延迟告警阈值 (ms)</label>
                        <input type="number" id="latency-threshold" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" value="60000">
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">错误率告警阈值 (%)</label>
                        <input type="number" id="error-rate-threshold" class="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" value="5">
                    </div>
                </div>
                <div class="mt-4 flex items-center">
                    <input id="monitoring-enabled" type="checkbox" class="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded">
                    <label for="monitoring-enabled" class="ml-2 block text-sm text-gray-900">
                        启用监控
                    </label>
                </div>
            </div>
        </div>

        <!-- 保存按钮 -->
        <div class="flex justify-end">
            <button id="save-config" class="bg-indigo-600 text-white px-6 py-2 rounded-md text-sm hover:bg-indigo-700">
                保存配置
            </button>
        </div>
    </main>

    <script>
        function loadConfig() {
            fetch('/api/v1/config')
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        updateConfigDisplay(data.data.config);
                    }
                })
                .catch(error => console.error('加载配置失败:', error));
        }

        function updateConfigDisplay(config) {
            // 更新算法配置
            const algorithmsContainer = document.getElementById('algorithms-config');
            algorithmsContainer.innerHTML = '';
            
            config.algorithms.forEach(algorithm => {
                const algorithmCard = document.createElement('div');
                algorithmCard.className = 'border rounded-lg p-4';
                algorithmCard.innerHTML = \`
                    <div class="flex items-center justify-between">
                        <div>
                            <h4 class="font-medium text-gray-900">\${algorithm.name}</h4>
                            <p class="text-sm text-gray-500">\${algorithm.description}</p>
                            <p class="text-xs text-gray-400 mt-1">权重: \${algorithm.weight}</p>
                        </div>
                        <div class="flex items-center">
                            <input type="checkbox" \${algorithm.enabled ? 'checked' : ''} 
                                   onchange="toggleAlgorithm('\${algorithm.name}', this.checked)"
                                   class="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded">
                        </div>
                    </div>
                \`;
                algorithmsContainer.appendChild(algorithmCard);
            });

            // 更新负载均衡配置
            document.getElementById('load-balancing-type').value = config.loadBalancing.type;
            document.getElementById('load-balancing-enabled').checked = config.loadBalancing.enabled;

            // 更新故障转移配置
            document.getElementById('failover-enabled').checked = config.failover.enabled;
            document.getElementById('health-check-interval').value = config.failover.healthCheckInterval / 1000;
            document.getElementById('failure-threshold').value = config.failover.failureThreshold;
            document.getElementById('recovery-threshold').value = config.failover.recoveryThreshold;

            // 更新监控配置
            document.getElementById('monitoring-enabled').checked = config.monitoring.enabled;
            document.getElementById('metrics-interval').value = config.monitoring.metricsInterval / 1000;
            document.getElementById('latency-threshold').value = config.monitoring.alertThresholds.latency;
            document.getElementById('error-rate-threshold').value = config.monitoring.alertThresholds.errorRate * 100;
        }

        function toggleAlgorithm(algorithmName, enabled) {
            console.log(\`切换算法 \${algorithmName} 为 \${enabled ? '启用' : '禁用'}\`);
            // 这里应该发送API请求更新算法状态
        }

        document.getElementById('save-config').addEventListener('click', function() {
            const config = {
                loadBalancing: {
                    type: document.getElementById('load-balancing-type').value,
                    enabled: document.getElementById('load-balancing-enabled').checked
                },
                failover: {
                    enabled: document.getElementById('failover-enabled').checked,
                    healthCheckInterval: parseInt(document.getElementById('health-check-interval').value) * 1000,
                    failureThreshold: parseInt(document.getElementById('failure-threshold').value),
                    recoveryThreshold: parseInt(document.getElementById('recovery-threshold').value)
                },
                monitoring: {
                    enabled: document.getElementById('monitoring-enabled').checked,
                    metricsInterval: parseInt(document.getElementById('metrics-interval').value) * 1000,
                    alertThresholds: {
                        latency: parseInt(document.getElementById('latency-threshold').value),
                        errorRate: parseInt(document.getElementById('error-rate-threshold').value) / 100
                    }
                }
            };

            fetch('/api/v1/config', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(config)
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    alert('配置已保存');
                } else {
                    alert('保存失败，请重试');
                }
            })
            .catch(error => {
                console.error('保存配置失败:', error);
                alert('保存失败，请重试');
            });
        });

        document.addEventListener('DOMContentLoaded', function() {
            loadConfig();
        });
    </script>
</body>
</html>
    `;
  }

  public start(port: number = 3001): Promise<void> {
    return new Promise((resolve) => {
      this.app.listen(port, () => {
        console.log(`路由管理界面已启动，端口: ${port}`);
        resolve();
      });
    });
  }
}
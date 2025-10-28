/**
 * X402支付系统 - 实时性能监控工具
 * 监控系统资源、API响应时间和错误率
 */

const os = require('os');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

class PerformanceMonitor {
  constructor(configPath) {
    this.config = this.loadConfig(configPath);
    this.isMonitoring = false;
    this.metrics = {
      system: [],
      api: [],
      errors: [],
      alerts: []
    };
    this.startTime = null;
  }

  loadConfig(configPath) {
    try {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return {
        interval: config.monitoring?.interval || 5,
        metrics: config.monitoring?.metrics || ['response_time', 'throughput', 'error_rate'],
        retention: config.monitoring?.retention || '24h',
        thresholds: config.thresholds || {}
      };
    } catch (error) {
      console.error('加载配置文件失败:', error.message);
      return {
        interval: 5,
        metrics: ['response_time', 'throughput', 'error_rate'],
        retention: '24h',
        thresholds: {}
      };
    }
  }

  // 开始监控
  async start() {
    if (this.isMonitoring) {
      console.log('⚠️ 监控已在运行中');
      return;
    }

    this.isMonitoring = true;
    this.startTime = Date.now();
    
    console.log('🔍 开始性能监控...');
    console.log(`📊 监控间隔: ${this.config.interval}秒`);
    console.log(`📈 监控指标: ${this.config.metrics.join(', ')}`);
    console.log('='.repeat(50));

    // 启动各种监控任务
    this.systemMonitor = setInterval(() => {
      this.collectSystemMetrics();
    }, this.config.interval * 1000);

    this.apiMonitor = setInterval(() => {
      this.collectApiMetrics();
    }, this.config.interval * 1000);

    // 启动实时显示
    this.startRealTimeDisplay();
  }

  // 停止监控
  stop() {
    if (!this.isMonitoring) {
      return;
    }

    this.isMonitoring = false;
    
    if (this.systemMonitor) {
      clearInterval(this.systemMonitor);
    }
    
    if (this.apiMonitor) {
      clearInterval(this.apiMonitor);
    }

    if (this.displayInterval) {
      clearInterval(this.displayInterval);
    }

    console.log('\n⏹️ 性能监控已停止');
    
    // 生成最终报告
    this.generateMonitoringReport();
  }

  // 收集系统指标
  collectSystemMetrics() {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    const systemLoad = os.loadavg();
    
    const metrics = {
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: {
        heapUsed: (memUsage.heapUsed / 1024 / 1024).toFixed(2),
        heapTotal: (memUsage.heapTotal / 1024 / 1024).toFixed(2),
        external: (memUsage.external / 1024 / 1024).toFixed(2),
        rss: (memUsage.rss / 1024 / 1024).toFixed(2)
      },
      cpu: {
        user: cpuUsage.user,
        system: cpuUsage.system,
        load1: systemLoad[0].toFixed(2),
        load5: systemLoad[1].toFixed(2),
        load15: systemLoad[2].toFixed(2)
      },
      process: {
        pid: process.pid,
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch
      }
    };

    this.metrics.system.push(metrics);
    
    // 检查阈值告警
    this.checkSystemAlerts(metrics);
  }

  // 收集API指标
  async collectApiMetrics() {
    const startTime = performance.now();
    
    try {
      const response = await axios.get(`${this.config.baseURL}/api/health`, {
        timeout: 10000,
        headers: {
          'User-Agent': 'PerformanceMonitor/1.0'
        }
      });
      
      const endTime = performance.now();
      const responseTime = endTime - startTime;
      
      const metrics = {
        timestamp: new Date().toISOString(),
        statusCode: response.status,
        responseTime: responseTime.toFixed(2),
        success: true,
        size: JSON.stringify(response.data).length
      };

      this.metrics.api.push(metrics);
      
      // 检查API性能告警
      this.checkApiAlerts(metrics);
      
    } catch (error) {
      const endTime = performance.now();
      const responseTime = endTime - startTime;
      
      const metrics = {
        timestamp: new Date().toISOString(),
        responseTime: responseTime.toFixed(2),
        success: false,
        error: error.message,
        statusCode: error.response?.status || 0
      };

      this.metrics.api.push(metrics);
      this.metrics.errors.push(metrics);
      
      // 记录错误告警
      this.recordAlert('API_ERROR', `API请求失败: ${error.message}`, 'high');
    }
  }

  // 检查系统告警
  checkSystemAlerts(metrics) {
    const memoryUsage = parseFloat(metrics.memory.heapUsed);
    const loadAverage = parseFloat(metrics.cpu.load1);
    
    // 内存使用告警
    if (memoryUsage > 500) { // 500MB
      this.recordAlert('HIGH_MEMORY', `内存使用过高: ${metrics.memory.heapUsed}MB`, 'medium');
    }
    
    // CPU负载告警
    if (loadAverage > 2.0) {
      this.recordAlert('HIGH_LOAD', `CPU负载过高: ${loadAverage}`, 'medium');
    }
    
    if (loadAverage > 5.0) {
      this.recordAlert('CRITICAL_LOAD', `CPU负载严重过高: ${loadAverage}`, 'high');
    }
  }

  // 检查API告警
  checkApiAlerts(metrics) {
    const responseTime = parseFloat(metrics.responseTime);
    
    // 响应时间告警
    if (responseTime > 2000) { // 2秒
      this.recordAlert('SLOW_RESPONSE', `API响应时间过长: ${responseTime}ms`, 'medium');
    }
    
    if (responseTime > 5000) { // 5秒
      this.recordAlert('VERY_SLOW_RESPONSE', `API响应时间严重过长: ${responseTime}ms`, 'high');
    }
  }

  // 记录告警
  recordAlert(type, message, severity) {
    const alert = {
      id: Date.now() + Math.random(),
      type,
      message,
      severity,
      timestamp: new Date().toISOString(),
      resolved: false
    };
    
    this.metrics.alerts.push(alert);
    
    // 显示告警
    const severityEmoji = {
      low: '🔵',
      medium: '🟡',
      high: '🔴',
      critical: '🆘'
    };
    
    console.log(`${severityEmoji[severive] || '⚪'} [${severity.toUpperCase()}] ${type}: ${message}`);
  }

  // 启动实时显示
  startRealTimeDisplay() {
    this.displayInterval = setInterval(() => {
      this.displayCurrentMetrics();
    }, 10000); // 每10秒显示一次
  }

  // 显示当前指标
  displayCurrentMetrics() {
    const recentSystem = this.metrics.system.slice(-1)[0];
    const recentApi = this.metrics.api.slice(-1)[0];
    
    if (!recentSystem || !recentApi) {
      return;
    }
    
    console.log(`\n📊 [${new Date().toLocaleTimeString()}] 实时指标:`);
    console.log(`💾 内存: ${recentSystem.memory.heapUsed}MB / ${recentSystem.memory.heapTotal}MB`);
    console.log(`🖥️  CPU负载: ${recentSystem.cpu.load1} | ${recentSystem.cpu.load5} | ${recentSystem.cpu.load15}`);
    
    if (recentApi.success) {
      console.log(`🌐 API: ${recentApi.responseTime}ms (${recentApi.statusCode})`);
    } else {
      console.log(`❌ API: 失败 - ${recentApi.error}`);
    }
    
    console.log(`⏱️ 运行时间: ${this.formatUptime(Date.now() - this.startTime)}`);
    console.log('-'.repeat(50));
  }

  // 格式化运行时间
  formatUptime(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  // 生成监控报告
  generateMonitoringReport() {
    const endTime = Date.now();
    const duration = endTime - this.startTime;
    
    const report = {
      metadata: {
        startTime: new Date(this.startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        duration: this.formatUptime(duration),
        monitoringInterval: this.config.interval,
        dataPoints: {
          system: this.metrics.system.length,
          api: this.metrics.api.length,
          errors: this.metrics.errors.length,
          alerts: this.metrics.alerts.length
        }
      },
      summary: this.generateMetricsSummary(),
      systemMetrics: this.analyzeSystemMetrics(),
      apiMetrics: this.analyzeApiMetrics(),
      alerts: this.metrics.alerts,
      recommendations: this.generateMonitoringRecommendations()
    };
    
    // 保存报告
    const reportPath = path.join(__dirname, '../reports/monitoring_report_' + Date.now() + '.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    console.log(`\n📋 监控报告已保存: ${reportPath}`);
    
    return report;
  }

  // 生成指标概要
  generateMetricsSummary() {
    const apiMetrics = this.metrics.api.filter(m => m.success);
    const errorCount = this.metrics.errors.length;
    const totalRequests = this.metrics.api.length;
    
    const avgResponseTime = apiMetrics.length > 0 
      ? (apiMetrics.reduce((sum, m) => sum + parseFloat(m.responseTime), 0) / apiMetrics.length).toFixed(2)
      : 0;
    
    const maxResponseTime = apiMetrics.length > 0 
      ? Math.max(...apiMetrics.map(m => parseFloat(m.responseTime))).toFixed(2)
      : 0;
    
    const minResponseTime = apiMetrics.length > 0 
      ? Math.min(...apiMetrics.map(m => parseFloat(m.responseTime))).toFixed(2)
      : 0;
    
    return {
      totalRequests,
      successfulRequests: apiMetrics.length,
      failedRequests: errorCount,
      successRate: totalRequests > 0 ? ((apiMetrics.length / totalRequests) * 100).toFixed(2) + '%' : '0%',
      averageResponseTime: avgResponseTime + 'ms',
      maxResponseTime: maxResponseTime + 'ms',
      minResponseTime: minResponseTime + 'ms',
      requestsPerMinute: totalRequests > 0 ? ((totalRequests / (duration / 60000))).toFixed(2) : '0'
    };
  }

  // 分析系统指标
  analyzeSystemMetrics() {
    if (this.metrics.system.length === 0) {
      return { error: '无系统指标数据' };
    }
    
    const memoryData = this.metrics.system.map(m => parseFloat(m.memory.heapUsed));
    const loadData = this.metrics.system.map(m => parseFloat(m.cpu.load1));
    
    return {
      memory: {
        average: (memoryData.reduce((a, b) => a + b, 0) / memoryData.length).toFixed(2) + 'MB',
        max: Math.max(...memoryData).toFixed(2) + 'MB',
        min: Math.min(...memoryData).toFixed(2) + 'MB',
        trend: this.calculateTrend(memoryData)
      },
      cpu: {
        average: (loadData.reduce((a, b) => a + b, 0) / loadData.length).toFixed(2),
        max: Math.max(...loadData).toFixed(2),
        min: Math.min(...loadData).toFixed(2),
        trend: this.calculateTrend(loadData)
      }
    };
  }

  // 分析API指标
  analyzeApiMetrics() {
    if (this.metrics.api.length === 0) {
      return { error: '无API指标数据' };
    }
    
    const responseTimes = this.metrics.api
      .filter(m => m.success)
      .map(m => parseFloat(m.responseTime));
    
    if (responseTimes.length === 0) {
      return { error: '无成功的API请求' };
    }
    
    // 计算百分位数
    const sorted = responseTimes.sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length * 0.5)];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    const p99 = sorted[Math.floor(sorted.length * 0.99)];
    
    return {
      responseTime: {
        average: (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length).toFixed(2) + 'ms',
        median: p50.toFixed(2) + 'ms',
        p95: p95.toFixed(2) + 'ms',
        p99: p99.toFixed(2) + 'ms',
        max: Math.max(...responseTimes).toFixed(2) + 'ms',
        min: Math.min(...responseTimes).toFixed(2) + 'ms'
      },
      trend: this.calculateTrend(responseTimes),
      distribution: this.analyzeResponseTimeDistribution(responseTimes)
    };
  }

  // 计算趋势
  calculateTrend(data) {
    if (data.length < 2) return 'stable';
    
    const firstHalf = data.slice(0, Math.floor(data.length / 2));
    const secondHalf = data.slice(Math.floor(data.length / 2));
    
    const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
    
    const change = ((secondAvg - firstAvg) / firstAvg) * 100;
    
    if (change > 5) return 'increasing';
    if (change < -5) return 'decreasing';
    return 'stable';
  }

  // 分析响应时间分布
  analyzeResponseTimeDistribution(responseTimes) {
    const ranges = {
      '0-500ms': 0,
      '500-1000ms': 0,
      '1-2s': 0,
      '2-5s': 0,
      '5s+': 0
    };
    
    responseTimes.forEach(time => {
      if (time <= 500) ranges['0-500ms']++;
      else if (time <= 1000) ranges['500-1000ms']++;
      else if (time <= 2000) ranges['1-2s']++;
      else if (time <= 5000) ranges['2-5s']++;
      else ranges['5s+']++;
    });
    
    const total = responseTimes.length;
    const percentage = {};
    
    Object.keys(ranges).forEach(key => {
      percentage[key] = ((ranges[key] / total) * 100).toFixed(1) + '%';
    });
    
    return { count: ranges, percentage };
  }

  // 生成监控建议
  generateMonitoringRecommendations() {
    const recommendations = [];
    
    // 基于告警数量
    const highSeverityAlerts = this.metrics.alerts.filter(a => a.severity === 'high').length;
    if (highSeverityAlerts > 0) {
      recommendations.push(`检测到${highSeverityAlerts}个高优先级告警，建议立即处理`);
    }
    
    // 基于API成功率
    const totalRequests = this.metrics.api.length;
    const errorCount = this.metrics.errors.length;
    const errorRate = totalRequests > 0 ? (errorCount / totalRequests) * 100 : 0;
    
    if (errorRate > 5) {
      recommendations.push(`API错误率过高 (${errorRate.toFixed(2)}%)，建议检查系统稳定性`);
    }
    
    // 基于响应时间
    const apiMetrics = this.metrics.api.filter(m => m.success);
    if (apiMetrics.length > 0) {
      const avgResponseTime = apiMetrics.reduce((sum, m) => sum + parseFloat(m.responseTime), 0) / apiMetrics.length;
      if (avgResponseTime > 1000) {
        recommendations.push(`平均响应时间过长 (${avgResponseTime.toFixed(2)}ms)，建议优化API性能`);
      }
    }
    
    // 基于系统负载
    const recentSystem = this.metrics.system.slice(-1)[0];
    if (recentSystem) {
      const loadAvg = parseFloat(recentSystem.cpu.load1);
      if (loadAvg > 2.0) {
        recommendations.push(`CPU负载较高 (${loadAvg})，建议考虑扩容或优化计算任务`);
      }
    }
    
    if (recommendations.length === 0) {
      recommendations.push('系统运行状态良好，继续保持当前配置');
    }
    
    return recommendations;
  }

  // 获取当前状态摘要
  getCurrentStatus() {
    const recentSystem = this.metrics.system.slice(-1)[0];
    const recentApi = this.metrics.api.slice(-1)[0];
    const activeAlerts = this.metrics.alerts.filter(a => !a.resolved);
    
    return {
      status: activeAlerts.length === 0 ? 'healthy' : 
              activeAlerts.some(a => a.severity === 'high') ? 'critical' : 'warning',
      uptime: this.startTime ? this.formatUptime(Date.now() - this.startTime) : '0s',
      system: recentSystem ? {
        memory: recentSystem.memory.heapUsed + 'MB',
        load: recentSystem.cpu.load1
      } : null,
      api: recentApi ? {
        responseTime: recentApi.responseTime + 'ms',
        status: recentApi.success ? 'healthy' : 'error'
      } : null,
      alerts: activeAlerts.length
    };
  }
}

// 命令行接口
if (require.main === module) {
  const args = process.argv.slice(2);
  const configPath = args[0] || './configs/performance-config.json';
  
  const monitor = new PerformanceMonitor(configPath);
  
  console.log('🔍 X402支付系统性能监控工具');
  console.log('按 Ctrl+C 停止监控\n');
  
  // 启动监控
  monitor.start().catch(error => {
    console.error('启动监控失败:', error);
    process.exit(1);
  });
  
  // 优雅关闭
  process.on('SIGINT', () => {
    console.log('\n\n⏹️ 正在停止监控...');
    monitor.stop();
    process.exit(0);
  });
}

module.exports = PerformanceMonitor;
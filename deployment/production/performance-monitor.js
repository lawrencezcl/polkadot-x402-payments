/**
 * API性能监控工具
 * X402支付系统实时性能监控和告警
 * 版本: 1.0
 * 创建日期: 2025-10-28
 */

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const Redis = require('ioredis');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

// 配置
const CONFIG = {
  // API端点
  apiEndpoints: [
    'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/payment-processor',
    'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/system-monitor',
    'https://fwskzhfgmjwuentoytah.supabase.co/functions/v1/api-auth'
  ],
  
  // 监控配置
  monitoring: {
    interval: 30000, // 30秒检查一次
    timeout: 10000,  // 10秒超时
    concurrent: 5,   // 并发监控数量
    historySize: 1440 // 保存24小时数据（每分钟一条）
  },
  
  // 告警阈值
  thresholds: {
    responseTime: {
      warning: 500,   // 500ms警告
      critical: 1000  // 1000ms严重
    },
    errorRate: {
      warning: 5,     // 5%警告
      critical: 10    // 10%严重
    },
    availability: {
      warning: 95,    // 95%警告
      critical: 90    // 90%严重
    },
    memoryUsage: {
      warning: 80,    // 80%警告
      critical: 90    // 90%严重
    },
    cacheHitRate: {
      warning: 70,    // 70%警告
      critical: 60    // 60%严重
    }
  },
  
  // Redis配置
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD,
    db: 1 // 使用数据库1存储监控数据
  },
  
  // 通知配置
  notifications: {
    email: {
      enabled: true,
      smtp: {
        host: process.env.SMTP_HOST || 'localhost',
        port: process.env.SMTP_PORT || 587,
        secure: false,
        auth: {
          user: process.env.SMTP_USER || '',
          pass: process.env.SMTP_PASS || ''
        }
      },
      from: process.env.ALERT_EMAIL_FROM || 'alerts@x402.com',
      to: process.env.ALERT_EMAIL_TO || 'admin@x402.com'
    },
    webhook: {
      enabled: false,
      url: process.env.WEBHOOK_URL || ''
    }
  }
};

// 性能监控类
class PerformanceMonitor {
  constructor() {
    this.redis = new Redis(CONFIG.redis);
    this.metrics = new Map();
    this.alerts = new Map();
    this.isRunning = false;
    
    // 初始化监控数据
    this.initializeMetrics();
  }
  
  // 初始化监控数据
  initializeMetrics() {
    const metricTypes = [
      'response_time',
      'error_rate', 
      'availability',
      'throughput',
      'memory_usage',
      'cache_hit_rate',
      'database_connections',
      'active_users'
    ];
    
    metricTypes.forEach(type => {
      this.metrics.set(type, {
        current: 0,
        history: [],
        lastUpdate: Date.now()
      });
    });
  }
  
  // 开始监控
  async start() {
    console.log('🚀 Starting API Performance Monitor...');
    this.isRunning = true;
    
    // 启动监控循环
    this.monitorLoop();
    
    // 启动清理任务
    this.startCleanupTask();
    
    // 启动报告生成
    this.startReportingTask();
    
    console.log('✅ Performance Monitor started successfully');
  }
  
  // 停止监控
  stop() {
    console.log('🛑 Stopping Performance Monitor...');
    this.isRunning = false;
  }
  
  // 监控循环
  monitorLoop() {
    const runMonitor = async () => {
      if (!this.isRunning) return;
      
      try {
        await this.collectMetrics();
        await this.checkAlerts();
        await this.storeMetrics();
      } catch (error) {
        console.error('Monitor loop error:', error);
      }
      
      setTimeout(runMonitor, CONFIG.monitoring.interval);
    };
    
    runMonitor();
  }
  
  // 收集指标
  async collectMetrics() {
    console.log('📊 Collecting performance metrics...');
    
    const startTime = Date.now();
    const results = await this.testApiEndpoints();
    const duration = Date.now() - startTime;
    
    // 计算响应时间指标
    const responseTimes = results.map(r => r.responseTime).filter(t => t > 0);
    const avgResponseTime = responseTimes.length > 0 
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length 
      : 0;
    
    // 计算错误率
    const errorCount = results.filter(r => !r.success).length;
    const errorRate = results.length > 0 ? (errorCount / results.length) * 100 : 0;
    
    // 计算可用性
    const availability = results.length > 0 ? ((results.length - errorCount) / results.length) * 100 : 0;
    
    // 计算吞吐量
    const throughput = results.length / (duration / 1000);
    
    // 获取系统资源使用情况
    const systemMetrics = await this.getSystemMetrics();
    
    // 获取缓存命中率
    const cacheMetrics = await this.getCacheMetrics();
    
    // 更新指标
    this.updateMetric('response_time', avgResponseTime);
    this.updateMetric('error_rate', errorRate);
    this.updateMetric('availability', availability);
    this.updateMetric('throughput', throughput);
    this.updateMetric('memory_usage', systemMetrics.memoryUsage);
    this.updateMetric('cache_hit_rate', cacheMetrics.hitRate);
    this.updateMetric('database_connections', systemMetrics.dbConnections);
    
    console.log(`📈 Metrics collected - Response: ${avgResponseTime.toFixed(2)}ms, Error: ${errorRate.toFixed(1)}%, Availability: ${availability.toFixed(1)}%`);
  }
  
  // 测试API端点
  async testApiEndpoints() {
    const testPromises = CONFIG.apiEndpoints.map(endpoint => 
      this.testEndpoint(endpoint).catch(error => ({
        endpoint,
        success: false,
        responseTime: 0,
        error: error.message
      }))
    );
    
    return Promise.all(testPromises);
  }
  
  // 测试单个端点
  async testEndpoint(url) {
    const startTime = Date.now();
    
    try {
      // 根据端点类型发送不同的测试请求
      let testData;
      let method = 'POST';
      
      if (url.includes('payment-processor')) {
        testData = {
          action: 'health_check'
        };
      } else if (url.includes('system-monitor')) {
        testData = {
          action: 'health_check'
        };
      } else if (url.includes('api-auth')) {
        testData = {
          api_key: 'test_key',
          endpoint: '/api/test',
          method: 'GET'
        };
      }
      
      const response = await axios.post(url, testData, {
        timeout: CONFIG.monitoring.timeout,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'X402-Performance-Monitor/1.0'
        }
      });
      
      const responseTime = Date.now() - startTime;
      
      return {
        endpoint: url,
        success: response.status >= 200 && response.status < 300,
        responseTime,
        statusCode: response.status,
        data: response.data
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      return {
        endpoint: url,
        success: false,
        responseTime,
        error: error.message,
        statusCode: error.response?.status || 0
      };
    }
  }
  
  // 获取系统指标
  async getSystemMetrics() {
    try {
      // 这里应该从实际的系统监控API获取数据
      // 暂时返回模拟数据
      return {
        memoryUsage: Math.random() * 100, // 0-100%
        cpuUsage: Math.random() * 100,
        dbConnections: Math.floor(Math.random() * 50) + 10,
        diskUsage: Math.random() * 100
      };
    } catch (error) {
      console.error('Failed to get system metrics:', error);
      return {
        memoryUsage: 0,
        cpuUsage: 0,
        dbConnections: 0,
        diskUsage: 0
      };
    }
  }
  
  // 获取缓存指标
  async getCacheMetrics() {
    try {
      // 从Redis获取缓存统计
      const info = await this.redis.info('stats');
      const hits = parseInt(info.match(/keyspace_hits:(\d+)/)?.[1] || '0');
      const misses = parseInt(info.match(/keyspace_misses:(\d+)/)?.[1] || '0');
      
      const total = hits + misses;
      const hitRate = total > 0 ? (hits / total) * 100 : 0;
      
      return {
        hits,
        misses,
        hitRate,
        total
      };
    } catch (error) {
      console.error('Failed to get cache metrics:', error);
      return {
        hits: 0,
        misses: 0,
        hitRate: 0,
        total: 0
      };
    }
  }
  
  // 更新指标
  updateMetric(type, value) {
    const metric = this.metrics.get(type);
    if (!metric) return;
    
    metric.current = value;
    metric.lastUpdate = Date.now();
    
    // 添加到历史记录
    metric.history.push({
      value,
      timestamp: Date.now()
    });
    
    // 保持历史记录大小
    if (metric.history.length > CONFIG.monitoring.historySize) {
      metric.history.shift();
    }
  }
  
  // 检查告警
  async checkAlerts() {
    for (const [type, metric] of this.metrics) {
      const threshold = CONFIG.thresholds[type];
      if (!threshold) continue;
      
      const value = metric.current;
      let alertLevel = null;
      let message = '';
      
      // 检查警告阈值
      if (threshold.warning && this.isThresholdExceeded(value, threshold.warning, type)) {
        alertLevel = 'warning';
        message = this.generateAlertMessage(type, value, threshold.warning, 'warning');
      }
      
      // 检查严重阈值
      if (threshold.critical && this.isThresholdExceeded(value, threshold.critical, type)) {
        alertLevel = 'critical';
        message = this.generateAlertMessage(type, value, threshold.critical, 'critical');
      }
      
      // 触发告警
      if (alertLevel) {
        await this.triggerAlert(type, value, alertLevel, message);
      }
    }
  }
  
  // 检查阈值是否超过
  isThresholdExceeded(value, threshold, type) {
    // 对于"越高越坏"的指标（如响应时间、错误率）
    const highIsBad = ['responseTime', 'error_rate', 'memory_usage'];
    
    if (highIsBad.includes(type)) {
      return value > threshold;
    }
    
    // 对于"越高越好"的指标（如可用性、缓存命中率）
    return value < threshold;
  }
  
  // 生成告警消息
  generateAlertMessage(type, value, threshold, level) {
    const typeNames = {
      response_time: 'API响应时间',
      error_rate: '错误率',
      availability: '可用性',
      memory_usage: '内存使用率',
      cache_hit_rate: '缓存命中率'
    };
    
    const typeName = typeNames[type] || type;
    
    return `${typeName}超过${level === 'warning' ? '警告' : '严重'}阈值: ${value.toFixed(2)}${this.getUnit(type)} > ${threshold}${this.getUnit(type)}`;
  }
  
  // 获取单位
  getUnit(type) {
    const units = {
      response_time: 'ms',
      error_rate: '%',
      availability: '%',
      memory_usage: '%',
      cache_hit_rate: '%',
      throughput: ' req/s'
    };
    
    return units[type] || '';
  }
  
  // 触发告警
  async triggerAlert(type, value, level, message) {
    const alertKey = `${type}_${level}`;
    const now = Date.now();
    
    // 检查是否已经发送过类似的告警（避免重复告警）
    const lastAlert = this.alerts.get(alertKey);
    if (lastAlert && (now - lastAlert) < 300000) { // 5分钟内不重复告警
      return;
    }
    
    console.log(`🚨 ${level.toUpperCase()} ALERT: ${message}`);
    
    // 发送通知
    await this.sendNotification(level, message, {
      type,
      value,
      timestamp: now,
      threshold: CONFIG.thresholds[type][level]
    });
    
    // 记录告警时间
    this.alerts.set(alertKey, now);
  }
  
  // 发送通知
  async sendNotification(level, message, data) {
    try {
      // 邮件通知
      if (CONFIG.notifications.email.enabled) {
        await this.sendEmailNotification(level, message, data);
      }
      
      // Webhook通知
      if (CONFIG.notifications.webhook.enabled) {
        await this.sendWebhookNotification(level, message, data);
      }
    } catch (error) {
      console.error('Failed to send notification:', error);
    }
  }
  
  // 发送邮件通知
  async sendEmailNotification(level, message, data) {
    // 这里应该实现实际的邮件发送逻辑
    // 可以使用nodemailer或其他邮件库
    console.log(`📧 Email notification: ${level} - ${message}`);
  }
  
  // 发送Webhook通知
  async sendWebhookNotification(level, message, data) {
    try {
      await axios.post(CONFIG.notifications.webhook.url, {
        level,
        message,
        data,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Webhook notification failed:', error);
    }
  }
  
  // 存储指标到Redis
  async storeMetrics() {
    try {
      const timestamp = Date.now();
      const key = `metrics:${new Date(timestamp).toISOString().split('T')[0]}`;
      
      for (const [type, metric] of this.metrics) {
        const metricKey = `${key}:${type}`;
        const value = {
          current: metric.current,
          timestamp: timestamp,
          history: metric.history.slice(-10) // 只保存最近10个历史点
        };
        
        await this.redis.setex(metricKey, 86400, JSON.stringify(value)); // 24小时过期
      }
    } catch (error) {
      console.error('Failed to store metrics:', error);
    }
  }
  
  // 启动清理任务
  startCleanupTask() {
    const cleanup = async () => {
      if (!this.isRunning) return;
      
      try {
        // 清理过期的告警记录
        const now = Date.now();
        for (const [key, timestamp] of this.alerts) {
          if (now - timestamp > 3600000) { // 1小时后清理
            this.alerts.delete(key);
          }
        }
        
        console.log('🧹 Cleanup completed');
      } catch (error) {
        console.error('Cleanup error:', error);
      }
      
      setTimeout(cleanup, 3600000); // 每小时执行一次
    };
    
    cleanup();
  }
  
  // 启动报告生成任务
  startReportingTask() {
    const generateReport = async () => {
      if (!this.isRunning) return;
      
      try {
        await this.generatePerformanceReport();
      } catch (error) {
        console.error('Report generation error:', error);
      }
      
      setTimeout(generateReport, 3600000); // 每小时生成一次报告
    };
    
    generateReport();
  }
  
  // 生成性能报告
  async generatePerformanceReport() {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {},
      metrics: {},
      alerts: []
    };
    
    // 生成指标摘要
    for (const [type, metric] of this.metrics) {
      const history = metric.history;
      if (history.length === 0) continue;
      
      const values = history.map(h => h.value);
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      const min = Math.min(...values);
      const max = Math.max(...values);
      
      report.metrics[type] = {
        current: metric.current,
        average: avg,
        minimum: min,
        maximum: max,
        history: history.slice(-10)
      };
    }
    
    // 生成摘要
    report.summary = {
      totalRequests: this.metrics.get('throughput')?.current || 0,
      averageResponseTime: this.metrics.get('response_time')?.current || 0,
      errorRate: this.metrics.get('error_rate')?.current || 0,
      availability: this.metrics.get('availability')?.current || 0,
      cacheHitRate: this.metrics.get('cache_hit_rate')?.current || 0
    };
    
    // 保存报告
    const reportPath = path.join(__dirname, `performance-report-${Date.now()}.json`);
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    console.log(`📊 Performance report generated: ${reportPath}`);
  }
  
  // 获取当前指标
  getCurrentMetrics() {
    const result = {};
    for (const [type, metric] of this.metrics) {
      result[type] = {
        current: metric.current,
        lastUpdate: metric.lastUpdate,
        history: metric.history.slice(-10)
      };
    }
    return result;
  }
  
  // 获取历史指标
  async getHistoricalMetrics(type, hours = 24) {
    try {
      const key = `metrics:${new Date().toISOString().split('T')[0]}:${type}`;
      const data = await this.redis.get(key);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Failed to get historical metrics:', error);
      return null;
    }
  }
}

// 性能测试工具
class PerformanceTester {
  constructor(monitor) {
    this.monitor = monitor;
  }
  
  // 执行负载测试
  async loadTest(config) {
    const {
      endpoint,
      concurrentUsers = 10,
      duration = 60000, // 1分钟
      rampUpTime = 10000 // 10秒渐增
    } = config;
    
    console.log(`🚀 Starting load test: ${concurrentUsers} users for ${duration}ms`);
    
    const results = [];
    const startTime = Date.now();
    const endTime = startTime + duration;
    
    // 创建用户组
    const userGroups = [];
    for (let i = 0; i < concurrentUsers; i++) {
      const delay = (i / concurrentUsers) * rampUpTime;
      userGroups.push(setTimeout(() => {
        this.simulateUser(endpoint, endTime, results);
      }, delay));
    }
    
    // 等待测试完成
    await new Promise(resolve => {
      const checkComplete = () => {
        if (Date.now() >= endTime) {
          userGroups.forEach(clearTimeout);
          resolve();
        } else {
          setTimeout(checkComplete, 1000);
        }
      };
      checkComplete();
    });
    
    // 分析结果
    return this.analyzeLoadTestResults(results);
  }
  
  // 模拟用户
  async simulateUser(endpoint, endTime, results) {
    while (Date.now() < endTime) {
      try {
        const startTime = Date.now();
        const response = await axios.post(endpoint, {
          action: 'health_check'
        }, {
          timeout: 5000
        });
        
        const responseTime = Date.now() - startTime;
        results.push({
          success: response.status >= 200 && response.status < 300,
          responseTime,
          timestamp: Date.now()
        });
      } catch (error) {
        results.push({
          success: false,
          responseTime: Date.now() - Date.now(),
          error: error.message,
          timestamp: Date.now()
        });
      }
      
      // 随机间隔（1-3秒）
      await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 1000));
    }
  }
  
  // 分析负载测试结果
  analyzeLoadTestResults(results) {
    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);
    
    const responseTimes = successful.map(r => r.responseTime);
    responseTimes.sort((a, b) => a - b);
    
    const stats = {
      totalRequests: results.length,
      successfulRequests: successful.length,
      failedRequests: failed.length,
      successRate: (successful.length / results.length) * 100,
      averageResponseTime: responseTimes.length > 0 
        ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length 
        : 0,
      medianResponseTime: responseTimes.length > 0 
        ? responseTimes[Math.floor(responseTimes.length / 2)] 
        : 0,
      p95ResponseTime: responseTimes.length > 0 
        ? responseTimes[Math.floor(responseTimes.length * 0.95)] 
        : 0,
      p99ResponseTime: responseTimes.length > 0 
        ? responseTimes[Math.floor(responseTimes.length * 0.99)] 
        : 0,
      maxResponseTime: responseTimes.length > 0 ? Math.max(...responseTimes) : 0,
      minResponseTime: responseTimes.length > 0 ? Math.min(...responseTimes) : 0,
      requestsPerSecond: successful.length / (results.length > 0 ? (results[results.length - 1].timestamp - results[0].timestamp) / 1000 : 1)
    };
    
    console.log('📊 Load test results:', stats);
    return stats;
  }
}

// 主程序
async function main() {
  const monitor = new PerformanceMonitor();
  const tester = new PerformanceTester(monitor);
  
  // 启动监控
  await monitor.start();
  
  // 处理进程退出
  process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down monitor...');
    monitor.stop();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    console.log('\n🛑 Shutting down monitor...');
    monitor.stop();
    process.exit(0);
  });
  
  // 定期执行负载测试
  setInterval(async () => {
    try {
      console.log('🔄 Running scheduled load test...');
      await tester.loadTest({
        endpoint: CONFIG.apiEndpoints[0],
        concurrentUsers: 5,
        duration: 30000
      });
    } catch (error) {
      console.error('Scheduled load test failed:', error);
    }
  }, 3600000); // 每小时执行一次
  
  console.log('🎯 Performance monitoring system is running...');
}

// 如果直接运行此文件
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { PerformanceMonitor, PerformanceTester };
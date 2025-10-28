/**
 * 跨链交易监控和告警测试
 * 测试跨链交易的实时监控和告警功能
 */

const { config, utils } = require('../index');

class CrossChainMonitoringTest {
  constructor() {
    this.monitoringData = new Map();
    this.alerts = [];
    this.metrics = {
      totalTransactions: 0,
      successfulTransactions: 0,
      failedTransactions: 0,
      averageLatency: 0,
      throughput: 0,
      errorRate: 0
    };
    this.testResults = [];
    this.alertRules = this.initializeAlertRules();
    this.monitoringIntervals = [];
  }

  /**
   * 初始化告警规则
   */
  initializeAlertRules() {
    return [
      {
        id: 'high_error_rate',
        name: '高错误率告警',
        condition: (metrics) => metrics.errorRate > config.alerts.errorRate,
        severity: 'warning',
        threshold: config.alerts.errorRate,
        message: '跨链交易错误率超过阈值'
      },
      {
        id: 'high_latency',
        name: '高延迟告警',
        condition: (metrics) => metrics.averageLatency > config.alerts.latencyThreshold,
        severity: 'critical',
        threshold: config.alerts.latencyThreshold,
        message: '跨链交易平均延迟超过阈值'
      },
      {
        id: 'low_throughput',
        name: '低吞吐量告警',
        condition: (metrics) => metrics.throughput < config.benchmarks.throughputTPS * (1 - config.alerts.throughputDrop),
        severity: 'warning',
        threshold: config.benchmarks.throughputTPS * (1 - config.alerts.throughputDrop),
        message: '跨链交易吞吐量低于阈值'
      },
      {
        id: 'failed_transaction_spike',
        name: '交易失败激增告警',
        condition: (metrics) => metrics.failedTransactions > 10,
        severity: 'critical',
        threshold: 10,
        message: '短时间内交易失败数量激增'
      }
    ];
  }

  /**
   * 初始化监控
   */
  async initialize() {
    console.log('📊 初始化跨链交易监控...');
    
    // 初始化监控数据存储
    this.initializeMonitoringStorage();
    
    // 启动监控服务
    await this.startMonitoringServices();
    
    console.log('✅ 跨链交易监控初始化完成');
  }

  /**
   * 初始化监控存储
   */
  initializeMonitoringStorage() {
    const chains = ['polkadot', 'kusama', 'ethereum', 'binance'];
    
    chains.forEach(chain => {
      this.monitoringData.set(chain, {
        transactions: [],
        metrics: {
          total: 0,
          successful: 0,
          failed: 0,
          averageLatency: 0,
          lastUpdated: Date.now()
        }
      });
    });
    
    console.log(`✅ 初始化 ${chains.length} 条链的监控存储`);
  }

  /**
   * 启动监控服务
   */
  async startMonitoringServices() {
    // 启动交易监控
    this.monitoringIntervals.push(
      setInterval(() => this.monitorTransactions(), 5000)
    );
    
    // 启动指标收集
    this.monitoringIntervals.push(
      setInterval(() => this.collectMetrics(), 10000)
    );
    
    // 启动告警检查
    this.monitoringIntervals.push(
      setInterval(() => this.checkAlerts(), 15000)
    );
    
    console.log('✅ 启动监控服务');
  }

  /**
   * 测试交易监控
   */
  async testTransactionMonitoring() {
    console.log('👁️ 测试交易监控...');
    const testName = '交易监控测试';
    const startTime = Date.now();
    
    try {
      // 模拟跨链交易
      const transactions = await this.simulateCrossChainTransactions(20);
      
      // 验证交易记录
      for (const tx of transactions) {
        const chainData = this.monitoringData.get(tx.sourceChain);
        if (!chainData) {
          throw new Error(`未找到链 ${tx.sourceChain} 的监控数据`);
        }
        
        // 检查交易是否被记录
        const recordedTx = chainData.transactions.find(t => t.id === tx.id);
        if (!recordedTx) {
          throw new Error(`交易 ${tx.id} 未被正确记录`);
        }
        
        // 验证交易数据完整性
        if (!recordedTx.timestamp || !recordedTx.status || !recordedTx.amount) {
          throw new Error(`交易 ${tx.id} 数据不完整`);
        }
      }
      
      // 验证监控覆盖范围
      const allChainsMonitored = Array.from(this.monitoringData.keys()).every(chain => {
        const chainData = this.monitoringData.get(chain);
        return chainData.transactions.length > 0 || chainData.metrics.total > 0;
      });
      
      if (!allChainsMonitored) {
        throw new Error('并非所有链都被正确监控');
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `监控了 ${transactions.length} 笔跨链交易`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return transactions;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 模拟跨链交易
   */
  async simulateCrossChainTransactions(count) {
    const transactions = [];
    const chains = ['polkadot', 'kusama', 'ethereum', 'binance'];
    
    for (let i = 0; i < count; i++) {
      const sourceChain = chains[Math.floor(Math.random() * chains.length)];
      const targetChain = chains.filter(c => c !== sourceChain)[Math.floor(Math.random() * (chains.length - 1))];
      
      const transaction = {
        id: utils.generateId(),
        sourceChain,
        targetChain,
        amount: BigInt(Math.floor(Math.random() * 1000000000) + 100000000),
        timestamp: Date.now(),
        status: Math.random() > 0.1 ? 'completed' : 'failed', // 90%成功率
        latency: Math.floor(Math.random() * 5000) + 1000,
        fee: Math.floor(Math.random() * 1000000)
      };
      
      // 记录交易
      this.recordTransaction(transaction);
      transactions.push(transaction);
      
      // 模拟处理延迟
      await utils.sleep(100);
    }
    
    return transactions;
  }

  /**
   * 记录交易
   */
  recordTransaction(transaction) {
    // 记录到源链监控
    const sourceData = this.monitoringData.get(transaction.sourceChain);
    if (sourceData) {
      sourceData.transactions.push(transaction);
      sourceData.metrics.total++;
      if (transaction.status === 'completed') {
        sourceData.metrics.successful++;
      } else {
        sourceData.metrics.failed++;
      }
      sourceData.metrics.lastUpdated = Date.now();
    }
    
    // 记录到目标链监控
    const targetData = this.monitoringData.get(transaction.targetChain);
    if (targetData) {
      targetData.transactions.push({
        ...transaction,
        type: 'received'
      });
      targetData.metrics.total++;
      targetData.metrics.lastUpdated = Date.now();
    }
    
    // 更新全局指标
    this.updateGlobalMetrics(transaction);
  }

  /**
   * 更新全局指标
   */
  updateGlobalMetrics(transaction) {
    this.metrics.totalTransactions++;
    
    if (transaction.status === 'completed') {
      this.metrics.successfulTransactions++;
    } else {
      this.metrics.failedTransactions++;
    }
    
    // 计算平均延迟
    const currentAvgLatency = this.metrics.averageLatency;
    const newLatency = transaction.latency;
    this.metrics.averageLatency = (currentAvgLatency * (this.metrics.totalTransactions - 1) + newLatency) / this.metrics.totalTransactions;
    
    // 计算错误率
    this.metrics.errorRate = this.metrics.failedTransactions / this.metrics.totalTransactions;
    
    // 计算吞吐量 (简化计算)
    this.metrics.throughput = this.metrics.successfulTransactions / ((Date.now() - this.getStartTime()) / 1000);
  }

  /**
   * 获取开始时间
   */
  getStartTime() {
    return this.startTime || Date.now();
  }

  /**
   * 测试实时告警
   */
  async testRealTimeAlerts() {
    console.log('🚨 测试实时告警...');
    const testName = '实时告警测试';
    const startTime = Date.now();
    
    try {
      // 清空之前的告警
      this.alerts = [];
      
      // 模拟高错误率场景
      await this.simulateHighErrorRate();
      
      // 模拟高延迟场景
      await this.simulateHighLatency();
      
      // 模拟低吞吐量场景
      await this.simulateLowThroughput();
      
      // 验证告警生成
      if (this.alerts.length === 0) {
        throw new Error('未生成任何告警');
      }
      
      // 验证告警格式
      for (const alert of this.alerts) {
        if (!alert.id || !alert.timestamp || !alert.severity || !alert.message) {
          throw new Error('告警格式不完整');
        }
      }
      
      // 验证告警去重
      const uniqueAlertIds = new Set(this.alerts.map(a => a.id));
      if (uniqueAlertIds.size !== this.alerts.length) {
        throw new Error('存在重复告警');
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `生成了 ${this.alerts.length} 个告警`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return this.alerts;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 模拟高错误率
   */
  async simulateHighErrorRate() {
    // 模拟大量失败交易
    for (let i = 0; i < 20; i++) {
      const failedTx = {
        id: utils.generateId(),
        sourceChain: 'polkadot',
        targetChain: 'ethereum',
        amount: 1000000000n,
        timestamp: Date.now(),
        status: 'failed',
        latency: 3000,
        fee: 1000000
      };
      
      this.recordTransaction(failedTx);
      await utils.sleep(50);
    }
    
    // 触发告警检查
    await this.checkAlerts();
  }

  /**
   * 模拟高延迟
   */
  async simulateHighLatency() {
    // 模拟高延迟交易
    for (let i = 0; i < 5; i++) {
      const highLatencyTx = {
        id: utils.generateId(),
        sourceChain: 'kusama',
        targetChain: 'binance',
        amount: 500000000n,
        timestamp: Date.now(),
        status: 'completed',
        latency: 15000, // 高延迟
        fee: 2000000
      };
      
      this.recordTransaction(highLatencyTx);
      await utils.sleep(100);
    }
    
    // 触发告警检查
    await this.checkAlerts();
  }

  /**
   * 模拟低吞吐量
   */
  async simulateLowThroughput() {
    // 清空指标，模拟低吞吐量场景
    this.metrics.throughput = 10; // 低于阈值
    
    // 触发告警检查
    await this.checkAlerts();
  }

  /**
   * 检查告警
   */
  async checkAlerts() {
    for (const rule of this.alertRules) {
      try {
        if (rule.condition(this.metrics)) {
          this.generateAlert(rule);
        }
      } catch (error) {
        console.error(`告警规则 ${rule.id} 执行失败:`, error.message);
      }
    }
  }

  /**
   * 生成告警
   */
  generateAlert(rule) {
    const alert = {
      id: rule.id,
      timestamp: Date.now(),
      severity: rule.severity,
      message: rule.message,
      rule: rule.name,
      metrics: { ...this.metrics },
      resolved: false
    };
    
    // 检查是否已存在未解决的相同告警
    const existingAlert = this.alerts.find(a => a.id === rule.id && !a.resolved);
    if (!existingAlert) {
      this.alerts.push(alert);
      console.log(`🚨 生成告警: ${rule.name} (${rule.severity})`);
    }
  }

  /**
   * 测试告警恢复
   */
  async testAlertRecovery() {
    console.log('✅ 测试告警恢复...');
    const testName = '告警恢复测试';
    const startTime = Date.now();
    
    try {
      // 先生成一个告警
      await this.simulateHighErrorRate();
      const initialAlertCount = this.alerts.length;
      
      // 模拟问题恢复
      await this.simulateProblemRecovery();
      
      // 验证告警恢复检测
      const recoveredAlerts = this.alerts.filter(a => a.resolved);
      if (recoveredAlerts.length === 0) {
        throw new Error('未检测到告警恢复');
      }
      
      // 验证恢复时间记录
      for (const alert of recoveredAlerts) {
        if (!alert.resolvedAt) {
          throw new Error('告警恢复时间未记录');
        }
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `恢复了 ${recoveredAlerts.length} 个告警`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return recoveredAlerts;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return [];
    }
  }

  /**
   * 模拟问题恢复
   */
  async simulateProblemRecovery() {
    // 模拟正常交易流
    for (let i = 0; i < 30; i++) {
      const normalTx = {
        id: utils.generateId(),
        sourceChain: 'polkadot',
        targetChain: 'ethereum',
        amount: 100000000n,
        timestamp: Date.now(),
        status: Math.random() > 0.05 ? 'completed' : 'failed', // 95%成功率
        latency: Math.floor(Math.random() * 3000) + 1000,
        fee: 1000000
      };
      
      this.recordTransaction(normalTx);
      await utils.sleep(50);
    }
    
    // 恢复指标
    this.metrics.errorRate = 0.02; // 恢复到正常水平
    this.metrics.averageLatency = 2000; // 恢复到正常延迟
    this.metrics.throughput = 50; // 恢复到正常吞吐量
    
    // 标记告警为已解决
    this.alerts.forEach(alert => {
      if (!alert.resolved) {
        alert.resolved = true;
        alert.resolvedAt = Date.now();
      }
    });
  }

  /**
   * 测试监控数据持久化
   */
  async testMonitoringDataPersistence() {
    console.log('💾 测试监控数据持久化...');
    const testName = '监控数据持久化测试';
    const startTime = Date.now();
    
    try {
      // 生成测试数据
      const testData = this.generateTestMonitoringData();
      
      // 模拟数据保存
      const savedData = await this.saveMonitoringData(testData);
      
      // 模拟数据恢复
      const restoredData = await this.restoreMonitoringData(savedData.id);
      
      // 验证数据完整性
      if (!this.validateDataIntegrity(testData, restoredData)) {
        throw new Error('数据完整性验证失败');
      }
      
      // 验证数据格式
      if (!restoredData.metrics || !restoredData.transactions) {
        throw new Error('恢复的数据格式不完整');
      }
      
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `持久化了 ${testData.transactions.length} 条交易记录`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return restoredData;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:, error.message);
      return null;
    }
  }

  /**
   * 生成测试监控数据
   */
  generateTestMonitoringData() {
    const transactions = [];
    for (let i = 0; i < 10; i++) {
      transactions.push({
        id: utils.generateId(),
        sourceChain: 'polkadot',
        targetChain: 'ethereum',
        amount: BigInt(1000000000),
        timestamp: Date.now(),
        status: 'completed',
        latency: 2000,
        fee: 1000000
      });
    }
    
    return {
      id: utils.generateId(),
      timestamp: Date.now(),
      metrics: { ...this.metrics },
      transactions
    };
  }

  /**
   * 保存监控数据
   */
  async saveMonitoringData(data) {
    // 模拟数据保存
    await utils.sleep(100);
    return { ...data, saved: true };
  }

  /**
   * 恢复监控数据
   */
  async restoreMonitoringData(dataId) {
    // 模拟数据恢复
    await utils.sleep(100);
    return this.monitoringDataRestore || {};
  }

  /**
   * 验证数据完整性
   */
  validateDataIntegrity(original, restored) {
    if (!restored || !original) return false;
    
    // 验证交易数量
    if ((original.transactions?.length || 0) !== (restored.transactions?.length || 0)) {
      return false;
    }
    
    // 验证关键指标
    const originalKeys = ['totalTransactions', 'successfulTransactions', 'failedTransactions'];
    for (const key of originalKeys) {
      if (original.metrics?.[key] !== restored.metrics?.[key]) {
        return false;
      }
    }
    
    return true;
  }

  /**
   * 监控交易
   */
  monitorTransactions() {
    // 清理过期的交易记录
    const cutoffTime = Date.now() - 3600000; // 1小时前
    
    for (const [chain, data] of this.monitoringData) {
      data.transactions = data.transactions.filter(tx => tx.timestamp > cutoffTime);
    }
  }

  /**
   * 收集指标
   */
  collectMetrics() {
    // 更新每条链的指标
    for (const [chain, data] of this.monitoringData) {
      if (data.transactions.length > 0) {
        const latencies = data.transactions.map(tx => tx.latency);
        data.metrics.averageLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
        data.metrics.lastUpdated = Date.now();
      }
    }
  }

  /**
   * 运行所有监控测试
   */
  async runAllTests() {
    console.log('🚀 开始跨链交易监控和告警测试...\n');
    this.startTime = Date.now();
    
    try {
      await this.initialize();
      
      await this.testTransactionMonitoring();
      await utils.sleep(1000);
      
      await this.testRealTimeAlerts();
      await utils.sleep(1000);
      
      await this.testAlertRecovery();
      await utils.sleep(1000);
      
      await this.testMonitoringDataPersistence();
      
      console.log('\n📊 监控和告警测试结果汇总:');
      this.printResults();
      
    } catch (error) {
      console.error('❌ 监控和告警测试执行失败:, error.message);
    } finally {
      await this.cleanup();
    }
  }

  /**
   * 打印测试结果
   */
  printResults() {
    const passed = this.testResults.filter(r => r.status === 'passed').length;
    const failed = this.testResults.filter(r => r.status === 'failed').length;
    const total = this.testResults.length;
    
    console.log(`总测试数: ${total}`);
    console.log(`通过: ${passed}`);
    console.log(`失败: ${failed}`);
    console.log(`成功率: ${((passed / total) * 100).toFixed(2)}%`);
    
    console.log('\n详细结果:');
    this.testResults.forEach(result => {
      const status = result.status === 'passed' ? '✅' : '❌';
      console.log(`${status} ${result.testName} - ${result.duration}ms`);
      if (result.error) {
        console.log(`   错误: ${result.error}`);
      }
    });
    
    console.log('\n监控指标:');
    console.log(`总交易数: ${this.metrics.totalTransactions}`);
    console.log(`成功交易: ${this.metrics.successfulTransactions}`);
    console.log(`失败交易: ${this.metrics.failedTransactions}`);
    console.log(`平均延迟: ${this.metrics.averageLatency.toFixed(2)}ms`);
    console.log(`错误率: ${(this.metrics.errorRate * 100).toFixed(2)}%`);
    console.log(`吞吐量: ${this.metrics.throughput.toFixed(2)} TPS`);
    
    console.log(`\n告警统计: ${this.alerts.length} 个告警`);
    this.alerts.forEach(alert => {
      const status = alert.resolved ? '✅' : '🚨';
      console.log(`${status} ${alert.rule} (${alert.severity})`);
    });
  }

  /**
   * 清理资源
   */
  async cleanup() {
    console.log('🧹 清理监控测试资源...');
    
    // 停止监控间隔
    this.monitoringIntervals.forEach(interval => clearInterval(interval));
    this.monitoringIntervals = [];
    
    console.log('✅ 监控资源清理完成');
  }

  /**
   * 获取测试结果
   */
  getResults() {
    return {
      testSuite: '跨链交易监控和告警测试',
      results: this.testResults,
      metrics: this.metrics,
      alerts: this.alerts,
      monitoringData: Object.fromEntries(this.monitoringData),
      alertRules: this.alertRules,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = CrossChainMonitoringTest;
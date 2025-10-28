/**
 * 跨链支付功能测试主文件
 * 包含所有跨链支付相关功能的测试用例
 */

const path = require('path');

// 测试配置
const config = {
  // 网络配置
  networks: {
    polkadot: {
      endpoint: process.env.POLKADOT_ENDPOINT || 'ws://localhost:9944',
      types: {},
      metadata: {}
    },
    kusama: {
      endpoint: process.env.KUSAMA_ENDPOINT || 'ws://localhost:9933',
      types: {},
      metadata: {}
    },
    ethereum: {
      endpoint: process.env.ETHEREUM_ENDPOINT || 'http://localhost:8545',
      chainId: 1337
    },
    binance: {
      endpoint: process.env.BINANCE_ENDPOINT || 'https://data-seed-prebsc-1-s1.binance.org:8545',
      chainId: 97
    }
  },

  // 测试参数
  testParams: {
    timeout: 300000,
    retryAttempts: 3,
    batchSize: 10,
    concurrentTests: 5
  },

  // 性能基准
  benchmarks: {
    xcmMessageLatency: 5000, // 5秒
    assetTransferTime: 30000, // 30秒
    routingDecisionTime: 2000, // 2秒
    monitoringLatency: 1000, // 1秒
    throughputTPS: 100 // 每秒100笔交易
  },

  // 告警阈值
  alerts: {
    errorRate: 0.05, // 5%
    latencyThreshold: 10000, // 10秒
    throughputDrop: 0.2 // 20%
  }
};

// 测试结果统计
class TestReporter {
  constructor() {
    this.results = {
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      duration: 0
    };
    this.details = [];
  }

  addResult(testName, status, duration, error = null) {
    this.results.total++;
    if (status === 'passed') this.results.passed++;
    else if (status === 'failed') this.results.failed++;
    else this.results.skipped++;

    this.details.push({
      testName,
      status,
      duration,
      error: error ? error.message : null,
      timestamp: new Date().toISOString()
    });
  }

  generateReport() {
    const passRate = (this.results.passed / this.results.total * 100).toFixed(2);
    const report = {
      summary: {
        ...this.results,
        passRate: `${passRate}%`
      },
      details: this.details,
      timestamp: new Date().toISOString(),
      config
    };

    return report;
  }
}

// 工具函数
const utils = {
  // 生成唯一ID
  generateId: () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  },

  // 等待函数
  sleep: (ms) => new Promise(resolve => setTimeout(resolve, ms)),

  // 重试函数
  retry: async (fn, attempts = 3, delay = 1000) => {
    for (let i = 0; i < attempts; i++) {
      try {
        return await fn();
      } catch (error) {
        if (i === attempts - 1) throw error;
        await utils.sleep(delay * Math.pow(2, i)); // 指数退避
      }
    }
  },

  // 验证响应时间
  validateLatency: (startTime, threshold) => {
    const latency = Date.now() - startTime;
    return latency <= threshold;
  },

  // 计算统计指标
  calculateStats: (values) => {
    const sorted = values.sort((a, b) => a - b);
    const sum = values.reduce((a, b) => a + b, 0);
    const avg = sum / values.length;
    const median = sorted[Math.floor(sorted.length / 2)];
    const min = Math.min(...values);
    const max = Math.max(...values);

    return { avg, median, min, max, count: values.length };
  }
};

// 导出模块
module.exports = {
  config,
  TestReporter,
  utils
};
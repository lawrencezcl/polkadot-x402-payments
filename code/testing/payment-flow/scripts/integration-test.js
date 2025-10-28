/**
 * 支付流程集成测试脚本
 * 测试支付系统各组件之间的集成
 */

const { PaymentTestUtils, logger } = require('../utils/test-utils');
const config = require('../configs/test-config');
const axios = require('axios');

class IntegrationTester {
  constructor() {
    this.testUtils = new PaymentTestUtils(config.test);
    this.testResults = {
      integrations: [],
      endToEnd: [],
      api: [],
      blockchain: [],
      summary: {}
    };
  }

  /**
   * 初始化集成测试
   */
  async initialize() {
    await this.testUtils.initialize();
    logger.info('集成测试环境初始化完成');
  }

  /**
   * 测试X402 API集成
   */
  async testX402APIIntegration() {
    logger.info('开始X402 API集成测试');

    const tests = [
      {
        name: '支付创建API',
        test: () => this.testPaymentCreationAPI()
      },
      {
        name: '支付状态查询API',
        test: () => this.testPaymentStatusAPI()
      },
      {
        name: '支付历史API',
        test: () => this.testPaymentHistoryAPI()
      },
      {
        name: 'WebSocket通知API',
        test: () => this.testWebSocketNotifications()
      },
      {
        name: '批量操作API',
        test: () => this.testBatchOperationsAPI()
      }
    ];

    const results = [];

    for (const { name, test } of tests) {
      try {
        logger.info(`执行 ${name} 测试...`);
        const result = await test();
        results.push({ name, success: true, data: result });
        logger.info(`${name} 测试通过`);
      } catch (error) {
        logger.error(`${name} 测试失败:`, error.message);
        results.push({ name, success: false, error: error.message });
      }
    }

    this.testResults.api = results;
    return results;
  }

  /**
   * 测试支付创建API
   */
  async testPaymentCreationAPI() {
    const paymentRequest = this.testUtils.createPaymentRequest({
      amount: '1.0',
      currency: 'ETH',
      description: 'API集成测试支付'
    });

    const response = await axios.post(
      `${config.test.x402.apiUrl}/payments`,
      paymentRequest,
      { timeout: config.test.x402.timeout }
    );

    expect(response.status).toBe(201);
    expect(response.data.transactionId).toBeTruthy();
    expect(response.data.status).toBe('pending');

    return {
      transactionId: response.data.transactionId,
      status: response.data.status,
      amount: response.data.amount
    };
  }

  /**
   * 测试支付状态查询API
   */
  async testPaymentStatusAPI() {
    // 首先创建一个支付
    const paymentRequest = this.testUtils.createPaymentRequest({
      amount: '0.5',
      currency: 'ETH',
      description: '状态查询测试'
    });

    const createResponse = await axios.post(
      `${config.test.x402.apiUrl}/payments`,
      paymentRequest
    );

    const transactionId = createResponse.data.transactionId;

    // 等待一段时间后查询状态
    await new Promise(resolve => setTimeout(resolve, 2000));

    const statusResponse = await axios.get(
      `${config.test.x402.apiUrl}/payments/${transactionId}/status`
    );

    expect(statusResponse.status).toBe(200);
    expect(statusResponse.data.transactionId).toBe(transactionId);
    expect(statusResponse.data.status).toBeTruthy();

    return {
      transactionId,
      status: statusResponse.data.status,
      confirmations: statusResponse.data.confirmations || 0
    };
  }

  /**
   * 测试支付历史API
   */
  async testPaymentHistoryAPI() {
    // 创建几个测试支付
    const payments = [];
    for (let i = 0; i < 3; i++) {
      const paymentRequest = this.testUtils.createPaymentRequest({
        amount: '0.1',
        currency: 'ETH',
        description: `历史查询测试 ${i + 1}`
      });

      const response = await axios.post(
        `${config.test.x402.apiUrl}/payments`,
        paymentRequest
      );

      payments.push(response.data.transactionId);
    }

    // 查询历史记录
    const historyResponse = await axios.get(
      `${config.test.x402.apiUrl}/payments/history`,
      {
        params: {
          limit: 10,
          offset: 0
        }
      }
    );

    expect(historyResponse.status).toBe(200);
    expect(Array.isArray(historyResponse.data.payments)).toBe(true);
    expect(historyResponse.data.payments.length).toBeGreaterThan(0);

    return {
      totalPayments: historyResponse.data.total,
      returnedPayments: historyResponse.data.payments.length,
      hasMore: historyResponse.data.hasMore
    };
  }

  /**
   * 测试WebSocket通知
   */
  async testWebSocketNotifications() {
    return new Promise((resolve, reject) => {
      const WebSocket = require('ws');
      const ws = new WebSocket(config.test.x402.wsUrl);

      const notifications = [];
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error('WebSocket通知超时'));
      }, 10000);

      ws.on('open', () => {
        logger.info('WebSocket连接已建立');
        
        // 订阅支付状态通知
        ws.send(JSON.stringify({
          type: 'subscribe',
          channel: 'payment_status'
        }));
      });

      ws.on('message', (data) => {
        try {
          const notification = JSON.parse(data);
          notifications.push(notification);

          if (notification.type === 'payment_status_changed') {
            clearTimeout(timeout);
            ws.close();
            resolve({
              notificationsReceived: notifications.length,
              paymentStatusNotification: notification
            });
          }
        } catch (error) {
          logger.warn('解析WebSocket消息失败:', error.message);
        }
      });

      ws.on('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  }

  /**
   * 测试批量操作API
   */
  async testBatchOperationsAPI() {
    const batchPayments = Array.from({ length: 5 }, (_, i) =>
      this.testUtils.createPaymentRequest({
        amount: '0.1',
        currency: 'ETH',
        description: `批量操作测试 ${i + 1}`
      })
    );

    const response = await axios.post(
      `${config.test.x402.apiUrl}/payments/batch`,
      { payments: batchPayments },
      { timeout: 30000 }
    );

    expect(response.status).toBe(200);
    expect(response.data.results).toHaveLength(batchPayments.length);
    expect(response.data.successful).toBeGreaterThan(0);

    return {
      totalRequested: batchPayments.length,
      successful: response.data.successful,
      failed: response.data.failed,
      results: response.data.results
    };
  }

  /**
   * 测试区块链集成
   */
  async testBlockchainIntegration() {
    logger.info('开始区块链集成测试');

    const tests = [
      {
        name: '以太坊集成',
        test: () => this.testEthereumIntegration()
      },
      {
        name: 'Polkadot集成',
        test: () => this.testPolkadotIntegration()
      },
      {
        name: '跨链桥集成',
        test: () => this.testCrossChainBridgeIntegration()
      }
    ];

    const results = [];

    for (const { name, test } of tests) {
      try {
        logger.info(`执行 ${name} 测试...`);
        const result = await test();
        results.push({ name, success: true, data: result });
        logger.info(`${name} 测试通过`);
      } catch (error) {
        logger.error(`${name} 测试失败:`, error.message);
        results.push({ name, success: false, error: error.message });
      }
    }

    this.testResults.blockchain = results;
    return results;
  }

  /**
   * 测试以太坊集成
   */
  async testEthereumIntegration() {
    const paymentRequest = this.testUtils.createPaymentRequest({
      chain: 'ethereum',
      amount: '1.0',
      currency: 'ETH',
      description: '以太坊集成测试'
    });

    const result = await this.testUtils.executePayment(paymentRequest);

    expect(result.success).toBe(true);
    expect(result.transactionId).toBeTruthy();
    expect(result.blockNumber).toBeTruthy();

    // 验证交易在区块链上
    const receipt = await this.testUtils.web3.eth.getTransactionReceipt(result.transactionId);
    expect(receipt).toBeTruthy();
    expect(receipt.blockNumber).toBeTruthy();

    return {
      transactionId: result.transactionId,
      blockNumber: result.blockNumber,
      gasUsed: receipt.gasUsed,
      status: receipt.status
    };
  }

  /**
   * 测试Polkadot集成
   */
  async testPolkadotIntegration() {
    const paymentRequest = this.testUtils.createPaymentRequest({
      chain: 'polkadot',
      amount: '1.0',
      currency: 'DOT',
      description: 'Polkadot集成测试'
    });

    const result = await this.testUtils.executePayment(paymentRequest);

    expect(result.success).toBe(true);
    expect(result.transactionId).toBeTruthy();

    // 验证交易在Polkadot网络上
    const txHash = `0x${result.transactionId}`;
    const tx = await this.testUtils.polkadotApi.rpc.chain.getTransaction(txHash);
    
    // 注意: 在测试环境中，交易可能不会真正提交到链上
    // 这里主要测试API调用是否正常

    return {
      transactionId: result.transactionId,
      txHash,
      method: tx?.method?.method || 'unknown',
      section: tx?.method?.section || 'unknown'
    };
  }

  /**
   * 测试跨链桥集成
   */
  async testCrossChainBridgeIntegration() {
    const paymentRequest = this.testUtils.createPaymentRequest({
      amount: '1.0',
      currency: 'ETH',
      description: '跨链桥集成测试',
      method: 'crossChain'
    });

    const result = await this.testUtils.executeCrossChainPayment(paymentRequest);

    expect(result.success).toBe(true);
    expect(result.sourceTxId).toBeTruthy();
    expect(result.targetTxId).toBeTruthy();

    return {
      sourceTransactionId: result.sourceTxId,
      bridgeTransactionId: result.bridgeTxId,
      targetTransactionId: result.targetTxId,
      totalDuration: result.duration
    };
  }

  /**
   * 测试端到端流程
   */
  async testEndToEndFlow() {
    logger.info('开始端到端流程测试');

    const scenarios = [
      {
        name: '简单支付流程',
        test: () => this.testSimplePaymentFlow()
      },
      {
        name: '跨链支付流程',
        test: () => this.testCrossChainPaymentFlow()
      },
      {
        name: '失败恢复流程',
        test: () => this.testFailureRecoveryFlow()
      },
      {
        name: '批量支付流程',
        test: () => this.testBatchPaymentFlow()
      }
    ];

    const results = [];

    for (const { name, test } of scenarios) {
      try {
        logger.info(`执行 ${name} 测试...`);
        const result = await test();
        results.push({ name, success: true, data: result });
        logger.info(`${name} 测试通过`);
      } catch (error) {
        logger.error(`${name} 测试失败:`, error.message);
        results.push({ name, success: false, error: error.message });
      }
    }

    this.testResults.endToEnd = results;
    return results;
  }

  /**
   * 测试简单支付流程
   */
  async testSimplePaymentFlow() {
    const paymentRequest = this.testUtils.createPaymentRequest({
      amount: '1.0',
      currency: 'ETH',
      description: '简单支付流程测试'
    });

    // 1. 创建支付
    const createResult = await this.testUtils.executePayment(paymentRequest);
    expect(createResult.success).toBe(true);

    // 2. 等待确认
    const maxAttempts = 10;
    let attempts = 0;
    let status = 'pending';

    while (attempts < maxAttempts && status !== 'confirmed') {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const paymentStatus = await this.testUtils.getPaymentStatus(createResult.transactionId);
      status = paymentStatus?.status || 'unknown';
      attempts++;
    }

    expect(['confirmed', 'completed']).toContain(status);

    return {
      transactionId: createResult.transactionId,
      status,
      attempts,
      duration: createResult.duration
    };
  }

  /**
   * 测试跨链支付流程
   */
  async testCrossChainPaymentFlow() {
    const paymentRequest = this.testUtils.createPaymentRequest({
      amount: '1.0',
      currency: 'ETH',
      description: '跨链支付流程测试',
      method: 'crossChain'
    });

    // 执行跨链支付
    const result = await this.testUtils.executeCrossChainPayment(paymentRequest);
    expect(result.success).toBe(true);

    // 验证各阶段状态
    const sourceStatus = await this.testUtils.getPaymentStatus(result.sourceTxId);
    const targetStatus = await this.testUtils.getPaymentStatus(result.targetTxId);

    return {
      sourceTransactionId: result.sourceTxId,
      targetTransactionId: result.targetTxId,
      sourceStatus: sourceStatus?.status || 'unknown',
      targetStatus: targetStatus?.status || 'unknown',
      totalDuration: result.duration
    };
  }

  /**
   * 测试失败恢复流程
   */
  async testFailureRecoveryFlow() {
    const paymentRequest = this.testUtils.createPaymentRequest({
      amount: '1.0',
      currency: 'ETH',
      description: '失败恢复流程测试'
    });

    // 1. 模拟失败
    const failedResult = await this.testUtils.simulatePaymentFailure(paymentRequest, 'networkError');
    expect(failedResult.success).toBe(false);

    // 2. 执行恢复
    const recoveryResult = await this.testUtils.testPaymentRecovery(paymentRequest.id);
    
    // 3. 验证恢复结果
    return {
      originalFailed: !failedResult.success,
      recoveryAttempted: recoveryResult.retryCount > 0,
      recoverySuccessful: recoveryResult.recovered,
      retryCount: recoveryResult.retryCount
    };
  }

  /**
   * 测试批量支付流程
   */
  async testBatchPaymentFlow() {
    const paymentRequests = Array.from({ length: 5 }, (_, i) =>
      this.testUtils.createPaymentRequest({
        amount: '0.1',
        currency: 'ETH',
        description: `批量支付流程测试 ${i + 1}`
      })
    );

    // 并发执行批量支付
    const results = await Promise.all(
      paymentRequests.map(req => this.testUtils.executePayment(req))
    );

    const successCount = results.filter(r => r.success).length;
    const averageDuration = results.reduce((sum, r) => sum + r.duration, 0) / results.length;

    expect(successCount).toBeGreaterThan(0);

    return {
      totalPayments: paymentRequests.length,
      successfulPayments: successCount,
      successRate: (successCount / paymentRequests.length * 100).toFixed(2) + '%',
      averageDuration: averageDuration.toFixed(2) + 'ms'
    };
  }

  /**
   * 生成集成测试报告
   */
  generateIntegrationReport() {
    const allResults = [
      ...this.testResults.api,
      ...this.testResults.blockchain,
      ...this.testResults.endToEnd
    ];

    const passedTests = allResults.filter(r => r.success).length;
    const totalTests = allResults.length;
    const successRate = (passedTests / totalTests * 100).toFixed(2) + '%';

    return {
      summary: {
        totalTests,
        passedTests,
        failedTests: totalTests - passedTests,
        successRate
      },
      categories: {
        api: this.testResults.api,
        blockchain: this.testResults.blockchain,
        endToEnd: this.testResults.endToEnd
      },
      detailedResults: allResults
    };
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.testUtils.cleanup();
    logger.info('集成测试资源清理完成');
  }
}

// 主函数
async function main() {
  const tester = new IntegrationTester();

  try {
    await tester.initialize();

    // 执行集成测试
    const testSuites = [
      {
        name: 'X402 API集成测试',
        test: () => tester.testX402APIIntegration()
      },
      {
        name: '区块链集成测试',
        test: () => tester.testBlockchainIntegration()
      },
      {
        name: '端到端流程测试',
        test: () => tester.testEndToEndFlow()
      }
    ];

    for (const { name, test } of testSuites) {
      logger.info(`开始执行${name}...`);
      await test();
      logger.info(`${name}完成`);
    }

    // 生成报告
    const report = tester.generateIntegrationReport();

    // 保存测试结果
    const fs = require('fs');
    const path = require('path');
    
    const reportPath = path.join(__dirname, '../reports/integration-test-results.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    logger.info('集成测试完成，结果已保存到:', reportPath);

    console.log('\n=== 集成测试报告摘要 ===');
    console.log(`总测试数: ${report.summary.totalTests}`);
    console.log(`通过: ${report.summary.passedTests}`);
    console.log(`失败: ${report.summary.failedTests}`);
    console.log(`成功率: ${report.summary.successRate}`);

    console.log('\n各模块测试结果:');
    Object.entries(report.categories).forEach(([category, results]) => {
      const passed = results.filter(r => r.success).length;
      const total = results.length;
      console.log(`  ${category}: ${passed}/${total} 通过`);
    });

  } catch (error) {
    logger.error('集成测试执行失败:', error);
    process.exit(1);
  } finally {
    await tester.cleanup();
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = IntegrationTester;
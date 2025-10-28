/**
 * 支付流程测试工具和辅助函数
 */

const axios = require('axios');
const Web3 = require('web3');
const { ApiPromise, WsProvider } = require('@polkadot/api');
const winston = require('winston');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');

// 配置日志
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'reports/test.log' }),
    new winston.transports.Console()
  ]
});

class PaymentTestUtils {
  constructor(config) {
    this.config = config;
    this.web3 = null;
    this.polkadotApi = null;
    this.metrics = {
      payments: [],
      errors: [],
      performance: []
    };
  }

  /**
   * 初始化测试环境
   */
  async initialize() {
    try {
      // 初始化Web3
      this.web3 = new Web3(this.config.networks.ethereum.rpcUrl);
      
      // 初始化Polkadot API
      const wsProvider = new WsProvider(this.config.networks.polkadot.wsUrl);
      this.polkadotApi = await ApiPromise.create({ provider: wsProvider });
      
      logger.info('测试环境初始化完成');
      return true;
    } catch (error) {
      logger.error('测试环境初始化失败:', error);
      throw error;
    }
  }

  /**
   * 创建测试支付请求
   */
  createPaymentRequest(options = {}) {
    const {
      amount = '1.0',
      currency = 'ETH',
      description = '测试支付',
      method = 'direct',
      chain = 'ethereum'
    } = options;

    return {
      id: uuidv4(),
      timestamp: Date.now(),
      amount: this.web3.utils.toWei(amount, 'ether'),
      currency,
      description,
      method,
      chain,
      payer: this.config.accounts.payer[chain],
      payee: this.config.accounts.payee[chain],
      metadata: {
        testId: uuidv4(),
        testType: 'payment_flow_test'
      }
    };
  }

  /**
   * 执行支付请求
   */
  async executePayment(paymentRequest) {
    const startTime = Date.now();
    let result = {
      success: false,
      transactionId: null,
      error: null,
      duration: 0,
      blockNumber: null,
      confirmations: 0
    };

    try {
      logger.info('开始执行支付:', paymentRequest.id);

      // 发送支付请求到X402 API
      const response = await axios.post(
        `${this.config.x402.apiUrl}/payments`,
        paymentRequest,
        { timeout: this.config.x402.timeout }
      );

      result.transactionId = response.data.transactionId;
      result.success = true;

      // 等待交易确认
      if (paymentRequest.chain === 'ethereum') {
        const receipt = await this.waitForTransactionConfirmation(
          result.transactionId,
          this.config.x402.timeout
        );
        result.blockNumber = receipt.blockNumber;
        result.confirmations = receipt.confirmations;
      }

      result.duration = Date.now() - startTime;
      
      logger.info('支付执行成功:', {
        transactionId: result.transactionId,
        duration: result.duration
      });

    } catch (error) {
      result.error = error.message;
      result.duration = Date.now() - startTime;
      
      logger.error('支付执行失败:', {
        paymentId: paymentRequest.id,
        error: error.message
      });
    }

    // 记录性能指标
    this.recordMetric('payment', result);
    
    return result;
  }

  /**
   * 等待交易确认
   */
  async waitForTransactionConfirmation(txHash, timeout = 30000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        const receipt = await this.web3.eth.getTransactionReceipt(txHash);
        if (receipt && receipt.blockNumber) {
          const currentBlock = await this.web3.eth.getBlockNumber();
          return {
            blockNumber: receipt.blockNumber,
            confirmations: currentBlock - receipt.blockNumber,
            status: receipt.status
          };
        }
      } catch (error) {
        logger.warn('获取交易回执失败:', error.message);
      }
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    throw new Error('交易确认超时');
  }

  /**
   * 执行跨链支付
   */
  async executeCrossChainPayment(paymentRequest) {
    const result = {
      success: false,
      bridgeTxId: null,
      sourceTxId: null,
      targetTxId: null,
      error: null,
      duration: 0
    };

    const startTime = Date.now();

    try {
      logger.info('开始执行跨链支付:', paymentRequest.id);

      // 步骤1: 在源链锁定资金
      const sourceResult = await this.lockFundsOnSourceChain(paymentRequest);
      if (!sourceResult.success) {
        throw new Error('源链资金锁定失败');
      }
      result.sourceTxId = sourceResult.txId;

      // 步骤2: 触发跨链桥接
      const bridgeResult = await this.triggerCrossChainBridge(paymentRequest, sourceResult.txId);
      if (!bridgeResult.success) {
        throw new Error('跨链桥接失败');
      }
      result.bridgeTxId = bridgeResult.txId;

      // 步骤3: 在目标链释放资金
      const targetResult = await this.releaseFundsOnTargetChain(paymentRequest, bridgeResult.txId);
      if (!targetResult.success) {
        throw new Error('目标链资金释放失败');
      }
      result.targetTxId = targetResult.txId;

      result.success = true;
      result.duration = Date.now() - startTime;

      logger.info('跨链支付执行成功:', {
        paymentId: paymentRequest.id,
        sourceTxId: result.sourceTxId,
        targetTxId: result.targetTxId,
        duration: result.duration
      });

    } catch (error) {
      result.error = error.message;
      result.duration = Date.now() - startTime;
      
      logger.error('跨链支付执行失败:', {
        paymentId: paymentRequest.id,
        error: error.message
      });
    }

    return result;
  }

  /**
   * 在源链锁定资金
   */
  async lockFundsOnSourceChain(paymentRequest) {
    // 模拟源链资金锁定
    return {
      success: true,
      txId: `source_${uuidv4()}`,
      amount: paymentRequest.amount
    };
  }

  /**
   * 触发跨链桥接
   */
  async triggerCrossChainBridge(paymentRequest, sourceTxId) {
    // 模拟跨链桥接
    return {
      success: true,
      txId: `bridge_${uuidv4()}`,
      sourceTxId
    };
  }

  /**
   * 在目标链释放资金
   */
  async releaseFundsOnTargetChain(paymentRequest, bridgeTxId) {
    // 模拟目标链资金释放
    return {
      success: true,
      txId: `target_${uuidv4()}`,
      bridgeTxId
    };
  }

  /**
   * 模拟支付失败场景
   */
  async simulatePaymentFailure(paymentRequest, failureType) {
    const scenarios = {
      insufficientFunds: () => {
        paymentRequest.amount = '1000000'; // 巨额金额
      },
      networkError: () => {
        // 模拟网络错误
        throw new Error('网络连接失败');
      },
      contractError: () => {
        // 模拟合约错误
        throw new Error('智能合约执行失败');
      },
      timeout: () => {
        // 模拟超时
        return new Promise(resolve => setTimeout(resolve, 60000));
      }
    };

    if (scenarios[failureType]) {
      await scenarios[failureType]();
    }

    return this.executePayment(paymentRequest);
  }

  /**
   * 测试支付恢复机制
   */
  async testPaymentRecovery(failedPaymentId) {
    const recoveryResult = {
      success: false,
      recovered: false,
      error: null,
      retryCount: 0
    };

    try {
      logger.info('开始支付恢复流程:', failedPaymentId);

      // 获取失败支付信息
      const failedPayment = await this.getPaymentStatus(failedPaymentId);
      if (!failedPayment) {
        throw new Error('未找到失败支付记录');
      }

      // 重试支付
      let retryCount = 0;
      const maxRetries = 3;

      while (retryCount < maxRetries && !recoveryResult.recovered) {
        retryCount++;
        recoveryResult.retryCount = retryCount;

        logger.info(`重试支付 (${retryCount}/${maxRetries}):`, failedPaymentId);

        try {
          const retryResult = await this.executePayment(failedPayment);
          if (retryResult.success) {
            recoveryResult.recovered = true;
            recoveryResult.success = true;
            recoveryResult.newTransactionId = retryResult.transactionId;
            break;
          }
        } catch (error) {
          logger.warn(`重试失败 (${retryCount}):`, error.message);
        }

        // 等待重试间隔
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      if (!recoveryResult.recovered) {
        recoveryResult.error = '达到最大重试次数，恢复失败';
      }

    } catch (error) {
      recoveryResult.error = error.message;
    }

    return recoveryResult;
  }

  /**
   * 获取支付状态
   */
  async getPaymentStatus(paymentId) {
    try {
      const response = await axios.get(
        `${this.config.x402.apiUrl}/payments/${paymentId}/status`
      );
      return response.data;
    } catch (error) {
      logger.error('获取支付状态失败:', error.message);
      return null;
    }
  }

  /**
   * 记录性能指标
   */
  recordMetric(type, data) {
    const metric = {
      type,
      timestamp: Date.now(),
      ...data
    };

    this.metrics[type === 'payment' ? 'payments' : 'errors'].push(metric);
  }

  /**
   * 生成性能报告
   */
  generatePerformanceReport() {
    const payments = this.metrics.payments;
    
    if (payments.length === 0) {
      return { message: '没有性能数据' };
    }

    const durations = payments.map(p => p.duration);
    const successRate = payments.filter(p => p.success).length / payments.length;

    return {
      totalPayments: payments.length,
      successRate: (successRate * 100).toFixed(2) + '%',
      averageDuration: (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2) + 'ms',
      minDuration: Math.min(...durations) + 'ms',
      maxDuration: Math.max(...durations) + 'ms',
      p95Duration: this.calculatePercentile(durations, 95) + 'ms',
      p99Duration: this.calculatePercentile(durations, 99) + 'ms'
    };
  }

  /**
   * 计算百分位数
   */
  calculatePercentile(values, percentile) {
    const sorted = values.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }

  /**
   * 清理测试环境
   */
  async cleanup() {
    try {
      if (this.polkadotApi) {
        await this.polkadotApi.disconnect();
      }
      
      logger.info('测试环境清理完成');
    } catch (error) {
      logger.error('测试环境清理失败:', error);
    }
  }
}

module.exports = {
  PaymentTestUtils,
  logger
};
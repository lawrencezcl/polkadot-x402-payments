import { 
  X402ContractSDK, 
  createSDK, 
  createDevelopmentSDK,
  Networks,
  Contracts,
  Events,
  PaymentStatus,
  PaymentType,
  TransactionStatus
} from './src/index';

/**
 * X402合约SDK使用示例
 */
class SDKExample {
  private sdk: X402ContractSDK;

  constructor() {
    // 创建SDK实例
    this.sdk = createSDK('development', 'development', {
      timeout: 30000,
      retryAttempts: 3,
      enableLogging: true,
      enableMetrics: true
    });
  }

  /**
   * 基础使用示例
   */
  async basicUsageExample(): Promise<void> {
    try {
      console.log('=== 基础使用示例 ===');

      // 1. 初始化SDK
      await this.sdk.initialize();
      console.log('SDK初始化完成');

      // 2. 加载账户（使用助记词）
      const mnemonic = 'your mnemonic phrase here';
      await this.sdk.loadAccount(mnemonic);
      console.log('账户加载完成');

      // 3. 获取账户余额
      const balance = await this.sdk.getBalance();
      console.log('账户余额:', balance);

      // 4. 创建支付
      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000000', // 1 DOT
        expiry: Date.now() + 3600000, // 1小时后过期
        description: '示例支付',
        paymentType: 'Regular' as const,
        metadata: '示例元数据'
      };

      const paymentId = await this.sdk.createPayment(paymentRequest);
      console.log('支付创建成功，ID:', paymentId);

      // 5. 获取支付信息
      const payment = await this.sdk.getPayment(paymentId);
      console.log('支付信息:', payment);

      // 6. 执行支付
      const transactionResult = await this.sdk.executePayment(paymentId);
      console.log('交易结果:', transactionResult);

      // 7. 验证交易状态
      const verifiedResult = await this.sdk.verifyTransaction(transactionResult.hash);
      console.log('验证结果:', verifiedResult);

    } catch (error) {
      console.error('基础使用示例失败:', error);
    }
  }

  /**
   * 事件监听示例
   */
  async eventListeningExample(): Promise<void> {
    try {
      console.log('=== 事件监听示例 ===');

      // 初始化SDK
      await this.sdk.initialize();

      // 订阅事件
      const paymentCreatedSubscription = this.sdk.subscribeToEvents(
        Events.PAYMENT_CREATED,
        (event) => {
          console.log('收到支付创建事件:', event.data);
        }
      );

      const paymentExecutedSubscription = this.sdk.subscribeToEvents(
        Events.PAYMENT_EXECUTED,
        (event) => {
          console.log('收到支付执行事件:', event.data);
        }
      );

      const balanceUpdatedSubscription = this.sdk.subscribeToEvents(
        Events.BALANCE_UPDATED,
        (event) => {
          console.log('收到余额更新事件:', event.data);
        }
      );

      // 监听SDK事件
      this.sdk.on(Events.INITIALIZED, () => {
        console.log('SDK已初始化');
      });

      this.sdk.on(Events.CONNECTED, (data) => {
        console.log('已连接到网络:', data);
      });

      this.sdk.on(Events.ERROR, (error) => {
        console.error('SDK错误:', error);
      });

      // 执行一些操作来触发事件
      const mnemonic = 'your mnemonic phrase here';
      await this.sdk.loadAccount(mnemonic);

      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000000',
        expiry: Date.now() + 3600000,
        description: '事件监听测试支付',
        paymentType: 'Regular' as const
      };

      await this.sdk.createPayment(paymentRequest);

      // 取消订阅
      this.sdk.unsubscribeFromEvents(paymentCreatedSubscription);
      this.sdk.unsubscribeFromEvents(paymentExecutedSubscription);
      this.sdk.unsubscribeFromEvents(balanceUpdatedSubscription);

    } catch (error) {
      console.error('事件监听示例失败:', error);
    }
  }

  /**
   * 批量操作示例
   */
  async batchOperationsExample(): Promise<void> {
    try {
      console.log('=== 批量操作示例 ===');

      await this.sdk.initialize();

      const mnemonic = 'your mnemonic phrase here';
      await this.sdk.loadAccount(mnemonic);

      // 创建多个支付
      const payments = [
        {
          recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
          amount: '1000000000000',
          expiry: Date.now() + 3600000,
          description: '批量支付1',
          paymentType: 'Regular' as const
        },
        {
          recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
          amount: '2000000000000',
          expiry: Date.now() + 3600000,
          description: '批量支付2',
          paymentType: 'Subscription' as const
        },
        {
          recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
          amount: '3000000000000',
          expiry: Date.now() + 3600000,
          description: '批量支付3',
          paymentType: 'Installment' as const
        }
      ];

      // 逐个创建支付（模拟批量操作）
      const paymentIds = [];
      for (const payment of payments) {
        const paymentId = await this.sdk.createPayment(payment);
        paymentIds.push(paymentId);
        console.log(`创建支付成功: ${paymentId}`);
      }

      console.log('批量创建完成，共创建', paymentIds.length, '个支付');

      // 批量执行支付
      for (const paymentId of paymentIds) {
        try {
          const result = await this.sdk.executePayment(paymentId);
          console.log(`支付执行成功: ${paymentId}`, result.hash);
        } catch (error) {
          console.error(`支付执行失败: ${paymentId}`, error);
        }
      }

    } catch (error) {
      console.error('批量操作示例失败:', error);
    }
  }

  /**
   * 性能监控示例
   */
  async performanceMonitoringExample(): Promise<void> {
    try {
      console.log('=== 性能监控示例 ===');

      await this.sdk.initialize();

      const mnemonic = 'your mnemonic phrase here';
      await this.sdk.loadAccount(mnemonic);

      // 执行一些操作
      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000000',
        expiry: Date.now() + 3600000,
        description: '性能监控测试支付',
        paymentType: 'Regular' as const
      };

      await this.sdk.createPayment(paymentRequest);

      // 获取性能指标
      const metrics = this.sdk.getMetrics();
      console.log('性能指标:', JSON.stringify(metrics, null, 2));

      // 获取SDK状态
      const state = this.sdk.getState();
      console.log('SDK状态:', JSON.stringify(state, null, 2));

      // 获取事件统计
      const eventManager = this.sdk.getEventManager();
      const subscriptionStats = eventManager.getSubscriptionStats();
      console.log('事件订阅统计:', subscriptionStats);

    } catch (error) {
      console.error('性能监控示例失败:', error);
    }
  }

  /**
   * 错误处理示例
   */
  async errorHandlingExample(): Promise<void> {
    try {
      console.log('=== 错误处理示例 ===');

      await this.sdk.initialize();

      // 添加错误处理器
      const errorHandler = this.sdk.getErrorHandler();
      errorHandler.addErrorCallback((error) => {
        console.log('捕获到错误:', {
          code: error.code,
          message: error.message,
          timestamp: error.timestamp,
          retryable: error.retryable
        });
      });

      // 测试各种错误情况

      // 1. 测试网络错误
      try {
        // 故意使用错误的网络配置
        const invalidSDK = createSDK('invalid-network', 'development');
        await invalidSDK.initialize();
      } catch (error) {
        console.log('成功捕获网络配置错误:', error.message);
      }

      // 2. 测试参数验证错误
      try {
        const invalidPayment = {
          recipient: '', // 无效地址
          amount: '-100', // 负数金额
          expiry: -1, // 负数过期时间
          description: '', // 空描述
          paymentType: 'InvalidType' as any
        };
        await this.sdk.createPayment(invalidPayment);
      } catch (error) {
        console.log('成功捕获参数验证错误:', error.message);
      }

      // 3. 测试交易错误
      try {
        await this.sdk.executePayment('invalid-payment-id');
      } catch (error) {
        console.log('成功捕获交易错误:', error.message);
      }

    } catch (error) {
      console.error('错误处理示例失败:', error);
    }
  }

  /**
   * 插件系统示例
   */
  async pluginSystemExample(): Promise<void> {
    try {
      console.log('=== 插件系统示例 ===');

      await this.sdk.initialize();

      const pluginManager = this.sdk.getPluginManager();

      // 获取插件统计
      const pluginStats = pluginManager.getPluginStats();
      console.log('插件统计:', pluginStats);

      // 获取所有插件
      const plugins = pluginManager.getAllPlugins();
      console.log('已注册的插件:', plugins.map(p => `${p.name} v${p.version}`));

      // 获取性能监控插件的指标
      const performancePlugin = pluginManager.getPlugin('performance-monitoring');
      if (performancePlugin) {
        console.log('性能监控插件已启用');
      }

      const cachePlugin = pluginManager.getPlugin('cache');
      if (cachePlugin) {
        console.log('缓存插件已启用');
      }

      // 执行一些操作来测试插件功能
      const mnemonic = 'your mnemonic phrase here';
      await this.sdk.loadAccount(mnemonic);

      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000000',
        expiry: Date.now() + 3600000,
        description: '插件系统测试支付',
        paymentType: 'Regular' as const
      };

      await this.sdk.createPayment(paymentRequest);

      // 获取插件执行后的指标
      const updatedPluginStats = pluginManager.getPluginStats();
      console.log('操作后的插件统计:', updatedPluginStats);

    } catch (error) {
      console.error('插件系统示例失败:', error);
    }
  }

  /**
   * 日志系统示例
   */
  async loggingSystemExample(): Promise<void> {
    try {
      console.log('=== 日志系统示例 ===');

      const logger = this.sdk.getLogger();

      // 设置日志级别
      logger.setLevel('debug');

      // 添加日志回调
      logger.addCallback((entry) => {
        console.log('日志回调:', entry.level, entry.message);
      });

      // 记录不同级别的日志
      logger.debug('这是一条调试日志', { data: 'debug data' });
      logger.info('这是一条信息日志', { data: 'info data' });
      logger.warn('这是一条警告日志', { data: 'warn data' });
      logger.error('这是一条错误日志', { data: 'error data' });

      // 获取日志历史
      const logHistory = logger.getHistory();
      console.log('日志历史记录数:', logHistory.length);

      // 获取日志统计
      const logStats = logger.getStats();
      console.log('日志统计:', logStats);

      // 导出日志
      const exportedLogs = logger.exportLogs('json');
      console.log('导出的日志:', exportedLogs);

    } catch (error) {
      console.error('日志系统示例失败:', error);
    }
  }

  /**
   * 完整流程示例
   */
  async fullWorkflowExample(): Promise<void> {
    try {
      console.log('=== 完整流程示例 ===');

      // 1. 创建SDK实例
      const sdk = createDevelopmentSDK();

      // 2. 设置事件监听
      sdk.on(Events.INITIALIZED, () => {
        console.log('SDK初始化完成');
      });

      sdk.on(Events.CONNECTED, (data) => {
        console.log('网络连接成功:', data.network);
      });

      sdk.on(Events.ACCOUNT_LOADED, (data) => {
        console.log('账户加载成功:', data.address);
      });

      sdk.on(Events.PAYMENT_CREATED, (data) => {
        console.log('支付创建成功:', data.paymentId);
      });

      sdk.on(Events.PAYMENT_EXECUTED, (data) => {
        console.log('支付执行成功:', data.paymentId);
      });

      sdk.on(Events.ERROR, (error) => {
        console.error('发生错误:', error);
      });

      // 3. 初始化SDK
      await sdk.initialize();

      // 4. 加载账户
      const mnemonic = 'your mnemonic phrase here';
      await sdk.loadAccount(mnemonic);

      // 5. 获取账户信息
      const balance = await sdk.getBalance();
      console.log('当前余额:', balance);

      const contractInfo = await sdk.getContractInfo();
      console.log('合约信息:', contractInfo);

      // 6. 创建支付
      const paymentRequest = {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '1000000000000',
        expiry: Date.now() + 3600000,
        description: '完整流程测试支付',
        paymentType: 'Regular' as const,
        metadata: 'test-metadata'
      };

      const paymentId = await sdk.createPayment(paymentRequest);
      console.log('支付创建成功，ID:', paymentId);

      // 7. 获取支付信息
      const payment = await sdk.getPayment(paymentId);
      console.log('支付详情:', payment);

      // 8. 执行支付
      const transactionResult = await sdk.executePayment(paymentId);
      console.log('交易提交成功:', transactionResult.hash);

      // 9. 等待交易确认
      console.log('等待交易确认...');
      const confirmedResult = await sdk.verifyTransaction(transactionResult.hash);
      console.log('交易确认结果:', confirmedResult);

      // 10. 获取最终支付状态
      const finalPayment = await sdk.getPayment(paymentId);
      console.log('最终支付状态:', finalPayment?.status);

      // 11. 获取性能指标
      const metrics = sdk.getMetrics();
      console.log('性能指标:', {
        totalTransactions: metrics.sdk.totalTransactions,
        successRate: (metrics.sdk.successfulTransactions / metrics.sdk.totalTransactions * 100).toFixed(2) + '%',
        averageResponseTime: metrics.performance.averageResponseTime.toFixed(2) + 'ms'
      });

      // 12. 清理资源
      sdk.disconnect();
      console.log('SDK已断开连接');

    } catch (error) {
      console.error('完整流程示例失败:', error);
    }
  }

  /**
   * 运行所有示例
   */
  async runAllExamples(): Promise<void> {
    console.log('开始运行X402合约SDK示例...\n');

    try {
      await this.basicUsageExample();
      console.log('\n' + '='.repeat(50) + '\n');

      await this.eventListeningExample();
      console.log('\n' + '='.repeat(50) + '\n');

      await this.batchOperationsExample();
      console.log('\n' + '='.repeat(50) + '\n');

      await this.performanceMonitoringExample();
      console.log('\n' + '='.repeat(50) + '\n');

      await this.errorHandlingExample();
      console.log('\n' + '='.repeat(50) + '\n');

      await this.pluginSystemExample();
      console.log('\n' + '='.repeat(50) + '\n');

      await this.loggingSystemExample();
      console.log('\n' + '='.repeat(50) + '\n');

      await this.fullWorkflowExample();
      console.log('\n所有示例运行完成！');

    } catch (error) {
      console.error('示例运行失败:', error);
    } finally {
      // 确保断开连接
      this.sdk.disconnect();
    }
  }
}

// 如果直接运行此文件，执行示例
if (require.main === module) {
  const example = new SDKExample();
  example.runAllExamples().catch(console.error);
}

export default SDKExample;
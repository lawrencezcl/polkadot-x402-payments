#!/usr/bin/env node

/**
 * X402支付智能合约使用示例
 * 展示如何使用SDK、事件监听、安全审计和性能优化功能
 */

const { X402PaymentSDK } = require('./sdk/dist/index');
const ContractEventListener = require('./listeners/event-listener');
const ContractSecurityAuditor = require('./security/security-auditor');
const ContractOptimizer = require('./optimization/contract-optimizer');

async function main() {
  console.log('🚀 X402支付智能合约示例\n');

  // 配置
  const networkConfig = {
    name: 'rococo',
    rpcUrl: 'wss://rococo-rpc.polkadot.io'
  };

  const contractConfig = {
    address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
    abi: {
      messages: {
        createPayment: {
          args: [
            { name: 'recipient', type: 'AccountId' },
            { name: 'amount', type: 'Balance' },
            { name: 'expiry', type: 'u64' },
            { name: 'description', type: 'String' }
          ]
        },
        executePayment: {
          args: [
            { name: 'payment_id', type: 'Hash' }
          ]
        }
      }
    },
    network: 'rococo'
  };

  try {
    // 1. 初始化SDK
    console.log('📡 初始化SDK...');
    const sdk = new X402PaymentSDK(networkConfig, contractConfig);
    await sdk.initialize();
    console.log('✅ SDK初始化成功\n');

    // 2. 加载账户
    console.log('🔑 加载账户...');
    const mnemonic = 'bottom drive obey lake curtain smoke basket hold race lonely fit walk//Alice';
    await sdk.loadAccount(mnemonic);
    console.log('✅ 账户加载成功\n');

    // 3. 获取账户余额
    console.log('💰 获取账户余额...');
    const balanceInfo = await sdk.getBalance();
    console.log(`账户: ${balanceInfo.account}`);
    console.log(`余额: ${balanceInfo.balance} wei\n`);

    // 4. 获取合约信息
    console.log('📋 获取合约信息...');
    const contractInfo = await sdk.getContractInfo();
    console.log(`版本: ${contractInfo.version}`);
    console.log(`管理员: ${contractInfo.admin}`);
    console.log(`状态: ${contractInfo.paused ? '已暂停' : '运行中'}`);
    console.log(`支付数量: ${contractInfo.paymentCount}\n`);

    // 5. 创建支付
    console.log('💳 创建支付...');
    const paymentRequest = {
      recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      amount: '1000000000', // 1 DOT
      expiry: Date.now() + 3600000, // 1小时后过期
      description: '示例支付',
      paymentType: 'Regular'
    };

    const paymentId = await sdk.createPayment(paymentRequest);
    console.log(`支付ID: ${paymentId}\n`);

    // 6. 获取支付信息
    console.log('📄 获取支付信息...');
    const payment = await sdk.getPayment(paymentId);
    if (payment) {
      console.log(`支付方: ${payment.payer}`);
      console.log(`收款方: ${payment.recipient}`);
      console.log(`金额: ${payment.amount}`);
      console.log(`状态: ${payment.status}`);
      console.log(`描述: ${payment.description}\n`);
    }

    // 7. 事件监听示例
    console.log('👂 设置事件监听...');
    const eventListener = new ContractEventListener();
    await eventListener.connect(networkConfig.rpcUrl, contractConfig.address, contractConfig.abi);

    // 订阅支付事件
    const subscriptionId = eventListener.subscribe(
      { type: 'Payment' },
      (event) => {
        console.log(`📢 收到事件: ${event.type}`);
        console.log(`区块: ${event.blockNumber}`);
        console.log(`时间: ${new Date(event.timestamp).toLocaleString()}\n`);
      }
    );

    eventListener.startListening();
    console.log('✅ 事件监听已启动\n');

    // 8. Gas估算
    console.log('⛽ 估算Gas费用...');
    const gasEstimate = await sdk.estimateGas('createPayment', 
      paymentRequest.recipient,
      paymentRequest.amount,
      paymentRequest.expiry,
      paymentRequest.description
    );
    console.log(`预估Gas: ${gasEstimate}\n`);

    // 9. 性能分析示例
    console.log('📊 性能分析...');
    const optimizer = new ContractOptimizer(null, null); // 需要实际API实例
    console.log('性能优化器已初始化');
    console.log('- Gas使用分析');
    console.log('- 存储优化建议');
    console.log('- 性能监控\n');

    // 10. 安全审计示例
    console.log('🔒 安全审计...');
    const auditor = new ContractSecurityAuditor(null, null); // 需要实际API实例
    console.log('安全审计器已初始化');
    console.log('- 访问控制检查');
    console.log('- 漏洞检测');
    console.log('- 安全报告生成\n');

    // 11. 批量操作示例
    console.log('📦 批量操作...');
    const batchPayments = [
      {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '500000000',
        expiry: Date.now() + 3600000,
        description: '批量支付1'
      },
      {
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '500000000',
        expiry: Date.now() + 3600000,
        description: '批量支付2'
      }
    ];

    const batchPaymentIds = await sdk.createBatchPayments(batchPayments);
    console.log(`批量支付ID: ${batchPaymentIds.join(', ')}\n`);

    // 12. 工具方法演示
    console.log('🔧 工具方法演示...');
    const uniqueId = X402PaymentSDK.generateId();
    console.log(`生成的唯一ID: ${uniqueId}`);

    const networkCfg = sdk.getNetworkConfig();
    console.log(`网络配置: ${JSON.stringify(networkCfg, null, 2)}`);

    const contractCfg = sdk.getContractConfig();
    console.log(`合约配置: ${JSON.stringify(contractCfg, null, 2)}`);

    const isConnected = sdk.isConnectedToNetwork();
    console.log(`连接状态: ${isConnected ? '已连接' : '未连接'}\n`);

    // 13. 错误处理示例
    console.log('⚠️ 错误处理演示...');
    try {
      // 尝试创建无效支付
      await sdk.createPayment({
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        amount: '0', // 无效金额
        expiry: Date.now() + 3600000,
        description: '无效支付'
      });
    } catch (error) {
      console.log(`✅ 正确捕获错误: ${error.message}\n`);
    }

    // 14. 事件统计
    console.log('📈 事件统计...');
    const eventStats = eventListener.getEventStatistics();
    console.log(`总事件数: ${eventStats.totalEvents}`);
    console.log(`事件类型分布: ${JSON.stringify(eventStats.eventsByType, null, 2)}`);

    const recentEvents = eventListener.getRecentEvents(5);
    console.log(`最近5个事件: ${recentEvents.length} 个`);

    const paymentEvents = eventListener.getEventsByType('Payment', 3);
    console.log(`最近3个支付事件: ${paymentEvents.length} 个\n`);

    // 15. 清理资源
    console.log('🧹 清理资源...');
    eventListener.unsubscribe(subscriptionId);
    eventListener.stopListening();
    eventListener.disconnect();
    sdk.disconnect();
    console.log('✅ 资源清理完成\n');

    console.log('🎉 示例演示完成！');
    console.log('\n📚 更多信息请查看:');
    console.log('- README.md: 完整文档');
    console.log('- tests/sdk.test.ts: 测试用例');
    console.log('- security/security-auditor.ts: 安全审计');
    console.log('- optimization/contract-optimizer.ts: 性能优化');

  } catch (error) {
    console.error('❌ 示例执行失败:', error.message);
    console.error('详细错误:', error);
    process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  main,
  X402PaymentSDK,
  ContractEventListener,
  ContractSecurityAuditor,
  ContractOptimizer
};

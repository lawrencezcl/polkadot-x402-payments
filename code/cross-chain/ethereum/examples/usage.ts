/**
 * 以太坊桥接功能使用示例
 */

import { 
  EthereumBridgeManager, 
  createBridgeManager,
  quickLockETH,
  quickLockToken 
} from '../src/index';
import { BRIDGE_CONFIGS } from '../src/config';

async function basicUsageExample() {
  console.log('=== 基本使用示例 ===');
  
  try {
    // 1. 创建桥接管理器
    const manager = await createBridgeManager(BRIDGE_CONFIGS.SEPOLIA);
    
    // 2. 检查网络状态
    const networkStatus = await manager.getNetworkStatus();
    console.log('网络状态:', networkStatus);
    
    // 3. 获取支持的代币
    const supportedTokens = manager.getSupportedTokens();
    console.log('支持的代币:', supportedTokens);
    
    // 4. 获取桥接费用
    const fee = await manager.getBridgeFee('1.0');
    console.log('桥接费用:', fee);
    
    // 5. 检查网络健康状态
    const health = manager.checkNetworkHealth();
    console.log('网络健康状态:', health);
    
    // 6. 关闭管理器
    await manager.shutdown();
    
  } catch (error) {
    console.error('基本使用示例失败:', error);
  }
}

async function ethLockExample() {
  console.log('=== ETH锁定示例 ===');
  
  try {
    // 模拟参数
    const fromAddress = '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1';
    const toAddress = '0x8ba1f109551bD432803012645Hac136c22c17F9c';
    const targetChain = 'polkadot';
    const amount = '0.1';
    
    // 使用便捷函数快速锁定ETH
    const transaction = await quickLockETH(
      fromAddress,
      toAddress,
      targetChain,
      amount,
      BRIDGE_CONFIGS.SEPOLIA
    );
    
    console.log('ETH锁定交易:', transaction);
    
  } catch (error) {
    console.error('ETH锁定示例失败:', error);
  }
}

async function tokenLockExample() {
  console.log('=== 代币锁定示例 ===');
  
  try {
    // 模拟参数
    const fromAddress = '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1';
    const toAddress = '0x8ba1f109551bD432803012645Hac136c22c17F9c';
    const targetChain = 'polkadot';
    const tokenAddress = '0xA0b86a33E6441E6C31EdaE3Fe9BFD8c5D7d4e6d2'; // USDC
    const amount = '100';
    
    // 使用便捷函数快速锁定代币
    const transaction = await quickLockToken(
      fromAddress,
      toAddress,
      targetChain,
      tokenAddress,
      amount,
      BRIDGE_CONFIGS.SEPOLIA
    );
    
    console.log('代币锁定交易:', transaction);
    
  } catch (error) {
    console.error('代币锁定示例失败:', error);
  }
}

async function advancedUsageExample() {
  console.log('=== 高级使用示例 ===');
  
  try {
    // 1. 创建桥接管理器
    const manager = new EthereumBridgeManager(BRIDGE_CONFIGS.SEPOLIA);
    await manager.initialize();
    
    // 2. 获取各个组件
    const web3Integration = manager.getWeb3Integration();
    const assetManager = manager.getAssetManager();
    const transactionVerifier = manager.getTransactionVerifier();
    const networkMonitor = manager.getNetworkMonitor();
    
    // 3. 检查连接状态
    const isConnected = await web3Integration.checkConnection();
    console.log('连接状态:', isConnected);
    
    // 4. 获取账户余额
    const testAddress = '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1';
    const balance = await web3Integration.getBalance(testAddress);
    console.log('ETH余额:', balance);
    
    // 5. 获取锁定资产
    const lockedAssets = await manager.getLockedAssets(testAddress);
    console.log('锁定资产:', lockedAssets);
    
    // 6. 获取资产统计
    const assetStats = manager.getAssetStats();
    console.log('资产统计:', assetStats);
    
    // 7. 获取网络统计
    const networkStats = manager.getNetworkStats();
    console.log('网络统计:', networkStats);
    
    // 8. 生成监控报告
    const report = manager.generateReport();
    console.log('监控报告:', report);
    
    // 9. 导出监控数据
    const monitoringData = manager.exportMonitoringData();
    console.log('监控数据已导出');
    
    // 10. 关闭管理器
    await manager.shutdown();
    
  } catch (error) {
    console.error('高级使用示例失败:', error);
  }
}

async function eventListeningExample() {
  console.log('=== 事件监听示例 ===');
  
  try {
    const manager = await createBridgeManager(BRIDGE_CONFIGS.SEPOLIA);
    
    // 监听新区块
    const web3Integration = manager.getWeb3Integration();
    const subscriptionId = web3Integration.subscribeToNewBlocks((blockNumber) => {
      console.log(`新区块: ${blockNumber}`);
    });
    
    // 监听合约事件
    const bridgeContract = manager.getBridgeContract();
    
    // 监听资产锁定事件
    const lockListenerId = bridgeContract.subscribeToAssetLocked((event) => {
      console.log('资产锁定事件:', event);
    });
    
    // 监听资产解锁事件
    const unlockListenerId = bridgeContract.subscribeToAssetUnlocked((event) => {
      console.log('资产解锁事件:', event);
    });
    
    // 监听交易状态更新事件
    const statusListenerId = bridgeContract.subscribeToTransactionStatusUpdated((event) => {
      console.log('交易状态更新事件:', event);
    });
    
    console.log('事件监听器已启动');
    console.log('新区块订阅ID:', subscriptionId);
    console.log('资产锁定事件订阅ID:', lockListenerId);
    console.log('资产解锁事件订阅ID:', unlockListenerId);
    console.log('交易状态更新事件订阅ID:', statusListenerId);
    
    // 等待一段时间
    await new Promise(resolve => setTimeout(resolve, 30000));
    
    // 取消订阅
    web3Integration.unsubscribe(subscriptionId);
    bridgeContract.unsubscribe(lockListenerId);
    bridgeContract.unsubscribe(unlockListenerId);
    bridgeContract.unsubscribe(statusListenerId);
    
    console.log('事件监听器已取消');
    
    await manager.shutdown();
    
  } catch (error) {
    console.error('事件监听示例失败:', error);
  }
}

async function transactionVerificationExample() {
  console.log('=== 交易验证示例 ===');
  
  try {
    const manager = await createBridgeManager(BRIDGE_CONFIGS.SEPOLIA);
    
    // 模拟交易数据
    const mockTransaction = {
      id: 'test-transaction-123',
      fromChain: 'ethereum',
      toChain: 'polkadot',
      fromAddress: '0x742d35Cc6634C0532925a3b8D4c9d7D4c2d0a7F1',
      toAddress: '0x8ba1f109551bD432803012645Hac136c22c17F9c',
      amount: '1.0',
      txHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      status: 'pending' as any,
      timestamp: Date.now(),
      confirmations: 0,
      requiredConfirmations: 12
    };
    
    // 验证交易
    const verificationResult = await manager.verifyTransaction(mockTransaction, {
      requireConfirmations: true,
      checkBalance: true,
      timeout: 300000
    });
    
    console.log('交易验证结果:', verificationResult);
    
    // 批量验证
    const transactions = [mockTransaction];
    const batchResults = await manager.getTransactionVerifier().verifyBatchTransactions(transactions);
    console.log('批量验证结果:', batchResults);
    
    await manager.shutdown();
    
  } catch (error) {
    console.error('交易验证示例失败:', error);
  }
}

async function networkMonitoringExample() {
  console.log('=== 网络监控示例 ===');
  
  try {
    const manager = await createBridgeManager(BRIDGE_CONFIGS.SEPOLIA);
    
    // 启动监控
    console.log('启动网络监控...');
    
    // 等待监控数据收集
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    // 获取当前状态
    const currentStatus = manager.getNetworkMonitor().getCurrentStatus();
    console.log('当前网络状态:', currentStatus);
    
    // 获取状态历史
    const statusHistory = manager.getNetworkMonitor().getStatusHistory(5);
    console.log('状态历史:', statusHistory);
    
    // 获取网络统计
    const networkStats = manager.getNetworkStats();
    console.log('网络统计:', networkStats);
    
    // 检查网络健康状态
    const healthCheck = manager.checkNetworkHealth();
    console.log('网络健康检查:', healthCheck);
    
    // 获取性能指标
    const performanceMetrics = manager.getNetworkMonitor().getPerformanceMetrics();
    console.log('性能指标:', performanceMetrics);
    
    await manager.shutdown();
    
  } catch (error) {
    console.error('网络监控示例失败:', error);
  }
}

async function errorHandlingExample() {
  console.log('=== 错误处理示例 ===');
  
  try {
    // 测试无效参数
    try {
      await quickLockETH(
        'invalid-address', // 无效地址
        '0x8ba1f109551bD432803012645Hac136c22c17F9c',
        'polkadot',
        '-1', // 负数金额
        BRIDGE_CONFIGS.SEPOLIA
      );
    } catch (error) {
      console.log('捕获到预期错误:', error.message);
    }
    
    // 测试网络连接失败
    try {
      const invalidConfig = {
        ...BRIDGE_CONFIGS.SEPOLIA,
        ethereum: {
          ...BRIDGE_CONFIGS.SEPOLIA.ethereum,
          rpcUrl: 'https://invalid-rpc-url.com'
        }
      };
      
      const manager = await createBridgeManager(invalidConfig);
    } catch (error) {
      console.log('捕获到网络连接错误:', error.message);
    }
    
  } catch (error) {
    console.error('错误处理示例失败:', error);
  }
}

// 运行所有示例
async function runAllExamples() {
  console.log('开始运行以太坊桥接功能示例...\n');
  
  try {
    await basicUsageExample();
    console.log('');
    
    await ethLockExample();
    console.log('');
    
    await tokenLockExample();
    console.log('');
    
    await advancedUsageExample();
    console.log('');
    
    await eventListeningExample();
    console.log('');
    
    await transactionVerificationExample();
    console.log('');
    
    await networkMonitoringExample();
    console.log('');
    
    await errorHandlingExample();
    console.log('');
    
    console.log('所有示例运行完成!');
  } catch (error) {
    console.error('示例运行失败:', error);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  runAllExamples().catch(console.error);
}

export {
  basicUsageExample,
  ethLockExample,
  tokenLockExample,
  advancedUsageExample,
  eventListeningExample,
  transactionVerificationExample,
  networkMonitoringExample,
  errorHandlingExample,
  runAllExamples
};
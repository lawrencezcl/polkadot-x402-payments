/**
 * 波卡网络集成示例
 * 演示如何使用 PolkadotNetworkManager 进行各种操作
 */

import { 
  polkadotNetworkManager, 
  connectToPolkadot, 
  switchToKusama, 
  switchToPolkadot,
  getWallet 
} from './src';

async function basicUsageExample() {
  console.log('=== 基础使用示例 ===');
  
  try {
    // 初始化网络管理器
    const networkManager = await connectToPolkadot({
      timeout: 10000,
      retryAttempts: 3,
      enableAutoConnect: true
    });

    console.log('✅ 网络管理器初始化成功');
    console.log('当前网络:', networkManager.getCurrentNetwork()?.displayName);

    // 获取网络状态
    const status = networkManager.getNetworkStatus();
    console.log('连接状态:', status.isConnected ? '已连接' : '未连接');
    console.log('健康分数:', status.healthScore);

    // 获取性能指标
    const metrics = networkManager.getPerformanceMetrics();
    console.log('响应时间:', metrics.responseTime + 'ms');
    console.log('成功率:', (metrics.successRate * 100).toFixed(2) + '%');

  } catch (error) {
    console.error('❌ 基础使用示例失败:', error.message);
  }
}

async function networkSwitchingExample() {
  console.log('\n=== 网络切换示例 ===');
  
  try {
    const networkManager = polkadotNetworkManager;
    
    // 连接到 Polkadot
    console.log('连接到 Polkadot 主网...');
    await networkManager.switchNetwork('polkadot');
    console.log('✅ 已连接到 Polkadot');
    
    // 切换到 Kusama
    console.log('切换到 Kusama 网络...');
    await switchToKusama();
    console.log('✅ 已切换到 Kusama');
    
    // 切换到 Westend 测试网
    console.log('切换到 Westend 测试网...');
    await networkManager.switchNetwork('westend');
    console.log('✅ 已切换到 Westend');
    
    // 获取当前网络信息
    const currentNetwork = networkManager.getCurrentNetwork();
    console.log('当前网络:', currentNetwork?.displayName);
    console.log('代币符号:', currentNetwork?.tokenSymbol);
    console.log('小数位数:', currentNetwork?.decimals);

  } catch (error) {
    console.error('❌ 网络切换示例失败:', error.message);
  }
}

async function walletIntegrationExample() {
  console.log('\n=== 钱包集成示例 ===');
  
  try {
    const wallet = getWallet();
    
    // 获取可用钱包
    const availableWallets = wallet.getAvailableWallets();
    console.log('可用钱包数量:', availableWallets.length);
    
    if (availableWallets.length > 0) {
      console.log('可用钱包:');
      availableWallets.forEach(wallet => {
        console.log(`- ${wallet.name} (${wallet.type})`);
      });
      
      // 尝试连接第一个可用钱包
      const firstWallet = availableWallets[0];
      console.log(`\n尝试连接钱包: ${firstWallet.name}`);
      
      try {
        const accounts = await wallet.connectWallet(firstWallet.name);
        console.log('✅ 钱包连接成功');
        console.log('账户数量:', accounts.length);
        console.log('账户地址:', accounts);
        
        // 获取账户信息
        const accountInfos = wallet.getAccounts();
        console.log('\n账户信息:');
        accountInfos.forEach(account => {
          console.log(`地址: ${account.address}`);
          console.log(`余额: ${account.balance} ${wallet.getWalletStats().currentNetwork}`);
        });
        
      } catch (walletError) {
        console.log(`❌ 钱包连接失败: ${walletError.message}`);
        console.log('这可能是由于扩展未安装或用户拒绝连接');
      }
    } else {
      console.log('未检测到可用的钱包扩展');
      console.log('请安装以下钱包之一:');
      console.log('- Polkadot.js Extension');
      console.log('- Talisman');
      console.log('- SubWallet');
    }
    
    // 创建测试账户（仅用于演示）
    console.log('\n创建测试账户...');
    const { address, mnemonic } = await wallet.createAccount();
    console.log('✅ 测试账户创建成功');
    console.log('地址:', address);
    console.log('助记词:', mnemonic);
    
  } catch (error) {
    console.error('❌ 钱包集成示例失败:', error.message);
  }
}

async function transactionExample() {
  console.log('\n=== 交易示例 ===');
  
  try {
    const networkManager = polkadotNetworkManager;
    const wallet = getWallet();
    
    // 创建测试账户
    const { address: senderAddress } = await wallet.createAccount();
    const { address: receiverAddress } = await wallet.createAccount();
    
    console.log('发送方地址:', senderAddress);
    console.log('接收方地址:', receiverAddress);
    
    // 获取账户余额
    const senderBalance = await networkManager.getBalance(senderAddress);
    const receiverBalance = await networkManager.getBalance(receiverAddress);
    
    console.log('发送方余额:', senderBalance);
    console.log('接收方余额:', receiverBalance);
    
    // 准备交易
    const amount = '1000000000'; // 1 DOT (假设)
    console.log(`\n准备发送 ${amount} 原子单位...`);
    
    try {
      // 注意：这里会失败，因为测试账户没有余额
      const txHash = await networkManager.sendTransaction(
        senderAddress,
        receiverAddress,
        amount
      );
      
      console.log('✅ 交易发送成功');
      console.log('交易哈希:', txHash);
      
    } catch (txError) {
      console.log('❌ 交易失败:', txError.message);
      console.log('这是预期的，因为测试账户没有余额');
    }
    
  } catch (error) {
    console.error('❌ 交易示例失败:', error.message);
  }
}

async function monitoringExample() {
  console.log('\n=== 监控示例 ===');
  
  try {
    const networkManager = polkadotNetworkManager;
    const monitor = networkManager.getMonitor();
    
    // 订阅连接状态变化
    monitor.subscribe('connectionChange', (event) => {
      console.log('🔄 连接状态变化:', event.data);
    });
    
    // 订阅健康检查
    monitor.subscribe('healthCheck', (event) => {
      const { health, latestBlock, responseTime } = event.data;
      console.log('🏥 健康检查:', {
        健康分数: health.healthScore,
        最新区块: latestBlock,
        响应时间: responseTime + 'ms',
        节点数: health.peers
      });
    });
    
    // 订阅性能更新
    monitor.subscribe('performanceUpdate', (event) => {
      console.log('⚡ 性能更新:', event.data);
    });
    
    // 获取当前状态
    const status = networkManager.getNetworkStatus();
    const metrics = networkManager.getPerformanceMetrics();
    const stats = networkManager.getNetworkStats();
    
    console.log('\n📊 当前网络状态:');
    console.log('连接状态:', status.isConnected ? '已连接' : '未连接');
    console.log('健康分数:', (status.healthScore * 100).toFixed(1) + '%');
    console.log('最新区块:', status.lastBlockNumber);
    console.log('网络版本:', status.networkVersion);
    
    console.log('\n📈 性能指标:');
    console.log('平均响应时间:', metrics.responseTime + 'ms');
    console.log('成功率:', (metrics.successRate * 100).toFixed(2) + '%');
    console.log('错误率:', (metrics.errorRate * 100).toFixed(2) + '%');
    console.log('吞吐量:', metrics.throughput);
    
    console.log('\n📋 统计信息:');
    console.log('总钱包数:', stats.walletStats.totalWallets);
    console.log('可用钱包数:', stats.walletStats.availableWallets);
    console.log('账户总数:', stats.walletStats.totalAccounts);
    
    // 健康检查
    console.log('\n🔍 系统健康检查:');
    const health = await networkManager.healthCheck();
    console.log('总体状态:', health.overall);
    console.log('详细状态:', health);
    
  } catch (error) {
    console.error('❌ 监控示例失败:', error.message);
  }
}

async function errorHandlingExample() {
  console.log('\n=== 错误处理示例 ===');
  
  try {
    const networkManager = polkadotNetworkManager;
    
    // 尝试连接不存在的网络
    console.log('尝试连接不存在的网络...');
    try {
      await networkManager.switchNetwork('nonexistent');
    } catch (error) {
      console.log('✅ 正确捕获了网络不存在的错误:', error.message);
    }
    
    // 尝试获取不存在的账户余额
    console.log('\n尝试获取不存在的账户余额...');
    try {
      await networkManager.getBalance('invalid-address');
    } catch (error) {
      console.log('✅ 正确捕获了无效地址的错误:', error.message);
    }
    
    // 模拟网络连接问题
    console.log('\n模拟网络连接问题...');
    const status = networkManager.getNetworkStatus();
    if (!status.isConnected) {
      console.log('❌ 网络未连接，尝试重置连接...');
      try {
        await networkManager.resetConnection();
        console.log('✅ 连接重置成功');
      } catch (resetError) {
        console.log('❌ 连接重置失败:', resetError.message);
      }
    }
    
  } catch (error) {
    console.error('❌ 错误处理示例失败:', error.message);
  }
}

async function advancedFeaturesExample() {
  console.log('\n=== 高级功能示例 ===');
  
  try {
    const networkManager = polkadotNetworkManager;
    
    // 获取最佳网络端点
    console.log('🔍 寻找最佳网络端点...');
    const bestEndpoint = await networkManager.getBestEndpoint('polkadot');
    console.log('最佳端点:', bestEndpoint);
    
    // 获取所有可用网络
    console.log('\n🌐 所有可用网络:');
    const networks = networkManager.getAvailableNetworks();
    networks.forEach(network => {
      console.log(`- ${network.displayName} (${network.name})`);
      console.log(`  端点: ${network.wsEndpoint}`);
      console.log(`  代币: ${network.tokenSymbol}`);
      console.log('');
    });
    
    // 获取网络统计信息
    console.log('📊 详细统计信息:');
    const detailedStats = networkManager.getNetworkStats();
    console.log(JSON.stringify(detailedStats, null, 2));
    
    // 获取监控统计
    console.log('\n📈 监控统计:');
    const monitoringStats = networkManager.getMonitor().getMonitoringStats();
    console.log('监控状态:', monitoringStats.isMonitoring ? '运行中' : '已停止');
    console.log('运行时间:', Math.floor(monitoringStats.uptime / 1000) + '秒');
    console.log('健康检查次数:', monitoringStats.healthChecksCount);
    
  } catch (error) {
    console.error('❌ 高级功能示例失败:', error.message);
  }
}

// 主函数
async function main() {
  console.log('🚀 波卡网络集成系统示例');
  console.log('='.repeat(50));
  
  try {
    // 基础使用
    await basicUsageExample();
    
    // 网络切换
    await networkSwitchingExample();
    
    // 钱包集成
    await walletIntegrationExample();
    
    // 交易示例
    await transactionExample();
    
    // 监控示例
    await monitoringExample();
    
    // 错误处理
    await errorHandlingExample();
    
    // 高级功能
    await advancedFeaturesExample();
    
    console.log('\n✅ 所有示例运行完成');
    
  } catch (error) {
    console.error('❌ 示例运行失败:', error);
  } finally {
    // 清理资源
    console.log('\n🧹 清理资源...');
    await polkadotNetworkManager.disconnect();
    console.log('✅ 资源清理完成');
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

export {
  basicUsageExample,
  networkSwitchingExample,
  walletIntegrationExample,
  transactionExample,
  monitoringExample,
  errorHandlingExample,
  advancedFeaturesExample
};
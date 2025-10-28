#!/usr/bin/env node

/**
 * 波卡网络系统演示脚本
 * 快速展示系统的主要功能
 */

const { polkadotNetworkManager } = require('../dist');

async function quickDemo() {
  console.log('🚀 波卡网络系统快速演示');
  console.log('='.repeat(40));
  
  try {
    // 1. 初始化
    console.log('📡 初始化网络连接...');
    await polkadotNetworkManager.initialize({
      timeout: 10000,
      retryAttempts: 2
    });
    console.log('✅ 初始化完成\n');

    // 2. 显示网络状态
    console.log('🌐 当前网络状态:');
    const network = polkadotNetworkManager.getCurrentNetwork();
    console.log(`网络: ${network?.displayName} (${network?.name})`);
    console.log(`代币: ${network?.tokenSymbol}`);
    console.log(`端点: ${network?.wsEndpoint}\n`);

    // 3. 检查连接状态
    console.log('🔗 连接状态:');
    const isConnected = polkadotNetworkManager.isConnected();
    console.log(`连接状态: ${isConnected ? '已连接' : '未连接'}`);
    
    if (isConnected) {
      const status = polkadotNetworkManager.getNetworkStatus();
      console.log(`健康分数: ${(status.healthScore * 100).toFixed(1)}%`);
      console.log(`最新区块: ${status.lastBlockNumber || 'N/A'}`);
      console.log(`网络版本: ${status.networkVersion || 'N/A'}\n`);
    }

    // 4. 显示性能指标
    console.log('⚡ 性能指标:');
    const metrics = polkadotNetworkManager.getPerformanceMetrics();
    console.log(`响应时间: ${metrics.responseTime}ms`);
    console.log(`成功率: ${(metrics.successRate * 100).toFixed(1)}%`);
    console.log(`错误率: ${(metrics.errorRate * 100).toFixed(1)}%\n`);

    // 5. 钱包功能演示
    console.log('💼 钱包功能:');
    const wallet = polkadotNetworkManager.getWalletService();
    const availableWallets = wallet.getAvailableWallets();
    console.log(`可用钱包: ${availableWallets.length} 个`);
    
    if (availableWallets.length > 0) {
      console.log('钱包列表:');
      availableWallets.forEach(w => {
        console.log(`- ${w.name} (${w.type})`);
      });
    } else {
      console.log('未检测到钱包扩展');
    }

    // 6. 创建测试账户演示
    console.log('\n👤 创建测试账户:');
    try {
      const { address, mnemonic } = await wallet.createAccount();
      console.log('✅ 账户创建成功');
      console.log(`地址: ${address}`);
      console.log(`助记词: ${mnemonic.substring(0, 20)}...`);
    } catch (error) {
      console.log('❌ 账户创建失败:', error.message);
    }

    // 7. 网络切换演示
    console.log('\n🔄 网络切换演示:');
    const networks = polkadotNetworkManager.getAvailableNetworks();
    console.log(`可用网络: ${networks.length} 个`);
    
    // 切换到 Kusama (如果当前不是)
    if (network?.name !== 'kusama') {
      console.log('切换到 Kusama...');
      await polkadotNetworkManager.switchNetwork('kusama');
      const kusamaNetwork = polkadotNetworkManager.getCurrentNetwork();
      console.log(`✅ 已切换到: ${kusamaNetwork?.displayName}`);
    }

    // 8. 健康检查
    console.log('\n🏥 系统健康检查:');
    try {
      const health = await polkadotNetworkManager.healthCheck();
      console.log(`总体状态: ${health.overall}`);
      console.log(`网络状态: ${health.network.isConnected ? '健康' : '异常'}`);
      console.log(`性能状态: ${health.performance.responseTime < 5000 ? '良好' : '需优化'}`);
    } catch (error) {
      console.log('❌ 健康检查失败:', error.message);
    }

    // 9. 显示统计信息
    console.log('\n📊 系统统计:');
    const stats = polkadotNetworkManager.getNetworkStats();
    console.log(`当前网络: ${stats.currentNetwork}`);
    console.log(`连接状态: ${stats.isConnected ? '已连接' : '未连接'}`);
    console.log(`钱包总数: ${stats.walletStats.totalWallets}`);
    console.log(`账户总数: ${stats.walletStats.totalAccounts}`);

    console.log('\n🎉 演示完成！');
    console.log('详细使用请参考 README.md 和 examples/usage.ts');

  } catch (error) {
    console.error('❌ 演示过程中发生错误:', error.message);
    console.log('\n💡 提示:');
    console.log('1. 确保网络连接正常');
    console.log('2. 检查防火墙设置');
    console.log('3. 尝试使用不同的网络端点');
  } finally {
    // 清理资源
    console.log('\n🧹 清理资源...');
    await polkadotNetworkManager.disconnect();
    console.log('✅ 清理完成');
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  quickDemo().catch(console.error);
}

module.exports = { quickDemo };
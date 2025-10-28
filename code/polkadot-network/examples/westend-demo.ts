#!/usr/bin/env node

/**
 * Westend测试网配置演示脚本
 * 展示如何使用Westend配置进行基本操作
 */

const { ApiPromise, WsProvider } = require('@polkadot/api');
const { Keyring } = require('@polkadot/keyring');
const { WESTEND_CONFIG, getWestendNetworkInfo, isWestendHealthy } = require('../config/westend-config');

/**
 * 演示Westend测试网的基本功能
 */
async function demonstrateWestendConfig() {
  console.log('🚀 Westend测试网配置演示\n');
  console.log('=' .repeat(50));

  try {
    // 1. 显示网络信息
    console.log('\n📊 网络信息:');
    const networkInfo = getWestendNetworkInfo();
    console.log(`   名称: ${networkInfo.name}`);
    console.log(`   显示名称: ${networkInfo.displayName}`);
    console.log(`   代币: ${networkInfo.tokenSymbol}`);
    console.log(`   小数位数: ${networkInfo.decimals}`);
    console.log(`   是否测试网: ${networkInfo.isTestnet ? '是' : '否'}`);
    console.log(`   水龙头: ${networkInfo.faucetUrl}`);
    console.log(`   区块浏览器: ${networkInfo.blockExplorerUrl}`);

    // 2. 健康检查
    console.log('\n🔍 网络健康检查:');
    const isHealthy = await isWestendHealthy();
    console.log(`   状态: ${isHealthy ? '健康 ✅' : '不健康 ❌'}`);

    // 3. 连接到网络
    console.log('\n🔗 连接到Westend测试网...');
    const provider = new WsProvider(WESTEND_CONFIG.wsEndpoint, 10000);
    const api = new ApiPromise({ 
      provider,
      noInitWarn: true 
    });

    await api.isReady;
    console.log('   连接成功! ✅');

    // 4. 获取链信息
    console.log('\n⛓️ 链信息:');
    const [chain, properties] = await Promise.all([
      api.rpc.chain.getChain(),
      api.rpc.system.properties()
    ]);
    
    console.log(`   链名称: ${chain.toString()}`);
    console.log(`   SS58格式: ${properties.ss58Format}`);
    console.log(`   代币符号: ${properties.tokenSymbol}`);
    console.log(`   小数位数: ${properties.tokenDecimals}`);

    // 5. 获取最新区块信息
    console.log('\n🧱 最新区块:');
    const [hash, block] = await Promise.all([
      api.rpc.chain.getFinalizedHead(),
      api.rpc.chain.getBlock()
    ]);

    console.log(`   区块号: ${block.block.header.number}`);
    console.log(`   区块哈希: ${hash.toString()}`);
    console.log(`   交易数量: ${block.block.extrinsics.length}`);

    // 6. 获取系统信息
    console.log('\n💻 系统信息:');
    const [health, name, version, peerId] = await Promise.all([
      api.rpc.system.health(),
      api.rpc.system.name(),
      api.rpc.system.version(),
      api.rpc.system.localPeerId()
    ]);

    console.log(`   客户端名称: ${name.toString()}`);
    console.log(`   客户端版本: ${version.toString()}`);
    console.log(`   网络健康: ${JSON.stringify({
      peers: health.peers?.toString(),
      isSyncing: health.isSyncing?.toString()
    })}`);
    console.log(`   本地Peer ID: ${peerId.toString()}`);

    // 7. 生成测试账户
    console.log('\n👤 生成测试账户:');
    const keyring = new Keyring({ type: 'sr25519' });
    const alice = keyring.addFromUri('//Alice', { name: 'Alice' });
    const bob = keyring.addFromUri('//Bob', { name: 'Bob' });

    console.log(`   Alice地址: ${alice.address}`);
    console.log(`   Bob地址: ${bob.address}`);

    // 8. 账户余额查询
    console.log('\n💰 账户余额:');
    const [aliceBalance, bobBalance] = await Promise.all([
      api.query.system.account(alice.address),
      api.query.system.account(bob.address)
    ]);

    console.log(`   Alice余额: ${aliceBalance.data.free.toHuman()}`);
    console.log(`   Bob余额: ${bobBalance.data.free.toHuman()}`);

    // 9. 性能测试
    console.log('\n⚡ 性能测试:');
    const startTime = Date.now();
    const requests = 10;
    
    for (let i = 0; i < requests; i++) {
      await api.rpc.chain.getBlock();
    }
    
    const duration = Date.now() - startTime;
    console.log(`   ${requests}次请求耗时: ${duration}ms`);
    console.log(`   平均响应时间: ${Math.round(duration / requests)}ms`);

    // 10. 网络统计
    console.log('\n📈 网络统计:');
    const networkState = await api.rpc.system.networkState();
    const connectedPeers = Object.keys(networkState.connectedPeers?.toJSON() || {}).length;
    
    console.log(`   已连接节点数: ${connectedPeers}`);
    console.log(`   网络状态: 活跃`);

    console.log('\n✅ 演示完成!');
    console.log('=' .repeat(50));

  } catch (error) {
    console.error('\n❌ 演示过程中发生错误:', error.message);
    console.error('错误详情:', error);
  } finally {
    // 清理资源
    if (provider) {
      await provider.disconnect();
      console.log('\n🔌 已断开连接');
    }
  }
}

/**
 * 显示配置信息
 */
function showConfigInfo() {
  console.log('\n📋 Westend配置信息:');
  console.log('=' .repeat(50));
  console.log(`主要RPC端点: ${WESTEND_CONFIG.endpoint}`);
  console.log(`WebSocket端点: ${WESTEND_CONFIG.wsEndpoint}`);
  console.log(`代币符号: ${WESTEND_CONFIG.tokenSymbol}`);
  console.log(`小数位数: ${WESTEND_CONFIG.decimals}`);
  console.log(`地址前缀: ${WESTEND_CONFIG.prefix}`);
  console.log(`创世哈希: ${WESTEND_CONFIG.genesisHash}`);
  console.log(`区块浏览器: ${WESTEND_CONFIG.blockExplorerUrl}`);
  console.log(`水龙头地址: ${WESTEND_CONFIG.metadata.faucetUrl}`);
  console.log('=' .repeat(50));
}

/**
 * 主函数
 */
async function main() {
  // 显示配置信息
  showConfigInfo();

  // 运行演示
  await demonstrateWestendConfig();

  console.log('\n💡 提示:');
  console.log('   - 使用 https://faucet.polkadot.io/westend 获取测试代币');
  console.log('   - 使用 https://westend.subscan.io 查看区块信息');
  console.log('   - 使用 https://polkadot.js.org/apps/?rpc=wss://westend-rpc.polkadot.io 访问Polkadot.js应用');
}

// 如果直接运行此脚本
if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('脚本执行失败:', error);
      process.exit(1);
    });
}

module.exports = {
  demonstrateWestendConfig,
  showConfigInfo
};
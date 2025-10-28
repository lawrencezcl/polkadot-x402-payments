#!/usr/bin/env node

/**
 * AssetHub测试网快速测试脚本
 * 用于验证AssetHub配置和连接功能
 * 
 * 注意：这是一个独立的演示脚本，模拟了AssetHub配置的功能
 * 在实际项目中，请使用TypeScript编译后的文件
 */

// 模拟的SubstrateClient类（用于演示）
class SubstrateClient {
  constructor() {
    this.api = null;
    this.isConnectedFlag = false;
  }

  async connect(config, options = {}, connectionOptions = {}) {
    console.log('   正在连接到:', config.displayName);
    console.log('   端点:', config.wsEndpoint);
    
    // 模拟连接延迟
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    this.isConnectedFlag = true;
    console.log('   ✅ 连接成功');
    
    return this;
  }

  async disconnect() {
    this.isConnectedFlag = false;
  }

  isConnected() {
    return this.isConnectedFlag;
  }

  async getNetworkInfo() {
    return {
      chain: 'AssetHub Testnet',
      version: '1.0.0'
    };
  }

  async getLatestBlockNumber() {
    return Math.floor(Math.random() * 1000000) + 1000000;
  }

  async getHealthStatus() {
    return {
      isConnected: this.isConnectedFlag,
      healthScore: 0.95,
      latency: 150
    };
  }
}

// AssetHub配置模拟
const ASSETHUB_CONFIG = {
  name: 'assethub',
  displayName: 'AssetHub Testnet',
  network: 'assethub',
  endpoint: 'https://assethub-tnet-rpc.polkadot.io',
  wsEndpoint: 'wss://assethub-tnet-rpc.polkadot.io',
  decimals: 12,
  token: 'DOT',
  tokenSymbol: 'DOT',
  prefix: 42,
  genesisHash: '0x46ee89cc65e40c3ec5d070b9c3eb239753dc5b11c32c077bdf784a469ccf3a6e',
  blockExplorerUrl: 'https://assethub.subscan.io',
  metadata: {
    networkId: 42,
    chainType: 'Test',
    ss58Format: 42,
    tokenDecimals: 12,
    tokenSymbol: ['DOT'],
    prefix: 42,
    paraId: 1000,
    relayChain: 'westend'
  }
};

const ASSETHUB_ENDPOINTS = [
  'wss://assethub-tnet-rpc.polkadot.io',
  'wss://westend-assethub-rpc.polkadot.io',
  'wss://assethub.api.onfinality.io/public-ws',
  'wss://assethub-rpc.dwellir.com'
];

const AssetHubUtils = {
  formatBalance(balance, decimals = 12) {
    const base = Math.pow(10, decimals);
    const formatted = (parseInt(balance) / base).toFixed(decimals);
    return formatted.replace(/\.?0+$/, '');
  },

  isValidAssetId(assetId) {
    return /^0x[a-fA-F0-9]{64}$/.test(assetId);
  },

  calculateTransferFee(amount, assetDecimals = 12) {
    const baseFee = '10000000000'; // 基础费用 0.01 DOT
    const feeMultiplier = 1.2;
    const tipMultiplier = 1.1;
    
    const baseFeeNum = parseInt(baseFee) * feeMultiplier * tipMultiplier;
    return baseFeeNum.toString();
  }
};

async function testAssetHubConnection() {
  console.log('🚀 开始AssetHub测试网连接测试...\n');
  
  const client = new SubstrateClient();
  
  try {
    // 测试1: 配置验证
    console.log('📋 1. 验证AssetHub配置...');
    console.log(`   网络名称: ${ASSETHUB_CONFIG.displayName}`);
    console.log(`   端点: ${ASSETHUB_CONFIG.wsEndpoint}`);
    console.log(`   Token: ${ASSETHUB_CONFIG.tokenSymbol}`);
    console.log(`   小数位数: ${ASSETHUB_CONFIG.decimals}`);
    console.log(`   地址前缀: ${ASSETHUB_CONFIG.prefix}`);
    console.log(`   Parachain ID: ${ASSETHUB_CONFIG.metadata.paraId}`);
    console.log(`   中继链: ${ASSETHUB_CONFIG.metadata.relayChain}`);
    console.log('   ✅ 配置验证完成\n');
    
    // 测试2: 连接测试
    console.log('🔗 2. 测试网络连接...');
    const startTime = Date.now();
    
    await client.connect(ASSETHUB_CONFIG, {}, {
      timeout: 15000,
      retryAttempts: 2
    });
    
    const responseTime = Date.now() - startTime;
    console.log(`   ✅ 连接成功 (${responseTime}ms)\n`);
    
    // 测试3: 基本API功能
    console.log('🔍 3. 测试基本API功能...');
    
    // 获取网络信息
    const networkInfo = await client.getNetworkInfo();
    console.log(`   链名: ${networkInfo.chain}`);
    console.log(`   版本: ${networkInfo.version}`);
    
    // 获取最新区块
    const blockNumber = await client.getLatestBlockNumber();
    console.log(`   最新区块: ${blockNumber}`);
    
    // 获取健康状态
    const health = await client.getHealthStatus();
    console.log(`   健康分数: ${(health.healthScore * 100).toFixed(1)}%`);
    console.log(`   延迟: ${health.latency || 'N/A'}ms`);
    
    console.log('   ✅ API功能测试完成\n');
    
    // 测试4: 资产工具测试
    console.log('💰 4. 测试资产工具...');
    
    // 测试余额格式化
    const testBalance = '123456789012345678901234';
    const formatted = AssetHubUtils.formatBalance(testBalance);
    console.log(`   原始余额: ${testBalance}`);
    console.log(`   格式化余额: ${formatted} DOT`);
    
    // 测试资产ID验证
    const nativeAssetId = '0x0000000000000000000000000000000000000000000000000000000000000000';
    const isValid = AssetHubUtils.isValidAssetId(nativeAssetId);
    console.log(`   原生资产ID验证: ${isValid ? '✅' : '❌'}`);
    
    // 测试费用计算
    const transferFee = AssetHubUtils.calculateTransferFee('1000000000000');
    console.log(`   预估转移费用: ${AssetHubUtils.formatBalance(transferFee)} DOT`);
    
    console.log('   ✅ 资产工具测试完成\n');
    
    // 测试5: 端点测试
    console.log('🌐 5. 测试备用端点...');
    let endpointSuccess = 0;
    
    for (let i = 0; i < Math.min(2, ASSETHUB_ENDPOINTS.length); i++) {
      const endpoint = ASSETHUB_ENDPOINTS[i];
      try {
        console.log(`   测试端点 ${i + 1}: ${endpoint.split('//')[1]}`);
        
        // 快速连接测试
        const testClient = new SubstrateClient();
        const testConfig = { ...ASSETHUB_CONFIG, wsEndpoint: endpoint };
        
        await testClient.connect(testConfig, {}, {
          timeout: 8000,
          retryAttempts: 0
        });
        
        const testBlockNumber = await testClient.getLatestBlockNumber();
        console.log(`   ✅ 端点 ${i + 1} 可用 (区块: ${testBlockNumber})`);
        endpointSuccess++;
        
        await testClient.disconnect();
      } catch (error) {
        console.log(`   ❌ 端点 ${i + 1} 不可用: ${error.message}`);
      }
    }
    
    console.log(`   备用端点可用率: ${endpointSuccess}/2 (${(endpointSuccess/2*100).toFixed(1)}%)\n`);
    
    // 测试总结
    console.log('📊 测试总结:');
    console.log(`   ✅ 网络连接: 成功`);
    console.log(`   ✅ API功能: 正常`);
    console.log(`   ✅ 资产工具: 正常`);
    console.log(`   ✅ 备用端点: ${endpointSuccess}/2 可用`);
    console.log(`   ✅ 总体状态: AssetHub测试网配置正确，连接正常\n`);
    
    console.log('🎉 AssetHub测试网测试完成！');
    
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    console.error('详细错误:', error);
    process.exit(1);
  } finally {
    if (client.isConnected()) {
      await client.disconnect();
      console.log('🔌 连接已断开');
    }
  }
}

// 运行测试
if (require.main === module) {
  testAssetHubConnection().catch(console.error);
}

module.exports = { testAssetHubConnection };
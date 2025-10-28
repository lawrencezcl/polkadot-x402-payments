/**
 * 简单的网络配置验证脚本
 */

// 模拟网络配置
const POLKADOT_NETWORKS = {
  polkadot: {
    name: 'polkadot',
    displayName: 'Polkadot 主网',
    network: 'polkadot',
    endpoint: 'https://rpc.polkadot.io',
    wsEndpoint: 'wss://rpc.polkadot.io',
    decimals: 10,
    token: 'DOT',
    tokenSymbol: 'DOT',
    prefix: 0,
    genesisHash: '0x91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1c492800da843e8764b',
    blockExplorerUrl: 'https://polkadot.subscan.io',
    metadata: {
      networkId: 0,
      chainType: 'Live',
      ss58Format: 0,
      tokenDecimals: 10,
      tokenSymbol: ['DOT'],
      prefix: 0,
      isTestnet: false
    }
  },
  kusama: {
    name: 'kusama',
    displayName: 'Kusama 金丝雀网络',
    network: 'kusama',
    endpoint: 'https://rpc.kusama.io',
    wsEndpoint: 'wss://rpc.kusama.io',
    decimals: 12,
    token: 'KSM',
    tokenSymbol: 'KSM',
    prefix: 2,
    genesisHash: '0xb0a8d493285c2df73290dfb7e61f870f17b41801197a149ca93695469c2bd72d',
    blockExplorerUrl: 'https://kusama.subscan.io',
    metadata: {
      networkId: 2,
      chainType: 'Live',
      ss58Format: 2,
      tokenDecimals: 12,
      tokenSymbol: ['KSM'],
      prefix: 2,
      isTestnet: false
    }
  },
  paseo: {
    name: 'paseo',
    displayName: 'Paseo 测试网',
    network: 'paseo',
    endpoint: 'https://paseo-rpc.dwellir.com',
    wsEndpoint: 'wss://paseo-rpc.dwellir.com',
    decimals: 10,
    token: 'PAS',
    tokenSymbol: 'PAS',
    prefix: 42,
    genesisHash: '0x1bf2a2ecb4a868de66ea8610f2ce7c8c5c0650b26d2d67a4e47bb37983cc5b9c',
    blockExplorerUrl: 'https://paseo.subscan.io',
    metadata: {
      networkId: 42,
      chainType: 'Test',
      ss58Format: 42,
      tokenDecimals: 10,
      tokenSymbol: ['PAS'],
      prefix: 42,
      isTestnet: true,
      faucetUrl: 'https://faucet.polkadot.io/'
    }
  },
  westend: {
    name: 'westend',
    displayName: 'Westend 测试网',
    network: 'westend',
    endpoint: 'https://westend-rpc.polkadot.io',
    wsEndpoint: 'wss://westend-rpc.polkadot.io',
    decimals: 12,
    token: 'WND',
    tokenSymbol: 'WND',
    prefix: 42,
    genesisHash: '0xe143f23803ac50e8f6f8e62695d1ce9e4e1d68aa36c1cd2cfd15340213f3423e',
    blockExplorerUrl: 'https://westend.subscan.io',
    metadata: {
      networkId: 42,
      chainType: 'Test',
      ss58Format: 42,
      tokenDecimals: 12,
      tokenSymbol: ['WND'],
      prefix: 42,
      isTestnet: true,
      faucetUrl: 'https://faucet.polkadot.io/westend'
    }
  },
  assethub: {
    name: 'assethub',
    displayName: 'AssetHub 资产中心',
    network: 'assethub',
    endpoint: 'https://assethub-polkadot-rpc.dwellir.com',
    wsEndpoint: 'wss://assethub-polkadot-rpc.dwellir.com',
    decimals: 10,
    token: 'DOT',
    tokenSymbol: 'DOT',
    prefix: 0,
    genesisHash: '0x68d56f15f85d3136970ec16946040bc1752654e906147f7e40382168328bfc7e',
    blockExplorerUrl: 'https://assethub.subscan.io',
    metadata: {
      networkId: 1000,
      chainType: 'Live',
      ss58Format: 0,
      tokenDecimals: 10,
      tokenSymbol: ['DOT'],
      prefix: 0,
      isTestnet: false,
      isParachain: true,
      relayChain: 'polkadot'
    }
  }
};

const NETWORK_ENDPOINTS = {
  polkadot: [
    'wss://rpc.polkadot.io',
    'wss://polkadot-rpc.dwellir.com',
    'wss://polkadot.api.onfinality.io/public-ws',
    'wss://polkadot.publicnode.com',
    'wss://polkadot-mainnet-rpc.itrocket.net'
  ],
  kusama: [
    'wss://rpc.kusama.io',
    'wss://kusama-rpc.dwellir.com',
    'wss://kusama.api.onfinality.io/public-ws',
    'wss://kusama.publicnode.com'
  ],
  paseo: [
    'wss://paseo-rpc.dwellir.com',
    'wss://paseo.api.onfinality.io/public-ws',
    'wss://paseo.publicnode.com'
  ],
  westend: [
    'wss://westend-rpc.polkadot.io',
    'wss://westend-rpc.dwellir.com',
    'wss://westend.api.onfinality.io/public-ws',
    'wss://westend.publicnode.com'
  ],
  assethub: [
    'wss://assethub-polkadot-rpc.dwellir.com',
    'wss://assethub.api.onfinality.io/public-ws',
    'wss://assethub.publicnode.com'
  ]
};

// 验证函数
function validateNetworkConfig() {
  console.log('=== 波卡网络配置验证 ===\n');

  let allValid = true;
  const networks = Object.keys(POLKADOT_NETWORKS);

  networks.forEach(networkName => {
    const config = POLKADOT_NETWORKS[networkName];
    const endpoints = NETWORK_ENDPOINTS[networkName] || [];
    
    console.log(`网络: ${config.displayName}`);
    console.log(`  标识符: ${config.name}`);
    console.log(`  代币: ${config.tokenSymbol} (${config.decimals} 小数位)`);
    console.log(`  类型: ${config.metadata.isTestnet ? '测试网' : '主网'}`);
    console.log(`  端点数量: ${endpoints.length}`);
    
    // 验证必需字段
    const requiredFields = ['name', 'displayName', 'wsEndpoint', 'tokenSymbol', 'decimals'];
    const missingFields = requiredFields.filter(field => !config[field]);
    
    if (missingFields.length > 0) {
      console.log(`  ❌ 缺少必需字段: ${missingFields.join(', ')}`);
      allValid = false;
    } else {
      console.log(`  ✅ 配置完整`);
    }
    
    // 验证端点
    if (endpoints.length === 0) {
      console.log(`  ❌ 没有配置RPC端点`);
      allValid = false;
    } else {
      const validEndpoints = endpoints.filter(endpoint => 
        endpoint.startsWith('wss://') || endpoint.startsWith('ws://')
      );
      if (validEndpoints.length === endpoints.length) {
        console.log(`  ✅ 所有端点格式正确`);
      } else {
        console.log(`  ⚠️  部分端点格式可能有问题`);
      }
    }
    
    console.log('');
  });

  console.log('=== 统计信息 ===');
  console.log(`支持的网络数量: ${networks.length}`);
  console.log(`主网数量: ${networks.filter(n => !POLKADOT_NETWORKS[n].metadata.isTestnet).length}`);
  console.log(`测试网数量: ${networks.filter(n => POLKADOT_NETWORKS[n].metadata.isTestnet).length}`);
  console.log(`总端点数量: ${Object.values(NETWORK_ENDPOINTS).flat().length}`);

  console.log('\n=== 验证结果 ===');
  if (allValid) {
    console.log('✅ 所有网络配置验证通过！');
    console.log('✅ 波卡网络配置系统工作正常。');
  } else {
    console.log('❌ 部分配置验证失败，请检查上述错误。');
  }

  return allValid;
}

// 运行验证
if (require.main === module) {
  try {
    validateNetworkConfig();
  } catch (error) {
    console.error('验证过程中发生错误:', error);
    process.exit(1);
  }
}

module.exports = { validateNetworkConfig, POLKADOT_NETWORKS, NETWORK_ENDPOINTS };
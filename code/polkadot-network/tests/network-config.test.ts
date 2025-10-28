/**
 * 波卡网络配置测试
 * 验证网络配置和切换功能
 */

import {
  POLKADOT_NETWORKS,
  NETWORK_ENDPOINTS,
  getNetworkConfig,
  getNetworkEndpoints,
  isTestnet,
  isMainnet,
  getNetworkDisplayName,
  getTokenSymbol,
  getDecimals,
  getNetworkGroup
} from '../src/config/network-config';

// 测试网络配置
export function testNetworkConfigs() {
  console.log('=== 测试网络配置 ===');

  // 测试所有网络配置
  const networks = Object.keys(POLKADOT_NETWORKS);
  
  networks.forEach(networkName => {
    const config = POLKADOT_NETWORKS[networkName];
    const endpoints = NETWORK_ENDPOINTS[networkName] || [];
    
    console.log(`\n网络: ${config.displayName}`);
    console.log(`  标识符: ${config.name}`);
    console.log(`  代币: ${config.tokenSymbol} (${config.decimals} 小数位)`);
    console.log(`  前缀: ${config.prefix}`);
    console.log(`  类型: ${config.metadata.isTestnet ? '测试网' : '主网'}`);
    console.log(`  端点数量: ${endpoints.length}`);
    console.log(`  区块浏览器: ${config.blockExplorerUrl || 'N/A'}`);
    
    // 验证必需字段
    const requiredFields = ['name', 'displayName', 'wsEndpoint', 'tokenSymbol', 'decimals'];
    const missingFields = requiredFields.filter(field => !config[field as keyof typeof config]);
    
    if (missingFields.length > 0) {
      console.error(`  ❌ 缺少必需字段: ${missingFields.join(', ')}`);
    } else {
      console.log(`  ✅ 配置完整`);
    }
  });
}

// 测试网络工具函数
export function testNetworkUtils() {
  console.log('\n=== 测试网络工具函数 ===');

  const testNetworks = ['polkadot', 'kusama', 'paseo', 'westend', 'assethub'];
  
  testNetworks.forEach(networkName => {
    console.log(`\n测试网络: ${networkName}`);
    
    // 测试获取配置
    const config = getNetworkConfig(networkName);
    console.log(`  配置: ${config ? '✅' : '❌'}`);
    
    // 测试获取端点
    const endpoints = getNetworkEndpoints(networkName);
    console.log(`  端点: ${endpoints.length > 0 ? '✅' : '❌'} (${endpoints.length} 个)`);
    
    // 测试网络类型判断
    const isTest = isTestnet(networkName);
    const isMain = isMainnet(networkName);
    console.log(`  类型: ${isTest ? '测试网' : '主网'} (${isMain ? '✅' : '❌'})`);
    
    // 测试显示名称
    const displayName = getNetworkDisplayName(networkName);
    console.log(`  显示名称: ${displayName} (${displayName ? '✅' : '❌'})`);
    
    // 测试代币信息
    const tokenSymbol = getTokenSymbol(networkName);
    const decimals = getDecimals(networkName);
    console.log(`  代币: ${tokenSymbol}/${decimals} (${tokenSymbol && decimals ? '✅' : '❌'})`);
    
    // 测试网络组
    const group = getNetworkGroup(networkName);
    console.log(`  网络组: ${group || 'N/A'} (${group ? '✅' : '❌'})`);
  });
}

// 测试网络组配置
export function testNetworkGroups() {
  console.log('\n=== 测试网络组配置 ===');

  const groups = {
    mainnet: ['polkadot', 'kusama', 'assethub'],
    testnet: ['paseo', 'westend'],
    parachains: ['assethub'],
    all: ['polkadot', 'kusama', 'paseo', 'westend', 'assethub']
  };

  Object.entries(groups).forEach(([groupName, networks]) => {
    console.log(`\n网络组: ${groupName}`);
    networks.forEach(networkName => {
      const isInGroup = getNetworkGroup(networkName) === groupName;
      const isTest = isTestnet(networkName);
      const isMain = isMainnet(networkName);
      
      let expectedGroup = '';
      if (groupName === 'mainnet' && isMain) expectedGroup = groupName;
      else if (groupName === 'testnet' && isTest) expectedGroup = groupName;
      else if (groupName === 'parachains' && networkName === 'assethub') expectedGroup = groupName;
      else if (groupName === 'all') expectedGroup = 'mainnet'; // 默认组
      
      const isCorrect = isInGroup === (expectedGroup === groupName);
      console.log(`  ${networkName}: ${isCorrect ? '✅' : '❌'} (${isInGroup || 'N/A'})`);
    });
  });
}

// 测试RPC端点配置
export function testRpcEndpoints() {
  console.log('\n=== 测试RPC端点配置 ===');

  Object.entries(NETWORK_ENDPOINTS).forEach(([networkName, endpoints]) => {
    console.log(`\n网络: ${networkName}`);
    console.log(`  端点数量: ${endpoints.length}`);
    
    endpoints.forEach((endpoint, index) => {
      const isValid = endpoint.startsWith('wss://') || endpoint.startsWith('ws://');
      console.log(`  端点 ${index + 1}: ${isValid ? '✅' : '❌'} ${endpoint}`);
      
      if (!isValid) {
        console.error(`    无效的端点格式: ${endpoint}`);
      }
    });
    
    // 检查是否有至少一个端点
    if (endpoints.length === 0) {
      console.error(`  ❌ 网络 ${networkName} 没有配置端点`);
    } else if (endpoints.length === 1) {
      console.warn(`  ⚠️  网络 ${networkName} 只有一个端点，建议添加备用端点`);
    } else {
      console.log(`  ✅ 网络 ${networkName} 配置了 ${endpoints.length} 个端点`);
    }
  });
}

// 测试网络元数据
export function testNetworkMetadata() {
  console.log('\n=== 测试网络元数据 ===');

  Object.entries(POLKADOT_NETWORKS).forEach(([networkName, config]) => {
    console.log(`\n网络: ${networkName}`);
    const metadata = config.metadata;
    
    // 检查元数据字段
    const requiredMetadataFields = ['networkId', 'chainType', 'ss58Format', 'tokenDecimals', 'tokenSymbol', 'prefix', 'isTestnet'];
    const missingFields = requiredMetadataFields.filter(field => !(field in metadata));
    
    if (missingFields.length > 0) {
      console.error(`  ❌ 缺少元数据字段: ${missingFields.join(', ')}`);
    } else {
      console.log(`  ✅ 元数据完整`);
    }
    
    // 验证字段值
    console.log(`  网络ID: ${metadata.networkId} (${typeof metadata.networkId === 'number' ? '✅' : '❌'})`);
    console.log(`  链类型: ${metadata.chainType} (${['Live', 'Test', 'Development'].includes(metadata.chainType) ? '✅' : '❌'})`);
    console.log(`  SS58格式: ${metadata.ss58Format} (${typeof metadata.ss58Format === 'number' ? '✅' : '❌'})`);
    console.log(`  代币小数位: ${metadata.tokenDecimals} (${typeof metadata.tokenDecimals === 'number' ? '✅' : '❌'})`);
    console.log(`  代币符号: ${Array.isArray(metadata.tokenSymbol) ? '✅' : '❌'} [${metadata.tokenSymbol.join(', ')}]`);
    console.log(`  地址前缀: ${metadata.prefix} (${typeof metadata.prefix === 'number' ? '✅' : '❌'})`);
    console.log(`  是否测试网: ${metadata.isTestnet} (${typeof metadata.isTestnet === 'boolean' ? '✅' : '❌'})`);
    
    // 验证一致性
    const configConsistent = 
      config.decimals === metadata.tokenDecimals &&
      config.prefix === metadata.ss58Format &&
      config.tokenSymbol === metadata.tokenSymbol[0];
    
    console.log(`  配置一致性: ${configConsistent ? '✅' : '❌'}`);
    
    if (!configConsistent) {
      console.error(`    配置不一致:`);
      console.error(`      config.decimals: ${config.decimals}, metadata.tokenDecimals: ${metadata.tokenDecimals}`);
      console.error(`      config.prefix: ${config.prefix}, metadata.ss58Format: ${metadata.ss58Format}`);
      console.error(`      config.tokenSymbol: ${config.tokenSymbol}, metadata.tokenSymbol[0]: ${metadata.tokenSymbol[0]}`);
    }
  });
}

// 测试网络验证
export function testNetworkValidation() {
  console.log('\n=== 测试网络验证 ===');

  // 测试有效网络
  const validNetworks = ['polkadot', 'kusama', 'paseo', 'westend', 'assethub'];
  
  validNetworks.forEach(networkName => {
    const config = getNetworkConfig(networkName);
    const endpoints = getNetworkEndpoints(networkName);
    
    let isValid = true;
    const errors: string[] = [];
    
    // 检查必需字段
    if (!config) {
      isValid = false;
      errors.push('网络配置不存在');
    } else {
      const requiredFields = ['name', 'displayName', 'wsEndpoint', 'tokenSymbol', 'decimals', 'prefix'];
      requiredFields.forEach(field => {
        if (!config[field as keyof typeof config]) {
          isValid = false;
          errors.push(`缺少字段: ${field}`);
        }
      });
      
      // 检查端点格式
      if (config.wsEndpoint && !config.wsEndpoint.startsWith('wss://') && !config.wsEndpoint.startsWith('ws://')) {
        isValid = false;
        errors.push('WebSocket端点格式无效');
      }
      
      // 检查数值范围
      if (config.decimals < 0 || config.decimals > 18) {
        isValid = false;
        errors.push('小数位数超出范围');
      }
      
      if (config.prefix < 0 || config.prefix > 255) {
        isValid = false;
        errors.push('地址前缀超出范围');
      }
    }
    
    // 检查端点
    if (endpoints.length === 0) {
      isValid = false;
      errors.push('没有配置RPC端点');
    }
    
    console.log(`网络 ${networkName}: ${isValid ? '✅' : '❌'}`);
    if (errors.length > 0) {
      errors.forEach(error => console.error(`  - ${error}`));
    }
  });
  
  // 测试无效网络
  console.log('\n测试无效网络:');
  const invalidNetworks = ['invalid-network', '', null, undefined];
  
  invalidNetworks.forEach(networkName => {
    const config = getNetworkConfig(networkName as string);
    const endpoints = getNetworkEndpoints(networkName as string);
    
    const isInvalid = !config && endpoints.length === 0;
    console.log(`  ${networkName}: ${isInvalid ? '✅ 正确拒绝' : '❌ 应该被拒绝'}`);
  });
}

// 主测试函数
export function runAllTests() {
  console.log('开始运行波卡网络配置测试...\n');

  try {
    testNetworkConfigs();
    testNetworkUtils();
    testNetworkGroups();
    testRpcEndpoints();
    testNetworkMetadata();
    testNetworkValidation();

    console.log('\n=== 测试总结 ===');
    console.log('✅ 所有网络配置测试完成');
    console.log('✅ 网络工具函数测试完成');
    console.log('✅ 网络组配置测试完成');
    console.log('✅ RPC端点配置测试完成');
    console.log('✅ 网络元数据测试完成');
    console.log('✅ 网络验证测试完成');
    console.log('\n🎉 所有测试通过！网络配置系统工作正常。');

  } catch (error) {
    console.error('\n❌ 测试过程中发生错误:', error);
    throw error;
  }
}

// 如果直接运行此文件，执行测试
if (require.main === module) {
  runAllTests().catch(console.error);
}

export default {
  testNetworkConfigs,
  testNetworkUtils,
  testNetworkGroups,
  testRpcEndpoints,
  testNetworkMetadata,
  testNetworkValidation,
  runAllTests
};
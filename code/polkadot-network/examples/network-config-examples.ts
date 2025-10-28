/**
 * 波卡网络配置和切换功能示例
 * 演示如何使用新的网络配置系统
 */

import {
  polkadotNetworkManager,
  connectToPolkadot,
  switchToPaseo,
  switchToWestend,
  switchToAssetHub,
  switchToNextNetwork,
  switchToPreviousNetwork,
  getNetworkConfigByName,
  getNetworkEndpointsByName,
  isNetworkTestnet,
  isNetworkMainnet,
  getNetworkDisplayNameByName,
  getTokenSymbolByNetwork,
  getDecimalsByNetwork,
  NetworkSwitchOptions
} from '../src';

// 示例1: 基础网络配置使用
export async function basicNetworkConfigExample() {
  console.log('=== 基础网络配置示例 ===');

  // 获取所有可用网络
  const networks = ['polkadot', 'kusama', 'paseo', 'westend', 'assethub'];
  
  networks.forEach(networkName => {
    const config = getNetworkConfigByName(networkName);
    const endpoints = getNetworkEndpointsByName(networkName);
    const isTest = isNetworkTestnet(networkName);
    const displayName = getNetworkDisplayNameByName(networkName);
    const tokenSymbol = getTokenSymbolByNetwork(networkName);
    const decimals = getDecimalsByNetwork(networkName);

    console.log(`网络: ${displayName} (${networkName})`);
    console.log(`  类型: ${isTest ? '测试网' : '主网'}`);
    console.log(`  代币: ${tokenSymbol} (${decimals} 小数位)`);
    console.log(`  端点数量: ${endpoints.length}`);
    console.log(`  主端点: ${config?.wsEndpoint}`);
    console.log('---');
  });
}

// 示例2: 网络切换功能
export async function networkSwitchingExample() {
  console.log('=== 网络切换示例 ===');

  try {
    // 初始化网络管理器
    const manager = await connectToPolkadot({
      defaultNetwork: 'polkadot',
      autoConnect: true,
      enableMonitoring: true
    });

    console.log('网络管理器初始化完成');

    // 切换到Paseo测试网
    console.log('切换到 Paseo 测试网...');
    await switchToPaseo({
      validateConnection: true,
      notifyOnSwitch: true
    });
    console.log('已切换到 Paseo');

    // 等待一下，然后切换到Westend
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    console.log('切换到 Westend 测试网...');
    await switchToWestend({
      validateConnection: true,
      notifyOnSwitch: true
    });
    console.log('已切换到 Westend');

    // 切换到AssetHub
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    console.log('切换到 AssetHub...');
    await switchToAssetHub({
      validateConnection: true,
      notifyOnSwitch: true
    });
    console.log('已切换到 AssetHub');

    // 循环切换到下一个网络
    await new Promise(resolve => setTimeout(resolve, 2000));
    console.log('切换到下一个网络...');
    await switchToNextNetwork();

    // 获取当前网络信息
    const currentNetworkInfo = manager.getCurrentNetworkInfo();
    console.log('当前网络信息:', currentNetworkInfo);

    // 获取所有网络信息
    const allNetworksInfo = manager.getAllNetworksInfo();
    console.log('所有网络状态:');
    Object.entries(allNetworksInfo).forEach(([name, info]) => {
      console.log(`  ${name}: ${info.isActive ? '活跃' : '非活跃'} (${info.status.isConnected ? '已连接' : '未连接'})`);
    });

  } catch (error) {
    console.error('网络切换示例失败:', error);
  }
}

// 示例3: 网络监控和状态检查
export async function networkMonitoringExample() {
  console.log('=== 网络监控示例 ===');

  try {
    const manager = await connectToPolkadot({
      defaultNetwork: 'paseo',
      enableMonitoring: true
    });

    // 监听网络事件
    manager.on('networkSwitch', (event) => {
      console.log(`网络切换事件: ${event.data.from} -> ${event.data.to}`);
    });

    manager.on('connectionChange', (event) => {
      console.log(`连接状态变化: ${event.data.status}`);
    });

    // 获取网络健康状态
    const health = manager.getNetworkHealth();
    console.log('网络健康状态:', health);

    // 获取网络统计信息
    const stats = await manager.getNetworkStatistics();
    console.log('网络统计信息:', stats);

    // 检查网络功能支持
    const features = ['staking', 'governance', 'smart-contracts', 'xcm', 'faucet'];
    features.forEach(feature => {
      const supported = manager.supportsFeature('paseo', feature);
      console.log(`Paseo 支持 ${feature}: ${supported ? '是' : '否'}`);
    });

  } catch (error) {
    console.error('网络监控示例失败:', error);
  }
}

// 示例4: 网络验证和错误处理
export async function networkValidationExample() {
  console.log('=== 网络验证示例 ===');

  try {
    const manager = await connectToPolkadot();

    // 验证所有网络配置
    const networks = ['polkadot', 'kusama', 'paseo', 'westend', 'assethub'];
    
    networks.forEach(networkName => {
      const validation = manager.validateNetworkConfig(networkName);
      console.log(`网络 ${networkName} 验证结果:`);
      console.log(`  有效: ${validation.isValid}`);
      if (!validation.isValid) {
        console.log(`  错误: ${validation.errors.join(', ')}`);
      }
    });

    // 测试网络切换错误处理
    try {
      await manager.switchNetwork('invalid-network');
    } catch (error) {
      console.log('捕获到预期的网络切换错误:', error instanceof Error ? error.message : String(error));
    }

    // 测试连接失败处理
    try {
      await manager.switchNetwork('westend');
      // 模拟连接问题
      await manager.disconnect();
      
      // 尝试重新连接
      setTimeout(async () => {
        try {
          await manager.reconnect();
          console.log('重新连接成功');
        } catch (reconnectError) {
          console.log('重新连接失败:', reconnectError);
        }
      }, 1000);

    } catch (error) {
      console.log('连接测试错误:', error);
    }

  } catch (error) {
    console.error('网络验证示例失败:', error);
  }
}

// 示例5: 高级网络管理功能
export async function advancedNetworkManagementExample() {
  console.log('=== 高级网络管理示例 ===');

  try {
    const manager = await connectToPolkadot({
      defaultNetwork: 'polkadot',
      autoConnect: true,
      enableMonitoring: true,
      reconnectOnDisconnect: true
    });

    // 获取推荐网络
    const recommendedNetworks = manager.getRecommendedNetworks();
    console.log('推荐网络:', recommendedNetworks);

    // 获取主网和测试网列表
    const mainnetNetworks = manager.getMainnetNetworks();
    const testnetNetworks = manager.getTestnetNetworks();
    
    console.log('主网:', mainnetNetworks);
    console.log('测试网:', testnetNetworks);

    // 网络组管理
    console.log('网络组管理:');
    mainnetNetworks.forEach(network => {
      const group = manager.getNetworkGroup(network);
      console.log(`  ${network} 属于组: ${group}`);
    });

    // 网络特性检查
    console.log('网络特性检查:');
    const featureChecks = [
      { network: 'polkadot', features: ['staking', 'governance'] },
      { network: 'paseo', features: ['smart-contracts', 'faucet'] },
      { network: 'assethub', features: ['assets', 'smart-contracts'] }
    ];

    featureChecks.forEach(check => {
      console.log(`  ${check.network}:`);
      check.features.forEach(feature => {
        const supported = manager.supportsFeature(check.network, feature);
        console.log(`    ${feature}: ${supported ? '支持' : '不支持'}`);
      });
    });

    // 网络统计和性能监控
    const networkStats = manager.getNetworkStats();
    console.log('网络统计:', {
      currentNetwork: networkStats.currentNetwork,
      isConnected: networkStats.isConnected,
      isInitialized: networkStats.isInitialized
    });

    // 健康检查
    const healthCheck = await manager.healthCheck();
    console.log('健康检查结果:', healthCheck.overall);

  } catch (error) {
    console.error('高级网络管理示例失败:', error);
  }
}

// 示例6: 自定义网络配置
export async function customNetworkConfigExample() {
  console.log('=== 自定义网络配置示例 ===');

  try {
    // 创建自定义网络配置
    const customNetworkOptions: NetworkSwitchOptions = {
      preserveState: false,
      reconnectTimeout: 15000,
      fallbackEndpoints: [
        'wss://custom-endpoint-1.example.com',
        'wss://custom-endpoint-2.example.com'
      ],
      validateConnection: true,
      notifyOnSwitch: true
    };

    console.log('自定义网络配置选项:', customNetworkOptions);

    // 使用自定义配置切换网络
    const manager = await connectToPolkadot({
      defaultNetwork: 'westend'
    });

    console.log('使用自定义配置切换到测试网...');
    await manager.switchNetwork('westend', customNetworkOptions);

    // 监听自定义事件
    manager.on('switchStart', (event) => {
      console.log(`开始切换: ${event.data.from} -> ${event.data.to}`);
    });

    manager.on('switchComplete', (event) => {
      console.log(`切换完成: ${event.data.network}`);
    });

    manager.on('switchFailed', (event) => {
      console.log(`切换失败: ${event.data.network}, 错误: ${event.data.error}`);
    });

  } catch (error) {
    console.error('自定义网络配置示例失败:', error);
  }
}

// 主函数：运行所有示例
export async function runAllExamples() {
  console.log('开始运行波卡网络配置和切换示例...\n');

  try {
    await basicNetworkConfigExample();
    console.log('\n');

    await networkSwitchingExample();
    console.log('\n');

    await networkMonitoringExample();
    console.log('\n');

    await networkValidationExample();
    console.log('\n');

    await advancedNetworkManagementExample();
    console.log('\n');

    await customNetworkConfigExample();
    console.log('\n');

    console.log('所有示例运行完成！');

  } catch (error) {
    console.error('示例运行失败:', error);
  }
}

// 如果直接运行此文件，执行示例
if (require.main === module) {
  runAllExamples().catch(console.error);
}

export default {
  basicNetworkConfigExample,
  networkSwitchingExample,
  networkMonitoringExample,
  networkValidationExample,
  advancedNetworkManagementExample,
  customNetworkConfigExample,
  runAllExamples
};
/**
 * Polkadot API使用示例
 * 展示如何使用PolkadotApiManager进行各种操作
 */

import { createPolkadotApiManager } from './api-manager';
import { NetworkConfig, ConnectionStatus } from './types';
import { Keyring } from '@polkadot/keyring';

// 网络配置示例
const POLKADOT_CONFIG: NetworkConfig = {
  network: 'polkadot',
  wsUrl: 'wss://rpc.polkadot.io',
  wsOptions: {
    autoConnect: true,
    connectTimeout: 30000,
    maxPayload: 100 * 1024 * 1024, // 100MB
  },
  apiOptions: {
    timeout: 30000,
  },
  timeout: 30000,
  retryAttempts: 3,
  retryDelay: 1000,
};

const KUSAMA_CONFIG: NetworkConfig = {
  network: 'kusama',
  wsUrl: 'wss://kusama-rpc.polkadot.io',
  wsOptions: {
    autoConnect: true,
    connectTimeout: 30000,
  },
};

const WESTEND_CONFIG: NetworkConfig = {
  network: 'westend',
  wsUrl: 'wss://westend-rpc.polkadot.io',
  wsOptions: {
    autoConnect: true,
    connectTimeout: 30000,
  },
};

async function basicConnectionExample() {
  console.log('=== 基础连接示例 ===');
  
  try {
    // 创建API管理器
    const apiManager = createPolkadotApiManager(POLKADOT_CONFIG);
    
    // 监听连接事件
    apiManager.on('initialized', (api) => {
      console.log('API初始化完成');
    });
    
    apiManager.on('connected', () => {
      console.log('已连接到网络');
    });
    
    apiManager.on('disconnected', () => {
      console.log('已断开连接');
    });
    
    apiManager.on('connectionError', (error) => {
      console.error('连接错误:', error);
    });
    
    // 初始化API
    const api = await apiManager.initialize();
    console.log('连接成功!');
    
    // 获取网络信息
    const networkInfo = await apiManager.getNetworkInfo();
    console.log('网络信息:', networkInfo);
    
    // 检查连接状态
    console.log('是否已连接:', apiManager.isConnected());
    
    // 清理资源
    await apiManager.destroy();
    
  } catch (error) {
    console.error('连接失败:', error);
  }
}

async function accountInfoExample() {
  console.log('\n=== 账户信息示例 ===');
  
  try {
    const apiManager = createPolkadotApiManager(POLKADOT_CONFIG);
    await apiManager.initialize();
    
    // 示例账户地址（Polkadot测试网）
    const address = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
    
    const accountInfo = await apiManager.getAccountInfo(address);
    console.log('账户信息:', accountInfo);
    
    await apiManager.destroy();
    
  } catch (error) {
    console.error('获取账户信息失败:', error);
  }
}

async function transactionExample() {
  console.log('\n=== 交易示例 ===');
  
  try {
    const apiManager = createPolkadotApiManager(POLKADOT_CONFIG);
    await apiManager.initialize();
    
    const api = apiManager.getApi();
    const keyring = apiManager.getKeyring();
    
    // 创建测试账户（仅用于演示）
    const pair = keyring.addFromUri('//Alice', { name: 'Alice' });
    console.log('测试账户地址:', pair.address);
    
    // 创建一个简单的转账交易
    const transfer = api.tx.balances.transfer(
      '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY', // 接收方
      1000000000000 // 1 DOT (以最小单位)
    );
    
    // 监听交易事件
    apiManager.on('transactionSending', (extrinsic) => {
      console.log('正在发送交易...');
    });
    
    apiManager.on('transactionSent', (result) => {
      console.log('交易已发送:', result);
    });
    
    // 发送交易（注意：这会在真实网络上执行交易）
    console.log('注意: 这是一个示例，实际执行会消耗真实资金');
    console.log('交易详情:', transfer.toHuman());
    
    // 如果要实际发送交易，取消下面的注释
    // const result = await apiManager.sendTransaction(pair, transfer);
    // console.log('交易结果:', result);
    
    await apiManager.destroy();
    
  } catch (error) {
    console.error('交易示例失败:', error);
  }
}

async function subscriptionExample() {
  console.log('\n=== 订阅示例 ===');
  
  try {
    const apiManager = createPolkadotApiManager(POLKADOT_CONFIG);
    await apiManager.initialize();
    
    // 订阅新区块
    console.log('开始订阅新区块...');
    const unsubscribeBlocks = apiManager.subscribeNewBlocks((block) => {
      console.log(`新区块 #${block.number}, 哈希: ${block.hash}`);
    });
    
    // 订阅账户余额变化
    const testAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
    console.log(`开始订阅账户 ${testAddress} 的余额变化...`);
    
    const unsubscribeBalance = apiManager.subscribeBalance(testAddress, (balance) => {
      console.log('余额变化:', balance);
    });
    
    // 等待一段时间后取消订阅
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    console.log('取消订阅');
    unsubscribeBlocks();
    unsubscribeBalance();
    
    await apiManager.destroy();
    
  } catch (error) {
    console.error('订阅示例失败:', error);
  }
}

async function errorHandlingExample() {
  console.log('\n=== 错误处理示例 ===');
  
  try {
    // 使用错误的配置来演示错误处理
    const invalidConfig: NetworkConfig = {
      network: 'invalid',
      wsUrl: 'ws://invalid-websocket-url',
    };
    
    const apiManager = createPolkadotApiManager(invalidConfig);
    
    // 监听错误事件
    apiManager.on('connectionError', (error) => {
      console.log('捕获到连接错误:', error.message);
    });
    
    apiManager.on('reconnectAttempt', (attempt) => {
      console.log(`重连尝试 ${attempt}`);
    });
    
    try {
      await apiManager.initialize();
    } catch (error) {
      console.log('预期的连接失败:', error.message);
    }
    
    // 获取错误统计
    const errorStats = (apiManager as any).errorHandler?.getErrorStats();
    if (errorStats) {
      console.log('错误统计:', errorStats);
    }
    
    await apiManager.destroy();
    
  } catch (error) {
    console.error('错误处理示例失败:', error);
  }
}

async function reconnectionExample() {
  console.log('\n=== 重连示例 ===');
  
  try {
    const apiManager = createPolkadotApiManager(POLKADOT_CONFIG);
    
    // 监听重连事件
    apiManager.on('reconnectAttempt', (attempt) => {
      console.log(`重连尝试 ${attempt}`);
    });
    
    apiManager.on('reconnected', () => {
      console.log('重连成功');
    });
    
    apiManager.on('reconnectFailed', (error) => {
      console.error('重连失败:', error.message);
    });
    
    await apiManager.initialize();
    console.log('初始连接成功');
    
    // 模拟断开连接
    console.log('模拟断开连接...');
    await apiManager.disconnect();
    
    // 手动重连
    console.log('手动重连...');
    await apiManager.reconnect();
    
    await apiManager.destroy();
    
  } catch (error) {
    console.error('重连示例失败:', error);
  }
}

async function networkSwitchingExample() {
  console.log('\n=== 网络切换示例 ===');
  
  const networks = [
    { name: 'Polkadot', config: POLKADOT_CONFIG },
    { name: 'Kusama', config: KUSAMA_CONFIG },
    { name: 'Westend', config: WESTEND_CONFIG },
  ];
  
  for (const network of networks) {
    try {
      console.log(`\n连接到 ${network.name}...`);
      
      const apiManager = createPolkadotApiManager(network.config);
      await apiManager.initialize();
      
      const networkInfo = await apiManager.getNetworkInfo();
      console.log(`${network.name} 网络信息:`, networkInfo);
      
      await apiManager.destroy();
      
    } catch (error) {
      console.error(`连接 ${network.name} 失败:`, error.message);
    }
  }
}

async function batchOperationsExample() {
  console.log('\n=== 批量操作示例 ===');
  
  try {
    const apiManager = createPolkadotApiManager(POLKADOT_CONFIG);
    await apiManager.initialize();
    
    // 批量获取多个账户信息
    const addresses = [
      '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
      '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
      '5FLSigC9HGRKVhB9FiEo4Y3ko3NmBmP5QEsXPDZzWjHRBkkY',
    ];
    
    console.log('批量获取账户信息...');
    
    const accountPromises = addresses.map(address => 
      apiManager.getAccountInfo(address).catch(error => ({
        address,
        error: error.message,
      }))
    );
    
    const accountResults = await Promise.all(accountPromises);
    
    console.log('批量获取结果:');
    accountResults.forEach((result, index) => {
      console.log(`账户 ${index + 1}:`, result);
    });
    
    await apiManager.destroy();
    
  } catch (error) {
    console.error('批量操作失败:', error);
  }
}

// 运行所有示例
async function runAllExamples() {
  console.log('🚀 开始运行Polkadot API示例\n');
  
  try {
    await basicConnectionExample();
    await accountInfoExample();
    await transactionExample();
    await subscriptionExample();
    await errorHandlingExample();
    await reconnectionExample();
    await networkSwitchingExample();
    await batchOperationsExample();
    
    console.log('\n✅ 所有示例运行完成');
    
  } catch (error) {
    console.error('❌ 示例运行失败:', error);
  }
}

// 如果直接运行此文件，则执行示例
if (require.main === module) {
  runAllExamples().catch(console.error);
}

export {
  basicConnectionExample,
  accountInfoExample,
  transactionExample,
  subscriptionExample,
  errorHandlingExample,
  reconnectionExample,
  networkSwitchingExample,
  batchOperationsExample,
  POLKADOT_CONFIG,
  KUSAMA_CONFIG,
  WESTEND_CONFIG,
};
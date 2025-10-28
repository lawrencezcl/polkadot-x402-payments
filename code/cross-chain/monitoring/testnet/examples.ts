/**
 * 跨链交易监控系统使用示例
 */

import {
  CrossChainMonitoringSystem,
  startMonitoringSystem,
  stopMonitoringSystem,
  TransactionStatus,
  TransactionState
} from './index.js';
import { getConfig } from './config.js';

/**
 * 简单使用示例
 */
async function simpleExample() {
  console.log('=== 简单使用示例 ===');
  
  try {
    // 1. 创建监控系统实例
    const system = new CrossChainMonitoringSystem();
    
    // 2. 启动系统
    await system.start();
    console.log('✓ 监控系统已启动');
    
    // 3. 添加一些测试交易
    const testTransactions: TransactionStatus[] = [
      {
        id: 'tx_001',
        hash: '0x1234567890abcdef',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        status: TransactionState.PENDING,
        amount: '100',
        asset: 'DOT',
        sender: '5Gv8YYKQGyqS8VFiGJW8L3R7F3V5K9M2N4P6Q8R2S5T7U9W',
        recipient: '0x742d35Cc6634C0532925a3b8D4B8DC2a8D8F9E1A',
        timestamp: Date.now(),
        confirmations: 0,
        requiredConfirmations: 2,
        retryCount: 0,
        timeout: Date.now() + 300000 // 5分钟后超时
      },
      {
        id: 'tx_002',
        hash: '0xabcdef1234567890',
        fromChain: 'ethereum',
        toChain: 'polkadot',
        status: TransactionState.CONFIRMING,
        amount: '0.5',
        asset: 'ETH',
        sender: '0x742d35Cc6634C0532925a3b8D4B8DC2a8D8F9E1A',
        recipient: '5HqK9M7N4P6Q8R2S5T7U9W3X5Y7Z9B1D3F5G7H9J0K2L4',
        timestamp: Date.now() - 60000,
        confirmations: 1,
        requiredConfirmations: 12,
        retryCount: 1,
        lastRetryTime: Date.now() - 30000,
        timeout: Date.now() + 240000
      }
    ];
    
    // 4. 添加交易到监控系统
    testTransactions.forEach(transaction => {
      system.addTransaction(transaction);
      console.log(`✓ 添加交易: ${transaction.id}`);
    });
    
    // 5. 模拟交易状态更新
    setTimeout(() => {
      console.log('\\n--- 模拟交易状态更新 ---');
      
      // 更新第一个交易为确认中
      const updatedTx1 = {
        ...testTransactions[0],
        status: TransactionState.CONFIRMING,
        confirmations: 1
      };
      system.updateTransaction(updatedTx1);
      console.log('✓ 交易 tx_001 状态更新为确认中');
      
      // 更新第二个交易为已完成
      const updatedTx2 = {
        ...testTransactions[1],
        status: TransactionState.COMPLETED,
        confirmations: 12
      };
      system.updateTransaction(updatedTx2);
      console.log('✓ 交易 tx_002 状态更新为已完成');
    }, 5000);
    
    // 6. 显示系统状态
    setTimeout(() => {
      console.log('\\n--- 系统状态 ---');
      const status = system.getSystemStatus();
      console.log('系统运行状态:', status.isRunning ? '运行中' : '已停止');
      console.log('系统运行时间:', Math.floor(status.uptime), '秒');
      console.log('组件状态:', status.components);
    }, 10000);
    
    // 7. 显示监控指标
    setTimeout(() => {
      console.log('\\n--- 监控指标 ---');
      const metrics = system.getMetrics();
      console.log('交易统计:', metrics.transactions);
      console.log('链状态:', metrics.chains);
    }, 15000);
    
    // 8. 显示仪表板数据
    setTimeout(() => {
      console.log('\\n--- 仪表板数据 ---');
      const dashboardData = system.getDashboardData();
      console.log('概览:', dashboardData.overview);
      console.log('图表数据点数量:', {
        transactionVolume: dashboardData.charts.transactionVolume.length,
        successRate: dashboardData.charts.successRate.length,
        chainHealth: dashboardData.charts.chainHealth.length,
        confirmationTime: dashboardData.charts.confirmationTime.length
      });
    }, 20000);
    
    // 9. 停止系统
    setTimeout(async () => {
      console.log('\\n--- 停止系统 ---');
      await system.stop();
      console.log('✓ 监控系统已停止');
    }, 30000);
    
  } catch (error) {
    console.error('示例执行失败:', error);
  }
}

/**
 * 完整功能示例
 */
async function fullFeatureExample() {
  console.log('\\n=== 完整功能示例 ===');
  
  try {
    // 1. 使用自定义配置
    const customConfig = getConfig();
    customConfig.alert.enabled = true;
    customConfig.timeout.transactionTimeout = 60000; // 1分钟
    
    const system = new CrossChainMonitoringSystem(customConfig);
    
    // 2. 设置事件监听器
    system.on('transactionAdded', (transaction) => {
      console.log(`📝 新交易: ${transaction.id} (${transaction.fromChain} -> ${transaction.toChain})`);
    });
    
    system.on('transactionUpdate', (transaction) => {
      console.log(`🔄 交易更新: ${transaction.id} -> ${transaction.status}`);
    });
    
    system.on('alertSent', (alert) => {
      console.log(`🚨 告警发送: ${alert.title} (${alert.severity})`);
    });
    
    system.on('chainUpdate', (stats) => {
      console.log(`⛓️ 链状态更新: ${stats.name} - ${stats.health.status}`);
    });
    
    // 3. 启动系统
    await system.start();
    console.log('✓ 完整功能监控系统已启动');
    
    // 4. 创建复杂的交易场景
    const scenarios = createTestScenarios();
    
    // 5. 逐步执行场景
    for (const scenario of scenarios) {
      console.log(`\\n--- 执行场景: ${scenario.name} ---`);
      
      for (const action of scenario.actions) {
        if (action.type === 'addTransaction') {
          system.addTransaction(action.data);
          console.log(`✓ 添加交易: ${action.data.id}`);
        } else if (action.type === 'updateTransaction') {
          system.updateTransaction(action.data);
          console.log(`✓ 更新交易: ${action.data.id} -> ${action.data.status}`);
        } else if (action.type === 'wait') {
          await new Promise(resolve => setTimeout(resolve, action.duration));
          console.log(`✓ 等待 ${action.duration}ms`);
        }
      }
      
      // 等待场景执行完成
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    // 6. 显示最终统计
    setTimeout(() => {
      console.log('\\n--- 最终统计 ---');
      const analytics = system.getDashboardData();
      console.log('交易概览:', analytics.overview);
      
      const systemStatus = system.getSystemStatus();
      console.log('系统统计:', systemStatus.statistics);
    }, 10000);
    
    // 7. 清理资源
    setTimeout(async () => {
      console.log('\\n--- 清理资源 ---');
      await system.stop();
      system.cleanup();
      console.log('✓ 资源清理完成');
    }, 30000);
    
  } catch (error) {
    console.error('完整功能示例失败:', error);
  }
}

/**
 * 创建测试场景
 */
function createTestScenarios() {
  return [
    {
      name: '正常交易流程',
      actions: [
        {
          type: 'addTransaction',
          data: {
            id: 'normal_001',
            hash: '0x1111111111111111',
            fromChain: 'polkadot',
            toChain: 'ethereum',
            status: TransactionState.PENDING,
            amount: '50',
            asset: 'DOT',
            sender: '5Gv8YYKQGyqS8VFiGJW8L3R7F3V5K9M2N4P6Q8R2S5T7U9W',
            recipient: '0x742d35Cc6634C0532925a3b8D4B8DC2a8D8F9E1A',
            timestamp: Date.now(),
            confirmations: 0,
            requiredConfirmations: 2,
            retryCount: 0,
            timeout: Date.now() + 120000
          }
        },
        {
          type: 'wait',
          duration: 2000
        },
        {
          type: 'updateTransaction',
          data: {
            id: 'normal_001',
            hash: '0x1111111111111111',
            fromChain: 'polkadot',
            toChain: 'ethereum',
            status: TransactionState.CONFIRMING,
            amount: '50',
            asset: 'DOT',
            sender: '5Gv8YYKQGyqS8VFiGJW8L3R7F3V5K9M2N4P6Q8R2S5T7U9W',
            recipient: '0x742d35Cc6634C0532925a3b8D4B8DC2a8D8F9E1A',
            timestamp: Date.now(),
            confirmations: 1,
            requiredConfirmations: 2,
            retryCount: 0,
            timeout: Date.now() + 120000
          }
        },
        {
          type: 'wait',
          duration: 2000
        },
        {
          type: 'updateTransaction',
          data: {
            id: 'normal_001',
            hash: '0x1111111111111111',
            fromChain: 'polkadot',
            toChain: 'ethereum',
            status: TransactionState.COMPLETED,
            amount: '50',
            asset: 'DOT',
            sender: '5Gv8YYKQGyqS8VFiGJW8L3R7F3V5K9M2N4P6Q8R2S5T7U9W',
            recipient: '0x742d35Cc6634C0532925a3b8D4B8DC2a8D8F9E1A',
            timestamp: Date.now(),
            confirmations: 2,
            requiredConfirmations: 2,
            retryCount: 0,
            timeout: Date.now() + 120000
          }
        }
      ]
    },
    {
      name: '失败交易处理',
      actions: [
        {
          type: 'addTransaction',
          data: {
            id: 'failed_001',
            hash: '0x2222222222222222',
            fromChain: 'ethereum',
            toChain: 'polkadot',
            status: TransactionState.PENDING,
            amount: '1.5',
            asset: 'ETH',
            sender: '0x742d35Cc6634C0532925a3b8D4B8DC2a8D8F9E1A',
            recipient: '5HqK9M7N4P6Q8R2S5T7U9W3X5Y7Z9B1D3F5G7H9J0K2L4',
            timestamp: Date.now(),
            confirmations: 0,
            requiredConfirmations: 12,
            retryCount: 0,
            timeout: Date.now() + 60000
          }
        },
        {
          type: 'wait',
          duration: 1000
        },
        {
          type: 'updateTransaction',
          data: {
            id: 'failed_001',
            hash: '0x2222222222222222',
            fromChain: 'ethereum',
            toChain: 'polkadot',
            status: TransactionState.FAILED,
            amount: '1.5',
            asset: 'ETH',
            sender: '0x742d35Cc6634C0532925a3b8D4B8DC2a8D8F9E1A',
            recipient: '5HqK9M7N4P6Q8R2S5T7U9W3X5Y7Z9B1D3F5G7H9J0K2L4',
            timestamp: Date.now(),
            confirmations: 0,
            requiredConfirmations: 12,
            retryCount: 0,
            error: 'Insufficient gas',
            timeout: Date.now() + 60000
          }
        }
      ]
    },
    {
      name: '超时交易处理',
      actions: [
        {
          type: 'addTransaction',
          data: {
            id: 'timeout_001',
            hash: '0x3333333333333333',
            fromChain: 'polkadot',
            toChain: 'ethereum',
            status: TransactionState.CONFIRMING,
            amount: '25',
            asset: 'DOT',
            sender: '5Gv8YYKQGyqS8VFiGJW8L3R7F3V5K9M2N4P6Q8R2S5T7U9W',
            recipient: '0x742d35Cc6634C0532925a3b8D4B8DC2a8D8F9E1A',
            timestamp: Date.now(),
            confirmations: 1,
            requiredConfirmations: 2,
            retryCount: 1,
            lastRetryTime: Date.now() - 30000,
            timeout: Date.now() + 30000 // 很短的超时时间
          }
        }
      ]
    }
  ];
}

/**
 * 性能测试示例
 */
async function performanceExample() {
  console.log('\\n=== 性能测试示例 ===');
  
  try {
    const system = new CrossChainMonitoringSystem();
    await system.start();
    
    console.log('✓ 性能测试系统已启动');
    
    // 批量添加交易
    const batchSize = 100;
    console.log(`\\n--- 批量添加 ${batchSize} 个交易 ---`);
    
    const startTime = Date.now();
    
    for (let i = 0; i < batchSize; i++) {
      const transaction: TransactionStatus = {
        id: `perf_${i.toString().padStart(3, '0')}`,
        hash: `0x${Math.random().toString(16).substr(2, 16)}`,
        fromChain: i % 2 === 0 ? 'polkadot' : 'ethereum',
        toChain: i % 2 === 0 ? 'ethereum' : 'polkadot',
        status: TransactionState.PENDING,
        amount: (Math.random() * 100).toFixed(3),
        asset: i % 2 === 0 ? 'DOT' : 'ETH',
        sender: `0x${Math.random().toString(16).substr(2, 40)}`,
        recipient: `0x${Math.random().toString(16).substr(2, 40)}`,
        timestamp: Date.now(),
        confirmations: 0,
        requiredConfirmations: i % 2 === 0 ? 2 : 12,
        retryCount: 0,
        timeout: Date.now() + 300000
      };
      
      system.addTransaction(transaction);
      
      if ((i + 1) % 20 === 0) {
        console.log(`✓ 已添加 ${i + 1} 个交易`);
      }
    }
    
    const addTime = Date.now() - startTime;
    console.log(`✓ 批量添加完成，耗时: ${addTime}ms`);
    console.log(`✓ 平均添加速度: ${(batchSize / addTime * 1000).toFixed(2)} 交易/秒`);
    
    // 批量更新交易状态
    console.log('\\n--- 批量更新交易状态 ---');
    const updateStartTime = Date.now();
    
    for (let i = 0; i < batchSize; i++) {
      const updatedTransaction: TransactionStatus = {
        id: `perf_${i.toString().padStart(3, '0')}`,
        hash: `0x${Math.random().toString(16).substr(2, 16)}`,
        fromChain: i % 2 === 0 ? 'polkadot' : 'ethereum',
        toChain: i % 2 === 0 ? 'ethereum' : 'polkadot',
        status: i % 3 === 0 ? TransactionState.COMPLETED : 
                i % 3 === 1 ? TransactionState.CONFIRMING : TransactionState.PENDING,
        amount: (Math.random() * 100).toFixed(3),
        asset: i % 2 === 0 ? 'DOT' : 'ETH',
        sender: `0x${Math.random().toString(16).substr(2, 40)}`,
        recipient: `0x${Math.random().toString(16).substr(2, 40)}`,
        timestamp: Date.now(),
        confirmations: Math.floor(Math.random() * 3),
        requiredConfirmations: i % 2 === 0 ? 2 : 12,
        retryCount: Math.floor(Math.random() * 2),
        timeout: Date.now() + 300000
      };
      
      system.updateTransaction(updatedTransaction);
      
      if ((i + 1) % 20 === 0) {
        console.log(`✓ 已更新 ${i + 1} 个交易`);
      }
    }
    
    const updateTime = Date.now() - updateStartTime;
    console.log(`✓ 批量更新完成，耗时: ${updateTime}ms`);
    console.log(`✓ 平均更新速度: ${(batchSize / updateTime * 1000).toFixed(2)} 交易/秒`);
    
    // 显示性能指标
    setTimeout(() => {
      console.log('\\n--- 性能指标 ---');
      const metrics = system.getMetrics();
      console.log('交易统计:', metrics.transactions);
      
      const status = system.getSystemStatus();
      console.log('系统性能:', {
        uptime: Math.floor(status.uptime),
        memoryUsage: process.memoryUsage(),
        transactionCount: status.statistics.transactions.totalTransactions
      });
    }, 5000);
    
    // 清理
    setTimeout(async () => {
      console.log('\\n--- 清理性能测试 ---');
      await system.stop();
      system.cleanup();
      console.log('✓ 性能测试清理完成');
    }, 15000);
    
  } catch (error) {
    console.error('性能测试失败:', error);
  }
}

/**
 * 主函数
 */
async function main() {
  console.log('🚀 跨链交易监控系统示例\\n');
  
  try {
    // 运行简单示例
    await simpleExample();
    
    // 等待一段时间再运行下一个示例
    await new Promise(resolve => setTimeout(resolve, 35000));
    
    // 运行完整功能示例
    await fullFeatureExample();
    
    // 等待一段时间再运行性能测试
    await new Promise(resolve => setTimeout(resolve, 35000));
    
    // 运行性能测试
    await performanceExample();
    
    console.log('\\n🎉 所有示例运行完成！');
    
  } catch (error) {
    console.error('示例运行失败:', error);
  }
}

// 如果直接运行此文件，则执行示例
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export {
  simpleExample,
  fullFeatureExample,
  performanceExample,
  createTestScenarios
};
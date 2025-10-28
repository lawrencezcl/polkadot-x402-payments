/**
 * 路由系统使用示例
 */
import { CrossChainRoutingSystem } from '../index';
import { testnetConfig } from '../config';

async function basicRoutingExample() {
  console.log('=== 基本路由示例 ===');
  
  const routingSystem = new CrossChainRoutingSystem();
  
  try {
    // 启动系统
    await routingSystem.start();
    console.log('✅ 路由系统已启动');
    
    // 执行路由请求
    const result = await routingSystem.routeMessage(
      'polkadot-testnet',
      'sepolia',
      'transfer',
      {
        amount: '1000000000000000000', // 1 ETH
        to: '0x1234567890123456789012345678901234567890'
      },
      {
        priority: 'high',
        maxCost: 0.01,
        maxLatency: 30000
      }
    );
    
    if (result.success) {
      console.log('✅ 路由请求成功:');
      console.log(`   路径ID: ${result.route.id}`);
      console.log(`   预估成本: ${result.estimatedCost} ETH`);
      console.log(`   预估时间: ${result.estimatedTime}ms`);
      console.log(`   置信度: ${result.confidence}`);
    } else {
      console.log('❌ 路由请求失败:', result.message);
    }
    
  } catch (error) {
    console.error('❌ 示例执行失败:', error);
  } finally {
    await routingSystem.stop();
  }
}

async function batchRoutingExample() {
  console.log('\n=== 批量路由示例 ===');
  
  const routingSystem = new CrossChainRoutingSystem();
  
  try {
    await routingSystem.start();
    
    // 批量创建路由请求
    const requests = [
      {
        source: 'polkadot-testnet',
        destination: 'sepolia',
        type: 'transfer' as const,
        priority: 'normal' as const
      },
      {
        source: 'sepolia',
        destination: 'arbitrum-sepolia',
        type: 'contract-call' as const,
        priority: 'high' as const
      },
      {
        source: 'arbitrum-sepolia',
        destination: 'optimism-sepolia',
        type: 'state-sync' as const,
        priority: 'urgent' as const
      }
    ];
    
    const results = await Promise.allSettled(
      requests.map(request => 
        routingSystem.routeMessage(
          request.source,
          request.destination,
          request.type,
          {},
          { priority: request.priority }
        )
      )
    );
    
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        console.log(`✅ 请求 ${index + 1}:`, result.value.success ? '成功' : '失败');
      } else {
        console.log(`❌ 请求 ${index + 1}:`, result.reason);
      }
    });
    
  } catch (error) {
    console.error('❌ 批量路由示例失败:', error);
  } finally {
    await routingSystem.stop();
  }
}

async function performanceMonitoringExample() {
  console.log('\n=== 性能监控示例 ===');
  
  const routingSystem = new CrossChainRoutingSystem();
  
  try {
    await routingSystem.start();
    
    // 执行多次路由请求以生成性能数据
    for (let i = 0; i < 10; i++) {
      await routingSystem.routeMessage(
        'polkadot-testnet',
        'sepolia',
        'transfer',
        { test: true },
        { priority: 'normal' }
      );
      
      // 等待一段时间
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    // 获取性能统计
    const stats = routingSystem.getStatus();
    console.log('📊 系统状态:', stats);
    
  } catch (error) {
    console.error('❌ 性能监控示例失败:', error);
  } finally {
    await routingSystem.stop();
  }
}

async function failoverExample() {
  console.log('\n=== 故障转移示例 ===');
  
  const routingSystem = new CrossChainRoutingSystem();
  
  try {
    await routingSystem.start();
    
    console.log('🔍 检查当前故障转移状态...');
    
    // 这里可以添加检查故障转移状态的逻辑
    // 实际使用中需要通过API获取状态
    
    console.log('⚡ 模拟手动触发故障转移...');
    // 实际使用中需要通过API触发
    // await fetch('/api/v1/failover/trigger', { method: 'POST' });
    
    console.log('⏱️  等待故障转移处理...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    console.log('🔄 模拟手动恢复...');
    // 实际使用中需要通过API恢复
    // await fetch('/api/v1/failover/recover', { method: 'POST' });
    
  } catch (error) {
    console.error('❌ 故障转移示例失败:', error);
  } finally {
    await routingSystem.stop();
  }
}

async function configurationExample() {
  console.log('\n=== 配置示例 ===');
  
  const routingSystem = new CrossChainRoutingSystem();
  
  try {
    await routingSystem.start();
    
    // 显示当前配置
    console.log('📋 当前系统配置:');
    console.log('支持的测试网:', Object.keys(testnetConfig.chains));
    console.log('路由节点数量:', testnetConfig.routeNodes.length);
    
    // 显示节点信息
    console.log('\n🔗 路由节点详情:');
    testnetConfig.routeNodes.forEach(node => {
      console.log(`   ${node.id}:`);
      console.log(`     类型: ${node.type}`);
      console.log(`     链: ${node.chainId}`);
      console.log(`     状态: ${node.status}`);
      console.log(`     健康度: ${node.health}%`);
      console.log(`     延迟: ${node.latency}ms`);
    });
    
  } catch (error) {
    console.error('❌ 配置示例失败:', error);
  } finally {
    await routingSystem.stop();
  }
}

// 运行所有示例
async function runAllExamples() {
  console.log('🚀 开始运行跨链路由系统示例\n');
  
  try {
    await configurationExample();
    await basicRoutingExample();
    await batchRoutingExample();
    await performanceMonitoringExample();
    await failoverExample();
    
    console.log('\n✅ 所有示例运行完成');
    
  } catch (error) {
    console.error('\n❌ 示例运行失败:', error);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  runAllExamples().catch(console.error);
}

export {
  basicRoutingExample,
  batchRoutingExample,
  performanceMonitoringExample,
  failoverExample,
  configurationExample,
  runAllExamples
};
/**
 * 跨链资产转移使用示例
 */

import { JsonRpcProvider, Wallet } from 'ethers';
import { 
  CrossChainAssetsManager, 
  AssetInfo, 
  X402Payment,
  TransferStatus 
} from './index';

// 示例配置
const CONFIG = {
  // 以太坊主网配置
  ETHEREUM_RPC: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
  
  // 私钥（仅用于示例，请勿在生产环境使用）
  PRIVATE_KEY: 'your_private_key_here',
  
  // 资产配置
  ASSETS: {
    ETH: {
      symbol: 'ETH',
      decimals: 18,
      chainId: 1,
      minAmount: '0.001',
      maxAmount: '1000'
    },
    USDC: {
      symbol: 'USDC',
      decimals: 6,
      contractAddress: '0xA0b86a33E6441e6C31EdaE3Fe9BFD8d0e71b2D5f',
      chainId: 1,
      minAmount: '10',
      maxAmount: '100000'
    }
  }
};

async function main() {
  try {
    // 1. 初始化提供者和签名者
    const provider = new JsonRpcProvider(CONFIG.ETHEREUM_RPC);
    const signer = new Wallet(CONFIG.PRIVATE_KEY, provider);

    // 2. 初始化跨链资产转移管理器
    const manager = new CrossChainAssetsManager({
      provider,
      signer,
      options: {
        autoRecovery: true,
        monitoringEnabled: true,
        validationStrict: true
      }
    });

    console.log('跨链资产转移系统已初始化');

    // 3. 准备转移参数
    const transferRequest = {
      fromChain: 1, // 以太坊主网
      toChain: 137, // Polygon
      asset: CONFIG.ASSETS.ETH,
      amount: '0.1',
      sender: await signer.getAddress(),
      recipient: '0x1234567890123456789012345678901234567890',
      privateKey: CONFIG.PRIVATE_KEY,
      x402Payment: {
        paymentId: 'x402_' + Date.now(),
        amount: '0.1',
        currency: 'ETH',
        chainId: 1,
        contractAddress: '0x0000000000000000000000000000000000000000',
        timestamp: Date.now(),
        expiresAt: Date.now() + 15 * 60 * 1000 // 15分钟
      } as X402Payment
    };

    // 4. 启动跨链资产转移
    console.log('正在启动跨链资产转移...');
    const transferResult = await manager.initiateTransfer(transferRequest);

    if (transferResult.success) {
      console.log('✅ 转移已启动成功');
      console.log('转移ID:', transferResult.transferId);
      console.log('交易哈希:', transferResult.txHash);
      console.log('预计完成时间:', transferResult.estimatedTime, 'ms');

      // 5. 监控转移状态
      await monitorTransfer(manager, transferResult.transferId!);

      // 6. 完成转移（解锁）
      await completeTransfer(manager, transferResult.transferId!);

    } else {
      console.error('❌ 转移启动失败:', transferResult.error);
    }

    // 7. 显示系统指标
    await showMetrics(manager);

    // 8. 显示告警
    await showAlerts(manager);

    // 9. 搜索转移记录
    await searchTransfers(manager);

    // 10. 清理资源
    await manager.shutdown();
    console.log('系统已关闭');

  } catch (error) {
    console.error('示例执行失败:', error);
  }
}

/**
 * 监控转移状态
 */
async function monitorTransfer(manager: CrossChainAssetsManager, transferId: string) {
  console.log(`\n🔍 开始监控转移状态: ${transferId}`);

  let attempts = 0;
  const maxAttempts = 30; // 最多监控5分钟

  while (attempts < maxAttempts) {
    const transfer = manager.getTransferStatus(transferId);
    
    if (transfer) {
      console.log(`状态: ${transfer.status} (${attempts + 1}/${maxAttempts})`);
      
      if (transfer.status === TransferStatus.COMPLETED) {
        console.log('✅ 转移已完成');
        break;
      } else if (transfer.status === TransferStatus.FAILED) {
        console.log('❌ 转移失败');
        break;
      }
    }

    await new Promise(resolve => setTimeout(resolve, 10000)); // 等待10秒
    attempts++;
  }

  if (attempts >= maxAttempts) {
    console.log('⏰ 监控超时');
  }
}

/**
 * 完成转移
 */
async function completeTransfer(manager: CrossChainAssetsManager, transferId: string) {
  console.log(`\n🔓 尝试完成转移: ${transferId}`);

  // 模拟证明和签名（在实际应用中，这些应该从区块链或预言机获取）
  const mockProof = [
    '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
    '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890'
  ];
  
  const mockSignature = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef12';

  const completeResult = await manager.completeTransfer({
    transferId,
    amount: '0.1',
    recipient: '0x1234567890123456789012345678901234567890',
    proof: mockProof,
    signature: mockSignature
  });

  if (completeResult.success) {
    console.log('✅ 转移完成成功');
  } else {
    console.error('❌ 转移完成失败:', completeResult.error);
  }
}

/**
 * 显示系统指标
 */
async function showMetrics(manager: CrossChainAssetsManager) {
  console.log('\n📊 系统指标:');
  
  const metrics = manager.getMetrics();
  
  console.log('跟踪器指标:', {
    总转移数: metrics.tracker.totalTransfers,
    成功转移: metrics.tracker.successfulTransfers,
    失败转移: metrics.tracker.failedTransfers,
    待处理转移: metrics.tracker.pendingTransfers,
    平均时间: metrics.tracker.averageTime
  });

  console.log('恢复统计:', {
    总恢复数: metrics.recovery.totalRecoveries,
    成功恢复: metrics.recovery.successfulRecoveries,
    失败恢复: metrics.recovery.failedRecoveries,
    恢复率: (metrics.recovery.recoveryRate * 100).toFixed(2) + '%'
  });

  console.log('系统健康:', {
    状态: metrics.system.status,
    CPU使用率: metrics.system.metrics.cpuUsage.toFixed(1) + '%',
    内存使用率: metrics.system.metrics.memoryUsage.toFixed(1) + '%'
  });
}

/**
 * 显示告警
 */
async function showAlerts(manager: CrossChainAssetsManager) {
  console.log('\n🚨 当前告警:');
  
  const alerts = manager.getAlerts();
  
  if (alerts.length === 0) {
    console.log('暂无未解决的告警');
  } else {
    alerts.forEach(alert => {
      console.log(`- [${alert.severity}] ${alert.title}: ${alert.message}`);
    });
  }
}

/**
 * 搜索转移记录
 */
async function searchTransfers(manager: CrossChainAssetsManager) {
  console.log('\n🔍 搜索转移记录:');
  
  const transfers = manager.searchTransfers({
    // 可以根据不同条件搜索
    status: TransferStatus.COMPLETED
  });
  
  console.log(`找到 ${transfers.length} 条已完成的转移记录`);
  
  transfers.forEach(transfer => {
    console.log(`- ${transfer.id}: ${transfer.asset.symbol} ${transfer.amount} (${transfer.fromChain} -> ${transfer.toChain})`);
  });
}

/**
 * 批量转移示例
 */
async function batchTransferExample() {
  console.log('\n📦 批量转移示例:');
  
  const provider = new JsonRpcProvider(CONFIG.ETHEREUM_RPC);
  const signer = new Wallet(CONFIG.PRIVATE_KEY, provider);
  
  const manager = new CrossChainAssetsManager({
    provider,
    signer,
    options: {
      autoRecovery: true,
      monitoringEnabled: true
    }
  });

  // 准备多个转移请求
  const batchRequests = [
    {
      fromChain: 1,
      toChain: 137,
      asset: CONFIG.ASSETS.ETH,
      amount: '0.01',
      sender: await signer.getAddress(),
      recipient: '0x1234567890123456789012345678901234567890',
      privateKey: CONFIG.PRIVATE_KEY
    },
    {
      fromChain: 1,
      toChain: 42161,
      asset: CONFIG.ASSETS.USDC,
      amount: '100',
      sender: await signer.getAddress(),
      recipient: '0x1234567890123456789012345678901234567890',
      privateKey: CONFIG.PRIVATE_KEY
    }
  ];

  // 依次执行转移
  const results = [];
  for (const request of batchRequests) {
    try {
      const result = await manager.initiateTransfer(request);
      results.push(result);
      
      // 添加延迟避免交易冲突
      await new Promise(resolve => setTimeout(resolve, 5000));
    } catch (error) {
      console.error('批量转移中的单个转移失败:', error);
      results.push({ success: false, error: error instanceof Error ? error.message : '未知错误' });
    }
  }

  console.log(`批量转移完成: ${results.filter(r => r.success).length}/${results.length} 成功`);

  await manager.shutdown();
}

/**
 * 恢复示例
 */
async function recoveryExample() {
  console.log('\n🔧 恢复功能示例:');
  
  const provider = new JsonRpcProvider(CONFIG.ETHEREUM_RPC);
  const signer = new Wallet(CONFIG.PRIVATE_KEY, provider);
  
  const manager = new CrossChainAssetsManager({
    provider,
    signer,
    options: {
      autoRecovery: true,
      monitoringEnabled: true
    }
  });

  // 模拟一个失败的转移
  const transferId = 'failed_transfer_' + Date.now();
  
  // 手动触发恢复
  try {
    await manager.triggerRecovery(transferId);
    console.log(`✅ 已触发恢复: ${transferId}`);
  } catch (error) {
    console.error('❌ 恢复触发失败:', error);
  }

  // 检查恢复状态
  const recovery = manager.getRecovery(transferId);
  if (recovery) {
    console.log('恢复任务状态:', recovery.status);
  }

  await manager.shutdown();
}

// 如果直接运行此文件，则执行主函数
if (require.main === module) {
  main().catch(console.error);
}

// 导出示例函数
export {
  main,
  batchTransferExample,
  recoveryExample,
  monitorTransfer,
  completeTransfer,
  showMetrics,
  showAlerts,
  searchTransfers
};
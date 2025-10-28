/**
 * 测试数据生成器
 */

import { TESTNET_ASSETS, CROSS_CHAIN_ROUTES } from '../config/networks';
import { CrossChainTransfer, TransferStatus, AssetInfo } from '../../types';

export class TestDataGenerator {
  private transferCounter = 0;

  /**
   * 生成随机转移数据
   */
  generateRandomTransfer(): CrossChainTransfer {
    const assets = Object.values(TESTNET_ASSETS);
    const routes = CROSS_CHAIN_ROUTES;
    
    const asset = assets[Math.floor(Math.random() * assets.length)];
    const route = routes[Math.floor(Math.random() * routes.length)];
    
    const amount = this.generateRandomAmount(asset);
    const sender = this.generateRandomAddress(asset.chainId);
    const recipient = this.generateRandomAddress(route.toChain);
    
    return {
      id: `test-transfer-${++this.transferCounter}`,
      fromChain: route.fromChain,
      toChain: route.toChain,
      asset,
      amount,
      sender,
      recipient,
      timestamp: Date.now(),
      status: TransferStatus.PENDING,
      txHash: this.generateRandomTxHash(),
      metadata: {
        fee: this.calculateRandomFee(amount),
        gasUsed: Math.floor(Math.random() * 100000) + 21000,
        blockNumber: Math.floor(Math.random() * 1000000) + 1000000
      }
    };
  }

  /**
   * 生成批量转移数据
   */
  generateBatchTransfers(count: number): CrossChainTransfer[] {
    const transfers: CrossChainTransfer[] = [];
    
    for (let i = 0; i < count; i++) {
      transfers.push(this.generateRandomTransfer());
    }
    
    return transfers;
  }

  /**
   * 生成特定资产的转移数据
   */
  generateTransfersForAsset(assetSymbol: string, count: number): CrossChainTransfer[] {
    const transfers: CrossChainTransfer[] = [];
    const asset = TESTNET_ASSETS[assetSymbol];
    
    if (!asset) {
      throw new Error(`Asset not found: ${assetSymbol}`);
    }

    for (let i = 0; i < count; i++) {
      const route = CROSS_CHAIN_ROUTES.find(r => 
        r.supportedAssets.includes(assetSymbol)
      );
      
      if (!route) continue;

      transfers.push({
        id: `test-${assetSymbol.toLowerCase()}-${++this.transferCounter}`,
        fromChain: route.fromChain,
        toChain: route.toChain,
        asset,
        amount: this.generateRandomAmount(asset),
        sender: this.generateRandomAddress(route.fromChain),
        recipient: this.generateRandomAddress(route.toChain),
        timestamp: Date.now() - Math.floor(Math.random() * 3600000), // 随机过去1小时内
        status: this.getRandomStatus(),
        txHash: this.generateRandomTxHash(),
        metadata: {
          fee: this.calculateRandomFee(this.generateRandomAmount(asset)),
          gasUsed: Math.floor(Math.random() * 100000) + 21000,
          blockNumber: Math.floor(Math.random() * 1000000) + 1000000
        }
      });
    }

    return transfers;
  }

  /**
   * 生成压力测试数据
   */
  generateStressTestData(duration: number = 60000, rate: number = 10): CrossChainTransfer[] {
    const transfers: CrossChainTransfer[] = [];
    const startTime = Date.now();
    const endTime = startTime + duration;
    const interval = 1000 / rate; // 每秒转移数

    let currentTime = startTime;
    while (currentTime < endTime) {
      transfers.push({
        ...this.generateRandomTransfer(),
        timestamp: currentTime
      });
      
      currentTime += interval;
    }

    return transfers;
  }

  /**
   * 生成性能测试数据
   */
  generatePerformanceTestData(concurrent: number = 50): CrossChainTransfer[] {
    const transfers: CrossChainTransfer[] = [];
    const baseTime = Date.now();

    for (let i = 0; i < concurrent; i++) {
      const transfer = this.generateRandomTransfer();
      transfer.timestamp = baseTime + (i * 100); // 100ms间隔
      transfers.push(transfer);
    }

    return transfers;
  }

  /**
   * 生成边界测试数据
   */
  generateEdgeCaseData(): CrossChainTransfer[] {
    const edgeCases: CrossChainTransfer[] = [];
    const assets = Object.values(TESTNET_ASSETS);

    // 最小金额转移
    for (const asset of assets) {
      edgeCases.push({
        id: `edge-min-${asset.symbol}`,
        fromChain: 0,
        toChain: 1,
        asset,
        amount: asset.minAmount,
        sender: this.generateRandomAddress(0),
        recipient: this.generateRandomAddress(1),
        timestamp: Date.now(),
        status: TransferStatus.PENDING,
        metadata: { edgeCase: 'minimum_amount' }
      });
    }

    // 最大金额转移
    for (const asset of assets) {
      edgeCases.push({
        id: `edge-max-${asset.symbol}`,
        fromChain: 0,
        toChain: 1,
        asset,
        amount: asset.maxAmount,
        sender: this.generateRandomAddress(0),
        recipient: this.generateRandomAddress(1),
        timestamp: Date.now(),
        status: TransferStatus.PENDING,
        metadata: { edgeCase: 'maximum_amount' }
      });
    }

    // 无效金额转移
    for (const asset of assets) {
      edgeCases.push({
        id: `edge-invalid-${asset.symbol}`,
        fromChain: 0,
        toChain: 1,
        asset,
        amount: '0', // 无效金额
        sender: this.generateRandomAddress(0),
        recipient: this.generateRandomAddress(1),
        timestamp: Date.now(),
        status: TransferStatus.FAILED,
        metadata: { edgeCase: 'invalid_amount' }
      });
    }

    return edgeCases;
  }

  /**
   * 生成失败场景数据
   */
  generateFailureScenarios(): CrossChainTransfer[] {
    const failures: CrossChainTransfer[] = [];
    const assets = Object.values(TESTNET_ASSETS);

    // 网络错误场景
    for (let i = 0; i < 5; i++) {
      const asset = assets[i % assets.length];
      failures.push({
        id: `failure-network-${i}`,
        fromChain: 0,
        toChain: 1,
        asset,
        amount: this.generateRandomAmount(asset),
        sender: this.generateRandomAddress(0),
        recipient: this.generateRandomAddress(1),
        timestamp: Date.now() - 300000, // 5分钟前
        status: TransferStatus.FAILED,
        metadata: { 
          failureType: 'network_error',
          errorMessage: 'Connection timeout'
        }
      });
    }

    // 超时场景
    for (let i = 0; i < 3; i++) {
      const asset = assets[i % assets.length];
      failures.push({
        id: `failure-timeout-${i}`,
        fromChain: 0,
        toChain: 1,
        asset,
        amount: this.generateRandomAmount(asset),
        sender: this.generateRandomAddress(0),
        recipient: this.generateRandomAddress(1),
        timestamp: Date.now() - 7200000, // 2小时前
        status: TransferStatus.TIMEOUT,
        metadata: { 
          failureType: 'timeout',
          errorMessage: 'Transfer timeout after 2 hours'
        }
      });
    }

    // 签名验证失败
    for (let i = 0; i < 2; i++) {
      const asset = assets[i % assets.length];
      failures.push({
        id: `failure-signature-${i}`,
        fromChain: 0,
        toChain: 1,
        asset,
        amount: this.generateRandomAmount(asset),
        sender: this.generateRandomAddress(0),
        recipient: this.generateRandomAddress(1),
        timestamp: Date.now() - 1800000, // 30分钟前
        status: TransferStatus.FAILED,
        metadata: { 
          failureType: 'invalid_signature',
          errorMessage: 'Signature verification failed'
        }
      });
    }

    return failures;
  }

  // 私有辅助方法
  private generateRandomAmount(asset: AssetInfo): string {
    const min = BigInt(asset.minAmount);
    const max = BigInt(asset.maxAmount);
    const range = max - min;
    const random = BigInt(Math.floor(Math.random() * Number(range)));
    return (min + random).toString();
  }

  private generateRandomAddress(chainId: number): string {
    if (chainId === 0 || chainId === 1) {
      // Polkadot地址格式
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      let address = '5';
      for (let i = 0; i < 46; i++) {
        address += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return address;
    } else {
      // Ethereum地址格式
      const chars = '0123456789abcdef';
      let address = '0x';
      for (let i = 0; i < 40; i++) {
        address += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return address;
    }
  }

  private generateRandomTxHash(): string {
    const chars = '0123456789abcdef';
    let hash = '0x';
    for (let i = 0; i < 64; i++) {
      hash += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return hash;
  }

  private calculateRandomFee(amount: string): string {
    const amountNum = parseFloat(amount);
    const feeRate = 0.001 + (Math.random() * 0.002); // 0.1% - 0.3%
    return (amountNum * feeRate).toString();
  }

  private getRandomStatus(): TransferStatus {
    const statuses = [
      TransferStatus.PENDING,
      TransferStatus.LOCKED,
      TransferStatus.VERIFIED,
      TransferStatus.BRIDGING,
      TransferStatus.UNLOCKED,
      TransferStatus.COMPLETED,
      TransferStatus.FAILED
    ];
    
    // 加权随机选择，成功的状态概率更高
    const weights = [0.1, 0.1, 0.1, 0.1, 0.1, 0.4, 0.1];
    const random = Math.random();
    let cumulative = 0;
    
    for (let i = 0; i < statuses.length; i++) {
      cumulative += weights[i];
      if (random < cumulative) {
        return statuses[i];
      }
    }
    
    return TransferStatus.COMPLETED;
  }
}
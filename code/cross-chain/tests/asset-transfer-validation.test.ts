/**
 * 资产转移和验证测试
 * 测试跨链资产转移的完整流程和验证机制
 */

import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { AssetTransfer } from '../protocol/asset-transfer';
import { TransferValidator } from '../security/transfer-validator';
import { AssetRegistry } from '../core/asset-registry';
import { BalanceTracker } from '../monitoring/balance-tracker';
import { ProofGenerator } from '../security/proof-generator';
import { MerkleTree } from '../security/merkle-tree';

describe('资产转移和验证', () => {
  let assetTransfer: AssetTransfer;
  let transferValidator: TransferValidator;
  let assetRegistry: AssetRegistry;
  let balanceTracker: BalanceTracker;
  let proofGenerator: ProofGenerator;
  let merkleTree: MerkleTree;

  beforeEach(() => {
    // 初始化资产转移服务
    assetTransfer = new AssetTransfer({
      supportedAssets: ['DOT', 'ETH', 'wDOT', 'USDC', 'USDT'],
      minAmounts: {
        DOT: '0.1',
        ETH: '0.001',
        wDOT: '0.1',
        USDC: '1',
        USDT: '1'
      },
      maxAmounts: {
        DOT: '1000000',
        ETH: '100000',
        wDOT: '1000000',
        USDC: '10000000',
        USDT: '10000000'
      },
      feeRates: {
        DOT: '0.001',
        ETH: '0.002',
        wDOT: '0.001',
        USDC: '0.0005',
        USDT: '0.0005'
      }
    });

    // 初始化转移验证器
    transferValidator = new TransferValidator({
      requireConfirmation: true,
      minConfirmations: 3,
      maxConfirmations: 100,
      validationTimeout: 300000,
      enableRealTimeValidation: true
    });

    // 初始化资产注册表
    assetRegistry = new AssetRegistry({
      assets: {
        DOT: {
          symbol: 'DOT',
          name: 'Polkadot',
          decimals: 10,
          chainId: 'polkadot',
          contractAddress: null,
          isNative: true,
          metadata: {
            coingeckoId: 'polkadot',
            website: 'https://polkadot.network'
          }
        },
        ETH: {
          symbol: 'ETH',
          name: 'Ethereum',
          decimals: 18,
          chainId: 'ethereum',
          contractAddress: null,
          isNative: true,
          metadata: {
            coingeckoId: 'ethereum',
            website: 'https://ethereum.org'
          }
        },
        wDOT: {
          symbol: 'wDOT',
          name: 'Wrapped DOT',
          decimals: 18,
          chainId: 'ethereum',
          contractAddress: '0xe2d12bf89a4c4c9a9e5e4c8b7d3f2e1f9a8b7c6d',
          isNative: false,
          metadata: {
            underlyingAsset: 'DOT',
            bridgeAddress: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a'
          }
        }
      }
    });

    // 初始化余额跟踪器
    balanceTracker = new BalanceTracker({
      updateInterval: 5000,
      maxCacheSize: 10000,
      enableRealTimeUpdates: true
    });

    // 初始化证明生成器
    proofGenerator = new ProofGenerator({
      algorithm: 'bls12-381',
      hashFunction: 'keccak256',
      enableBatchProofs: true,
      maxBatchSize: 100
    });

    // 初始化默克尔树
    merkleTree = new MerkleTree({
      hashFunction: 'keccak256',
      enableCompression: true
    });
  });

  afterEach(async () => {
    if (assetTransfer) {
      await assetTransfer.cleanup();
    }
    if (transferValidator) {
      await transferValidator.cleanup();
    }
    if (assetRegistry) {
      await assetRegistry.cleanup();
    }
    if (balanceTracker) {
      await balanceTracker.cleanup();
    }
    if (proofGenerator) {
      await proofGenerator.cleanup();
    }
    if (merkleTree) {
      await merkleTree.cleanup();
    }
  });

  describe('资产转移核心功能', () => {
    test('应该初始化资产转移服务', () => {
      expect(assetTransfer).toBeDefined();
      expect(assetTransfer.getSupportedAssets()).toContain('DOT');
      expect(assetTransfer.getSupportedAssets()).toContain('ETH');
    });

    test('应该验证资产转移参数', async () => {
      const transferRequest = {
        asset: 'DOT',
        amount: '100',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        memo: 'Test transfer'
      };

      const validation = await assetTransfer.validateTransferRequest(transferRequest);
      
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    test('应该拒绝无效的转移请求', async () => {
      const invalidRequest = {
        asset: 'INVALID_ASSET',
        amount: '-100',
        fromChain: 'invalid-chain',
        toChain: 'ethereum',
        sender: 'invalid_address',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a'
      };

      const validation = await assetTransfer.validateTransferRequest(invalidRequest);
      
      expect(validation.isValid).toBe(false);
      expect(validation.errors.length).toBeGreaterThan(0);
    });

    test('应该计算转移费用', async () => {
      const transferRequest = {
        asset: 'DOT',
        amount: '1000',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a'
      };

      const fee = await assetTransfer.calculateTransferFee(transferRequest);
      
      expect(fee).toHaveProperty('asset');
      expect(fee).toHaveProperty('amount');
      expect(fee).toHaveProperty('rate');
      expect(fee.asset).toBe('DOT');
      expect(parseFloat(fee.amount)).toBeGreaterThan(0);
    });

    test('应该创建转移订单', async () => {
      const transferRequest = {
        asset: 'DOT',
        amount: '100',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a'
      };

      const transferOrder = await assetTransfer.createTransferOrder(transferRequest);
      
      expect(transferOrder).toHaveProperty('orderId');
      expect(transferOrder).toHaveProperty('status');
      expect(transferOrder).toHaveProperty('createdAt');
      expect(transferOrder.status).toBe('pending');
      expect(transferOrder.orderId).toMatch(/^order_\d+_[a-z0-9]+$/);
    });

    test('应该处理转移状态更新', async () => {
      const orderId = 'order_1234567890_abc123';
      
      await assetTransfer.updateTransferStatus(orderId, 'processing');
      const status = await assetTransfer.getTransferStatus(orderId);
      
      expect(status.status).toBe('processing');
      expect(status).toHaveProperty('updatedAt');
    });
  });

  describe('转移验证机制', () => {
    test('应该初始化转移验证器', () => {
      expect(transferValidator).toBeDefined();
      expect(transferValidator.getValidationConfig()).toBeDefined();
    });

    test('应该验证转移确认', async () => {
      const transferId = 'transfer_1234567890_abc123';
      const confirmations = 5;
      
      const validation = await transferValidator.validateConfirmations(
        transferId, 
        confirmations
      );
      
      expect(validation.isValid).toBe(true);
      expect(validation.confirmations).toBe(confirmations);
      expect(validation.requiredConfirmations).toBe(3);
    });

    test('应该拒绝确认数不足的转移', async () => {
      const transferId = 'transfer_1234567890_def456';
      const confirmations = 1;
      
      const validation = await transferValidator.validateConfirmations(
        transferId, 
        confirmations
      );
      
      expect(validation.isValid).toBe(false);
      expect(validation.reasons).toContain('确认数不足');
    });

    test('应该验证转移签名', async () => {
      const transferData = {
        asset: 'DOT',
        amount: '100',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        timestamp: Date.now()
      };

      const signature = '0x1234567890abcdef...'; // 模拟签名
      const isValid = await transferValidator.validateTransferSignature(
        transferData, 
        signature
      );
      
      expect(isValid).toBe(true);
    });

    test('应该检测双重支付', async () => {
      const transfer1 = {
        id: 'transfer_1',
        asset: 'DOT',
        amount: '100',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        blockNumber: 1000
      };

      const transfer2 = {
        id: 'transfer_2',
        asset: 'DOT',
        amount: '100',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        blockNumber: 1001
      };

      // 记录第一次转移
      await transferValidator.recordTransfer(transfer1);
      
      // 检查第二次转移是否为双重支付
      const isDoubleSpend = await transferValidator.isDoubleSpend(transfer2);
      expect(isDoubleSpend).toBe(false); // 不同区块，不是双重支付
    });

    test('应该验证实时转移状态', async () => {
      const transferId = 'transfer_1234567890_real_time';
      
      const status = await transferValidator.getRealTimeStatus(transferId);
      
      expect(status).toHaveProperty('transferId');
      expect(status).toHaveProperty('status');
      expect(status).toHaveProperty('confirmations');
      expect(status).toHaveProperty('blockNumber');
    });
  });

  describe('资产注册表管理', () => {
    test('应该初始化资产注册表', () => {
      expect(assetRegistry).toBeDefined();
      expect(assetRegistry.getAssetCount()).toBe(3);
    });

    test('应该获取资产信息', async () => {
      const assetInfo = await assetRegistry.getAssetInfo('DOT');
      
      expect(assetInfo).toBeDefined();
      expect(assetInfo.symbol).toBe('DOT');
      expect(assetInfo.name).toBe('Polkadot');
      expect(assetInfo.decimals).toBe(10);
      expect(assetInfo.isNative).toBe(true);
    });

    test('应该注册新资产', async () => {
      const newAsset = {
        symbol: 'BTC',
        name: 'Bitcoin',
        decimals: 8,
        chainId: 'bitcoin',
        contractAddress: null,
        isNative: true,
        metadata: {
          coingeckoId: 'bitcoin',
          website: 'https://bitcoin.org'
        }
      };

      await assetRegistry.registerAsset(newAsset);
      const assetInfo = await assetRegistry.getAssetInfo('BTC');
      
      expect(assetInfo).toBeDefined();
      expect(assetInfo.symbol).toBe('BTC');
      expect(assetRegistry.getAssetCount()).toBe(4);
    });

    test('应该验证资产支持', async () => {
      const isSupported = await assetRegistry.isAssetSupported('DOT');
      const isNotSupported = await assetRegistry.isAssetSupported('UNSUPPORTED');
      
      expect(isSupported).toBe(true);
      expect(isNotSupported).toBe(false);
    });

    test('应该获取链上资产列表', async () => {
      const ethAssets = await assetRegistry.getAssetsByChain('ethereum');
      const polkadotAssets = await assetRegistry.getAssetsByChain('polkadot');
      
      expect(Array.isArray(ethAssets)).toBe(true);
      expect(Array.isArray(polkadotAssets)).toBe(true);
      expect(ethAssets).toContain('ETH');
      expect(ethAssets).toContain('wDOT');
      expect(polkadotAssets).toContain('DOT');
    });
  });

  describe('余额跟踪', () => {
    test('应该初始化余额跟踪器', () => {
      expect(balanceTracker).toBeDefined();
      expect(balanceTracker.isRunning()).toBe(false);
    });

    test('应该跟踪地址余额', async () => {
      const address = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
      const asset = 'DOT';
      
      await balanceTracker.startTracking(address, asset);
      const balance = await balanceTracker.getBalance(address, asset);
      
      expect(balance).toBeDefined();
      expect(balance).toHaveProperty('address');
      expect(balance).toHaveProperty('asset');
      expect(balance).toHaveProperty('balance');
      expect(balance).toHaveProperty('lastUpdated');
    });

    test('应该检测余额变化', async () => {
      const address = '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a';
      const asset = 'ETH';
      
      // 启动跟踪
      await balanceTracker.startTracking(address, asset);
      
      // 模拟余额变化
      await balanceTracker.updateBalance(address, asset, '1000');
      const oldBalance = await balanceTracker.getBalance(address, asset);
      
      await balanceTracker.updateBalance(address, asset, '1500');
      const newBalance = await balanceTracker.getBalance(address, asset);
      
      expect(parseFloat(newBalance.balance)).toBeGreaterThan(parseFloat(oldBalance.balance));
    });

    test('应该处理余额告警', async () => {
      const address = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
      const asset = 'DOT';
      const threshold = '100';
      
      // 设置告警阈值
      await balanceTracker.setBalanceAlert(address, asset, threshold, 'low');
      
      // 更新余额到阈值以下
      await balanceTracker.updateBalance(address, asset, '50');
      
      const alerts = await balanceTracker.getActiveAlerts(address, asset);
      
      expect(alerts.length).toBeGreaterThan(0);
      expect(alerts[0].type).toBe('low');
      expect(alerts[0].threshold).toBe(threshold);
    });

    test('应该获取余额历史', async () => {
      const address = '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a';
      const asset = 'ETH';
      
      // 记录多个余额点
      await balanceTracker.updateBalance(address, asset, '1000');
      await balanceTracker.updateBalance(address, asset, '1100');
      await balanceTracker.updateBalance(address, asset, '900');
      
      const history = await balanceTracker.getBalanceHistory(address, asset, 3);
      
      expect(history).toHaveLength(3);
      expect(history[0].balance).toBe('1000');
      expect(history[1].balance).toBe('1100');
      expect(history[2].balance).toBe('900');
    });
  });

  describe('证明生成和验证', () => {
    test('应该初始化证明生成器', () => {
      expect(proofGenerator).toBeDefined();
      expect(proofGenerator.getAlgorithm()).toBe('bls12-381');
    });

    test('应该生成转移证明', async () => {
      const transferData = {
        asset: 'DOT',
        amount: '100',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        timestamp: Date.now(),
        blockNumber: 1000
      };

      const proof = await proofGenerator.generateTransferProof(transferData);
      
      expect(proof).toBeDefined();
      expect(proof).toHaveProperty('proofData');
      expect(proof).toHaveProperty('publicInputs');
      expect(proof).toHaveProperty('algorithm');
      expect(proof.algorithm).toBe('bls12-381');
    });

    test('应该验证转移证明', async () => {
      const transferData = {
        asset: 'DOT',
        amount: '100',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        timestamp: Date.now(),
        blockNumber: 1000
      };

      const proof = await proofGenerator.generateTransferProof(transferData);
      const isValid = await proofGenerator.verifyTransferProof(proof, transferData);
      
      expect(isValid).toBe(true);
    });

    test('应该生成批量证明', async () => {
      const transfers = Array(5).fill(null).map((_, i) => ({
        asset: 'DOT',
        amount: (100 + i * 10).toString(),
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: `5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY`,
        recipient: `0x${(i + 1).toString(16).padStart(40, '0')}`,
        timestamp: Date.now() + i,
        blockNumber: 1000 + i
      }));

      const batchProof = await proofGenerator.generateBatchProof(transfers);
      
      expect(batchProof).toBeDefined();
      expect(batchProof).toHaveProperty('batchProof');
      expect(batchProof).toHaveProperty('publicInputs');
      expect(batchProof.transfersCount).toBe(5);
    });
  });

  describe('默克尔树验证', () => {
    test('应该初始化默克尔树', () => {
      expect(merkleTree).toBeDefined();
      expect(merkleTree.isInitialized()).toBe(true);
    });

    test('应该构建默克尔树', async () => {
      const leaves = [
        'transfer_1_hash',
        'transfer_2_hash',
        'transfer_3_hash',
        'transfer_4_hash'
      ];

      const root = await merkleTree.buildTree(leaves);
      
      expect(root).toBeDefined();
      expect(root).toMatch(/^0x[a-fA-F0-9]{64}$/);
      expect(merkleTree.getLeafCount()).toBe(4);
    });

    test('应该生成默克尔证明', async () => {
      const leaves = [
        'transfer_1_hash',
        'transfer_2_hash',
        'transfer_3_hash',
        'transfer_4_hash'
      ];

      await merkleTree.buildTree(leaves);
      const proof = await merkleTree.generateProof(1); // 第二个叶子
      
      expect(proof).toBeDefined();
      expect(proof).toHaveProperty('leaf');
      expect(proof).toHaveProperty('proof');
      expect(proof).toHaveProperty('root');
      expect(proof.leaf).toBe('transfer_2_hash');
    });

    test('应该验证默克尔证明', async () => {
      const leaves = [
        'transfer_1_hash',
        'transfer_2_hash',
        'transfer_3_hash',
        'transfer_4_hash'
      ];

      await merkleTree.buildTree(leaves);
      const proof = await merkleTree.generateProof(1);
      const root = await merkleTree.getRoot();
      
      const isValid = await merkleTree.verifyProof(proof, root);
      
      expect(isValid).toBe(true);
    });

    test('应该处理压缩的默克尔树', async () => {
      const leaves = Array(1000).fill(null).map((_, i) => 
        `transfer_${i}_hash`
      );

      const startTime = performance.now();
      const root = await merkleTree.buildTree(leaves);
      const buildTime = performance.now() - startTime;

      const proof = await merkleTree.generateProof(500);
      const verifyStartTime = performance.now();
      const isValid = await merkleTree.verifyProof(proof, await merkleTree.getRoot());
      const verifyTime = performance.now() - verifyStartTime;

      console.log(`构建时间: ${buildTime.toFixed(2)}ms, 验证时间: ${verifyTime.toFixed(2)}ms`);
      
      expect(isValid).toBe(true);
      expect(buildTime).toBeLessThan(1000); // 应该在1秒内构建
      expect(verifyTime).toBeLessThan(10); // 验证应该在10ms内完成
    });
  });

  describe('性能测试', () => {
    test('资产转移性能', async () => {
      const iterations = 100;
      const requests = Array(iterations).fill(null).map((_, i) => ({
        asset: 'DOT',
        amount: (10 + i).toString(),
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: `5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY`,
        recipient: `0x${(i + 1).toString(16).padStart(40, '0')}`
      }));

      const startTime = performance.now();
      
      const results = await Promise.all(
        requests.map(request => assetTransfer.createTransferOrder(request))
      );

      const endTime = performance.now();
      const duration = endTime - startTime;
      const averageTime = duration / iterations;

      console.log(`资产转移平均耗时: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(100); // 平均应该在100ms内完成
      expect(results).toHaveLength(iterations);
    });

    test('证明生成性能', async () => {
      const iterations = 50;
      const transferData = {
        asset: 'DOT',
        amount: '100',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        timestamp: Date.now(),
        blockNumber: 1000
      };

      const startTime = performance.now();
      
      const proofs = await Promise.all(
        Array(iterations).fill(null).map(() => 
          proofGenerator.generateTransferProof(transferData)
        )
      );

      const endTime = performance.now();
      const duration = endTime - startTime;
      const averageTime = duration / iterations;

      console.log(`证明生成平均耗时: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(500); // 平均应该在500ms内完成
      expect(proofs).toHaveLength(iterations);
    });
  });

  describe('集成测试', () => {
    test('应该完成完整的转移流程', async () => {
      // 1. 创建转移订单
      const transferRequest = {
        asset: 'DOT',
        amount: '100',
        fromChain: 'polkadot',
        toChain: 'ethereum',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a'
      };

      const order = await assetTransfer.createTransferOrder(transferRequest);
      expect(order.status).toBe('pending');

      // 2. 验证转移
      const validation = await transferValidator.validateTransferRequest(transferRequest);
      expect(validation.isValid).toBe(true);

      // 3. 生成证明
      const proof = await proofGenerator.generateTransferProof(transferRequest);
      expect(proof).toBeDefined();

      // 4. 更新状态
      await assetTransfer.updateTransferStatus(order.orderId, 'processing');
      const updatedStatus = await assetTransfer.getTransferStatus(order.orderId);
      expect(updatedStatus.status).toBe('processing');

      // 5. 完成转移
      await assetTransfer.updateTransferStatus(order.orderId, 'completed');
      const finalStatus = await assetTransfer.getTransferStatus(order.orderId);
      expect(finalStatus.status).toBe('completed');
    });
  });
});
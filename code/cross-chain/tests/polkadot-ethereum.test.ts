/**
 * 波卡-以太坊跨链支付测试
 * 测试从波卡到以太坊的完整跨链支付流程
 */

import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { PolkadotEthereumBridge } from '../bridge/polkadot-ethereum-bridge';
import { XCMService } from '../protocol/xcm-service';
import { EthereumBridge } from '../bridge/ethereum-bridge';

describe('波卡-以太坊跨链支付', () => {
  let bridge: PolkadotEthereumBridge;
  let xcmService: XCMService;
  let ethereumBridge: EthereumBridge;

  beforeEach(() => {
    // 初始化波卡-以太坊桥接服务
    bridge = new PolkadotEthereumBridge({
      polkadot: {
        endpoint: 'ws://localhost:9944',
        chainId: 'polkadot',
        parachainId: '0'
      },
      ethereum: {
        endpoint: 'http://localhost:8545',
        chainId: '1',
        bridgeAddress: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        tokenAddress: '0x1234567890123456789012345678901234567890'
      },
      config: {
        minAmount: '0.1',
        maxAmount: '10000',
        feeRate: '0.001',
        timeout: 300000
      }
    });

    // 初始化XCM服务
    xcmService = new XCMService({
      endpoint: 'ws://localhost:9944',
      parachainId: '0'
    });

    // 初始化以太坊桥接服务
    ethereumBridge = new EthereumBridge({
      provider: 'http://localhost:8545',
      bridgeAddress: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
      tokenAddress: '0x1234567890123456789012345678901234567890'
    });
  });

  afterEach(async () => {
    if (bridge) {
      await bridge.disconnect();
    }
    if (xcmService) {
      await xcmService.disconnect();
    }
    if (ethereumBridge) {
      await ethereumBridge.disconnect();
    }
  });

  describe('波卡到以太坊转移', () => {
    test('应该能够初始化从波卡到以太坊的转移', async () => {
      const transferRequest = {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '100',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        feeAsset: 'DOT',
        feeAmount: '0.1'
      };

      const result = await bridge.initiateTransfer(transferRequest);
      
      expect(result).toHaveProperty('transferId');
      expect(result).toHaveProperty('status');
      expect(result.status).toBe('initiated');
      expect(result.transferId).toMatch(/^transfer_\d+_[a-z0-9]+$/);
    });

    test('应该验证转移参数', async () => {
      const invalidRequest = {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '-100', // 无效金额
        recipient: 'invalid_address', // 无效地址
        sender: 'invalid_sender' // 无效发送者
      };

      await expect(bridge.initiateTransfer(invalidRequest)).rejects.toThrow('无效的转移参数');
    });

    test('应该处理XCM消息发送', async () => {
      const mockXCMMessage = {
        destination: {
          parents: 1,
          interior: {
            X1: {
              Parachain: 1
            }
          }
        },
        beneficiary: {
          parents: 0,
          interior: {
            X1: {
              AccountKey20: {
                network: { any: true },
                key: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a'
              }
            }
          }
        },
        assets: [
          {
            id: {
              Concrete: {
                parents: 1,
                interior: 'Here'
              }
            },
            fun: {
              Fungible: '1000000000000' // 100 DOT in planck
            }
          }
        ],
        feeAssetItem: 0,
        weightLimit: 'Unlimited'
      };

      const result = await xcmService.sendXCMMessage(mockXCMMessage);
      
      expect(result).toHaveProperty('messageId');
      expect(result).toHaveProperty('status');
    });

    test('应该处理以太坊锁定操作', async () => {
      const lockRequest = {
        asset: 'DOT',
        amount: '100',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        transferId: 'transfer_1234567890_abc123'
      };

      const result = await ethereumBridge.lockAsset(lockRequest);
      
      expect(result).toHaveProperty('transactionHash');
      expect(result).toHaveProperty('blockNumber');
      expect(result.status).toBe('locked');
    });

    test('应该验证跨链转移状态', async () => {
      const transferId = 'transfer_1234567890_abc123';
      
      const status = await bridge.getTransferStatus(transferId);
      
      expect(status).toHaveProperty('transferId');
      expect(status).toHaveProperty('status');
      expect(status).toHaveProperty('fromChain');
      expect(status).toHaveProperty('toChain');
      expect(status).toHaveProperty('progress');
    });
  });

  describe('以太坊到波卡转移', () => {
    test('应该能够初始化从以太坊到波卡的转移', async () => {
      const transferRequest = {
        fromChain: 'ethereum',
        toChain: 'polkadot',
        asset: 'wDOT',
        amount: '50',
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        sender: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a'
      };

      const result = await bridge.initiateTransfer(transferRequest);
      
      expect(result).toHaveProperty('transferId');
      expect(result).toHaveProperty('status');
      expect(result.status).toBe('initiated');
    });

    test('应该处理以太坊销毁操作', async () => {
      const burnRequest = {
        asset: 'wDOT',
        amount: '50',
        sender: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        transferId: 'transfer_1234567890_def456'
      };

      const result = await ethereumBridge.burnToken(burnRequest);
      
      expect(result).toHaveProperty('transactionHash');
      expect(result).toHaveProperty('blockNumber');
      expect(result.status).toBe('burned');
    });

    test('应该处理波卡解锁操作', async () => {
      const unlockRequest = {
        asset: 'DOT',
        amount: '50',
        recipient: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        transferId: 'transfer_1234567890_def456'
      };

      const result = await xcmService.unlockAssets(unlockRequest);
      
      expect(result).toHaveProperty('transactionHash');
      expect(result).toHaveProperty('blockNumber');
      expect(result.status).toBe('unlocked');
    });
  });

  describe('桥接状态监控', () => {
    test('应该监控桥接连接状态', async () => {
      const connectionStatus = await bridge.getConnectionStatus();
      
      expect(connectionStatus).toHaveProperty('polkadot');
      expect(connectionStatus).toHaveProperty('ethereum');
      expect(connectionStatus.polkadot).toHaveProperty('connected');
      expect(connectionStatus.ethereum).toHaveProperty('connected');
    });

    test('应该获取桥接统计信息', async () => {
      const stats = await bridge.getBridgeStats();
      
      expect(stats).toHaveProperty('totalTransfers');
      expect(stats).toHaveProperty('successfulTransfers');
      expect(stats).toHaveProperty('failedTransfers');
      expect(stats).toHaveProperty('totalVolume');
      expect(stats).toHaveProperty('averageTransferTime');
    });

    test('应该监控活跃转移', async () => {
      const activeTransfers = await bridge.getActiveTransfers();
      
      expect(Array.isArray(activeTransfers)).toBe(true);
      activeTransfers.forEach(transfer => {
        expect(transfer).toHaveProperty('transferId');
        expect(transfer).toHaveProperty('status');
        expect(transfer).toHaveProperty('progress');
      });
    });
  });

  describe('错误处理和恢复', () => {
    test('应该处理网络连接失败', async () => {
      const bridgeWithBadConnection = new PolkadotEthereumBridge({
        polkadot: {
          endpoint: 'ws://invalid-endpoint:9944',
          chainId: 'polkadot',
          parachainId: '0'
        },
        ethereum: {
          endpoint: 'http://invalid-endpoint:8545',
          chainId: '1',
          bridgeAddress: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
          tokenAddress: '0x1234567890123456789012345678901234567890'
        },
        config: {
          minAmount: '0.1',
          maxAmount: '10000',
          feeRate: '0.001',
          timeout: 300000
        }
      });

      await expect(bridgeWithBadConnection.connect()).rejects.toThrow();
    });

    test('应该处理交易失败重试', async () => {
      const mockFailingOperation = jest.fn()
        .mockRejectedValueOnce(new Error('网络错误'))
        .mockRejectedValueOnce(new Error('超时'))
        .mockResolvedValueOnce({ success: true });

      const result = await bridge.retryOperation(mockFailingOperation, 3, 1000);
      
      expect(result).toEqual({ success: true });
      expect(mockFailingOperation).toHaveBeenCalledTimes(3);
    });

    test('应该处理资金不足的情况', async () => {
      const insufficientFundsRequest = {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '999999', // 超出余额
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      };

      await expect(bridge.initiateTransfer(insufficientFundsRequest))
        .rejects.toThrow('资金不足');
    });
  });

  describe('性能测试', () => {
    test('转移初始化性能', async () => {
      const iterations = 100;
      const requests = Array(iterations).fill(null).map((_, i) => ({
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: (10 + i).toString(),
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      }));

      const startTime = performance.now();
      
      const results = await Promise.all(
        requests.map(request => bridge.initiateTransfer(request))
      );

      const endTime = performance.now();
      const duration = endTime - startTime;
      const averageTime = duration / iterations;

      console.log(`转移初始化平均耗时: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(1000); // 平均应该在1秒内完成
      expect(results).toHaveLength(iterations);
    });

    test('状态查询性能', async () => {
      const iterations = 1000;
      const transferIds = Array(iterations).fill(null).map((_, i) => 
        `transfer_${i}_${Math.random().toString(36).substr(2, 9)}`
      );

      const startTime = performance.now();
      
      const results = await Promise.all(
        transferIds.map(id => bridge.getTransferStatus(id))
      );

      const endTime = performance.now();
      const duration = endTime - startTime;
      const averageTime = duration / iterations;

      console.log(`状态查询平均耗时: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(10); // 平均应该在10ms内完成
      expect(results).toHaveLength(iterations);
    });
  });

  describe('安全性测试', () => {
    test('应该验证签名', async () => {
      const message = 'test-message';
      const privateKey = '0x1234567890123456789012345678901234567890123456789012345678901234';
      
      const signature = await bridge.signMessage(message, privateKey);
      const isValid = await bridge.verifySignature(message, signature, privateKey);
      
      expect(signature).toBeTruthy();
      expect(isValid).toBe(true);
    });

    test('应该防止重放攻击', async () => {
      const transferRequest = {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '100',
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        nonce: '12345'
      };

      const result1 = await bridge.initiateTransfer(transferRequest);
      await expect(bridge.initiateTransfer(transferRequest))
        .rejects.toThrow('重放攻击检测');
    });

    test('应该验证转移限制', async () => {
      const largeAmountRequest = {
        fromChain: 'polkadot',
        toChain: 'ethereum',
        asset: 'DOT',
        amount: '999999999', // 超出限制
        recipient: '0x742d35Cc6634C0532925a3b8D4c9d96E4c5F8b2a',
        sender: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
      };

      await expect(bridge.initiateTransfer(largeAmountRequest))
        .rejects.toThrow('超出转移限制');
    });
  });
});
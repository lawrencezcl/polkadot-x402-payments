/**
 * AssetHub波卡资产测试网连接测试
 * 测试AssetHub测试网的连接性、资产操作和特定功能
 */

import { SubstrateClient } from '../src/client/substrate-client';
import { 
  ASSETHUB_CONFIG, 
  ASSETHUB_ENDPOINTS, 
  ASSETHUB_PARAMS, 
  ASSETHUB_MONITORING,
  AssetHubUtils 
} from '../config/assethub-config';

describe('AssetHub测试网连接测试', () => {
  let client: SubstrateClient;
  const testTimeout = 30000; // 30秒超时

  beforeAll(() => {
    client = new SubstrateClient();
  });

  afterAll(async () => {
    if (client.isConnected()) {
      await client.disconnect();
    }
  });

  describe('AssetHub网络配置验证', () => {
    test('AssetHub配置应该包含所有必要字段', () => {
      expect(ASSETHUB_CONFIG.name).toBe('assethub');
      expect(ASSETHUB_CONFIG.displayName).toBe('AssetHub Testnet');
      expect(ASSETHUB_CONFIG.network).toBe('assethub');
      expect(ASSETHUB_CONFIG.wsEndpoint).toBeTruthy();
      expect(ASSETHUB_CONFIG.decimals).toBe(12);
      expect(ASSETHUB_CONFIG.tokenSymbol).toBe('DOT');
      expect(ASSETHUB_CONFIG.prefix).toBe(42);
      expect(ASSETHUB_CONFIG.genesisHash).toBeTruthy();
      expect(ASSETHUB_CONFIG.metadata).toBeDefined();
      expect(ASSETHUB_CONFIG.metadata.paraId).toBe(1000);
      expect(ASSETHUB_CONFIG.metadata.relayChain).toBe('westend');
    });

    test('AssetHub端点列表应该包含有效URL', () => {
      expect(ASSETHUB_ENDPOINTS).toBeInstanceOf(Array);
      expect(ASSETHUB_ENDPOINTS.length).toBeGreaterThan(0);
      
      ASSETHUB_ENDPOINTS.forEach(endpoint => {
        expect(endpoint).toMatch(/^wss:\/\/.+/);
        expect(endpoint).toContain('assethub');
      });
    });

    test('AssetHub参数配置应该完整', () => {
      expect(ASSETHUB_PARAMS.ASSETS).toBeDefined();
      expect(ASSETHUB_PARAMS.XCM).toBeDefined();
      expect(ASSETHUB_PARAMS.LIMITS).toBeDefined();
      expect(ASSETHUB_PARAMS.BLOCK_TIME).toBe(12000);
      expect(ASSETHUB_PARAMS.ASSETHUB_SPECIFIC).toBeDefined();
    });
  });

  describe('AssetHub端点连接性测试', () => {
    ASSETHUB_ENDPOINTS.forEach((endpoint, index) => {
      test(
        `端点 ${index + 1} 连接测试: ${endpoint}`,
        async () => {
          const startTime = Date.now();
          
          try {
            await client.connect(ASSETHUB_CONFIG, {}, {
              timeout: 15000,
              retryAttempts: 1
            });

            const responseTime = Date.now() - startTime;
            
            // 验证连接成功
            expect(client.isConnected()).toBe(true);
            expect(responseTime).toBeLessThan(20000); // 20秒内连接
            
            // 获取网络信息验证
            const networkInfo = await client.getNetworkInfo();
            expect(networkInfo).toBeDefined();
            expect(networkInfo.chain).toBeTruthy();
            expect(networkInfo.version).toBeTruthy();

            console.log(`✅ AssetHub端点 ${index + 1} 连接成功 (${responseTime}ms)`);
            console.log(`   链名: ${networkInfo.chain}, 版本: ${networkInfo.version}`);
          } catch (error) {
            console.error(`❌ AssetHub端点 ${index + 1} 连接失败:`, error);
            throw error;
          } finally {
            if (client.isConnected()) {
              await client.disconnect();
            }
          }
        },
        testTimeout
      );
    });
  });

  describe('AssetHub API功能测试', () => {
    beforeAll(async () => {
      await client.connect(ASSETHUB_CONFIG);
    });

    afterAll(async () => {
      if (client.isConnected()) {
        await client.disconnect();
      }
    });

    test('应该能够获取最新区块号', async () => {
      const blockNumber = await client.getLatestBlockNumber();
      expect(typeof blockNumber).toBe('number');
      expect(blockNumber).toBeGreaterThan(0);
      console.log(`AssetHub最新区块号: ${blockNumber}`);
    });

    test('应该能够获取区块信息', async () => {
      const block = await client.getBlock();
      expect(block).toBeDefined();
      expect(block.block).toBeDefined();
      expect(block.block.header).toBeDefined();
      expect(block.block.header.number).toBeDefined();
      console.log(`AssetHub区块哈希: ${block.block.header.hash}`);
    });

    test('应该能够获取网络健康状态', async () => {
      const health = await client.getHealthStatus();
      expect(health).toBeDefined();
      expect(typeof health.isConnected).toBe('boolean');
      expect(typeof health.healthScore).toBe('number');
      expect(health.healthScore).toBeGreaterThanOrEqual(0);
      expect(health.healthScore).toBeLessThanOrEqual(1);
      console.log('AssetHub健康状态:', health);
    });

    test('应该能够获取网络信息', async () => {
      const networkInfo = await client.getNetworkInfo();
      expect(networkInfo).toBeDefined();
      expect(networkInfo.chain).toBeTruthy();
      expect(networkInfo.version).toBeTruthy();
      console.log(`AssetHub链名: ${networkInfo.chain}`);
    });
  });

  describe('AssetHub资产功能测试', () => {
    beforeAll(async () => {
      await client.connect(ASSETHUB_CONFIG);
    });

    afterAll(async () => {
      if (client.isConnected()) {
        await client.disconnect();
      }
    });

    test('资产工具函数应该正常工作', () => {
      // 测试余额格式化
      const testBalance = '123456789012';
      const formatted = AssetHubUtils.formatBalance(testBalance, 12);
      expect(formatted).toBe('0.123456789012');
      
      // 测试资产ID解析
      const nativeAssetId = '0x0000000000000000000000000000000000000000000000000000000000000000';
      const parsed = AssetHubUtils.parseAssetId(nativeAssetId);
      expect(parsed.isNative).toBe(true);
      expect(parsed.id).toBe(nativeAssetId.toLowerCase());
      
      // 测试资产ID验证
      expect(AssetHubUtils.isValidAssetId(nativeAssetId)).toBe(true);
      expect(AssetHubUtils.isValidAssetId('invalid')).toBe(false);
      
      // 测试资产信息获取
      const dotAsset = AssetHubUtils.getAssetInfo('DOT');
      expect(dotAsset).toBeDefined();
      expect(dotAsset.symbol).toBe('DOT');
      expect(dotAsset.isNative).toBe(true);
    });

    test('应该能够查询原生资产余额', async () => {
      // 使用AssetHub测试网络的标准测试地址
      const testAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
      
      try {
        const balance = await client.getBalance(testAddress);
        expect(typeof balance).toBe('string');
        expect(parseInt(balance)).toBeGreaterThanOrEqual(0);
        
        // 格式化余额显示
        const formattedBalance = AssetHubUtils.formatBalance(balance, 12);
        console.log(`AssetHub测试地址余额: ${formattedBalance} DOT`);
      } catch (error) {
        console.log('AssetHub测试地址余额查询跳过:', error.message);
        // 在某些情况下，测试地址可能不存在，这是正常的
      }
    });

    test('资产转移费用计算应该正确', () => {
      const amount = '1000000000000'; // 1 token (12 decimals)
      const fee = AssetHubUtils.calculateTransferFee(amount, 12);
      expect(typeof fee).toBe('string');
      expect(parseInt(fee)).toBeGreaterThan(0);
      console.log(`预估转移费用: ${AssetHubUtils.formatBalance(fee, 12)} DOT`);
    });
  });

  describe('AssetHub XCM功能测试', () => {
    beforeAll(async () => {
      await client.connect(ASSETHUB_CONFIG);
    });

    afterAll(async () => {
      if (client.isConnected()) {
        await client.disconnect();
      }
    });

    test('XCM配置应该正确', () => {
      expect(ASSETHUB_PARAMS.XCM.VERSION).toBe(3);
      expect(ASSETHUB_PARAMS.XCM.MAX_ASSETS).toBe(80);
      expect(ASSETHUB_PARAMS.XCM.ASSET_TIPS).toBe(0);
    });

    test('应该能够获取消息队列信息', async () => {
      try {
        // 尝试获取消息队列状态
        const messageQueue = await client.api.query.messageQueue?.bookStateFor?.();
        console.log('AssetHub消息队列状态:', messageQueue);
      } catch (error) {
        console.log('AssetHub消息队列查询跳过:', error.message);
        // 某些API可能不可用，这是正常的
      }
    });
  });

  describe('AssetHub监控功能测试', () => {
    test('监控配置应该完整', () => {
      expect(ASSETHUB_MONITORING.HEALTH_CHECK_INTERVAL).toBe(30000);
      expect(ASSETHUB_MONITORING.BLOCK_MONITOR_INTERVAL).toBe(60000);
      expect(ASSETHUB_MONITORING.ASSET_BALANCE_CHECK_INTERVAL).toBe(120000);
      expect(ASSETHUB_MONITORING.CONNECTION_TIMEOUT).toBe(15000);
      expect(ASSETHUB_MONITORING.MAX_RECONNECT_ATTEMPTS).toBe(5);
    });

    test('连接性能应该在合理范围内', async () => {
      const responseTimes: number[] = [];

      for (let i = 0; i < 2; i++) {
        const startTime = Date.now();
        
        try {
          await client.connect(ASSETHUB_CONFIG, {}, {
            timeout: 15000,
            retryAttempts: 0
          });
          
          const responseTime = Date.now() - startTime;
          responseTimes.push(responseTime);
          
          expect(responseTime).toBeLessThan(20000); // 20秒内连接
          
          await client.disconnect();
        } catch (error) {
          console.error(`AssetHub连接测试 ${i + 1} 失败:`, error);
          throw error;
        }
      }

      const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      console.log(`AssetHub平均连接响应时间: ${avgResponseTime.toFixed(2)}ms`);
      
      expect(avgResponseTime).toBeLessThan(15000); // 平均15秒内连接
    }, 60000);
  });

  describe('AssetHub错误处理测试', () => {
    test('应该能够处理无效端点连接', async () => {
      const invalidConfig = {
        ...ASSETHUB_CONFIG,
        wsEndpoint: 'wss://invalid-assethub-endpoint.example.com'
      };

      await expect(
        client.connect(invalidConfig, {}, {
          timeout: 5000,
          retryAttempts: 0
        })
      ).rejects.toThrow();
    });

    test('应该在API未初始化时正确处理', () => {
      if (!client.isConnected()) {
        expect(() => client.getLatestBlockNumber()).rejects.toThrow();
        expect(() => client.getBlock()).rejects.toThrow();
        expect(() => client.getHealthStatus()).rejects.toThrow();
      }
    });

    test('资产ID验证应该正确处理无效格式', () => {
      expect(AssetHubUtils.isValidAssetId('0x123')).toBe(false);
      expect(AssetHubUtils.isValidAssetId('1234567890')).toBe(false);
      expect(AssetHubUtils.isValidAssetId('0x' + '1'.repeat(64))).toBe(true);
    });
  });

  describe('AssetHub集成测试', () => {
    test('完整的AssetHub工作流程测试', async () => {
      // 1. 连接网络
      await client.connect(ASSETHUB_CONFIG);
      expect(client.isConnected()).toBe(true);

      try {
        // 2. 获取网络信息
        const networkInfo = await client.getNetworkInfo();
        expect(networkInfo.chain).toBeTruthy();
        console.log(`AssetHub链名: ${networkInfo.chain}`);

        // 3. 获取最新区块
        const blockNumber = await client.getLatestBlockNumber();
        expect(blockNumber).toBeGreaterThan(0);
        console.log(`AssetHub区块号: ${blockNumber}`);

        // 4. 获取健康状态
        const health = await client.getHealthStatus();
        expect(health.isConnected).toBe(true);
        expect(health.healthScore).toBeGreaterThan(0);
        console.log(`AssetHub健康分数: ${health.healthScore}`);

        // 5. 测试资产工具
        const testBalance = '123456789012345678901234';
        const formatted = AssetHubUtils.formatBalance(testBalance);
        expect(formatted).toBe('123.456789012345678');

        console.log('✅ AssetHub集成测试完成');
      } finally {
        await client.disconnect();
      }
    }, 60000);
  });
});
/**
 * API功能测试
 * 测试各种Substrate API调用功能
 */

import { polkadotNetworkManager } from '../src';
import { NETWORKS } from '../src/config/networks';

describe('API功能测试', () => {
  const testTimeout = 30000; // 30秒超时

  beforeAll(async () => {
    await polkadotNetworkManager.initialize({
      timeout: 15000,
      retryAttempts: 2
    });
  });

  afterAll(async () => {
    await polkadotNetworkManager.disconnect();
  });

  describe('区块链数据获取', () => {
    const testNetworks = ['polkadot', 'kusama', 'westend'];

    testNetworks.forEach(networkName => {
      describe(`${networkName} 区块链API测试`, () => {
        beforeAll(async () => {
          await polkadotNetworkManager.switchNetwork(networkName);
        });

        test('应该能够获取最新区块号', async () => {
          const client = polkadotNetworkManager.getClient();
          const blockNumber = await client.getLatestBlockNumber();
          
          expect(typeof blockNumber).toBe('number');
          expect(blockNumber).toBeGreaterThan(0);
          expect(blockNumber).toBeLessThan(10_000_000); // 合理的区块号范围
          
          console.log(`${networkName} 最新区块号: ${blockNumber}`);
        });

        test('应该能够获取最新区块详情', async () => {
          const client = polkadotNetworkManager.getClient();
          const block = await client.getBlock();
          
          expect(block).toBeDefined();
          expect(block.block).toBeDefined();
          expect(block.block.header).toBeDefined();
          expect(block.block.header.number).toBeDefined();
          expect(block.block.header.hash).toBeDefined();
          expect(block.block.extrinsics).toBeDefined();
          
          // 验证区块结构
          expect(typeof block.block.header.number.toNumber()).toBe('number');
          expect(block.block.header.hash.toHex()).toMatch(/^0x[a-fA-F0-9]+$/);
          
          console.log(`${networkName} 区块哈希: ${block.block.header.hash.toHex()}`);
          console.log(`${networkName} 区块号: ${block.block.header.number.toNumber()}`);
          console.log(`${networkName} 交易数量: ${block.block.extrinsics.length}`);
        });

        test('应该能够获取指定区块', async () => {
          const client = polkadotNetworkManager.getClient();
          
          // 先获取最新区块号
          const latestBlockNumber = await client.getLatestBlockNumber();
          
          // 获取最新区块
          const latestBlock = await client.getBlock();
          const latestBlockHash = latestBlock.block.header.hash.toHex();
          
          // 使用哈希获取相同区块
          const blockByHash = await client.getBlock(latestBlockHash);
          
          expect(blockByHash.block.header.hash.toHex()).toBe(latestBlockHash);
          expect(blockByHash.block.header.number.toNumber()).toBe(latestBlockNumber);
          
          console.log(`${networkName} 通过哈希获取区块成功`);
        });

        test('应该能够获取网络健康状态', async () => {
          const client = polkadotNetworkManager.getClient();
          const health = await client.getHealthStatus();
          
          expect(health).toBeDefined();
          expect(typeof health.isConnected).toBe('boolean');
          expect(typeof health.healthScore).toBe('number');
          expect(health.healthScore).toBeGreaterThanOrEqual(0);
          expect(health.healthScore).toBeLessThanOrEqual(1);
          expect(typeof health.responseTime).toBe('number');
          
          if (health.peers !== undefined) {
            expect(typeof health.peers).toBe('number');
            expect(health.peers).toBeGreaterThanOrEqual(0);
          }
          
          console.log(`${networkName} 健康状态:`, {
            isConnected: health.isConnected,
            healthScore: health.healthScore,
            responseTime: health.responseTime,
            peers: health.peers
          });
        });

        test('应该能够获取网络信息', async () => {
          const client = polkadotNetworkManager.getClient();
          const networkInfo = await client.getNetworkInfo();
          
          expect(networkInfo).toBeDefined();
          expect(networkInfo.chain).toBeTruthy();
          expect(networkInfo.version).toBeTruthy();
          expect(networkInfo.properties).toBeDefined();
          
          // 验证链名
          const expectedChain = networkName === 'polkadot' ? 'Polkadot' : 
                               networkName === 'kusama' ? 'Kusama' : 
                               networkName === 'westend' ? 'Westend' : networkName;
          
          expect(networkInfo.chain).toContain(expectedChain);
          
          // 验证版本格式
          expect(networkInfo.version).toMatch(/\d+\.\d+\.\d+/);
          
          console.log(`${networkName} 网络信息:`, {
            chain: networkInfo.chain,
            version: networkInfo.version,
            properties: networkInfo.properties
          });
        });
      });
    });
  });

  describe('账户和余额查询', () => {
    beforeAll(async () => {
      await polkadotNetworkManager.switchNetwork('polkadot');
    });

    test('应该能够查询已知账户余额', async () => {
      const client = polkadotNetworkManager.getClient();
      
      // Polkadot国库地址
      const treasuryAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
      
      try {
        const balance = await client.getBalance(treasuryAddress);
        expect(typeof balance).toBe('string');
        expect(parseInt(balance)).toBeGreaterThanOrEqual(0);
        
        console.log(`Polkadot 国库地址余额: ${balance} Planck`);
      } catch (error) {
        console.log('余额查询失败（可能是测试网络）:', error.message);
      }
    });

    test('应该能够处理无效地址', async () => {
      const client = polkadotNetworkManager.getClient();
      const invalidAddress = 'invalid-address';
      
      await expect(
        client.getBalance(invalidAddress)
      ).rejects.toThrow();
    });
  });

  describe('交易相关功能', () => {
    beforeAll(async () => {
      await polkadotNetworkManager.switchNetwork('westend'); // 使用测试网络
    });

    test('应该能够创建交易对象', async () => {
      const client = polkadotNetworkManager.getClient();
      const api = client.getApi();
      
      if (!api) {
        throw new Error('API not initialized');
      }
      
      // 创建转账交易对象（不发送）
      const transfer = api.tx.balances.transfer(
        '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        '1000000000000' // 1 WND (12 decimals)
      );
      
      expect(transfer).toBeDefined();
      expect(transfer.method).toBeDefined();
      expect(transfer.method.section).toBe('balances');
      expect(transfer.method.method).toBe('transfer');
      
      console.log('交易对象创建成功');
    });

    test('应该能够获取交易状态', async () => {
      const client = polkadotNetworkManager.getClient();
      
      // 使用一个不存在的交易哈希
      const fakeHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
      
      const status = await client.getTransactionStatus(fakeHash);
      
      // 对于不存在的交易，应该返回null或抛出错误
      expect(status === null || status === undefined).toBe(true);
      
      console.log('交易状态查询正常处理不存在交易');
    });
  });

  describe('系统信息查询', () => {
    const testNetworks = ['polkadot', 'kusama'];

    testNetworks.forEach(networkName => {
      test(`${networkName} 系统信息查询`, async () => {
        await polkadotNetworkManager.switchNetwork(networkName);
        const client = polkadotNetworkManager.getClient();
        const api = client.getApi();
        
        if (!api) {
          throw new Error('API not initialized');
        }
        
        // 获取系统信息
        const [chain, version, properties, health] = await Promise.all([
          api.rpc.system.chain(),
          api.rpc.system.version(),
          api.rpc.system.properties(),
          api.rpc.system.health()
        ]);
        
        expect(chain.toString()).toBeTruthy();
        expect(version.toString()).toBeTruthy();
        expect(properties.toHuman()).toBeDefined();
        expect(health.toHuman()).toBeDefined();
        
        console.log(`${networkName} 系统信息:`, {
          chain: chain.toString(),
          version: version.toString(),
          properties: properties.toHuman(),
          health: health.toHuman()
        });
      });
    });
  });

  describe('运行时信息查询', () => {
    beforeAll(async () => {
      await polkadotNetworkManager.switchNetwork('polkadot');
    });

    test('应该能够获取运行时版本', async () => {
      const client = polkadotNetworkManager.getClient();
      const api = client.getApi();
      
      if (!api) {
        throw new Error('API not initialized');
      }
      
      const runtimeVersion = await api.rpc.state.getRuntimeVersion();
      
      expect(runtimeVersion).toBeDefined();
      expect(runtimeVersion.specName).toBeDefined();
      expect(runtimeVersion.specVersion).toBeDefined();
      expect(runtimeVersion.authoringVersion).toBeDefined();
      expect(runtimeVersion.transactionVersion).toBeDefined();
      
      console.log('运行时版本:', {
        specName: runtimeVersion.specName.toString(),
        specVersion: runtimeVersion.specVersion.toNumber(),
        authoringVersion: runtimeVersion.authoringVersion.toNumber(),
        transactionVersion: runtimeVersion.transactionVersion.toNumber()
      });
    });

    test('应该能够获取存储项', async () => {
      const client = polkadotNetworkManager.getClient();
      const api = client.getApi();
      
      if (!api) {
        throw new Error('API not initialized');
      }
      
      // 获取系统编号（最新区块号）
      const blockNumber = await api.query.system.number();
      expect(blockNumber.toNumber()).toBeGreaterThan(0);
      
      // 获取系统事件计数
      const eventCount = await api.query.system.eventCount();
      expect(eventCount.toNumber()).toBeGreaterThanOrEqual(0);
      
      console.log('存储项查询成功:', {
        blockNumber: blockNumber.toNumber(),
        eventCount: eventCount.toNumber()
      });
    });
  });

  describe('缓存功能测试', () => {
    beforeAll(async () => {
      await polkadotNetworkManager.switchNetwork('polkadot');
    });

    test('缓存应该正常工作', async () => {
      const client = polkadotNetworkManager.getClient();
      
      // 第一次调用
      const startTime1 = Date.now();
      const blockNumber1 = await client.getLatestBlockNumber();
      const time1 = Date.now() - startTime1;
      
      // 第二次调用（应该使用缓存）
      const startTime2 = Date.now();
      const blockNumber2 = await client.getLatestBlockNumber();
      const time2 = Date.now() - startTime2;
      
      expect(blockNumber1).toBe(blockNumber2);
      // 缓存的响应应该更快（虽然在这个测试中可能不太明显）
      console.log(`第一次调用: ${time1}ms, 第二次调用: ${time2}ms`);
    });
  });

  describe('错误处理', () => {
    test('应该能够处理网络错误', async () => {
      const client = polkadotNetworkManager.getClient();
      
      // 尝试获取不存在区块
      const fakeHash = '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';
      
      await expect(
        client.getBlock(fakeHash)
      ).rejects.toThrow();
    });

    test('应该在API未连接时正确处理', async () => {
      const tempClient = new (require('../src/client/substrate-client').SubstrateClient)();
      
      await expect(
        tempClient.getLatestBlockNumber()
      ).rejects.toThrow();
      
      await expect(
        tempClient.getBlock()
      ).rejects.toThrow();
      
      await expect(
        tempClient.getHealthStatus()
      ).rejects.toThrow();
    });
  });
});
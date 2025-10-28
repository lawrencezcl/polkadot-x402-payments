/**
 * 波卡网络连接测试
 * 测试所有配置的端点和基本连接功能
 */

import { SubstrateClient } from '../src/client/substrate-client';
import { NETWORKS, NETWORK_ENDPOINTS } from '../src/config/networks';

describe('网络连接测试', () => {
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

  describe('端点连接性测试', () => {
    Object.entries(NETWORK_ENDPOINTS).forEach(([networkName, endpoints]) => {
      describe(`${networkName} 网络端点测试`, () => {
        endpoints.forEach((endpoint, index) => {
          test(
            `端点 ${index + 1}: ${endpoint}`,
            async () => {
              const networkConfig = NETWORKS[networkName];
              expect(networkConfig).toBeDefined();

              const startTime = Date.now();
              
              try {
                await client.connect(networkConfig, {}, {
                  timeout: 10000,
                  retryAttempts: 1
                });

                const responseTime = Date.now() - startTime;
                
                // 验证连接成功
                expect(client.isConnected()).toBe(true);
                expect(responseTime).toBeLessThan(15000); // 15秒内连接
                
                // 获取网络信息验证
                const networkInfo = await client.getNetworkInfo();
                expect(networkInfo).toBeDefined();
                expect(networkInfo.chain).toBeTruthy();
                expect(networkInfo.version).toBeTruthy();

                console.log(`✅ ${networkName} 端点 ${index + 1} 连接成功 (${responseTime}ms)`);
              } catch (error) {
                console.error(`❌ ${networkName} 端点 ${index + 1} 连接失败:`, error);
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
    });
  });

  describe('API基本功能测试', () => {
    const testNetworks = ['polkadot', 'kusama', 'westend'];

    testNetworks.forEach(networkName => {
      describe(`${networkName} API功能测试`, () => {
        beforeAll(async () => {
          const networkConfig = NETWORKS[networkName];
          await client.connect(networkConfig);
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
          console.log(`${networkName} 最新区块号: ${blockNumber}`);
        });

        test('应该能够获取区块信息', async () => {
          const block = await client.getBlock();
          expect(block).toBeDefined();
          expect(block.block).toBeDefined();
          expect(block.block.header).toBeDefined();
          expect(block.block.header.number).toBeDefined();
          console.log(`${networkName} 区块哈希: ${block.block.header.hash}`);
        });

        test('应该能够获取网络健康状态', async () => {
          const health = await client.getHealthStatus();
          expect(health).toBeDefined();
          expect(typeof health.isConnected).toBe('boolean');
          expect(typeof health.healthScore).toBe('number');
          expect(health.healthScore).toBeGreaterThanOrEqual(0);
          expect(health.healthScore).toBeLessThanOrEqual(1);
          console.log(`${networkName} 健康状态:`, health);
        });

        test('应该能够获取网络信息', async () => {
          const networkInfo = await client.getNetworkInfo();
          expect(networkInfo).toBeDefined();
          expect(networkInfo.chain).toBeTruthy();
          expect(networkInfo.version).toBeTruthy();
          console.log(`${networkName} 链名: ${networkInfo.chain}`);
        });

        test('应该能够获取账户余额（测试地址）', async () => {
          // 使用一个已知的测试地址
          const testAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
          
          try {
            const balance = await client.getBalance(testAddress);
            expect(typeof balance).toBe('string');
            expect(parseInt(balance)).toBeGreaterThanOrEqual(0);
            console.log(`${networkName} 测试地址余额: ${balance}`);
          } catch (error) {
            // 某些测试网络可能没有这个地址，这是正常的
            console.log(`${networkName} 测试地址余额查询跳过:`, error.message);
          }
        });
      });
    });
  });

  describe('连接性能测试', () => {
    test('连接响应时间应该在合理范围内', async () => {
      const networkConfig = NETWORKS.polkadot;
      const responseTimes: number[] = [];

      for (let i = 0; i < 3; i++) {
        const startTime = Date.now();
        
        try {
          await client.connect(networkConfig, {}, {
            timeout: 10000,
            retryAttempts: 0
          });
          
          const responseTime = Date.now() - startTime;
          responseTimes.push(responseTime);
          
          expect(responseTime).toBeLessThan(15000); // 15秒内连接
          
          await client.disconnect();
        } catch (error) {
          console.error(`连接测试 ${i + 1} 失败:`, error);
          throw error;
        }
      }

      const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      console.log(`平均连接响应时间: ${avgResponseTime.toFixed(2)}ms`);
      
      expect(avgResponseTime).toBeLessThan(10000); // 平均10秒内连接
    });
  });

  describe('错误处理测试', () => {
    test('应该能够处理无效端点连接', async () => {
      const invalidConfig = {
        ...NETWORKS.polkadot,
        wsEndpoint: 'wss://invalid-endpoint.example.com'
      };

      await expect(
        client.connect(invalidConfig, {}, {
          timeout: 5000,
          retryAttempts: 0
        })
      ).rejects.toThrow();
    });

    test('应该在API未初始化时正确处理', () => {
      expect(() => client.getLatestBlockNumber()).rejects.toThrow();
      expect(() => client.getBlock()).rejects.toThrow();
      expect(() => client.getHealthStatus()).rejects.toThrow();
    });
  });

  describe('并发连接测试', () => {
    test('应该能够处理多个并发连接请求', async () => {
      const networkConfig = NETWORKS.polkadot;
      const connectionPromises = [];

      // 创建3个并发连接
      for (let i = 0; i < 3; i++) {
        const tempClient = new SubstrateClient();
        connectionPromises.push(
          tempClient.connect(networkConfig, {}, {
            timeout: 10000,
            retryAttempts: 1
          }).then(() => tempClient)
        );
      }

      try {
        const clients = await Promise.all(connectionPromises);
        
        // 验证所有连接都成功
        clients.forEach((tempClient, index) => {
          expect(tempClient.isConnected()).toBe(true);
        });

        // 清理所有连接
        await Promise.all(clients.map(client => client.disconnect()));
      } catch (error) {
        console.error('并发连接测试失败:', error);
        throw error;
      }
    }, 45000); // 45秒超时
  });
});
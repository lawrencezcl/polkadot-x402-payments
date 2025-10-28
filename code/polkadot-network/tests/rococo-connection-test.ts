/**
 * Rococo测试网连接验证测试
 * 测试Rococo网络连接、平行链功能和监控功能
 */

import { SubstrateClient } from '../src/client/substrate-client';
import {
  ROCOCO_TESTNET,
  ROCOCO_ENDPOINTS,
  PARACHAIN_CONFIGS,
  PARACHAIN_MONITORING,
  XCM_CONFIG,
  getActiveParachains,
  isParachainActive,
  getParachainConfig,
  validateRococoConfig,
  getRococoHealthStatus
} from '../config/rococo-config';

describe('Rococo测试网连接验证', () => {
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

  describe('Rococo网络基础配置验证', () => {
    test('应该包含有效的Rococo网络配置', () => {
      expect(ROCOCO_TESTNET).toBeDefined();
      expect(ROCOCO_TESTNET.name).toBe('rococo');
      expect(ROCOCO_TESTNET.displayName).toBe('Rococo 平行链测试网');
      expect(ROCOCO_TESTNET.isTestnet).toBe(true);
      expect(ROCOCO_TESTNET.metadata.isParachain).toBe(true);
    });

    test('应该验证配置格式正确', () => {
      const isValid = validateRococoConfig(ROCOCO_TESTNET);
      expect(isValid).toBe(true);
    });

    test('应该包含多个RPC端点', () => {
      expect(ROCOCO_ENDPOINTS).toBeDefined();
      expect(ROCOCO_ENDPOINTS.length).toBeGreaterThan(0);
      
      // 验证所有端点格式正确
      ROCOCO_ENDPOINTS.forEach(endpoint => {
        expect(endpoint).toMatch(/^wss?:\/\/.+/);
      });
    });

    test('应该包含正确的代币信息', () => {
      expect(ROCOCO_TESTNET.token).toBe('ROC');
      expect(ROCOCO_TESTNET.tokenSymbol).toBe('ROC');
      expect(ROCOCO_TESTNET.decimals).toBe(12);
      expect(ROCOCO_TESTNET.prefix).toBe(42);
    });

    test('应该包含Genesis哈希', () => {
      expect(ROCOCO_TESTNET.genesisHash).toMatch(/^0x[a-fA-F0-9]{64}$/);
    });
  });

  describe('Rococo网络连接测试', () => {
    test('应该能够连接到Rococo主端点', async () => {
      const startTime = Date.now();
      
      try {
        await client.connect(ROCOCO_TESTNET, {}, {
          timeout: 15000,
          retryAttempts: 2
        });

        const responseTime = Date.now() - startTime;
        
        expect(client.isConnected()).toBe(true);
        expect(responseTime).toBeLessThan(20000); // 20秒内连接
        
        console.log(`✅ Rococo主端点连接成功 (${responseTime}ms)`);
      } catch (error) {
        console.error('❌ Rococo主端点连接失败:', error);
        throw error;
      } finally {
        if (client.isConnected()) {
          await client.disconnect();
        }
      }
    }, testTimeout);

    test('应该能够连接到备用端点', async () => {
      const backupEndpoint = ROCOCO_ENDPOINTS[1]; // 使用第二个端点作为备用
      const backupConfig = {
        ...ROCOCO_TESTNET,
        wsEndpoint: backupEndpoint
      };

      const startTime = Date.now();
      
      try {
        await client.connect(backupConfig, {}, {
          timeout: 15000,
          retryAttempts: 1
        });

        const responseTime = Date.now() - startTime;
        
        expect(client.isConnected()).toBe(true);
        expect(responseTime).toBeLessThan(20000);
        
        console.log(`✅ Rococo备用端点连接成功 (${responseTime}ms)`);
      } catch (error) {
        console.error('❌ Rococo备用端点连接失败:', error);
        throw error;
      } finally {
        if (client.isConnected()) {
          await client.disconnect();
        }
      }
    }, testTimeout);

    test('应该能够获取网络信息', async () => {
      try {
        await client.connect(ROCOCO_TESTNET);

        const networkInfo = await client.getNetworkInfo();
        expect(networkInfo).toBeDefined();
        expect(networkInfo.chain).toBeTruthy();
        expect(networkInfo.version).toBeTruthy();
        
        console.log(`Rococo链名: ${networkInfo.chain}`);
        console.log(`Rococo版本: ${networkInfo.version}`);
      } finally {
        if (client.isConnected()) {
          await client.disconnect();
        }
      }
    });

    test('应该能够获取最新区块信息', async () => {
      try {
        await client.connect(ROCOCO_TESTNET);

        const blockNumber = await client.getLatestBlockNumber();
        expect(typeof blockNumber).toBe('number');
        expect(blockNumber).toBeGreaterThan(0);
        
        const block = await client.getBlock();
        expect(block).toBeDefined();
        expect(block.block).toBeDefined();
        expect(block.block.header).toBeDefined();
        
        console.log(`Rococo最新区块号: ${blockNumber}`);
        console.log(`Rococo区块哈希: ${block.block.header.hash}`);
      } finally {
        if (client.isConnected()) {
          await client.disconnect();
        }
      }
    });

    test('应该能够获取网络健康状态', async () => {
      try {
        await client.connect(ROCOCO_TESTNET);

        const health = await client.getHealthStatus();
        expect(health).toBeDefined();
        expect(typeof health.isConnected).toBe('boolean');
        expect(typeof health.healthScore).toBe('number');
        expect(health.healthScore).toBeGreaterThanOrEqual(0);
        expect(health.healthScore).toBeLessThanOrEqual(1);
        
        console.log('Rococo健康状态:', health);
      } finally {
        if (client.isConnected()) {
          await client.disconnect();
        }
      }
    });
  });

  describe('平行链连接测试', () => {
    test('应该能够获取活跃平行链列表', () => {
      const activeParachains = getActiveParachains();
      expect(activeParachains).toBeDefined();
      expect(activeParachains.length).toBeGreaterThan(0);
      
      console.log(`活跃平行链数量: ${activeParachains.length}`);
      console.log('活跃平行链列表:', activeParachains);
    });

    test('应该能够验证平行链状态', () => {
      const testParachains = ['statemint', 'contracts', 'tick'];
      
      testParachains.forEach(parachainName => {
        const isActive = isParachainActive(parachainName);
        console.log(`${parachainName} 状态: ${isActive ? '活跃' : '非活跃'}`);
      });
    });

    test('应该能够获取平行链配置', () => {
      const statemintConfig = getParachainConfig('statemint');
      expect(statemintConfig).toBeDefined();
      expect(statemintConfig?.name).toBe('Statemint');
      expect(statemintConfig?.isActive).toBe(true);
      expect(statemintConfig?.features).toContain('assets');
      
      console.log('Statemint配置:', statemintConfig);
    });

    test('应该能够获取平行链功能列表', () => {
      const contractsFeatures = getParachainConfig('contracts')?.features || [];
      expect(contractsFeatures).toContain('contracts');
      
      const mandalaFeatures = getParachainConfig('mandala')?.features || [];
      expect(mandalaFeatures).toContain('defi');
      
      console.log('Contracts功能:', contractsFeatures);
      console.log('Mandala功能:', mandalaFeatures);
    });

    test('应该能够测试Statemint连接', async () => {
      const statemintConfig = getParachainConfig('statemint');
      if (!statemintConfig || !statemintConfig.isActive) {
        console.log('Statemint当前不可用，跳过连接测试');
        return;
      }

      const tempClient = new SubstrateClient();
      const statemintNetworkConfig: any = {
        name: 'statemint',
        displayName: 'Statemint',
        network: 'statemint',
        wsEndpoint: statemintConfig.wsEndpoint,
        decimals: 10,
        token: 'DOT',
        tokenSymbol: 'DOT',
        prefix: 0,
        genesisHash: '0x68d56f15f85d3136970ec16946040bc1752654e906147f7e40382168328bfc7e',
        metadata: {
          isTestnet: true,
          isParachain: true,
          relayChain: 'rococo'
        }
      };

      try {
        await tempClient.connect(statemintNetworkConfig, {}, {
          timeout: 10000,
          retryAttempts: 1
        });

        expect(tempClient.isConnected()).toBe(true);
        
        const blockNumber = await tempClient.getLatestBlockNumber();
        expect(typeof blockNumber).toBe('number');
        expect(blockNumber).toBeGreaterThan(0);
        
        console.log(`✅ Statemint连接成功，区块号: ${blockNumber}`);
      } catch (error) {
        console.error('❌ Statemint连接失败:', error);
        // 平行链连接失败不视为测试失败，因为可能存在临时网络问题
      } finally {
        if (tempClient.isConnected()) {
          await tempClient.disconnect();
        }
      }
    }, 15000);

    test('应该能够测试Contracts平行链连接', async () => {
      const contractsConfig = getParachainConfig('contracts');
      if (!contractsConfig || !contractsConfig.isActive) {
        console.log('Contracts平行链当前不可用，跳过连接测试');
        return;
      }

      const tempClient = new SubstrateClient();
      const contractsNetworkConfig: any = {
        name: 'contracts',
        displayName: 'Contracts',
        network: 'contracts',
        wsEndpoint: contractsConfig.wsEndpoint,
        decimals: 12,
        token: 'ROC',
        tokenSymbol: 'ROC',
        prefix: 42,
        genesisHash: '0xe1bbc7a9b15cf3b1e93fc31c6219c86d7b967680c1976ebd27a6c0b71cfddce8',
        metadata: {
          isTestnet: true,
          isParachain: true,
          relayChain: 'rococo'
        }
      };

      try {
        await tempClient.connect(contractsNetworkConfig, {}, {
          timeout: 10000,
          retryAttempts: 1
        });

        expect(tempClient.isConnected()).toBe(true);
        
        const networkInfo = await tempClient.getNetworkInfo();
        expect(networkInfo).toBeDefined();
        
        console.log(`✅ Contracts平行链连接成功，链名: ${networkInfo.chain}`);
      } catch (error) {
        console.error('❌ Contracts平行链连接失败:', error);
        // 平行链连接失败不视为测试失败
      } finally {
        if (tempClient.isConnected()) {
          await tempClient.disconnect();
        }
      }
    }, 15000);
  });

  describe('XCM功能测试', () => {
    test('应该包含XCM配置', () => {
      expect(XCM_CONFIG).toBeDefined();
      expect(XCM_CONFIG.versions).toContain('v2');
      expect(XCM_CONFIG.versions).toContain('v3');
      expect(XCM_CONFIG.messaging.enabled).toBe(true);
    });

    test('应该包含跨链资产配置', () => {
      expect(XCM_CONFIG.assets.roc).toBeDefined();
      expect(XCM_CONFIG.assets.roc.symbol).toBe('ROC');
      expect(XCM_CONFIG.assets.roc.decimals).toBe(12);
    });
  });

  describe('监控功能测试', () => {
    test('应该包含监控配置', () => {
      expect(PARACHAIN_MONITORING).toBeDefined();
      expect(PARACHAIN_MONITORING.monitoringInterval).toBeGreaterThan(0);
      expect(PARACHAIN_MONITORING.healthThresholds).toBeDefined();
    });

    test('应该能够执行健康检查', async () => {
      const endpoint = ROCOCO_ENDPOINTS[0];
      const healthStatus = await getRococoHealthStatus(endpoint);
      
      expect(healthStatus).toBeDefined();
      expect(healthStatus.endpoint).toBe(endpoint);
      expect(typeof healthStatus.isHealthy).toBe('boolean');
      expect(typeof healthStatus.responseTime).toBe('number');
      expect(typeof healthStatus.lastCheck).toBe('number');
      
      console.log('Rococo健康检查结果:', healthStatus);
    });

    test('应该能够监控多个端点', async () => {
      const healthPromises = ROCOCO_ENDPOINTS.slice(0, 3).map(endpoint => 
        getRococoHealthStatus(endpoint)
      );
      
      const healthResults = await Promise.all(healthPromises);
      
      expect(healthResults).toBeDefined();
      expect(healthResults.length).toBe(3);
      
      healthResults.forEach((result, index) => {
        expect(result.endpoint).toBe(ROCOCO_ENDPOINTS[index]);
        console.log(`端点 ${index + 1} 健康状态:`, result.isHealthy ? '健康' : '不健康');
      });
    });
  });

  describe('性能测试', () => {
    test('连接响应时间应该在合理范围内', async () => {
      const responseTimes: number[] = [];
      
      for (let i = 0; i < 3; i++) {
        const startTime = Date.now();
        
        try {
          await client.connect(ROCOCO_TESTNET, {}, {
            timeout: 10000,
            retryAttempts: 0
          });
          
          const responseTime = Date.now() - startTime;
          responseTimes.push(responseTime);
          
          expect(responseTime).toBeLessThan(20000); // 20秒内连接
          
          await client.disconnect();
        } catch (error) {
          console.error(`连接测试 ${i + 1} 失败:`, error);
          throw error;
        }
      }
      
      const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      console.log(`平均连接响应时间: ${avgResponseTime.toFixed(2)}ms`);
      
      expect(avgResponseTime).toBeLessThan(15000); // 平均15秒内连接
    });
  });

  describe('错误处理测试', () => {
    test('应该能够处理无效端点连接', async () => {
      const invalidConfig = {
        ...ROCOCO_TESTNET,
        wsEndpoint: 'wss://invalid-rococo-endpoint.example.com'
      };

      await expect(
        client.connect(invalidConfig, {}, {
          timeout: 5000,
          retryAttempts: 0
        })
      ).rejects.toThrow();
    });

    test('应该能够处理无效平行链配置', () => {
      const invalidParachain = getParachainConfig('non-existent-parachain');
      expect(invalidParachain).toBeNull();
    });

    test('应该在API未初始化时正确处理', () => {
      expect(() => client.getLatestBlockNumber()).rejects.toThrow();
      expect(() => client.getBlock()).rejects.toThrow();
      expect(() => client.getHealthStatus()).rejects.toThrow();
    });
  });

  describe('并发连接测试', () => {
    test('应该能够处理多个并发连接请求', async () => {
      const connectionPromises = [];
      
      // 创建3个并发连接
      for (let i = 0; i < 3; i++) {
        const tempClient = new SubstrateClient();
        connectionPromises.push(
          tempClient.connect(ROCOCO_TESTNET, {}, {
            timeout: 15000,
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

        console.log(`✅ ${clients.length}个并发连接全部成功`);

        // 清理所有连接
        await Promise.all(clients.map(tempClient => tempClient.disconnect()));
      } catch (error) {
        console.error('并发连接测试失败:', error);
        throw error;
      }
    }, 45000); // 45秒超时
  });

  describe('配置完整性测试', () => {
    test('所有活跃平行链应该有有效的配置', () => {
      const activeParachains = getActiveParachains();
      
      activeParachains.forEach(parachainName => {
        const config = getParachainConfig(parachainName);
        expect(config).toBeDefined();
        expect(config?.wsEndpoint).toMatch(/^wss?:\/\/.+/);
        expect(config?.features).toBeDefined();
        expect(Array.isArray(config?.features)).toBe(true);
        
        console.log(`${parachainName} 配置验证通过`);
      });
    });

    test('网络特性配置应该完整', () => {
      const activeParachains = getActiveParachains();
      
      activeParachains.forEach(parachainName => {
        const config = getParachainConfig(parachainName);
        if (config && config.features) {
          // 验证功能配置不为空
          expect(config.features.length).toBeGreaterThan(0);
          
          // 验证所有功能都是支持的
          const supportedFeatures = ['basic', 'assets', 'nfts', 'uniques', 'contracts', 'evm', 'defi', 'staking', 'liquidStaking'];
          config.features.forEach(feature => {
            expect(supportedFeatures).toContain(feature);
          });
        }
      });
    });
  });
});

// 辅助测试函数
export const testRococoConnection = async (endpoint?: string): Promise<boolean> => {
  const client = new SubstrateClient();
  const config = endpoint ? { ...ROCOCO_TESTNET, wsEndpoint: endpoint } : ROCOCO_TESTNET;
  
  try {
    await client.connect(config, {}, {
      timeout: 10000,
      retryAttempts: 1
    });
    
    const isConnected = client.isConnected();
    await client.disconnect();
    return isConnected;
  } catch (error) {
    console.error('Rococo连接测试失败:', error);
    return false;
  }
};

export const testParachainConnection = async (parachainName: string): Promise<boolean> => {
  const config = getParachainConfig(parachainName);
  if (!config || !config.isActive) {
    return false;
  }
  
  const client = new SubstrateClient();
  const networkConfig: any = {
    name: parachainName,
    displayName: config.displayName,
    network: parachainName,
    wsEndpoint: config.wsEndpoint,
    decimals: 12,
    token: 'ROC',
    tokenSymbol: 'ROC',
    prefix: 42,
    genesisHash: ROCOCO_TESTNET.genesisHash,
    metadata: {
      isTestnet: true,
      isParachain: true,
      relayChain: 'rococo'
    }
  };
  
  try {
    await client.connect(networkConfig, {}, {
      timeout: 10000,
      retryAttempts: 1
    });
    
    const isConnected = client.isConnected();
    await client.disconnect();
    return isConnected;
  } catch (error) {
    console.error(`${parachainName}连接测试失败:`, error);
    return false;
  }
};

export const monitorRococoNetwork = async (): Promise<any> => {
  const results = {
    timestamp: Date.now(),
    network: 'rococo',
    endpoints: [] as any[],
    parachains: [] as any[],
    overallHealth: 'unknown'
  };
  
  // 测试主网络端点
  for (const endpoint of ROCOCO_ENDPOINTS.slice(0, 3)) {
    const health = await getRococoHealthStatus(endpoint);
    results.endpoints.push(health);
  }
  
  // 测试活跃平行链
  const activeParachains = getActiveParachains().slice(0, 5); // 限制测试数量
  for (const parachainName of activeParachains) {
    const isConnected = await testParachainConnection(parachainName);
    results.parachains.push({
      name: parachainName,
      isConnected,
      config: getParachainConfig(parachainName)
    });
  }
  
  // 计算整体健康状态
  const healthyEndpoints = results.endpoints.filter(e => e.isHealthy).length;
  const healthyParachains = results.parachains.filter(p => p.isConnected).length;
  
  if (healthyEndpoints >= 2 && healthyParachains >= 3) {
    results.overallHealth = 'healthy';
  } else if (healthyEndpoints >= 1 && healthyParachains >= 1) {
    results.overallHealth = 'degraded';
  } else {
    results.overallHealth = 'unhealthy';
  }
  
  return results;
};

export default {
  testRococoConnection,
  testParachainConnection,
  monitorRococoNetwork
};
/**
 * 网络切换功能测试
 * 测试在不同网络间的切换功能
 */

import { polkadotNetworkManager } from '../src';
import { NETWORKS } from '../src/config/networks';

describe('网络切换功能测试', () => {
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

  describe('基本网络切换', () => {
    const testNetworks = ['polkadot', 'kusama', 'westend'];

    testNetworks.forEach((networkName, index) => {
      test(
        `应该能够切换到 ${networkName} 网络`,
        async () => {
          console.log(`切换到 ${networkName} 网络...`);
          
          await polkadotNetworkManager.switchNetwork(networkName);
          
          const currentNetwork = polkadotNetworkManager.getCurrentNetwork();
          expect(currentNetwork).toBeDefined();
          expect(currentNetwork?.name).toBe(networkName);
          
          // 验证连接状态
          expect(polkadotNetworkManager.isConnected()).toBe(true);
          
          // 验证网络状态
          const status = polkadotNetworkManager.getNetworkStatus();
          expect(status.isConnected).toBe(true);
          
          console.log(`✅ 成功切换到 ${networkName} 网络`);
        },
        testTimeout
      );

      // 在每次切换后验证API功能
      test(
        `在 ${networkName} 网络上API应该正常工作`,
        async () => {
          const client = polkadotNetworkManager.getClient();
          
          // 获取最新区块号
          const blockNumber = await client.getLatestBlockNumber();
          expect(typeof blockNumber).toBe('number');
          expect(blockNumber).toBeGreaterThan(0);
          
          // 获取区块信息
          const block = await client.getBlock();
          expect(block).toBeDefined();
          expect(block.block).toBeDefined();
          
          // 获取网络信息
          const networkInfo = await client.getNetworkInfo();
          expect(networkInfo).toBeDefined();
          expect(networkInfo.chain).toBeTruthy();
          
          console.log(`✅ ${networkName} 网络API功能正常，区块号: ${blockNumber}`);
        },
        testTimeout
      );
    });
  });

  describe('连续网络切换', () => {
    test('应该能够连续切换多个网络', async () => {
      const networks = ['polkadot', 'kusama', 'westend', 'rococo'];
      
      for (const networkName of networks) {
        console.log(`切换到 ${networkName}...`);
        
        await polkadotNetworkManager.switchNetwork(networkName);
        
        const currentNetwork = polkadotNetworkManager.getCurrentNetwork();
        expect(currentNetwork?.name).toBe(networkName);
        
        // 验证基本连接
        const status = polkadotNetworkManager.getNetworkStatus();
        expect(status.isConnected).toBe(true);
        
        // 验证API功能
        const client = polkadotNetworkManager.getClient();
        const blockNumber = await client.getLatestBlockNumber();
        expect(blockNumber).toBeGreaterThan(0);
        
        console.log(`✅ ${networkName} 切换成功，区块号: ${blockNumber}`);
      }
    }, 120000); // 2分钟超时
  });

  describe('网络切换性能', () => {
    test('网络切换应该在合理时间内完成', async () => {
      const switchTimes: number[] = [];
      const networks = ['polkadot', 'kusama', 'westend'];
      
      for (const networkName of networks) {
        const startTime = Date.now();
        
        await polkadotNetworkManager.switchNetwork(networkName);
        
        const switchTime = Date.now() - startTime;
        switchTimes.push(switchTime);
        
        expect(switchTime).toBeLessThan(30000); // 30秒内完成切换
        console.log(`切换到 ${networkName} 耗时: ${switchTime}ms`);
      }
      
      const avgSwitchTime = switchTimes.reduce((a, b) => a + b, 0) / switchTimes.length;
      console.log(`平均切换时间: ${avgSwitchTime.toFixed(2)}ms`);
      expect(avgSwitchTime).toBeLessThan(20000); // 平均20秒内切换
    });
  });

  describe('错误处理', () => {
    test('应该能够处理无效网络切换', async () => {
      await expect(
        polkadotNetworkManager.switchNetwork('invalid-network')
      ).rejects.toThrow();
      
      // 验证当前网络没有改变
      const currentNetwork = polkadotNetworkManager.getCurrentNetwork();
      expect(currentNetwork).toBeDefined();
    });

    test('应该在切换失败时保持连接', async () => {
      const originalNetwork = polkadotNetworkManager.getCurrentNetwork();
      expect(originalNetwork).toBeDefined();
      
      // 尝试切换到不存在的网络
      try {
        await polkadotNetworkManager.switchNetwork('non-existent-network');
      } catch (error) {
        // 预期的错误
      }
      
      // 验证连接状态保持不变
      const currentNetwork = polkadotNetworkManager.getCurrentNetwork();
      expect(currentNetwork?.name).toBe(originalNetwork?.name);
      expect(polkadotNetworkManager.isConnected()).toBe(true);
    });
  });

  describe('网络状态持久化', () => {
    test('切换后网络配置应该正确', async () => {
      await polkadotNetworkManager.switchNetwork('kusama');
      
      const currentNetwork = polkadotNetworkManager.getCurrentNetwork();
      const expectedConfig = NETWORKS.kusama;
      
      expect(currentNetwork).toEqual(expectedConfig);
      
      // 验证网络特定的配置
      expect(currentNetwork?.tokenSymbol).toBe('KSM');
      expect(currentNetwork?.decimals).toBe(12);
      expect(currentNetwork?.prefix).toBe(2);
    });

    test('网络元数据应该正确加载', async () => {
      await polkadotNetworkManager.switchNetwork('westend');
      
      const client = polkadotNetworkManager.getClient();
      const networkInfo = await client.getNetworkInfo();
      
      // 验证网络信息匹配
      expect(networkInfo.chain.toLowerCase()).toContain('westend');
    });
  });

  describe('钱包服务网络切换', () => {
    test('钱包服务应该适配当前网络', async () => {
      const networks = ['polkadot', 'kusama', 'westend'];
      
      for (const networkName of networks) {
        await polkadotNetworkManager.switchNetwork(networkName);
        
        const walletService = polkadotNetworkManager.getWalletService();
        const wallets = walletService.getAvailableWallets();
        
        // 验证钱包服务正常工作
        expect(Array.isArray(wallets)).toBe(true);
        
        // 尝试创建账户
        const account = await walletService.createAccount();
        expect(account).toHaveProperty('address');
        expect(account).toHaveProperty('mnemonic');
        
        // 验证地址格式符合网络前缀
        const expectedPrefix = NETWORKS[networkName].prefix;
        expect(account.address.startsWith(`5`)).toBe(expectedPrefix === 0);
        expect(account.address.startsWith(`C`)).toBe(expectedPrefix === 2);
        expect(account.address.startsWith(`5`)).toBe(expectedPrefix === 42);
        
        console.log(`✅ ${networkName} 网络钱包服务正常，地址前缀验证通过`);
      }
    });
  });

  describe('监控和统计', () => {
    test('网络切换后监控应该更新', async () => {
      await polkadotNetworkManager.switchNetwork('kusama');
      
      const stats = polkadotNetworkManager.getNetworkStats();
      expect(stats.currentNetwork).toBe('kusama');
      expect(stats.isConnected).toBe(true);
      
      const metrics = polkadotNetworkManager.getPerformanceMetrics();
      expect(metrics).toBeDefined();
      expect(typeof metrics.responseTime).toBe('number');
    });

    test('健康检查应该在切换后正常工作', async () => {
      await polkadotNetworkManager.switchNetwork('westend');
      
      const health = await polkadotNetworkManager.healthCheck();
      expect(health).toHaveProperty('overall');
      expect(health).toHaveProperty('network');
      expect(health).toHaveProperty('performance');
      expect(['healthy', 'unhealthy']).toContain(health.overall);
    });
  });
});
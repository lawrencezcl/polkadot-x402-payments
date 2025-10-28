/**
 * 波卡网络系统测试
 */

import { polkadotNetworkManager } from '../src';
import { NETWORKS } from '../src/config/networks';

describe('Polkadot Network Manager', () => {
  beforeAll(async () => {
    // 初始化网络管理器
    await polkadotNetworkManager.initialize({
      timeout: 10000,
      retryAttempts: 2
    });
  });

  afterAll(async () => {
    // 清理资源
    await polkadotNetworkManager.disconnect();
  });

  describe('网络配置', () => {
    test('应该包含所有预定义网络', () => {
      expect(NETWORKS).toHaveProperty('polkadot');
      expect(NETWORKS).toHaveProperty('kusama');
      expect(NETWORKS).toHaveProperty('westend');
      expect(NETWORKS).toHaveProperty('rococo');
      expect(NETWORKS).toHaveProperty('statemine');
    });

    test('网络配置应该包含必要字段', () => {
      const polkadotConfig = NETWORKS.polkadot;
      
      expect(polkadotConfig).toHaveProperty('name');
      expect(polkadotConfig).toHaveProperty('displayName');
      expect(polkadotConfig).toHaveProperty('wsEndpoint');
      expect(polkadotConfig).toHaveProperty('tokenSymbol');
      expect(polkadotConfig).toHaveProperty('decimals');
      expect(polkadotConfig).toHaveProperty('prefix');
    });
  });

  describe('网络连接', () => {
    test('应该能够初始化', () => {
      expect(polkadotNetworkManager).toBeDefined();
      expect(polkadotNetworkManager.getClient()).toBeDefined();
      expect(polkadotNetworkManager.getMonitor()).toBeDefined();
      expect(polkadotNetworkManager.getWalletService()).toBeDefined();
    });

    test('应该能够检查连接状态', () => {
      const isConnected = polkadotNetworkManager.isConnected();
      expect(typeof isConnected).toBe('boolean');
    });

    test('应该能够获取网络状态', () => {
      const status = polkadotNetworkManager.getNetworkStatus();
      
      expect(status).toHaveProperty('isConnected');
      expect(status).toHaveProperty('isConnecting');
      expect(status).toHaveProperty('healthScore');
      expect(typeof status.healthScore).toBe('number');
      expect(status.healthScore).toBeGreaterThanOrEqual(0);
      expect(status.healthScore).toBeLessThanOrEqual(1);
    });
  });

  describe('网络监控', () => {
    test('应该能够获取性能指标', () => {
      const metrics = polkadotNetworkManager.getPerformanceMetrics();
      
      expect(metrics).toHaveProperty('responseTime');
      expect(metrics).toHaveProperty('throughput');
      expect(metrics).toHaveProperty('errorRate');
      expect(metrics).toHaveProperty('successRate');
      expect(metrics).toHaveProperty('lastUpdate');
      
      expect(typeof metrics.responseTime).toBe('number');
      expect(typeof metrics.errorRate).toBe('number');
      expect(typeof metrics.successRate).toBe('number');
    });

    test('应该能够获取网络统计信息', () => {
      const stats = polkadotNetworkManager.getNetworkStats();
      
      expect(stats).toHaveProperty('currentNetwork');
      expect(stats).toHaveProperty('isConnected');
      expect(stats).toHaveProperty('networkStatus');
      expect(stats).toHaveProperty('performanceMetrics');
      expect(stats).toHaveProperty('walletStats');
    });
  });

  describe('钱包服务', () => {
    test('应该能够获取钱包列表', () => {
      const wallet = polkadotNetworkManager.getWalletService();
      const wallets = wallet.getWallets();
      
      expect(Array.isArray(wallets)).toBe(true);
      expect(wallets.length).toBeGreaterThan(0);
    });

    test('应该能够获取可用钱包', () => {
      const wallet = polkadotNetworkManager.getWalletService();
      const availableWallets = wallet.getAvailableWallets();
      
      expect(Array.isArray(availableWallets)).toBe(true);
    });

    test('应该能够创建账户', async () => {
      const wallet = polkadotNetworkManager.getWalletService();
      
      const result = await wallet.createAccount();
      
      expect(result).toHaveProperty('address');
      expect(result).toHaveProperty('mnemonic');
      expect(typeof result.address).toBe('string');
      expect(typeof result.mnemonic).toBe('string');
      expect(result.address.length).toBeGreaterThan(0);
      expect(result.mnemonic.split(' ').length).toBeGreaterThan(10);
    });
  });

  describe('网络操作', () => {
    test('应该能够获取当前网络配置', () => {
      const network = polkadotNetworkManager.getCurrentNetwork();
      
      if (network) {
        expect(network).toHaveProperty('name');
        expect(network).toHaveProperty('displayName');
        expect(network).toHaveProperty('wsEndpoint');
      }
    });

    test('应该能够获取可用网络列表', () => {
      const networks = polkadotNetworkManager.getAvailableNetworks();
      
      expect(Array.isArray(networks)).toBe(true);
      expect(networks.length).toBeGreaterThan(0);
    });

    test('应该能够切换网络', async () => {
      const originalNetwork = polkadotNetworkManager.getCurrentNetwork();
      
      // 切换到 Kusama
      await polkadotNetworkManager.switchNetwork('kusama');
      
      const newNetwork = polkadotNetworkManager.getCurrentNetwork();
      expect(newNetwork?.name).toBe('kusama');
      
      // 切换回原网络
      if (originalNetwork) {
        await polkadotNetworkManager.switchNetwork(originalNetwork.name);
      }
    });
  });

  describe('健康检查', () => {
    test('应该能够执行健康检查', async () => {
      const health = await polkadotNetworkManager.healthCheck();
      
      expect(health).toHaveProperty('overall');
      expect(health).toHaveProperty('network');
      expect(health).toHaveProperty('performance');
      expect(health).toHaveProperty('client');
      expect(health).toHaveProperty('timestamp');
      
      expect(['healthy', 'unhealthy']).toContain(health.overall);
    });
  });

  describe('事件系统', () => {
    test('应该能够订阅事件', () => {
      const monitor = polkadotNetworkManager.getMonitor();
      let eventReceived = false;
      
      const callback = () => {
        eventReceived = true;
      };
      
      monitor.subscribe('testEvent', callback);
      expect(() => monitor.subscribe('testEvent', callback)).not.toThrow();
      
      // 清理
      monitor.unsubscribe('testEvent', callback);
    });

    test('应该能够取消订阅', () => {
      const monitor = polkadotNetworkManager.getMonitor();
      const callback = () => {};
      
      monitor.subscribe('testEvent', callback);
      expect(() => monitor.unsubscribe('testEvent', callback)).not.toThrow();
    });
  });

  describe('错误处理', () => {
    test('应该能够处理无效网络切换', async () => {
      await expect(
        polkadotNetworkManager.switchNetwork('invalid-network')
      ).rejects.toThrow();
    });

    test('应该能够处理无效地址余额查询', async () => {
      await expect(
        polkadotNetworkManager.getBalance('invalid-address')
      ).rejects.toThrow();
    });
  });
});

describe('缓存系统', () => {
  test('缓存管理器应该能够正常工作', () => {
    const { getCache } = require('../src/utils/cache');
    const cache = getCache();
    
    // 测试设置和获取
    cache.set('test-key', 'test-value');
    expect(cache.get('test-key')).toBe('test-value');
    
    // 测试存在性检查
    expect(cache.has('test-key')).toBe(true);
    expect(cache.has('non-existent-key')).toBe(false);
    
    // 测试删除
    expect(cache.delete('test-key')).toBe(true);
    expect(cache.get('test-key')).toBeUndefined();
  });
});

describe('网络配置验证', () => {
  test('所有网络配置应该有效', () => {
    Object.values(NETWORKS).forEach(network => {
      expect(network.name).toBeTruthy();
      expect(network.displayName).toBeTruthy();
      expect(network.wsEndpoint).toMatch(/^wss?:\/\//);
      expect(network.tokenSymbol).toBeTruthy();
      expect(typeof network.decimals).toBe('number');
      expect(typeof network.prefix).toBe('number');
    });
  });

  test('端点配置应该有效', () => {
    const { NETWORK_ENDPOINTS } = require('../src/config/networks');
    
    Object.values(NETWORK_ENDPOINTS).forEach(endpoints => {
      expect(Array.isArray(endpoints)).toBe(true);
      expect(endpoints.length).toBeGreaterThan(0);
      
      endpoints.forEach(endpoint => {
        expect(endpoint).toMatch(/^wss?:\/\//);
      });
    });
  });
});
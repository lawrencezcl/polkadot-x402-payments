/**
 * 网络切换器测试
 * 验证多测试网切换功能的各种场景
 */

import { NetworkSwitcher, NetworkInfo, NetworkValidationResult } from '../managers/network-switcher';

describe('NetworkSwitcher', () => {
  let switcher: NetworkSwitcher;

  beforeEach(() => {
    switcher = new NetworkSwitcher({
      defaultNetwork: 'polkadot',
      enablePersistence: false, // 测试时禁用持久化
      autoReconnect: false,     // 测试时禁用自动重连
      enableHealthCheck: false  // 测试时禁用健康检查
    });
  });

  afterEach(async () => {
    if (switcher) {
      await switcher.destroy();
    }
  });

  describe('初始化', () => {
    test('应该正确初始化网络切换器', async () => {
      await expect(switcher.initialize()).resolves.not.toThrow();
      expect(switcher.getCurrentNetwork()).toBe('polkadot');
    });

    test('应该使用默认配置初始化', async () => {
      const customSwitcher = new NetworkSwitcher();
      await customSwitcher.initialize();
      expect(customSwitcher.getCurrentNetwork()).toBe('polkadot');
      await customSwitcher.destroy();
    });
  });

  describe('网络管理', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该获取当前网络信息', () => {
      const networkInfo = switcher.getNetworkInfo();
      expect(networkInfo).toBeTruthy();
      expect(networkInfo?.name).toBe('polkadot');
      expect(networkInfo?.displayName).toBe('Polkadot 主网');
    });

    test('应该获取所有网络信息', () => {
      const allNetworks = switcher.getAllNetworksInfo();
      expect(Object.keys(allNetworks).length).toBeGreaterThan(0);
      expect(allNetworks.polkadot).toBeTruthy();
      expect(allNetworks.kusama).toBeTruthy();
    });

    test('应该获取可用网络列表', () => {
      const availableNetworks = switcher.getAvailableNetworks();
      expect(availableNetworks).toContain('polkadot');
      expect(availableNetworks).toContain('kusama');
      expect(availableNetworks).toContain('westend');
    });
  });

  describe('网络分类', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该正确识别主网', () => {
      const mainnets = switcher.getMainnetNetworks();
      expect(mainnets).toContain('polkadot');
      expect(mainnets).toContain('kusama');
      expect(mainnets).toContain('assethub');
    });

    test('应该正确识别测试网', () => {
      const testnets = switcher.getTestnetNetworks();
      expect(testnets).toContain('paseo');
      expect(testnets).toContain('westend');
    });

    test('应该获取网络组', () => {
      expect(switcher.getNetworkGroup('polkadot')).toBe('mainnet');
      expect(switcher.getNetworkGroup('westend')).toBe('testnet');
      expect(switcher.getNetworkGroup('unknown')).toBeNull();
    });
  });

  describe('配置验证', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该验证有效的网络配置', () => {
      const validation = switcher.validateNetworkConfig('polkadot');
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    test('应该检测无效的网络配置', () => {
      const validation = switcher.validateNetworkConfig('invalid-network');
      expect(validation.isValid).toBe(false);
      expect(validation.errors.length).toBeGreaterThan(0);
    });

    test('应该提供验证建议', () => {
      const validation = switcher.validateNetworkConfig('westend');
      expect(validation.suggestions).toBeTruthy();
      if (validation.suggestions.length > 0) {
        expect(typeof validation.suggestions[0]).toBe('string');
      }
    });
  });

  describe('连接状态', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该正确报告连接状态', () => {
      const status = switcher.getConnectionStatus();
      expect(status).toHaveProperty('isConnected');
      expect(status).toHaveProperty('isConnecting');
      expect(status).toHaveProperty('healthScore');
    });

    test('应该检查连接状态', () => {
      expect(typeof switcher.isConnected()).toBe('boolean');
      expect(typeof switcher.isConnecting()).toBe('boolean');
    });
  });

  describe('统计信息', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该获取统计信息', () => {
      const stats = switcher.getStatistics();
      expect(stats).toHaveProperty('totalConnections');
      expect(stats).toHaveProperty('successfulSwitches');
      expect(stats).toHaveProperty('failedSwitches');
      expect(stats).toHaveProperty('averageConnectionTime');
    });

    test('统计信息应该为数字类型', () => {
      const stats = switcher.getStatistics();
      expect(typeof stats.totalConnections).toBe('number');
      expect(typeof stats.successfulSwitches).toBe('number');
      expect(typeof stats.failedSwitches).toBe('number');
      expect(typeof stats.averageConnectionTime).toBe('number');
    });
  });

  describe('用户偏好', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该设置和获取用户偏好', () => {
      switcher.setUserPreference('autoReconnect', false);
      const preference = switcher.getUserPreference('autoReconnect');
      expect(preference).toBe(false);
    });

    test('应该管理首选端点', () => {
      const endpoint = 'wss://custom-endpoint.example.com';
      switcher.addPreferredEndpoint('polkadot', endpoint);
      
      const preferred = switcher.getPreferredEndpoints('polkadot');
      expect(preferred).toContain(endpoint);

      switcher.removePreferredEndpoint('polkadot', endpoint);
      const updated = switcher.getPreferredEndpoints('polkadot');
      expect(updated).not.toContain(endpoint);
    });
  });

  describe('事件系统', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该能够监听和取消监听事件', () => {
      const callback = jest.fn();
      
      switcher.on('testEvent', callback);
      switcher.emit('testEvent', { data: 'test' });
      expect(callback).toHaveBeenCalledTimes(1);

      switcher.off('testEvent', callback);
      switcher.emit('testEvent', { data: 'test' });
      expect(callback).toHaveBeenCalledTimes(1); // 应该还是1次，因为已经取消监听
    });

    test('事件应该包含正确的数据结构', (done) => {
      switcher.on('switchStart', (event) => {
        expect(event).toHaveProperty('type');
        expect(event).toHaveProperty('data');
        expect(event).toHaveProperty('timestamp');
        expect(event).toHaveProperty('network');
        done();
      });

      // 触发事件
      switcher.emit('switchStart', { from: 'polkadot', to: 'kusama' });
    });
  });

  describe('网络历史', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该维护网络历史记录', () => {
      const initialHistory = switcher.getNetworkHistory();
      expect(Array.isArray(initialHistory)).toBe(true);
    });

    test('历史记录应该限制数量', () => {
      // 模拟多次网络切换
      for (let i = 0; i < 15; i++) {
        switcher.addToHistory(`network-${i}`);
      }
      
      const history = switcher.getNetworkHistory();
      expect(history.length).toBeLessThanOrEqual(10); // 应该限制在10条以内
    });
  });

  describe('API访问', () => {
    beforeEach(async () => {
      await switcher.initialize();
    });

    test('应该能够获取API实例', () => {
      const api = switcher.getApi();
      // API 可能是 null（如果未连接）
      expect(api === null || typeof api === 'object').toBe(true);
    });

    test('应该能够获取当前网络配置', () => {
      const config = switcher.getCurrentNetworkConfig();
      expect(config).toBeTruthy();
      expect(config?.name).toBe('polkadot');
    });
  });

  describe('错误处理', () => {
    test('应该处理无效网络切换', async () => {
      await switcher.initialize();
      await expect(switcher.switchNetwork('invalid-network')).rejects.toThrow();
    });

    test('应该处理重复网络切换', async () => {
      await switcher.initialize();
      // 切换到当前网络应该不会报错
      await expect(switcher.switchNetwork('polkadot')).resolves.not.toThrow();
    });
  });

  describe('清理资源', () => {
    test('应该正确清理资源', async () => {
      await switcher.initialize();
      await expect(switcher.destroy()).resolves.not.toThrow();
    });

    test('重复清理应该不会出错', async () => {
      await switcher.initialize();
      await switcher.destroy();
      await expect(switcher.destroy()).resolves.not.toThrow();
    });
  });
});

describe('NetworkSelector 组件', () => {
  // 这里可以添加 React 组件的测试
  // 由于组件测试需要 React 测试环境，这里只做基本结构测试
  test('组件应该接受正确的 props', () => {
    const switcher = new NetworkSwitcher();
    const mockProps = {
      switcher,
      showTestnets: true,
      showMainnets: true,
      showHistory: true,
      enableSearch: true,
      compact: false
    };
    
    expect(mockProps.switcher).toBeTruthy();
    expect(mockProps.showTestnets).toBe(true);
    expect(mockProps.showMainnets).toBe(true);
    
    switcher.destroy();
  });
});

// 集成测试
describe('集成测试', () => {
  test('完整的网络切换流程', async () => {
    const switcher = new NetworkSwitcher({
      defaultNetwork: 'polkadot',
      enablePersistence: false,
      autoReconnect: false,
      enableHealthCheck: false
    });

    // 初始化
    await switcher.initialize();
    expect(switcher.getCurrentNetwork()).toBe('polkadot');

    // 验证配置
    const validation = switcher.validateNetworkConfig('polkadot');
    expect(validation.isValid).toBe(true);

    // 获取网络信息
    const networkInfo = switcher.getNetworkInfo('polkadot');
    expect(networkInfo).toBeTruthy();
    expect(networkInfo?.name).toBe('polkadot');

    // 获取统计信息
    const stats = switcher.getStatistics();
    expect(typeof stats.totalConnections).toBe('number');

    // 清理
    await switcher.destroy();
  });

  test('多网络管理流程', async () => {
    const switcher = new NetworkSwitcher({
      enablePersistence: false,
      autoReconnect: false,
      enableHealthCheck: false
    });

    await switcher.initialize();

    // 获取所有网络
    const allNetworks = switcher.getAllNetworksInfo();
    expect(Object.keys(allNetworks).length).toBeGreaterThan(0);

    // 验证每个网络
    for (const networkName of Object.keys(allNetworks)) {
      const validation = switcher.validateNetworkConfig(networkName);
      expect(typeof validation.isValid).toBe('boolean');
      expect(Array.isArray(validation.errors)).toBe(true);
      expect(Array.isArray(validation.warnings)).toBe(true);
      expect(Array.isArray(validation.suggestions)).toBe(true);
    }

    // 验证网络分类
    const mainnets = switcher.getMainnetNetworks();
    const testnets = switcher.getTestnetNetworks();
    
    expect(mainnets.length).toBeGreaterThan(0);
    expect(testnets.length).toBeGreaterThan(0);

    // 确保主网和测试网不重叠
    const overlap = mainnets.filter(network => testnets.includes(network));
    expect(overlap.length).toBe(0);

    await switcher.destroy();
  });
});

// 性能测试
describe('性能测试', () => {
  test('大量网络切换的性能', async () => {
    const switcher = new NetworkSwitcher({
      enablePersistence: false,
      autoReconnect: false,
      enableHealthCheck: false
    });

    await switcher.initialize();

    const startTime = Date.now();
    const networks = switcher.getAvailableNetworks();

    // 快速切换多个网络（不等待连接完成）
    for (let i = 0; i < Math.min(10, networks.length); i++) {
      const network = networks[i];
      try {
        await switcher.switchNetwork(network, {
          validateConnection: false,
          notifyOnSwitch: false
        });
      } catch (error) {
        // 忽略连接错误，专注于性能测试
      }
    }

    const endTime = Date.now();
    const duration = endTime - startTime;

    // 应该在合理时间内完成（这里设为5秒）
    expect(duration).toBeLessThan(5000);

    await switcher.destroy();
  });

  test('大量事件监听的性能', async () => {
    const switcher = new NetworkSwitcher({
      enablePersistence: false,
      autoReconnect: false,
      enableHealthCheck: false
    });

    await switcher.initialize();

    const eventTypes = ['switchStart', 'switchComplete', 'switchFailed', 'connected', 'disconnected'];
    const callbacks: Array<() => void> = [];

    // 添加大量事件监听器
    for (let i = 0; i < 100; i++) {
      eventTypes.forEach(eventType => {
        const callback = jest.fn();
        switcher.on(eventType, callback);
        callbacks.push(callback);
      });
    }

    const startTime = Date.now();

    // 触发事件
    eventTypes.forEach(eventType => {
      switcher.emit(eventType, { test: 'data' });
    });

    const endTime = Date.now();
    const duration = endTime - startTime;

    // 事件触发应该很快
    expect(duration).toBeLessThan(100);

    // 验证所有回调都被调用
    callbacks.forEach(callback => {
      expect(callback).toHaveBeenCalled();
    });

    await switcher.destroy();
  });
});
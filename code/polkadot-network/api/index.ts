/**
 * Polkadot API 集成模块入口
 * 导出所有API相关的类和功能
 */

export { PolkadotApiManager, createPolkadotApiManager } from './api-manager';
export { ConnectionManager } from './connection-manager';
export { ErrorHandler } from './error-handler';
export { ReconnectManager } from './reconnect-manager';

export * from './types';
export * from './examples';

// 便利函数
import { createPolkadotApiManager } from './api-manager';
import { NetworkConfig } from './types';

/**
 * 创建Polkadot主网API管理器
 */
export function createPolkadotApi(config?: Partial<NetworkConfig>): ReturnType<typeof createPolkadotApiManager> {
  const defaultConfig: NetworkConfig = {
    network: 'polkadot',
    wsUrl: 'wss://rpc.polkadot.io',
    wsOptions: {
      autoConnect: true,
      connectTimeout: 30000,
    },
    apiOptions: {
      timeout: 30000,
    },
    timeout: 30000,
    retryAttempts: 3,
    retryDelay: 1000,
    ...config,
  };
  
  return createPolkadotApiManager(defaultConfig);
}

/**
 * 创建Kusama网络API管理器
 */
export function createKusamaApi(config?: Partial<NetworkConfig>): ReturnType<typeof createPolkadotApiManager> {
  const defaultConfig: NetworkConfig = {
    network: 'kusama',
    wsUrl: 'wss://kusama-rpc.polkadot.io',
    wsOptions: {
      autoConnect: true,
      connectTimeout: 30000,
    },
    apiOptions: {
      timeout: 30000,
    },
    timeout: 30000,
    retryAttempts: 3,
    retryDelay: 1000,
    ...config,
  };
  
  return createPolkadotApiManager(defaultConfig);
}

/**
 * 创建Westend测试网API管理器
 */
export function createWestendApi(config?: Partial<NetworkConfig>): ReturnType<typeof createPolkadotApiManager> {
  const defaultConfig: NetworkConfig = {
    network: 'westend',
    wsUrl: 'wss://westend-rpc.polkadot.io',
    wsOptions: {
      autoConnect: true,
      connectTimeout: 30000,
    },
    apiOptions: {
      timeout: 30000,
    },
    timeout: 30000,
    retryAttempts: 3,
    retryDelay: 1000,
    ...config,
  };
  
  return createPolkadotApiManager(defaultConfig);
}

/**
 * 预设的网络配置
 */
export const NETWORK_CONFIGS = {
  polkadot: {
    network: 'polkadot',
    wsUrl: 'wss://rpc.polkadot.io',
    displayName: 'Polkadot Mainnet',
  },
  kusama: {
    network: 'kusama',
    wsUrl: 'wss://kusama-rpc.polkadot.io',
    displayName: 'Kusama Canary Network',
  },
  westend: {
    network: 'westend',
    wsUrl: 'wss://westend-rpc.polkadot.io',
    displayName: 'Westend Testnet',
  },
  rococo: {
    network: 'rococo',
    wsUrl: 'wss://rococo-rpc.polkadot.io',
    displayName: 'Rococo Testnet',
  },
} as const;

/**
 * 获取网络配置
 */
export function getNetworkConfig(network: keyof typeof NETWORK_CONFIGS): NetworkConfig {
  const config = NETWORK_CONFIGS[network];
  
  return {
    network: config.network,
    wsUrl: config.wsUrl,
    wsOptions: {
      autoConnect: true,
      connectTimeout: 30000,
    },
    apiOptions: {
      timeout: 30000,
    },
    timeout: 30000,
    retryAttempts: 3,
    retryDelay: 1000,
  };
}

/**
 * 创建多网络管理器
 */
export class MultiNetworkManager {
  private managers: Map<string, ReturnType<typeof createPolkadotApiManager>> = new Map();
  
  /**
   * 添加网络
   */
  async addNetwork(name: string, config: NetworkConfig): Promise<void> {
    const manager = createPolkadotApiManager(config);
    await manager.initialize();
    this.managers.set(name, manager);
  }
  
  /**
   * 获取网络管理器
   */
  getNetwork(name: string): ReturnType<typeof createPolkadotApiManager> | undefined {
    return this.managers.get(name);
  }
  
  /**
   * 切换网络
   */
  async switchNetwork(from: string, to: string): Promise<void> {
    const fromManager = this.managers.get(from);
    const toManager = this.managers.get(to);
    
    if (fromManager) {
      await fromManager.disconnect();
    }
    
    if (toManager) {
      await toManager.reconnect();
    }
  }
  
  /**
   * 获取所有网络
   */
  getAllNetworks(): string[] {
    return Array.from(this.managers.keys());
  }
  
  /**
   * 移除网络
   */
  async removeNetwork(name: string): Promise<void> {
    const manager = this.managers.get(name);
    if (manager) {
      await manager.destroy();
      this.managers.delete(name);
    }
  }
  
  /**
   * 清理所有网络
   */
  async destroy(): Promise<void> {
    const promises = Array.from(this.managers.values()).map(manager => 
      manager.destroy()
    );
    await Promise.all(promises);
    this.managers.clear();
  }
}
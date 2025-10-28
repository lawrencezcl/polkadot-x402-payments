/**
 * XCM跨链消息传输主配置文件
 * 为X402支付系统提供完整的跨链通信配置
 */

import { 
  CrossChainConfig,
  ChainConfig,
  RouteConfig,
  EncryptionConfig,
  SignatureConfig,
  MonitoringConfig,
  AlertThresholds
} from '../types/index.js';

export class XCMConfigManager {
  private config: CrossChainConfig;

  constructor() {
    this.config = this.loadDefaultConfig();
  }

  /**
   * 获取完整配置
   */
  getConfig(): CrossChainConfig {
    return { ...this.config };
  }

  /**
   * 更新链配置
   */
  updateChainConfig(chainId: string, chainConfig: Partial<ChainConfig>): void {
    const existingChain = this.config.chains.get(chainId);
    if (existingChain) {
      this.config.chains.set(chainId, { ...existingChain, ...chainConfig });
    } else {
      throw new Error(`未找到链配置: ${chainId}`);
    }
  }

  /**
   * 添加新链配置
   */
  addChainConfig(chainConfig: ChainConfig): void {
    this.config.chains.set(chainConfig.id, chainConfig);
  }

  /**
   * 移除链配置
   */
  removeChainConfig(chainId: string): void {
    this.config.chains.delete(chainId);
  }

  /**
   * 获取链配置
   */
  getChainConfig(chainId: string): ChainConfig | undefined {
    return this.config.chains.get(chainId);
  }

  /**
   * 获取所有链配置
   */
  getAllChainConfigs(): ChainConfig[] {
    return Array.from(this.config.chains.values());
  }

  /**
   * 更新路由配置
   */
  updateRouteConfig(routeId: string, routeConfig: Partial<RouteConfig>): void {
    const existingRoute = this.config.routes.get(routeId);
    if (existingRoute) {
      this.config.routes.set(routeId, { ...existingRoute, ...routeConfig });
    } else {
      throw new Error(`未找到路由配置: ${routeId}`);
    }
  }

  /**
   * 添加新路由配置
   */
  addRouteConfig(routeConfig: RouteConfig): void {
    const routeId = this.generateRouteId(routeConfig);
    this.config.routes.set(routeId, routeConfig);
  }

  /**
   * 移除路由配置
   */
  removeRouteConfig(routeId: string): void {
    this.config.routes.delete(routeId);
  }

  /**
   * 获取路由配置
   */
  getRouteConfig(routeId: string): RouteConfig | undefined {
    return this.config.routes.get(routeId);
  }

  /**
   * 获取所有路由配置
   */
  getAllRouteConfigs(): RouteConfig[] {
    return Array.from(this.config.routes.values());
  }

  /**
   * 更新加密配置
   */
  updateEncryptionConfig(config: Partial<EncryptionConfig>): void {
    this.config.encryption = { ...this.config.encryption, ...config };
  }

  /**
   * 获取加密配置
   */
  getEncryptionConfig(): EncryptionConfig {
    return { ...this.config.encryption };
  }

  /**
   * 更新签名配置
   */
  updateSignatureConfig(config: Partial<SignatureConfig>): void {
    this.config.signature = { ...this.config.signature, ...config };
  }

  /**
   * 获取签名配置
   */
  getSignatureConfig(): SignatureConfig {
    return { ...this.config.signature };
  }

  /**
   * 更新监控配置
   */
  updateMonitoringConfig(config: Partial<MonitoringConfig>): void {
    this.config.monitoring = { ...this.config.monitoring, ...config };
  }

  /**
   * 获取监控配置
   */
  getMonitoringConfig(): MonitoringConfig {
    return { ...this.config.monitoring };
  }

  /**
   * 验证配置
   */
  validateConfig(): ValidationResult {
    const errors: string[] = [];

    // 验证链配置
    if (this.config.chains.size === 0) {
      errors.push('至少需要配置一条链');
    }

    this.config.chains.forEach((chain, chainId) => {
      if (!chain.id || !chain.name || !chain.endpoint) {
        errors.push(`链配置不完整: ${chainId}`);
      }
    });

    // 验证路由配置
    if (this.config.routes.size === 0) {
      errors.push('至少需要配置一条路由');
    }

    this.config.routes.forEach((route, routeId) => {
      if (!route.source || !route.destination) {
        errors.push(`路由配置不完整: ${routeId}`);
      }
    });

    // 验证加密配置
    if (!this.config.encryption.algorithm || !this.config.encryption.keySize) {
      errors.push('加密配置不完整');
    }

    // 验证签名配置
    if (!this.config.signature.algorithm || !this.config.signature.curve) {
      errors.push('签名配置不完整');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 导出配置
   */
  exportConfig(): string {
    return JSON.stringify(this.config, null, 2);
  }

  /**
   * 导入配置
   */
  importConfig(configJson: string): void {
    try {
      const importedConfig = JSON.parse(configJson);
      this.config = { ...this.config, ...importedConfig };
    } catch (error) {
      throw new Error(`配置导入失败: ${error.message}`);
    }
  }

  /**
   * 重置为默认配置
   */
  resetToDefault(): void {
    this.config = this.loadDefaultConfig();
  }

  /**
   * 加载默认配置
   */
  private loadDefaultConfig(): CrossChainConfig {
    return {
      chains: new Map([
        ['polkadot', this.createPolkadotConfig()],
        ['kusama', this.createKusamaConfig()],
        ['statemint', this.createStatemintConfig()]
      ]),
      routes: new Map([
        ['polkadot_to_kusama', this.createPolkadotToKusamaRoute()],
        ['kusama_to_polkadot', this.createKusamaToPolkadotRoute()],
        ['polkadot_to_statemint', this.createPolkadotToStatemintRoute()],
        ['statemint_to_polkadot', this.createStatemintToPolkadotRoute()]
      ]),
      encryption: {
        algorithm: 'AES-GCM',
        keySize: 256,
        ivSize: 12,
        mode: 'AES-GCM',
        padding: 'PKCS7'
      },
      signature: {
        algorithm: 'ECDSA',
        curve: 'P-256',
        hashAlgorithm: 'SHA-256',
        keySize: 256
      },
      monitoring: {
        enabled: true,
        interval: 5000,
        retention: 7 * 24 * 60 * 60 * 1000, // 7天
        alertThresholds: {
          latency: 5000,
          failureRate: 10,
          queueSize: 500,
          errorRate: 5
        }
      }
    };
  }

  /**
   * 创建Polkadot配置
   */
  private createPolkadotConfig(): ChainConfig {
    return {
      id: 'polkadot',
      name: 'Polkadot',
      type: 'relay',
      endpoint: 'wss://rpc.polkadot.io',
      wsEndpoint: 'wss://rpc.polkadot.io',
      ss58Format: 0,
      decimals: 10,
      token: 'DOT',
      blockTime: 6000,
      finality: 1,
      maxMessageSize: 1024 * 1024,
      supportedAssets: ['DOT']
    };
  }

  /**
   * 创建Kusama配置
   */
  private createKusamaConfig(): ChainConfig {
    return {
      id: 'kusama',
      name: 'Kusama',
      type: 'relay',
      endpoint: 'wss://kusama-rpc.polkadot.io',
      wsEndpoint: 'wss://kusama-rpc.polkadot.io',
      ss58Format: 2,
      decimals: 12,
      token: 'KSM',
      blockTime: 6000,
      finality: 1,
      maxMessageSize: 1024 * 1024,
      supportedAssets: ['KSM']
    };
  }

  /**
   * 创建Statemint配置
   */
  private createStatemintConfig(): ChainConfig {
    return {
      id: 'statemint',
      name: 'Statemint',
      type: 'parachain',
      endpoint: 'wss://statemint-rpc.polkadot.io',
      wsEndpoint: 'wss://statemint-rpc.polkadot.io',
      ss58Format: 42,
      decimals: 10,
      token: 'DOT',
      blockTime: 12000,
      finality: 1,
      maxMessageSize: 1024 * 1024,
      supportedAssets: ['DOT', 'USDT', 'USDC']
    };
  }

  /**
   * 创建Polkadot到Kusama的路由
   */
  private createPolkadotToKusamaRoute(): RouteConfig {
    return {
      source: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        relayChain: 'polkadot'
      },
      destination: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        relayChain: 'kusama'
      },
      path: [],
      weight: 100,
      latency: 8000,
      reliability: 95,
      cost: 50
    };
  }

  /**
   * 创建Kusama到Polkadot的路由
   */
  private createKusamaToPolkadotRoute(): RouteConfig {
    return {
      source: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        relayChain: 'kusama'
      },
      destination: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        relayChain: 'polkadot'
      },
      path: [],
      weight: 100,
      latency: 8000,
      reliability: 95,
      cost: 50
    };
  }

  /**
   * 创建Polkadot到Statemint的路由
   */
  private createPolkadotToStatemintRoute(): RouteConfig {
    return {
      source: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        relayChain: 'polkadot'
      },
      destination: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        parachainId: 1000,
        relayChain: 'polkadot'
      },
      path: [],
      weight: 80,
      latency: 5000,
      reliability: 98,
      cost: 30
    };
  }

  /**
   * 创建Statemint到Polkadot的路由
   */
  private createStatemintToPolkadotRoute(): RouteConfig {
    return {
      source: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        parachainId: 1000,
        relayChain: 'polkadot'
      },
      destination: {
        accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
        relayChain: 'polkadot'
      },
      path: [],
      weight: 80,
      latency: 5000,
      reliability: 98,
      cost: 30
    };
  }

  /**
   * 生成路由ID
   */
  private generateRouteId(route: RouteConfig): string {
    const sourceId = route.source.parachainId ? 
      `para_${route.source.parachainId}` : 
      `relay_${route.source.relayChain}`;
    const destId = route.destination.parachainId ? 
      `para_${route.destination.parachainId}` : 
      `relay_${route.destination.relayChain}`;
    
    return `${sourceId}_to_${destId}`;
  }
}

/**
 * 验证结果
 */
interface ValidationResult {
  valid: boolean;
  errors: string[];
}
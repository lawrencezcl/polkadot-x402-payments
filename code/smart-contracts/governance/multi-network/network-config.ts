/**
 * 网络配置接口
 */
export interface NetworkConfig {
  rpc: string;
  chainId: number;
  contracts: {
    governance: string;
    multisig: string;
    emergency: string;
    permission: string;
  };
  metadata: {
    name: string;
    symbol: string;
    decimals: number;
    explorer: string;
  };
}

/**
 * 网络状态接口
 */
export interface NetworkStatus {
  chainId: number;
  isConnected: boolean;
  blockNumber: number;
  gasPrice: string;
  lastUpdate: number;
  error?: string;
}

/**
 * 权限级别枚举
 */
export enum PermissionLevel {
  NONE = 0,
  READ = 1,
  WRITE = 2,
  ADMIN = 3,
  SUPER_ADMIN = 4
}

/**
 * 权限操作枚举
 */
export enum PermissionAction {
  READ_CONTRACT = 'read_contract',
  WRITE_CONTRACT = 'write_contract',
  UPGRADE_CONTRACT = 'upgrade_contract',
  EMERGENCY_STOP = 'emergency_stop',
  GRANT_PERMISSION = 'grant_permission',
  REVOKE_PERMISSION = 'revoke_permission',
  CREATE_PROPOSAL = 'create_proposal',
  VOTE = 'vote',
  EXECUTE = 'execute'
}

/**
 * 网络权限配置
 */
export interface NetworkPermission {
  networkId: number;
  address: string;
  level: PermissionLevel;
  actions: PermissionAction[];
  grantedBy: string;
  grantedAt: number;
  expiresAt?: number;
  metadata?: Record<string, any>;
}

/**
 * 跨网络权限同步配置
 */
export interface CrossNetworkSyncConfig {
  enabled: boolean;
  networks: number[];
  syncInterval: number;
  conflictResolution: 'first' | 'latest' | 'majority';
}

/**
 * 网络配置管理器
 */
export class NetworkConfigManager {
  private networks: Map<number, NetworkConfig> = new Map();
  private permissions: Map<number, NetworkPermission[]> = new Map();
  private syncConfig: CrossNetworkSyncConfig;

  constructor(config: {
    networks: Record<string, NetworkConfig>;
    syncConfig?: Partial<CrossNetworkSyncConfig>;
  }) {
    // 初始化网络配置
    Object.entries(config.networks).forEach(([name, networkConfig]) => {
      this.networks.set(networkConfig.chainId, networkConfig);
    });

    // 初始化同步配置
    this.syncConfig = {
      enabled: true,
      networks: Array.from(this.networks.keys()),
      syncInterval: 30000, // 30秒
      conflictResolution: 'majority',
      ...config.syncConfig
    };
  }

  /**
   * 获取网络配置
   */
  getNetworkConfig(chainId: number): NetworkConfig | undefined {
    return this.networks.get(chainId);
  }

  /**
   * 获取所有网络配置
   */
  getAllNetworks(): NetworkConfig[] {
    return Array.from(this.networks.values());
  }

  /**
   * 添加网络配置
   */
  addNetwork(config: NetworkConfig): void {
    this.networks.set(config.chainId, config);
    if (this.syncConfig.enabled && !this.syncConfig.networks.includes(config.chainId)) {
      this.syncConfig.networks.push(config.chainId);
    }
  }

  /**
   * 移除网络配置
   */
  removeNetwork(chainId: number): void {
    this.networks.delete(chainId);
    this.syncConfig.networks = this.syncConfig.networks.filter(id => id !== chainId);
  }

  /**
   * 获取网络权限
   */
  getNetworkPermissions(chainId: number): NetworkPermission[] {
    return this.permissions.get(chainId) || [];
  }

  /**
   * 添加网络权限
   */
  addNetworkPermission(permission: NetworkPermission): void {
    const permissions = this.permissions.get(permission.networkId) || [];
    permissions.push(permission);
    this.permissions.set(permission.networkId, permissions);
  }

  /**
   * 移除网络权限
   */
  removeNetworkPermission(networkId: number, address: string): void {
    const permissions = this.permissions.get(networkId) || [];
    const filtered = permissions.filter(p => p.address !== address);
    this.permissions.set(networkId, filtered);
  }

  /**
   * 检查权限
   */
  checkPermission(
    chainId: number,
    address: string,
    action: PermissionAction
  ): boolean {
    const permissions = this.getNetworkPermissions(chainId);
    const now = Date.now();

    const validPermissions = permissions.filter(p => 
      p.address === address &&
      p.actions.includes(action) &&
      (!p.expiresAt || p.expiresAt > now)
    );

    return validPermissions.length > 0;
  }

  /**
   * 获取权限级别
   */
  getPermissionLevel(chainId: number, address: string): PermissionLevel {
    const permissions = this.getNetworkPermissions(chainId);
    const now = Date.now();

    const validPermissions = permissions.filter(p => 
      p.address === address &&
      (!p.expiresAt || p.expiresAt > now)
    );

    if (validPermissions.length === 0) {
      return PermissionLevel.NONE;
    }

    return Math.max(...validPermissions.map(p => p.level));
  }

  /**
   * 同步跨网络权限
   */
  async syncCrossNetworkPermissions(): Promise<void> {
    if (!this.syncConfig.enabled || this.syncConfig.networks.length < 2) {
      return;
    }

    try {
      // 收集所有网络的权限
      const allPermissions: Map<number, NetworkPermission[]> = new Map();
      
      for (const chainId of this.syncConfig.networks) {
        allPermissions.set(chainId, this.getNetworkPermissions(chainId));
      }

      // 解决权限冲突
      const resolvedPermissions = this.resolvePermissionConflicts(allPermissions);

      // 应用同步后的权限
      for (const [chainId, permissions] of resolvedPermissions.entries()) {
        this.permissions.set(chainId, permissions);
      }

      console.log(`跨网络权限同步完成，涉及 ${this.syncConfig.networks.length} 个网络`);
    } catch (error) {
      console.error('跨网络权限同步失败:', error);
      throw error;
    }
  }

  /**
   * 解决权限冲突
   */
  private resolvePermissionConflicts(
    allPermissions: Map<number, NetworkPermission[]>
  ): Map<number, NetworkPermission[]> {
    const resolved = new Map<number, NetworkPermission[]>();

    // 按地址分组权限
    const permissionsByAddress: Map<string, Map<number, NetworkPermission>> = new Map();

    for (const [chainId, permissions] of allPermissions.entries()) {
      for (const permission of permissions) {
        if (!permissionsByAddress.has(permission.address)) {
          permissionsByAddress.set(permission.address, new Map());
        }
        permissionsByAddress.get(permission.address)!.set(chainId, permission);
      }
    }

    // 为每个地址解决冲突
    for (const [address, chainPermissions] of permissionsByAddress.entries()) {
      const networks = Array.from(chainPermissions.keys());
      
      for (const networkId of this.syncConfig.networks) {
        if (chainPermissions.has(networkId)) {
          // 该网络有权限设置
          if (!resolved.has(networkId)) {
            resolved.set(networkId, []);
          }
          resolved.get(networkId)!.push(chainPermissions.get(networkId)!);
        } else if (this.syncConfig.conflictResolution !== 'first') {
          // 该网络没有权限设置，需要同步
          const otherNetwork = networks.find(id => id !== networkId);
          if (otherNetwork) {
            const sourcePermission = chainPermissions.get(otherNetwork)!;
            const syncedPermission: NetworkPermission = {
              ...sourcePermission,
              networkId,
              grantedBy: 'cross_network_sync',
              grantedAt: Date.now(),
              metadata: {
                ...sourcePermission.metadata,
                syncedFrom: otherNetwork,
                syncReason: 'cross_network_sync'
              }
            };

            if (!resolved.has(networkId)) {
              resolved.set(networkId, []);
            }
            resolved.get(networkId)!.push(syncedPermission);
          }
        }
      }
    }

    return resolved;
  }

  /**
   * 更新同步配置
   */
  updateSyncConfig(config: Partial<CrossNetworkSyncConfig>): void {
    this.syncConfig = { ...this.syncConfig, ...config };
  }

  /**
   * 获取同步配置
   */
  getSyncConfig(): CrossNetworkSyncConfig {
    return { ...this.syncConfig };
  }

  /**
   * 导出配置
   */
  exportConfig(): {
    networks: Record<string, NetworkConfig>;
    permissions: Record<number, NetworkPermission[]>;
    syncConfig: CrossNetworkSyncConfig;
  } {
    const networks: Record<string, NetworkConfig> = {};
    for (const [chainId, config] of this.networks.entries()) {
      networks[`network_${chainId}`] = config;
    }

    const permissions: Record<number, NetworkPermission[]> = {};
    for (const [chainId, perms] of this.permissions.entries()) {
      permissions[chainId] = perms;
    }

    return {
      networks,
      permissions,
      syncConfig: this.syncConfig
    };
  }

  /**
   * 导入配置
   */
  importConfig(config: {
    networks?: Record<string, NetworkConfig>;
    permissions?: Record<number, NetworkPermission[]>;
    syncConfig?: CrossNetworkSyncConfig;
  }): void {
    if (config.networks) {
      Object.entries(config.networks).forEach(([name, networkConfig]) => {
        this.addNetwork(networkConfig);
      });
    }

    if (config.permissions) {
      Object.entries(config.permissions).forEach(([chainId, permissions]) => {
        this.permissions.set(Number(chainId), permissions);
      });
    }

    if (config.syncConfig) {
      this.updateSyncConfig(config.syncConfig);
    }
  }
}
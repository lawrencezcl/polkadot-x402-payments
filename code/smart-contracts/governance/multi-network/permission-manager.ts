import { NetworkManager } from './network-manager';
import { 
  NetworkPermission, 
  PermissionLevel, 
  PermissionAction,
  CrossNetworkSyncConfig 
} from './network-config';

/**
 * 权限检查结果
 */
export interface PermissionCheckResult {
  allowed: boolean;
  level: PermissionLevel;
  reason?: string;
  expiresAt?: number;
}

/**
 * 权限变更事件
 */
export interface PermissionChangeEvent {
  type: 'granted' | 'revoked' | 'expired';
  permission: NetworkPermission;
  timestamp: number;
  transactionHash?: string;
}

/**
 * 权限审计日志
 */
export interface PermissionAuditLog {
  id: string;
  chainId: number;
  address: string;
  action: PermissionAction;
  result: 'granted' | 'denied' | 'revoked';
  reason: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

/**
 * 权限管理器
 */
export class PermissionManager {
  private networkManager: NetworkManager;
  private permissions: Map<number, Map<string, NetworkPermission>> = new Map();
  private auditLogs: PermissionAuditLog[] = [];
  private eventListeners: Map<string, Set<Function>> = new Map();

  constructor(networkManager: NetworkManager) {
    this.networkManager = networkManager;
    this.initializeDefaultPermissions();
  }

  /**
   * 初始化默认权限
   */
  private initializeDefaultPermissions(): void {
    // 为每个网络初始化权限存储
    const networkConfigs = this.networkManager.getAllNetworkConfigs();
    networkConfigs.forEach(config => {
      this.permissions.set(config.chainId, new Map());
    });
  }

  /**
   * 检查权限
   */
  async checkPermission(
    chainId: number,
    address: string,
    action: PermissionAction,
    context?: Record<string, any>
  ): Promise<PermissionCheckResult> {
    const permission = this.getPermission(chainId, address);
    const now = Date.now();

    // 检查权限是否存在
    if (!permission) {
      this.logAudit(chainId, address, action, 'denied', '权限不存在');
      return {
        allowed: false,
        level: PermissionLevel.NONE,
        reason: '权限不存在'
      };
    }

    // 检查权限是否过期
    if (permission.expiresAt && permission.expiresAt <= now) {
      this.logAudit(chainId, address, action, 'denied', '权限已过期');
      return {
        allowed: false,
        level: PermissionLevel.NONE,
        reason: '权限已过期',
        expiresAt: permission.expiresAt
      };
    }

    // 检查权限级别
    if (permission.level < this.getRequiredLevel(action)) {
      this.logAudit(chainId, address, action, 'denied', '权限级别不足');
      return {
        allowed: false,
        level: permission.level,
        reason: '权限级别不足'
      };
    }

    // 检查具体操作权限
    if (!permission.actions.includes(action)) {
      this.logAudit(chainId, address, action, 'denied', '没有执行此操作的权限');
      return {
        allowed: false,
        level: permission.level,
        reason: '没有执行此操作的权限'
      };
    }

    // 记录成功日志
    this.logAudit(chainId, address, action, 'granted', '权限检查通过');

    return {
      allowed: true,
      level: permission.level,
      expiresAt: permission.expiresAt
    };
  }

  /**
   * 授予权限
   */
  async grantPermission(
    chainId: number,
    address: string,
    actions: PermissionAction[],
    level: PermissionLevel = PermissionLevel.WRITE,
    grantedBy: string,
    expiresAt?: number,
    metadata?: Record<string, any>
  ): Promise<NetworkPermission> {
    // 验证授权者权限
    const grantorPermission = await this.checkPermission(
      chainId, 
      grantedBy, 
      PermissionAction.GRANT_PERMISSION
    );

    if (!grantorPermission.allowed) {
      throw new Error('授权者没有授予权限的权限');
    }

    // 创建权限记录
    const permission: NetworkPermission = {
      networkId: chainId,
      address,
      level,
      actions,
      grantedBy,
      grantedAt: Date.now(),
      expiresAt,
      metadata: {
        ...metadata,
        grantedByAddress: grantedBy
      }
    };

    // 存储权限
    if (!this.permissions.has(chainId)) {
      this.permissions.set(chainId, new Map());
    }
    this.permissions.get(chainId)!.set(address, permission);

    // 触发权限变更事件
    this.emitEvent('permissionChanged', {
      type: 'granted',
      permission,
      timestamp: Date.now()
    });

    // 记录审计日志
    this.logAudit(chainId, address, PermissionAction.GRANT_PERMISSION, 'granted', 
      `权限授予: ${actions.join(', ')}`);

    return permission;
  }

  /**
   * 撤销权限
   */
  async revokePermission(
    chainId: number,
    address: string,
    actions?: PermissionAction[],
    revokedBy: string,
    reason?: string
  ): Promise<void> {
    // 验证撤销者权限
    const revokerPermission = await this.checkPermission(
      chainId,
      revokedBy,
      PermissionAction.REVOKE_PERMISSION
    );

    if (!revokerPermission.allowed) {
      throw new Error('撤销者没有撤销权限的权限');
    }

    const currentPermission = this.getPermission(chainId, address);
    if (!currentPermission) {
      throw new Error('要撤销的权限不存在');
    }

    if (actions && actions.length > 0) {
      // 部分撤销 - 移除指定的权限操作
      const remainingActions = currentPermission.actions.filter(
        action => !actions.includes(action)
      );

      if (remainingActions.length === 0) {
        // 全部撤销
        this.permissions.get(chainId)!.delete(address);
      } else {
        // 更新权限
        const updatedPermission: NetworkPermission = {
          ...currentPermission,
          actions: remainingActions
        };
        this.permissions.get(chainId)!.set(address, updatedPermission);
      }
    } else {
      // 全部撤销
      this.permissions.get(chainId)!.delete(address);
    }

    // 触发权限变更事件
    this.emitEvent('permissionChanged', {
      type: 'revoked',
      permission: currentPermission,
      timestamp: Date.now()
    });

    // 记录审计日志
    this.logAudit(chainId, address, PermissionAction.REVOKE_PERMISSION, 'revoked', 
      reason || '权限撤销');
  }

  /**
   * 获取权限
   */
  getPermission(chainId: number, address: string): NetworkPermission | undefined {
    const networkPermissions = this.permissions.get(chainId);
    return networkPermissions?.get(address);
  }

  /**
   * 获取所有权限
   */
  getAllPermissions(chainId: number): NetworkPermission[] {
    const networkPermissions = this.permissions.get(chainId);
    return networkPermissions ? Array.from(networkPermissions.values()) : [];
  }

  /**
   * 获取权限级别
   */
  getPermissionLevel(chainId: number, address: string): PermissionLevel {
    const permission = this.getPermission(chainId, address);
    return permission?.level || PermissionLevel.NONE;
  }

  /**
   * 检查权限是否包含指定操作
   */
  hasAction(chainId: number, address: string, action: PermissionAction): boolean {
    const permission = this.getPermission(chainId, address);
    return permission?.actions.includes(action) || false;
  }

  /**
   * 批量权限检查
   */
  async batchCheckPermissions(
    requests: Array<{
      chainId: number;
      address: string;
      action: PermissionAction;
      context?: Record<string, any>;
    }>
  ): Promise<PermissionCheckResult[]> {
    return Promise.all(
      requests.map(request => 
        this.checkPermission(
          request.chainId,
          request.address,
          request.action,
          request.context
        )
      )
    );
  }

  /**
   * 跨网络权限同步
   */
  async syncPermissionsAcrossNetworks(
    sourceChainId: number,
    targetChainIds: number[],
    address: string,
    syncActions: PermissionAction[]
  ): Promise<void> {
    const sourcePermission = this.getPermission(sourceChainId, address);
    if (!sourcePermission) {
      throw new Error('源网络权限不存在');
    }

    for (const targetChainId of targetChainIds) {
      if (targetChainId === sourceChainId) continue;

      // 检查目标网络是否已存在权限
      const existingPermission = this.getPermission(targetChainId, address);
      
      if (existingPermission) {
        // 合并权限
        const mergedActions = Array.from(new Set([
          ...existingPermission.actions,
          ...syncActions
        ]));

        const mergedPermission: NetworkPermission = {
          ...existingPermission,
          actions: mergedActions,
          level: Math.max(existingPermission.level, sourcePermission.level),
          metadata: {
            ...existingPermission.metadata,
            syncedFrom: sourceChainId,
            syncActions
          }
        };

        this.permissions.get(targetChainId)!.set(address, mergedPermission);
      } else {
        // 创建新权限
        const syncedPermission: NetworkPermission = {
          ...sourcePermission,
          networkId: targetChainId,
          actions: syncActions,
          metadata: {
            ...sourcePermission.metadata,
            syncedFrom: sourceChainId,
            syncActions
          }
        };

        if (!this.permissions.has(targetChainId)) {
          this.permissions.set(targetChainId, new Map());
        }
        this.permissions.get(targetChainId)!.set(address, syncedPermission);
      }

      // 记录审计日志
      this.logAudit(targetChainId, address, PermissionAction.GRANT_PERMISSION, 'granted',
        `从网络 ${sourceChainId} 同步权限: ${syncActions.join(', ')}`);
    }
  }

  /**
   * 获取审计日志
   */
  getAuditLogs(
    chainId?: number,
    address?: string,
    limit?: number
  ): PermissionAuditLog[] {
    let logs = this.auditLogs;

    if (chainId !== undefined) {
      logs = logs.filter(log => log.chainId === chainId);
    }

    if (address) {
      logs = logs.filter(log => log.address === address);
    }

    if (limit) {
      logs = logs.slice(-limit);
    }

    return logs;
  }

  /**
   * 导出权限数据
   */
  exportPermissions(): {
    permissions: Record<number, NetworkPermission[]>;
    auditLogs: PermissionAuditLog[];
  } {
    const permissions: Record<number, NetworkPermission[]> = {};
    
    for (const [chainId, networkPermissions] of this.permissions.entries()) {
      permissions[chainId] = Array.from(networkPermissions.values());
    }

    return {
      permissions,
      auditLogs: [...this.auditLogs]
    };
  }

  /**
   * 导入权限数据
   */
  importPermissions(data: {
    permissions?: Record<number, NetworkPermission[]>;
    auditLogs?: PermissionAuditLog[];
  }): void {
    if (data.permissions) {
      for (const [chainId, permissions] of Object.entries(data.permissions)) {
        const networkPermissions = new Map<string, NetworkPermission>();
        permissions.forEach(permission => {
          networkPermissions.set(permission.address, permission);
        });
        this.permissions.set(Number(chainId), networkPermissions);
      }
    }

    if (data.auditLogs) {
      this.auditLogs = data.auditLogs;
    }
  }

  /**
   * 添加事件监听器
   */
  addEventListener(event: string, listener: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(listener);
  }

  /**
   * 移除事件监听器
   */
  removeEventListener(event: string, listener: Function): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.delete(listener);
    }
  }

  /**
   * 获取操作所需的最低权限级别
   */
  private getRequiredLevel(action: PermissionAction): PermissionLevel {
    const levelMap: Record<PermissionAction, PermissionLevel> = {
      [PermissionAction.READ_CONTRACT]: PermissionLevel.READ,
      [PermissionAction.WRITE_CONTRACT]: PermissionLevel.WRITE,
      [PermissionAction.UPGRADE_CONTRACT]: PermissionLevel.ADMIN,
      [PermissionAction.EMERGENCY_STOP]: PermissionLevel.SUPER_ADMIN,
      [PermissionAction.GRANT_PERMISSION]: PermissionLevel.SUPER_ADMIN,
      [PermissionAction.REVOKE_PERMISSION]: PermissionLevel.SUPER_ADMIN,
      [PermissionAction.CREATE_PROPOSAL]: PermissionLevel.ADMIN,
      [PermissionAction.VOTE]: PermissionLevel.WRITE,
      [PermissionAction.EXECUTE]: PermissionLevel.ADMIN
    };

    return levelMap[action] || PermissionLevel.READ;
  }

  /**
   * 记录审计日志
   */
  private logAudit(
    chainId: number,
    address: string,
    action: PermissionAction,
    result: 'granted' | 'denied' | 'revoked',
    reason: string,
    metadata?: Record<string, any>
  ): void {
    const log: PermissionAuditLog = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      chainId,
      address,
      action,
      result,
      reason,
      timestamp: Date.now(),
      metadata
    };

    this.auditLogs.push(log);

    // 限制日志数量，避免内存溢出
    if (this.auditLogs.length > 10000) {
      this.auditLogs = this.auditLogs.slice(-5000);
    }
  }

  /**
   * 触发事件
   */
  private emitEvent(event: string, data: any): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(data);
        } catch (error) {
          console.error(`事件监听器执行失败: ${event}`, error);
        }
      });
    }
  }

  /**
   * 清理过期权限
   */
  cleanupExpiredPermissions(): void {
    const now = Date.now();
    const expiredPermissions: Array<{ chainId: number; address: string; permission: NetworkPermission }> = [];

    for (const [chainId, networkPermissions] of this.permissions.entries()) {
      for (const [address, permission] of networkPermissions.entries()) {
        if (permission.expiresAt && permission.expiresAt <= now) {
          expiredPermissions.push({ chainId, address, permission });
        }
      }
    }

    // 移除过期权限
    expiredPermissions.forEach(({ chainId, address }) => {
      this.permissions.get(chainId)!.delete(address);
    });

    // 触发过期事件
    expiredPermissions.forEach(({ chainId, permission }) => {
      this.emitEvent('permissionChanged', {
        type: 'expired',
        permission,
        timestamp: Date.now()
      });
    });

    if (expiredPermissions.length > 0) {
      console.log(`清理了 ${expiredPermissions.length} 个过期权限`);
    }
  }
}
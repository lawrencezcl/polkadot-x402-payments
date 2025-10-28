/**
 * 角色枚举
 */
export enum Role {
  NONE = 'none',
  USER = 'user',
  MODERATOR = 'moderator',
  ADMIN = 'admin',
  SUPER_ADMIN = 'super_admin',
  SYSTEM = 'system'
}

/**
 * 权限枚举
 */
export enum Permission {
  // 基础权限
  READ = 'read',
  WRITE = 'write',
  EXECUTE = 'execute',
  
  // 合约管理权限
  DEPLOY_CONTRACT = 'deploy_contract',
  UPGRADE_CONTRACT = 'upgrade_contract',
  PAUSE_CONTRACT = 'pause_contract',
  UNPAUSE_CONTRACT = 'unpause_contract',
  
  // 治理权限
  CREATE_PROPOSAL = 'create_proposal',
  VOTE = 'vote',
  EXECUTE_PROPOSAL = 'execute_proposal',
  
  // 财务管理权限
  TRANSFER_FUNDS = 'transfer_funds',
  MANAGE_TREASURY = 'manage_treasury',
  WITHDRAW_FUNDS = 'withdraw_funds',
  
  // 系统管理权限
  MANAGE_ROLES = 'manage_roles',
  MANAGE_PERMISSIONS = 'manage_permissions',
  EMERGENCY_STOP = 'emergency_stop',
  CONFIGURE_SYSTEM = 'configure_system',
  
  // 审计权限
  VIEW_AUDIT_LOGS = 'view_audit_logs',
  EXPORT_DATA = 'export_data',
  GENERATE_REPORTS = 'generate_reports'
}

/**
 * 角色权限映射
 */
export interface RolePermissions {
  [Role.USER]: Permission[];
  [Role.MODERATOR]: Permission[];
  [Role.ADMIN]: Permission[];
  [Role.SUPER_ADMIN]: Permission[];
  [Role.SYSTEM]: Permission[];
}

/**
 * 用户角色信息
 */
export interface UserRole {
  userAddress: string;
  role: Role;
  grantedBy: string;
  grantedAt: number;
  expiresAt?: number;
  metadata?: Record<string, any>;
}

/**
 * 访问控制条目
 */
export interface AccessControlEntry {
  userAddress: string;
  permission: Permission;
  grantedBy: string;
  grantedAt: number;
  expiresAt?: number;
  metadata?: Record<string, any>;
}

/**
 * 访问控制配置
 */
export interface AccessControlConfig {
  defaultRole: Role;
  rolePermissions: RolePermissions;
  maxRolesPerUser: number;
  requireRoleForBasicAccess: boolean;
  allowPermissionInheritance: boolean;
  auditAllAccess: boolean;
}

/**
 * 访问控制事件
 */
export interface AccessControlEvent {
  type: 'role_granted' | 'role_revoked' | 'permission_granted' | 'permission_revoked' | 'access_denied' | 'access_granted';
  userAddress: string;
  role?: Role;
  permission?: Permission;
  grantedBy?: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

/**
 * 访问控制管理器
 */
export class AccessControlManager {
  private config: AccessControlConfig;
  private userRoles: Map<string, UserRole[]> = new Map();
  private customPermissions: Map<string, AccessControlEntry[]> = new Map();
  private eventListeners: Map<string, Set<Function>> = new Map();
  private auditLog: AccessControlEvent[] = [];

  constructor(config: AccessControlConfig) {
    this.config = config;
    this.initializeDefaultRoles();
  }

  /**
   * 初始化默认角色权限
   */
  private initializeDefaultRoles(): void {
    this.config.rolePermissions = {
      [Role.USER]: [
        Permission.READ,
        Permission.WRITE
      ],
      [Role.MODERATOR]: [
        Permission.READ,
        Permission.WRITE,
        Permission.VIEW_AUDIT_LOGS
      ],
      [Role.ADMIN]: [
        Permission.READ,
        Permission.WRITE,
        Permission.EXECUTE,
        Permission.CREATE_PROPOSAL,
        Permission.VOTE,
        Permission.VIEW_AUDIT_LOGS,
        Permission.GENERATE_REPORTS
      ],
      [Role.SUPER_ADMIN]: [
        Permission.READ,
        Permission.WRITE,
        Permission.EXECUTE,
        Permission.DEPLOY_CONTRACT,
        Permission.UPGRADE_CONTRACT,
        Permission.PAUSE_CONTRACT,
        Permission.UNPAUSE_CONTRACT,
        Permission.CREATE_PROPOSAL,
        Permission.VOTE,
        Permission.EXECUTE_PROPOSAL,
        Permission.TRANSFER_FUNDS,
        Permission.MANAGE_TREASURY,
        Permission.WITHDRAW_FUNDS,
        Permission.MANAGE_ROLES,
        Permission.MANAGE_PERMISSIONS,
        Permission.EMERGENCY_STOP,
        Permission.CONFIGURE_SYSTEM,
        Permission.VIEW_AUDIT_LOGS,
        Permission.EXPORT_DATA,
        Permission.GENERATE_REPORTS
      ],
      [Role.SYSTEM]: [
        Permission.READ,
        Permission.WRITE,
        Permission.EXECUTE,
        Permission.DEPLOY_CONTRACT,
        Permission.UPGRADE_CONTRACT,
        Permission.PAUSE_CONTRACT,
        Permission.UNPAUSE_CONTRACT,
        Permission.CREATE_PROPOSAL,
        Permission.VOTE,
        Permission.EXECUTE_PROPOSAL,
        Permission.TRANSFER_FUNDS,
        Permission.MANAGE_TREASURY,
        Permission.WITHDRAW_FUNDS,
        Permission.MANAGE_ROLES,
        Permission.MANAGE_PERMISSIONS,
        Permission.EMERGENCY_STOP,
        Permission.CONFIGURE_SYSTEM,
        Permission.VIEW_AUDIT_LOGS,
        Permission.EXPORT_DATA,
        Permission.GENERATE_REPORTS
      ]
    };
  }

  /**
   * 授予角色
   */
  async grantRole(
    userAddress: string,
    role: Role,
    grantedBy: string,
    expiresAt?: number,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      // 验证授权者权限
      if (!await this.checkPermission(grantedBy, Permission.MANAGE_ROLES)) {
        throw new Error('没有管理角色的权限');
      }

      // 检查用户角色数量限制
      const currentRoles = this.getUserRoles(userAddress);
      if (currentRoles.length >= this.config.maxRolesPerUser) {
        throw new Error(`用户角色数量已达到最大值 ${this.config.maxRolesPerUser}`);
      }

      // 检查是否已有相同角色
      if (currentRoles.some(r => r.role === role)) {
        throw new Error('用户已经拥有此角色');
      }

      // 创建角色记录
      const userRole: UserRole = {
        userAddress,
        role,
        grantedBy,
        grantedAt: Date.now(),
        expiresAt,
        metadata
      };

      // 存储角色
      if (!this.userRoles.has(userAddress)) {
        this.userRoles.set(userAddress, []);
      }
      this.userRoles.get(userAddress)!.push(userRole);

      // 记录审计日志
      this.logEvent({
        type: 'role_granted',
        userAddress,
        role,
        grantedBy,
        timestamp: Date.now(),
        metadata
      });

      // 触发事件
      this.emitEvent('roleGranted', {
        userRole,
        grantedBy
      });

      console.log(`角色已授予: ${userAddress} -> ${role}`);
    } catch (error) {
      console.error('授予角色失败:', error);
      throw error;
    }
  }

  /**
   * 撤销角色
   */
  async revokeRole(
    userAddress: string,
    role: Role,
    revokedBy: string,
    reason?: string
  ): Promise<void> {
    try {
      // 验证撤销者权限
      if (!await this.checkPermission(revokedBy, Permission.MANAGE_ROLES)) {
        throw new Error('没有管理角色的权限');
      }

      // 查找并移除角色
      const userRoleList = this.userRoles.get(userAddress);
      if (!userRoleList) {
        throw new Error('用户没有角色');
      }

      const roleIndex = userRoleList.findIndex(r => r.role === role);
      if (roleIndex === -1) {
        throw new Error('用户没有此角色');
      }

      const removedRole = userRoleList[roleIndex];
      userRoleList.splice(roleIndex, 1);

      // 如果用户没有角色了，删除用户记录
      if (userRoleList.length === 0) {
        this.userRoles.delete(userAddress);
      }

      // 记录审计日志
      this.logEvent({
        type: 'role_revoked',
        userAddress,
        role,
        grantedBy: revokedBy,
        timestamp: Date.now(),
        metadata: { reason }
      });

      // 触发事件
      this.emitEvent('roleRevoked', {
        userRole: removedRole,
        revokedBy,
        reason
      });

      console.log(`角色已撤销: ${userAddress} -> ${role}`);
    } catch (error) {
      console.error('撤销角色失败:', error);
      throw error;
    }
  }

  /**
   * 授予自定义权限
   */
  async grantPermission(
    userAddress: string,
    permission: Permission,
    grantedBy: string,
    expiresAt?: number,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      // 验证授权者权限
      if (!await this.checkPermission(grantedBy, Permission.MANAGE_PERMISSIONS)) {
        throw new Error('没有管理权限的权限');
      }

      // 创建权限记录
      const accessEntry: AccessControlEntry = {
        userAddress,
        permission,
        grantedBy,
        grantedAt: Date.now(),
        expiresAt,
        metadata
      };

      // 存储权限
      if (!this.customPermissions.has(userAddress)) {
        this.customPermissions.set(userAddress, []);
      }
      this.customPermissions.get(userAddress)!.push(accessEntry);

      // 记录审计日志
      this.logEvent({
        type: 'permission_granted',
        userAddress,
        permission,
        grantedBy,
        timestamp: Date.now(),
        metadata
      });

      // 触发事件
      this.emitEvent('permissionGranted', {
        accessEntry,
        grantedBy
      });

      console.log(`权限已授予: ${userAddress} -> ${permission}`);
    } catch (error) {
      console.error('授予权限失败:', error);
      throw error;
    }
  }

  /**
   * 撤销自定义权限
   */
  async revokePermission(
    userAddress: string,
    permission: Permission,
    revokedBy: string,
    reason?: string
  ): Promise<void> {
    try {
      // 验证撤销者权限
      if (!await this.checkPermission(revokedBy, Permission.MANAGE_PERMISSIONS)) {
        throw new Error('没有管理权限的权限');
      }

      // 查找并移除权限
      const userPermissions = this.customPermissions.get(userAddress);
      if (!userPermissions) {
        throw new Error('用户没有自定义权限');
      }

      const permissionIndex = userPermissions.findIndex(p => p.permission === permission);
      if (permissionIndex === -1) {
        throw new Error('用户没有此权限');
      }

      const removedPermission = userPermissions[permissionIndex];
      userPermissions.splice(permissionIndex, 1);

      // 如果用户没有权限了，删除用户记录
      if (userPermissions.length === 0) {
        this.customPermissions.delete(userAddress);
      }

      // 记录审计日志
      this.logEvent({
        type: 'permission_revoked',
        userAddress,
        permission,
        grantedBy: revokedBy,
        timestamp: Date.now(),
        metadata: { reason }
      });

      // 触发事件
      this.emitEvent('permissionRevoked', {
        accessEntry: removedPermission,
        revokedBy,
        reason
      });

      console.log(`权限已撤销: ${userAddress} -> ${permission}`);
    } catch (error) {
      console.error('撤销权限失败:', error);
      throw error;
    }
  }

  /**
   * 检查权限
   */
  async checkPermission(
    userAddress: string,
    permission: Permission,
    context?: Record<string, any>
  ): Promise<boolean> {
    try {
      // 检查是否过期
      if (this.isExpired(userAddress)) {
        return false;
      }

      // 获取用户角色
      const userRoles = this.getUserRoles(userAddress);

      // 检查角色权限
      for (const userRole of userRoles) {
        const rolePermissions = this.config.rolePermissions[userRole.role] || [];
        if (rolePermissions.includes(permission)) {
          // 检查权限继承
          if (this.config.allowPermissionInheritance) {
            const inheritedPermissions = this.getInheritedPermissions(userRole.role);
            if (inheritedPermissions.includes(permission)) {
              return true;
            }
          }
          return true;
        }
      }

      // 检查自定义权限
      const customPermissions = this.customPermissions.get(userAddress) || [];
      const hasCustomPermission = customPermissions.some(p => p.permission === permission);
      if (hasCustomPermission) {
        return true;
      }

      // 检查默认角色
      if (!this.config.requireRoleForBasicAccess && this.config.defaultRole !== Role.NONE) {
        const defaultPermissions = this.config.rolePermissions[this.config.defaultRole] || [];
        if (defaultPermissions.includes(permission)) {
          return true;
        }
      }

      return false;
    } catch (error) {
      console.error('检查权限失败:', error);
      return false;
    }
  }

  /**
   * 检查多个权限
   */
  async checkPermissions(
    userAddress: string,
    permissions: Permission[],
    requireAll: boolean = true
  ): Promise<{ [permission: string]: boolean }> {
    const results: { [permission: string]: boolean } = {};

    for (const permission of permissions) {
      results[permission] = await this.checkPermission(userAddress, permission);
    }

    if (requireAll) {
      return results;
    } else {
      // 如果不需要全部满足，只要有一个满足就返回true
      return {
        ...results,
        overall: Object.values(results).some(result => result)
      };
    }
  }

  /**
   * 获取用户角色
   */
  getUserRoles(userAddress: string): UserRole[] {
    const roles = this.userRoles.get(userAddress) || [];
    return roles.filter(role => !role.expiresAt || role.expiresAt > Date.now());
  }

  /**
   * 获取用户权限
   */
  getUserPermissions(userAddress: string): Permission[] {
    const permissions = new Set<Permission>();

    // 从角色获取权限
    const userRoles = this.getUserRoles(userAddress);
    for (const userRole of userRoles) {
      const rolePermissions = this.config.rolePermissions[userRole.role] || [];
      rolePermissions.forEach(permission => permissions.add(permission));
    }

    // 添加自定义权限
    const customPermissions = this.customPermissions.get(userAddress) || [];
    customPermissions.forEach(entry => permissions.add(entry.permission));

    // 添加默认角色权限
    if (!this.config.requireRoleForBasicAccess && this.config.defaultRole !== Role.NONE) {
      const defaultPermissions = this.config.rolePermissions[this.config.defaultRole] || [];
      defaultPermissions.forEach(permission => permissions.add(permission));
    }

    return Array.from(permissions);
  }

  /**
   * 获取所有用户
   */
  getAllUsers(): string[] {
    const users = new Set<string>();
    
    // 从角色获取用户
    for (const userRoles of this.userRoles.values()) {
      userRoles.forEach(userRole => users.add(userRole.userAddress));
    }

    // 从自定义权限获取用户
    for (const userAddress of this.customPermissions.keys()) {
      users.add(userAddress);
    }

    return Array.from(users);
  }

  /**
   * 获取角色统计
   */
  getRoleStatistics(): { [role: string]: number } {
    const statistics: { [role: string]: number } = {};

    for (const userRoles of this.userRoles.values()) {
      for (const userRole of userRoles) {
        if (!userRole.expiresAt || userRole.expiresAt > Date.now()) {
          statistics[userRole.role] = (statistics[userRole.role] || 0) + 1;
        }
      }
    }

    return statistics;
  }

  /**
   * 获取权限统计
   */
  getPermissionStatistics(): { [permission: string]: number } {
    const statistics: { [permission: string]: number } = {};

    // 从角色统计权限
    for (const [role, permissions] of Object.entries(this.config.rolePermissions)) {
      permissions.forEach(permission => {
        statistics[permission] = (statistics[permission] || 0) + this.getRoleStatistics()[role] || 0;
      });
    }

    // 从自定义权限统计
    for (const userPermissions of this.customPermissions.values()) {
      userPermissions.forEach(entry => {
        if (!entry.expiresAt || entry.expiresAt > Date.now()) {
          statistics[entry.permission] = (statistics[entry.permission] || 0) + 1;
        }
      });
    }

    return statistics;
  }

  /**
   * 获取继承权限
   */
  private getInheritedPermissions(role: Role): Permission[] {
    const inheritance: { [key in Role]?: Role[] } = {
      [Role.MODERATOR]: [Role.USER],
      [Role.ADMIN]: [Role.MODERATOR, Role.USER],
      [Role.SUPER_ADMIN]: [Role.ADMIN, Role.MODERATOR, Role.USER],
      [Role.SYSTEM]: [Role.SUPER_ADMIN, Role.ADMIN, Role.MODERATOR, Role.USER]
    };

    const inheritedRoles = inheritance[role] || [];
    const inheritedPermissions = new Set<Permission>();

    inheritedRoles.forEach(inheritedRole => {
      const rolePermissions = this.config.rolePermissions[inheritedRole] || [];
      rolePermissions.forEach(permission => inheritedPermissions.add(permission));
    });

    return Array.from(inheritedPermissions);
  }

  /**
   * 检查是否过期
   */
  private isExpired(userAddress: string): boolean {
    const userRoles = this.userRoles.get(userAddress) || [];
    const customPermissions = this.customPermissions.get(userAddress) || [];
    
    const now = Date.now();

    // 检查角色过期
    for (const role of userRoles) {
      if (role.expiresAt && role.expiresAt <= now) {
        return true;
      }
    }

    // 检查权限过期
    for (const permission of customPermissions) {
      if (permission.expiresAt && permission.expiresAt <= now) {
        return true;
      }
    }

    return false;
  }

  /**
   * 记录事件
   */
  private logEvent(event: AccessControlEvent): void {
    if (this.config.auditAllAccess) {
      this.auditLog.push(event);
      
      // 限制日志数量
      if (this.auditLog.length > 10000) {
        this.auditLog = this.auditLog.slice(-5000);
      }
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
   * 获取审计日志
   */
  getAuditLog(limit?: number): AccessControlEvent[] {
    const log = this.auditLog.sort((a, b) => b.timestamp - a.timestamp);
    return limit ? log.slice(0, limit) : log;
  }

  /**
   * 清理过期记录
   */
  cleanupExpiredRecords(): void {
    const now = Date.now();

    // 清理过期的角色
    for (const [userAddress, userRoles] of this.userRoles.entries()) {
      const validRoles = userRoles.filter(role => !role.expiresAt || role.expiresAt > now);
      
      if (validRoles.length === 0) {
        this.userRoles.delete(userAddress);
      } else if (validRoles.length !== userRoles.length) {
        this.userRoles.set(userAddress, validRoles);
      }
    }

    // 清理过期的权限
    for (const [userAddress, userPermissions] of this.customPermissions.entries()) {
      const validPermissions = userPermissions.filter(p => !p.expiresAt || p.expiresAt > now);
      
      if (validPermissions.length === 0) {
        this.customPermissions.delete(userAddress);
      } else if (validPermissions.length !== userPermissions.length) {
        this.customPermissions.set(userAddress, validPermissions);
      }
    }
  }

  /**
   * 获取配置
   */
  getConfig(): AccessControlConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<AccessControlConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 导出访问控制数据
   */
  exportAccessControlData(): {
    config: AccessControlConfig;
    userRoles: UserRole[];
    customPermissions: AccessControlEntry[];
    auditLog: AccessControlEvent[];
  } {
    return {
      config: this.config,
      userRoles: Array.from(this.userRoles.values()).flat(),
      customPermissions: Array.from(this.customPermissions.values()).flat(),
      auditLog: this.auditLog
    };
  }

  /**
   * 导入访问控制数据
   */
  importAccessControlData(data: {
    config?: AccessControlConfig;
    userRoles?: UserRole[];
    customPermissions?: AccessControlEntry[];
    auditLog?: AccessControlEvent[];
  }): void {
    if (data.config) {
      this.config = { ...this.config, ...data.config };
    }

    if (data.userRoles) {
      data.userRoles.forEach(userRole => {
        if (!this.userRoles.has(userRole.userAddress)) {
          this.userRoles.set(userRole.userAddress, []);
        }
        this.userRoles.get(userRole.userAddress)!.push(userRole);
      });
    }

    if (data.customPermissions) {
      data.customPermissions.forEach(accessEntry => {
        if (!this.customPermissions.has(accessEntry.userAddress)) {
          this.customPermissions.set(accessEntry.userAddress, []);
        }
        this.customPermissions.get(accessEntry.userAddress)!.push(accessEntry);
      });
    }

    if (data.auditLog) {
      this.auditLog = data.auditLog;
    }
  }
}
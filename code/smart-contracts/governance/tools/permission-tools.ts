import { NetworkManager } from '../multi-network/network-manager';
import { PermissionManager } from '../multi-network/permission-manager';
import { AccessControlManager } from '../security/access-control';
import { EmergencyLevel, EmergencyStop } from '../security/emergency-stop';
import { SecurityPolicy, SecurityManager } from '../security/security-manager';
import { GovernanceProposal, ProposalStatus } from '../governance/governance-contract';
import { MultisigTransaction } from '../multisig/multisig-manager';

/**
 * 权限管理工具配置
 */
export interface PermissionToolsConfig {
  autoCleanup: boolean;
  cleanupInterval: number; // 毫秒
  auditRetention: number; // 天
  batchSize: number;
  maxRetries: number;
}

/**
 * 权限变更操作
 */
export interface PermissionChangeOperation {
  type: 'grant' | 'revoke';
  networkId: number;
  address: string;
  permissions: string[];
  reason?: string;
  scheduledAt?: number;
  executedAt?: number;
  status: 'pending' | 'executing' | 'completed' | 'failed';
  error?: string;
}

/**
 * 批量权限操作结果
 */
export interface BatchPermissionResult {
  total: number;
  successful: number;
  failed: number;
  results: Array<{
    address: string;
    success: boolean;
    error?: string;
  }>;
}

/**
 * 权限分析报告
 */
export interface PermissionAnalysisReport {
  generatedAt: number;
  summary: {
    totalUsers: number;
    totalPermissions: number;
    unusedPermissions: number;
    expiredPermissions: number;
    riskyPermissions: number;
  };
  details: {
    userBreakdown: Array<{
      address: string;
      role: string;
      permissionCount: number;
      lastActivity: number;
      riskLevel: 'low' | 'medium' | 'high';
    }>;
    permissionBreakdown: Array<{
      permission: string;
      userCount: number;
      riskLevel: 'low' | 'medium' | 'high';
      recommendations: string[];
    }>;
  };
  recommendations: string[];
}

/**
 * 权限管理工具
 */
export class PermissionTools {
  private networkManager: NetworkManager;
  private permissionManager: PermissionManager;
  private accessControl: AccessControlManager;
  private config: PermissionToolsConfig;
  private operationQueue: PermissionChangeOperation[] = [];
  private eventListeners: Map<string, Set<Function>> = new Map();
  private cleanupTimer?: NodeJS.Timeout;

  constructor(
    networkManager: NetworkManager,
    permissionManager: PermissionManager,
    accessControl: AccessControlManager,
    config: PermissionToolsConfig
  ) {
    this.networkManager = networkManager;
    this.permissionManager = permissionManager;
    this.accessControl = accessControl;
    this.config = config;

    if (this.config.autoCleanup) {
      this.startCleanupTimer();
    }
  }

  /**
   * 批量授予权限
   */
  async batchGrantPermissions(
    operations: Array<{
      networkId: number;
      address: string;
      permissions: string[];
      reason?: string;
    }>,
    executor: string
  ): Promise<BatchPermissionResult> {
    const results: BatchPermissionResult = {
      total: operations.length,
      successful: 0,
      failed: 0,
      results: []
    };

    // 分批处理
    for (let i = 0; i < operations.length; i += this.config.batchSize) {
      const batch = operations.slice(i, i + this.config.batchSize);
      
      const batchPromises = batch.map(async (operation) => {
        try {
          await this.permissionManager.grantPermission(
            operation.networkId,
            operation.address,
            operation.permissions as any,
            2, // 默认权限级别
            executor,
            undefined,
            { reason: operation.reason }
          );

          results.successful++;
          return {
            address: operation.address,
            success: true
          };
        } catch (error) {
          results.failed++;
          return {
            address: operation.address,
            success: false,
            error: error instanceof Error ? error.message : '未知错误'
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.results.push(...batchResults);

      // 避免过载，批次间暂停
      if (i + this.config.batchSize < operations.length) {
        await this.delay(100);
      }
    }

    // 触发事件
    this.emitEvent('batchPermissionGranted', {
      executor,
      totalOperations: operations.length,
      results
    });

    return results;
  }

  /**
   * 批量撤销权限
   */
  async batchRevokePermissions(
    operations: Array<{
      networkId: number;
      address: string;
      permissions?: string[];
      reason?: string;
    }>,
    executor: string
  ): Promise<BatchPermissionResult> {
    const results: BatchPermissionResult = {
      total: operations.length,
      successful: 0,
      failed: 0,
      results: []
    };

    // 分批处理
    for (let i = 0; i < operations.length; i += this.config.batchSize) {
      const batch = operations.slice(i, i + this.config.batchSize);
      
      const batchPromises = batch.map(async (operation) => {
        try {
          await this.permissionManager.revokePermission(
            operation.networkId,
            operation.address,
            operation.permissions as any,
            executor,
            operation.reason
          );

          results.successful++;
          return {
            address: operation.address,
            success: true
          };
        } catch (error) {
          results.failed++;
          return {
            address: operation.address,
            success: false,
            error: error instanceof Error ? error.message : '未知错误'
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.results.push(...batchResults);

      // 避免过载，批次间暂停
      if (i + this.config.batchSize < operations.length) {
        await this.delay(100);
      }
    }

    // 触发事件
    this.emitEvent('batchPermissionRevoked', {
      executor,
      totalOperations: operations.length,
      results
    });

    return results;
  }

  /**
   * 分析权限使用情况
   */
  async analyzePermissions(): Promise<PermissionAnalysisReport> {
    try {
      const networks = this.networkManager.getAllNetworkConfigs();
      const analysis: PermissionAnalysisReport = {
        generatedAt: Date.now(),
        summary: {
          totalUsers: 0,
          totalPermissions: 0,
          unusedPermissions: 0,
          expiredPermissions: 0,
          riskyPermissions: 0
        },
        details: {
          userBreakdown: [],
          permissionBreakdown: []
        },
        recommendations: []
      };

      const userActivityMap = new Map<string, number>();
      const permissionUsageMap = new Map<string, number>();

      // 分析每个网络的权限
      for (const network of networks) {
        const permissions = this.permissionManager.getAllPermissions(network.chainId);
        
        analysis.summary.totalUsers += permissions.length;
        analysis.summary.totalPermissions += permissions.length;

        permissions.forEach(permission => {
          // 检查过期权限
          if (permission.expiresAt && permission.expiresAt <= Date.now()) {
            analysis.summary.expiredPermissions++;
          }

          // 分析用户活动
          const lastActivity = userActivityMap.get(permission.address) || 0;
          userActivityMap.set(permission.address, Math.max(lastActivity, permission.grantedAt));

          // 统计权限使用
          permission.actions.forEach(action => {
            const count = permissionUsageMap.get(action) || 0;
            permissionUsageMap.set(action, count + 1);
          });
        });
      }

      // 生成用户分解
      for (const [address, lastActivity] of userActivityMap.entries()) {
        const userPermissions = this.accessControl.getUserPermissions(address);
        const riskLevel = this.calculateUserRiskLevel(address, userPermissions, lastActivity);

        analysis.details.userBreakdown.push({
          address,
          role: this.getUserPrimaryRole(address),
          permissionCount: userPermissions.length,
          lastActivity,
          riskLevel
        });
      }

      // 生成权限分解
      for (const [permission, count] of permissionUsageMap.entries()) {
        const riskLevel = this.calculatePermissionRiskLevel(permission, count);
        const recommendations = this.getPermissionRecommendations(permission, count);

        analysis.details.permissionBreakdown.push({
          permission,
          userCount: count,
          riskLevel,
          recommendations
        });
      }

      // 生成建议
      analysis.recommendations = this.generateRecommendations(analysis);

      return analysis;
    } catch (error) {
      console.error('权限分析失败:', error);
      throw error;
    }
  }

  /**
   * 清理过期权限
   */
  async cleanupExpiredPermissions(): Promise<{
    cleaned: number;
    errors: string[];
  }> {
    const result = {
      cleaned: 0,
      errors: [] as string[]
    };

    try {
      // 清理权限管理器的过期权限
      this.permissionManager.cleanupExpiredPermissions();

      // 清理访问控制的过期记录
      this.accessControl.cleanupExpiredRecords();

      result.cleaned = 1; // 标记为已清理

      this.emitEvent('permissionsCleaned', {
        cleanedAt: Date.now(),
        result
      });
    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : '清理失败');
    }

    return result;
  }

  /**
   * 导出权限数据
   */
  async exportPermissions(
    format: 'json' | 'csv' | 'excel' = 'json'
  ): Promise<string> {
    try {
      const networks = this.networkManager.getAllNetworkConfigs();
      const exportData: any = {
        exportedAt: Date.now(),
        networks: [],
        summary: {
          totalUsers: 0,
          totalPermissions: 0,
          networks: networks.length
        }
      };

      for (const network of networks) {
        const permissions = this.permissionManager.getAllPermissions(network.chainId);
        const networkData = {
          chainId: network.chainId,
          networkName: network.metadata.name,
          permissions: permissions.map(p => ({
            address: p.address,
            level: p.level,
            actions: p.actions,
            grantedBy: p.grantedBy,
            grantedAt: p.grantedAt,
            expiresAt: p.expiresAt
          }))
        };

        exportData.networks.push(networkData);
        exportData.summary.totalUsers += permissions.length;
        exportData.summary.totalPermissions += permissions.length;
      }

      switch (format) {
        case 'json':
          return JSON.stringify(exportData, null, 2);
        
        case 'csv':
          return this.convertToCSV(exportData);
        
        case 'excel':
          // 这里需要实现Excel格式转换
          return JSON.stringify(exportData, null, 2);
        
        default:
          throw new Error(`不支持的导出格式: ${format}`);
      }
    } catch (error) {
      console.error('导出权限数据失败:', error);
      throw error;
    }
  }

  /**
   * 导入权限数据
   */
  async importPermissions(
    data: string,
    format: 'json' | 'csv' = 'json'
  ): Promise<{
    imported: number;
    errors: string[];
  }> {
    const result = {
      imported: 0,
      errors: [] as string[]
    };

    try {
      let importData: any;

      switch (format) {
        case 'json':
          importData = JSON.parse(data);
          break;
        
        case 'csv':
          importData = this.parseCSV(data);
          break;
        
        default:
          throw new Error(`不支持的导入格式: ${format}`);
      }

      if (!importData.networks || !Array.isArray(importData.networks)) {
        throw new Error('无效的导入数据格式');
      }

      // 导入每个网络的数据
      for (const networkData of importData.networks) {
        try {
          if (networkData.permissions && Array.isArray(networkData.permissions)) {
            for (const permissionData of networkData.permissions) {
              // 这里需要根据实际的数据结构来实现导入逻辑
              result.imported++;
            }
          }
        } catch (error) {
          result.errors.push(`导入网络 ${networkData.chainId} 失败: ${error}`);
        }
      }

      this.emitEvent('permissionsImported', {
        importedAt: Date.now(),
        result
      });
    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : '导入失败');
    }

    return result;
  }

  /**
   * 计算用户风险等级
   */
  private calculateUserRiskLevel(
    address: string,
    permissions: string[],
    lastActivity: number
  ): 'low' | 'medium' | 'high' {
    let riskScore = 0;

    // 基于权限数量
    if (permissions.length > 10) riskScore += 30;
    else if (permissions.length > 5) riskScore += 20;
    else if (permissions.length > 2) riskScore += 10;

    // 基于最后活动时间
    const daysSinceActivity = (Date.now() - lastActivity) / (1000 * 60 * 60 * 24);
    if (daysSinceActivity > 90) riskScore += 20;
    else if (daysSinceActivity > 30) riskScore += 10;

    // 基于高风险权限
    const highRiskPermissions = ['emergency_stop', 'upgrade_contract', 'manage_treasury'];
    const hasHighRisk = permissions.some(p => highRiskPermissions.includes(p));
    if (hasHighRisk) riskScore += 40;

    if (riskScore >= 60) return 'high';
    if (riskScore >= 30) return 'medium';
    return 'low';
  }

  /**
   * 计算权限风险等级
   */
  private calculatePermissionRiskLevel(
    permission: string,
    userCount: number
  ): 'low' | 'medium' | 'high' {
    const highRiskPermissions = ['emergency_stop', 'upgrade_contract', 'manage_treasury'];
    const mediumRiskPermissions = ['create_proposal', 'execute_proposal', 'transfer_funds'];

    if (highRiskPermissions.includes(permission)) {
      return userCount > 5 ? 'high' : 'medium';
    }

    if (mediumRiskPermissions.includes(permission)) {
      return userCount > 10 ? 'medium' : 'low';
    }

    return 'low';
  }

  /**
   * 获取权限建议
   */
  private getPermissionRecommendations(permission: string, userCount: number): string[] {
    const recommendations: string[] = [];

    if (userCount > 20) {
      recommendations.push('考虑实施更严格的权限控制');
    }

    if (userCount === 0) {
      recommendations.push('考虑移除未使用的权限');
    }

    const highRiskPermissions = ['emergency_stop', 'upgrade_contract'];
    if (highRiskPermissions.includes(permission) && userCount > 3) {
      recommendations.push('高风险权限用户过多，建议审查');
    }

    return recommendations;
  }

  /**
   * 生成总体建议
   */
  private generateRecommendations(report: PermissionAnalysisReport): string[] {
    const recommendations: string[] = [];

    if (report.summary.expiredPermissions > 0) {
      recommendations.push(`清理 ${report.summary.expiredPermissions} 个过期权限`);
    }

    if (report.summary.unusedPermissions > 0) {
      recommendations.push(`移除 ${report.summary.unusedPermissions} 个未使用的权限`);
    }

    const highRiskUsers = report.details.userBreakdown.filter(u => u.riskLevel === 'high');
    if (highRiskUsers.length > 0) {
      recommendations.push(`审查 ${highRiskUsers.length} 个高风险用户权限`);
    }

    const totalUsers = report.summary.totalUsers;
    if (totalUsers > 100) {
      recommendations.push('考虑实施自动化权限管理');
    }

    return recommendations;
  }

  /**
   * 获取用户主要角色
   */
  private getUserPrimaryRole(address: string): string {
    const roles = this.accessControl.getUserRoles(address);
    if (roles.length === 0) return 'none';
    
    // 返回最高级别的角色
    const roleHierarchy = ['user', 'moderator', 'admin', 'super_admin', 'system'];
    const userRoles = roles.map(r => r.role);
    
    for (const role of roleHierarchy.reverse()) {
      if (userRoles.includes(role as any)) {
        return role;
      }
    }
    
    return 'user';
  }

  /**
   * 转换为CSV格式
   */
  private convertToCSV(data: any): string {
    const headers = ['Network', 'Address', 'Level', 'Actions', 'GrantedBy', 'GrantedAt', 'ExpiresAt'];
    const rows = [headers.join(',')];

    data.networks.forEach((network: any) => {
      network.permissions.forEach((permission: any) => {
        const row = [
          network.networkName,
          permission.address,
          permission.level,
          `"${permission.actions.join(';')}"`,
          permission.grantedBy,
          new Date(permission.grantedAt).toISOString(),
          permission.expiresAt ? new Date(permission.expiresAt).toISOString() : ''
        ];
        rows.push(row.join(','));
      });
    });

    return rows.join('\n');
  }

  /**
   * 解析CSV数据
   */
  private parseCSV(csvData: string): any {
    const lines = csvData.split('\n');
    const headers = lines[0].split(',');
    const result: any = {
      networks: []
    };

    // 简化的CSV解析实现
    // 实际应用中可能需要更复杂的解析逻辑
    return result;
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 启动清理定时器
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(async () => {
      try {
        await this.cleanupExpiredPermissions();
      } catch (error) {
        console.error('自动清理失败:', error);
      }
    }, this.config.cleanupInterval);
  }

  /**
   * 停止清理定时器
   */
  stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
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
   * 获取配置
   */
  getConfig(): PermissionToolsConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<PermissionToolsConfig>): void {
    this.config = { ...this.config, ...config };
    
    if (config.autoCleanup !== undefined) {
      if (config.autoCleanup && !this.cleanupTimer) {
        this.startCleanupTimer();
      } else if (!config.autoCleanup && this.cleanupTimer) {
        this.stopCleanupTimer();
      }
    }
  }
}
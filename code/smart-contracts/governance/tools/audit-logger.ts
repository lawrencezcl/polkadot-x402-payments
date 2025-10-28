/**
 * 审计日志级别枚举
 */
export enum AuditLogLevel {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical'
}

/**
 * 审计操作类型枚举
 */
export enum AuditActionType {
  // 权限管理
  PERMISSION_GRANTED = 'permission_granted',
  PERMISSION_REVOKED = 'permission_revoked',
  ROLE_ASSIGNED = 'role_assigned',
  ROLE_REMOVED = 'role_removed',
  
  // 治理操作
  PROPOSAL_CREATED = 'proposal_created',
  PROPOSAL_VOTED = 'proposal_voted',
  PROPOSAL_EXECUTED = 'proposal_executed',
  PROPOSAL_CANCELLED = 'proposal_cancelled',
  
  // 多签操作
  MULTISIG_TRANSACTION_SUBMITTED = 'multisig_transaction_submitted',
  MULTISIG_TRANSACTION_CONFIRMED = 'multisig_transaction_confirmed',
  MULTISIG_TRANSACTION_EXECUTED = 'multisig_transaction_executed',
  MULTISIG_OWNER_ADDED = 'multisig_owner_added',
  MULTISIG_OWNER_REMOVED = 'multisig_owner_removed',
  MULTISIG_THRESHOLD_CHANGED = 'multisig_threshold_changed',
  
  // 安全操作
  EMERGENCY_STOP_TRIGGERED = 'emergency_stop_triggered',
  EMERGENCY_STOP_RESOLVED = 'emergency_stop_resolved',
  SECURITY_POLICY_CREATED = 'security_policy_created',
  SECURITY_POLICY_UPDATED = 'security_policy_updated',
  SECURITY_POLICY_DELETED = 'security_policy_deleted',
  SECURITY_EVENT_DETECTED = 'security_event_detected',
  
  // 系统操作
  SYSTEM_CONFIG_CHANGED = 'system_config_changed',
  CONTRACT_UPGRADED = 'contract_upgraded',
  BACKUP_CREATED = 'backup_created',
  BACKUP_RESTORED = 'backup_restored',
  
  // 访问控制
  ACCESS_DENIED = 'access_denied',
  ACCESS_GRANTED = 'access_granted',
  AUTHENTICATION_FAILED = 'authentication_failed',
  SUSPICIOUS_ACTIVITY = 'suspicious_activity'
}

/**
 * 审计日志条目接口
 */
export interface AuditLogEntry {
  id: string;
  timestamp: number;
  level: AuditLogLevel;
  action: AuditActionType;
  category: 'governance' | 'multisig' | 'security' | 'permission' | 'system' | 'access';
  userAddress?: string;
  userRole?: string;
  description: string;
  metadata: Record<string, any>;
  networkId?: number;
  transactionHash?: string;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  correlationId?: string;
  tags?: string[];
}

/**
 * 审计查询条件接口
 */
export interface AuditQueryParams {
  startDate?: number;
  endDate?: number;
  level?: AuditLogLevel;
  action?: AuditActionType;
  category?: string;
  userAddress?: string;
  networkId?: number;
  transactionHash?: string;
  tags?: string[];
  limit?: number;
  offset?: number;
  sortBy?: 'timestamp' | 'level' | 'action';
  sortOrder?: 'asc' | 'desc';
}

/**
 * 审计统计信息接口
 */
export interface AuditStatistics {
  totalEntries: number;
  byLevel: Record<AuditLogLevel, number>;
  byAction: Record<AuditActionType, number>;
  byCategory: Record<string, number>;
  byUser: Array<{
    userAddress: string;
    actionCount: number;
    lastActivity: number;
  }>;
  byNetwork: Array<{
    networkId: number;
    actionCount: number;
  }>;
  timeDistribution: Array<{
    date: string;
    count: number;
  }>;
  topActions: Array<{
    action: AuditActionType;
    count: number;
  }>;
}

/**
 * 审计报告接口
 */
export interface AuditReport {
  generatedAt: number;
  period: {
    startDate: number;
    endDate: number;
  };
  summary: {
    totalEntries: number;
    criticalIssues: number;
    securityEvents: number;
    governanceActions: number;
    uniqueUsers: number;
  };
  findings: Array<{
    type: 'security' | 'compliance' | 'performance' | 'anomaly';
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    evidence: AuditLogEntry[];
    recommendations: string[];
  }>;
  trends: {
    actionTrends: Array<{
      action: AuditActionType;
      trend: 'increasing' | 'decreasing' | 'stable';
      change: number;
    }>;
    securityTrends: Array<{
      metric: string;
      trend: 'increasing' | 'decreasing' | 'stable';
      change: number;
    }>;
  };
  compliance: {
    score: number;
    requirements: Array<{
      name: string;
      status: 'compliant' | 'non_compliant' | 'partial';
      evidence: string;
      lastCheck: number;
    }>;
  };
}

/**
 * 审计日志配置接口
 */
export interface AuditConfig {
  enabled: boolean;
  retentionDays: number;
  maxEntries: number;
  batchSize: number;
  flushInterval: number;
  compressionEnabled: boolean;
  encryptionEnabled: boolean;
  realTimeAlerts: {
    enabled: boolean;
    criticalActions: AuditActionType[];
    alertChannels: string[];
  };
  exportFormats: string[];
  anonymization: {
    enabled: boolean;
    fieldsToAnonymize: string[];
  };
}

/**
 * 审计日志器
 */
export class AuditLogger {
  private config: AuditConfig;
  private logs: AuditLogEntry[] = [];
  private pendingLogs: AuditLogEntry[] = [];
  private eventListeners: Map<string, Set<Function>> = new Map();
  private flushTimer?: NodeJS.Timeout;
  private correlationCounter = 0;

  constructor(config: AuditConfig) {
    this.config = config;
    
    if (this.config.enabled) {
      this.startFlushTimer();
    }
  }

  /**
   * 记录审计日志
   */
  async log(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<string> {
    try {
      const logEntry: AuditLogEntry = {
        ...entry,
        id: this.generateLogId(),
        timestamp: Date.now()
      };

      // 数据清理和验证
      this.sanitizeLogEntry(logEntry);

      // 添加到待处理日志
      this.pendingLogs.push(logEntry);

      // 检查是否需要实时警报
      if (this.config.realTimeAlerts.enabled && 
          this.config.realTimeAlerts.criticalActions.includes(entry.action)) {
        await this.triggerRealTimeAlert(logEntry);
      }

      // 触发事件
      this.emitEvent('logCreated', { entry: logEntry });

      // 如果批次已满，立即刷新
      if (this.pendingLogs.length >= this.config.batchSize) {
        await this.flushLogs();
      }

      return logEntry.id;
    } catch (error) {
      console.error('记录审计日志失败:', error);
      throw error;
    }
  }

  /**
   * 批量记录日志
   */
  async batchLog(entries: Array<Omit<AuditLogEntry, 'id' | 'timestamp'>>): Promise<string[]> {
    try {
      const logEntries: AuditLogEntry[] = entries.map(entry => ({
        ...entry,
        id: this.generateLogId(),
        timestamp: Date.now()
      }));

      // 清理和验证所有条目
      logEntries.forEach(entry => this.sanitizeLogEntry(entry));

      // 添加到待处理日志
      this.pendingLogs.push(...logEntries);

      // 触发事件
      this.emitEvent('batchLogCreated', { entries: logEntries });

      // 如果批次已满，立即刷新
      if (this.pendingLogs.length >= this.config.batchSize) {
        await this.flushLogs();
      }

      return logEntries.map(entry => entry.id);
    } catch (error) {
      console.error('批量记录审计日志失败:', error);
      throw error;
    }
  }

  /**
   * 查询审计日志
   */
  async queryLogs(params: AuditQueryParams = {}): Promise<AuditLogEntry[]> {
    try {
      let filteredLogs = [...this.logs];

      // 应用过滤条件
      if (params.startDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp >= params.startDate!);
      }

      if (params.endDate) {
        filteredLogs = filteredLogs.filter(log => log.timestamp <= params.endDate!);
      }

      if (params.level) {
        filteredLogs = filteredLogs.filter(log => log.level === params.level);
      }

      if (params.action) {
        filteredLogs = filteredLogs.filter(log => log.action === params.action);
      }

      if (params.category) {
        filteredLogs = filteredLogs.filter(log => log.category === params.category);
      }

      if (params.userAddress) {
        filteredLogs = filteredLogs.filter(log => log.userAddress === params.userAddress);
      }

      if (params.networkId) {
        filteredLogs = filteredLogs.filter(log => log.networkId === params.networkId);
      }

      if (params.transactionHash) {
        filteredLogs = filteredLogs.filter(log => log.transactionHash === params.transactionHash);
      }

      if (params.tags && params.tags.length > 0) {
        filteredLogs = filteredLogs.filter(log => 
          log.tags && log.tags.some(tag => params.tags!.includes(tag))
        );
      }

      // 排序
      const sortBy = params.sortBy || 'timestamp';
      const sortOrder = params.sortOrder || 'desc';
      
      filteredLogs.sort((a, b) => {
        let comparison = 0;
        
        switch (sortBy) {
          case 'timestamp':
            comparison = a.timestamp - b.timestamp;
            break;
          case 'level':
            comparison = a.level.localeCompare(b.level);
            break;
          case 'action':
            comparison = a.action.localeCompare(b.action);
            break;
          default:
            comparison = a.timestamp - b.timestamp;
        }

        return sortOrder === 'desc' ? -comparison : comparison;
      });

      // 分页
      const offset = params.offset || 0;
      const limit = params.limit || 100;
      
      return filteredLogs.slice(offset, offset + limit);
    } catch (error) {
      console.error('查询审计日志失败:', error);
      throw error;
    }
  }

  /**
   * 获取审计统计信息
   */
  async getStatistics(params: AuditQueryParams = {}): Promise<AuditStatistics> {
    try {
      const logs = await this.queryLogs(params);
      
      const statistics: AuditStatistics = {
        totalEntries: logs.length,
        byLevel: {
          [AuditLogLevel.INFO]: 0,
          [AuditLogLevel.WARNING]: 0,
          [AuditLogLevel.ERROR]: 0,
          [AuditLogLevel.CRITICAL]: 0
        },
        byAction: {} as Record<AuditActionType, number>,
        byCategory: {},
        byUser: [],
        byNetwork: [],
        timeDistribution: [],
        topActions: []
      };

      // 统计级别分布
      logs.forEach(log => {
        statistics.byLevel[log.level]++;
      });

      // 统计操作分布
      logs.forEach(log => {
        statistics.byAction[log.action] = (statistics.byAction[log.action] || 0) + 1;
      });

      // 统计类别分布
      logs.forEach(log => {
        statistics.byCategory[log.category] = (statistics.byCategory[log.category] || 0) + 1;
      });

      // 统计用户活动
      const userActivityMap = new Map<string, { count: number; lastActivity: number }>();
      logs.forEach(log => {
        if (log.userAddress) {
          const activity = userActivityMap.get(log.userAddress) || { count: 0, lastActivity: 0 };
          activity.count++;
          activity.lastActivity = Math.max(activity.lastActivity, log.timestamp);
          userActivityMap.set(log.userAddress, activity);
        }
      });

      statistics.byUser = Array.from(userActivityMap.entries())
        .map(([userAddress, activity]) => ({
          userAddress,
          actionCount: activity.count,
          lastActivity: activity.lastActivity
        }))
        .sort((a, b) => b.actionCount - a.actionCount);

      // 统计网络分布
      const networkActivityMap = new Map<number, number>();
      logs.forEach(log => {
        if (log.networkId) {
          networkActivityMap.set(log.networkId, (networkActivityMap.get(log.networkId) || 0) + 1);
        }
      });

      statistics.byNetwork = Array.from(networkActivityMap.entries())
        .map(([networkId, count]) => ({ networkId, actionCount: count }))
        .sort((a, b) => b.actionCount - a.actionCount);

      // 统计时间分布
      const timeDistributionMap = new Map<string, number>();
      logs.forEach(log => {
        const date = new Date(log.timestamp).toISOString().split('T')[0];
        timeDistributionMap.set(date, (timeDistributionMap.get(date) || 0) + 1);
      });

      statistics.timeDistribution = Array.from(timeDistributionMap.entries())
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => a.date.localeCompare(b.date));

      // 统计热门操作
      statistics.topActions = Object.entries(statistics.byAction)
        .map(([action, count]) => ({ action: action as AuditActionType, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      return statistics;
    } catch (error) {
      console.error('获取审计统计失败:', error);
      throw error;
    }
  }

  /**
   * 生成审计报告
   */
  async generateReport(params: {
    startDate: number;
    endDate: number;
    includeFindings?: boolean;
    includeTrends?: boolean;
    includeCompliance?: boolean;
  }): Promise<AuditReport> {
    try {
      const { startDate, endDate, includeFindings = true, includeTrends = true, includeCompliance = true } = params;
      
      const logs = await this.queryLogs({
        startDate,
        endDate,
        limit: 10000 // 获取足够的数据进行分析
      });

      const report: AuditReport = {
        generatedAt: Date.now(),
        period: { startDate, endDate },
        summary: {
          totalEntries: logs.length,
          criticalIssues: logs.filter(log => log.level === AuditLogLevel.CRITICAL).length,
          securityEvents: logs.filter(log => log.category === 'security').length,
          governanceActions: logs.filter(log => log.category === 'governance').length,
          uniqueUsers: new Set(logs.map(log => log.userAddress).filter(Boolean)).size
        },
        findings: [],
        trends: {
          actionTrends: [],
          securityTrends: []
        },
        compliance: {
          score: 0,
          requirements: []
        }
      };

      // 生成发现
      if (includeFindings) {
        report.findings = await this.analyzeFindings(logs);
      }

      // 生成趋势分析
      if (includeTrends) {
        report.trends = await this.analyzeTrends(logs);
      }

      // 生成合规性评估
      if (includeCompliance) {
        report.compliance = await this.assessCompliance(logs);
      }

      return report;
    } catch (error) {
      console.error('生成审计报告失败:', error);
      throw error;
    }
  }

  /**
   * 分析发现
   */
  private async analyzeFindings(logs: AuditLogEntry[]): Promise<AuditReport['findings']> {
    const findings: AuditReport['findings'] = [];

    // 检测安全异常
    const securityEvents = logs.filter(log => log.category === 'security');
    if (securityEvents.length > 10) {
      findings.push({
        type: 'security',
        severity: 'high',
        description: `检测到 ${securityEvents.length} 个安全事件，可能存在安全威胁`,
        evidence: securityEvents.slice(0, 5),
        recommendations: [
          '立即审查安全事件',
          '加强安全监控',
          '更新安全策略'
        ]
      });
    }

    // 检测权限异常
    const permissionEvents = logs.filter(log => 
      log.action === AuditActionType.PERMISSION_GRANTED || 
      log.action === AuditActionType.PERMISSION_REVOKED
    );
    
    const suspiciousPermissionChanges = permissionEvents.filter(log => {
      const time = new Date(log.timestamp);
      const hour = time.getHours();
      return hour < 6 || hour > 22; // 凌晨或深夜的权限变更
    });

    if (suspiciousPermissionChanges.length > 0) {
      findings.push({
        type: 'security',
        severity: 'medium',
        description: `检测到 ${suspiciousPermissionChanges.length} 个可疑的权限变更操作`,
        evidence: suspiciousPermissionChanges.slice(0, 3),
        recommendations: [
          '审查非工作时间的权限变更',
          '确认操作者的身份和权限',
          '加强权限变更的审批流程'
        ]
      });
    }

    // 检测治理异常
    const failedProposals = logs.filter(log => 
      log.action === AuditActionType.PROPOSAL_EXECUTED && 
      log.metadata.success === false
    );

    if (failedProposals.length > 5) {
      findings.push({
        type: 'performance',
        severity: 'medium',
        description: `检测到 ${failedProposals.length} 个失败的提案执行`,
        evidence: failedProposals.slice(0, 3),
        recommendations: [
          '分析提案执行失败的原因',
          '优化提案执行流程',
          '加强提案测试'
        ]
      });
    }

    return findings;
  }

  /**
   * 分析趋势
   */
  private async analyzeTrends(logs: AuditLogEntry[]): Promise<AuditReport['trends']> {
    const actionTrends: AuditReport['trends']['actionTrends'] = [];
    const securityTrends: AuditReport['trends']['securityTrends'] = [];

    // 分析操作趋势
    const actionCounts = new Map<AuditActionType, number>();
    logs.forEach(log => {
      actionCounts.set(log.action, (actionCounts.get(log.action) || 0) + 1);
    });

    // 这里需要与历史数据进行比较才能判断趋势
    // 暂时返回稳定趋势
    for (const [action, count] of actionCounts.entries()) {
      actionTrends.push({
        action,
        trend: 'stable',
        change: 0
      });
    }

    // 分析安全趋势
    const securityMetrics = {
      'security_events': logs.filter(log => log.category === 'security').length,
      'failed_authentications': logs.filter(log => log.action === AuditActionType.AUTHENTICATION_FAILED).length,
      'emergency_stops': logs.filter(log => log.action === AuditActionType.EMERGENCY_STOP_TRIGGERED).length
    };

    for (const [metric, count] of Object.entries(securityMetrics)) {
      securityTrends.push({
        metric,
        trend: 'stable',
        change: 0
      });
    }

    return {
      actionTrends,
      securityTrends
    };
  }

  /**
   * 评估合规性
   */
  private async assessCompliance(logs: AuditLogEntry[]): Promise<AuditReport['compliance']> {
    const requirements = [
      {
        name: '权限变更审计',
        status: 'compliant' as const,
        evidence: `检测到 ${logs.filter(log => log.action.includes('permission')).length} 个权限变更操作`,
        lastCheck: Date.now()
      },
      {
        name: '多签操作审计',
        status: 'compliant' as const,
        evidence: `检测到 ${logs.filter(log => log.action.includes('multisig')).length} 个多签操作`,
        lastCheck: Date.now()
      },
      {
        name: '安全事件记录',
        status: logs.filter(log => log.category === 'security').length > 0 ? 'compliant' as const : 'partial' as const,
        evidence: `检测到 ${logs.filter(log => log.category === 'security').length} 个安全事件`,
        lastCheck: Date.now()
      }
    ];

    const compliantCount = requirements.filter(req => req.status === 'compliant').length;
    const score = (compliantCount / requirements.length) * 100;

    return {
      score,
      requirements
    };
  }

  /**
   * 导出审计数据
   */
  async exportData(format: 'json' | 'csv' | 'xml' = 'json', params?: AuditQueryParams): Promise<string> {
    try {
      const logs = await this.queryLogs(params);
      
      switch (format) {
        case 'json':
          return JSON.stringify(logs, null, 2);
        
        case 'csv':
          return this.convertToCSV(logs);
        
        case 'xml':
          return this.convertToXML(logs);
        
        default:
          throw new Error(`不支持的导出格式: ${format}`);
      }
    } catch (error) {
      console.error('导出审计数据失败:', error);
      throw error;
    }
  }

  /**
   * 清理过期日志
   */
  async cleanup(): Promise<{ removed: number; errors: string[] }> {
    const result = {
      removed: 0,
      errors: [] as string[]
    };

    try {
      const cutoffTime = Date.now() - (this.config.retentionDays * 24 * 60 * 60 * 1000);
      const oldLogs = this.logs.filter(log => log.timestamp < cutoffTime);
      
      result.removed = oldLogs.length;
      
      // 移除过期日志
      this.logs = this.logs.filter(log => log.timestamp >= cutoffTime);
      
      // 限制日志数量
      if (this.logs.length > this.config.maxEntries) {
        const excess = this.logs.length - this.config.maxEntries;
        this.logs = this.logs.slice(excess);
        result.removed += excess;
      }

      this.emitEvent('logsCleaned', {
        removedCount: result.removed,
        cutoffTime
      });

    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : '清理失败');
    }

    return result;
  }

  /**
   * 刷新日志到存储
   */
  private async flushLogs(): Promise<void> {
    if (this.pendingLogs.length === 0) {
      return;
    }

    try {
      // 这里应该将日志写入到实际的存储系统
      // 例如：数据库、文件系统、云存储等
      console.log(`刷新 ${this.pendingLogs.length} 条审计日志`);

      // 添加到主日志数组
      this.logs.push(...this.pendingLogs);
      
      // 清空待处理日志
      this.pendingLogs = [];

      // 限制内存中的日志数量
      if (this.logs.length > this.config.maxEntries) {
        const excess = this.logs.length - this.config.maxEntries;
        this.logs = this.logs.slice(excess);
      }

      this.emitEvent('logsFlushed', {
        flushedCount: this.pendingLogs.length
      });

    } catch (error) {
      console.error('刷新审计日志失败:', error);
      throw error;
    }
  }

  /**
   * 启动刷新定时器
   */
  private startFlushTimer(): void {
    this.flushTimer = setInterval(async () => {
      try {
        await this.flushLogs();
      } catch (error) {
        console.error('定时刷新审计日志失败:', error);
      }
    }, this.config.flushInterval);
  }

  /**
   * 停止刷新定时器
   */
  private stopFlushTimer(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = undefined;
    }
  }

  /**
   * 生成日志ID
   */
  private generateLogId(): string {
    return `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 清理日志条目
   */
  private sanitizeLogEntry(entry: AuditLogEntry): void {
    // 移除敏感信息
    if (this.config.anonymization.enabled) {
      this.config.anonymization.fieldsToAnonymize.forEach(field => {
        if (entry.metadata && entry.metadata[field]) {
          entry.metadata[field] = this.anonymizeData(entry.metadata[field]);
        }
      });
    }

    // 验证必要字段
    if (!entry.description || entry.description.trim().length === 0) {
      throw new Error('审计日志描述不能为空');
    }

    if (!entry.action) {
      throw new Error('审计操作类型不能为空');
    }

    if (!entry.category) {
      throw new Error('审计分类不能为空');
    }
  }

  /**
   * 匿名化数据
   */
  private anonymizeData(data: string): string {
    if (data.length <= 8) {
      return '*'.repeat(data.length);
    }
    return data.substring(0, 4) + '*'.repeat(data.length - 8) + data.substring(data.length - 4);
  }

  /**
   * 触发实时警报
   */
  private async triggerRealTimeAlert(entry: AuditLogEntry): Promise<void> {
    try {
      const alert = {
        level: entry.level,
        action: entry.action,
        user: entry.userAddress,
        description: entry.description,
        timestamp: entry.timestamp,
        metadata: entry.metadata
      };

      // 这里需要根据实际的警报系统实现
      console.log('触发实时审计警报:', alert);

      this.emitEvent('realTimeAlert', { alert });
    } catch (error) {
      console.error('触发实时警报失败:', error);
    }
  }

  /**
   * 转换为CSV格式
   */
  private convertToCSV(logs: AuditLogEntry[]): string {
    const headers = [
      'ID', 'Timestamp', 'Level', 'Action', 'Category', 'User', 'Description', 
      'Network', 'Transaction Hash', 'Tags'
    ];
    
    const rows = [headers.join(',')];
    
    logs.forEach(log => {
      const row = [
        log.id,
        new Date(log.timestamp).toISOString(),
        log.level,
        log.action,
        log.category,
        log.userAddress || '',
        `"${log.description.replace(/"/g, '""')}"`,
        log.networkId || '',
        log.transactionHash || '',
        log.tags ? `"${log.tags.join(';')}"` : ''
      ];
      rows.push(row.join(','));
    });
    
    return rows.join('\n');
  }

  /**
   * 转换为XML格式
   */
  private convertToXML(logs: AuditLogEntry[]): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<auditLogs>\n';
    
    logs.forEach(log => {
      xml += '  <logEntry>\n';
      xml += `    <id>${log.id}</id>\n`;
      xml += `    <timestamp>${new Date(log.timestamp).toISOString()}</timestamp>\n`;
      xml += `    <level>${log.level}</level>\n`;
      xml += `    <action>${log.action}</action>\n`;
      xml += `    <category>${log.category}</category>\n`;
      if (log.userAddress) xml += `    <userAddress>${log.userAddress}</userAddress>\n`;
      xml += `    <description><![CDATA[${log.description}]]></description>\n`;
      if (log.networkId) xml += `    <networkId>${log.networkId}</networkId>\n`;
      if (log.transactionHash) xml += `    <transactionHash>${log.transactionHash}</transactionHash>\n`;
      if (log.tags && log.tags.length > 0) {
        xml += '    <tags>\n';
        log.tags.forEach(tag => xml += `      <tag>${tag}</tag>\n`);
        xml += '    </tags>\n';
      }
      xml += '  </logEntry>\n';
    });
    
    xml += '</auditLogs>';
    return xml;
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
  getConfig(): AuditConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<AuditConfig>): void {
    this.config = { ...this.config, ...config };
    
    if (config.enabled !== undefined) {
      if (config.enabled && !this.flushTimer) {
        this.startFlushTimer();
      } else if (!config.enabled && this.flushTimer) {
        this.stopFlushTimer();
      }
    }
  }

  /**
   * 销毁审计日志器
   */
  destroy(): void {
    this.stopFlushTimer();
    this.flushLogs(); // 最后一次刷新
    this.eventListeners.clear();
  }
}
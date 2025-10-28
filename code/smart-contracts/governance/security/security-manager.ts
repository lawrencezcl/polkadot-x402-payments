/**
 * 安全策略类型枚举
 */
export enum SecurityPolicyType {
  RATE_LIMIT = 'rate_limit',
  AMOUNT_LIMIT = 'amount_limit',
  TIME_WINDOW = 'time_window',
  GEOGRAPHIC_RESTRICTION = 'geographic_restriction',
  WHITELIST = 'whitelist',
  BLACKLIST = 'blacklist',
  BEHAVIOR_ANOMALY = 'behavior_anomaly',
  TRANSACTION_PATTERN = 'transaction_pattern'
}

/**
 * 安全策略状态枚举
 */
export enum SecurityPolicyStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  SUSPENDED = 'suspended',
  TESTING = 'testing'
}

/**
 * 安全策略接口
 */
export interface SecurityPolicy {
  id: string;
  name: string;
  description: string;
  type: SecurityPolicyType;
  status: SecurityPolicyStatus;
  config: SecurityPolicyConfig;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  metadata?: Record<string, any>;
}

/**
 * 安全策略配置接口
 */
export interface SecurityPolicyConfig {
  // 速率限制配置
  rateLimit?: {
    maxRequests: number;
    timeWindow: number; // 秒
    burstLimit?: number;
  };

  // 金额限制配置
  amountLimit?: {
    maxAmount: string;
    minAmount?: string;
    currency: string;
    timeWindow?: number;
  };

  // 时间窗口配置
  timeWindow?: {
    startTime: string; // HH:mm
    endTime: string; // HH:mm
    timezone: string;
    daysOfWeek?: number[];
  };

  // 地理位置限制配置
  geographicRestriction?: {
    allowedCountries?: string[];
    blockedCountries?: string[];
    allowedRegions?: string[];
    blockedRegions?: string[];
  };

  // 白名单配置
  whitelist?: {
    addresses?: string[];
    contracts?: string[];
    networks?: number[];
    patterns?: string[];
  };

  // 黑名单配置
  blacklist?: {
    addresses?: string[];
    contracts?: string[];
    networks?: number[];
    patterns?: string[];
  };

  // 行为异常检测配置
  behaviorAnomaly?: {
    baselinePeriod: number; // 天
    anomalyThreshold: number; // 标准差倍数
    metrics: string[];
    alertEnabled: boolean;
  };

  // 交易模式检测配置
  transactionPattern?: {
    patterns: Array<{
      name: string;
      regex: string;
      riskScore: number;
      description: string;
    }>;
    minRiskScore: number;
  };
}

/**
 * 安全事件接口
 */
export interface SecurityEvent {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  policyId?: string;
  userAddress?: string;
  metadata: Record<string, any>;
  timestamp: number;
  resolved: boolean;
  resolvedAt?: number;
  resolvedBy?: string;
}

/**
 * 安全检查结果接口
 */
export interface SecurityCheckResult {
  allowed: boolean;
  reason: string;
  riskScore: number;
  triggeredPolicies: string[];
  warnings: string[];
  metadata?: Record<string, any>;
}

/**
 * 安全策略管理器
 */
export class SecurityManager {
  private policies: Map<string, SecurityPolicy> = new Map();
  private activePolicies: Set<string> = new Set();
  private securityEvents: SecurityEvent[] = [];
  private rateLimitCounters: Map<string, { count: number; resetTime: number }> = new Map();
  private behaviorBaselines: Map<string, Record<string, number>> = new Map();
  private eventListeners: Map<string, Set<Function>> = new Map();

  constructor() {
    this.initializeDefaultPolicies();
  }

  /**
   * 初始化默认策略
   */
  private initializeDefaultPolicies(): void {
    // 默认速率限制策略
    this.createPolicy({
      name: '默认速率限制',
      description: '防止API滥用和DDoS攻击',
      type: SecurityPolicyType.RATE_LIMIT,
      status: SecurityPolicyStatus.ACTIVE,
      config: {
        rateLimit: {
          maxRequests: 100,
          timeWindow: 3600, // 1小时
          burstLimit: 10
        }
      },
      createdBy: 'system',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    // 默认金额限制策略
    this.createPolicy({
      name: '大额交易监控',
      description: '监控和限制大额交易',
      type: SecurityPolicyType.AMOUNT_LIMIT,
      status: SecurityPolicyStatus.ACTIVE,
      config: {
        amountLimit: {
          maxAmount: '1000000', // 100万
          currency: 'ETH',
          timeWindow: 86400 // 24小时
        }
      },
      createdBy: 'system',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });

    // 默认黑名单策略
    this.createPolicy({
      name: '恶意地址黑名单',
      description: '阻止已知恶意地址访问',
      type: SecurityPolicyType.BLACKLIST,
      status: SecurityPolicyStatus.ACTIVE,
      config: {
        blacklist: {
          addresses: [],
          patterns: []
        }
      },
      createdBy: 'system',
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
  }

  /**
   * 创建安全策略
   */
  async createPolicy(policyData: Omit<SecurityPolicy, 'id'>): Promise<string> {
    try {
      const policyId = `policy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const policy: SecurityPolicy = {
        ...policyData,
        id: policyId,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      // 验证策略配置
      this.validatePolicyConfig(policy);

      // 存储策略
      this.policies.set(policyId, policy);

      // 如果策略处于活跃状态，添加到活跃策略集合
      if (policy.status === SecurityPolicyStatus.ACTIVE) {
        this.activePolicies.add(policyId);
      }

      // 触发事件
      this.emitEvent('policyCreated', { policy });

      console.log(`安全策略已创建: ${policy.name} (${policyId})`);
      return policyId;
    } catch (error) {
      console.error('创建安全策略失败:', error);
      throw error;
    }
  }

  /**
   * 更新安全策略
   */
  async updatePolicy(
    policyId: string,
    updates: Partial<SecurityPolicy>,
    updatedBy: string
  ): Promise<void> {
    try {
      const policy = this.policies.get(policyId);
      if (!policy) {
        throw new Error('策略不存在');
      }

      // 合并更新
      const updatedPolicy: SecurityPolicy = {
        ...policy,
        ...updates,
        id: policyId, // 保持ID不变
        updatedAt: Date.now()
      };

      // 验证更新后的配置
      this.validatePolicyConfig(updatedPolicy);

      // 更新策略
      this.policies.set(policyId, updatedPolicy);

      // 更新活跃策略集合
      if (updatedPolicy.status === SecurityPolicyStatus.ACTIVE) {
        this.activePolicies.add(policyId);
      } else {
        this.activePolicies.delete(policyId);
      }

      // 触发事件
      this.emitEvent('policyUpdated', { 
        policy: updatedPolicy, 
        updatedBy 
      });

      console.log(`安全策略已更新: ${policy.name} (${policyId})`);
    } catch (error) {
      console.error('更新安全策略失败:', error);
      throw error;
    }
  }

  /**
   * 删除安全策略
   */
  async deletePolicy(policyId: string, deletedBy: string): Promise<void> {
    try {
      const policy = this.policies.get(policyId);
      if (!policy) {
        throw new Error('策略不存在');
      }

      // 从存储中删除
      this.policies.delete(policyId);
      this.activePolicies.delete(policyId);

      // 清理相关数据
      this.cleanupPolicyData(policyId);

      // 触发事件
      this.emitEvent('policyDeleted', { 
        policy, 
        deletedBy 
      });

      console.log(`安全策略已删除: ${policy.name} (${policyId})`);
    } catch (error) {
      console.error('删除安全策略失败:', error);
      throw error;
    }
  }

  /**
   * 执行安全检查
   */
  async performSecurityCheck(
    context: {
      userAddress?: string;
      action: string;
      amount?: string;
      currency?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<SecurityCheckResult> {
    try {
      const triggeredPolicies: string[] = [];
      const warnings: string[] = [];
      let riskScore = 0;
      let allowed = true;
      let reason = '所有安全检查通过';

      // 获取所有活跃策略
      const activePolicyList = Array.from(this.activePolicies)
        .map(id => this.policies.get(id))
        .filter(policy => policy !== undefined) as SecurityPolicy[];

      // 逐个检查策略
      for (const policy of activePolicyList) {
        const policyResult = await this.evaluatePolicy(policy, context);
        
        if (!policyResult.allowed) {
          allowed = false;
          triggeredPolicies.push(policy.id);
          reason = policyResult.reason;
          break; // 如果有不允许的策略，立即拒绝
        }

        if (policyResult.warnings.length > 0) {
          warnings.push(...policyResult.warnings);
        }

        riskScore += policyResult.riskScore;
      }

      // 如果没有明确拒绝但风险分数过高，也需要警告
      if (allowed && riskScore > 50) {
        warnings.push('风险分数较高，请注意安全');
      }

      // 记录安全检查事件
      this.logSecurityEvent({
        type: 'security_check',
        severity: allowed ? (warnings.length > 0 ? 'medium' : 'low') : 'high',
        description: allowed ? '安全检查通过' : '安全检查失败',
        userAddress: context.userAddress,
        metadata: {
          context,
          triggeredPolicies,
          riskScore,
          warnings
        },
        timestamp: Date.now(),
        resolved: true
      });

      return {
        allowed,
        reason,
        riskScore,
        triggeredPolicies,
        warnings,
        metadata: {
          totalPolicies: activePolicyList.length,
          checkedAt: Date.now()
        }
      };
    } catch (error) {
      console.error('执行安全检查失败:', error);
      
      // 安全检查失败时，默认拒绝
      return {
        allowed: false,
        reason: `安全检查失败: ${error instanceof Error ? error.message : '未知错误'}`,
        riskScore: 100,
        triggeredPolicies: [],
        warnings: ['安全系统异常']
      };
    }
  }

  /**
   * 评估单个策略
   */
  private async evaluatePolicy(
    policy: SecurityPolicy,
    context: any
  ): Promise<{
    allowed: boolean;
    reason: string;
    riskScore: number;
    warnings: string[];
  }> {
    try {
      switch (policy.type) {
        case SecurityPolicyType.RATE_LIMIT:
          return this.evaluateRateLimitPolicy(policy, context);
        
        case SecurityPolicyType.AMOUNT_LIMIT:
          return this.evaluateAmountLimitPolicy(policy, context);
        
        case SecurityPolicyType.WHITELIST:
          return this.evaluateWhitelistPolicy(policy, context);
        
        case SecurityPolicyType.BLACKLIST:
          return this.evaluateBlacklistPolicy(policy, context);
        
        case SecurityPolicyType.GEOGRAPHIC_RESTRICTION:
          return this.evaluateGeographicPolicy(policy, context);
        
        case SecurityPolicyType.TIME_WINDOW:
          return this.evaluateTimeWindowPolicy(policy, context);
        
        case SecurityPolicyType.BEHAVIOR_ANOMALY:
          return this.evaluateBehaviorAnomalyPolicy(policy, context);
        
        case SecurityPolicyType.TRANSACTION_PATTERN:
          return this.evaluateTransactionPatternPolicy(policy, context);
        
        default:
          return {
            allowed: true,
            reason: '未知策略类型',
            riskScore: 0,
            warnings: []
          };
      }
    } catch (error) {
      return {
        allowed: false,
        reason: `策略评估失败: ${error instanceof Error ? error.message : '未知错误'}`,
        riskScore: 10,
        warnings: ['策略执行异常']
      };
    }
  }

  /**
   * 评估速率限制策略
   */
  private evaluateRateLimitPolicy(policy: SecurityPolicy, context: any): any {
    const config = policy.config.rateLimit!;
    const userKey = context.userAddress || 'anonymous';
    const counter = this.rateLimitCounters.get(userKey) || { count: 0, resetTime: 0 };

    // 检查是否需要重置计数器
    const now = Date.now();
    if (now > counter.resetTime) {
      counter.count = 0;
      counter.resetTime = now + config.timeWindow * 1000;
    }

    counter.count++;
    this.rateLimitCounters.set(userKey, counter);

    if (counter.count > config.maxRequests) {
      return {
        allowed: false,
        reason: `超出速率限制: ${counter.count}/${config.maxRequests}`,
        riskScore: 80,
        warnings: []
      };
    }

    // 检查突发限制
    if (config.burstLimit && counter.count > config.burstLimit) {
      return {
        allowed: true,
        reason: '速率限制内',
        riskScore: 20,
        warnings: ['接近速率限制']
      };
    }

    return {
      allowed: true,
      reason: '速率限制检查通过',
      riskScore: 0,
      warnings: []
    };
  }

  /**
   * 评估金额限制策略
   */
  private evaluateAmountLimitPolicy(policy: SecurityPolicy, context: any): any {
    const config = policy.config.amountLimit!;
    
    if (!context.amount) {
      return {
        allowed: true,
        reason: '无金额信息',
        riskScore: 0,
        warnings: []
      };
    }

    const amount = BigInt(context.amount);
    const maxAmount = BigInt(config.maxAmount);

    if (amount > maxAmount) {
      return {
        allowed: false,
        reason: `超出金额限制: ${context.amount}/${config.maxAmount} ${config.currency}`,
        riskScore: 90,
        warnings: []
      };
    }

    if (config.minAmount && amount < BigInt(config.minAmount)) {
      return {
        allowed: false,
        reason: `低于最小金额限制: ${context.amount}/${config.minAmount} ${config.currency}`,
        riskScore: 30,
        warnings: []
      };
    }

    return {
      allowed: true,
      reason: '金额限制检查通过',
      riskScore: 0,
      warnings: []
    };
  }

  /**
   * 评估白名单策略
   */
  private evaluateWhitelistPolicy(policy: SecurityPolicy, context: any): any {
    const config = policy.config.whitelist!;
    
    // 检查地址白名单
    if (config.addresses && context.userAddress) {
      if (!config.addresses.includes(context.userAddress)) {
        return {
          allowed: false,
          reason: '地址不在白名单中',
          riskScore: 70,
          warnings: []
        };
      }
    }

    // 检查网络白名单
    if (config.networks && context.networkId) {
      if (!config.networks.includes(context.networkId)) {
        return {
          allowed: false,
          reason: '网络不在白名单中',
          riskScore: 60,
          warnings: []
        };
      }
    }

    return {
      allowed: true,
      reason: '白名单检查通过',
      riskScore: 0,
      warnings: []
    };
  }

  /**
   * 评估黑名单策略
   */
  private evaluateBlacklistPolicy(policy: SecurityPolicy, context: any): any {
    const config = policy.config.blacklist!;
    
    // 检查地址黑名单
    if (config.addresses && context.userAddress) {
      if (config.addresses.includes(context.userAddress)) {
        return {
          allowed: false,
          reason: '地址在黑名单中',
          riskScore: 100,
          warnings: []
        };
      }
    }

    // 检查网络黑名单
    if (config.networks && context.networkId) {
      if (config.networks.includes(context.networkId)) {
        return {
          allowed: false,
          reason: '网络在黑名单中',
          riskScore: 80,
          warnings: []
        };
      }
    }

    return {
      allowed: true,
      reason: '黑名单检查通过',
      riskScore: 0,
      warnings: []
    };
  }

  /**
   * 评估地理位置策略
   */
  private evaluateGeographicPolicy(policy: SecurityPolicy, context: any): any {
    const config = policy.config.geographicRestriction!;
    
    // 这里需要根据实际的地理位置检测逻辑实现
    // 暂时返回通过
    return {
      allowed: true,
      reason: '地理位置检查通过',
      riskScore: 0,
      warnings: []
    };
  }

  /**
   * 评估时间窗口策略
   */
  private evaluateTimeWindowPolicy(policy: SecurityPolicy, context: any): any {
    const config = policy.config.timeWindow!;
    const now = new Date();
    const currentTime = now.getHours() * 100 + now.getMinutes(); // 转换为 HHmm 格式
    const currentDay = now.getDay(); // 0 = Sunday

    const startTime = this.parseTime(config.startTime);
    const endTime = this.parseTime(config.endTime);

    // 检查是否在允许的时间窗口内
    let inTimeWindow = false;
    if (startTime <= endTime) {
      // 同一天内
      inTimeWindow = currentTime >= startTime && currentTime <= endTime;
    } else {
      // 跨天
      inTimeWindow = currentTime >= startTime || currentTime <= endTime;
    }

    // 检查星期几
    if (config.daysOfWeek && !config.daysOfWeek.includes(currentDay)) {
      inTimeWindow = false;
    }

    if (!inTimeWindow) {
      return {
        allowed: false,
        reason: '不在允许的时间窗口内',
        riskScore: 40,
        warnings: []
      };
    }

    return {
      allowed: true,
      reason: '时间窗口检查通过',
      riskScore: 0,
      warnings: []
    };
  }

  /**
   * 评估行为异常策略
   */
  private evaluateBehaviorAnomalyPolicy(policy: SecurityPolicy, context: any): any {
    const config = policy.config.behaviorAnomaly!;
    
    // 这里需要根据实际的行为分析逻辑实现
    // 暂时返回通过
    return {
      allowed: true,
      reason: '行为异常检查通过',
      riskScore: 0,
      warnings: []
    };
  }

  /**
   * 评估交易模式策略
   */
  private evaluateTransactionPatternPolicy(policy: SecurityPolicy, context: any): any {
    const config = policy.config.transactionPattern!;
    
    // 这里需要根据实际的模式匹配逻辑实现
    // 暂时返回通过
    return {
      allowed: true,
      reason: '交易模式检查通过',
      riskScore: 0,
      warnings: []
    };
  }

  /**
   * 解析时间字符串 (HH:mm -> 分钟数)
   */
  private parseTime(timeStr: string): number {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 100 + minutes;
  }

  /**
   * 验证策略配置
   */
  private validatePolicyConfig(policy: SecurityPolicy): void {
    if (!policy.name || policy.name.trim().length === 0) {
      throw new Error('策略名称不能为空');
    }

    if (!policy.type) {
      throw new Error('策略类型不能为空');
    }

    // 根据策略类型验证配置
    switch (policy.type) {
      case SecurityPolicyType.RATE_LIMIT:
        if (!policy.config.rateLimit?.maxRequests || !policy.config.rateLimit?.timeWindow) {
          throw new Error('速率限制策略需要配置 maxRequests 和 timeWindow');
        }
        break;
      
      case SecurityPolicyType.AMOUNT_LIMIT:
        if (!policy.config.amountLimit?.maxAmount || !policy.config.amountLimit?.currency) {
          throw new Error('金额限制策略需要配置 maxAmount 和 currency');
        }
        break;
      
      case SecurityPolicyType.TIME_WINDOW:
        if (!policy.config.timeWindow?.startTime || !policy.config.timeWindow?.endTime) {
          throw new Error('时间窗口策略需要配置 startTime 和 endTime');
        }
        break;
    }
  }

  /**
   * 清理策略相关数据
   */
  private cleanupPolicyData(policyId: string): void {
    // 清理速率限制计数器中与该策略相关的数据
    // 这里可以根据策略ID来清理特定数据
  }

  /**
   * 记录安全事件
   */
  private logSecurityEvent(eventData: Omit<SecurityEvent, 'id'>): void {
    const event: SecurityEvent = {
      ...eventData,
      id: `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    this.securityEvents.push(event);

    // 限制事件数量
    if (this.securityEvents.length > 10000) {
      this.securityEvents = this.securityEvents.slice(-5000);
    }

    // 触发事件
    this.emitEvent('securityEvent', { event });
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
   * 获取所有策略
   */
  getAllPolicies(): SecurityPolicy[] {
    return Array.from(this.policies.values());
  }

  /**
   * 获取活跃策略
   */
  getActivePolicies(): SecurityPolicy[] {
    return Array.from(this.activePolicies)
      .map(id => this.policies.get(id))
      .filter(policy => policy !== undefined) as SecurityPolicy[];
  }

  /**
   * 获取安全事件
   */
  getSecurityEvents(limit?: number): SecurityEvent[] {
    const events = this.securityEvents.sort((a, b) => b.timestamp - a.timestamp);
    return limit ? events.slice(0, limit) : events;
  }

  /**
   * 获取策略统计
   */
  getPolicyStatistics(): {
    total: number;
    active: number;
    byType: Record<SecurityPolicyType, number>;
    byStatus: Record<SecurityPolicyStatus, number>;
  } {
    const policies = Array.from(this.policies.values());
    const byType: Record<SecurityPolicyType, number> = {} as any;
    const byStatus: Record<SecurityPolicyStatus, number> = {} as any;

    policies.forEach(policy => {
      byType[policy.type] = (byType[policy.type] || 0) + 1;
      byStatus[policy.status] = (byStatus[policy.status] || 0) + 1;
    });

    return {
      total: policies.length,
      active: this.activePolicies.size,
      byType,
      byStatus
    };
  }

  /**
   * 导出安全数据
   */
  exportSecurityData(): {
    policies: SecurityPolicy[];
    securityEvents: SecurityEvent[];
    rateLimitCounters: Array<[string, { count: number; resetTime: number }]>;
    behaviorBaselines: Array<[string, Record<string, number>]>;
  } {
    return {
      policies: this.getAllPolicies(),
      securityEvents: this.securityEvents,
      rateLimitCounters: Array.from(this.rateLimitCounters.entries()),
      behaviorBaselines: Array.from(this.behaviorBaselines.entries())
    };
  }

  /**
   * 导入安全数据
   */
  importSecurityData(data: {
    policies?: SecurityPolicy[];
    securityEvents?: SecurityEvent[];
    rateLimitCounters?: Array<[string, { count: number; resetTime: number }]>;
    behaviorBaselines?: Array<[string, Record<string, number>]>;
  }): void {
    if (data.policies) {
      data.policies.forEach(policy => {
        this.policies.set(policy.id, policy);
        if (policy.status === SecurityPolicyStatus.ACTIVE) {
          this.activePolicies.add(policy.id);
        }
      });
    }

    if (data.securityEvents) {
      this.securityEvents = data.securityEvents;
    }

    if (data.rateLimitCounters) {
      this.rateLimitCounters = new Map(data.rateLimitCounters);
    }

    if (data.behaviorBaselines) {
      this.behaviorBaselines = new Map(data.behaviorBaselines);
    }
  }
}
/**
 * 紧急级别枚举
 */
export enum EmergencyLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * 紧急停止状态接口
 */
export interface EmergencyStopStatus {
  isActive: boolean;
  level: EmergencyLevel;
  triggeredBy: string;
  triggeredAt: number;
  reason: string;
  affectedContracts: string[];
  autoResumeAt?: number;
  metadata?: Record<string, any>;
}

/**
 * 紧急停止配置接口
 */
export interface EmergencyStopConfig {
  autoResumeEnabled: boolean;
  autoResumeDelay: number; // 自动恢复延迟（秒）
  requireConfirmation: boolean; // 是否需要确认
  maxEmergencyLevel: EmergencyLevel; // 最大紧急级别
  notificationChannels: string[]; // 通知渠道
  allowedTriggers: string[]; // 允许触发紧急停止的地址
}

/**
 * 紧急停止记录接口
 */
export interface EmergencyStopRecord {
  id: string;
  status: EmergencyStopStatus;
  actions: EmergencyAction[];
  resolvedAt?: number;
  resolvedBy?: string;
  resolution?: string;
}

/**
 * 紧急操作接口
 */
export interface EmergencyAction {
  type: 'pause' | 'unpause' | 'upgrade' | 'transfer' | 'custom';
  target: string;
  parameters: Record<string, any>;
  executedAt?: number;
  executedBy?: string;
  success?: boolean;
  error?: string;
}

/**
 * 紧急停止管理器
 */
export class EmergencyStop {
  private contract: any;
  private networkManager: any;
  private config: EmergencyStopConfig;
  private currentStatus: EmergencyStopStatus | null = null;
  private records: EmergencyStopRecord[] = [];
  private eventListeners: Map<string, Set<Function>> = new Map();

  constructor(contract: any, networkManager: any, config: EmergencyStopConfig) {
    this.contract = contract;
    this.networkManager = networkManager;
    this.config = config;
  }

  /**
   * 触发紧急停止
   */
  async trigger(params: {
    reason: string;
    level: EmergencyLevel;
    affectedContracts?: string[];
    autoResumeDelay?: number;
    triggeredBy: string;
    metadata?: Record<string, any>;
  }): Promise<string> {
    try {
      // 验证触发者权限
      if (!this.isAllowedTrigger(params.triggeredBy)) {
        throw new Error('没有触发紧急停止的权限');
      }

      // 验证紧急级别
      if (!this.isValidEmergencyLevel(params.level)) {
        throw new Error('无效的紧急级别');
      }

      // 检查是否已经处于紧急状态
      if (this.currentStatus?.isActive) {
        throw new Error('系统已经处于紧急状态');
      }

      // 准备紧急停止数据
      const stopData = {
        level: params.level,
        reason: params.reason,
        affectedContracts: params.affectedContracts || [],
        autoResumeDelay: params.autoResumeDelay || this.config.autoResumeDelay
      };

      // 调用合约方法
      const result = await this.contract.methods.triggerEmergencyStop(stopData).send({
        from: params.triggeredBy
      });

      // 创建紧急停止状态
      const status: EmergencyStopStatus = {
        isActive: true,
        level: params.level,
        triggeredBy: params.triggeredBy,
        triggeredAt: Date.now(),
        reason: params.reason,
        affectedContracts: params.affectedContracts || [],
        autoResumeAt: stopData.autoResumeDelay > 0 ? 
          Date.now() + stopData.autoResumeDelay * 1000 : undefined,
        metadata: {
          ...params.metadata,
          transactionHash: result.transactionHash
        }
      };

      // 更新状态
      this.currentStatus = status;

      // 创建记录
      const record: EmergencyStopRecord = {
        id: `emergency_${Date.now()}`,
        status,
        actions: []
      };

      this.records.push(record);

      // 执行紧急操作
      await this.executeEmergencyActions(status, params.triggeredBy);

      // 调度自动恢复
      if (this.config.autoResumeEnabled && stopData.autoResumeDelay > 0) {
        this.scheduleAutoResume(stopData.autoResumeDelay);
      }

      // 发送通知
      await this.sendEmergencyNotification('triggered', status);

      // 触发事件
      this.emitEvent('emergencyTriggered', {
        status,
        record,
        transactionHash: result.transactionHash
      });

      console.log(`紧急停止已触发: ${params.level} - ${params.reason}`);
      return result.transactionHash;
    } catch (error) {
      console.error('触发紧急停止失败:', error);
      throw new Error(`触发紧急停止失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 恢复系统
   */
  async resume(params: {
    authorization: string;
    reason?: string;
    resumedBy: string;
  }): Promise<string> {
    try {
      // 验证授权
      const isAuthorized = await this.verifyResumeAuthorization(params.authorization, params.resumedBy);
      if (!isAuthorized) {
        throw new Error('恢复授权验证失败');
      }

      // 检查是否处于紧急状态
      if (!this.currentStatus?.isActive) {
        throw new Error('系统未处于紧急状态');
      }

      // 调用合约方法
      const result = await this.contract.methods.resumeFromEmergencyStop().send({
        from: params.resumedBy
      });

      // 更新状态
      this.currentStatus.isActive = false;

      // 查找当前记录
      const currentRecord = this.records.find(r => 
        r.status.triggeredAt === this.currentStatus!.triggeredAt
      );

      if (currentRecord) {
        currentRecord.resolvedAt = Date.now();
        currentRecord.resolvedBy = params.resumedBy;
        currentRecord.resolution = params.reason || '手动恢复';
      }

      // 发送通知
      await this.sendEmergencyNotification('resolved', this.currentStatus);

      // 触发事件
      this.emitEvent('emergencyResolved', {
        status: this.currentStatus,
        record: currentRecord,
        transactionHash: result.transactionHash
      });

      console.log(`系统已从紧急状态恢复`);
      return result.transactionHash;
    } catch (error) {
      console.error('恢复系统失败:', error);
      throw new Error(`恢复系统失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 获取紧急停止状态
   */
  getStatus(): EmergencyStopStatus | null {
    return this.currentStatus ? { ...this.currentStatus } : null;
  }

  /**
   * 检查是否处于紧急状态
   */
  isEmergencyActive(): boolean {
    return this.currentStatus?.isActive || false;
  }

  /**
   * 获取紧急停止记录
   */
  getRecords(limit?: number): EmergencyStopRecord[] {
    const records = this.records.sort((a, b) => b.status.triggeredAt - a.status.triggeredAt);
    return limit ? records.slice(0, limit) : records;
  }

  /**
   * 获取当前紧急记录
   */
  getCurrentRecord(): EmergencyStopRecord | null {
    if (!this.currentStatus) return null;
    
    return this.records.find(r => 
      r.status.triggeredAt === this.currentStatus!.triggeredAt
    ) || null;
  }

  /**
   * 执行紧急操作
   */
  private async executeEmergencyActions(status: EmergencyStopStatus, executor: string): Promise<void> {
    try {
      const actions: EmergencyAction[] = [];

      // 根据紧急级别决定执行的操作
      switch (status.level) {
        case EmergencyLevel.LOW:
          actions.push({
            type: 'pause',
            target: 'governance_contract',
            parameters: { reason: status.reason }
          });
          break;

        case EmergencyLevel.MEDIUM:
          actions.push(
            {
              type: 'pause',
              target: 'governance_contract',
              parameters: { reason: status.reason }
            },
            {
              type: 'pause',
              target: 'payment_contract',
              parameters: { reason: status.reason }
            }
          );
          break;

        case EmergencyLevel.HIGH:
          actions.push(
            {
              type: 'pause',
              target: 'governance_contract',
              parameters: { reason: status.reason }
            },
            {
              type: 'pause',
              target: 'payment_contract',
              parameters: { reason: status.reason }
            },
            {
              type: 'transfer',
              target: 'treasury',
              parameters: { 
                action: 'freeze',
                reason: status.reason 
              }
            }
          );
          break;

        case EmergencyLevel.CRITICAL:
          actions.push(
            {
              type: 'pause',
              target: 'all_contracts',
              parameters: { reason: status.reason }
            },
            {
              type: 'transfer',
              target: 'treasury',
              parameters: { 
                action: 'emergency_withdrawal',
                reason: status.reason 
              }
            },
            {
              type: 'upgrade',
              target: 'security_contract',
              parameters: { 
                version: 'emergency_patch',
                reason: status.reason 
              }
            }
          );
          break;
      }

      // 执行操作
      for (const action of actions) {
        try {
          await this.executeSingleEmergencyAction(action, executor);
          action.executedAt = Date.now();
          action.executedBy = executor;
          action.success = true;
        } catch (error) {
          action.executedAt = Date.now();
          action.executedBy = executor;
          action.success = false;
          action.error = error instanceof Error ? error.message : '未知错误';
          console.error(`执行紧急操作失败: ${action.type}`, error);
        }
      }

      // 更新记录中的操作
      const currentRecord = this.getCurrentRecord();
      if (currentRecord) {
        currentRecord.actions = actions;
      }
    } catch (error) {
      console.error('执行紧急操作失败:', error);
    }
  }

  /**
   * 执行单个紧急操作
   */
  private async executeSingleEmergencyAction(action: EmergencyAction, executor: string): Promise<void> {
    switch (action.type) {
      case 'pause':
        await this.pauseContract(action.target, action.parameters.reason, executor);
        break;
      
      case 'unpause':
        await this.unpauseContract(action.target, action.parameters.reason, executor);
        break;
      
      case 'upgrade':
        await this.upgradeContract(action.target, action.parameters, executor);
        break;
      
      case 'transfer':
        await this.executeTransfer(action.target, action.parameters, executor);
        break;
      
      case 'custom':
        await this.executeCustomAction(action.target, action.parameters, executor);
        break;
      
      default:
        throw new Error(`未知的紧急操作类型: ${action.type}`);
    }
  }

  /**
   * 暂停合约
   */
  private async pauseContract(contractName: string, reason: string, executor: string): Promise<void> {
    // 这里需要根据实际合约实现
    console.log(`暂停合约: ${contractName}, 原因: ${reason}`);
  }

  /**
   * 恢复合约
   */
  private async unpauseContract(contractName: string, reason: string, executor: string): Promise<void> {
    // 这里需要根据实际合约实现
    console.log(`恢复合约: ${contractName}, 原因: ${reason}`);
  }

  /**
   * 升级合约
   */
  private async upgradeContract(contractName: string, parameters: any, executor: string): Promise<void> {
    // 这里需要根据实际合约实现
    console.log(`升级合约: ${contractName}`, parameters);
  }

  /**
   * 执行转移操作
   */
  private async executeTransfer(target: string, parameters: any, executor: string): Promise<void> {
    // 这里需要根据实际合约实现
    console.log(`执行转移: ${target}`, parameters);
  }

  /**
   * 执行自定义操作
   */
  private async executeCustomAction(target: string, parameters: any, executor: string): Promise<void> {
    // 这里需要根据实际应用逻辑实现
    console.log(`执行自定义操作: ${target}`, parameters);
  }

  /**
   * 验证恢复授权
   */
  private async verifyResumeAuthorization(authorization: string, resumedBy: string): Promise<boolean> {
    // 这里需要根据实际授权机制实现
    // 可以是多签确认、超级管理员签名等
    return this.isAllowedTrigger(resumedBy);
  }

  /**
   * 检查是否为允许的触发者
   */
  private isAllowedTrigger(address: string): boolean {
    return this.config.allowedTriggers.includes(address.toLowerCase());
  }

  /**
   * 验证紧急级别
   */
  private isValidEmergencyLevel(level: EmergencyLevel): boolean {
    const levelOrder = {
      [EmergencyLevel.LOW]: 0,
      [EmergencyLevel.MEDIUM]: 1,
      [EmergencyLevel.HIGH]: 2,
      [EmergencyLevel.CRITICAL]: 3
    };

    const maxLevelOrder = levelOrder[this.config.maxEmergencyLevel];
    const currentLevelOrder = levelOrder[level];

    return currentLevelOrder <= maxLevelOrder;
  }

  /**
   * 调度自动恢复
   */
  private scheduleAutoResume(delaySeconds: number): void {
    setTimeout(async () => {
      try {
        if (this.currentStatus?.isActive) {
          console.log(`执行自动恢复，延迟 ${delaySeconds} 秒`);
          // 这里可以自动恢复，但通常需要人工确认
          await this.sendEmergencyNotification('auto_resume_scheduled', this.currentStatus);
        }
      } catch (error) {
        console.error('自动恢复失败:', error);
      }
    }, delaySeconds * 1000);
  }

  /**
   * 发送紧急通知
   */
  private async sendEmergencyNotification(type: string, status: EmergencyStopStatus): Promise<void> {
    try {
      const notification = {
        type,
        status,
        timestamp: Date.now(),
        channels: this.config.notificationChannels
      };

      // 这里需要根据实际通知系统实现
      console.log('发送紧急通知:', notification);
    } catch (error) {
      console.error('发送紧急通知失败:', error);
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
  getConfig(): EmergencyStopConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<EmergencyStopConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 导出紧急停止数据
   */
  exportEmergencyData(): {
    config: EmergencyStopConfig;
    records: EmergencyStopRecord[];
    currentStatus: EmergencyStopStatus | null;
  } {
    return {
      config: this.config,
      records: this.records,
      currentStatus: this.currentStatus
    };
  }

  /**
   * 导入紧急停止数据
   */
  importEmergencyData(data: {
    config?: EmergencyStopConfig;
    records?: EmergencyStopRecord[];
    currentStatus?: EmergencyStopStatus;
  }): void {
    if (data.config) {
      this.config = { ...this.config, ...data.config };
    }

    if (data.records) {
      this.records = data.records;
    }

    if (data.currentStatus) {
      this.currentStatus = data.currentStatus;
    }
  }
}
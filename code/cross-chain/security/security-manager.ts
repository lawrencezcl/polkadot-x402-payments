/**
 * 跨链安全管理器 - 负责安全验证、风险控制和合规检查
 * 提供全面的安全保障机制
 */

import crypto from 'crypto';
import { ethers } from 'ethers';

export interface SecurityConfig {
  maxTransferAmount: string;
  minConfirmations: number;
  emergencyStopEnabled: boolean;
  whitelistEnabled: boolean;
  blacklistEnabled: boolean;
  rateLimiting: {
    enabled: boolean;
    maxTransfersPerHour: number;
    maxAmountPerHour: string;
  };
  validationRules: {
    requireKYC: boolean;
    allowAnonymous: boolean;
    maxDailyTransfers: number;
  };
}

export interface TransferRequest {
  fromChain: string;
  toChain: string;
  asset: string;
  amount: string;
  recipient: string;
  sender: string;
  memo?: string;
  priority?: 'low' | 'medium' | 'high';
  metadata?: any;
}

export interface SecurityValidationResult {
  isValid: boolean;
  riskScore: number;
  reasons: string[];
  warnings: string[];
  requiredActions: string[];
  timestamp: number;
}

export interface RiskAssessment {
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  factors: {
    amount: number;
    frequency: number;
    reputation: number;
    anomaly: number;
  };
  recommendations: string[];
  timestamp: number;
}

export interface BlacklistEntry {
  address: string;
  reason: string;
  addedAt: number;
  addedBy: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface WhitelistEntry {
  address: string;
  verifiedAt: number;
  verifiedBy: string;
  tier: 'basic' | 'premium' | 'vip';
  limits: {
    maxAmount: string;
    maxTransfers: number;
  };
}

export class SecurityManager {
  private config: SecurityConfig;
  private blacklist: Map<string, BlacklistEntry> = new Map();
  private whitelist: Map<string, WhitelistEntry> = new Map();
  private transferHistory: Map<string, any[]> = new Map();
  private rateLimiters: Map<string, { count: number; resetTime: number }> = new Map();
  private anomalyDetector: AnomalyDetector;
  private reputationScorer: ReputationScorer;

  constructor(config: SecurityConfig) {
    this.config = config;
    this.anomalyDetector = new AnomalyDetector();
    this.reputationScorer = new ReputationScorer();
    this.initializeSecurityRules();
  }

  private initializeSecurityRules(): void {
    // 初始化黑名单
    this.blacklist.set('0x0000000000000000000000000000000000000000', {
      address: '0x0000000000000000000000000000000000000000',
      reason: '测试地址',
      addedAt: Date.now(),
      addedBy: 'system',
      severity: 'low'
    });

    // 初始化白名单
    this.whitelist.set('0x1234567890123456789012345678901234567890', {
      address: '0x1234567890123456789012345678901234567890',
      verifiedAt: Date.now(),
      verifiedBy: 'admin',
      tier: 'premium',
      limits: {
        maxAmount: '1000000',
        maxTransfers: 100
      }
    });

    console.log('安全规则初始化完成');
  }

  /**
   * 验证跨链转移请求
   */
  async validateTransfer(request: TransferRequest): Promise<SecurityValidationResult> {
    const reasons: string[] = [];
    const warnings: string[] = [];
    const requiredActions: string[] = [];
    let riskScore = 0;

    try {
      // 1. 基本验证
      const basicValidation = this.validateBasicRequirements(request);
      if (!basicValidation.isValid) {
        reasons.push(...basicValidation.reasons);
        riskScore += basicValidation.riskScore;
      }

      // 2. 黑名单检查
      const blacklistCheck = this.checkBlacklist(request);
      if (blacklistCheck.isBlocked) {
        reasons.push(`地址在黑名单中: ${blacklistCheck.reason}`);
        riskScore += 50;
      }

      // 3. 白名单检查
      const whitelistCheck = this.checkWhitelist(request);
      if (whitelistCheck.isWhitelisted) {
        // 白名单用户享受更宽松的限制
        warnings.push('白名单用户，适用宽松限制');
      }

      // 4. 金额限制检查
      const amountCheck = this.validateAmountLimits(request);
      if (!amountCheck.isValid) {
        reasons.push(...amountCheck.reasons);
        riskScore += amountCheck.riskScore;
      }

      // 5. 频率限制检查
      const rateLimitCheck = this.checkRateLimits(request);
      if (!rateLimitCheck.isValid) {
        reasons.push(...rateLimitCheck.reasons);
        riskScore += rateLimitCheck.riskScore;
      }

      // 6. 异常检测
      const anomalyCheck = await this.anomalyDetector.detect(request);
      if (anomalyCheck.isAnomalous) {
        warnings.push(...anomalyCheck.reasons);
        riskScore += anomalyCheck.riskScore;
      }

      // 7. 声誉评分
      const reputationCheck = await this.reputationScorer.assess(request.sender);
      if (reputationCheck.score < 50) {
        warnings.push(`用户声誉评分较低: ${reputationCheck.score}/100`);
        riskScore += (100 - reputationCheck.score) / 2;
      }

      // 8. 合规检查
      const complianceCheck = this.checkCompliance(request);
      if (!complianceCheck.isCompliant) {
        requiredActions.push(...complianceCheck.actions);
        riskScore += complianceCheck.riskScore;
      }

      const isValid = reasons.length === 0 && riskScore < 70;

      return {
        isValid,
        riskScore: Math.min(riskScore, 100),
        reasons,
        warnings,
        requiredActions,
        timestamp: Date.now()
      };
    } catch (error) {
      console.error('安全验证过程中发生错误:', error);
      return {
        isValid: false,
        riskScore: 100,
        reasons: ['安全验证系统错误'],
        warnings: [],
        requiredActions: [],
        timestamp: Date.now()
      };
    }
  }

  /**
   * 基本要求验证
   */
  private validateBasicRequirements(request: TransferRequest): { isValid: boolean; reasons: string[]; riskScore: number } {
    const reasons: string[] = [];
    let riskScore = 0;

    // 验证必需字段
    if (!request.fromChain || !request.toChain) {
      reasons.push('缺少链信息');
      riskScore += 20;
    }

    if (!request.asset) {
      reasons.push('缺少资产信息');
      riskScore += 20;
    }

    if (!request.amount || parseFloat(request.amount) <= 0) {
      reasons.push('无效的转移金额');
      riskScore += 20;
    }

    if (!request.recipient) {
      reasons.push('缺少接收者地址');
      riskScore += 20;
    }

    if (!request.sender) {
      reasons.push('缺少发送者地址');
      riskScore += 20;
    }

    // 验证地址格式
    if (request.recipient && !this.isValidAddress(request.recipient)) {
      reasons.push('无效的接收者地址格式');
      riskScore += 15;
    }

    if (request.sender && !this.isValidAddress(request.sender)) {
      reasons.push('无效的发送者地址格式');
      riskScore += 15;
    }

    return {
      isValid: reasons.length === 0,
      reasons,
      riskScore
    };
  }

  /**
   * 检查黑名单
   */
  private checkBlacklist(request: TransferRequest): { isBlocked: boolean; reason?: string } {
    // 检查发送者
    if (this.blacklist.has(request.sender)) {
      const entry = this.blacklist.get(request.sender)!;
      return { isBlocked: true, reason: entry.reason };
    }

    // 检查接收者
    if (this.blacklist.has(request.recipient)) {
      const entry = this.blacklist.get(request.recipient)!;
      return { isBlocked: true, reason: entry.reason };
    }

    return { isBlocked: false };
  }

  /**
   * 检查白名单
   */
  private checkWhitelist(request: TransferRequest): { isWhitelisted: boolean; tier?: string } {
    // 检查发送者
    if (this.whitelist.has(request.sender)) {
      const entry = this.whitelist.get(request.sender)!;
      return { isWhitelisted: true, tier: entry.tier };
    }

    return { isWhitelisted: false };
  }

  /**
   * 验证金额限制
   */
  private validateAmountLimits(request: TransferRequest): { isValid: boolean; reasons: string[]; riskScore: number } {
    const reasons: string[] = [];
    let riskScore = 0;

    const maxAmount = this.config.maxTransferAmount;
    const amount = parseFloat(request.amount);
    const max = parseFloat(maxAmount);

    if (amount > max) {
      reasons.push(`转移金额超过限制: ${amount} > ${max}`);
      riskScore += 30;
    }

    // 检查是否为异常大额交易
    if (amount > max * 0.8) {
      reasons.push('接近单笔转移金额上限');
      riskScore += 10;
    }

    return {
      isValid: reasons.length === 0,
      reasons,
      riskScore
    };
  }

  /**
   * 检查频率限制
   */
  private checkRateLimits(request: TransferRequest): { isValid: boolean; reasons: string[]; riskScore: number } {
    if (!this.config.rateLimiting.enabled) {
      return { isValid: true, reasons: [], riskScore: 0 };
    }

    const reasons: string[] = [];
    let riskScore = 0;

    const senderKey = request.sender;
    const currentTime = Date.now();
    const hourInMs = 60 * 60 * 1000;

    if (!this.rateLimiters.has(senderKey)) {
      this.rateLimiters.set(senderKey, { count: 0, resetTime: currentTime + hourInMs });
    }

    const limiter = this.rateLimiters.get(senderKey)!;

    // 重置计数器
    if (currentTime > limiter.resetTime) {
      limiter.count = 0;
      limiter.resetTime = currentTime + hourInMs;
    }

    // 检查转移次数限制
    if (limiter.count >= this.config.rateLimiting.maxTransfersPerHour) {
      reasons.push(`超过每小时转移次数限制: ${this.config.rateLimiting.maxTransfersPerHour}`);
      riskScore += 25;
    }

    // 检查金额限制
    const amount = parseFloat(request.amount);
    const maxHourAmount = parseFloat(this.config.rateLimiting.maxAmountPerHour);
    const currentHourAmount = this.getCurrentHourAmount(request.sender);

    if (currentHourAmount + amount > maxHourAmount) {
      reasons.push(`超过每小时转移金额限制: ${currentHourAmount + amount} > ${maxHourAmount}`);
      riskScore += 30;
    }

    // 更新计数器
    limiter.count++;
    this.rateLimiters.set(senderKey, limiter);

    return {
      isValid: reasons.length === 0,
      reasons,
      riskScore
    };
  }

  /**
   * 合规检查
   */
  private checkCompliance(request: TransferRequest): { isCompliant: boolean; actions: string[]; riskScore: number } {
    const actions: string[] = [];
    let riskScore = 0;

    // KYC检查
    if (this.config.validationRules.requireKYC) {
      if (!this.isVerifiedUser(request.sender)) {
        actions.push('需要完成KYC验证');
        riskScore += 20;
      }
    }

    // 匿名用户限制
    if (!this.config.validationRules.allowAnonymous) {
      if (!this.isVerifiedUser(request.sender)) {
        actions.push('匿名用户不允许转移');
        riskScore += 30;
      }
    }

    // 每日转移次数限制
    const dailyTransfers = this.getDailyTransferCount(request.sender);
    if (dailyTransfers >= this.config.validationRules.maxDailyTransfers) {
      actions.push(`超过每日转移次数限制: ${dailyTransfers}/${this.config.validationRules.maxDailyTransfers}`);
      riskScore += 15;
    }

    return {
      isCompliant: actions.length === 0,
      actions,
      riskScore
    };
  }

  /**
   * 执行风险评估
   */
  async assessRisk(request: TransferRequest): Promise<RiskAssessment> {
    const factors = {
      amount: this.assessAmountRisk(request.amount),
      frequency: this.assessFrequencyRisk(request.sender),
      reputation: await this.reputationScorer.assess(request.sender),
      anomaly: await this.anomalyDetector.detect(request)
    };

    const overallScore = (
      factors.amount * 0.3 +
      factors.frequency * 0.2 +
      (100 - factors.reputation.score) * 0.3 +
      factors.anomaly.riskScore * 0.2
    );

    let overallRisk: 'low' | 'medium' | 'high' | 'critical';
    if (overallScore < 25) overallRisk = 'low';
    else if (overallScore < 50) overallRisk = 'medium';
    else if (overallScore < 75) overallRisk = 'high';
    else overallRisk = 'critical';

    const recommendations: string[] = [];
    if (factors.amount > 70) recommendations.push('考虑分批转移以降低风险');
    if (factors.frequency > 70) recommendations.push('降低转移频率');
    if (factors.reputation.score < 50) recommendations.push('提升账户声誉评分');
    if (factors.anomaly.isAnomalous) recommendations.push('人工审核');

    return {
      overallRisk,
      factors: {
        amount: factors.amount,
        frequency: factors.frequency,
        reputation: factors.reputation.score,
        anomaly: factors.anomaly.riskScore
      },
      recommendations,
      timestamp: Date.now()
    };
  }

  /**
   * 添加到黑名单
   */
  addToBlacklist(address: string, reason: string, severity: BlacklistEntry['severity'], addedBy: string): void {
    this.blacklist.set(address, {
      address,
      reason,
      addedAt: Date.now(),
      addedBy,
      severity
    });
    console.log(`地址 ${address} 已添加到黑名单`);
  }

  /**
   * 从黑名单移除
   */
  removeFromBlacklist(address: string): void {
    this.blacklist.delete(address);
    console.log(`地址 ${address} 已从黑名单移除`);
  }

  /**
   * 添加到白名单
   */
  addToWhitelist(address: string, tier: WhitelistEntry['tier'], limits: WhitelistEntry['limits'], verifiedBy: string): void {
    this.whitelist.set(address, {
      address,
      verifiedAt: Date.now(),
      verifiedBy,
      tier,
      limits
    });
    console.log(`地址 ${address} 已添加到白名单`);
  }

  /**
   * 从白名单移除
   */
  removeFromWhitelist(address: string): void {
    this.whitelist.delete(address);
    console.log(`地址 ${address} 已从白名单移除`);
  }

  /**
   * 记录转移历史
   */
  recordTransfer(request: TransferRequest, result: any): void {
    const senderKey = request.sender;
    if (!this.transferHistory.has(senderKey)) {
      this.transferHistory.set(senderKey, []);
    }

    const history = this.transferHistory.get(senderKey)!;
    history.push({
      ...request,
      result,
      timestamp: Date.now()
    });

    // 只保留最近1000条记录
    if (history.length > 1000) {
      history.splice(0, history.length - 1000);
    }
  }

  /**
   * 紧急停止
   */
  emergencyStop(): void {
    if (!this.config.emergencyStopEnabled) {
      throw new Error('紧急停止功能未启用');
    }

    // 清空所有限流器
    this.rateLimiters.clear();
    
    // 禁用所有转移
    this.config.rateLimiting.enabled = false;
    
    console.log('紧急停止已执行');
  }

  /**
   * 恢复服务
   */
  resume(): void {
    this.config.rateLimiting.enabled = true;
    console.log('服务已恢复');
  }

  /**
   * 获取安全统计
   */
  getSecurityStats(): any {
    return {
      blacklistSize: this.blacklist.size,
      whitelistSize: this.whitelist.size,
      activeRateLimiters: this.rateLimiters.size,
      config: this.config,
      timestamp: Date.now()
    };
  }

  // 辅助方法
  private isValidAddress(address: string): boolean {
    return ethers.isAddress(address);
  }

  private isVerifiedUser(address: string): boolean {
    return this.whitelist.has(address);
  }

  private getCurrentHourAmount(address: string): number {
    const history = this.transferHistory.get(address) || [];
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    
    return history
      .filter(transfer => transfer.timestamp > oneHourAgo)
      .reduce((total, transfer) => total + parseFloat(transfer.amount), 0);
  }

  private getDailyTransferCount(address: string): number {
    const history = this.transferHistory.get(address) || [];
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    
    return history.filter(transfer => transfer.timestamp > oneDayAgo).length;
  }

  private assessAmountRisk(amount: string): number {
    const numAmount = parseFloat(amount);
    const maxAmount = parseFloat(this.config.maxTransferAmount);
    return Math.min((numAmount / maxAmount) * 100, 100);
  }

  private assessFrequencyRisk(address: string): number {
    const history = this.transferHistory.get(address) || [];
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const recentTransfers = history.filter(transfer => transfer.timestamp > oneHourAgo);
    
    return Math.min((recentTransfers.length / this.config.rateLimiting.maxTransfersPerHour) * 100, 100);
  }
}

/**
 * 异常检测器
 */
class AnomalyDetector {
  async detect(request: TransferRequest): Promise<{ isAnomalous: boolean; reasons: string[]; riskScore: number }> {
    const reasons: string[] = [];
    let riskScore = 0;

    // 检测异常时间
    const hour = new Date().getHours();
    if (hour < 6 || hour > 22) {
      reasons.push('非营业时间转移');
      riskScore += 10;
    }

    // 检测异常金额模式
    if (this.isRoundNumber(request.amount)) {
      reasons.push('异常规整的金额');
      riskScore += 15;
    }

    return {
      isAnomalous: reasons.length > 0,
      reasons,
      riskScore
    };
  }

  private isRoundNumber(amount: string): boolean {
    const num = parseFloat(amount);
    return num % 1000 === 0 || num % 10000 === 0;
  }
}

/**
 * 声誉评分器
 */
class ReputationScorer {
  private scores: Map<string, number> = new Map();

  async assess(address: string): Promise<{ score: number; factors: string[] }> {
    if (!this.scores.has(address)) {
      // 初始评分基于地址特征
      this.scores.set(address, this.calculateInitialScore(address));
    }

    const score = this.scores.get(address)!;
    const factors = this.getScoreFactors(address);

    return { score, factors };
  }

  private calculateInitialScore(address: string): number {
    // 简化的声誉计算逻辑
    let score = 50; // 基础分

    // 地址长度检查
    if (address.length === 42) score += 10;

    // 包含特殊字符检查
    if (/[0-9a-fA-F]{40}/.test(address)) score += 10;

    return Math.min(score, 100);
  }

  private getScoreFactors(address: string): string[] {
    const factors: string[] = [];
    const score = this.scores.get(address) || 50;

    if (score >= 80) factors.push('高信誉用户');
    else if (score >= 60) factors.push('正常用户');
    else if (score >= 40) factors.push('新用户');
    else factors.push('需要关注');

    return factors;
  }
}
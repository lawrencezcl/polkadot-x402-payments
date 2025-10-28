/**
 * 投票配置接口
 */
export interface VotingConfig {
  votingPeriod: number; // 投票期（秒）
  quorumThreshold: number; // 法定人数阈值 (0-1)
  majorityThreshold: number; // 多数阈值 (0-1)
  minWeight: number; // 最小投票权重
  maxWeight: number; // 最大投票权重
  delegationEnabled: boolean; // 是否允许委托投票
  quadraticVoting: boolean; // 是否使用二次投票
  emergencyVotingPeriod: number; // 紧急投票期
}

/**
 * 投票权重计算器
 */
export interface IWeightCalculator {
  calculateWeight(address: string, proposalId: string): Promise<number>;
  calculateQuadraticWeight(address: string, proposalId: string): Promise<number>;
}

/**
 * 委托投票记录
 */
export interface Delegation {
  delegator: string;
  delegate: string;
  weight: number;
  createdAt: number;
  expiresAt?: number;
  metadata?: Record<string, any>;
}

/**
 * 投票记录
 */
export interface Vote {
  voter: string;
  proposalId: string;
  support: boolean;
  weight: number;
  delegated: boolean;
  reason?: string;
  timestamp: number;
  signature?: string;
}

/**
 * 投票统计
 */
export interface VoteStats {
  proposalId: string;
  totalWeight: number;
  supportWeight: number;
  againstWeight: number;
  uniqueVoters: number;
  participationRate: number;
  result: 'support' | 'against' | 'tie' | 'pending';
}

/**
 * 投票合约管理器
 */
export class VotingContract {
  private contract: any;
  private networkManager: any;
  private config: VotingConfig;
  private weightCalculator: IWeightCalculator;
  private votes: Map<string, Map<string, Vote>> = new Map(); // proposalId -> voter -> vote
  private delegations: Map<string, Delegation> = new Map(); // delegator -> delegation

  constructor(
    contract: any,
    networkManager: any,
    config: VotingConfig,
    weightCalculator: IWeightCalculator
  ) {
    this.contract = contract;
    this.networkManager = networkManager;
    this.config = config;
    this.weightCalculator = weightCalculator;
  }

  /**
   * 投票
   */
  async vote(
    proposalId: string,
    voter: string,
    support: boolean,
    reason?: string
  ): Promise<string> {
    try {
      // 检查是否已经投票
      if (this.hasVoted(proposalId, voter)) {
        throw new Error('已经投过票');
      }

      // 计算投票权重
      let weight = await this.weightCalculator.calculateWeight(voter, proposalId);
      
      // 检查最小权重
      if (weight < this.config.minWeight) {
        throw new Error(`投票权重 ${weight} 低于最小要求 ${this.config.minWeight}`);
      }

      // 如果使用二次投票
      if (this.config.quadraticVoting) {
        weight = await this.weightCalculator.calculateQuadraticWeight(voter, proposalId);
      }

      // 检查委托投票
      const delegation = this.delegations.get(voter);
      if (delegation && delegation.expiresAt && delegation.expiresAt > Date.now()) {
        // 委托投票
        weight = delegation.weight;
        
        // 调用委托投票方法
        const result = await this.contract.methods.delegatedVote(
          proposalId,
          delegation.delegate,
          support,
          reason || ''
        ).send({ from: delegation.delegate });

        // 记录委托投票
        this.recordVote({
          voter,
          proposalId,
          support,
          weight,
          delegated: true,
          reason,
          timestamp: Date.now(),
          signature: result.transactionHash
        });

        return result.transactionHash;
      } else {
        // 直接投票
        const result = await this.contract.methods.vote(
          proposalId,
          support,
          reason || ''
        ).send({ from: voter });

        // 记录投票
        this.recordVote({
          voter,
          proposalId,
          support,
          weight,
          delegated: false,
          reason,
          timestamp: Date.now(),
          signature: result.transactionHash
        });

        return result.transactionHash;
      }
    } catch (error) {
      console.error('投票失败:', error);
      throw new Error(`投票失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 委托投票
   */
  async delegate(
    delegator: string,
    delegate: string,
    weight: number,
    expiresAt?: number
  ): Promise<string> {
    try {
      // 验证委托参数
      if (delegator === delegate) {
        throw new Error('不能委托给自己');
      }

      if (weight <= 0 || weight > this.config.maxWeight) {
        throw new Error(`委托权重必须在 0-${this.config.maxWeight} 之间`);
      }

      // 检查是否已有委托
      if (this.delegations.has(delegator)) {
        throw new Error('已经存在委托投票');
      }

      // 创建委托记录
      const delegation: Delegation = {
        delegator,
        delegate,
        weight,
        createdAt: Date.now(),
        expiresAt
      };

      // 调用合约方法
      const result = await this.contract.methods.delegate(
        delegate,
        weight,
        expiresAt || 0
      ).send({ from: delegator });

      // 存储委托记录
      this.delegations.set(delegator, delegation);

      return result.transactionHash;
    } catch (error) {
      console.error('委托投票失败:', error);
      throw new Error(`委托投票失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 撤销委托
   */
  async revokeDelegation(delegator: string): Promise<string> {
    try {
      const delegation = this.delegations.get(delegator);
      if (!delegation) {
        throw new Error('没有找到委托记录');
      }

      // 调用合约方法
      const result = await this.contract.methods.revokeDelegation().send({ from: delegator });

      // 移除委托记录
      this.delegations.delete(delegator);

      return result.transactionHash;
    } catch (error) {
      console.error('撤销委托失败:', error);
      throw new Error(`撤销委托失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 获取投票记录
   */
  getVote(proposalId: string, voter: string): Vote | undefined {
    const proposalVotes = this.votes.get(proposalId);
    return proposalVotes?.get(voter);
  }

  /**
   * 检查是否已经投票
   */
  hasVoted(proposalId: string, voter: string): boolean {
    return this.getVote(proposalId, voter) !== undefined;
  }

  /**
   * 获取提案的所有投票
   */
  getProposalVotes(proposalId: string): Vote[] {
    const proposalVotes = this.votes.get(proposalId);
    return proposalVotes ? Array.from(proposalVotes.values()) : [];
  }

  /**
   * 计算投票统计
   */
  calculateVoteStats(proposalId: string, totalEligibleWeight: number): VoteStats {
    const votes = this.getProposalVotes(proposalId);
    
    const totalWeight = votes.reduce((sum, vote) => sum + vote.weight, 0);
    const supportWeight = votes
      .filter(vote => vote.support)
      .reduce((sum, vote) => sum + vote.weight, 0);
    const againstWeight = totalWeight - supportWeight;
    const uniqueVoters = votes.length;
    const participationRate = totalEligibleWeight > 0 ? totalWeight / totalEligibleWeight : 0;

    let result: 'support' | 'against' | 'tie' | 'pending';
    if (participationRate < this.config.quorumThreshold) {
      result = 'pending';
    } else if (supportWeight > againstWeight) {
      result = 'support';
    } else if (againstWeight > supportWeight) {
      result = 'against';
    } else {
      result = 'tie';
    }

    return {
      proposalId,
      totalWeight,
      supportWeight,
      againstWeight,
      uniqueVoters,
      participationRate,
      result
    };
  }

  /**
   * 获取委托记录
   */
  getDelegation(delegator: string): Delegation | undefined {
    return this.delegations.get(delegator);
  }

  /**
   * 获取所有委托记录
   */
  getAllDelegations(): Delegation[] {
    return Array.from(this.delegations.values());
  }

  /**
   * 获取委托给指定地址的所有委托
   */
  getDelegationsTo(delegate: string): Delegation[] {
    return Array.from(this.delegations.values()).filter(
      delegation => delegation.delegate === delegate
    );
  }

  /**
   * 获取委托给指定地址的总权重
   */
  async getTotalDelegatedWeight(delegate: string): Promise<number> {
    const delegations = this.getDelegationsTo(delegate);
    const now = Date.now();
    
    return delegations
      .filter(d => !d.expiresAt || d.expiresAt > now)
      .reduce((sum, d) => sum + d.weight, 0);
  }

  /**
   * 检查投票期是否有效
   */
  isVotingPeriodValid(proposalCreatedAt: number, proposalVotingPeriod: number): boolean {
    const now = Date.now();
    const votingEndTime = proposalCreatedAt + proposalVotingPeriod * 1000;
    return now <= votingEndTime;
  }

  /**
   * 获取剩余投票时间
   */
  getRemainingVotingTime(proposalCreatedAt: number, proposalVotingPeriod: number): number {
    const now = Date.now();
    const votingEndTime = proposalCreatedAt + proposalVotingPeriod * 1000;
    return Math.max(0, votingEndTime - now);
  }

  /**
   * 批量获取投票权重
   */
  async batchGetWeights(
    addresses: string[],
    proposalId: string
  ): Promise<Map<string, number>> {
    const weights = new Map<string, number>();
    
    await Promise.all(
      addresses.map(async (address) => {
        try {
          const weight = await this.weightCalculator.calculateWeight(address, proposalId);
          weights.set(address, weight);
        } catch (error) {
          console.error(`获取地址 ${address} 的投票权重失败:`, error);
          weights.set(address, 0);
        }
      })
    );

    return weights;
  }

  /**
   * 获取投票配置
   */
  getConfig(): VotingConfig {
    return { ...this.config };
  }

  /**
   * 更新投票配置
   */
  updateConfig(config: Partial<VotingConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 记录投票
   */
  private recordVote(vote: Vote): void {
    if (!this.votes.has(vote.proposalId)) {
      this.votes.set(vote.proposalId, new Map());
    }
    
    this.votes.get(vote.proposalId)!.set(vote.voter, vote);
  }

  /**
   * 清理过期的委托
   */
  cleanupExpiredDelegations(): void {
    const now = Date.now();
    const expiredDelegators: string[] = [];

    for (const [delegator, delegation] of this.delegations.entries()) {
      if (delegation.expiresAt && delegation.expiresAt <= now) {
        expiredDelegators.push(delegator);
      }
    }

    // 移除过期委托
    expiredDelegators.forEach(delegator => {
      this.delegations.delete(delegator);
    });

    if (expiredDelegators.length > 0) {
      console.log(`清理了 ${expiredDelegations.length} 个过期委托`);
    }
  }

  /**
   * 导出投票数据
   */
  exportVotingData(): {
    votes: Vote[];
    delegations: Delegation[];
    config: VotingConfig;
  } {
    const votes: Vote[] = [];
    for (const proposalVotes of this.votes.values()) {
      votes.push(...proposalVotes.values());
    }

    return {
      votes,
      delegations: Array.from(this.delegations.values()),
      config: this.config
    };
  }

  /**
   * 导入投票数据
   */
  importVotingData(data: {
    votes?: Vote[];
    delegations?: Delegation[];
    config?: VotingConfig;
  }): void {
    if (data.votes) {
      data.votes.forEach(vote => {
        this.recordVote(vote);
      });
    }

    if (data.delegations) {
      data.delegations.forEach(delegation => {
        this.delegations.set(delegation.delegator, delegation);
      });
    }

    if (data.config) {
      this.updateConfig(data.config);
    }
  }
}

/**
 * 默认权重计算器
 */
export class DefaultWeightCalculator implements IWeightCalculator {
  private tokenBalances: Map<string, number> = new Map();
  private proposalWeights: Map<string, Map<string, number>> = new Map();

  constructor(tokenBalances?: Map<string, number>) {
    if (tokenBalances) {
      this.tokenBalances = new Map(tokenBalances);
    }
  }

  async calculateWeight(address: string, proposalId: string): Promise<number> {
    // 检查是否有专门的提案权重
    const proposalWeightMap = this.proposalWeights.get(proposalId);
    if (proposalWeightMap && proposalWeightMap.has(address)) {
      return proposalWeightMap.get(address)!;
    }

    // 使用代币余额作为权重
    return this.tokenBalances.get(address) || 0;
  }

  async calculateQuadraticWeight(address: string, proposalId: string): Promise<number> {
    const linearWeight = await this.calculateWeight(address, proposalId);
    return Math.sqrt(linearWeight);
  }

  setTokenBalance(address: string, balance: number): void {
    this.tokenBalances.set(address, balance);
  }

  setProposalWeight(proposalId: string, address: string, weight: number): void {
    if (!this.proposalWeights.has(proposalId)) {
      this.proposalWeights.set(proposalId, new Map());
    }
    this.proposalWeights.get(proposalId)!.set(address, weight);
  }

  getTokenBalance(address: string): number {
    return this.tokenBalances.get(address) || 0;
  }
}
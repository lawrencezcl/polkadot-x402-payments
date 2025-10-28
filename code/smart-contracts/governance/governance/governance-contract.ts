/**
 * 治理提案接口
 */
export interface GovernanceProposal {
  id: string;
  title: string;
  description: string;
  proposer: string;
  createdAt: number;
  votingPeriod: number;
  requiredQuorum: number;
  requiredMajority: number;
  status: ProposalStatus;
  actions: ProposalAction[];
  votes: ProposalVote[];
  executionData?: ExecutionData;
  metadata?: Record<string, any>;
}

/**
 * 提案状态枚举
 */
export enum ProposalStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  SUCCEEDED = 'succeeded',
  DEFEATED = 'defeated',
  EXECUTED = 'executed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled'
}

/**
 * 提案操作接口
 */
export interface ProposalAction {
  target: string;
  value: string; // 以 wei 为单位
  data: string;
  description?: string;
}

/**
 * 投票接口
 */
export interface ProposalVote {
  voter: string;
  support: boolean;
  weight: number;
  reason?: string;
  timestamp: number;
  signature?: string;
}

/**
 * 执行数据接口
 */
export interface ExecutionData {
  executedAt: number;
  executor: string;
  transactionHash: string;
  gasUsed: string;
  success: boolean;
  error?: string;
}

/**
 * 治理配置接口
 */
export interface GovernanceConfig {
  votingPeriod: number; // 投票期（秒）
  quorumThreshold: number; // 法定人数阈值 (0-1)
  majorityThreshold: number; // 多数阈值 (0-1)
  minProposalWeight: number; // 最小提案权重
  executionDelay: number; // 执行延迟（秒）
  emergencyQuorum: number; // 紧急提案法定人数
  maxActionsPerProposal: number; // 每个提案最大操作数
}

/**
 * 治理合约接口
 */
export interface IGovernanceContract {
  createProposal(proposal: Omit<GovernanceProposal, 'id' | 'status' | 'votes' | 'createdAt'>): Promise<string>;
  vote(proposalId: string, support: boolean, weight: number, reason?: string): Promise<string>;
  executeProposal(proposalId: string): Promise<string>;
  cancelProposal(proposalId: string): Promise<string>;
  getProposal(proposalId: string): Promise<GovernanceProposal>;
  getProposals(status?: ProposalStatus): Promise<GovernanceProposal[]>;
}

/**
 * 治理合约管理器
 */
export class GovernanceContract implements IGovernanceContract {
  private contract: any;
  private networkManager: any;
  private config: GovernanceConfig;

  constructor(contract: any, networkManager: any, config: GovernanceConfig) {
    this.contract = contract;
    this.networkManager = networkManager;
    this.config = config;
  }

  /**
   * 创建提案
   */
  async createProposal(
    proposal: Omit<GovernanceProposal, 'id' | 'status' | 'votes' | 'createdAt'>
  ): Promise<string> {
    try {
      // 验证提案
      this.validateProposal(proposal);

      // 构建交易数据
      const actions = proposal.actions.map(action => ({
        target: action.target,
        value: action.value,
        data: action.data
      }));

      // 调用合约方法
      const result = await this.contract.methods.createProposal(
        proposal.title,
        proposal.description,
        actions,
        proposal.votingPeriod || this.config.votingPeriod,
        proposal.requiredQuorum || this.config.quorumThreshold,
        proposal.requiredMajority || this.config.majorityThreshold
      ).send({ from: proposal.proposer });

      return result.transactionHash;
    } catch (error) {
      console.error('创建提案失败:', error);
      throw new Error(`创建提案失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 投票
   */
  async vote(
    proposalId: string,
    support: boolean,
    weight: number,
    reason?: string
  ): Promise<string> {
    try {
      // 验证投票
      if (weight <= 0) {
        throw new Error('投票权重必须大于0');
      }

      const result = await this.contract.methods.vote(
        proposalId,
        support,
        weight,
        reason || ''
      ).send();

      return result.transactionHash;
    } catch (error) {
      console.error('投票失败:', error);
      throw new Error(`投票失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 执行提案
   */
  async executeProposal(proposalId: string): Promise<string> {
    try {
      const result = await this.contract.methods.executeProposal(proposalId).send();
      return result.transactionHash;
    } catch (error) {
      console.error('执行提案失败:', error);
      throw new Error(`执行提案失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 取消提案
   */
  async cancelProposal(proposalId: string): Promise<string> {
    try {
      const result = await this.contract.methods.cancelProposal(proposalId).send();
      return result.transactionHash;
    } catch (error) {
      console.error('取消提案失败:', error);
      throw new Error(`取消提案失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 获取提案
   */
  async getProposal(proposalId: string): Promise<GovernanceProposal> {
    try {
      const result = await this.contract.methods.getProposal(proposalId).call();
      
      return {
        id: proposalId,
        title: result.title,
        description: result.description,
        proposer: result.proposer,
        createdAt: parseInt(result.createdAt),
        votingPeriod: parseInt(result.votingPeriod),
        requiredQuorum: parseFloat(result.requiredQuorum),
        requiredMajority: parseFloat(result.requiredMajority),
        status: result.status,
        actions: result.actions.map((action: any) => ({
          target: action.target,
          value: action.value,
          data: action.data,
          description: action.description
        })),
        votes: result.votes.map((vote: any) => ({
          voter: vote.voter,
          support: vote.support,
          weight: parseInt(vote.weight),
          reason: vote.reason,
          timestamp: parseInt(vote.timestamp),
          signature: vote.signature
        }))
      };
    } catch (error) {
      console.error('获取提案失败:', error);
      throw new Error(`获取提案失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 获取提案列表
   */
  async getProposals(status?: ProposalStatus): Promise<GovernanceProposal[]> {
    try {
      const result = await this.contract.methods.getProposals(status).call();
      
      return result.map((proposalData: any, index: number) => ({
        id: proposalData.id || index.toString(),
        title: proposalData.title,
        description: proposalData.description,
        proposer: proposalData.proposer,
        createdAt: parseInt(proposalData.createdAt),
        votingPeriod: parseInt(proposalData.votingPeriod),
        requiredQuorum: parseFloat(proposalData.requiredQuorum),
        requiredMajority: parseFloat(proposalData.requiredMajority),
        status: proposalData.status,
        actions: proposalData.actions.map((action: any) => ({
          target: action.target,
          value: action.value,
          data: action.data,
          description: action.description
        })),
        votes: proposalData.votes.map((vote: any) => ({
          voter: vote.voter,
          support: vote.support,
          weight: parseInt(vote.weight),
          reason: vote.reason,
          timestamp: parseInt(vote.timestamp),
          signature: vote.signature
        }))
      }));
    } catch (error) {
      console.error('获取提案列表失败:', error);
      throw new Error(`获取提案列表失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 验证提案
   */
  private validateProposal(proposal: Omit<GovernanceProposal, 'id' | 'status' | 'votes' | 'createdAt'>): void {
    if (!proposal.title || proposal.title.trim().length === 0) {
      throw new Error('提案标题不能为空');
    }

    if (!proposal.description || proposal.description.trim().length === 0) {
      throw new Error('提案描述不能为空');
    }

    if (!proposal.proposer || proposal.proposer.trim().length === 0) {
      throw new Error('提案人地址不能为空');
    }

    if (!proposal.actions || proposal.actions.length === 0) {
      throw new Error('提案必须包含至少一个操作');
    }

    if (proposal.actions.length > this.config.maxActionsPerProposal) {
      throw new Error(`提案操作数量不能超过 ${this.config.maxActionsPerProposal}`);
    }

    // 验证操作数据
    for (const action of proposal.actions) {
      if (!action.target || action.target.trim().length === 0) {
        throw new Error('操作目标地址不能为空');
      }

      if (!action.data || action.data.trim().length === 0) {
        throw new Error('操作数据不能为空');
      }
    }

    // 验证投票参数
    if (proposal.votingPeriod && proposal.votingPeriod < 3600) { // 最小1小时
      throw new Error('投票期不能少于1小时');
    }

    if (proposal.requiredQuorum && (proposal.requiredQuorum < 0 || proposal.requiredQuorum > 1)) {
      throw new Error('法定人数阈值必须在0-1之间');
    }

    if (proposal.requiredMajority && (proposal.requiredMajority < 0 || proposal.requiredMajority > 1)) {
      throw new Error('多数阈值必须在0-1之间');
    }
  }

  /**
   * 获取治理配置
   */
  getConfig(): GovernanceConfig {
    return { ...this.config };
  }

  /**
   * 更新治理配置
   */
  updateConfig(config: Partial<GovernanceConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 计算提案结果
   */
  calculateProposalResult(proposal: GovernanceProposal): {
    totalVotes: number;
    supportVotes: number;
    againstVotes: number;
    quorum: number;
    majority: number;
    canExecute: boolean;
    reason: string;
  } {
    const totalVotes = proposal.votes.reduce((sum, vote) => sum + vote.weight, 0);
    const supportVotes = proposal.votes
      .filter(vote => vote.support)
      .reduce((sum, vote) => sum + vote.weight, 0);
    const againstVotes = totalVotes - supportVotes;
    const quorum = totalVotes; // 这里应该根据总权重计算
    const majority = totalVotes > 0 ? supportVotes / totalVotes : 0;

    const now = Date.now();
    const votingEndTime = proposal.createdAt + proposal.votingPeriod * 1000;
    const isVotingActive = now <= votingEndTime;

    let canExecute = false;
    let reason = '';

    if (isVotingActive) {
      reason = '投票仍在进行中';
    } else if (quorum < proposal.requiredQuorum) {
      reason = '未达到法定人数要求';
    } else if (majority < proposal.requiredMajority) {
      reason = '未达到多数要求';
    } else {
      canExecute = true;
      reason = '提案可以执行';
    }

    return {
      totalVotes,
      supportVotes,
      againstVotes,
      quorum,
      majority,
      canExecute,
      reason
    };
  }

  /**
   * 估算执行成本
   */
  async estimateExecutionCost(proposal: GovernanceProposal): Promise<{
    gasLimit: number;
    gasPrice: string;
    totalCost: string;
    actions: Array<{
      target: string;
      gasLimit: number;
      cost: string;
    }>;
  }> {
    const actions = await Promise.all(
      proposal.actions.map(async (action, index) => {
        try {
          // 估算单个操作的gas
          const gasLimit = await this.contract.methods.executeAction(
            proposal.id,
            index
          ).estimateGas({ from: action.target });

          return {
            target: action.target,
            gasLimit,
            cost: '0' // 需要根据当前gas价格计算
          };
        } catch (error) {
          return {
            target: action.target,
            gasLimit: 0,
            cost: '0'
          };
        }
      })
    );

    const totalGasLimit = actions.reduce((sum, action) => sum + action.gasLimit, 0);

    return {
      gasLimit: totalGasLimit,
      gasPrice: '0', // 需要从网络获取当前gas价格
      totalCost: '0', // 需要计算总成本
      actions
    };
  }
}
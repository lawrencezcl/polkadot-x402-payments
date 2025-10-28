import { GovernanceContract } from './governance-contract';
import { NetworkManager } from '../multi-network/network-manager';
import { PermissionManager } from '../multi-network/permission-manager';
import {
  GovernanceProposal,
  ProposalStatus,
  ProposalAction,
  ProposalVote,
  GovernanceConfig,
  ExecutionData
} from './governance-contract';

/**
 * 提案创建参数
 */
export interface CreateProposalParams {
  title: string;
  description: string;
  actions: ProposalAction[];
  votingPeriod?: number;
  requiredQuorum?: number;
  requiredMajority?: number;
  proposer: string;
  metadata?: Record<string, any>;
}

/**
 * 提案查询参数
 */
export interface ProposalQueryParams {
  status?: ProposalStatus;
  proposer?: string;
  limit?: number;
  offset?: number;
  sortBy?: 'createdAt' | 'votes' | 'title';
  sortOrder?: 'asc' | 'desc';
}

/**
 * 提案统计信息
 */
export interface ProposalStats {
  total: number;
  byStatus: Record<ProposalStatus, number>;
  averageVotingPeriod: number;
  averageParticipation: number;
  successRate: number;
}

/**
 * 提案管理器
 */
export class ProposalManager {
  private governanceContract: GovernanceContract;
  private networkManager: NetworkManager;
  private permissionManager: PermissionManager;
  private proposals: Map<string, GovernanceProposal> = new Map();
  private eventListeners: Map<string, Set<Function>> = new Map();

  constructor(
    governanceContract: GovernanceContract,
    networkManager: NetworkManager,
    permissionManager: PermissionManager
  ) {
    this.governanceContract = governanceContract;
    this.networkManager = networkManager;
    this.permissionManager = permissionManager;
  }

  /**
   * 创建提案
   */
  async createProposal(params: CreateProposalParams): Promise<string> {
    try {
      // 验证创建者权限
      const hasPermission = await this.permissionManager.checkPermission(
        this.getCurrentChainId(),
        params.proposer,
        'create_proposal' as any
      );

      if (!hasPermission.allowed) {
        throw new Error('没有创建提案的权限');
      }

      // 验证提案参数
      this.validateProposalParams(params);

      // 创建提案
      const transactionHash = await this.governanceContract.createProposal({
        title: params.title,
        description: params.description,
        proposer: params.proposer,
        actions: params.actions,
        votingPeriod: params.votingPeriod,
        requiredQuorum: params.requiredQuorum,
        requiredMajority: params.requiredMajority,
        metadata: params.metadata
      });

      // 从交易哈希中提取提案ID（需要根据实际合约逻辑调整）
      const proposalId = this.extractProposalId(transactionHash);

      // 创建本地提案记录
      const proposal: GovernanceProposal = {
        id: proposalId,
        title: params.title,
        description: params.description,
        proposer: params.proposer,
        createdAt: Date.now(),
        votingPeriod: params.votingPeriod || this.governanceContract.getConfig().votingPeriod,
        requiredQuorum: params.requiredQuorum || this.governanceContract.getConfig().quorumThreshold,
        requiredMajority: params.requiredMajority || this.governanceContract.getConfig().majorityThreshold,
        status: ProposalStatus.PENDING,
        actions: params.actions,
        votes: [],
        metadata: {
          ...params.metadata,
          transactionHash
        }
      };

      // 存储提案
      this.proposals.set(proposalId, proposal);

      // 触发事件
      this.emitEvent('proposalCreated', {
        proposalId,
        proposal,
        transactionHash
      });

      console.log(`提案创建成功: ${proposalId}`);
      return proposalId;
    } catch (error) {
      console.error('创建提案失败:', error);
      throw error;
    }
  }

  /**
   * 投票
   */
  async vote(
    proposalId: string,
    voter: string,
    support: boolean,
    weight: number,
    reason?: string
  ): Promise<string> {
    try {
      // 验证投票者权限
      const hasPermission = await this.permissionManager.checkPermission(
        this.getCurrentChainId(),
        voter,
        'vote' as any
      );

      if (!hasPermission.allowed) {
        throw new Error('没有投票权限');
      }

      // 获取提案
      const proposal = await this.getProposal(proposalId);
      if (!proposal) {
        throw new Error('提案不存在');
      }

      // 检查投票状态
      if (proposal.status !== ProposalStatus.ACTIVE) {
        throw new Error('提案当前不能投票');
      }

      // 检查投票期
      const now = Date.now();
      const votingEndTime = proposal.createdAt + proposal.votingPeriod * 1000;
      if (now > votingEndTime) {
        throw new Error('投票期已结束');
      }

      // 检查是否已经投票
      const existingVote = proposal.votes.find(vote => vote.voter === voter);
      if (existingVote) {
        throw new Error('已经投过票');
      }

      // 执行投票
      const transactionHash = await this.governanceContract.vote(
        proposalId,
        support,
        weight,
        reason
      );

      // 添加投票记录
      const vote: ProposalVote = {
        voter,
        support,
        weight,
        reason,
        timestamp: Date.now(),
        signature: transactionHash
      };

      proposal.votes.push(vote);

      // 检查提案状态
      await this.updateProposalStatus(proposalId);

      // 触发事件
      this.emitEvent('voteCast', {
        proposalId,
        vote,
        transactionHash
      });

      console.log(`投票成功: ${proposalId} by ${voter}`);
      return transactionHash;
    } catch (error) {
      console.error('投票失败:', error);
      throw error;
    }
  }

  /**
   * 执行提案
   */
  async executeProposal(proposalId: string, executor: string): Promise<string> {
    try {
      // 验证执行者权限
      const hasPermission = await this.permissionManager.checkPermission(
        this.getCurrentChainId(),
        executor,
        'execute' as any
      );

      if (!hasPermission.allowed) {
        throw new Error('没有执行提案的权限');
      }

      // 获取提案
      const proposal = await this.getProposal(proposalId);
      if (!proposal) {
        throw new Error('提案不存在');
      }

      // 检查是否可以执行
      const result = this.governanceContract.calculateProposalResult(proposal);
      if (!result.canExecute) {
        throw new Error(`提案不能执行: ${result.reason}`);
      }

      // 执行提案
      const transactionHash = await this.governanceContract.executeProposal(proposalId);

      // 更新提案状态
      proposal.status = ProposalStatus.EXECUTED;
      proposal.executionData = {
        executedAt: Date.now(),
        executor,
        transactionHash,
        gasUsed: '0', // 需要从交易结果中获取
        success: true
      };

      // 触发事件
      this.emitEvent('proposalExecuted', {
        proposalId,
        proposal,
        transactionHash
      });

      console.log(`提案执行成功: ${proposalId}`);
      return transactionHash;
    } catch (error) {
      console.error('执行提案失败:', error);
      
      // 如果执行失败，更新提案状态
      const proposal = this.proposals.get(proposalId);
      if (proposal) {
        proposal.executionData = {
          executedAt: Date.now(),
          executor,
          transactionHash: '',
          gasUsed: '0',
          success: false,
          error: error instanceof Error ? error.message : '执行失败'
        };
      }

      throw error;
    }
  }

  /**
   * 取消提案
   */
  async cancelProposal(proposalId: string, canceller: string, reason?: string): Promise<string> {
    try {
      // 验证取消者权限
      const hasPermission = await this.permissionManager.checkPermission(
        this.getCurrentChainId(),
        canceller,
        'execute' as any
      );

      if (!hasPermission.allowed) {
        throw new Error('没有取消提案的权限');
      }

      // 获取提案
      const proposal = await this.getProposal(proposalId);
      if (!proposal) {
        throw new Error('提案不存在');
      }

      // 检查是否可以取消
      if (proposal.status === ProposalStatus.EXECUTED) {
        throw new Error('已执行的提案不能取消');
      }

      // 取消提案
      const transactionHash = await this.governanceContract.cancelProposal(proposalId);

      // 更新提案状态
      proposal.status = ProposalStatus.CANCELLED;
      proposal.metadata = {
        ...proposal.metadata,
        cancelReason: reason,
        cancelledBy: canceller,
        cancelledAt: Date.now()
      };

      // 触发事件
      this.emitEvent('proposalCancelled', {
        proposalId,
        proposal,
        reason,
        transactionHash
      });

      console.log(`提案已取消: ${proposalId}`);
      return transactionHash;
    } catch (error) {
      console.error('取消提案失败:', error);
      throw error;
    }
  }

  /**
   * 获取提案
   */
  async getProposal(proposalId: string): Promise<GovernanceProposal | null> {
    try {
      // 先从本地缓存查找
      let proposal = this.proposals.get(proposalId);
      
      if (!proposal) {
        // 从合约获取
        proposal = await this.governanceContract.getProposal(proposalId);
        if (proposal) {
          this.proposals.set(proposalId, proposal);
        }
      }

      return proposal || null;
    } catch (error) {
      console.error('获取提案失败:', error);
      return null;
    }
  }

  /**
   * 查询提案
   */
  async queryProposals(params: ProposalQueryParams = {}): Promise<GovernanceProposal[]> {
    try {
      const {
        status,
        proposer,
        limit = 50,
        offset = 0,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = params;

      // 从合约获取提案列表
      let proposals = await this.governanceContract.getProposals(status);

      // 过滤
      if (proposer) {
        proposals = proposals.filter(p => p.proposer === proposer);
      }

      // 排序
      proposals.sort((a, b) => {
        let comparison = 0;
        
        switch (sortBy) {
          case 'createdAt':
            comparison = a.createdAt - b.createdAt;
            break;
          case 'votes':
            comparison = a.votes.length - b.votes.length;
            break;
          case 'title':
            comparison = a.title.localeCompare(b.title);
            break;
          default:
            comparison = a.createdAt - b.createdAt;
        }

        return sortOrder === 'desc' ? -comparison : comparison;
      });

      // 分页
      return proposals.slice(offset, offset + limit);
    } catch (error) {
      console.error('查询提案失败:', error);
      return [];
    }
  }

  /**
   * 获取提案统计
   */
  async getProposalStats(): Promise<ProposalStats> {
    try {
      const proposals = await this.queryProposals({ limit: 1000 });
      
      const byStatus: Record<ProposalStatus, number> = {
        [ProposalStatus.PENDING]: 0,
        [ProposalStatus.ACTIVE]: 0,
        [ProposalStatus.SUCCEEDED]: 0,
        [ProposalStatus.DEFEATED]: 0,
        [ProposalStatus.EXECUTED]: 0,
        [ProposalStatus.EXPIRED]: 0,
        [ProposalStatus.CANCELLED]: 0
      };

      let totalVotingPeriod = 0;
      let totalParticipation = 0;
      let executedCount = 0;

      proposals.forEach(proposal => {
        byStatus[proposal.status]++;
        totalVotingPeriod += proposal.votingPeriod;
        totalParticipation += proposal.votes.length;
        
        if (proposal.status === ProposalStatus.EXECUTED) {
          executedCount++;
        }
      });

      return {
        total: proposals.length,
        byStatus,
        averageVotingPeriod: proposals.length > 0 ? totalVotingPeriod / proposals.length : 0,
        averageParticipation: proposals.length > 0 ? totalParticipation / proposals.length : 0,
        successRate: proposals.length > 0 ? executedCount / proposals.length : 0
      };
    } catch (error) {
      console.error('获取提案统计失败:', error);
      return {
        total: 0,
        byStatus: {
          [ProposalStatus.PENDING]: 0,
          [ProposalStatus.ACTIVE]: 0,
          [ProposalStatus.SUCCEEDED]: 0,
          [ProposalStatus.DEFEATED]: 0,
          [ProposalStatus.EXECUTED]: 0,
          [ProposalStatus.EXPIRED]: 0,
          [ProposalStatus.CANCELLED]: 0
        },
        averageVotingPeriod: 0,
        averageParticipation: 0,
        successRate: 0
      };
    }
  }

  /**
   * 批量更新提案状态
   */
  async updateAllProposalStatuses(): Promise<void> {
    try {
      const proposals = await this.queryProposals({ limit: 100 });
      
      for (const proposal of proposals) {
        await this.updateProposalStatus(proposal.id);
      }
    } catch (error) {
      console.error('批量更新提案状态失败:', error);
    }
  }

  /**
   * 更新单个提案状态
   */
  private async updateProposalStatus(proposalId: string): Promise<void> {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) return;

    const now = Date.now();
    const votingEndTime = proposal.createdAt + proposal.votingPeriod * 1000;

    // 检查是否需要更新状态
    if (proposal.status === ProposalStatus.PENDING && now >= votingEndTime) {
      proposal.status = ProposalStatus.ACTIVE;
      this.emitEvent('proposalActivated', { proposalId, proposal });
    } else if (proposal.status === ProposalStatus.ACTIVE && now > votingEndTime) {
      // 投票期结束，计算结果
      const result = this.governanceContract.calculateProposalResult(proposal);
      
      if (result.canExecute) {
        proposal.status = ProposalStatus.SUCCEEDED;
      } else {
        proposal.status = ProposalStatus.DEFEATED;
      }

      this.emitEvent('proposalVotingEnded', { proposalId, proposal, result });
    }
  }

  /**
   * 验证提案参数
   */
  private validateProposalParams(params: CreateProposalParams): void {
    if (!params.title || params.title.trim().length === 0) {
      throw new Error('提案标题不能为空');
    }

    if (!params.description || params.description.trim().length === 0) {
      throw new Error('提案描述不能为空');
    }

    if (!params.proposer || params.proposer.trim().length === 0) {
      throw new Error('提案人地址不能为空');
    }

    if (!params.actions || params.actions.length === 0) {
      throw new Error('提案必须包含至少一个操作');
    }

    const config = this.governanceContract.getConfig();
    if (params.actions.length > config.maxActionsPerProposal) {
      throw new Error(`提案操作数量不能超过 ${config.maxActionsPerProposal}`);
    }
  }

  /**
   * 从交易哈希提取提案ID
   */
  private extractProposalId(transactionHash: string): string {
    // 这里需要根据实际合约逻辑来实现
    // 通常可以通过事件日志来获取
    return `proposal_${Date.now()}_${transactionHash.slice(2, 8)}`;
  }

  /**
   * 获取当前网络ID
   */
  private getCurrentChainId(): number {
    // 这里需要根据实际应用逻辑来实现
    return 1; // 默认返回以太坊主网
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
   * 导出提案数据
   */
  exportProposals(): GovernanceProposal[] {
    return Array.from(this.proposals.values());
  }

  /**
   * 导入提案数据
   */
  importProposals(proposals: GovernanceProposal[]): void {
    proposals.forEach(proposal => {
      this.proposals.set(proposal.id, proposal);
    });
  }
}
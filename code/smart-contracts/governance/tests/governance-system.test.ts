/**
 * 治理系统测试
 */
import { GovernanceContract } from '../governance/governance-contract';
import { ProposalManager } from '../governance/proposal-manager';
import { VotingContract, DefaultWeightCalculator } from '../governance/voting-contract';
import { NetworkManager } from '../multi-network/network-manager';
import { PermissionManager } from '../multi-network/permission-manager';
import { ProposalStatus, GovernanceConfig } from '../governance/governance-contract';

describe('治理系统测试', () => {
  let networkManager: NetworkManager;
  let permissionManager: PermissionManager;
  let governanceContract: GovernanceContract;
  let proposalManager: ProposalManager;
  let votingContract: VotingContract;
  let weightCalculator: DefaultWeightCalculator;

  const mockContract = {
    methods: {
      createProposal: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x123' })
      }),
      vote: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x456' })
      }),
      executeProposal: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x789' })
      }),
      cancelProposal: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0xabc' })
      }),
      getProposal: jest.fn().mockReturn({
        call: jest.fn().mockResolvedValue({
          id: 'proposal_1',
          title: 'Test Proposal',
          description: 'Test Description',
          proposer: '0x1234567890123456789012345678901234567890',
          createdAt: Date.now().toString(),
          votingPeriod: '86400',
          requiredQuorum: '0.1',
          requiredMajority: '0.5',
          status: ProposalStatus.ACTIVE,
          actions: [],
          votes: []
        })
      }),
      getProposals: jest.fn().mockReturn({
        call: jest.fn().mockResolvedValue([])
      })
    }
  };

  beforeEach(() => {
    // 初始化测试环境
    const testNetworks = {
      ethereum: {
        rpc: 'https://testnet.infura.io/v3/YOUR_KEY',
        chainId: 1,
        contracts: {
          governance: '0x1234567890123456789012345678901234567890',
          multisig: '0x1234567890123456789012345678901234567890',
          emergency: '0x1234567890123456789012345678901234567890',
          permission: '0x1234567890123456789012345678901234567890'
        },
        metadata: {
          name: 'Ethereum Testnet',
          symbol: 'ETH',
          decimals: 18,
          explorer: 'https://etherscan.io'
        }
      }
    };

    networkManager = new NetworkManager(testNetworks);
    permissionManager = new PermissionManager(networkManager);
    
    const config: GovernanceConfig = {
      votingPeriod: 86400,
      quorumThreshold: 0.1,
      majorityThreshold: 0.5,
      minProposalWeight: 1,
      executionDelay: 0,
      emergencyQuorum: 0.2,
      maxActionsPerProposal: 5
    };

    governanceContract = new GovernanceContract(mockContract as any, networkManager, config);
    proposalManager = new ProposalManager(governanceContract, networkManager, permissionManager);
    
    weightCalculator = new DefaultWeightCalculator();
    weightCalculator.setTokenBalance('0x1234567890123456789012345678901234567890', 1000);
    
    votingContract = new VotingContract(mockContract as any, networkManager, {
      votingPeriod: 86400,
      quorumThreshold: 0.1,
      majorityThreshold: 0.5,
      minWeight: 1,
      maxWeight: 10000,
      delegationEnabled: true,
      quadraticVoting: false,
      emergencyVotingPeriod: 3600
    }, weightCalculator);
  });

  describe('提案管理', () => {
    test('应该能够创建提案', async () => {
      const proposer = '0x1234567890123456789012345678901234567890';
      
      const proposalParams = {
        title: '测试提案',
        description: '这是一个测试提案',
        actions: [
          {
            target: '0x0987654321098765432109876543210987654321',
            value: '0',
            data: '0x'
          }
        ],
        proposer
      };

      const proposalId = await proposalManager.createProposal(proposalParams);
      
      expect(proposalId).toBeDefined();
      expect(typeof proposalId).toBe('string');
    });

    test('应该能够投票', async () => {
      const proposalId = 'proposal_1';
      const voter = '0x1234567890123456789012345678901234567890';
      
      // 设置投票权重
      weightCalculator.setTokenBalance(voter, 100);
      
      const transactionHash = await votingContract.vote(
        proposalId,
        voter,
        true,
        '支持这个提案'
      );
      
      expect(transactionHash).toBe('0x456');
    });

    test('应该能够执行提案', async () => {
      const proposalId = 'proposal_1';
      const executor = '0x1234567890123456789012345678901234567890';
      
      const transactionHash = await proposalManager.executeProposal(proposalId, executor);
      
      expect(transactionHash).toBeDefined();
    });

    test('应该能够取消提案', async () => {
      const proposalId = 'proposal_1';
      const canceller = '0x1234567890123456789012345678901234567890';
      
      const transactionHash = await proposalManager.cancelProposal(
        proposalId,
        canceller,
        '测试取消原因'
      );
      
      expect(transactionHash).toBeDefined();
    });

    test('应该能够获取提案', async () => {
      const proposalId = 'proposal_1';
      
      const proposal = await proposalManager.getProposal(proposalId);
      
      expect(proposal).toBeDefined();
      expect(proposal?.id).toBe('proposal_1');
      expect(proposal?.title).toBe('Test Proposal');
    });

    test('应该能够查询提案', async () => {
      const proposals = await proposalManager.queryProposals({
        status: ProposalStatus.ACTIVE,
        limit: 10
      });
      
      expect(Array.isArray(proposals)).toBe(true);
    });

    test('应该能够获取提案统计', async () => {
      const stats = await proposalManager.getProposalStats();
      
      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('byStatus');
      expect(stats).toHaveProperty('successRate');
    });
  });

  describe('投票系统', () => {
    test('应该能够计算投票权重', async () => {
      const address = '0x1234567890123456789012345678901234567890';
      const proposalId = 'proposal_1';
      
      // 设置代币余额
      weightCalculator.setTokenBalance(address, 1000);
      
      const weight = await weightCalculator.calculateWeight(address, proposalId);
      
      expect(weight).toBe(1000);
    });

    test('应该能够计算二次投票权重', async () => {
      const address = '0x1234567890123456789012345678901234567890';
      const proposalId = 'proposal_1';
      
      // 设置代币余额
      weightCalculator.setTokenBalance(address, 10000);
      
      const quadraticWeight = await weightCalculator.calculateQuadraticWeight(address, proposalId);
      
      expect(quadraticWeight).toBe(Math.sqrt(10000));
    });

    test('应该能够委托投票', async () => {
      const delegator = '0x1234567890123456789012345678901234567890';
      const delegate = '0x0987654321098765432109876543210987654321';
      const weight = 100;
      
      const transactionHash = await votingContract.delegate(delegator, delegate, weight);
      
      expect(transactionHash).toBeDefined();
      
      // 检查委托记录
      const delegation = votingContract.getDelegation(delegator);
      expect(delegation).toBeDefined();
      expect(delegation?.delegate).toBe(delegate);
      expect(delegation?.weight).toBe(weight);
    });

    test('应该能够撤销委托', async () => {
      const delegator = '0x1234567890123456789012345678901234567890';
      const delegate = '0x0987654321098765432109876543210987654321';
      const weight = 100;
      
      // 先委托
      await votingContract.delegate(delegator, delegate, weight);
      
      // 然后撤销
      const transactionHash = await votingContract.revokeDelegation(delegator);
      
      expect(transactionHash).toBeDefined();
      
      // 检查委托已被撤销
      const delegation = votingContract.getDelegation(delegator);
      expect(delegation).toBeUndefined();
    });

    test('应该能够计算投票统计', async () => {
      const proposalId = 'proposal_1';
      const totalEligibleWeight = 10000;
      
      // 模拟一些投票
      await votingContract.vote(proposalId, '0x1111111111111111111111111111111111111111', true);
      await votingContract.vote(proposalId, '0x2222222222222222222222222222222222222222', true);
      await votingContract.vote(proposalId, '0x3333333333333333333333333333333333333333', false);
      
      const stats = votingContract.calculateVoteStats(proposalId, totalEligibleWeight);
      
      expect(stats).toHaveProperty('proposalId', proposalId);
      expect(stats).toHaveProperty('totalWeight');
      expect(stats).toHaveProperty('supportWeight');
      expect(stats).toHaveProperty('againstWeight');
      expect(stats).toHaveProperty('uniqueVoters');
      expect(stats).toHaveProperty('participationRate');
      expect(stats).toHaveProperty('result');
    });
  });

  describe('治理配置', () => {
    test('应该能够获取治理配置', async () => {
      const config = governanceContract.getConfig();
      
      expect(config).toHaveProperty('votingPeriod', 86400);
      expect(config).toHaveProperty('quorumThreshold', 0.1);
      expect(config).toHaveProperty('majorityThreshold', 0.5);
    });

    test('应该能够更新治理配置', async () => {
      const newConfig = {
        votingPeriod: 172800, // 2天
        quorumThreshold: 0.2,
        majorityThreshold: 0.6
      };
      
      governanceContract.updateConfig(newConfig);
      
      const updatedConfig = governanceContract.getConfig();
      
      expect(updatedConfig.votingPeriod).toBe(172800);
      expect(updatedConfig.quorumThreshold).toBe(0.2);
      expect(updatedConfig.majorityThreshold).toBe(0.6);
    });

    test('应该能够计算提案结果', async () => {
      const mockProposal = {
        id: 'proposal_1',
        title: 'Test Proposal',
        description: 'Test Description',
        proposer: '0x1234567890123456789012345678901234567890',
        createdAt: Date.now() - 3600000, // 1小时前
        votingPeriod: 86400,
        requiredQuorum: 0.1,
        requiredMajority: 0.5,
        status: ProposalStatus.ACTIVE,
        actions: [],
        votes: [
          {
            voter: '0x1111111111111111111111111111111111111111',
            support: true,
            weight: 500,
            timestamp: Date.now() - 1800000
          },
          {
            voter: '0x2222222222222222222222222222222222222222',
            support: true,
            weight: 300,
            timestamp: Date.now() - 900000
          },
          {
            voter: '0x3333333333333333333333333333333333333333',
            support: false,
            weight: 200,
            timestamp: Date.now() - 600000
          }
        ]
      };
      
      const result = governanceContract.calculateProposalResult(mockProposal);
      
      expect(result.totalVotes).toBe(1000);
      expect(result.supportVotes).toBe(800);
      expect(result.againstVotes).toBe(200);
      expect(result.majority).toBe(0.8);
      expect(result.canExecute).toBe(true);
    });
  });

  describe('错误处理', () => {
    test('应该拒绝无效的提案', async () => {
      const proposer = '0x1234567890123456789012345678901234567890';
      
      const invalidProposalParams = {
        title: '', // 空标题
        description: 'Test Description',
        actions: [],
        proposer
      };
      
      await expect(proposalManager.createProposal(invalidProposalParams))
        .rejects.toThrow('提案标题不能为空');
    });

    test('应该拒绝重复投票', async () => {
      const proposalId = 'proposal_1';
      const voter = '0x1234567890123456789012345678901234567890';
      
      // 第一次投票
      await votingContract.vote(proposalId, voter, true);
      
      // 尝试第二次投票
      await expect(votingContract.vote(proposalId, voter, false))
        .rejects.toThrow('已经投过票');
    });

    test('应该拒绝无效的委托', async () => {
      const delegator = '0x1234567890123456789012345678901234567890';
      
      // 尝试委托给自己
      await expect(votingContract.delegate(delegator, delegator, 100))
        .rejects.toThrow('不能委托给自己');
    });
  });
});
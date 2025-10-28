/**
 * 治理系统使用示例
 * 
 * 这个文件展示了如何使用智能合约权限和治理系统的各个组件
 */

import { NetworkManager } from '../multi-network/network-manager';
import { PermissionManager } from '../multi-network/permission-manager';
import { NetworkConfigManager } from '../multi-network/network-config';
import { GovernanceContract } from '../governance/governance-contract';
import { ProposalManager } from '../governance/proposal-manager';
import { VotingContract, DefaultWeightCalculator } from '../governance/voting-contract';
import { MultisigManager } from '../multisig/multisig-manager';
import { SignatureVerifier } from '../multisig/signature-verifier';
import { EmergencyStop } from '../security/emergency-stop';
import { AccessControlManager } from '../security/access-control';
import { SecurityManager } from '../security/security-manager';
import { PermissionTools } from '../tools/permission-tools';
import { GovernanceMonitor } from '../tools/governance-monitor';
import { AuditLogger } from '../tools/audit-logger';

import { PermissionLevel, PermissionAction } from '../multi-network/network-config';
import { ProposalStatus, GovernanceConfig } from '../governance/governance-contract';
import { EmergencyLevel } from '../security/emergency-stop';
import { Role, Permission } from '../security/access-control';
import { SecurityPolicyType } from '../security/security-manager';

/**
 * 示例1: 基础系统初始化
 */
export async function initializeGovernanceSystem() {
  console.log('=== 初始化治理系统 ===');

  // 1. 配置网络
  const networkConfigs = {
    ethereum: {
      rpc: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
      chainId: 1,
      contracts: {
        governance: '0x1234567890123456789012345678901234567890',
        multisig: '0x1234567890123456789012345678901234567890',
        emergency: '0x1234567890123456789012345678901234567890',
        permission: '0x1234567890123456789012345678901234567890'
      },
      metadata: {
        name: 'Ethereum Mainnet',
        symbol: 'ETH',
        decimals: 18,
        explorer: 'https://etherscan.io'
      }
    },
    polygon: {
      rpc: 'https://polygon-rpc.com',
      chainId: 137,
      contracts: {
        governance: '0x...',
        multisig: '0x...',
        emergency: '0x...',
        permission: '0x...'
      },
      metadata: {
        name: 'Polygon',
        symbol: 'MATIC',
        decimals: 18,
        explorer: 'https://polygonscan.com'
      }
    }
  };

  // 2. 初始化网络管理器
  const networkManager = new NetworkManager(networkConfigs);
  
  // 3. 初始化权限管理器
  const permissionManager = new PermissionManager(networkManager);
  
  // 4. 初始化治理组件
  const governanceConfig: GovernanceConfig = {
    votingPeriod: 7 * 24 * 3600, // 7天
    quorumThreshold: 0.1, // 10%
    majorityThreshold: 0.51, // 51%
    minProposalWeight: 1000,
    executionDelay: 24 * 3600, // 24小时
    emergencyQuorum: 0.2, // 20%
    maxActionsPerProposal: 10
  };

  const mockContract = {
    methods: {
      createProposal: () => ({ send: () => Promise.resolve({ transactionHash: '0x123' }) }),
      vote: () => ({ send: () => Promise.resolve({ transactionHash: '0x456' }) }),
      executeProposal: () => ({ send: () => Promise.resolve({ transactionHash: '0x789' }) })
    }
  };

  const governanceContract = new GovernanceContract(mockContract as any, networkManager, governanceConfig);
  const proposalManager = new ProposalManager(governanceContract, networkManager, permissionManager);
  
  // 5. 初始化投票系统
  const weightCalculator = new DefaultWeightCalculator();
  weightCalculator.setTokenBalance('0x1234567890123456789012345678901234567890', 10000);
  
  const votingConfig = {
    votingPeriod: 7 * 24 * 3600,
    quorumThreshold: 0.1,
    majorityThreshold: 0.51,
    minWeight: 1000,
    maxWeight: 1000000,
    delegationEnabled: true,
    quadraticVoting: false,
    emergencyVotingPeriod: 3600
  };

  const votingContract = new VotingContract(mockContract as any, networkManager, votingConfig, weightCalculator);
  
  // 6. 初始化多签系统
  const multisigConfig = {
    threshold: 3,
    totalOwners: 5,
    executionDelay: 3600,
    maxOwners: 10,
    minOwners: 1,
    allowExecutionAfterDelay: true
  };

  const multisigManager = new MultisigManager(mockContract as any, networkManager, multisigConfig);
  const signatureVerifier = new SignatureVerifier();
  
  // 7. 初始化安全组件
  const emergencyConfig = {
    autoResumeEnabled: false,
    autoResumeDelay: 0,
    requireConfirmation: true,
    maxEmergencyLevel: EmergencyLevel.CRITICAL,
    notificationChannels: ['email', 'slack', 'webhook'],
    allowedTriggers: [
      '0x1234567890123456789012345678901234567890', // 超级管理员
      '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdef' // 安全团队
    ]
  };

  const emergencyStop = new EmergencyStop(mockContract as any, networkManager, emergencyConfig);
  
  const accessControlConfig = {
    defaultRole: Role.USER,
    rolePermissions: {
      [Role.USER]: [Permission.READ, Permission.WRITE],
      [Role.MODERATOR]: [Permission.READ, Permission.WRITE, Permission.VIEW_AUDIT_LOGS],
      [Role.ADMIN]: [Permission.READ, Permission.WRITE, Permission.EXECUTE, Permission.CREATE_PROPOSAL, Permission.VOTE],
      [Role.SUPER_ADMIN]: Object.values(Permission),
      [Role.SYSTEM]: Object.values(Permission)
    },
    maxRolesPerUser: 3,
    requireRoleForBasicAccess: true,
    allowPermissionInheritance: true,
    auditAllAccess: true
  };

  const accessControl = new AccessControlManager(accessControlConfig);
  const securityManager = new SecurityManager();
  
  // 8. 初始化工具和监控
  const permissionToolsConfig = {
    autoCleanup: true,
    cleanupInterval: 24 * 60 * 60 * 1000, // 24小时
    auditRetention: 90, // 90天
    batchSize: 50,
    maxRetries: 3
  };

  const permissionTools = new PermissionTools(
    networkManager,
    permissionManager,
    accessControl,
    permissionToolsConfig
  );

  const monitoringConfig = {
    enabled: true,
    interval: 60000, // 1分钟
    alertThresholds: {
      proposalFailureRate: 0.3,
      multisigDelay: 3600,
      securityEvents: 10,
      responseTime: 5000,
      errorRate: 0.05
    },
    retention: {
      metrics: 30,
      alerts: 90,
      logs: 365
    },
    notifications: {
      enabled: true,
      channels: ['email', 'slack'],
      webhook: 'https://hooks.slack.com/services/YOUR/WEBHOOK/URL',
      email: 'admin@yourproject.com'
    }
  };

  const governanceMonitor = new GovernanceMonitor(
    networkManager,
    proposalManager,
    multisigManager,
    emergencyStop,
    securityManager,
    monitoringConfig
  );

  const auditConfig = {
    enabled: true,
    retentionDays: 365,
    maxEntries: 100000,
    batchSize: 100,
    flushInterval: 30000,
    compressionEnabled: true,
    encryptionEnabled: true,
    realTimeAlerts: {
      enabled: true,
      criticalActions: [
        'emergency_stop_triggered',
        'permission_granted',
        'contract_upgraded'
      ],
      alertChannels: ['email', 'slack']
    },
    exportFormats: ['json', 'csv', 'xml'],
    anonymization: {
      enabled: false,
      fieldsToAnonymize: ['ipAddress', 'userAgent']
    }
  };

  const auditLogger = new AuditLogger(auditConfig);

  console.log('治理系统初始化完成');
  
  return {
    networkManager,
    permissionManager,
    governanceContract,
    proposalManager,
    votingContract,
    multisigManager,
    signatureVerifier,
    emergencyStop,
    accessControl,
    securityManager,
    permissionTools,
    governanceMonitor,
    auditLogger
  };
}

/**
 * 示例2: 权限管理流程
 */
export async function demonstratePermissionManagement(permissionManager: PermissionManager) {
  console.log('\n=== 权限管理示例 ===');

  const adminAddress = '0x1234567890123456789012345678901234567890';
  const userAddress = '0x0987654321098765432109876543210987654321';
  const moderatorAddress = '0xabcdefabcdefabcdefabcdefabcdefabcdefabcdef';

  try {
    // 1. 授予基础权限
    console.log('1. 授予用户基础权限...');
    await permissionManager.grantPermission(
      1, // Ethereum
      userAddress,
      [PermissionAction.READ_CONTRACT, PermissionAction.WRITE_CONTRACT],
      PermissionLevel.WRITE,
      adminAddress,
      undefined,
      { reason: '用户注册奖励' }
    );

    // 2. 授予版主权限
    console.log('2. 授予版主权限...');
    await permissionManager.grantPermission(
      1,
      moderatorAddress,
      [
        PermissionAction.READ_CONTRACT,
        PermissionAction.WRITE_CONTRACT,
        PermissionAction.CREATE_PROPOSAL,
        PermissionAction.VOTE
      ],
      PermissionLevel.ADMIN,
      adminAddress,
      Date.now() + 30 * 24 * 60 * 60 * 1000, // 30天后过期
      { reason: '临时版主权限' }
    );

    // 3. 检查权限
    console.log('3. 检查权限...');
    const userReadPermission = await permissionManager.checkPermission(
      1,
      userAddress,
      PermissionAction.READ_CONTRACT
    );
    console.log(`用户读取权限: ${userReadPermission.allowed ? '已授予' : '未授予'}`);

    const moderatorProposalPermission = await permissionManager.checkPermission(
      1,
      moderatorAddress,
      PermissionAction.CREATE_PROPOSAL
    );
    console.log(`版主创建提案权限: ${moderatorProposalPermission.allowed ? '已授予' : '未授予'}`);

    // 4. 跨网络同步权限
    console.log('4. 同步权限到Polygon网络...');
    await permissionManager.syncPermissionsAcrossNetworks(
      1, // 源网络: Ethereum
      [137], // 目标网络: Polygon
      userAddress,
      [PermissionAction.READ_CONTRACT, PermissionAction.WRITE_CONTRACT]
    );

    // 5. 撤销权限
    console.log('5. 撤销用户写入权限...');
    await permissionManager.revokePermission(
      1,
      userAddress,
      [PermissionAction.WRITE_CONTRACT],
      adminAddress,
      '权限滥用'
    );

    // 6. 获取审计日志
    console.log('6. 获取权限变更日志...');
    const logs = permissionManager.getAuditLogs(1, undefined, 10);
    console.log(`找到 ${logs.length} 条权限变更记录`);

    console.log('权限管理流程演示完成');

  } catch (error) {
    console.error('权限管理演示失败:', error);
  }
}

/**
 * 示例3: 治理提案流程
 */
export async function demonstrateGovernanceProcess(proposalManager: ProposalManager) {
  console.log('\n=== 治理提案示例 ===');

  const proposerAddress = '0x1234567890123456789012345678901234567890';
  const voterAddress1 = '0x1111111111111111111111111111111111111111';
  const voterAddress2 = '0x2222222222222222222222222222222222222222';

  try {
    // 1. 创建提案
    console.log('1. 创建治理提案...');
    const proposalParams = {
      title: '升级治理合约到v2.0',
      description: '提案升级治理合约，添加新的治理功能和安全性改进',
      actions: [
        {
          target: '0x1234567890123456789012345678901234567890',
          value: '0',
          data: '0x...', // 合约升级数据
          description: '升级治理合约'
        },
        {
          target: '0x0987654321098765432109876543210987654321',
          value: '0',
          data: '0x...', // 参数更新数据
          description: '更新治理参数'
        }
      ],
      votingPeriod: 7 * 24 * 3600, // 7天
      requiredQuorum: 0.1, // 10%
      requiredMajority: 0.51, // 51%
      proposer: proposerAddress,
      metadata: {
        category: 'upgrade',
        priority: 'high',
        estimatedCost: '0.1 ETH'
      }
    };

    const proposalId = await proposalManager.createProposal(proposalParams);
    console.log(`提案已创建，ID: ${proposalId}`);

    // 2. 投票
    console.log('2. 开始投票...');
    const vote1 = await proposalManager.vote(proposalId, voterAddress1, true, '支持升级');
    const vote2 = await proposalManager.vote(proposalId, voterAddress2, true, '同意提案内容');

    console.log(`投票1交易哈希: ${vote1}`);
    console.log(`投票2交易哈希: ${vote2}`);

    // 3. 获取提案信息
    console.log('3. 获取提案信息...');
    const proposal = await proposalManager.getProposal(proposalId);
    if (proposal) {
      console.log(`提案标题: ${proposal.title}`);
      console.log(`当前状态: ${proposal.status}`);
      console.log(`投票数量: ${proposal.votes.length}`);
      console.log(`支持票数: ${proposal.votes.filter(v => v.support).length}`);
    }

    // 4. 查询提案列表
    console.log('4. 查询活跃提案...');
    const activeProposals = await proposalManager.queryProposals({
      status: ProposalStatus.ACTIVE,
      limit: 10
    });
    console.log(`找到 ${activeProposals.length} 个活跃提案`);

    // 5. 获取提案统计
    console.log('5. 获取提案统计...');
    const stats = await proposalManager.getProposalStats();
    console.log(`总提案数: ${stats.total}`);
    console.log(`成功率: ${(stats.successRate * 100).toFixed(1)}%`);
    console.log(`平均参与度: ${stats.averageParticipation.toFixed(1)}`);

    console.log('治理提案流程演示完成');

  } catch (error) {
    console.error('治理提案演示失败:', error);
  }
}

/**
 * 示例4: 多签交易流程
 */
export async function demonstrateMultisigProcess(multisigManager: MultisigManager) {
  console.log('\n=== 多签交易示例 ===');

  const owner1 = '0x1234567890123456789012345678901234567890';
  const owner2 = '0x1111111111111111111111111111111111111111';
  const owner3 = '0x2222222222222222222222222222222222222222';

  try {
    // 1. 添加多签拥有者
    console.log('1. 添加多签拥有者...');
    await multisigManager.addOwner(owner2, owner1);
    await multisigManager.addOwner(owner3, owner1);
    console.log('多签拥有者添加完成');

    // 2. 提交交易
    console.log('2. 提交多签交易...');
    const to = '0x0987654321098765432109876543210987654321';
    const value = '1000000000000000000'; // 1 ETH
    const data = '0x'; // 简单的转账交易
    
    const transactionId = await multisigManager.submitTransaction(to, value, data, 0, owner1);
    console.log(`交易已提交，ID: ${transactionId}`);

    // 3. 确认交易
    console.log('3. 多签确认...');
    const confirm1 = await multisigManager.confirmTransaction(transactionId, owner1);
    const confirm2 = await multisigManager.confirmTransaction(transactionId, owner2);
    
    console(`确认1交易哈希: ${confirm1}`);
    console(`确认2交易哈希: ${confirm2}`);

    // 4. 检查是否可以执行
    console.log('4. 检查执行条件...');
    const canExecute = multisigManager.canExecute(transactionId);
    console.log(`是否可以执行: ${canExecute}`);

    // 5. 执行交易
    if (canExecute) {
      console.log('5. 执行交易...');
      const executeTx = await multisigManager.executeTransaction(transactionId, owner1);
      console.log(`执行交易哈希: ${executeTx}`);
    }

    // 6. 获取交易状态
    console.log('6. 获取交易状态...');
    const transaction = multisigManager.getTransaction(transactionId);
    if (transaction) {
      console.log(`交易状态: ${transaction.executed ? '已执行' : '未执行'}`);
      console.log(`确认数量: ${transaction.confirmations.length}`);
    }

    // 7. 获取多签统计
    console.log('7. 获取多签统计...');
    const status = multisigManager.getStatus();
    console.log(`总交易数: ${status.transactionCount}`);
    console.log(`待执行交易: ${status.pendingTransactions}`);
    console.log(`已执行交易: ${status.executedTransactions}`);
    console.log(`拥有者数量: ${status.ownerCount}`);
    console.log(`确认阈值: ${status.threshold}`);

    console.log('多签交易流程演示完成');

  } catch (error) {
    console.error('多签交易演示失败:', error);
  }
}

/**
 * 示例5: 安全机制演示
 */
export async function demonstrateSecurityMechanisms(
  emergencyStop: EmergencyStop,
  accessControl: AccessControlManager,
  securityManager: SecurityManager
) {
  console.log('\n=== 安全机制示例 ===');

  const adminAddress = '0x1234567890123456789012345678901234567890';
  const userAddress = '0x0987654321098765432109876543210987654321';

  try {
    // 1. 紧急停止机制
    console.log('1. 演示紧急停止...');
    await emergencyStop.trigger({
      reason: '检测到合约漏洞，需要紧急修复',
      level: EmergencyLevel.HIGH,
      affectedContracts: ['governance', 'payment'],
      triggeredBy: adminAddress
    });
    console.log('紧急停止已触发');

    // 检查紧急状态
    const emergencyStatus = emergencyStop.getStatus();
    console.log(`紧急状态: ${emergencyStatus?.isActive ? '激活' : '未激活'}`);
    console.log(`紧急级别: ${emergencyStatus?.level}`);

    // 2. 访问控制
    console.log('2. 演示访问控制...');
    
    // 授予角色
    await accessControl.grantRole(userAddress, Role.ADMIN, adminAddress);
    console.log('已授予用户管理员角色');

    // 检查权限
    const hasExecutePermission = await accessControl.checkPermission(userAddress, Permission.EXECUTE);
    const hasEmergencyPermission = await accessControl.checkPermission(userAddress, Permission.EMERGENCY_STOP);
    
    console.log(`执行权限: ${hasExecutePermission ? '有' : '无'}`);
    console.log(`紧急停止权限: ${hasEmergencyPermission ? '有' : '无'}`);

    // 3. 安全策略
    console.log('3. 演示安全策略...');
    
    // 创建速率限制策略
    const policyId = await securityManager.createPolicy({
      name: 'API速率限制',
      description: '限制API调用频率防止滥用',
      type: SecurityPolicyType.RATE_LIMIT,
      status: 'active' as any,
      config: {
        rateLimit: {
          maxRequests: 100,
          timeWindow: 3600, // 1小时
          burstLimit: 10
        }
      },
      createdBy: adminAddress,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    console.log(`安全策略已创建，ID: ${policyId}`);

    // 执行安全检查
    const checkResult = await securityManager.performSecurityCheck({
      userAddress,
      action: 'api_call',
      metadata: { endpoint: '/api/governance/proposals' }
    });
    
    console.log(`安全检查结果: ${checkResult.allowed ? '允许' : '拒绝'}`);
    console.log(`风险分数: ${checkResult.riskScore}`);

    // 4. 恢复系统
    console.log('4. 恢复系统...');
    await emergencyStop.resume({
      authorization: '0xauthorization_signature',
      reason: '安全漏洞已修复',
      resumedBy: adminAddress
    });
    console.log('系统已恢复');

    console.log('安全机制演示完成');

  } catch (error) {
    console.error('安全机制演示失败:', error);
  }
}

/**
 * 示例6: 工具和监控演示
 */
export async function demonstrateToolsAndMonitoring(
  permissionTools: PermissionTools,
  governanceMonitor: GovernanceMonitor,
  auditLogger: AuditLogger
) {
  console.log('\n=== 工具和监控示例 ===');

  try {
    // 1. 权限分析
    console.log('1. 执行权限分析...');
    const analysisReport = await permissionTools.analyzePermissions();
    console.log(`分析报告生成时间: ${new Date(analysisReport.generatedAt).toLocaleString()}`);
    console.log(`总用户数: ${analysisReport.summary.totalUsers}`);
    console.log(`总权限数: ${analysisReport.summary.totalPermissions}`);
    console.log(`过期权限数: ${analysisReport.summary.expiredPermissions}`);
    console.log(`风险权限数: ${analysisReport.summary.riskyPermissions}`);

    if (analysisReport.recommendations.length > 0) {
      console.log('建议:');
      analysisReport.recommendations.forEach((rec, index) => {
        console.log(`  ${index + 1}. ${rec}`);
      });
    }

    // 2. 导出权限数据
    console.log('2. 导出权限数据...');
    const exportedData = await permissionTools.exportPermissions('json');
    console.log(`导出数据大小: ${exportedData.length} 字符`);

    // 3. 清理过期权限
    console.log('3. 清理过期权限...');
    const cleanupResult = await permissionTools.cleanupExpiredPermissions();
    console.log(`清理结果: 清理了 ${cleanupResult.cleaned} 项`);
    if (cleanupResult.errors.length > 0) {
      console.log(`清理错误: ${cleanupResult.errors.join(', ')}`);
    }

    // 4. 系统健康检查
    console.log('4. 检查系统健康...');
    const health = governanceMonitor.getSystemHealth(1);
    console.log(`系统健康状态: ${health.overall}`);
    console.log(`健康评分: ${health.score}/100`);
    
    if (health.issues.length > 0) {
      console.log('发现的问题:');
      health.issues.forEach((issue, index) => {
        console.log(`  ${index + 1}. ${issue}`);
      });
    }

    if (health.recommendations.length > 0) {
      console.log('建议:');
      health.recommendations.forEach((rec, index) => {
        console.log(`  ${index + 1}. ${rec}`);
      });
    }

    // 5. 审计日志
    console.log('5. 记录审计日志...');
    const logId = await auditLogger.log({
      level: 'info' as any,
      action: 'system_maintenance',
      category: 'system',
      userAddress: '0x1234567890123456789012345678901234567890',
      description: '执行系统维护操作',
      metadata: {
        operation: 'cleanup',
        duration: 3600,
        affectedComponents: ['permission_manager', 'audit_logger']
      },
      networkId: 1,
      tags: ['maintenance', 'cleanup']
    });
    console.log(`审计日志已记录，ID: ${logId}`);

    // 6. 获取审计统计
    console.log('6. 获取审计统计...');
    const auditStats = await auditLogger.getStatistics({
      limit: 100
    });
    console.log(`总日志数: ${auditStats.totalEntries}`);
    console.log(`按级别分布:`, auditStats.byLevel);
    console.log(`按类别分布:`, auditStats.byCategory);

    console.log('工具和监控演示完成');

  } catch (error) {
    console.error('工具和监控演示失败:', error);
  }
}

/**
 * 示例7: 完整治理流程演示
 */
export async function demonstrateCompleteGovernanceFlow() {
  console.log('\n=== 完整治理流程演示 ===');

  try {
    // 初始化系统
    const system = await initializeGovernanceSystem();
    const {
      permissionManager,
      proposalManager,
      multisigManager,
      emergencyStop,
      accessControl,
      securityManager,
      permissionTools,
      governanceMonitor,
      auditLogger
    } = system;

    // 执行各个演示
    await demonstratePermissionManagement(permissionManager);
    await demonstrateGovernanceProcess(proposalManager);
    await demonstrateMultisigProcess(multisigManager);
    await demonstrateSecurityMechanisms(emergencyStop, accessControl, securityManager);
    await demonstrateToolsAndMonitoring(permissionTools, governanceMonitor, auditLogger);

    console.log('\n完整治理流程演示完成！');
    console.log('\n系统组件状态:');
    console.log('- 权限管理: 已配置');
    console.log('- 治理提案: 已配置');
    console.log('- 多签系统: 已配置');
    console.log('- 安全机制: 已配置');
    console.log('- 监控工具: 已启动');
    console.log('- 审计日志: 已启用');

  } catch (error) {
    console.error('完整治理流程演示失败:', error);
  }
}

/**
 * 运行示例
 */
if (require.main === module) {
  demonstrateCompleteGovernanceFlow()
    .then(() => {
      console.log('\n所有演示完成！');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n演示执行失败:', error);
      process.exit(1);
    });
}
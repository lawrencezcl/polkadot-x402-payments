/**
 * 安全系统测试
 */
import { EmergencyStop } from '../security/emergency-stop';
import { AccessControlManager } from '../security/access-control';
import { SecurityManager, SecurityPolicyType } from '../security/security-manager';
import { NetworkManager } from '../multi-network/network-manager';
import { EmergencyLevel } from '../security/emergency-stop';
import { Role, Permission } from '../security/access-control';

describe('安全系统测试', () => {
  let networkManager: NetworkManager;
  let emergencyStop: EmergencyStop;
  let accessControl: AccessControlManager;
  let securityManager: SecurityManager;

  const mockContract = {
    methods: {
      triggerEmergencyStop: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x123' })
      }),
      resumeFromEmergencyStop: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x456' })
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
    
    const emergencyConfig = {
      autoResumeEnabled: false,
      autoResumeDelay: 0,
      requireConfirmation: true,
      maxEmergencyLevel: EmergencyLevel.HIGH,
      notificationChannels: ['email', 'slack'],
      allowedTriggers: ['0x1234567890123456789012345678901234567890']
    };

    emergencyStop = new EmergencyStop(mockContract as any, networkManager, emergencyConfig);
    
    const accessControlConfig = {
      defaultRole: Role.USER,
      rolePermissions: {
        [Role.USER]: [Permission.READ, Permission.WRITE],
        [Role.MODERATOR]: [Permission.READ, Permission.WRITE, Permission.VIEW_AUDIT_LOGS],
        [Role.ADMIN]: [Permission.READ, Permission.WRITE, Permission.EXECUTE, Permission.CREATE_PROPOSAL, Permission.VOTE],
        [Role.SUPER_ADMIN]: [Permission.READ, Permission.WRITE, Permission.EXECUTE, Permission.DEPLOY_CONTRACT, Permission.UPGRADE_CONTRACT, Permission.EMERGENCY_STOP],
        [Role.SYSTEM]: Object.values(Permission)
      },
      maxRolesPerUser: 5,
      requireRoleForBasicAccess: true,
      allowPermissionInheritance: true,
      auditAllAccess: true
    };

    accessControl = new AccessControlManager(accessControlConfig);
    securityManager = new SecurityManager();
  });

  describe('紧急停止系统', () => {
    test('应该能够触发紧急停止', async () => {
      const triggeredBy = '0x1234567890123456789012345678901234567890';
      
      const transactionHash = await emergencyStop.trigger({
        reason: '检测到安全漏洞',
        level: EmergencyLevel.HIGH,
        affectedContracts: ['governance', 'payment'],
        triggeredBy
      });
      
      expect(transactionHash).toBe('0x123');
      
      // 检查紧急停止状态
      const status = emergencyStop.getStatus();
      expect(status?.isActive).toBe(true);
      expect(status?.level).toBe(EmergencyLevel.HIGH);
      expect(status?.triggeredBy).toBe(triggeredBy);
      expect(status?.reason).toBe('检测到安全漏洞');
    });

    test('应该能够恢复系统', async () => {
      // 先触发紧急停止
      const triggeredBy = '0x1234567890123456789012345678901234567890';
      await emergencyStop.trigger({
        reason: '测试紧急停止',
        level: EmergencyLevel.MEDIUM,
        triggeredBy
      });
      
      // 恢复系统
      const resumedBy = '0x1234567890123456789012345678901234567890';
      const transactionHash = await emergencyStop.resume({
        authorization: '0xauthorization_signature',
        reason: '问题已修复',
        resumedBy
      });
      
      expect(transactionHash).toBe('0x456');
      
      // 检查紧急停止状态
      const status = emergencyStop.getStatus();
      expect(status?.isActive).toBe(false);
    });

    test('应该检查触发者权限', async () => {
      const unauthorizedUser = '0x9999999999999999999999999999999999999999';
      
      await expect(emergencyStop.trigger({
        reason: '未授权触发',
        level: EmergencyLevel.LOW,
        triggeredBy: unauthorizedUser
      })).rejects.toThrow('没有触发紧急停止的权限');
    });

    test('应该检查紧急级别限制', async () => {
      const triggeredBy = '0x1234567890123456789012345678901234567890';
      
      await expect(emergencyStop.trigger({
        reason: '测试严重级别',
        level: EmergencyLevel.CRITICAL, // 超过最大允许级别
        triggeredBy
      })).rejects.toThrow('无效的紧急级别');
    });

    test('应该能够获取紧急停止记录', async () => {
      const triggeredBy = '0x1234567890123456789012345678901234567890';
      
      await emergencyStop.trigger({
        reason: '测试记录',
        level: EmergencyLevel.LOW,
        triggeredBy
      });
      
      const records = emergencyStop.getRecords();
      
      expect(records).toHaveLength(1);
      expect(records[0].status.reason).toBe('测试记录');
    });

    test('应该能够获取当前记录', async () => {
      const triggeredBy = '0x1234567890123456789012345678901234567890';
      
      await emergencyStop.trigger({
        reason: '测试当前记录',
        level: EmergencyLevel.LOW,
        triggeredBy
      });
      
      const currentRecord = emergencyStop.getCurrentRecord();
      
      expect(currentRecord).toBeDefined();
      expect(currentRecord?.status.reason).toBe('测试当前记录');
    });

    test('应该检查系统是否处于紧急状态', async () => {
      // 初始状态
      expect(emergencyStop.isEmergencyActive()).toBe(false);
      
      const triggeredBy = '0x1234567890123456789012345678901234567890';
      await emergencyStop.trigger({
        reason: '测试紧急状态',
        level: EmergencyLevel.LOW,
        triggeredBy
      });
      
      // 触发后状态
      expect(emergencyStop.isEmergencyActive()).toBe(true);
    });
  });

  describe('访问控制系统', () => {
    test('应该能够授予角色', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      await accessControl.grantRole(userAddress, Role.ADMIN, grantedBy);
      
      const roles = accessControl.getUserRoles(userAddress);
      
      expect(roles).toHaveLength(1);
      expect(roles[0].role).toBe(Role.ADMIN);
      expect(roles[0].grantedBy).toBe(grantedBy);
    });

    test('应该能够撤销角色', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 先授予角色
      await accessControl.grantRole(userAddress, Role.ADMIN, grantedBy);
      
      // 撤销角色
      await accessControl.revokeRole(userAddress, Role.ADMIN, grantedBy, '测试撤销');
      
      const roles = accessControl.getUserRoles(userAddress);
      
      expect(roles).toHaveLength(0);
    });

    test('应该能够检查权限', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 授予管理员角色
      await accessControl.grantRole(userAddress, Role.ADMIN, grantedBy);
      
      // 检查权限
      const hasExecutePermission = await accessControl.checkPermission(userAddress, Permission.EXECUTE);
      const hasReadPermission = await accessControl.checkPermission(userAddress, Permission.READ);
      
      expect(hasExecutePermission).toBe(true);
      expect(hasReadPermission).toBe(true);
      
      // 检查没有的权限
      const hasEmergencyPermission = await accessControl.checkPermission(userAddress, Permission.EMERGENCY_STOP);
      expect(hasEmergencyPermission).toBe(false);
    });

    test('应该能够批量检查权限', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 授予管理员角色
      await accessControl.grantRole(userAddress, Role.ADMIN, grantedBy);
      
      // 批量检查权限
      const permissions = [Permission.READ, Permission.WRITE, Permission.EXECUTE, Permission.EMERGENCY_STOP];
      const results = await accessControl.checkPermissions(userAddress, permissions, true);
      
      expect(results[Permission.READ]).toBe(true);
      expect(results[Permission.WRITE]).toBe(true);
      expect(results[Permission.EXECUTE]).toBe(true);
      expect(results[Permission.EMERGENCY_STOP]).toBe(false);
    });

    test('应该能够授予自定义权限', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 授予自定义权限
      await accessControl.grantPermission(userAddress, Permission.EMERGENCY_STOP, grantedBy);
      
      // 检查自定义权限
      const hasEmergencyPermission = await accessControl.checkPermission(userAddress, Permission.EMERGENCY_STOP);
      
      expect(hasEmergencyPermission).toBe(true);
    });

    test('应该能够撤销自定义权限', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 先授予自定义权限
      await accessControl.grantPermission(userAddress, Permission.EMERGENCY_STOP, grantedBy);
      
      // 撤销自定义权限
      await accessControl.revokePermission(userAddress, Permission.EMERGENCY_STOP, grantedBy, '测试撤销');
      
      // 检查权限已撤销
      const hasEmergencyPermission = await accessControl.checkPermission(userAddress, Permission.EMERGENCY_STOP);
      
      expect(hasEmergencyPermission).toBe(false);
    });

    test('应该能够获取用户权限', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 授予角色和自定义权限
      await accessControl.grantRole(userAddress, Role.ADMIN, grantedBy);
      await accessControl.grantPermission(userAddress, Permission.EMERGENCY_STOP, grantedBy);
      
      const permissions = accessControl.getUserPermissions(userAddress);
      
      expect(permissions).toContain(Permission.EMERGENCY_STOP);
      expect(permissions).toContain(Permission.EXECUTE);
      expect(permissions).toContain(Permission.READ);
    });

    test('应该能够获取角色统计', async () => {
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 授予多个角色
      await accessControl.grantRole('0x1111111111111111111111111111111111111111', Role.ADMIN, grantedBy);
      await accessControl.grantRole('0x2222222222222222222222222222222222222222', Role.MODERATOR, grantedBy);
      await accessControl.grantRole('0x3333333333333333333333333333333333333333', Role.ADMIN, grantedBy);
      
      const statistics = accessControl.getRoleStatistics();
      
      expect(statistics[Role.ADMIN]).toBe(2);
      expect(statistics[Role.MODERATOR]).toBe(1);
      expect(statistics[Role.USER]).toBe(0);
    });

    test('应该能够清理过期记录', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 授予有过期时间的角色
      await accessControl.grantRole(userAddress, Role.ADMIN, grantedBy, Date.now() - 1000);
      
      // 清理过期记录
      accessControl.cleanupExpiredRecords();
      
      const roles = accessControl.getUserRoles(userAddress);
      
      expect(roles).toHaveLength(0);
    });
  });

  describe('安全策略管理', () => {
    test('应该能够创建安全策略', async () => {
      const policyData = {
        name: '速率限制策略',
        description: '限制API调用频率',
        type: SecurityPolicyType.RATE_LIMIT,
        status: 'active' as any,
        config: {
          rateLimit: {
            maxRequests: 100,
            timeWindow: 3600,
            burstLimit: 10
          }
        },
        createdBy: 'system',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      
      const policyId = await securityManager.createPolicy(policyData);
      
      expect(policyId).toBeDefined();
      expect(typeof policyId).toBe('string');
      
      // 检查策略是否被创建
      const policies = securityManager.getAllPolicies();
      expect(policies).toHaveLength(1);
      expect(policies[0].name).toBe('速率限制策略');
    });

    test('应该能够执行安全检查', async () => {
      // 先创建一个策略
      await securityManager.createPolicy({
        name: '测试策略',
        description: '测试安全检查',
        type: SecurityPolicyType.RATE_LIMIT,
        status: 'active' as any,
        config: {
          rateLimit: {
            maxRequests: 10,
            timeWindow: 3600
          }
        },
        createdBy: 'system',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // 执行安全检查
      const context = {
        userAddress: '0x1234567890123456789012345678901234567890',
        action: 'api_call',
        metadata: { endpoint: '/api/test' }
      };
      
      const result = await securityManager.performSecurityCheck(context);
      
      expect(result).toHaveProperty('allowed');
      expect(result).toHaveProperty('reason');
      expect(result).toHaveProperty('riskScore');
      expect(result).toHaveProperty('triggeredPolicies');
      expect(result).toHaveProperty('warnings');
    });

    test('应该能够更新安全策略', async () => {
      // 先创建一个策略
      const policyId = await securityManager.createPolicy({
        name: '原策略',
        description: '原描述',
        type: SecurityPolicyType.RATE_LIMIT,
        status: 'active' as any,
        config: {
          rateLimit: {
            maxRequests: 100,
            timeWindow: 3600
          }
        },
        createdBy: 'system',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // 更新策略
      await securityManager.updatePolicy(policyId, {
        name: '更新后的策略',
        description: '更新后的描述'
      }, 'admin');
      
      // 检查更新结果
      const policies = securityManager.getAllPolicies();
      expect(policies[0].name).toBe('更新后的策略');
      expect(policies[0].description).toBe('更新后的描述');
    });

    test('应该能够删除安全策略', async () => {
      // 先创建一个策略
      const policyId = await securityManager.createPolicy({
        name: '待删除策略',
        description: '将被删除',
        type: SecurityPolicyType.RATE_LIMIT,
        status: 'active' as any,
        config: {
          rateLimit: {
            maxRequests: 100,
            timeWindow: 3600
          }
        },
        createdBy: 'system',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      // 删除策略
      await securityManager.deletePolicy(policyId, 'admin');
      
      // 检查策略是否被删除
      const policies = securityManager.getAllPolicies();
      expect(policies).toHaveLength(0);
    });

    test('应该能够获取策略统计', async () => {
      // 创建多个策略
      await securityManager.createPolicy({
        name: '策略1',
        description: '描述1',
        type: SecurityPolicyType.RATE_LIMIT,
        status: 'active' as any,
        config: { rateLimit: { maxRequests: 100, timeWindow: 3600 } },
        createdBy: 'system',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      await securityManager.createPolicy({
        name: '策略2',
        description: '描述2',
        type: SecurityPolicyType.AMOUNT_LIMIT,
        status: 'active' as any,
        config: { amountLimit: { maxAmount: '1000', currency: 'ETH' } },
        createdBy: 'system',
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      
      const statistics = securityManager.getPolicyStatistics();
      
      expect(statistics.total).toBe(2);
      expect(statistics.active).toBe(2);
      expect(statistics.byType[SecurityPolicyType.RATE_LIMIT]).toBe(1);
      expect(statistics.byType[SecurityPolicyType.AMOUNT_LIMIT]).toBe(1);
    });

    test('应该能够获取安全事件', async () => {
      // 执行一些安全检查来生成事件
      await securityManager.performSecurityCheck({
        userAddress: '0x1234567890123456789012345678901234567890',
        action: 'test_action'
      });
      
      const events = securityManager.getSecurityEvents();
      
      expect(events.length).toBeGreaterThan(0);
      expect(events[0]).toHaveProperty('type');
      expect(events[0]).toHaveProperty('severity');
      expect(events[0]).toHaveProperty('description');
    });
  });

  describe('错误处理', () => {
    test('应该拒绝无效的策略配置', async () => {
      await expect(securityManager.createPolicy({
        name: '', // 空名称
        description: '描述',
        type: SecurityPolicyType.RATE_LIMIT,
        status: 'active' as any,
        config: {},
        createdBy: 'system',
        createdAt: Date.now(),
        updatedAt: Date.now()
      })).rejects.toThrow('策略名称不能为空');
    });

    test('应该拒绝重复授予角色', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const grantedBy = '0x1234567890123456789012345678901234567890';
      
      // 第一次授予
      await accessControl.grantRole(userAddress, Role.ADMIN, grantedBy);
      
      // 尝试重复授予
      await expect(accessControl.grantRole(userAddress, Role.ADMIN, grantedBy))
        .rejects.toThrow('用户已经拥有此角色');
    });

    test('应该拒绝撤销不存在的权限', async () => {
      const userAddress = '0x0987654321098765432109876543210987654321';
      const revokedBy = '0x1234567890123456789012345678901234567890';
      
      await expect(accessControl.revokeRole(userAddress, Role.ADMIN, revokedBy))
        .rejects.toThrow('用户没有角色');
    });

    test('应该拒绝在紧急状态下重复触发', async () => {
      const triggeredBy = '0x1234567890123456789012345678901234567890';
      
      // 第一次触发
      await emergencyStop.trigger({
        reason: '第一次触发',
        level: EmergencyLevel.LOW,
        triggeredBy
      });
      
      // 尝试第二次触发
      await expect(emergencyStop.trigger({
        reason: '第二次触发',
        level: EmergencyLevel.LOW,
        triggeredBy
      })).rejects.toThrow('系统已经处于紧急状态');
    });
  });
});
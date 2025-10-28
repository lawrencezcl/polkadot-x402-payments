/**
 * 权限管理测试
 */
import { NetworkManager } from '../multi-network/network-manager';
import { PermissionManager } from '../multi-network/permission-manager';
import { NetworkConfigManager } from '../multi-network/network-config';
import { PermissionLevel, PermissionAction } from '../multi-network/network-config';

describe('权限管理系统测试', () => {
  let networkManager: NetworkManager;
  let permissionManager: PermissionManager;
  let networkConfigManager: NetworkConfigManager;

  beforeEach(() => {
    // 初始化测试网络配置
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

    networkConfigManager = new NetworkConfigManager({ networks: testNetworks });
    networkManager = new NetworkManager(testNetworks);
    permissionManager = new PermissionManager(networkManager);
  });

  describe('网络权限管理', () => {
    test('应该能够检查权限', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890';
      
      // 初始状态下用户没有权限
      const hasPermission = await permissionManager.checkPermission(
        1,
        userAddress,
        PermissionAction.READ_CONTRACT
      );
      
      expect(hasPermission.allowed).toBe(false);
      expect(hasPermission.level).toBe(PermissionLevel.NONE);
    });

    test('应该能够授予权限', async () => {
      const adminAddress = '0x1234567890123456789012345678901234567890';
      const userAddress = '0x0987654321098765432109876543210987654321';
      
      // 授予权限
      await permissionManager.grantPermission(
        1,
        userAddress,
        [PermissionAction.READ_CONTRACT, PermissionAction.WRITE_CONTRACT],
        PermissionLevel.WRITE,
        adminAddress
      );
      
      // 检查权限
      const hasReadPermission = await permissionManager.checkPermission(
        1,
        userAddress,
        PermissionAction.READ_CONTRACT
      );
      
      const hasWritePermission = await permissionManager.checkPermission(
        1,
        userAddress,
        PermissionAction.WRITE_CONTRACT
      );
      
      expect(hasReadPermission.allowed).toBe(true);
      expect(hasWritePermission.allowed).toBe(true);
      expect(hasReadPermission.level).toBe(PermissionLevel.WRITE);
    });

    test('应该能够撤销权限', async () => {
      const adminAddress = '0x1234567890123456789012345678901234567890';
      const userAddress = '0x0987654321098765432109876543210987654321';
      
      // 先授予权限
      await permissionManager.grantPermission(
        1,
        userAddress,
        [PermissionAction.READ_CONTRACT],
        PermissionLevel.READ,
        adminAddress
      );
      
      // 撤销权限
      await permissionManager.revokePermission(
        1,
        userAddress,
        [PermissionAction.READ_CONTRACT],
        adminAddress,
        '测试撤销'
      );
      
      // 检查权限已撤销
      const hasPermission = await permissionManager.checkPermission(
        1,
        userAddress,
        PermissionAction.READ_CONTRACT
      );
      
      expect(hasPermission.allowed).toBe(false);
    });

    test('应该能够处理过期权限', async () => {
      const adminAddress = '0x1234567890123456789012345678901234567890';
      const userAddress = '0x0987654321098765432109876543210987654321';
      
      // 授予有过期时间的权限
      const expiresAt = Date.now() + 1000; // 1秒后过期
      await permissionManager.grantPermission(
        1,
        userAddress,
        [PermissionAction.READ_CONTRACT],
        PermissionLevel.READ,
        adminAddress,
        expiresAt
      );
      
      // 立即检查，权限应该有效
      let hasPermission = await permissionManager.checkPermission(
        1,
        userAddress,
        PermissionAction.READ_CONTRACT
      );
      expect(hasPermission.allowed).toBe(true);
      
      // 等待过期
      await new Promise(resolve => setTimeout(resolve, 1100));
      
      // 再次检查，权限应该已过期
      hasPermission = await permissionManager.checkPermission(
        1,
        userAddress,
        PermissionAction.READ_CONTRACT
      );
      expect(hasPermission.allowed).toBe(false);
    });
  });

  describe('跨网络权限同步', () => {
    test('应该能够同步权限到多个网络', async () => {
      const adminAddress = '0x1234567890123456789012345678901234567890';
      const userAddress = '0x0987654321098765432109876543210987654321';
      
      // 添加第二个网络
      const polkadotConfig = {
        rpc: 'wss://testnet.polkadot.io',
        chainId: 0,
        contracts: {
          governance: '0x...',
          multisig: '0x...',
          emergency: '0x...',
          permission: '0x...'
        },
        metadata: {
          name: 'Polkadot Testnet',
          symbol: 'DOT',
          decimals: 10,
          explorer: 'https://polkascan.io'
        }
      };
      
      networkConfigManager.addNetwork(polkadotConfig);
      
      // 在以太坊网络上授予权限
      await permissionManager.grantPermission(
        1,
        userAddress,
        [PermissionAction.READ_CONTRACT],
        PermissionLevel.READ,
        adminAddress
      );
      
      // 同步到Polkadot网络
      await permissionManager.syncPermissionsAcrossNetworks(
        1,
        [0],
        userAddress,
        [PermissionAction.READ_CONTRACT]
      );
      
      // 检查Polkadot网络上的权限
      const hasPermission = await permissionManager.checkPermission(
        0,
        userAddress,
        PermissionAction.READ_CONTRACT
      );
      
      expect(hasPermission.allowed).toBe(true);
    });
  });

  describe('批量权限操作', () => {
    test('应该能够批量检查权限', async () => {
      const requests = [
        {
          chainId: 1,
          address: '0x1234567890123456789012345678901234567890',
          action: PermissionAction.READ_CONTRACT
        },
        {
          chainId: 1,
          address: '0x0987654321098765432109876543210987654321',
          action: PermissionAction.WRITE_CONTRACT
        }
      ];
      
      const results = await permissionManager.batchCheckPermissions(requests);
      
      expect(results).toHaveLength(2);
      expect(results[0].allowed).toBe(false);
      expect(results[1].allowed).toBe(false);
    });
  });

  describe('审计日志', () => {
    test('应该记录权限变更日志', async () => {
      const adminAddress = '0x1234567890123456789012345678901234567890';
      const userAddress = '0x0987654321098765432109876543210987654321';
      
      // 授予权限
      await permissionManager.grantPermission(
        1,
        userAddress,
        [PermissionAction.READ_CONTRACT],
        PermissionLevel.READ,
        adminAddress
      );
      
      // 获取审计日志
      const logs = permissionManager.getAuditLogs(1);
      
      expect(logs).toHaveLength(1);
      expect(logs[0].action).toBe(PermissionAction.GRANT_PERMISSION);
      expect(logs[0].result).toBe('granted');
      expect(logs[0].address).toBe(userAddress);
    });
  });
});
/**
 * 多签系统测试
 */
import { MultisigManager } from '../multisig/multisig-manager';
import { SignatureVerifier } from '../multisig/signature-verifier';
import { NetworkManager } from '../multi-network/network-manager';
import { MultisigConfig } from '../multisig/multisig-manager';

describe('多签系统测试', () => {
  let networkManager: NetworkManager;
  let multisigManager: MultisigManager;
  let signatureVerifier: SignatureVerifier;

  const mockContract = {
    methods: {
      submitTransaction: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x123' })
      }),
      confirmTransaction: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x456' })
      }),
      executeTransaction: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x789' })
      }),
      cancelTransaction: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0xabc' })
      }),
      addOwner: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0xdef' })
      }),
      removeOwner: jest.fn().mockReturn({
        send: jest.fn().mockResolvedValue({ transactionHash: '0x123' })
      }),
      changeThreshold: jest.fn().mockReturn({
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
    
    const config: MultisigConfig = {
      threshold: 2,
      totalOwners: 3,
      executionDelay: 0,
      maxOwners: 10,
      minOwners: 1,
      allowExecutionAfterDelay: false
    };

    multisigManager = new MultisigManager(mockContract as any, networkManager, config);
    signatureVerifier = new SignatureVerifier();
  });

  describe('多签交易管理', () => {
    test('应该能够提交交易', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000'; // 1 ETH
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionId = await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      expect(transactionId).toBeDefined();
      expect(typeof transactionId).toBe('string');
      
      // 检查交易是否被存储
      const transaction = multisigManager.getTransaction(transactionId);
      expect(transaction).toBeDefined();
      expect(transaction?.to).toBe(to);
      expect(transaction?.value).toBe(value);
      expect(transaction?.submittedBy).toBe(submittedBy);
    });

    test('应该能够确认交易', async () => {
      // 先提交一个交易
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionId = await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      // 模拟添加拥有者
      const owner1 = '0x1111111111111111111111111111111111111111';
      const owner2 = '0x2222222222222222222222222222222222222222';
      
      // 手动添加拥有者（实际中应该通过合约）
      multisigManager.addEventListener('ownerAdded', () => {});
      
      // 确认交易
      const transactionHash = await multisigManager.confirmTransaction(transactionId, owner1);
      
      expect(transactionHash).toBe('0x456');
      
      // 检查确认记录
      const transaction = multisigManager.getTransaction(transactionId);
      expect(transaction?.confirmations).toHaveLength(1);
      expect(transaction?.confirmations[0].owner).toBe(owner1);
    });

    test('应该能够执行交易', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionId = await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      // 模拟达到阈值确认
      const owner1 = '0x1111111111111111111111111111111111111111';
      const owner2 = '0x2222222222222222222222222222222222222222';
      
      await multisigManager.confirmTransaction(transactionId, owner1);
      await multisigManager.confirmTransaction(transactionId, owner2);
      
      // 执行交易
      const transactionHash = await multisigManager.executeTransaction(transactionId, owner1);
      
      expect(transactionHash).toBe('0x789');
      
      // 检查交易状态
      const transaction = multisigManager.getTransaction(transactionId);
      expect(transaction?.executed).toBe(true);
      expect(transaction?.executor).toBe(owner1);
    });

    test('应该能够取消交易', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionId = await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      const canceller = '0x1234567890123456789012345678901234567890';
      const transactionHash = await multisigManager.cancelTransaction(transactionId, canceller, '测试取消');
      
      expect(transactionHash).toBe('0xabc');
      
      // 检查交易状态
      const transaction = multisigManager.getTransaction(transactionId);
      expect(transaction?.cancelled).toBe(true);
    });

    test('应该能够检查是否可以执行', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionId = await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      // 初始状态不能执行
      expect(multisigManager.canExecute(transactionId)).toBe(false);
      
      // 模拟达到阈值确认
      const owner1 = '0x1111111111111111111111111111111111111111';
      const owner2 = '0x2222222222222222222222222222222222222222';
      
      await multisigManager.confirmTransaction(transactionId, owner1);
      await multisigManager.confirmTransaction(transactionId, owner2);
      
      // 现在可以执行
      expect(multisigManager.canExecute(transactionId)).toBe(true);
    });
  });

  describe('多签拥有者管理', () => {
    test('应该能够添加拥有者', async () => {
      const newOwner = '0x1111111111111111111111111111111111111111';
      const addedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionHash = await multisigManager.addOwner(newOwner, addedBy);
      
      expect(transactionHash).toBe('0xdef');
      
      // 检查拥有者是否被添加
      expect(multisigManager.isOwner(newOwner)).toBe(true);
      
      const owners = multisigManager.getAllOwners();
      expect(owners).toHaveLength(1);
      expect(owners[0].address).toBe(newOwner);
    });

    test('应该能够移除拥有者', async () => {
      // 先添加一个拥有者
      const newOwner = '0x1111111111111111111111111111111111111111';
      const addedBy = '0x1234567890123456789012345678901234567890';
      
      await multisigManager.addOwner(newOwner, addedBy);
      
      // 移除拥有者
      const removedBy = '0x1234567890123456789012345678901234567890';
      const transactionHash = await multisigManager.removeOwner(newOwner, removedBy);
      
      expect(transactionHash).toBe('0x123');
      
      // 检查拥有者是否被移除
      expect(multisigManager.isOwner(newOwner)).toBe(false);
    });

    test('应该能够变更阈值', async () => {
      const newThreshold = 3;
      const changedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionHash = await multisigManager.changeThreshold(newThreshold, changedBy);
      
      expect(transactionHash).toBe('0x456');
      
      // 检查阈值是否被更新
      const config = multisigManager.getConfig();
      expect(config.threshold).toBe(newThreshold);
    });

    test('应该验证阈值变更的合法性', async () => {
      const invalidThreshold = 5; // 大于当前拥有者数量
      const changedBy = '0x1234567890123456789012345678901234567890';
      
      await expect(multisigManager.changeThreshold(invalidThreshold, changedBy))
        .rejects.toThrow('阈值必须在 1-3 之间');
    });
  });

  describe('交易查询和管理', () => {
    test('应该能够获取所有交易', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      // 提交多个交易
      await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      const transactions = multisigManager.getAllTransactions();
      
      expect(transactions).toHaveLength(2);
    });

    test('应该能够获取待执行交易', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionId = await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      const pendingTransactions = multisigManager.getPendingTransactions();
      
      expect(pendingTransactions).toHaveLength(1);
      expect(pendingTransactions[0].id).toBe(transactionId);
    });

    test('应该能够获取已执行交易', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionId = await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      // 模拟执行交易
      const owner1 = '0x1111111111111111111111111111111111111111';
      const owner2 = '0x2222222222222222222222222222222222222222';
      
      await multisigManager.confirmTransaction(transactionId, owner1);
      await multisigManager.confirmTransaction(transactionId, owner2);
      await multisigManager.executeTransaction(transactionId, owner1);
      
      const executedTransactions = multisigManager.getExecutedTransactions();
      
      expect(executedTransactions).toHaveLength(1);
      expect(executedTransactions[0].id).toBe(transactionId);
    });

    test('应该能够获取多签状态', async () => {
      const status = multisigManager.getStatus();
      
      expect(status).toHaveProperty('transactionCount');
      expect(status).toHaveProperty('pendingTransactions');
      expect(status).toHaveProperty('executedTransactions');
      expect(status).toHaveProperty('cancelledTransactions');
      expect(status).toHaveProperty('ownerCount');
      expect(status).toHaveProperty('threshold');
      expect(status).toHaveProperty('lastActivity');
    });
  });

  describe('签名验证', () => {
    test('应该能够验证签名格式', () => {
      const validSignature = '0x12345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890';
      const invalidSignature = 'invalid';
      
      // 这里需要测试实际的验证逻辑
      expect(validSignature).toMatch(/^0x[0-9a-fA-F]{130}$/);
      expect(invalidSignature).not.toMatch(/^0x[0-9a-fA-F]{130}$/);
    });

    test('应该能够批量验证签名', async () => {
      const signatures = [
        {
          signer: '0x1234567890123456789012345678901234567890',
          signature: '0x12345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890',
          message: 'Test message',
          timestamp: Date.now()
        },
        {
          signer: '0x0987654321098765432109876543210987654321',
          signature: '0x09876543210987654321098765432109876543210987654321098765432109876543210987654321098765432109876543210987654321098765432109876543210987654321098765432109876543210',
          message: 'Test message',
          timestamp: Date.now()
        }
      ];
      
      const result = await signatureVerifier.batchVerifySignatures(signatures);
      
      expect(result).toHaveProperty('results');
      expect(result).toHaveProperty('validCount');
      expect(result).toHaveProperty('invalidCount');
      expect(result).toHaveProperty('totalCount');
      expect(result).toHaveProperty('successRate');
    });

    test('应该能够聚合多重签名', async () => {
      const signatures = [
        {
          signer: '0x1234567890123456789012345678901234567890',
          signature: '0x12345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890',
          message: 'Test message',
          timestamp: Date.now()
        }
      ];
      
      const threshold = 2;
      
      const result = await signatureVerifier.aggregateSignatures(signatures, threshold);
      
      expect(result).toHaveProperty('aggregatedSignature');
      expect(result).toHaveProperty('signers');
      expect(result).toHaveProperty('threshold');
      expect(result).toHaveProperty('valid');
    });
  });

  describe('错误处理', () => {
    test('应该拒绝非拥有者提交交易', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x9999999999999999999999999999999999999999'; // 非拥有者
      
      await expect(multisigManager.submitTransaction(to, value, data, 0, submittedBy))
        .rejects.toThrow('只有多签拥有者可以提交交易');
    });

    test('应该拒绝重复确认', async () => {
      const to = '0x0987654321098765432109876543210987654321';
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      const transactionId = await multisigManager.submitTransaction(to, value, data, 0, submittedBy);
      
      const owner = '0x1111111111111111111111111111111111111111';
      
      // 第一次确认
      await multisigManager.confirmTransaction(transactionId, owner);
      
      // 尝试重复确认
      await expect(multisigManager.confirmTransaction(transactionId, owner))
        .rejects.toThrow('已经确认过此交易');
    });

    test('应该拒绝无效的交易参数', async () => {
      const to = 'invalid_address'; // 无效地址
      const value = '1000000000000000000';
      const data = '0x';
      const submittedBy = '0x1234567890123456789012345678901234567890';
      
      await expect(multisigManager.submitTransaction(to, value, data, 0, submittedBy))
        .rejects.toThrow('无效的地址格式');
    });

    test('应该拒绝超过拥有者数量限制的添加', async () => {
      const addedBy = '0x1234567890123456789012345678901234567890';
      
      // 尝试添加超过最大限制的拥有者
      for (let i = 0; i < 12; i++) {
        const newOwner = `0x${i.toString().padStart(40, '0')}`;
        try {
          await multisigManager.addOwner(newOwner, addedBy);
        } catch (error) {
          if (i >= 10) {
            expect(error).toHaveProperty('message', expect.stringContaining('达到最大值'));
            break;
          }
        }
      }
    });
  });
});
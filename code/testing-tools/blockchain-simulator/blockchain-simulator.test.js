const { BlockchainSimulator, Block, Transaction, Wallet } = require('./blockchain-simulator');

describe('区块链模拟器测试', () => {
  let blockchain;

  beforeEach(() => {
    blockchain = new BlockchainSimulator();
  });

  describe('区块测试', () => {
    test('应该能创建创世区块', () => {
      const genesisBlock = blockchain.getLatestBlock();
      expect(genesisBlock.index).toBe(0);
      expect(genesisBlock.previousHash).toBe('0');
      expect(genesisBlock.hash).toBeDefined();
    });

    test('应该能挖矿新区块', () => {
      const transaction = new Transaction('wallet1', 'wallet2', 100);
      blockchain.addTransaction(transaction);
      
      const block = blockchain.minePendingTransactions('miner1');
      expect(block.index).toBe(1);
      expect(block.transactions).toContain(transaction);
      expect(block.hash).toBeDefined();
    });

    test('应该能验证区块哈希', () => {
      const block = blockchain.getLatestBlock();
      expect(block.isValid()).toBe(true);
    });
  });

  describe('交易测试', () => {
    test('应该能创建交易', () => {
      const transaction = new Transaction('wallet1', 'wallet2', 100);
      expect(transaction.id).toBeDefined();
      expect(transaction.from).toBe('wallet1');
      expect(transaction.to).toBe('wallet2');
      expect(transaction.amount).toBe(100);
    });

    test('应该能验证交易签名', () => {
      const transaction = new Transaction('wallet1', 'wallet2', 100);
      expect(transaction.isValid()).toBe(false); // 未签名
      
      // 模拟签名
      transaction.signature = 'mock_signature';
      expect(transaction.isValid()).toBe(true);
    });

    test('应该能添加交易到待处理列表', () => {
      const transaction = new Transaction('wallet1', 'wallet2', 100);
      blockchain.addTransaction(transaction);
      expect(blockchain.pendingTransactions).toContain(transaction);
    });
  });

  describe('钱包测试', () => {
    test('应该能创建钱包', () => {
      const wallet = new Wallet('test_address', 1000);
      expect(wallet.address).toBe('test_address');
      expect(wallet.balance).toBe(1000);
    });

    test('应该能创建交易', () => {
      const wallet = new Wallet('sender', 1000);
      const transaction = wallet.createTransaction('receiver', 100, 5);
      expect(transaction.from).toBe('sender');
      expect(transaction.to).toBe('receiver');
      expect(transaction.amount).toBe(100);
      expect(transaction.fee).toBe(5);
    });

    test('余额不足时应该抛出错误', () => {
      const wallet = new Wallet('sender', 50);
      expect(() => {
        wallet.createTransaction('receiver', 100);
      }).toThrow('余额不足');
    });
  });

  describe('区块链测试', () => {
    test('应该能验证区块链完整性', () => {
      expect(blockchain.isChainValid()).toBe(true);
    });

    test('应该能获取区块链统计', () => {
      const stats = blockchain.getStats();
      expect(stats).toHaveProperty('blockCount');
      expect(stats).toHaveProperty('totalTransactions');
      expect(stats).toHaveProperty('networkNodes');
      expect(stats).toHaveProperty('chainValid');
    });

    test('应该能获取特定区块', () => {
      const block = blockchain.getBlock(0);
      expect(block).toBeDefined();
      expect(block.index).toBe(0);
    });

    test('不存在的区块应该返回null', () => {
      const block = blockchain.getBlock(999);
      expect(block).toBeNull();
    });
  });

  describe('网络功能测试', () => {
    test('应该能连接节点', () => {
      blockchain.connectNode('peer1');
      expect(blockchain.peers.has('peer1')).toBe(true);
    });

    test('应该能断开节点', () => {
      blockchain.connectNode('peer1');
      blockchain.disconnectNode('peer1');
      expect(blockchain.peers.has('peer1')).toBe(false);
    });

    test('应该能获取对等节点列表', () => {
      blockchain.connectNode('peer1');
      blockchain.connectNode('peer2');
      const peers = Array.from(blockchain.peers);
      expect(peers).toContain('peer1');
      expect(peers).toContain('peer2');
    });
  });

  describe('挖矿测试', () => {
    test('应该能挖矿待处理的交易', () => {
      const transaction = new Transaction('wallet1', 'wallet2', 100);
      blockchain.addTransaction(transaction);
      
      return blockchain.minePendingTransactions('miner1').then(block => {
        expect(block.index).toBe(1);
        expect(blockchain.pendingTransactions.length).toBe(0);
      });
    });

    test('应该给矿工奖励', () => {
      const initialBalance = blockchain.getBalance('miner1');
      const transaction = new Transaction('wallet1', 'wallet2', 100);
      blockchain.addTransaction(transaction);
      
      return blockchain.minePendingTransactions('miner1').then(() => {
        const finalBalance = blockchain.getBalance('miner1');
        expect(finalBalance).toBe(initialBalance + blockchain.miningReward);
      });
    });

    test('没有待处理交易时应该抛出错误', () => {
      return expect(
        blockchain.minePendingTransactions('miner1')
      ).rejects.toThrow('没有待处理的交易');
    });
  });

  describe('集成测试', () => {
    test('完整的交易流程', () => {
      // 1. 创建交易
      const transaction = new Transaction('wallet_1', 'wallet_2', 500, 10);
      blockchain.addTransaction(transaction);
      
      // 2. 挖矿
      return blockchain.minePendingTransactions('miner1').then(block => {
        // 3. 验证结果
        expect(blockchain.getLatestBlock().index).toBe(1);
        expect(blockchain.pendingTransactions.length).toBe(0);
        expect(blockchain.isChainValid()).toBe(true);
      });
    });

    test('多笔交易挖矿', () => {
      // 添加多笔交易
      for (let i = 0; i < 5; i++) {
        const transaction = new Transaction(`wallet_${i}`, `wallet_${i+1}`, 100);
        blockchain.addTransaction(transaction);
      }
      
      return blockchain.minePendingTransactions('miner1').then(block => {
        expect(block.transactions.length).toBe(5);
        expect(blockchain.pendingTransactions.length).toBe(0);
      });
    });
  });

  describe('性能测试', () => {
    test('大量交易的性能', () => {
      const startTime = Date.now();
      
      // 添加100笔交易
      for (let i = 0; i < 100; i++) {
        const transaction = new Transaction(`wallet_${i}`, `wallet_${i+1}`, 1);
        blockchain.addTransaction(transaction);
      }
      
      return blockchain.minePendingTransactions('miner1').then(() => {
        const endTime = Date.now();
        const duration = endTime - startTime;
        expect(duration).toBeLessThan(5000); // 应该在5秒内完成
      });
    });
  });
});
const express = require('express');
const cors = require('cors');
const WebSocket = require('ws');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const EventEmitter = require('eventemitter3');
const { Mutex } = require('async-mutex');
const http = require('http');

class Block {
  constructor(index, transactions, previousHash, timestamp = Date.now()) {
    this.index = index;
    this.timestamp = timestamp;
    this.transactions = transactions;
    this.previousHash = previousHash;
    this.nonce = 0;
    this.merkleRoot = this.calculateMerkleRoot();
    this.hash = this.calculateHash();
  }

  calculateHash() {
    const blockString = this.index + 
                       this.timestamp + 
                       JSON.stringify(this.transactions) + 
                       this.previousHash + 
                       this.nonce + 
                       this.merkleRoot;
    return crypto.createHash('sha256').update(blockString).digest('hex');
  }

  calculateMerkleRoot() {
    if (this.transactions.length === 0) return '';
    
    const hashes = this.transactions.map(tx => tx.hash);
    
    while (hashes.length > 1) {
      const newHashes = [];
      for (let i = 0; i < hashes.length; i += 2) {
        const left = hashes[i];
        const right = hashes[i + 1] || hashes[i];
        const combined = crypto.createHash('sha256')
          .update(left + right)
          .digest('hex');
        newHashes.push(combined);
      }
      hashes.splice(0, hashes.length, ...newHashes);
    }
    
    return hashes[0];
  }

  mineBlock(difficulty) {
    const target = Array(difficulty + 1).join('0');
    
    while (!this.hash.startsWith(target)) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
    
    console.log(`区块 ${this.index} 挖矿完成: ${this.hash}`);
  }

  isValid() {
    // 验证哈希
    if (this.hash !== this.calculateHash()) {
      return false;
    }
    
    // 验证工作量证明
    const target = Array(this.difficulty + 1).join('0');
    if (!this.hash.startsWith(target)) {
      return false;
    }
    
    // 验证默克尔根
    if (this.merkleRoot !== this.calculateMerkleRoot()) {
      return false;
    }
    
    // 验证交易
    return this.transactions.every(tx => tx.isValid());
  }
}

class Transaction {
  constructor(from, to, amount, fee = 0, data = {}) {
    this.id = uuidv4();
    this.from = from;
    this.to = to;
    this.amount = amount;
    this.fee = fee;
    this.data = data;
    this.timestamp = Date.now();
    this.signature = null;
    this.hash = this.calculateHash();
  }

  calculateHash() {
    const transactionString = this.from + 
                             this.to + 
                             this.amount + 
                             this.fee + 
                             this.timestamp + 
                             JSON.stringify(this.data);
    return crypto.createHash('sha256').update(transactionString).digest('hex');
  }

  sign(privateKey) {
    // 简单的签名实现（实际应用中应使用真正的数字签名）
    this.signature = crypto.createSign('RSA-SHA256')
      .update(this.hash)
      .sign(privateKey, 'hex');
  }

  isValid() {
    if (!this.signature) return false;
    
    // 验证签名
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(this.hash);
    return verifier.verify(this.signature, 'hex');
  }
}

class Wallet {
  constructor(address, balance = 1000) {
    this.address = address;
    this.balance = balance;
    this.transactions = [];
    this.nonce = 0;
  }

  createTransaction(to, amount, fee = 0, data = {}) {
    if (this.balance < amount + fee) {
      throw new Error('余额不足');
    }
    
    const transaction = new Transaction(this.address, to, amount, fee, data);
    this.nonce++;
    
    return transaction;
  }

  addTransaction(transaction) {
    this.transactions.push(transaction);
    this.balance -= transaction.amount + transaction.fee;
  }

  receiveTransaction(transaction) {
    this.transactions.push(transaction);
    this.balance += transaction.amount;
  }
}

class BlockchainSimulator extends EventEmitter {
  constructor() {
    super();
    this.difficulty = 2;
    this.miningReward = 50;
    this.pendingTransactions = [];
    this.miningQueue = [];
    this.isMining = false;
    
    // 网络节点
    this.nodes = new Map();
    this.peers = new Set();
    
    // 同步锁
    this.mutex = new Mutex();
    
    // 初始化区块链
    this.createGenesisBlock();
    
    // 创建测试钱包
    this.createTestWallets();
  }

  createGenesisBlock() {
    const genesisTransaction = new Transaction(
      'genesis',
      'genesis_wallet',
      0,
      0,
      { message: '创世区块' }
    );
    
    const genesisBlock = new Block(0, [genesisTransaction], '0');
    genesisBlock.mineBlock(this.difficulty);
    
    this.chain = [genesisBlock];
    this.nodeAddress = `node_${uuidv4()}`;
  }

  createTestWallets() {
    // 创建测试钱包
    for (let i = 1; i <= 10; i++) {
      const address = `wallet_${i}_${crypto.randomBytes(16).toString('hex')}`;
      const balance = Math.random() * 10000 + 1000;
      this.nodes.set(address, new Wallet(address, balance));
    }
  }

  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  addTransaction(transaction) {
    // 验证交易
    if (!transaction.isValid()) {
      throw new Error('交易签名无效');
    }
    
    // 验证余额
    const fromWallet = this.nodes.get(transaction.from);
    if (fromWallet && fromWallet.balance < transaction.amount + transaction.fee) {
      throw new Error('余额不足');
    }
    
    this.pendingTransactions.push(transaction);
    this.emit('transactionAdded', transaction);
    
    return transaction;
  }

  minePendingTransactions(minerAddress) {
    return this.mutex.runExclusive(async () => {
      if (this.isMining) {
        throw new Error('正在挖矿中');
      }
      
      this.isMining = true;
      
      try {
        // 创建新区块
        const block = new Block(
          this.getLatestBlock().index + 1,
          this.pendingTransactions,
          this.getLatestBlock().hash
        );
        
        console.log(`开始挖矿区块 ${block.index}，包含 ${this.pendingTransactions.length} 个交易...`);
        
        // 挖矿
        block.mineBlock(this.difficulty);
        
        // 添加到区块链
        this.chain.push(block);
        
        // 处理交易
        this.pendingTransactions.forEach(transaction => {
          const fromWallet = this.nodes.get(transaction.from);
          const toWallet = this.nodes.get(transaction.to);
          
          if (fromWallet) {
            fromWallet.addTransaction(transaction);
          }
          
          if (toWallet) {
            toWallet.receiveTransaction(transaction);
          }
        });
        
        // 清空待处理交易
        this.pendingTransactions = [];
        
        // 挖矿奖励
        const rewardTransaction = new Transaction(
          'blockchain',
          minerAddress,
          this.miningReward,
          0,
          { type: 'mining_reward' }
        );
        
        const minerWallet = this.nodes.get(minerAddress);
        if (minerWallet) {
          minerWallet.receiveTransaction(rewardTransaction);
        }
        
        // 广播新区块到网络
        this.broadcastBlock(block);
        
        this.emit('blockMined', block);
        
        console.log(`区块 ${block.index} 挖矿完成，哈希: ${block.hash}`);
        
        return block;
      } finally {
        this.isMining = false;
      }
    });
  }

  getBalance(address) {
    const wallet = this.nodes.get(address);
    return wallet ? wallet.balance : 0;
  }

  getTransactionHistory(address) {
    const wallet = this.nodes.get(address);
    return wallet ? wallet.transactions : [];
  }

  getBlock(height) {
    return this.chain[height] || null;
  }

  getBlockchain() {
    return this.chain;
  }

  isChainValid() {
    for (let i = 1; i < this.chain.length; i++) {
      const currentBlock = this.chain[i];
      const previousBlock = this.chain[i - 1];
      
      if (!currentBlock.isValid()) {
        return false;
      }
      
      if (currentBlock.hash !== currentBlock.calculateHash()) {
        return false;
      }
      
      if (currentBlock.previousHash !== previousBlock.hash) {
        return false;
      }
    }
    
    return true;
  }

  // 网络功能
  connectNode(address) {
    this.peers.add(address);
    this.emit('nodeConnected', address);
  }

  disconnectNode(address) {
    this.peers.delete(address);
    this.emit('nodeDisconnected', address);
  }

  broadcastTransaction(transaction) {
    this.peers.forEach(peer => {
      this.emit('transactionBroadcast', peer, transaction);
    });
  }

  broadcastBlock(block) {
    this.peers.forEach(peer => {
      this.emit('blockBroadcast', peer, block);
    });
  }

  // 共识算法（简化版）
  resolveConflicts() {
    const promises = Array.from(this.peers).map(peer => {
      return this.getBlockchainFromPeer(peer);
    });
    
    return Promise.all(promises).then(blockchains => {
      const validChains = blockchains.filter(chain => 
        chain && this.isValidChain(chain)
      );
      
      if (validChains.length === 0) {
        return false;
      }
      
      // 选择最长的链
      const longestChain = validChains.reduce((a, b) => 
        a.length > b.length ? a : b
      );
      
      if (longestChain.length > this.chain.length) {
        this.chain = longestChain;
        this.emit('chainReplaced', longestChain);
        return true;
      }
      
      return false;
    });
  }

  isValidChain(chain) {
    if (chain.length === 0) return false;
    
    for (let i = 1; i < chain.length; i++) {
      const block = chain[i];
      const previousBlock = chain[i - 1];
      
      if (block.previousHash !== previousBlock.hash) {
        return false;
      }
      
      if (block.hash !== block.calculateHash()) {
        return false;
      }
    }
    
    return true;
  }

  getBlockchainFromPeer(peer) {
    // 模拟从对等节点获取区块链
    return new Promise((resolve) => {
      // 这里应该实现真实的网络请求
      setTimeout(() => {
        resolve(null); // 模拟失败
      }, 1000);
    });
  }

  // 统计分析
  getStats() {
    const totalTransactions = this.chain.reduce((sum, block) => 
      sum + block.transactions.length, 0
    );
    
    const totalValue = this.chain.reduce((sum, block) => 
      sum + block.transactions.reduce((txSum, tx) => 
        txSum + tx.amount, 0
      ), 0
    );
    
    return {
      blockCount: this.chain.length,
      totalTransactions,
      totalValue,
      pendingTransactions: this.pendingTransactions.length,
      networkNodes: this.nodes.size,
      peers: this.peers.size,
      isMining: this.isMining,
      difficulty: this.difficulty,
      latestBlock: this.getLatestBlock().index,
      chainValid: this.isChainValid()
    };
  }
}

// 创建区块链实例
const blockchain = new BlockchainSimulator();

// Express应用
const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());

// WebSocket连接处理
wss.on('connection', (ws) => {
  console.log('新的WebSocket连接');
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      handleWebSocketMessage(ws, data);
    } catch (error) {
      console.error('WebSocket消息解析错误:', error);
    }
  });
  
  ws.on('close', () => {
    console.log('WebSocket连接关闭');
  });
});

function handleWebSocketMessage(ws, data) {
  switch (data.type) {
    case 'subscribe':
      ws.send(JSON.stringify({ 
        type: 'subscribed', 
        message: '已订阅区块链更新' 
      }));
      break;
      
    case 'get_stats':
      ws.send(JSON.stringify({
        type: 'stats',
        data: blockchain.getStats()
      }));
      break;
      
    case 'get_balance':
      const balance = blockchain.getBalance(data.address);
      ws.send(JSON.stringify({
        type: 'balance',
        address: data.address,
        balance
      }));
      break;
      
    case 'get_blockchain':
      ws.send(JSON.stringify({
        type: 'blockchain',
        chain: blockchain.getBlockchain()
      }));
      break;
      
    default:
      ws.send(JSON.stringify({ 
        error: '未知的消息类型' 
      }));
  }
}

// API路由

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: Date.now(),
    blockchain: blockchain.getStats()
  });
});

// 获取区块链统计
app.get('/api/blockchain/stats', (req, res) => {
  res.json(blockchain.getStats());
});

// 获取完整区块链
app.get('/api/blockchain', (req, res) => {
  res.json({
    chain: blockchain.getBlockchain(),
    length: blockchain.chain.length
  });
});

// 获取特定区块
app.get('/api/blockchain/block/:height', (req, res) => {
  const block = blockchain.getBlock(parseInt(req.params.height));
  if (!block) {
    return res.status(404).json({ error: '区块不存在' });
  }
  res.json(block);
});

// 获取钱包信息
app.get('/api/wallet/:address', (req, res) => {
  const wallet = blockchain.nodes.get(req.params.address);
  if (!wallet) {
    return res.status(404).json({ error: '钱包不存在' });
  }
  
  res.json({
    address: wallet.address,
    balance: wallet.balance,
    transactionCount: wallet.transactions.length,
    transactions: wallet.transactions
  });
});

// 创建交易
app.post('/api/transaction', (req, res) => {
  try {
    const { from, to, amount, fee, data } = req.body;
    
    if (!from || !to || !amount) {
      return res.status(400).json({ error: '缺少必需参数' });
    }
    
    const transaction = new Transaction(from, to, parseFloat(amount), fee || 0, data || {});
    blockchain.addTransaction(transaction);
    
    res.status(201).json(transaction);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// 获取待处理交易
app.get('/api/transactions/pending', (req, res) => {
  res.json({
    transactions: blockchain.pendingTransactions,
    count: blockchain.pendingTransactions.length
  });
});

// 挖矿
app.post('/api/mine', (req, res) => {
  try {
    const { minerAddress } = req.body;
    
    if (!minerAddress) {
      return res.status(400).json({ error: '缺少挖矿地址' });
    }
    
    if (blockchain.pendingTransactions.length === 0) {
      return res.status(400).json({ error: '没有待处理的交易' });
    }
    
    blockchain.minePendingTransactions(minerAddress)
      .then(block => {
        res.json({
          message: '挖矿成功',
          block,
          reward: blockchain.miningReward
        });
      })
      .catch(error => {
        res.status(400).json({ error: error.message });
      });
  } catch (error) {
    res.status(500).json({ error: '挖矿失败' });
  }
});

// 验证区块链
app.get('/api/blockchain/validate', (req, res) => {
  const isValid = blockchain.isChainValid();
  res.json({
    isValid,
    message: isValid ? '区块链有效' : '区块链无效'
  });
});

// 网络管理
app.post('/api/network/connect', (req, res) => {
  const { address } = req.body;
  blockchain.connectNode(address);
  res.json({ message: `已连接到节点 ${address}` });
});

app.post('/api/network/disconnect', (req, res) => {
  const { address } = req.body;
  blockchain.disconnectNode(address);
  res.json({ message: `已断开节点 ${address}` });
});

app.get('/api/network/peers', (req, res) => {
  res.json({
    peers: Array.from(blockchain.peers),
    count: blockchain.peers.size
  });
});

// 共识
app.post('/api/consensus/resolve', (req, res) => {
  blockchain.resolveConflicts()
    .then(replaced => {
      res.json({
        replaced,
        message: replaced ? '链已更新' : '当前链是最新的'
      });
    })
    .catch(error => {
      res.status(500).json({ error: error.message });
    });
});

// 错误处理
app.use((error, req, res, next) => {
  console.error('服务器错误:', error);
  res.status(500).json({ error: '内部服务器错误' });
});

app.use('*', (req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

// 启动服务器
const PORT = process.env.PORT || 3002;

server.listen(PORT, () => {
  console.log(`区块链模拟器运行在端口 ${PORT}`);
  console.log(`WebSocket服务器运行在 ws://localhost:${PORT}`);
  console.log('创世区块已创建');
  console.log(`已创建 ${blockchain.nodes.size} 个测试钱包`);
});

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('收到SIGTERM信号，正在关闭服务器...');
  server.close(() => {
    console.log('服务器已关闭');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('收到SIGINT信号，正在关闭服务器...');
  server.close(() => {
    console.log('服务器已关闭');
    process.exit(0);
  });
});

module.exports = { BlockchainSimulator, Block, Transaction, Wallet };
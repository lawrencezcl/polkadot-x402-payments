const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const { WebSocketServer } = require('ws');
const http = require('http');
const helmet = require('helmet');
const morgan = require('morgan');
const { RateLimiterMemory } = require('rate-limiter-flexible');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// 中间件
app.use(helmet());
app.use(cors());
app.use(bodyParser.json());
app.use(morgan('combined'));

// 限流器
const rateLimiter = new RateLimiterMemory({
  points: 100, // 100个请求
  duration: 60, // 每分钟
});

// X402支付模拟数据
const mockPaymentData = {
  transactions: [],
  wallets: new Map(),
  blocks: [],
  currentBlockHeight: 0
};

// 初始化测试数据
function initializeTestData() {
  // 创建测试钱包
  for (let i = 1; i <= 5; i++) {
    mockPaymentData.wallets.set(`wallet_${i}`, {
      id: `wallet_${i}`,
      balance: Math.random() * 10000 + 1000,
      address: `0x${Math.random().toString(16).substr(2, 40)}`,
      transactions: []
    });
  }

  // 创建初始区块
  createGenesisBlock();
}

// 创建创世区块
function createGenesisBlock() {
  const genesisBlock = {
    index: 0,
    timestamp: Date.now(),
    transactions: [],
    previousHash: '0',
    hash: '0',
    nonce: 0
  };
  genesisBlock.hash = calculateHash(genesisBlock);
  mockPaymentData.blocks.push(genesisBlock);
  mockPaymentData.currentBlockHeight = 0;
}

// 计算区块哈希
function calculateHash(block) {
  const blockString = block.index + block.timestamp + JSON.stringify(block.transactions) + block.previousHash + block.nonce;
  return require('crypto').createHash('sha256').update(blockString).digest('hex');
}

// 创建新区块
function createBlock(transactions) {
  const previousBlock = mockPaymentData.blocks[mockPaymentData.blocks.length - 1];
  const newBlock = {
    index: previousBlock.index + 1,
    timestamp: Date.now(),
    transactions: transactions,
    previousHash: previousBlock.hash,
    hash: '',
    nonce: 0
  };
  
  // 简单的工作量证明
  while (!newBlock.hash.startsWith('0000')) {
    newBlock.nonce++;
    newBlock.hash = calculateHash(newBlock);
  }
  
  mockPaymentData.blocks.push(newBlock);
  mockPaymentData.currentBlockHeight = newBlock.index;
  
  return newBlock;
}

// 限流中间件
const rateLimitMiddleware = async (req, res, next) => {
  try {
    await rateLimiter.consume(req.ip);
    next();
  } catch {
    res.status(429).json({ error: '请求过于频繁，请稍后再试' });
  }
};

// WebSocket连接处理
wss.on('connection', (ws) => {
  console.log('新的WebSocket连接已建立');
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      handleWebSocketMessage(ws, data);
    } catch (error) {
      ws.send(JSON.stringify({ error: '无效的消息格式' }));
    }
  });
  
  ws.on('close', () => {
    console.log('WebSocket连接已关闭');
  });
});

// 处理WebSocket消息
function handleWebSocketMessage(ws, data) {
  switch (data.type) {
    case 'subscribe':
      ws.send(JSON.stringify({ 
        type: 'subscribed', 
        message: '已订阅交易更新' 
      }));
      break;
    case 'get_balance':
      const wallet = mockPaymentData.wallets.get(data.walletId);
      ws.send(JSON.stringify({ 
        type: 'balance', 
        walletId: data.walletId, 
        balance: wallet ? wallet.balance : 0 
      }));
      break;
    default:
      ws.send(JSON.stringify({ error: '未知的消息类型' }));
  }
}

// API路由

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: Date.now(),
    blockHeight: mockPaymentData.currentBlockHeight,
    wallets: mockPaymentData.wallets.size,
    transactions: mockPaymentData.transactions.length
  });
});

// 获取所有钱包
app.get('/api/wallets', (req, res) => {
  const wallets = Array.from(mockPaymentData.wallets.values());
  res.json(wallets);
});

// 获取特定钱包
app.get('/api/wallets/:id', (req, res) => {
  const wallet = mockPaymentData.wallets.get(req.params.id);
  if (!wallet) {
    return res.status(404).json({ error: '钱包不存在' });
  }
  res.json(wallet);
});

// 创建新钱包
app.post('/api/wallets', rateLimitMiddleware, (req, res) => {
  const walletId = `wallet_${Date.now()}`;
  const newWallet = {
    id: walletId,
    balance: 1000, // 初始余额
    address: `0x${Math.random().toString(16).substr(2, 40)}`,
    transactions: []
  };
  
  mockPaymentData.wallets.set(walletId, newWallet);
  res.status(201).json(newWallet);
});

// 获取所有交易
app.get('/api/transactions', (req, res) => {
  const { limit = 50, offset = 0 } = req.query;
  const transactions = mockPaymentData.transactions
    .slice(parseInt(offset), parseInt(offset) + parseInt(limit));
  res.json({
    transactions,
    total: mockPaymentData.transactions.length,
    limit: parseInt(limit),
    offset: parseInt(offset)
  });
});

// 获取特定交易
app.get('/api/transactions/:id', (req, res) => {
  const transaction = mockPaymentData.transactions.find(tx => tx.id === req.params.id);
  if (!transaction) {
    return res.status(404).json({ error: '交易不存在' });
  }
  res.json(transaction);
});

// 创建X402支付交易
app.post('/api/transactions', rateLimitMiddleware, async (req, res) => {
  try {
    const { from, to, amount, fee, metadata } = req.body;
    
    // 验证输入
    if (!from || !to || !amount) {
      return res.status(400).json({ error: '缺少必需参数' });
    }
    
    const fromWallet = mockPaymentData.wallets.get(from);
    const toWallet = mockPaymentData.wallets.get(to);
    
    if (!fromWallet || !toWallet) {
      return res.status(404).json({ error: '钱包不存在' });
    }
    
    if (fromWallet.balance < amount + (fee || 0)) {
      return res.status(400).json({ error: '余额不足' });
    }
    
    // 创建交易
    const transaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      from,
      to,
      amount: parseFloat(amount),
      fee: fee || 0,
      metadata: metadata || {},
      timestamp: Date.now(),
      status: 'pending',
      blockHeight: null
    };
    
    // 更新钱包余额
    fromWallet.balance -= (amount + (fee || 0));
    toWallet.balance += amount;
    
    // 添加到钱包交易历史
    fromWallet.transactions.push(transaction.id);
    toWallet.transactions.push(transaction.id);
    
    // 添加到交易池
    mockPaymentData.transactions.push(transaction);
    
    // 模拟挖矿（每5个交易创建一个新区块）
    if (mockPaymentData.transactions.filter(tx => tx.status === 'pending').length >= 5) {
      const pendingTransactions = mockPaymentData.transactions.filter(tx => tx.status === 'pending');
      const newBlock = createBlock(pendingTransactions);
      
      // 更新交易状态
      pendingTransactions.forEach(tx => {
        tx.status = 'confirmed';
        tx.blockHeight = newBlock.index;
      });
      
      // 广播新区块
      broadcastToClients({
        type: 'new_block',
        block: newBlock
      });
    }
    
    // 广播新交易
    broadcastToClients({
      type: 'new_transaction',
      transaction
    });
    
    res.status(201).json(transaction);
    
  } catch (error) {
    console.error('创建交易失败:', error);
    res.status(500).json({ error: '创建交易失败' });
  }
});

// 获取区块链信息
app.get('/api/blockchain', (req, res) => {
  const { limit = 10, offset = 0 } = req.query;
  const blocks = mockPaymentData.blocks
    .slice(parseInt(offset), parseInt(offset) + parseInt(limit));
  res.json({
    blocks,
    total: mockPaymentData.blocks.length,
    currentHeight: mockPaymentData.currentBlockHeight,
    limit: parseInt(limit),
    offset: parseInt(offset)
  });
});

// 获取特定区块
app.get('/api/blockchain/:height', (req, res) => {
  const block = mockPaymentData.blocks.find(b => b.index === parseInt(req.params.height));
  if (!block) {
    return res.status(404).json({ error: '区块不存在' });
  }
  res.json(block);
});

// 模拟X402支付流程
app.post('/api/x402/pay', rateLimitMiddleware, async (req, res) => {
  try {
    const { merchantId, amount, currency, description, returnUrl } = req.body;
    
    // 创建支付请求
    const paymentRequest = {
      id: `pay_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      merchantId,
      amount: parseFloat(amount),
      currency: currency || 'USD',
      description: description || 'X402支付',
      status: 'pending',
      createdAt: Date.now(),
      returnUrl: returnUrl || 'http://localhost:3000/payment/success'
    };
    
    // 模拟支付处理
    setTimeout(() => {
      paymentRequest.status = 'processing';
      broadcastToClients({
        type: 'payment_update',
        payment: paymentRequest
      });
    }, 1000);
    
    setTimeout(() => {
      paymentRequest.status = 'completed';
      paymentRequest.completedAt = Date.now();
      broadcastToClients({
        type: 'payment_completed',
        payment: paymentRequest
      });
    }, 3000);
    
    res.status(201).json(paymentRequest);
    
  } catch (error) {
    console.error('X402支付失败:', error);
    res.status(500).json({ error: 'X402支付失败' });
  }
});

// 获取支付状态
app.get('/api/x402/payment/:id', (req, res) => {
  // 这里应该查询数据库，这里只是模拟
  res.json({
    id: req.params.id,
    status: 'completed',
    amount: 100,
    currency: 'USD'
  });
});

// 广播消息到所有WebSocket客户端
function broadcastToClients(message) {
  const messageStr = JSON.stringify(message);
  wss.clients.forEach(client => {
    if (client.readyState === 1) { // WebSocket.OPEN
      client.send(messageStr);
    }
  });
}

// 错误处理中间件
app.use((error, req, res, next) => {
  console.error('服务器错误:', error);
  res.status(500).json({ error: '内部服务器错误' });
});

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

// 启动服务器
const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`X402本地开发服务器运行在端口 ${PORT}`);
  console.log(`WebSocket服务器运行在 ws://localhost:${PORT}`);
  console.log('初始化测试数据...');
  initializeTestData();
  console.log('测试数据初始化完成');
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

module.exports = app;
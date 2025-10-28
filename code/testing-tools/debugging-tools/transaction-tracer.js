const WebSocket = require('ws');
const chalk = require('chalk');
const Table = require('cli-table3');
const moment = require('moment');
const axios = require('axios');

class TransactionTracer {
  constructor(serverUrl = 'http://localhost:3001', wsUrl = 'ws://localhost:3001') {
    this.serverUrl = serverUrl;
    this.wsUrl = wsUrl;
    this.websocket = null;
    this.trackedTransactions = new Map();
    this.transactionGraph = new Map();
    this.eventHistory = [];
  }

  // 跟踪特定交易
  async trackTransaction(transactionId) {
    console.log(chalk.blue(`开始跟踪交易: ${transactionId}`));
    
    try {
      // 获取初始交易信息
      const initialTx = await this.getTransaction(transactionId);
      if (!initialTx) {
        console.log(chalk.red(`交易 ${transactionId} 不存在`));
        return;
      }
      
      // 初始化跟踪
      this.trackedTransactions.set(transactionId, {
        ...initialTx,
        timeline: [{
          time: Date.now(),
          status: initialTx.status,
          event: '初始状态'
        }],
        dependencies: new Set(),
        dependents: new Set()
      });
      
      // 查找相关交易
      await this.findRelatedTransactions(transactionId);
      
      // 连接到WebSocket实时跟踪
      await this.connectWebSocket();
      
      // 开始监控
      this.startMonitoring();
      
    } catch (error) {
      console.error(chalk.red(`跟踪交易失败: ${error.message}`));
    }
  }

  // 获取交易信息
  async getTransaction(transactionId) {
    try {
      const response = await axios.get(`${this.serverUrl}/api/transactions/${transactionId}`);
      return response.data;
    } catch (error) {
      if (error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  }

  // 查找相关交易
  async findRelatedTransactions(transactionId) {
    const tx = this.trackedTransactions.get(transactionId);
    if (!tx) return;
    
    // 查找发送方的其他交易
    const senderTxs = await this.getTransactionsByAddress(tx.from);
    senderTxs.forEach(relatedTx => {
      if (relatedTx.id !== transactionId) {
        tx.dependencies.add(relatedTx.id);
        this.addToGraph(relatedTx.id, transactionId, 'depends_on');
      }
    });
    
    // 查找接收方的其他交易
    const receiverTxs = await this.getTransactionsByAddress(tx.to);
    receiverTxs.forEach(relatedTx => {
      if (relatedTx.id !== transactionId) {
        tx.dependents.add(relatedTx.id);
        this.addToGraph(transactionId, relatedTx.id, 'related_to');
      }
    });
  }

  // 根据地址获取交易
  async getTransactionsByAddress(address) {
    try {
      // 这里应该实现根据地址查询交易的API
      // 目前使用模拟数据
      const response = await axios.get(`${this.serverUrl}/api/transactions?limit=100`);
      return response.data.transactions.filter(tx => 
        tx.from === address || tx.to === address
      );
    } catch (error) {
      console.warn(chalk.yellow(`获取地址 ${address} 的交易失败: ${error.message}`));
      return [];
    }
  }

  // 添加到交易图
  addToGraph(fromTx, toTx, relationship) {
    if (!this.transactionGraph.has(fromTx)) {
      this.transactionGraph.set(fromTx, new Map());
    }
    this.transactionGraph.get(fromTx).set(toTx, relationship);
  }

  // 连接到WebSocket
  async connectWebSocket() {
    return new Promise((resolve, reject) => {
      console.log(chalk.blue('连接到WebSocket...'));
      
      this.websocket = new WebSocket(this.wsUrl);
      
      this.websocket.on('open', () => {
        console.log(chalk.green('WebSocket连接成功'));
        this.websocket.send(JSON.stringify({ type: 'subscribe' }));
        resolve();
      });
      
      this.websocket.on('message', (data) => {
        try {
          const message = JSON.parse(data);
          this.handleWebSocketMessage(message);
        } catch (error) {
          console.error(chalk.red('WebSocket消息解析错误:'), error);
        }
      });
      
      this.websocket.on('error', (error) => {
        console.error(chalk.red('WebSocket错误:'), error);
      });
      
      this.websocket.on('close', () => {
        console.log(chalk.yellow('WebSocket连接关闭'));
      });
      
      setTimeout(() => {
        if (!this.websocket?.readyState === WebSocket.OPEN) {
          reject(new Error('WebSocket连接超时'));
        }
      }, 5000);
    });
  }

  // 处理WebSocket消息
  handleWebSocketMessage(message) {
    if (message.type === 'new_transaction') {
      this.onNewTransaction(message.transaction);
    } else if (message.type === 'new_block') {
      this.onNewBlock(message.block);
    }
  }

  // 处理新交易
  onNewTransaction(transaction) {
    const trackedTx = this.trackedTransactions.get(transaction.id);
    
    if (trackedTx) {
      // 更新已跟踪的交易
      this.updateTransactionStatus(transaction.id, transaction.status, '状态更新');
      
      // 检查是否有依赖关系
      this.checkDependencies(transaction.id);
    } else {
      // 检查是否与已跟踪的交易相关
      this.checkRelatedTransactions(transaction);
    }
  }

  // 处理新区块
  onNewBlock(block) {
    console.log(chalk.cyan(`\n⛓️ 新区块: ${block.index}`));
    console.log(chalk.gray(`  交易数: ${block.transactions.length}`));
    
    // 检查区块中的交易
    block.transactions.forEach(tx => {
      if (this.trackedTransactions.has(tx.id)) {
        this.updateTransactionStatus(tx.id, 'confirmed', `在区块 ${block.index} 中确认`);
      }
    });
  }

  // 更新交易状态
  updateTransactionStatus(transactionId, status, event) {
    const tx = this.trackedTransactions.get(transactionId);
    if (!tx) return;
    
    const lastStatus = tx.timeline[tx.timeline.length - 1];
    
    if (lastStatus.status !== status) {
      tx.timeline.push({
        time: Date.now(),
        status,
        event,
        blockHeight: tx.blockHeight
      });
      
      console.log(chalk.green(`\n📝 交易 ${transactionId} 状态更新`));
      console.log(chalk.gray(`  新状态: ${status}`));
      console.log(chalk.gray(`  事件: ${event}`));
      console.log(chalk.gray(`  时间: ${moment().format('HH:mm:ss')}`));
    }
  }

  // 检查依赖关系
  checkDependencies(transactionId) {
    const tx = this.trackedTransactions.get(transactionId);
    if (!tx) return;
    
    tx.dependencies.forEach(depId => {
      const depTx = this.trackedTransactions.get(depId);
      if (depTx && depTx.status === 'confirmed') {
        console.log(chalk.cyan(`\n🔗 依赖满足: ${transactionId} 依赖于 ${depId}`));
      }
    });
  }

  // 检查相关交易
  checkRelatedTransactions(transaction) {
    this.trackedTransactions.forEach((trackedTx, trackedId) => {
      if (transaction.from === trackedTx.from || transaction.to === trackedTx.to) {
        console.log(chalk.yellow(`\n🔍 发现相关交易: ${transaction.id} 与 ${trackedId}`));
        
        // 添加到跟踪列表
        this.trackedTransactions.set(transaction.id, {
          ...transaction,
          timeline: [{
            time: Date.now(),
            status: transaction.status,
            event: '发现相关交易'
          }],
          dependencies: new Set(),
          dependents: new Set()
        });
      }
    });
  }

  // 开始监控
  startMonitoring() {
    console.log(chalk.green('\n✅ 开始实时监控...'));
    console.log(chalk.gray('按 Ctrl+C 停止监控\n'));
    
    // 显示交易图
    this.displayTransactionGraph();
    
    // 定期显示状态
    const statusTimer = setInterval(() => {
      this.displayTransactionStatus();
    }, 30000);
    
    // 处理中断信号
    process.on('SIGINT', () => {
      console.log(chalk.yellow('\n停止监控...'));
      clearInterval(statusTimer);
      this.cleanup();
      process.exit(0);
    });
  }

  // 显示交易图
  displayTransactionGraph() {
    console.log(chalk.bold.blue('\n📊 交易依赖图'));
    
    if (this.transactionGraph.size === 0) {
      console.log(chalk.gray('暂无交易依赖关系'));
      return;
    }
    
    const table = new Table({
      head: ['交易ID', '依赖关系', '相关交易'],
      colWidths: [20, 15, 20]
    });
    
    this.transactionGraph.forEach((relations, txId) => {
      relations.forEach((relationship, relatedTx) => {
        table.push([txId, relationship, relatedTx]);
      });
    });
    
    console.log(table.toString());
  }

  // 显示交易状态
  displayTransactionStatus() {
    console.log(chalk.bold.blue('\n📈 交易状态概览'));
    
    if (this.trackedTransactions.size === 0) {
      console.log(chalk.gray('暂无跟踪的交易'));
      return;
    }
    
    const table = new Table({
      head: ['交易ID', '当前状态', '时间线事件', '最后更新'],
      colWidths: [25, 15, 20, 20]
    });
    
    this.trackedTransactions.forEach((tx, txId) => {
      const status = tx.timeline[tx.timeline.length - 1]?.status || 'unknown';
      const eventCount = tx.timeline.length;
      const lastUpdate = moment(tx.timeline[tx.timeline.length - 1]?.time).format('HH:mm:ss');
      
      table.push([txId, status, eventCount, lastUpdate]);
    });
    
    console.log(table.toString());
  }

  // 跟踪多个交易
  async trackMultipleTransactions(transactionIds) {
    console.log(chalk.blue(`开始跟踪 ${transactionIds.length} 个交易`));
    
    for (const txId of transactionIds) {
      await this.trackTransaction(txId);
      await this.sleep(1000); // 避免请求过于频繁
    }
    
    console.log(chalk.green('所有交易跟踪已启动'));
    this.startMonitoring();
  }

  // 跟踪交易流
  async trackTransactionFlow(startTransactionId, maxDepth = 3) {
    console.log(chalk.blue(`开始跟踪交易流，起始交易: ${startTransactionId}`));
    
    const visited = new Set();
    const queue = [{ id: startTransactionId, depth: 0 }];
    
    while (queue.length > 0) {
      const { id, depth } = queue.shift();
      
      if (visited.has(id) || depth > maxDepth) {
        continue;
      }
      
      visited.add(id);
      
      // 获取交易信息
      const tx = await this.getTransaction(id);
      if (tx) {
        this.trackedTransactions.set(id, {
          ...tx,
          timeline: [{
            time: Date.now(),
            status: tx.status,
            event: `交易流跟踪 (深度 ${depth})`
          }],
          dependencies: new Set(),
          dependents: new Set()
        });
        
        // 查找相关交易
        const relatedTxs = await this.getTransactionsByAddress(tx.from);
        relatedTxs.forEach(relatedTx => {
          if (!visited.has(relatedTx.id)) {
            queue.push({ id: relatedTx.id, depth: depth + 1 });
          }
        });
      }
      
      await this.sleep(500);
    }
    
    console.log(chalk.green(`交易流跟踪完成，发现 ${visited.size} 个相关交易`));
    this.startMonitoring();
  }

  // 生成交易报告
  generateTransactionReport(transactionId) {
    const tx = this.trackedTransactions.get(transactionId);
    if (!tx) {
      console.log(chalk.red(`交易 ${transactionId} 未找到`));
      return;
    }
    
    console.log(chalk.bold.blue(`\n📋 交易报告: ${transactionId}`));
    
    // 基本信息
    console.log(chalk.cyan('\n基本信息:'));
    console.log(chalk.gray(`  发送方: ${tx.from}`));
    console.log(chalk.gray(`  接收方: ${tx.to}`));
    console.log(chalk.gray(`  金额: ${tx.amount}`));
    console.log(chalk.gray(`  手续费: ${tx.fee}`));
    
    // 时间线
    console.log(chalk.cyan('\n时间线:'));
    tx.timeline.forEach((event, index) => {
      const time = moment(event.time).format('YYYY-MM-DD HH:mm:ss');
      console.log(chalk.gray(`  ${index + 1}. [${time}] ${event.status} - ${event.event}`));
    });
    
    // 依赖关系
    if (tx.dependencies.size > 0) {
      console.log(chalk.cyan('\n依赖关系:'));
      tx.dependencies.forEach(depId => {
        console.log(chalk.gray(`  依赖于: ${depId}`));
      });
    }
    
    if (tx.dependents.size > 0) {
      console.log(chalk.cyan('\n相关交易:'));
      tx.dependents.forEach(depId => {
        console.log(chalk.gray(`  相关交易: ${depId}`));
      });
    }
  }

  // 清理资源
  cleanup() {
    if (this.websocket) {
      this.websocket.close();
    }
    
    console.log(chalk.green('交易跟踪器已清理'));
  }

  // 工具函数
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// 主函数
async function main() {
  const tracer = new TransactionTracer();
  const args = process.argv.slice(2);
  const command = args[0];
  
  console.log(chalk.bold.blue('\n=== X402交易跟踪器 ===\n'));
  
  switch (command) {
    case 'track':
      const transactionId = args[1];
      if (!transactionId) {
        console.log(chalk.red('请提供交易ID'));
        process.exit(1);
      }
      await tracer.trackTransaction(transactionId);
      break;
      
    case 'multiple':
      const transactionIds = args.slice(1);
      if (transactionIds.length === 0) {
        console.log(chalk.red('请提供交易ID列表'));
        process.exit(1);
      }
      await tracer.trackMultipleTransactions(transactionIds);
      break;
      
    case 'flow':
      const startTxId = args[1];
      const maxDepth = parseInt(args[2]) || 3;
      if (!startTxId) {
        console.log(chalk.red('请提供起始交易ID'));
        process.exit(1);
      }
      await tracer.trackTransactionFlow(startTxId, maxDepth);
      break;
      
    case 'report':
      const reportTxId = args[1];
      if (!reportTxId) {
        console.log(chalk.red('请提供交易ID'));
        process.exit(1);
      }
      tracer.generateTransactionReport(reportTxId);
      break;
      
    default:
      console.log(chalk.yellow('使用方法:'));
      console.log(chalk.gray('  node transaction-tracer.js track <id>        - 跟踪单个交易'));
      console.log(chalk.gray('  node transaction-tracer.js multiple <id1> <id2> - 跟踪多个交易'));
      console.log(chalk.gray('  node transaction-tracer.js flow <id> [depth]   - 跟踪交易流'));
      console.log(chalk.gray('  node transaction-tracer.js report <id>        - 生成交易报告'));
      process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { TransactionTracer };
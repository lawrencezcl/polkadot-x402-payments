const WebSocket = require('ws');
const chalk = require('chalk');
const Table = require('cli-table3');
const moment = require('moment');
const winston = require('winston');
const fs = require('fs');
const path = require('path');

// 配置日志记录器
const logger = winston.createLogger({
  level: 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/debug.log' }),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

class DebugAssistant {
  constructor(serverUrl = 'http://localhost:3001', wsUrl = 'ws://localhost:3001') {
    this.serverUrl = serverUrl;
    this.wsUrl = wsUrl;
    this.websocket = null;
    this.isConnected = false;
    this.trackedTransactions = new Map();
    this.eventHistory = [];
    this.metrics = {
      startTime: Date.now(),
      totalEvents: 0,
      errorEvents: 0,
      transactionEvents: 0,
      blockEvents: 0,
      paymentEvents: 0
    };
    
    // 创建日志目录
    this.ensureLogDirectory();
  }

  ensureLogDirectory() {
    const logDir = 'logs';
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir);
    }
  }

  // 连接到WebSocket
  async connectWebSocket() {
    return new Promise((resolve, reject) => {
      console.log(chalk.blue('连接到WebSocket...'));
      
      this.websocket = new WebSocket(this.wsUrl);
      
      this.websocket.on('open', () => {
        console.log(chalk.green('WebSocket连接成功'));
        this.isConnected = true;
        
        // 订阅所有事件
        this.websocket.send(JSON.stringify({ type: 'subscribe' }));
        
        resolve();
      });
      
      this.websocket.on('message', (data) => {
        try {
          const message = JSON.parse(data);
          this.handleWebSocketMessage(message);
        } catch (error) {
          logger.error('WebSocket消息解析错误', { error: error.message, data });
        }
      });
      
      this.websocket.on('error', (error) => {
        console.error(chalk.red('WebSocket错误:'), error);
        this.isConnected = false;
        reject(error);
      });
      
      this.websocket.on('close', () => {
        console.log(chalk.yellow('WebSocket连接关闭'));
        this.isConnected = false;
      });
      
      // 超时处理
      setTimeout(() => {
        if (!this.isConnected) {
          reject(new Error('WebSocket连接超时'));
        }
      }, 5000);
    });
  }

  // 处理WebSocket消息
  handleWebSocketMessage(message) {
    this.metrics.totalEvents++;
    
    const event = {
      ...message,
      timestamp: Date.now(),
      formattedTime: moment().format('YYYY-MM-DD HH:mm:ss')
    };
    
    this.eventHistory.push(event);
    
    // 根据消息类型更新指标
    switch (message.type) {
      case 'new_transaction':
        this.metrics.transactionEvents++;
        this.trackTransaction(message.transaction);
        logger.info('新交易', message.transaction);
        break;
      case 'new_block':
        this.metrics.blockEvents++;
        logger.info('新区块', { blockIndex: message.block.index });
        break;
      case 'payment_update':
      case 'payment_completed':
        this.metrics.paymentEvents++;
        logger.info('支付状态更新', message.payment);
        break;
      case 'error':
        this.metrics.errorEvents++;
        logger.error('WebSocket错误', message);
        break;
    }
    
    this.displayEvent(event);
  }

  // 跟踪交易
  trackTransaction(transaction) {
    this.trackedTransactions.set(transaction.id, {
      ...transaction,
      trackedAt: Date.now(),
      status: 'pending'
    });
    
    console.log(chalk.cyan(`\n🔍 跟踪交易: ${transaction.id}`));
    console.log(chalk.gray(`  从: ${transaction.from}`));
    console.log(chalk.gray(`  到: ${transaction.to}`));
    console.log(chalk.gray(`  金额: ${transaction.amount}`));
    console.log(chalk.gray(`  状态: ${transaction.status}`));
  }

  // 显示事件
  displayEvent(event) {
    const colorMap = {
      new_transaction: chalk.green,
      new_block: chalk.blue,
      payment_update: chalk.yellow,
      payment_completed: chalk.magenta,
      error: chalk.red
    };
    
    const color = colorMap[event.type] || chalk.white;
    const iconMap = {
      new_transaction: '💸',
      new_block: '⛓️',
      payment_update: '💳',
      payment_completed: '✅',
      error: '❌'
    };
    
    const icon = iconMap[event.type] || '📄';
    
    console.log(color(`\n${icon} [${event.formattedTime}] ${event.type.toUpperCase()}`));
    
    if (event.transaction) {
      console.log(chalk.gray(`  交易ID: ${event.transaction.id}`));
      console.log(chalk.gray(`  金额: ${event.transaction.amount}`));
      console.log(chalk.gray(`  状态: ${event.transaction.status}`));
    }
    
    if (event.block) {
      console.log(chalk.gray(`  区块高度: ${event.block.index}`));
      console.log(chalk.gray(`  交易数: ${event.block.transactions.length}`));
    }
    
    if (event.payment) {
      console.log(chalk.gray(`  支付ID: ${event.payment.id}`));
      console.log(chalk.gray(`  金额: ${event.payment.amount}`));
      console.log(chalk.gray(`  状态: ${event.payment.status}`));
    }
  }

  // 获取交易详情
  async getTransactionDetails(transactionId) {
    try {
      const axios = require('axios');
      const response = await axios.get(`${this.serverUrl}/api/transactions/${transactionId}`);
      
      console.log(chalk.cyan(`\n📋 交易详情: ${transactionId}`));
      console.log(chalk.gray(`  状态: ${response.data.status}`));
      console.log(chalk.gray(`  发送方: ${response.data.from}`));
      console.log(chalk.gray(`  接收方: ${response.data.to}`));
      console.log(chalk.gray(`  金额: ${response.data.amount}`));
      console.log(chalk.gray(`  手续费: ${response.data.fee}`));
      console.log(chalk.gray(`  时间戳: ${moment(response.data.timestamp).format('YYYY-MM-DD HH:mm:ss')}`));
      
      if (response.data.blockHeight !== null) {
        console.log(chalk.gray(`  区块高度: ${response.data.blockHeight}`));
      }
      
      return response.data;
    } catch (error) {
      console.error(chalk.red(`获取交易详情失败: ${error.message}`));
      return null;
    }
  }

  // 获取钱包详情
  async getWalletDetails(walletId) {
    try {
      const axios = require('axios');
      const response = await axios.get(`${this.serverUrl}/api/wallets/${walletId}`);
      
      console.log(chalk.cyan(`\n👛 钱包详情: ${walletId}`));
      console.log(chalk.gray(`  余额: ${response.data.balance}`));
      console.log(chalk.gray(`  地址: ${response.data.address}`));
      console.log(chalk.gray(`  交易数: ${response.data.transactions.length}`));
      
      return response.data;
    } catch (error) {
      console.error(chalk.red(`获取钱包详情失败: ${error.message}`));
      return null;
    }
  }

  // 获取区块详情
  async getBlockDetails(blockHeight) {
    try {
      const axios = require('axios');
      const response = await axios.get(`${this.serverUrl}/api/blockchain/${blockHeight}`);
      
      console.log(chalk.cyan(`\n⛓️ 区块详情: ${blockHeight}`));
      console.log(chalk.gray(`  哈希: ${response.data.hash}`));
      console.log(chalk.gray(`  前一个哈希: ${response.data.previousHash}`));
      console.log(chalk.gray(`  交易数: ${response.data.transactions.length}`));
      console.log(chalk.gray(`  时间戳: ${moment(response.data.timestamp).format('YYYY-MM-DD HH:mm:ss')}`));
      console.log(chalk.gray(`  Nonce: ${response.data.nonce}`));
      
      if (response.data.transactions.length > 0) {
        console.log(chalk.gray(`  交易列表:`));
        response.data.transactions.forEach((tx, index) => {
          console.log(chalk.gray(`    ${index + 1}. ${tx.id} (${tx.amount})`));
        });
      }
      
      return response.data;
    } catch (error) {
      console.error(chalk.red(`获取区块详情失败: ${error.message}`));
      return null;
    }
  }

  // 监控交易状态
  async monitorTransaction(transactionId, interval = 2000, maxChecks = 30) {
    console.log(chalk.yellow(`\n🔄 开始监控交易: ${transactionId}`));
    console.log(chalk.gray(`  检查间隔: ${interval}ms, 最大检查次数: ${maxChecks}`));
    
    let checks = 0;
    const monitor = setInterval(async () => {
      checks++;
      
      const transaction = await this.getTransactionDetails(transactionId);
      
      if (transaction) {
        if (transaction.status === 'confirmed') {
          console.log(chalk.green(`✅ 交易已确认！`));
          clearInterval(monitor);
          return;
        } else if (transaction.status === 'failed') {
          console.log(chalk.red(`❌ 交易失败！`));
          clearInterval(monitor);
          return;
        }
      }
      
      if (checks >= maxChecks) {
        console.log(chalk.yellow(`⏰ 监控超时`));
        clearInterval(monitor);
      }
    }, interval);
  }

  // 显示实时统计
  displayRealTimeStats() {
    const uptime = Date.now() - this.metrics.startTime;
    const uptimeMinutes = Math.floor(uptime / 60000);
    
    console.log(chalk.bold.blue('\n📊 实时统计'));
    
    const table = new Table({
      head: ['指标', '值'],
      colWidths: [20, 20]
    });
    
    table.push(
      ['运行时间', `${uptimeMinutes} 分钟`],
      ['总事件数', this.metrics.totalEvents],
      ['交易事件', this.metrics.transactionEvents],
      ['区块事件', this.metrics.blockEvents],
      ['支付事件', this.metrics.paymentEvents],
      ['错误事件', this.metrics.errorEvents],
      ['跟踪的交易', this.trackedTransactions.size]
    );
    
    console.log(table.toString());
  }

  // 导出事件历史
  exportEventHistory(filename = null) {
    if (!filename) {
      filename = `event-history-${moment().format('YYYY-MM-DD-HH-mm-ss')}.json`;
    }
    
    const exportData = {
      metadata: {
        exportTime: moment().toISOString(),
        serverUrl: this.serverUrl,
        totalEvents: this.eventHistory.length
      },
      metrics: this.metrics,
      events: this.eventHistory,
      trackedTransactions: Array.from(this.trackedTransactions.entries())
    };
    
    fs.writeFileSync(filename, JSON.stringify(exportData, null, 2));
    console.log(chalk.green(`事件历史已导出到: ${filename}`));
  }

  // 搜索事件
  searchEvents(criteria) {
    const { type, startTime, endTime, transactionId } = criteria;
    
    return this.eventHistory.filter(event => {
      if (type && event.type !== type) return false;
      if (startTime && event.timestamp < startTime) return false;
      if (endTime && event.timestamp > endTime) return false;
      if (transactionId && event.transaction && event.transaction.id !== transactionId) return false;
      return true;
    });
  }

  // 分析性能
  analyzePerformance() {
    console.log(chalk.bold.blue('\n📈 性能分析'));
    
    if (this.eventHistory.length === 0) {
      console.log(chalk.gray('暂无事件数据'));
      return;
    }
    
    const responseTimes = this.eventHistory
      .filter(event => event.responseTime)
      .map(event => event.responseTime);
    
    if (responseTimes.length > 0) {
      const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
      const minResponseTime = Math.min(...responseTimes);
      const maxResponseTime = Math.max(...responseTimes);
      
      console.log(chalk.cyan('响应时间统计:'));
      console.log(chalk.gray(`  平均: ${avgResponseTime.toFixed(2)}ms`));
      console.log(chalk.gray(`  最小: ${minResponseTime.toFixed(2)}ms`));
      console.log(chalk.gray(`  最大: ${maxResponseTime.toFixed(2)}ms`));
    }
    
    // 事件类型分布
    const eventTypes = {};
    this.eventHistory.forEach(event => {
      eventTypes[event.type] = (eventTypes[event.type] || 0) + 1;
    });
    
    console.log(chalk.cyan('\n事件类型分布:'));
    Object.entries(eventTypes).forEach(([type, count]) => {
      const percentage = (count / this.eventHistory.length * 100).toFixed(2);
      console.log(chalk.gray(`  ${type}: ${count} (${percentage}%)`));
    });
  }

  // 错误分析
  analyzeErrors() {
    const errors = this.eventHistory.filter(event => event.type === 'error');
    
    if (errors.length === 0) {
      console.log(chalk.green('\n✅ 未发现错误事件'));
      return;
    }
    
    console.log(chalk.red(`\n❌ 发现 ${errors.length} 个错误事件`));
    
    const errorTypes = {};
    errors.forEach(error => {
      const errorType = error.error || 'Unknown';
      errorTypes[errorType] = (errorTypes[errorType] || 0) + 1;
    });
    
    console.log(chalk.red('错误类型分布:'));
    Object.entries(errorTypes).forEach(([error, count]) => {
      console.log(chalk.red(`  ${error}: ${count}`));
    });
  }

  // 开始调试会话
  async startDebugSession(duration = 300000) { // 5分钟默认
    console.log(chalk.bold.blue('\n🔧 开始调试会话'));
    console.log(chalk.gray(`持续时间: ${duration / 1000} 秒`));
    
    try {
      await this.connectWebSocket();
      
      // 显示实时统计的定时器
      const statsTimer = setInterval(() => {
        this.displayRealTimeStats();
      }, 30000); // 每30秒显示一次
      
      // 结束会话
      setTimeout(() => {
        console.log(chalk.yellow('\n调试会话结束'));
        clearInterval(statsTimer);
        this.cleanup();
      }, duration);
      
    } catch (error) {
      console.error(chalk.red(`调试会话失败: ${error.message}`));
    }
  }

  // 清理资源
  cleanup() {
    if (this.websocket) {
      this.websocket.close();
    }
    
    this.displayRealTimeStats();
    this.analyzePerformance();
    this.analyzeErrors();
    this.exportEventHistory();
    
    console.log(chalk.green('调试会话已清理'));
  }

  // 交互式命令处理
  startInteractiveMode() {
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    console.log(chalk.bold.blue('\n🛠️  交互式调试模式'));
    console.log(chalk.gray('输入命令 (help 查看帮助)'));
    
    const commands = {
      help: () => {
        console.log(chalk.cyan('\n可用命令:'));
        console.log(chalk.gray('  stats          - 显示实时统计'));
        console.log(chalk.gray('  tx <id>        - 查看交易详情'));
        console.log(chalk.gray('  wallet <id>    - 查看钱包详情'));
        console.log(chalk.gray('  block <height> - 查看区块详情'));
        console.log(chalk.gray('  monitor <id>   - 监控交易状态'));
        console.log(chalk.gray('  search <type>  - 搜索事件'));
        console.log(chalk.gray('  export         - 导出事件历史'));
        console.log(chalk.gray('  analyze        - 分析性能'));
        console.log(chalk.gray('  errors         - 分析错误'));
        console.log(chalk.gray('  quit           - 退出'));
      },
      
      stats: () => this.displayRealTimeStats(),
      
      tx: async (id) => {
        if (!id) {
          console.log(chalk.red('请提供交易ID'));
          return;
        }
        await this.getTransactionDetails(id);
      },
      
      wallet: async (id) => {
        if (!id) {
          console.log(chalk.red('请提供钱包ID'));
          return;
        }
        await this.getWalletDetails(id);
      },
      
      block: async (height) => {
        if (!height) {
          console.log(chalk.red('请提供区块高度'));
          return;
        }
        await this.getBlockDetails(parseInt(height));
      },
      
      monitor: async (id) => {
        if (!id) {
          console.log(chalk.red('请提供交易ID'));
          return;
        }
        await this.monitorTransaction(id);
      },
      
      search: (type) => {
        if (!type) {
          console.log(chalk.red('请提供事件类型'));
          return;
        }
        const results = this.searchEvents({ type });
        console.log(chalk.cyan(`找到 ${results.length} 个 ${type} 事件`));
        results.forEach(event => {
          console.log(chalk.gray(`  ${event.formattedTime}: ${event.type}`));
        });
      },
      
      export: () => this.exportEventHistory(),
      
      analyze: () => this.analyzePerformance(),
      
      errors: () => this.analyzeErrors(),
      
      quit: () => {
        console.log(chalk.yellow('退出调试模式'));
        this.cleanup();
        rl.close();
        process.exit(0);
      }
    };
    
    rl.on('line', async (input) => {
      const [command, ...args] = input.trim().split(' ');
      
      if (command && commands[command]) {
        try {
          await commands[command](...args);
        } catch (error) {
          console.error(chalk.red(`命令执行失败: ${error.message}`));
        }
      } else if (command) {
        console.log(chalk.red(`未知命令: ${command}`));
        console.log(chalk.gray('输入 "help" 查看可用命令'));
      }
      
      rl.prompt();
    });
    
    rl.prompt();
  }
}

// 主函数
async function main() {
  const assistant = new DebugAssistant();
  
  console.log(chalk.bold.blue('\n=== X402调试助手 ===\n'));
  
  const args = process.argv.slice(2);
  const command = args[0];
  
  switch (command) {
    case 'interactive':
      await assistant.startDebugSession();
      assistant.startInteractiveMode();
      break;
      
    case 'monitor':
      const transactionId = args[1];
      if (!transactionId) {
        console.log(chalk.red('请提供交易ID'));
        process.exit(1);
      }
      await assistant.startDebugSession();
      await assistant.monitorTransaction(transactionId);
      break;
      
    case 'stats':
      await assistant.startDebugSession(60000); // 1分钟
      break;
      
    default:
      console.log(chalk.yellow('使用方法:'));
      console.log(chalk.gray('  node debug-assistant.js interactive  - 交互式调试模式'));
      console.log(chalk.gray('  node debug-assistant.js monitor <id> - 监控特定交易'));
      console.log(chalk.gray('  node debug-assistant.js stats        - 显示实时统计'));
      process.exit(1);
  }
}

// 如果直接运行此文件
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { DebugAssistant };
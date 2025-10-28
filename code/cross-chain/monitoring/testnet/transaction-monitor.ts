/**
 * 跨链交易状态监控器 - 实时监控交易状态变化
 */

import { EventEmitter } from 'events';
import { ApiPromise, WsProvider } from '@polkadot/api';
import { ethers } from 'ethers';
import {
  TransactionStatus,
  TransactionState,
  ChainConfig,
  ChainStats,
  MonitoringMetrics
} from './types.js';

export class TransactionMonitor extends EventEmitter {
  private chains: Map<string, ChainMonitor> = new Map();
  private activeTransactions: Map<string, TransactionStatus> = new Map();
  private config: ChainConfig[];
  private monitoringInterval: NodeJS.Timeout | null = null;

  constructor(config: ChainConfig[]) {
    super();
    this.config = config.filter(chain => chain.enabled);
    this.initializeChains();
  }

  /**
   * 初始化链监控器
   */
  private async initializeChains(): Promise<void> {
    for (const chainConfig of this.config) {
      try {
        const monitor = new ChainMonitor(chainConfig);
        await monitor.initialize();
        
        // 监听交易状态变化
        monitor.on('transactionUpdate', (transaction: TransactionStatus) => {
          this.handleTransactionUpdate(transaction);
        });

        // 监听链状态变化
        monitor.on('chainUpdate', (stats: ChainStats) => {
          this.emit('chainUpdate', stats);
        });

        this.chains.set(chainConfig.name, monitor);
        console.log(`链监控器已初始化: ${chainConfig.name}`);
      } catch (error) {
        console.error(`初始化链监控器失败 ${chainConfig.name}:`, error);
        this.emit('error', { chain: chainConfig.name, error });
      }
    }
  }

  /**
   * 启动监控
   */
  async start(): Promise<void> {
    try {
      // 启动所有链监控器
      for (const [name, monitor] of this.chains) {
        await monitor.start();
        console.log(`链监控器已启动: ${name}`);
      }

      // 启动定期检查
      this.startPeriodicCheck();

      this.emit('started');
      console.log('交易监控器已启动');
    } catch (error) {
      console.error('启动交易监控器失败:', error);
      throw error;
    }
  }

  /**
   * 停止监控
   */
  async stop(): Promise<void> {
    try {
      // 停止定期检查
      if (this.monitoringInterval) {
        clearInterval(this.monitoringInterval);
        this.monitoringInterval = null;
      }

      // 停止所有链监控器
      for (const [name, monitor] of this.chains) {
        await monitor.stop();
        console.log(`链监控器已停止: ${name}`);
      }

      this.emit('stopped');
      console.log('交易监控器已停止');
    } catch (error) {
      console.error('停止交易监控器失败:', error);
    }
  }

  /**
   * 添加交易到监控
   */
  addTransaction(transaction: TransactionStatus): void {
    this.activeTransactions.set(transaction.id, transaction);
    this.emit('transactionAdded', transaction);
    
    // 通知相关链监控器
    const fromChain = this.chains.get(transaction.fromChain);
    if (fromChain) {
      fromChain.addTransaction(transaction);
    }
  }

  /**
   * 从监控中移除交易
   */
  removeTransaction(transactionId: string): void {
    const transaction = this.activeTransactions.get(transactionId);
    if (transaction) {
      this.activeTransactions.delete(transactionId);
      
      // 从链监控器中移除
      const fromChain = this.chains.get(transaction.fromChain);
      if (fromChain) {
        fromChain.removeTransaction(transactionId);
      }

      this.emit('transactionRemoved', transaction);
    }
  }

  /**
   * 获取交易状态
   */
  getTransaction(transactionId: string): TransactionStatus | null {
    return this.activeTransactions.get(transactionId) || null;
  }

  /**
   * 获取所有活动交易
   */
  getActiveTransactions(): TransactionStatus[] {
    return Array.from(this.activeTransactions.values());
  }

  /**
   * 获取链状态
   */
  getChainStats(chainName: string): ChainStats | null {
    const chain = this.chains.get(chainName);
    return chain ? chain.getStats() : null;
  }

  /**
   * 获取所有链状态
   */
  getAllChainStats(): ChainStats[] {
    const stats: ChainStats[] = [];
    for (const [name, chain] of this.chains) {
      stats.push(chain.getStats());
    }
    return stats;
  }

  /**
   * 获取监控指标
   */
  getMetrics(): MonitoringMetrics {
    const transactions = this.getTransactionStats();
    const chains = this.getAllChainStats();
    
    return {
      timestamp: Date.now(),
      transactions,
      chains,
      system: this.getSystemStats(),
      alerts: this.getAlertStats()
    };
  }

  /**
   * 处理交易状态更新
   */
  private handleTransactionUpdate(transaction: TransactionStatus): void {
    const existing = this.activeTransactions.get(transaction.id);
    if (!existing || existing.status !== transaction.status) {
      this.activeTransactions.set(transaction.id, transaction);
      this.emit('transactionUpdate', transaction);

      // 如果交易完成或失败，从活动列表中移除
      if ([TransactionState.COMPLETED, TransactionState.FAILED, TransactionState.TIMEOUT].includes(transaction.status)) {
        setTimeout(() => {
          this.removeTransaction(transaction.id);
        }, 60000); // 1分钟后移除
      }
    }
  }

  /**
   * 启动定期检查
   */
  private startPeriodicCheck(): void {
    this.monitoringInterval = setInterval(async () => {
      try {
        await this.performHealthCheck();
        this.checkTimeouts();
      } catch (error) {
        console.error('定期检查失败:', error);
      }
    }, 30000); // 每30秒检查一次
  }

  /**
   * 执行健康检查
   */
  private async performHealthCheck(): Promise<void> {
    for (const [name, chain] of this.chains) {
      const isHealthy = await chain.healthCheck();
      if (!isHealthy) {
        this.emit('chainUnhealthy', { chain: name, timestamp: Date.now() });
      }
    }
  }

  /**
   * 检查超时交易
   */
  private checkTimeouts(): void {
    const now = Date.now();
    for (const [id, transaction] of this.activeTransactions) {
      if (transaction.timeout && now > transaction.timeout) {
        if (![TransactionState.COMPLETED, TransactionState.FAILED, TransactionState.TIMEOUT].includes(transaction.status)) {
          const updatedTransaction = {
            ...transaction,
            status: TransactionState.TIMEOUT,
            error: 'Transaction timeout'
          };
          this.handleTransactionUpdate(updatedTransaction);
        }
      }
    }
  }

  /**
   * 获取交易统计
   */
  private getTransactionStats(): MonitoringMetrics['transactions'] {
    const transactions = Array.from(this.activeTransactions.values());
    
    const total = transactions.length;
    const pending = transactions.filter(t => [TransactionState.PENDING, TransactionState.CONFIRMING].includes(t.status)).length;
    const completed = transactions.filter(t => t.status === TransactionState.COMPLETED).length;
    const failed = transactions.filter(t => [TransactionState.FAILED, TransactionState.TIMEOUT].includes(t.status)).length;
    const timeout = transactions.filter(t => t.status === TransactionState.TIMEOUT).length;

    // 计算平均确认时间
    const completedTransactions = transactions.filter(t => t.status === TransactionState.COMPLETED);
    const averageConfirmationTime = completedTransactions.length > 0 
      ? completedTransactions.reduce((sum, t) => sum + (t.timestamp ? Date.now() - t.timestamp : 0), 0) / completedTransactions.length
      : 0;

    const successRate = total > 0 ? (completed / total) * 100 : 0;

    return {
      total,
      pending,
      completed,
      failed,
      timeout,
      averageConfirmationTime,
      successRate,
      volume: '0' // 需要从实际交易中计算
    };
  }

  /**
   * 获取系统统计
   */
  private getSystemStats(): MonitoringMetrics['system'] {
    const memUsage = process.memoryUsage();
    
    return {
      cpuUsage: process.cpuUsage().user / 1000000, // 转换为百分比
      memoryUsage: memUsage.heapUsed / memUsage.heapTotal,
      uptime: process.uptime()
    };
  }

  /**
   * 获取告警统计
   */
  private getAlertStats(): MonitoringMetrics['alerts'] {
    // 这里应该从告警管理器获取实际数据
    return {
      active: 0,
      resolved: 0
    };
  }
}

/**
 * 单个链监控器
 */
class ChainMonitor extends EventEmitter {
  private config: ChainConfig;
  private api: ApiPromise | ethers.JsonRpcProvider | null = null;
  private transactions: Map<string, TransactionStatus> = new Map();
  private stats: ChainStats;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor(config: ChainConfig) {
    super();
    this.config = config;
    this.stats = this.initializeStats();
  }

  /**
   * 初始化链监控器
   */
  async initialize(): Promise<void> {
    try {
      if (this.config.type === 'polkadot') {
        const wsProvider = new WsProvider(this.config.endpoint);
        this.api = new ApiPromise({ provider: wsProvider });
        await this.api.isReady;
      } else if (this.config.type === 'ethereum') {
        this.api = new ethers.JsonRpcProvider(this.config.endpoint);
      }

      console.log(`${this.config.name} 链监控器初始化成功`);
    } catch (error) {
      console.error(`${this.config.name} 链监控器初始化失败:`, error);
      throw error;
    }
  }

  /**
   * 启动监控
   */
  async start(): Promise<void> {
    if (this.isRunning) return;

    this.isRunning = true;
    this.startMonitoring();
    console.log(`${this.config.name} 链监控器已启动`);
  }

  /**
   * 停止监控
   */
  async stop(): Promise<void> {
    this.isRunning = false;
    
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    if (this.config.type === 'polkadot' && this.api) {
      await (this.api as ApiPromise).disconnect();
    }

    console.log(`${this.config.name} 链监控器已停止`);
  }

  /**
   * 添加交易
   */
  addTransaction(transaction: TransactionStatus): void {
    this.transactions.set(transaction.id, transaction);
  }

  /**
   * 移除交易
   */
  removeTransaction(transactionId: string): void {
    this.transactions.delete(transactionId);
  }

  /**
   * 获取统计信息
   */
  getStats(): ChainStats {
    return { ...this.stats };
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<boolean> {
    try {
      if (!this.api) return false;

      const startTime = Date.now();
      
      if (this.config.type === 'polkadot') {
        await (this.api as ApiPromise).rpc.system.health();
      } else if (this.config.type === 'ethereum') {
        await (this.api as ethers.JsonRpcProvider).getBlockNumber();
      }

      const latency = Date.now() - startTime;
      this.updateHealthStatus(latency);
      
      return true;
    } catch (error) {
      this.updateHealthStatus(-1);
      return false;
    }
  }

  /**
   * 启动监控循环
   */
  private startMonitoring(): void {
    this.monitoringInterval = setInterval(async () => {
      try {
        await this.updateChainStats();
        await this.checkTransactions();
      } catch (error) {
        console.error(`${this.config.name} 监控循环错误:`, error);
      }
    }, this.config.blockTime * 1000); // 使用链的区块时间作为检查间隔
  }

  /**
   * 更新链统计信息
   */
  private async updateChainStats(): Promise<void> {
    try {
      if (!this.api) return;

      let currentBlock: number;
      let lastBlockTime: number;

      if (this.config.type === 'polkadot') {
        const api = this.api as ApiPromise;
        currentBlock = (await api.derive.chain.bestNumber()).toNumber();
        const block = await api.rpc.chain.getBlock(await api.rpc.chain.getBlockHash(currentBlock));
        lastBlockTime = Date.now(); // Polkadot API不直接提供区块时间
      } else {
        const provider = this.api as ethers.JsonRpcProvider;
        currentBlock = await provider.getBlockNumber();
        const block = await provider.getBlock(currentBlock);
        lastBlockTime = block ? block.timestamp * 1000 : Date.now();
      }

      this.stats.blocks.current = currentBlock;
      this.stats.blocks.lastBlockTime = lastBlockTime;
      this.stats.blocks.averageTime = this.config.blockTime;

      this.emit('chainUpdate', this.getStats());
    } catch (error) {
      console.error(`更新${this.config.name}统计信息失败:`, error);
    }
  }

  /**
   * 检查交易状态
   */
  private async checkTransactions(): Promise<void> {
    for (const [id, transaction] of this.transactions) {
      try {
        const updatedTransaction = await this.checkTransactionStatus(transaction);
        if (updatedTransaction.status !== transaction.status) {
          this.emit('transactionUpdate', updatedTransaction);
        }
      } catch (error) {
        console.error(`检查交易状态失败 ${id}:`, error);
      }
    }
  }

  /**
   * 检查单个交易状态
   */
  private async checkTransactionStatus(transaction: TransactionStatus): Promise<TransactionStatus> {
    if (!this.api || !transaction.blockNumber) {
      return transaction;
    }

    try {
      let isConfirmed = false;
      let currentBlock: number;

      if (this.config.type === 'polkadot') {
        const api = this.api as ApiPromise;
        currentBlock = (await api.derive.chain.bestNumber()).toNumber();
        // Polkadot确认逻辑
        isConfirmed = currentBlock >= transaction.blockNumber + transaction.requiredConfirmations;
      } else {
        const provider = this.api as ethers.JsonRpcProvider;
        currentBlock = await provider.getBlockNumber();
        // Ethereum确认逻辑
        isConfirmed = currentBlock >= transaction.blockNumber + transaction.requiredConfirmations;
      }

      let newStatus = transaction.status;
      let confirmations = transaction.confirmations;

      if (isConfirmed) {
        confirmations = currentBlock - transaction.blockNumber;
        if (confirmations >= transaction.requiredConfirmations) {
          newStatus = TransactionState.COMPLETED;
        } else {
          newStatus = TransactionState.CONFIRMING;
        }
      }

      return {
        ...transaction,
        status: newStatus,
        confirmations
      };
    } catch (error) {
      return {
        ...transaction,
        status: TransactionState.FAILED,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 更新健康状态
   */
  private updateHealthStatus(latency: number): void {
    if (latency === -1) {
      this.stats.health.status = 'unhealthy';
    } else if (latency > 5000) {
      this.stats.health.status = 'degraded';
    } else {
      this.stats.health.status = 'healthy';
    }

    this.stats.health.latency = latency;
    this.stats.health.lastBlockTime = Date.now();
  }

  /**
   * 初始化统计信息
   */
  private initializeStats(): ChainStats {
    return {
      name: this.config.name,
      transactions: {
        total: 0,
        pending: 0,
        completed: 0,
        failed: 0,
        timeout: 0,
        averageConfirmationTime: 0,
        successRate: 0,
        volume: '0'
      },
      blocks: {
        current: 0,
        averageTime: this.config.blockTime,
        syncStatus: 'syncing'
      },
      health: {
        status: 'healthy',
        latency: 0,
        lastBlockTime: 0
      }
    };
  }
}
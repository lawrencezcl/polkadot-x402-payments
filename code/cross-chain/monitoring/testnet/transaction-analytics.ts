/**
 * 交易历史和统计分析系统
 */

import { EventEmitter } from 'events';
import {
  TransactionStatus,
  TransactionState,
  TransactionStats,
  ChainStats,
  ChartData,
  DashboardData,
  TransactionQuery,
  PaginationParams
} from './types.js';

export class TransactionAnalytics extends EventEmitter {
  private transactionHistory: TransactionStatus[] = [];
  private chainStats: Map<string, ChainStats> = new Map();
  private aggregatedStats: AggregatedStats = this.initializeAggregatedStats();
  private retentionDays: number = 30;

  constructor(retentionDays: number = 30) {
    super();
    this.retentionDays = retentionDays;
    this.initializeChainStats();
  }

  /**
   * 添加交易记录
   */
  addTransaction(transaction: TransactionStatus): void {
    // 添加到历史记录
    this.transactionHistory.push({ ...transaction });

    // 更新聚合统计
    this.updateAggregatedStats(transaction);

    // 更新链统计
    this.updateChainStats(transaction);

    // 触发事件
    this.emit('transactionAdded', transaction);

    // 清理过期数据
    this.cleanupExpiredData();
  }

  /**
   * 更新交易状态
   */
  updateTransaction(transaction: TransactionStatus): void {
    const existingIndex = this.transactionHistory.findIndex(t => t.id === transaction.id);
    
    if (existingIndex !== -1) {
      // 更新现有记录
      this.transactionHistory[existingIndex] = { ...transaction };
      
      // 重新计算统计（如果状态发生变化）
      this.recalculateStats();
      
      this.emit('transactionUpdated', transaction);
    } else {
      // 添加新记录
      this.addTransaction(transaction);
    }
  }

  /**
   * 获取交易历史
   */
  getTransactionHistory(query: TransactionQuery = {}): {
    transactions: TransactionStatus[];
    total: number;
    page: number;
    limit: number;
  } {
    let filtered = this.filterTransactions(query);
    const total = filtered.length;

    // 排序
    if (query.sortBy) {
      filtered = this.sortTransactions(filtered, query.sortBy, query.sortOrder || 'desc');
    }

    // 分页
    const startIndex = (query.page - 1) * query.limit;
    const endIndex = startIndex + query.limit;
    const transactions = filtered.slice(startIndex, endIndex);

    return {
      transactions,
      total,
      page: query.page,
      limit: query.limit
    };
  }

  /**
   * 获取交易统计
   */
  getTransactionStats(period: '1h' | '24h' | '7d' | '30d' = '24h'): TransactionStats {
    const now = Date.now();
    let startTime: number;

    switch (period) {
      case '1h':
        startTime = now - 60 * 60 * 1000;
        break;
      case '24h':
        startTime = now - 24 * 60 * 60 * 1000;
        break;
      case '7d':
        startTime = now - 7 * 24 * 60 * 60 * 1000;
        break;
      case '30d':
        startTime = now - 30 * 24 * 60 * 60 * 1000;
        break;
    }

    const periodTransactions = this.transactionHistory.filter(
      t => t.timestamp >= startTime
    );

    const total = periodTransactions.length;
    const pending = periodTransactions.filter(t => 
      [TransactionState.PENDING, TransactionState.CONFIRMING].includes(t.status)
    ).length;
    const completed = periodTransactions.filter(t => t.status === TransactionState.COMPLETED).length;
    const failed = periodTransactions.filter(t => t.status === TransactionState.FAILED).length;
    const timeout = periodTransactions.filter(t => t.status === TransactionState.TIMEOUT).length;

    // 计算平均确认时间
    const completedWithTime = periodTransactions.filter(t => 
      t.status === TransactionState.COMPLETED && t.timestamp
    );
    const averageConfirmationTime = completedWithTime.length > 0
      ? completedWithTime.reduce((sum, t) => {
          const confirmTime = t.timestamp ? Date.now() - t.timestamp : 0;
          return sum + confirmTime;
        }, 0) / completedWithTime.length
      : 0;

    const successRate = total > 0 ? (completed / total) * 100 : 0;

    // 计算交易量
    const volume = periodTransactions
      .filter(t => t.status === TransactionState.COMPLETED)
      .reduce((sum, t) => sum + parseFloat(t.amount), 0)
      .toString();

    return {
      total,
      pending,
      completed,
      failed,
      timeout,
      averageConfirmationTime,
      successRate,
      volume
    };
  }

  /**
   * 获取链统计
   */
  getChainStats(chainName?: string): ChainStats | ChainStats[] {
    if (chainName) {
      return this.chainStats.get(chainName) || this.createEmptyChainStats(chainName);
    }
    
    return Array.from(this.chainStats.values());
  }

  /**
   * 获取交易量图表数据
   */
  getTransactionVolumeChart(period: '1h' | '24h' | '7d' = '24h'): ChartData[] {
    const now = Date.now();
    let interval: number;
    let points: number;

    switch (period) {
      case '1h':
        interval = 5 * 60 * 1000; // 5分钟间隔
        points = 12;
        break;
      case '24h':
        interval = 60 * 60 * 1000; // 1小时间隔
        points = 24;
        break;
      case '7d':
        interval = 6 * 60 * 60 * 1000; // 6小时间隔
        points = 28;
        break;
    }

    const data: ChartData[] = [];
    
    for (let i = points - 1; i >= 0; i--) {
      const startTime = now - (i * interval);
      const endTime = startTime + interval;
      
      const transactions = this.transactionHistory.filter(t => 
        t.timestamp >= startTime && t.timestamp < endTime
      );

      const volume = transactions
        .filter(t => t.status === TransactionState.COMPLETED)
        .reduce((sum, t) => sum + parseFloat(t.amount), 0);

      data.push({
        timestamp: startTime,
        value: volume
      });
    }

    return data;
  }

  /**
   * 获取成功率图表数据
   */
  getSuccessRateChart(period: '1h' | '24h' | '7d' = '24h'): ChartData[] {
    const now = Date.now();
    let interval: number;
    let points: number;

    switch (period) {
      case '1h':
        interval = 5 * 60 * 1000;
        points = 12;
        break;
      case '24h':
        interval = 60 * 60 * 1000;
        points = 24;
        break;
      case '7d':
        interval = 6 * 60 * 60 * 1000;
        points = 28;
        break;
    }

    const data: ChartData[] = [];
    
    for (let i = points - 1; i >= 0; i--) {
      const startTime = now - (i * interval);
      const endTime = startTime + interval;
      
      const transactions = this.transactionHistory.filter(t => 
        t.timestamp >= startTime && t.timestamp < endTime
      );

      const total = transactions.length;
      const completed = transactions.filter(t => t.status === TransactionState.COMPLETED).length;
      const successRate = total > 0 ? (completed / total) * 100 : 0;

      data.push({
        timestamp: startTime,
        value: successRate
      });
    }

    return data;
  }

  /**
   * 获取确认时间图表数据
   */
  getConfirmationTimeChart(period: '1h' | '24h' | '7d' = '24h'): ChartData[] {
    const now = Date.now();
    let interval: number;
    let points: number;

    switch (period) {
      case '1h':
        interval = 5 * 60 * 1000;
        points = 12;
        break;
      case '24h':
        interval = 60 * 60 * 1000;
        points = 24;
        break;
      case '7d':
        interval = 6 * 60 * 60 * 1000;
        points = 28;
        break;
    }

    const data: ChartData[] = [];
    
    for (let i = points - 1; i >= 0; i--) {
      const startTime = now - (i * interval);
      const endTime = startTime + interval;
      
      const transactions = this.transactionHistory.filter(t => 
        t.timestamp >= startTime && t.timestamp < endTime && t.status === TransactionState.COMPLETED
      );

      const avgTime = transactions.length > 0
        ? transactions.reduce((sum, t) => sum + (Date.now() - t.timestamp), 0) / transactions.length
        : 0;

      data.push({
        timestamp: startTime,
        value: avgTime
      });
    }

    return data;
  }

  /**
   * 获取仪表板数据
   */
  getDashboardData(): DashboardData {
    const overview = this.getOverviewStats();
    
    return {
      overview,
      charts: {
        transactionVolume: this.getTransactionVolumeChart('24h'),
        successRate: this.getSuccessRateChart('24h'),
        chainHealth: this.getChainHealthChart(),
        confirmationTime: this.getConfirmationTimeChart('24h')
      },
      tables: {
        recentTransactions: this.getRecentTransactions(10),
        activeAlerts: this.getActiveAlerts(),
        chainStatus: this.getChainStats()
      }
    };
  }

  /**
   * 获取概览统计
   */
  private getOverviewStats(): DashboardData['overview'] {
    const stats24h = this.getTransactionStats('24h');
    const stats7d = this.getTransactionStats('7d');

    return {
      totalTransactions: stats7d.total,
      activeTransactions: stats24h.pending,
      successRate: stats24h.successRate,
      averageTime: stats24h.averageConfirmationTime
    };
  }

  /**
   * 获取链健康图表数据
   */
  private getChainHealthChart(): ChartData[] {
    const data: ChartData[] = [];
    
    for (const [chainName, stats] of this.chainStats) {
      const healthScore = this.calculateHealthScore(stats);
      
      data.push({
        timestamp: Date.now(),
        value: healthScore,
        label: chainName
      });
    }

    return data;
  }

  /**
   * 计算健康分数
   */
  private calculateHealthScore(stats: ChainStats): number {
    let score = 100;
    
    // 根据交易成功率扣分
    score -= (100 - stats.transactions.successRate) * 0.5;
    
    // 根据链状态扣分
    if (stats.health.status === 'unhealthy') {
      score -= 50;
    } else if (stats.health.status === 'degraded') {
      score -= 20;
    }
    
    // 根据延迟扣分
    if (stats.health.latency > 5000) {
      score -= 20;
    } else if (stats.health.latency > 2000) {
      score -= 10;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * 获取最近交易
   */
  private getRecentTransactions(limit: number): TransactionStatus[] {
    return this.transactionHistory
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * 获取活动告警（模拟数据）
   */
  private getActiveAlerts(): any[] {
    // 这里应该从告警管理器获取实际数据
    return [];
  }

  /**
   * 过滤交易
   */
  private filterTransactions(query: TransactionQuery): TransactionStatus[] {
    let filtered = [...this.transactionHistory];

    if (query.status) {
      filtered = filtered.filter(t => t.status === query.status);
    }

    if (query.fromChain) {
      filtered = filtered.filter(t => t.fromChain === query.fromChain);
    }

    if (query.toChain) {
      filtered = filtered.filter(t => t.toChain === query.toChain);
    }

    if (query.address) {
      filtered = filtered.filter(t => 
        t.sender.toLowerCase().includes(query.address!.toLowerCase()) ||
        t.recipient.toLowerCase().includes(query.address!.toLowerCase())
      );
    }

    if (query.startDate) {
      filtered = filtered.filter(t => t.timestamp >= query.startDate!);
    }

    if (query.endDate) {
      filtered = filtered.filter(t => t.timestamp <= query.endDate!);
    }

    return filtered;
  }

  /**
   * 排序交易
   */
  private sortTransactions(
    transactions: TransactionStatus[], 
    sortBy: string, 
    sortOrder: 'asc' | 'desc'
  ): TransactionStatus[] {
    return transactions.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortBy) {
        case 'timestamp':
          aValue = a.timestamp;
          bValue = b.timestamp;
          break;
        case 'amount':
          aValue = parseFloat(a.amount);
          bValue = parseFloat(b.amount);
          break;
        case 'status':
          aValue = a.status;
          bValue = b.status;
          break;
        default:
          aValue = a[sortBy as keyof TransactionStatus];
          bValue = b[sortBy as keyof TransactionStatus];
      }

      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });
  }

  /**
   * 更新聚合统计
   */
  private updateAggregatedStats(transaction: TransactionStatus): void {
    this.aggregatedStats.totalTransactions++;
    
    switch (transaction.status) {
      case TransactionState.COMPLETED:
        this.aggregatedStats.completedTransactions++;
        this.aggregatedStats.totalVolume += parseFloat(transaction.amount);
        break;
      case TransactionState.FAILED:
        this.aggregatedStats.failedTransactions++;
        break;
      case TransactionState.TIMEOUT:
        this.aggregatedStats.timeoutTransactions++;
        break;
    }

    this.aggregatedStats.lastTransactionTime = transaction.timestamp;
  }

  /**
   * 更新链统计
   */
  private updateChainStats(transaction: TransactionStatus): void {
    const fromChainStats = this.chainStats.get(transaction.fromChain);
    if (fromChainStats) {
      this.updateSingleChainStats(fromChainStats, transaction);
    }

    const toChainStats = this.chainStats.get(transaction.toChain);
    if (toChainStats) {
      this.updateSingleChainStats(toChainStats, transaction);
    }
  }

  /**
   * 更新单个链统计
   */
  private updateSingleChainStats(stats: ChainStats, transaction: TransactionStatus): void {
    stats.transactions.total++;

    switch (transaction.status) {
      case TransactionState.COMPLETED:
        stats.transactions.completed++;
        break;
      case TransactionState.FAILED:
        stats.transactions.failed++;
        break;
      case TransactionState.TIMEOUT:
        stats.transactions.timeout++;
        break;
      case TransactionState.PENDING:
      case TransactionState.CONFIRMING:
        stats.transactions.pending++;
        break;
    }

    // 重新计算成功率
    stats.transactions.successRate = stats.transactions.total > 0
      ? (stats.transactions.completed / stats.transactions.total) * 100
      : 0;
  }

  /**
   * 重新计算统计
   */
  private recalculateStats(): void {
    this.aggregatedStats = this.initializeAggregatedStats();
    
    for (const transaction of this.transactionHistory) {
      this.updateAggregatedStats(transaction);
    }

    // 重新初始化链统计
    this.initializeChainStats();
    for (const transaction of this.transactionHistory) {
      this.updateChainStats(transaction);
    }

    this.emit('statsRecalculated', this.aggregatedStats);
  }

  /**
   * 初始化链统计
   */
  private initializeChainStats(): void {
    const chains = ['polkadot', 'ethereum'];
    
    for (const chain of chains) {
      this.chainStats.set(chain, this.createEmptyChainStats(chain));
    }
  }

  /**
   * 创建空链统计
   */
  private createEmptyChainStats(chainName: string): ChainStats {
    return {
      name: chainName,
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
        averageTime: 0,
        syncStatus: 'syncing'
      },
      health: {
        status: 'healthy',
        latency: 0,
        lastBlockTime: 0
      }
    };
  }

  /**
   * 初始化聚合统计
   */
  private initializeAggregatedStats(): AggregatedStats {
    return {
      totalTransactions: 0,
      completedTransactions: 0,
      failedTransactions: 0,
      timeoutTransactions: 0,
      totalVolume: 0,
      lastTransactionTime: 0,
      averageConfirmationTime: 0,
      successRate: 0
    };
  }

  /**
   * 清理过期数据
   */
  private cleanupExpiredData(): void {
    const cutoffTime = Date.now() - (this.retentionDays * 24 * 60 * 60 * 1000);
    
    const originalLength = this.transactionHistory.length;
    this.transactionHistory = this.transactionHistory.filter(t => t.timestamp > cutoffTime);
    
    if (this.transactionHistory.length < originalLength) {
      console.log(`清理了 ${originalLength - this.transactionHistory.length} 条过期交易记录`);
      this.recalculateStats();
    }
  }

  /**
   * 获取聚合统计
   */
  getAggregatedStats(): AggregatedStats {
    return { ...this.aggregatedStats };
  }

  /**
   * 导出数据
   */
  exportData(format: 'json' | 'csv' = 'json'): string {
    if (format === 'json') {
      return JSON.stringify({
        transactions: this.transactionHistory,
        aggregatedStats: this.aggregatedStats,
        chainStats: Object.fromEntries(this.chainStats),
        exportedAt: Date.now()
      }, null, 2);
    } else {
      // CSV格式
      const headers = ['ID', 'Hash', 'From Chain', 'To Chain', 'Status', 'Amount', 'Asset', 'Sender', 'Recipient', 'Timestamp'];
      const rows = this.transactionHistory.map(t => [
        t.id,
        t.hash,
        t.fromChain,
        t.toChain,
        t.status,
        t.amount,
        t.asset,
        t.sender,
        t.recipient,
        new Date(t.timestamp).toISOString()
      ]);

      return [headers, ...rows].map(row => row.join(',')).join('\n');
    }
  }

  /**
   * 清理所有数据
   */
  clearAllData(): void {
    this.transactionHistory = [];
    this.chainStats.clear();
    this.aggregatedStats = this.initializeAggregatedStats();
    
    this.emit('dataCleared');
    console.log('所有交易数据已清理');
  }
}

/**
 * 聚合统计接口
 */
interface AggregatedStats {
  totalTransactions: number;
  completedTransactions: number;
  failedTransactions: number;
  timeoutTransactions: number;
  totalVolume: number;
  lastTransactionTime: number;
  averageConfirmationTime: number;
  successRate: number;
}
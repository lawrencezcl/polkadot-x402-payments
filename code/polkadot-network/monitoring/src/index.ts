import { 
  NetworkStatus, 
  BlockInfo, 
  SyncStatus, 
  NetworkMetrics, 
  Alert, 
  AlertConfig,
  MonitoringState 
} from '../types';
import { 
  defaultConfig, 
  defaultAlertConfigs 
} from '../config';
import { 
  checkThreshold, 
  generateAlertMessage, 
  isAlertInCooldown,
  calculateTPS,
  calculateSyncProgress,
  validateNetworkStatus,
  validateBlockInfo,
  validateSyncStatus
} from '../utils';

export class PolkadotMonitoringService {
  private config = defaultConfig;
  private alertConfigs: AlertConfig[] = [...defaultAlertConfigs];
  private state: MonitoringState;
  private intervals: NodeJS.Timeout[] = [];
  private eventListeners: Map<string, Function[]> = new Map();
  private lastBlockHash: string = '';
  private transactionCount: number = 0;
  private blockTimeHistory: number[] = [];
  private latencyHistory: number[] = [];

  constructor(config?: Partial<typeof defaultConfig>) {
    this.config = { ...this.config, ...config };
    this.state = this.getInitialState();
  }

  private getInitialState(): MonitoringState {
    return {
      networkStatus: {
        isConnected: false,
        connectionTime: 0,
        lastHeartbeat: 0,
        peers: 0,
        nodeVersion: '',
        networkName: 'Polkadot'
      },
      currentBlock: null,
      syncStatus: {
        isSyncing: false,
        startingBlock: 0,
        currentBlock: 0,
        highestBlock: 0,
        warpChunksToDownload: 0,
        warpChunksProcessed: 0,
        pulledStates: 0,
        knownStates: 0,
        syncedStates: 0,
        speed: 0,
        timeRemaining: 0
      },
      metrics: {
        tps: 0,
        transactionsPerBlock: 0,
        blockTime: 0,
        networkLatency: 0,
        memoryUsage: 0,
        cpuUsage: 0,
        bandwidthIn: 0,
        bandwidthOut: 0
      },
      alerts: [],
      history: []
    };
  }

  // 事件系统
  on(event: string, callback: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(callback);
  }

  off(event: string, callback: Function): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  private emit(event: string, data?: any): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.forEach(callback => callback(data));
    }
  }

  // 启动监控
  async start(): Promise<void> {
    console.log('启动波卡网络监控服务...');
    
    // 启动各个监控任务
    this.intervals.push(setInterval(() => this.checkNetworkStatus(), 1000));
    this.intervals.push(setInterval(() => this.updateBlockInfo(), this.config.updateInterval));
    this.intervals.push(setInterval(() => this.updateSyncStatus(), this.config.updateInterval));
    this.intervals.push(setInterval(() => this.updateMetrics(), this.config.updateInterval));
    this.intervals.push(setInterval(() => this.checkAlerts(), this.config.updateInterval));
    this.intervals.push(setInterval(() => this.cleanupHistory(), 60000)); // 每分钟清理历史数据

    // 初始连接检查
    await this.checkNetworkStatus();
    await this.updateBlockInfo();
    await this.updateSyncStatus();
    
    this.emit('started');
    console.log('波卡网络监控服务已启动');
  }

  // 停止监控
  stop(): void {
    console.log('停止波卡网络监控服务...');
    
    this.intervals.forEach(interval => clearInterval(interval));
    this.intervals = [];
    
    this.emit('stopped');
    console.log('波卡网络监控服务已停止');
  }

  // 获取当前状态
  getState(): MonitoringState {
    return { ...this.state };
  }

  // 更新告警配置
  updateAlertConfig(configId: string, updates: Partial<AlertConfig>): void {
    const index = this.alertConfigs.findIndex(config => config.id === configId);
    if (index > -1) {
      this.alertConfigs[index] = { ...this.alertConfigs[index], ...updates };
      this.emit('alertConfigUpdated', this.alertConfigs[index]);
    }
  }

  // 获取告警配置
  getAlertConfigs(): AlertConfig[] {
    return [...this.alertConfigs];
  }

  // 网络状态检查
  private async checkNetworkStatus(): Promise<void> {
    try {
      const startTime = Date.now();
      
      // 模拟网络连接检查
      const isConnected = await this.simulateConnectionCheck();
      const latency = Date.now() - startTime;
      
      this.latencyHistory.push(latency);
      if (this.latencyHistory.length > 100) {
        this.latencyHistory.shift();
      }

      const avgLatency = this.latencyHistory.reduce((a, b) => a + b, 0) / this.latencyHistory.length;
      
      this.state.networkStatus = {
        ...this.state.networkStatus,
        isConnected,
        connectionTime: isConnected ? Date.now() : 0,
        lastHeartbeat: Date.now(),
        peers: isConnected ? Math.floor(Math.random() * 50) + 10 : 0, // 模拟对等节点数
        nodeVersion: isConnected ? '1.0.0' : '',
        networkName: 'Polkadot'
      };

      this.state.metrics.networkLatency = avgLatency;
      
      this.emit('networkStatusUpdated', this.state.networkStatus);
    } catch (error) {
      console.error('网络状态检查失败:', error);
      this.state.networkStatus.isConnected = false;
      this.emit('networkStatusUpdated', this.state.networkStatus);
    }
  }

  // 模拟连接检查
  private async simulateConnectionCheck(): Promise<boolean> {
    // 模拟90%的连接成功率
    return Math.random() > 0.1;
  }

  // 更新区块信息
  private async updateBlockInfo(): Promise<void> {
    try {
      if (!this.state.networkStatus.isConnected) return;

      // 模拟区块信息获取
      const blockInfo = await this.simulateBlockInfo();
      
      if (validateBlockInfo(blockInfo)) {
        // 计算区块时间
        if (this.state.currentBlock) {
          const blockTime = blockInfo.timestamp - this.state.currentBlock.timestamp;
          this.blockTimeHistory.push(blockTime);
          if (this.blockTimeHistory.length > 100) {
            this.blockTimeHistory.shift();
          }
        }

        // 检查新区块
        if (this.lastBlockHash && this.lastBlockHash !== blockInfo.hash) {
          this.transactionCount = Math.floor(Math.random() * 1000) + 100; // 模拟交易数
        }
        
        this.lastBlockHash = blockInfo.hash;
        this.state.currentBlock = blockInfo;
        
        this.emit('blockInfoUpdated', blockInfo);
      }
    } catch (error) {
      console.error('更新区块信息失败:', error);
    }
  }

  // 模拟区块信息
  private async simulateBlockInfo(): Promise<BlockInfo> {
    const baseHeight = this.state.currentBlock?.height || 15000000;
    const newHeight = baseHeight + (Math.random() > 0.7 ? 1 : 0); // 30%概率产生新区块
    const timestamp = Date.now();
    
    return {
      height: newHeight,
      hash: `0x${Math.random().toString(16).substr(2, 64)}`,
      timestamp,
      parentHash: `0x${Math.random().toString(16).substr(2, 64)}`,
      stateRoot: `0x${Math.random().toString(16).substr(2, 64)}`,
      extrinsicsRoot: `0x${Math.random().toString(16).substr(2, 64)}`,
      author: `0x${Math.random().toString(16).substr(2, 64)}`,
      logs: []
    };
  }

  // 更新同步状态
  private async updateSyncStatus(): Promise<void> {
    try {
      if (!this.state.networkStatus.isConnected) {
        this.state.syncStatus.isSyncing = false;
        return;
      }

      // 模拟同步状态
      const syncStatus = await this.simulateSyncStatus();
      
      if (validateSyncStatus(syncStatus)) {
        this.state.syncStatus = {
          ...syncStatus,
          speed: syncStatus.highestBlock > syncStatus.currentBlock ? 
            Math.random() * 10 + 1 : 0,
          timeRemaining: syncStatus.highestBlock > syncStatus.currentBlock ?
            (syncStatus.highestBlock - syncStatus.currentBlock) / (syncStatus.speed || 1) : 0
        };
        
        this.emit('syncStatusUpdated', this.state.syncStatus);
      }
    } catch (error) {
      console.error('更新同步状态失败:', error);
    }
  }

  // 模拟同步状态
  private async simulateSyncStatus(): Promise<SyncStatus> {
    const isSyncing = Math.random() > 0.3; // 30%概率正在同步
    const currentBlock = this.state.currentBlock?.height || 15000000;
    
    return {
      isSyncing,
      startingBlock: isSyncing ? currentBlock - 1000 : currentBlock,
      currentBlock,
      highestBlock: isSyncing ? currentBlock + Math.floor(Math.random() * 100) : currentBlock,
      warpChunksToDownload: 0,
      warpChunksProcessed: 0,
      pulledStates: 0,
      knownStates: 0,
      syncedStates: 0
    };
  }

  // 更新指标
  private updateMetrics(): void {
    try {
      const avgBlockTime = this.blockTimeHistory.length > 0 ? 
        this.blockTimeHistory.reduce((a, b) => a + b, 0) / this.blockTimeHistory.length : 6000;
      
      const tps = calculateTPS(this.transactionCount, avgBlockTime);
      
      this.state.metrics = {
        ...this.state.metrics,
        tps,
        transactionsPerBlock: this.transactionCount,
        blockTime: avgBlockTime,
        memoryUsage: Math.random() * 100, // 模拟内存使用率
        cpuUsage: Math.random() * 100, // 模拟CPU使用率
        bandwidthIn: Math.random() * 1000000, // 模拟带宽输入
        bandwidthOut: Math.random() * 1000000 // 模拟带宽输出
      };

      // 添加到历史记录
      this.addToHistory();
      
      this.emit('metricsUpdated', this.state.metrics);
    } catch (error) {
      console.error('更新指标失败:', error);
    }
  }

  // 添加到历史记录
  private addToHistory(): void {
    const historyPoint = {
      timestamp: Date.now(),
      metrics: { ...this.state.metrics },
      blockHeight: this.state.currentBlock?.height || 0
    };
    
    this.state.history.push(historyPoint);
    
    // 保持历史记录在指定时间范围内
    const cutoffTime = Date.now() - (this.config.historyRetention * 60 * 60 * 1000);
    this.state.history = this.state.history.filter(point => point.timestamp > cutoffTime);
  }

  // 检查告警
  private checkAlerts(): void {
    for (const config of this.alertConfigs) {
      if (!config.enabled) continue;
      
      let currentValue: number;
      
      switch (config.metric) {
        case 'connection':
          currentValue = this.state.networkStatus.isConnected ? 1 : 0;
          break;
        case 'sync':
          currentValue = this.state.syncStatus.isSyncing ? 1 : 0;
          break;
        case 'tps':
          currentValue = this.state.metrics.tps;
          break;
        case 'networkLatency':
          currentValue = this.state.metrics.networkLatency;
          break;
        case 'memoryUsage':
          currentValue = this.state.metrics.memoryUsage;
          break;
        case 'cpuUsage':
          currentValue = this.state.metrics.cpuUsage;
          break;
        case 'speed':
          currentValue = this.state.syncStatus.speed;
          break;
        default:
          continue;
      }

      const shouldTrigger = checkThreshold(currentValue, config.threshold, config.comparison);
      const inCooldown = isAlertInCooldown(config, this.config.alertCooldown);

      if (shouldTrigger && !inCooldown) {
        this.triggerAlert(config, currentValue);
      }
    }
  }

  // 触发告警
  private triggerAlert(config: AlertConfig, currentValue: number): void {
    const alert: Alert = {
      id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      configId: config.id,
      message: generateAlertMessage(config, currentValue),
      severity: config.severity,
      timestamp: Date.now(),
      acknowledged: false,
      resolved: false
    };

    this.state.alerts.unshift(alert);
    
    // 更新告警配置的最后触发时间
    config.lastTriggered = Date.now();
    
    this.emit('alertTriggered', alert);
    console.log(`告警触发: ${alert.message}`);
  }

  // 确认告警
  acknowledgeAlert(alertId: string): void {
    const alert = this.state.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      this.emit('alertAcknowledged', alert);
    }
  }

  // 解决告警
  resolveAlert(alertId: string): void {
    const alert = this.state.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
      this.emit('alertResolved', alert);
    }
  }

  // 清理历史数据
  private cleanupHistory(): void {
    const cutoffTime = Date.now() - (this.config.historyRetention * 60 * 60 * 1000);
    const beforeCount = this.state.history.length;
    
    this.state.history = this.state.history.filter(point => point.timestamp > cutoffTime);
    
    if (this.state.history.length < beforeCount) {
      console.log(`清理了 ${beforeCount - this.state.history.length} 条历史记录`);
    }
  }

  // 获取历史数据
  getHistory(hours: number = 1): Array<{ timestamp: number; metrics: NetworkMetrics; blockHeight: number }> {
    const cutoffTime = Date.now() - (hours * 60 * 60 * 1000);
    return this.state.history.filter(point => point.timestamp > cutoffTime);
  }

  // 获取活跃告警
  getActiveAlerts(): Alert[] {
    return this.state.alerts.filter(alert => !alert.resolved);
  }

  // 获取所有告警
  getAllAlerts(): Alert[] {
    return [...this.state.alerts];
  }
}
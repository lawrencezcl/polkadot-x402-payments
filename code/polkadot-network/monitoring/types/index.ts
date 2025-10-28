// 波卡网络监控类型定义
export interface NetworkStatus {
  isConnected: boolean;
  connectionTime: number;
  lastHeartbeat: number;
  peers: number;
  nodeVersion: string;
  networkName: string;
}

export interface BlockInfo {
  height: number;
  hash: string;
  timestamp: number;
  parentHash: string;
  stateRoot: string;
  extrinsicsRoot: string;
  author: string;
  logs: Array<{
    type: string;
    value: any;
  }>;
}

export interface SyncStatus {
  isSyncing: boolean;
  startingBlock: number;
  currentBlock: number;
  highestBlock: number;
  warpChunksToDownload: number;
  warpChunksProcessed: number;
  pulledStates: number;
  knownStates: number;
  syncedStates: number;
  speed: number; // blocks per second
  timeRemaining: number; // seconds
}

export interface NetworkMetrics {
  tps: number;
  transactionsPerBlock: number;
  blockTime: number;
  networkLatency: number;
  memoryUsage: number;
  cpuUsage: number;
  bandwidthIn: number;
  bandwidthOut: number;
}

export interface AlertConfig {
  id: string;
  name: string;
  metric: keyof NetworkMetrics | 'connection' | 'sync';
  threshold: number;
  comparison: 'gt' | 'lt' | 'eq';
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  cooldown: number; // seconds
  lastTriggered: number;
}

export interface Alert {
  id: string;
  configId: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: number;
  acknowledged: boolean;
  resolved: boolean;
}

export interface MonitoringState {
  networkStatus: NetworkStatus;
  currentBlock: BlockInfo | null;
  syncStatus: SyncStatus;
  metrics: NetworkMetrics;
  alerts: Alert[];
  history: Array<{
    timestamp: number;
    metrics: NetworkMetrics;
    blockHeight: number;
  }>;
}

export interface PolkadotConfig {
  endpoint: string;
  wsEndpoint: string;
  updateInterval: number;
  historyRetention: number; // hours
  alertCooldown: number; // seconds
  enableMetrics: boolean;
  enableNotifications: boolean;
}
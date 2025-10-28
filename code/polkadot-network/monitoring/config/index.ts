import { PolkadotConfig, AlertConfig } from '../types';

export const defaultConfig: PolkadotConfig = {
  endpoint: 'https://polkadot.api.onfinality.io/public-ws',
  wsEndpoint: 'wss://polkadot.api.onfinality.io/public-ws',
  updateInterval: 5000, // 5 seconds
  historyRetention: 24, // 24 hours
  alertCooldown: 300, // 5 minutes
  enableMetrics: true,
  enableNotifications: true
};

export const defaultAlertConfigs: AlertConfig[] = [
  {
    id: 'connection-lost',
    name: '连接断开',
    metric: 'connection',
    threshold: 1,
    comparison: 'eq',
    severity: 'critical',
    enabled: true,
    cooldown: 60,
    lastTriggered: 0
  },
  {
    id: 'sync-failed',
    name: '同步失败',
    metric: 'sync',
    threshold: 1,
    comparison: 'eq',
    severity: 'high',
    enabled: true,
    cooldown: 300,
    lastTriggered: 0
  },
  {
    id: 'low-tps',
    name: 'TPS过低',
    metric: 'tps',
    threshold: 10,
    comparison: 'lt',
    severity: 'medium',
    enabled: true,
    cooldown: 300,
    lastTriggered: 0
  },
  {
    id: 'high-latency',
    name: '网络延迟过高',
    metric: 'networkLatency',
    threshold: 1000,
    comparison: 'gt',
    severity: 'medium',
    enabled: true,
    cooldown: 300,
    lastTriggered: 0
  },
  {
    id: 'sync-slow',
    name: '同步速度过慢',
    metric: 'speed',
    threshold: 1,
    comparison: 'lt',
    severity: 'low',
    enabled: true,
    cooldown: 600,
    lastTriggered: 0
  },
  {
    id: 'high-memory',
    name: '内存使用率过高',
    metric: 'memoryUsage',
    threshold: 80,
    comparison: 'gt',
    severity: 'medium',
    enabled: true,
    cooldown: 300,
    lastTriggered: 0
  },
  {
    id: 'high-cpu',
    name: 'CPU使用率过高',
    metric: 'cpuUsage',
    threshold: 80,
    comparison: 'gt',
    severity: 'medium',
    enabled: true,
    cooldown: 300,
    lastTriggered: 0
  }
];

export const severityColors = {
  low: '#4CAF50',
  medium: '#FF9800',
  high: '#F44336',
  critical: '#9C27B0'
};

export const statusColors = {
  connected: '#4CAF50',
  disconnected: '#F44336',
  syncing: '#FF9800',
  synced: '#2196F3'
};
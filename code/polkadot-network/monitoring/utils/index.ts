import { NetworkMetrics, NetworkStatus, BlockInfo, SyncStatus, Alert, AlertConfig } from '../types';

// 格式化时间
export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN');
}

// 格式化持续时间
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}秒`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}分钟`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}小时`;
  return `${Math.round(seconds / 86400)}天`;
}

// 格式化数字
export function formatNumber(num: number, decimals: number = 2): string {
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(num);
}

// 格式化字节
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${formatNumber(bytes / Math.pow(k, i))} ${sizes[i]}`;
}

// 格式化百分比
export function formatPercent(value: number): string {
  return `${formatNumber(value)}%`;
}

// 计算区块进度
export function calculateSyncProgress(syncStatus: SyncStatus): number {
  if (syncStatus.highestBlock === 0) return 0;
  return Math.min(100, ((syncStatus.currentBlock - syncStatus.startingBlock) / 
    (syncStatus.highestBlock - syncStatus.startingBlock)) * 100);
}

// 计算TPS
export function calculateTPS(transactions: number, blockTime: number): number {
  return transactions / (blockTime / 1000);
}

// 检查阈值
export function checkThreshold(
  value: number, 
  threshold: number, 
  comparison: 'gt' | 'lt' | 'eq'
): boolean {
  switch (comparison) {
    case 'gt': return value > threshold;
    case 'lt': return value < threshold;
    case 'eq': return value === threshold;
    default: return false;
  }
}

// 生成告警消息
export function generateAlertMessage(
  config: AlertConfig, 
  currentValue: number, 
  context?: any
): string {
  const operator = {
    'gt': '大于',
    'lt': '小于', 
    'eq': '等于'
  }[config.comparison];

  switch (config.metric) {
    case 'connection':
      return `网络连接已断开`;
    case 'sync':
      return `节点同步失败`;
    case 'tps':
      return `TPS ${operator} ${config.threshold}，当前值: ${formatNumber(currentValue)}`;
    case 'networkLatency':
      return `网络延迟 ${operator} ${config.threshold}ms，当前值: ${formatNumber(currentValue)}ms`;
    case 'memoryUsage':
      return `内存使用率 ${operator} ${config.threshold}%，当前值: ${formatPercent(currentValue)}`;
    case 'cpuUsage':
      return `CPU使用率 ${operator} ${config.threshold}%，当前值: ${formatPercent(currentValue)}`;
    case 'speed':
      return `同步速度 ${operator} ${config.threshold} blocks/s，当前值: ${formatNumber(currentValue)} blocks/s`;
    default:
      return `${config.name}: ${currentValue} ${operator} ${threshold}`;
  }
}

// 检查告警冷却时间
export function isAlertInCooldown(alertConfig: AlertConfig, cooldownPeriod: number): boolean {
  return Date.now() - alertConfig.lastTriggered < cooldownPeriod * 1000;
}

// 验证网络状态
export function validateNetworkStatus(status: any): status is NetworkStatus {
  return (
    typeof status.isConnected === 'boolean' &&
    typeof status.connectionTime === 'number' &&
    typeof status.lastHeartbeat === 'number' &&
    typeof status.peers === 'number' &&
    typeof status.nodeVersion === 'string' &&
    typeof status.networkName === 'string'
  );
}

// 验证区块信息
export function validateBlockInfo(block: any): block is BlockInfo {
  return (
    typeof block.height === 'number' &&
    typeof block.hash === 'string' &&
    typeof block.timestamp === 'number' &&
    typeof block.parentHash === 'string'
  );
}

// 验证同步状态
export function validateSyncStatus(sync: any): sync is SyncStatus {
  return (
    typeof sync.isSyncing === 'boolean' &&
    typeof sync.startingBlock === 'number' &&
    typeof sync.currentBlock === 'number' &&
    typeof sync.highestBlock === 'number'
  );
}

// 计算网络延迟
export function calculateNetworkLatency(startTime: number, endTime: number): number {
  return endTime - startTime;
}

// 计算平均值
export function calculateAverage(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

// 计算移动平均
export function calculateMovingAverage(values: number[], window: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const start = Math.max(0, i - window + 1);
    const windowValues = values.slice(start, i + 1);
    result.push(calculateAverage(windowValues));
  }
  return result;
}

// 获取状态颜色
export function getStatusColor(isConnected: boolean, isSyncing: boolean): string {
  if (!isConnected) return '#F44336'; // red
  if (isSyncing) return '#FF9800'; // orange
  return '#4CAF50'; // green
}

// 获取严重级别颜色
export function getSeverityColor(severity: string): string {
  const colors = {
    low: '#4CAF50',
    medium: '#FF9800',
    high: '#F44336',
    critical: '#9C27B0'
  };
  return colors[severity as keyof typeof colors] || '#757575';
}
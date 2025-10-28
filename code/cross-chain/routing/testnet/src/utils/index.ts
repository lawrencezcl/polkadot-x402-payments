/**
 * 路由系统工具函数
 */
import { RouteNode, RoutePath, MessageRouteRequest } from '../types';

/**
 * 计算两个节点之间的距离
 */
export function calculateNodeDistance(node1: RouteNode, node2: RouteNode): number {
  // 简化的距离计算 - 基于链类型和节点类型
  let distance = 0;
  
  // 相同链的距离
  if (node1.chainId === node2.chainId) {
    distance = 1;
  } else {
    // 不同链的距离
    const chainCompatibility = getChainCompatibility(node1.chainId, node2.chainId);
    distance = chainCompatibility ? 2 : 3;
  }
  
  // 根据节点类型调整距离
  const typeMultiplier = getNodeTypeMultiplier(node1.type, node2.type);
  distance *= typeMultiplier;
  
  return distance;
}

/**
 * 获取链兼容性
 */
function getChainCompatibility(chain1: string, chain2: string): boolean {
  const compatibleChains = [
    ['polkadot-testnet', 'sepolia'],
    ['sepolia', 'arbitrum-sepolia'],
    ['sepolia', 'optimism-sepolia'],
    ['arbitrum-sepolia', 'optimism-sepolia']
  ];
  
  return compatibleChains.some(pair => 
    (pair[0] === chain1 && pair[1] === chain2) ||
    (pair[0] === chain2 && pair[1] === chain1)
  );
}

/**
 * 获取节点类型乘数
 */
function getNodeTypeMultiplier(type1: RouteNode['type'], type2: RouteNode['type']): number {
  const compatiblePairs = [
    ['relay', 'bridge'],
    ['bridge', 'relay'],
    ['gateway', 'relay'],
    ['relay', 'gateway'],
    ['bridge', 'gateway'],
    ['gateway', 'bridge']
  ];
  
  const isCompatible = compatiblePairs.some(pair => 
    (pair[0] === type1 && pair[1] === type2) ||
    (pair[0] === type2 && pair[1] === type1)
  );
  
  return isCompatible ? 1 : 1.5;
}

/**
 * 验证路径的有效性
 */
export function validatePath(path: RoutePath): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  // 检查路径长度
  if (path.nodes.length === 0) {
    errors.push('路径不能为空');
  }
  
  if (path.nodes.length > 10) {
    errors.push('路径过长，最多允许10个节点');
  }
  
  // 检查节点状态
  const offlineNodes = path.nodes.filter(node => node.status !== 'online');
  if (offlineNodes.length > 0) {
    errors.push(`存在离线节点: ${offlineNodes.map(n => n.id).join(', ')}`);
  }
  
  // 检查节点健康度
  const unhealthyNodes = path.nodes.filter(node => node.health < 50);
  if (unhealthyNodes.length > 0) {
    errors.push(`存在不健康节点: ${unhealthyNodes.map(n => n.id).join(', ')}`);
  }
  
  // 检查成本
  if (path.totalCost < 0) {
    errors.push('路径成本不能为负数');
  }
  
  // 检查延迟
  if (path.totalLatency < 0) {
    errors.push('路径延迟不能为负数');
  }
  
  // 检查可靠性
  if (path.reliability < 0 || path.reliability > 1) {
    errors.push('路径可靠性必须在0-1之间');
  }
  
  // 检查吞吐量
  if (path.throughput < 0) {
    errors.push('路径吞吐量不能为负数');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * 计算路径评分
 */
export function calculatePathScore(
  path: RoutePath, 
  request: MessageRouteRequest,
  weights: {
    latency?: number;
    cost?: number;
    reliability?: number;
    throughput?: number;
  } = {}
): number {
  const defaultWeights = {
    latency: 0.3,
    cost: 0.25,
    reliability: 0.25,
    throughput: 0.2
  };
  
  const finalWeights = { ...defaultWeights, ...weights };
  
  // 延迟评分 (越低越好)
  const latencyScore = request.maxLatency ? 
    Math.max(0, 1 - path.totalLatency / request.maxLatency) : 
    Math.max(0, 1 - path.totalLatency / 300000); // 默认最大5分钟
  
  // 成本评分 (越低越好)
  const costScore = request.maxCost ? 
    Math.max(0, 1 - path.totalCost / request.maxCost) : 
    Math.max(0, 1 - path.totalCost / 1.0); // 默认最大1 ETH
  
  // 可靠性评分 (越高越好)
  const reliabilityScore = path.reliability;
  
  // 吞吐量评分 (越高越好)
  const throughputScore = Math.min(1, path.throughput / 1000); // 假设最大1000 TPS
  
  const totalScore = 
    latencyScore * finalWeights.latency +
    costScore * finalWeights.cost +
    reliabilityScore * finalWeights.reliability +
    throughputScore * finalWeights.throughput;
  
  return Math.max(0, Math.min(1, totalScore));
}

/**
 * 格式化时间
 */
export function formatDuration(milliseconds: number): string {
  if (milliseconds < 1000) {
    return `${milliseconds}ms`;
  } else if (milliseconds < 60000) {
    return `${(milliseconds / 1000).toFixed(1)}s`;
  } else if (milliseconds < 3600000) {
    return `${(milliseconds / 60000).toFixed(1)}m`;
  } else {
    return `${(milliseconds / 3600000).toFixed(1)}h`;
  }
}

/**
 * 格式化成本
 */
export function formatCost(cost: number, symbol: string = 'ETH'): string {
  if (cost < 0.001) {
    return `${(cost * 1000000).toFixed(0)} μ${symbol}`;
  } else if (cost < 1) {
    return `${(cost * 1000).toFixed(2)} m${symbol}`;
  } else {
    return `${cost.toFixed(4)} ${symbol}`;
  }
}

/**
 * 格式化百分比
 */
export function formatPercentage(value: number, decimals: number = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

/**
 * 生成唯一ID
 */
export function generateId(prefix: string = ''): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 9);
  return prefix ? `${prefix}_${timestamp}_${random}` : `${timestamp}_${random}`;
}

/**
 * 深度克隆对象
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  
  if (obj instanceof Date) {
    return new Date(obj.getTime()) as unknown as T;
  }
  
  if (obj instanceof Array) {
    return obj.map(item => deepClone(item)) as unknown as T;
  }
  
  if (typeof obj === 'object') {
    const clonedObj = {} as { [key: string]: any };
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        clonedObj[key] = deepClone(obj[key]);
      }
    }
    return clonedObj as T;
  }
  
  return obj;
}

/**
 * 节流函数
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;
  let lastExecTime = 0;
  
  return (...args: Parameters<T>) => {
    const currentTime = Date.now();
    
    if (currentTime - lastExecTime > delay) {
      func.apply(null, args);
      lastExecTime = currentTime;
    } else {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      
      timeoutId = setTimeout(() => {
        func.apply(null, args);
        lastExecTime = Date.now();
      }, delay - (currentTime - lastExecTime));
    }
  };
}

/**
 * 防抖函数
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func.apply(null, args), delay);
  };
}

/**
 * 重试函数
 */
export async function retry<T>(
  func: () => Promise<T>,
  maxAttempts: number = 3,
  delay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await func();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      if (attempt === maxAttempts) {
        throw lastError;
      }
      
      await new Promise(resolve => setTimeout(resolve, delay * attempt));
    }
  }
  
  throw lastError!;
}

/**
 * 超时Promise
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorMessage: string = 'Operation timed out'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(errorMessage));
      }, timeoutMs);
    })
  ]);
}

/**
 * 数组去重
 */
export function unique<T>(array: T[], key?: keyof T): T[] {
  if (!key) {
    return [...new Set(array)];
  }
  
  const seen = new Set();
  return array.filter(item => {
    const value = item[key];
    if (seen.has(value)) {
      return false;
    }
    seen.add(value);
    return true;
  });
}

/**
 * 分组数组
 */
export function groupBy<T>(
  array: T[],
  key: keyof T | ((item: T) => string)
): Record<string, T[]> {
  return array.reduce((groups, item) => {
    const groupKey = typeof key === 'function' ? key(item) : String(item[key]);
    
    if (!groups[groupKey]) {
      groups[groupKey] = [];
    }
    
    groups[groupKey].push(item);
    return groups;
  }, {} as Record<string, T[]>);
}

/**
 * 排序数组
 */
export function sortBy<T>(
  array: T[],
  key: keyof T | ((item: T) => number | string),
  order: 'asc' | 'desc' = 'asc'
): T[] {
  return [...array].sort((a, b) => {
    const aVal = typeof key === 'function' ? key(a) : a[key];
    const bVal = typeof key === 'function' ? key(b) : b[key];
    
    if (aVal < bVal) {
      return order === 'asc' ? -1 : 1;
    }
    if (aVal > bVal) {
      return order === 'asc' ? 1 : -1;
    }
    return 0;
  });
}

/**
 * 检查是否为有效的URL
 */
export function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * 检查是否为有效的链ID
 */
export function isValidChainId(chainId: string): boolean {
  const validChains = [
    'polkadot-testnet',
    'sepolia',
    'arbitrum-sepolia',
    'optimism-sepolia'
  ];
  
  return validChains.includes(chainId);
}

/**
 * 获取链显示名称
 */
export function getChainDisplayName(chainId: string): string {
  const displayNames: Record<string, string> = {
    'polkadot-testnet': 'Polkadot 测试网',
    'sepolia': '以太坊 Sepolia',
    'arbitrum-sepolia': 'Arbitrum Sepolia',
    'optimism-sepolia': 'Optimism Sepolia'
  };
  
  return displayNames[chainId] || chainId;
}

/**
 * 获取节点类型显示名称
 */
export function getNodeTypeDisplayName(type: RouteNode['type']): string {
  const displayNames: Record<RouteNode['type'], string> = {
    relay: '中继节点',
    bridge: '桥接节点',
    validator: '验证节点',
    gateway: '网关节点'
  };
  
  return displayNames[type];
}
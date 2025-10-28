/**
 * 跨链路由系统类型定义
 */

export interface ChainInfo {
  id: string;
  name: string;
  type: 'polkadot' | 'ethereum' | 'other';
  endpoint: string;
  chainId: number;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  blockTime: number;
  status: 'active' | 'inactive' | 'maintenance';
  health: number; // 0-100
  lastBlock: number;
  gasPrice?: number;
  throughput: number; // TPS
}

export interface RouteNode {
  id: string;
  chainId: string;
  type: 'relay' | 'bridge' | 'validator' | 'gateway';
  endpoint: string;
  status: 'online' | 'offline' | 'degraded';
  health: number; // 0-100
  latency: number; // ms
  throughput: number; // TPS
  load: number; // 0-100
  capacity: number; // max TPS
  cost: number; // transaction cost
  reliability: number; // 0-100
  lastUpdate: number;
  metadata?: Record<string, any>;
}

export interface RoutePath {
  id: string;
  sourceChain: string;
  destinationChain: string;
  nodes: RouteNode[];
  totalCost: number;
  totalLatency: number;
  reliability: number;
  throughput: number;
  estimatedTime: number;
  gasLimit: number;
  priority: number;
  status: 'active' | 'inactive' | 'blocked';
  createdAt: number;
  updatedAt: number;
}

export interface RoutingAlgorithm {
  name: string;
  version: string;
  description: string;
  parameters: Record<string, any>;
  enabled: boolean;
  weight: number;
}

export interface LoadBalancingStrategy {
  type: 'round-robin' | 'weighted' | 'least-connections' | 'latency-based' | 'cost-based';
  weights?: Record<string, number>;
  enabled: boolean;
}

export interface FailoverConfig {
  enabled: boolean;
  primaryPath: string;
  backupPaths: string[];
  healthCheckInterval: number;
  failureThreshold: number;
  recoveryThreshold: number;
  timeout: number;
  retryAttempts: number;
}

export interface RoutingMetrics {
  pathId: string;
  timestamp: number;
  latency: number;
  throughput: number;
  successRate: number;
  errorRate: number;
  cost: number;
  gasUsed: number;
  blockConfirmations: number;
  networkLoad: number;
  nodeHealth: Record<string, number>;
}

export interface MessageRouteRequest {
  id: string;
  sourceChain: string;
  destinationChain: string;
  messageType: 'transfer' | 'contract-call' | 'state-sync' | 'custom';
  payload: any;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  maxCost?: number;
  maxLatency?: number;
  deadline?: number;
  callback?: string;
  metadata?: Record<string, any>;
}

export interface MessageRouteResponse {
  routeId: string;
  path: RoutePath;
  estimatedCost: number;
  estimatedTime: number;
  confidence: number;
  alternatives?: RoutePath[];
  metadata?: Record<string, any>;
}

export interface RoutingConfig {
  algorithms: RoutingAlgorithm[];
  loadBalancing: LoadBalancingStrategy;
  failover: FailoverConfig;
  performance: {
    maxPaths: number;
    cacheTTL: number;
    healthCheckInterval: number;
    metricsRetention: number;
  };
  limits: {
    maxLatency: number;
    maxCost: number;
    maxRetries: number;
    concurrentRoutes: number;
  };
  monitoring: {
    enabled: boolean;
    metricsInterval: number;
    alertThresholds: {
      latency: number;
      errorRate: number;
      cost: number;
    };
  };
}

export interface RouteEvent {
  id: string;
  type: 'route-created' | 'route-completed' | 'route-failed' | 'node-offline' | 'node-online' | 'path-blocked';
  timestamp: number;
  routeId?: string;
  pathId?: string;
  nodeId?: string;
  data: Record<string, any>;
  severity: 'info' | 'warning' | 'error' | 'critical';
}

export interface PerformanceStats {
  totalRoutes: number;
  successfulRoutes: number;
  failedRoutes: number;
  averageLatency: number;
  averageCost: number;
  throughput: number;
  uptime: number;
  topPaths: Array<{
    pathId: string;
    usage: number;
    successRate: number;
  }>;
  nodeStats: Array<{
    nodeId: string;
    health: number;
    load: number;
    routes: number;
  }>;
}

export interface APIResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: number;
  requestId: string;
}

export interface WebSocketMessage {
  type: 'route-update' | 'metrics-update' | 'alert' | 'status';
  data: any;
  timestamp: number;
}
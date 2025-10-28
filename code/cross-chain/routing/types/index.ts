/**
 * 多链支付路由系统类型定义
 * 支持X402跨链支付路由的核心类型
 */

// 区块链网络类型
export enum ChainType {
  ETHEREUM = 'ethereum',
  POLKADOT = 'polkadot',
  BITCOIN = 'bitcoin',
  BSC = 'bsc',
  POLYGON = 'polygon',
  AVALANCHE = 'avalanche',
  COSMOS = 'cosmos',
  X402 = 'x402'
}

// 路由状态
export enum RouteStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  MAINTENANCE = 'maintenance',
  ERROR = 'error'
}

// 支付状态
export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

// 区块链网络配置
export interface ChainConfig {
  chainId: string;
  chainType: ChainType;
  name: string;
  rpcUrl: string;
  nativeCurrency: string;
  decimals: number;
  blockTime: number;
  status: RouteStatus;
  gasPrice: number;
  minTransactionFee: number;
  maxTransactionFee: number;
  bridgeContracts: Record<string, string>;
  xcmVersion?: string;
}

// 路由节点
export interface RouteNode {
  id: string;
  chainId: string;
  chainType: ChainType;
  address: string;
  status: RouteStatus;
  load: number;
  capacity: number;
  latency: number;
  successRate: number;
  fees: {
    base: number;
    variable: number;
    gas: number;
  };
  metadata: Record<string, any>;
}

// 路由路径
export interface RoutePath {
  id: string;
  sourceChain: string;
  destinationChain: string;
  nodes: RouteNode[];
  totalCost: number;
  estimatedTime: number;
  successProbability: number;
  riskScore: number;
  status: RouteStatus;
  createdAt: Date;
  updatedAt: Date;
}

// 支付请求
export interface PaymentRequest {
  id: string;
  sourceChain: string;
  destinationChain: string;
  amount: number;
  currency: string;
  recipient: string;
  metadata: Record<string, any>;
  priority: 'low' | 'medium' | 'high';
  maxFee?: number;
  deadline?: Date;
}

// 路由算法配置
export interface RoutingAlgorithm {
  name: string;
  version: string;
  parameters: Record<string, any>;
  weightFactors: {
    cost: number;
    time: number;
    reliability: number;
    liquidity: number;
  };
}

// 路由优化参数
export interface OptimizationParams {
  maxHops: number;
  maxCost: number;
  maxTime: number;
  minSuccessRate: number;
  riskTolerance: number;
  liquidityThreshold: number;
}

// 性能指标
export interface PerformanceMetrics {
  routeId: string;
  timestamp: Date;
  latency: number;
  throughput: number;
  successRate: number;
  errorRate: number;
  averageFee: number;
  totalTransactions: number;
  failedTransactions: number;
  averageConfirmationTime: number;
}

// 监控告警
export interface MonitoringAlert {
  id: string;
  type: 'performance' | 'error' | 'security' | 'capacity';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  routeId?: string;
  nodeId?: string;
  timestamp: Date;
  resolved: boolean;
  metadata: Record<string, any>;
}

// 动态路由策略
export interface DynamicRoutingStrategy {
  name: string;
  type: 'load_balancing' | 'cost_optimization' | 'speed_optimization' | 'reliability_focus';
  parameters: Record<string, any>;
  conditions: {
    loadThreshold: number;
    costThreshold: number;
    latencyThreshold: number;
    errorRateThreshold: number;
  };
}

// 路由配置
export interface RoutingConfig {
  algorithms: RoutingAlgorithm[];
  optimization: OptimizationParams;
  strategies: DynamicRoutingStrategy[];
  chains: Record<string, ChainConfig>;
  nodes: Record<string, RouteNode>;
  monitoring: {
    enabled: boolean;
    interval: number;
    alerts: boolean;
    retentionDays: number;
  };
  fallback: {
    enabled: boolean;
    maxRetries: number;
    retryDelay: number;
  };
}

// 路由决策
export interface RoutingDecision {
  requestId: string;
  selectedPath: RoutePath;
  alternativePaths: RoutePath[];
  decisionTime: number;
  algorithm: string;
  confidence: number;
  reasoning: string[];
}

// 跨链桥配置
export interface BridgeConfig {
  id: string;
  sourceChain: string;
  destinationChain: string;
  bridgeContract: string;
  minAmount: number;
  maxAmount: number;
  fee: number;
  estimatedTime: number;
  status: RouteStatus;
  supportedAssets: string[];
}

// X402特定配置
export interface X402Config {
  protocolVersion: string;
  supportedChains: string[];
  bridgeContracts: Record<string, string>;
  xcmPallets: Record<string, string>;
  feeCalculation: {
    baseFee: number;
    perByteFee: number;
    networkFee: number;
  };
}

// 路由统计
export interface RoutingStats {
  totalRoutes: number;
  activeRoutes: number;
  averageLatency: number;
  totalVolume: number;
  totalFees: number;
  successRate: number;
  topChains: { chainId: string; volume: number }[];
  topRoutes: { routeId: string; count: number }[];
}
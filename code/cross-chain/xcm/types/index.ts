/**
 * XCM跨链消息传输类型定义
 * 为X402支付系统提供完整的跨链通信类型支持
 */

// 基础消息类型
export interface XCMMessage {
  id: string;
  source: ChainLocation;
  destination: ChainLocation;
  type: MessageType;
  payload: any;
  timestamp: number;
  nonce: number;
  signature?: string;
  encrypted?: boolean;
  priority: MessagePriority;
  timeout: number;
  retryCount: number;
  maxRetries: number;
}

// 链位置定义
export interface ChainLocation {
  parachainId?: number;
  relayChain?: string;
  accountId: string;
  multilocation?: MultiLocation;
}

// 多位置定义
export interface MultiLocation {
  parents: number;
  interior: Interior;
}

// 内部位置
export interface Interior {
  x1?: X1;
  x2?: X2;
  x3?: X3;
}

// X1 位置
export interface X1 {
  parachain?: number;
  accountId32?: string;
  accountIndex64?: number;
  accountKey20?: string;
  palletInstance?: number;
  generalIndex?: number;
  generalKey?: string;
}

// X2 位置
export interface X2 {
  first: X1;
  second: X1;
}

// X3 位置
export interface X3 {
  first: X1;
  second: X1;
  third: X1;
}

// 消息类型枚举
export enum MessageType {
  PAYMENT_INITIATE = 'payment_initiate',
  PAYMENT_CONFIRM = 'payment_confirm',
  PAYMENT_COMPLETE = 'payment_complete',
  PAYMENT_CANCEL = 'payment_cancel',
  BALANCE_QUERY = 'balance_query',
  BALANCE_RESPONSE = 'balance_response',
  STATUS_UPDATE = 'status_update',
  HEARTBEAT = 'heartbeat',
  ERROR = 'error'
}

// 消息优先级
export enum MessagePriority {
  LOW = 1,
  NORMAL = 2,
  HIGH = 3,
  CRITICAL = 4
}

// 消息状态
export enum MessageStatus {
  PENDING = 'pending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  CONFIRMED = 'confirmed',
  FAILED = 'failed',
  TIMEOUT = 'timeout',
  CANCELLED = 'cancelled'
}

// 加密配置
export interface EncryptionConfig {
  algorithm: string;
  keySize: number;
  ivSize: number;
  mode: string;
  padding: string;
}

// 签名配置
export interface SignatureConfig {
  algorithm: string;
  curve: string;
  hashAlgorithm: string;
  keySize: number;
}

// 路由配置
export interface RouteConfig {
  source: ChainLocation;
  destination: ChainLocation;
  path: ChainLocation[];
  weight: number;
  latency: number;
  reliability: number;
  cost: number;
}

// 消息跟踪
export interface MessageTracking {
  messageId: string;
  status: MessageStatus;
  timestamp: number;
  events: TrackingEvent[];
  retries: number;
  lastError?: string;
}

// 跟踪事件
export interface TrackingEvent {
  id: string;
  type: string;
  timestamp: number;
  data: any;
  location?: string;
}

// 跨链配置
export interface CrossChainConfig {
  chains: Map<string, ChainConfig>;
  routes: Map<string, RouteConfig>;
  encryption: EncryptionConfig;
  signature: SignatureConfig;
  monitoring: MonitoringConfig;
}

// 链配置
export interface ChainConfig {
  id: string;
  name: string;
  type: 'relay' | 'parachain';
  endpoint: string;
  wsEndpoint: string;
  ss58Format: number;
  decimals: number;
  token: string;
  blockTime: number;
  finality: number;
  maxMessageSize: number;
  supportedAssets: string[];
}

// 监控配置
export interface MonitoringConfig {
  enabled: boolean;
  interval: number;
  retention: number;
  alertThresholds: AlertThresholds;
}

// 告警阈值
export interface AlertThresholds {
  latency: number;
  failureRate: number;
  queueSize: number;
  errorRate: number;
}

// 路由器接口
export interface MessageRouter {
  route(message: XCMMessage): Promise<RouteResult>;
  addRoute(route: RouteConfig): void;
  removeRoute(routeId: string): void;
  getRoutes(): RouteConfig[];
  optimizeRoutes(): void;
}

// 路由结果
export interface RouteResult {
  success: boolean;
  routeId?: string;
  estimatedLatency?: number;
  cost?: number;
  error?: string;
}

// 加密服务接口
export interface EncryptionService {
  encrypt(data: any, key: string): Promise<string>;
  decrypt(data: string, key: string): Promise<any>;
  generateKey(): Promise<string>;
  rotateKeys(): Promise<void>;
}

// 签名服务接口
export interface SignatureService {
  sign(message: XCMMessage, privateKey: string): Promise<string>;
  verify(message: XCMMessage, signature: string, publicKey: string): Promise<boolean>;
  generateKeyPair(): Promise<KeyPair>;
}

// 密钥对
export interface KeyPair {
  publicKey: string;
  privateKey: string;
}

// 跟踪服务接口
export interface TrackingService {
  track(message: XCMMessage): Promise<void>;
  updateStatus(messageId: string, status: MessageStatus, data?: any): Promise<void>;
  getTracking(messageId: string): Promise<MessageTracking>;
  getTrackingHistory(filters?: TrackingFilters): Promise<MessageTracking[]>;
}

// 跟踪过滤器
export interface TrackingFilters {
  status?: MessageStatus[];
  source?: string;
  destination?: string;
  timeRange?: TimeRange;
  messageType?: MessageType;
}

// 时间范围
export interface TimeRange {
  start: number;
  end: number;
}

// 监控服务接口
export interface MonitoringService {
  getMetrics(): Promise<Metrics>;
  getAlerts(): Promise<Alert[]>;
  getDashboardData(): Promise<DashboardData>;
  startMonitoring(): void;
  stopMonitoring(): void;
}

// 指标
export interface Metrics {
  totalMessages: number;
  successfulMessages: number;
  failedMessages: number;
  averageLatency: number;
  currentQueueSize: number;
  throughput: number;
  errorRate: number;
  chainHealth: Map<string, ChainHealth>;
}

// 链健康状态
export interface ChainHealth {
  chainId: string;
  status: 'healthy' | 'degraded' | 'down';
  lastBlock: number;
  latency: number;
  errorRate: number;
}

// 告警
export interface Alert {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  timestamp: number;
  resolved: boolean;
  chainId?: string;
}

// 仪表板数据
export interface DashboardData {
  overview: Metrics;
  chains: ChainStatus[];
  recentMessages: XCMMessage[];
  alerts: Alert[];
  performance: PerformanceMetrics;
}

// 链状态
export interface ChainStatus {
  chainId: string;
  name: string;
  status: 'online' | 'offline' | 'syncing';
  blockNumber: number;
  lastUpdate: number;
  messageCount: number;
  errorRate: number;
}

// 性能指标
export interface PerformanceMetrics {
  throughput: number[];
  latency: number[];
  errorRate: number[];
  queueSize: number[];
  timestamp: number[];
}

// 错误类型
export enum XCMErrorType {
  ROUTING_ERROR = 'routing_error',
  ENCRYPTION_ERROR = 'encryption_error',
  SIGNATURE_ERROR = 'signature_error',
  TIMEOUT_ERROR = 'timeout_error',
  NETWORK_ERROR = 'network_error',
  VALIDATION_ERROR = 'validation_error'
}

// XCM错误
export interface XCMError {
  type: XCMErrorType;
  message: string;
  code: string;
  details?: any;
  timestamp: number;
  messageId?: string;
}
/**
 * XCM (Cross-Consensus Message) 跨链消息协议类型定义
 * 基于Polkadot XCM v3规范实现
 */

import { X402PaymentRequest, X402PaymentResponse } from '../../types';

/**
 * XCM消息版本枚举
 */
export enum XCMVersion {
  V2 = 2,
  V3 = 3
}

/**
 * 消息类型枚举
 */
export enum XCMMessageType {
  PAYMENT_REQUEST = 'payment_request',
  PAYMENT_RESPONSE = 'payment_response',
  PAYMENT_SETTLEMENT = 'payment_settlement',
  PAYMENT_CONFIRMATION = 'payment_confirmation',
  ERROR_NOTIFICATION = 'error_notification',
  HEARTBEAT = 'heartbeat'
}

/**
 * 链类型枚举
 */
export enum ChainType {
  PARACHAIN = 'parachain',
  RELAYCHAIN = 'relaychain',
  EVM = 'evm',
  EXTERNAL = 'external'
}

/**
 * XCM消息格式
 */
export interface XCMMessage {
  /** 消息版本 */
  version: XCMVersion;
  /** 消息ID */
  id: string;
  /** 源链信息 */
  source: {
    chainId: string;
    chainType: ChainType;
    endpoint: string;
    accountId: string;
  };
  /** 目标链信息 */
  destination: {
    chainId: string;
    chainType: ChainType;
    endpoint: string;
    accountId: string;
  };
  /** 消息类型 */
  type: XCMMessageType;
  /** 消息内容 */
  payload: X402PaymentRequest | X402PaymentResponse | XCMSettlement | XCMError | XCMHeartbeat;
  /** 时间戳 */
  timestamp: number;
  /** 过期时间 */
  expiresAt?: number;
  /** 优先级 (1-255, 255最高) */
  priority: number;
  /** 消息选项 */
  options?: {
    requireDelivery?: boolean;
    requireExecution?: boolean;
    async?: boolean;
    bridgeId?: string;
    feeToken?: string;
  };
}

/**
 * XCM结算消息
 */
export interface XCMSettlement {
  /** 结算ID */
  settlementId: string;
  /** 原始消息ID */
  originalMessageId: string;
  /** 结算状态 */
  status: 'pending' | 'confirmed' | 'failed' | 'expired';
  /** 源链交易信息 */
  sourceTransaction?: {
    hash: string;
    blockNumber: number;
    timestamp: number;
  };
  /** 目标链交易信息 */
  destinationTransaction?: {
    hash: string;
    blockNumber: number;
    timestamp: number;
  };
  /** 结算详情 */
  details: {
    amount: string;
    asset: string;
    sourceNetwork: string;
    destinationNetwork: string;
    fee: string;
    feeAsset: string;
  };
  /** 跨链证明 */
  proof?: {
    proofData: string;
    proofHash: string;
    verificationEndpoint: string;
  };
}

/**
 * XCM错误消息
 */
export interface XCMError {
  /** 错误代码 */
  code: string;
  /** 错误消息 */
  message: string;
  /** 错误详情 */
  details?: Record<string, any>;
  /** 关联消息ID */
  relatedMessageId?: string;
  /** 错误链信息 */
  chainInfo?: {
    chainId: string;
    chainType: ChainType;
  };
}

/**
 * XCM心跳消息
 */
export interface XCMHeartbeat {
  /** 节点ID */
  nodeId: string;
  /** 链ID */
  chainId: string;
  /** 链类型 */
  chainType: ChainType;
  /** 节点状态 */
  status: 'online' | 'offline' | 'syncing';
  /** 区块高度 */
  blockNumber?: number;
  /** 最后区块哈希 */
  lastBlockHash?: string;
  /** 节点信息 */
  nodeInfo?: {
    version: string;
    capabilities: string[];
    load: number;
  };
}

/**
 * XCM路由配置
 */
export interface XCMRouteConfig {
  /** 路由ID */
  routeId: string;
  /** 源链ID */
  sourceChainId: string;
  /** 目标链ID */
  destinationChainId: string;
  /** 路由状态 */
  status: 'active' | 'inactive' | 'maintenance';
  /** 路由权重 (0-100) */
  weight: number;
  /** 延迟阈值 (毫秒) */
  latencyThreshold: number;
  /** 成功率阈值 (0-100) */
  successRateThreshold: number;
  /** 费用配置 */
  fees: {
    baseFee: string;
    perWeightFee: string;
    minimumFee: string;
    token: string;
  };
  /** 验证器端点 */
  validatorEndpoints: string[];
  /** 备份路由 */
  fallbackRoutes?: string[];
  /** 最后更新时间 */
  lastUpdated: number;
}

/**
 * XCM消息跟踪
 */
export interface XCMMessageTracking {
  /** 消息ID */
  messageId: string;
  /** 跟踪状态 */
  status: 'created' | 'routed' | 'delivered' | 'executed' | 'failed' | 'expired';
  /** 路由路径 */
  route: {
    routeId: string;
    hops: XCMHop[];
  };
  /** 时间线 */
  timeline: XCMTimelineEvent[];
  /** 当前状态 */
  currentState: {
    location: string;
    timestamp: number;
    description: string;
  };
  /** 性能指标 */
  metrics: {
    latency: number;
    deliveryTime: number;
    executionTime: number;
    gasUsed?: string;
    feePaid?: string;
  };
  /** 错误信息 */
  error?: {
    code: string;
    message: string;
    timestamp: number;
  };
}

/**
 * XCM路由跳点
 */
export interface XCMHop {
  /** 跳点ID */
  hopId: string;
  /** 链ID */
  chainId: string;
  /** 链类型 */
  chainType: ChainType;
  /** 入口点 */
  entryPoint: string;
  /** 出口点 */
  exitPoint: string;
  /** 预期延迟 */
  expectedLatency: number;
  /** 费用 */
  fee: string;
  /** 状态 */
  status: 'pending' | 'active' | 'completed' | 'failed';
}

/**
 * XCM时间线事件
 */
export interface XCMTimelineEvent {
  /** 事件类型 */
  type: 'created' | 'routed' | 'delivered' | 'executed' | 'failed' | 'confirmed';
  /** 时间戳 */
  timestamp: number;
  /** 位置 */
  location: string;
  /** 描述 */
  description: string;
  /** 附加数据 */
  data?: Record<string, any>;
}

/**
 * XCM加密配置
 */
export interface XCMEncryptionConfig {
  /** 加密算法 */
  algorithm: 'AES-256-GCM' | 'ChaCha20-Poly1305';
  /** 密钥派生函数 */
  kdf: 'PBKDF2' | 'scrypt' | 'Argon2';
  /** 密钥长度 */
  keyLength: number;
  /** 盐长度 */
  saltLength: number;
  /** 迭代次数 */
  iterations?: number;
  /** 内存参数 (Argon2) */
  memory?: number;
  /** 并行度参数 (Argon2) */
  parallelism?: number;
}

/**
 * XCM签名配置
 */
export interface XCMSignatureConfig {
  /** 签名算法 */
  algorithm: 'Ed25519' | 'Sr25519' | 'ECDSA' | 'RSA-PSS';
  /** 曲线类型 (ECDSA) */
  curve?: 'secp256k1' | 'secp256r1';
  /** 哈希算法 */
  hash: 'SHA-256' | 'SHA-512' | 'Blake2b' | 'Keccak256';
  /** 密钥强度 */
  keyStrength: 256 | 384 | 521 | 1024;
}

/**
 * XCM密钥管理
 */
export interface XCMKeyManagement {
  /** 密钥ID */
  keyId: string;
  /** 密钥类型 */
  type: 'encryption' | 'signature';
  /** 公钥 */
  publicKey: string;
  /** 私钥 (加密存储) */
  encryptedPrivateKey: string;
  /** 密钥版本 */
  version: number;
  /** 创建时间 */
  createdAt: number;
  /** 过期时间 */
  expiresAt?: number;
  /** 状态 */
  status: 'active' | 'inactive' | 'revoked';
  /** 使用统计 */
  usage: {
    lastUsed: number;
    useCount: number;
    maxUses?: number;
  };
}

/**
 * XCM跨链支付协调器配置
 */
export interface XCMCoordinatorConfig {
  /** 协调器ID */
  coordinatorId: string;
  /** 支持的链 */
  supportedChains: string[];
  /** 路由配置 */
  routes: XCMRouteConfig[];
  /** 加密配置 */
  encryption: XCMEncryptionConfig;
  /** 签名配置 */
  signature: XCMSignatureConfig;
  /** 消息队列配置 */
  messageQueue: {
    maxSize: number;
    batchSize: number;
    flushInterval: number;
    retryPolicy: {
      maxRetries: number;
      backoffMultiplier: number;
      maxBackoff: number;
    };
  };
  /** 监控配置 */
  monitoring: {
    enableMetrics: boolean;
    metricsInterval: number;
    alertThresholds: {
      latency: number;
      errorRate: number;
      queueSize: number;
    };
  };
  /** 安全配置 */
  security: {
    enableMessageSigning: boolean;
    enableMessageEncryption: boolean;
    keyRotationInterval: number;
    enableAudit: boolean;
  };
}

/**
 * XCM跨链支付会话
 */
export interface XCMPaymentSession {
  /** 会话ID */
  sessionId: string;
  /** 原始支付请求 */
  originalPayment: X402PaymentRequest;
  /** 源链信息 */
  sourceChain: {
    chainId: string;
    chainType: ChainType;
    endpoint: string;
    accountId: string;
  };
  /** 目标链信息 */
  destinationChain: {
    chainId: string;
    chainType: ChainType;
    endpoint: string;
    accountId: string;
  };
  /** 跨链消息 */
  messages: XCMMessage[];
  /** 当前状态 */
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'expired';
  /** 创建时间 */
  createdAt: number;
  /** 最后更新时间 */
  updatedAt: number;
  /** 过期时间 */
  expiresAt: number;
  /** 结算信息 */
  settlement?: XCMSettlement;
  /** 错误信息 */
  error?: XCMError;
}

/**
 * XCM验证结果
 */
export interface XCMValidationResult {
  /** 验证是否通过 */
  valid: boolean;
  /** 错误信息 */
  errors: string[];
  /** 警告信息 */
  warnings: string[];
  /** 验证详情 */
  details?: Record<string, any>;
  /** 性能指标 */
  metrics?: {
    verificationTime: number;
    signatureValidationTime: number;
    decryptionTime: number;
  };
}

/**
 * XCM统计信息
 */
export interface XCMStatistics {
  /** 消息统计 */
  messages: {
    totalSent: number;
    totalReceived: number;
    totalFailed: number;
    averageLatency: number;
    successRate: number;
  };
  /** 路由统计 */
  routes: {
    activeRoutes: number;
    totalRoutes: number;
    averageLatency: number;
    successRate: number;
  };
  /** 链统计 */
  chains: {
    supportedChains: number;
    activeChains: number;
    totalTransactions: number;
  };
  /** 时间范围 */
  timeRange: {
    start: number;
    end: number;
  };
}
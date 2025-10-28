/**
 * 消息签名和验证系统 - 类型定义
 * 包含所有签名验证相关的类型和接口
 */

/**
 * 签名算法类型
 */
export enum SignatureAlgorithm {
  ECDSA_SECP256K1 = 'ecdsa-secp256k1',
  ED25519 = 'ed25519',
  SR25519 = 'sr25519',
  MULTI_ECDSA = 'multi-ecdsa',
  BLS12_381 = 'bls12-381'
}

/**
 * 加密算法类型
 */
export enum EncryptionAlgorithm {
  AES_256_GCM = 'aes-256-gcm',
  CHACHA20_POLY1305 = 'chacha20-poly1305',
  RSA_OAEP = 'rsa-oaep',
  ECIES = 'ecies'
}

/**
 * 密钥类型
 */
export enum KeyType {
  PUBLIC = 'public',
  PRIVATE = 'private',
  SHARED = 'shared',
  MULTISIG = 'multisig'
}

/**
 * 消息类型
 */
export enum MessageType {
  TRANSFER = 'transfer',
  GOVERNANCE = 'governance',
  STATE_SYNC = 'state-sync',
  HEARTBEAT = 'heartbeat',
  CUSTOM = 'custom'
}

/**
 * 签名状态
 */
export enum SignatureStatus {
  PENDING = 'pending',
  PARTIAL = 'partial',
  COMPLETE = 'complete',
  INVALID = 'invalid',
  EXPIRED = 'expired'
}

/**
 * 密钥接口
 */
export interface Key {
  id: string;
  type: KeyType;
  algorithm: SignatureAlgorithm;
  publicKey: string;
  privateKey?: string;
  metadata: Record<string, any>;
  createdAt: Date;
  expiresAt?: Date;
}

/**
 * 多签配置
 */
export interface MultisigConfig {
  threshold: number;
  totalSigners: number;
  timeout: number; // 秒
  retryPolicy: {
    maxRetries: number;
    backoffMs: number;
  };
}

/**
 * 签名请求
 */
export interface SignatureRequest {
  id: string;
  message: string;
  messageType: MessageType;
  signers: string[];
  threshold: number;
  timeout: number;
  metadata: Record<string, any>;
  createdAt: Date;
}

/**
 * 签名响应
 */
export interface SignatureResponse {
  requestId: string;
  signerId: string;
  signature: string;
  publicKey: string;
  timestamp: Date;
  status: SignatureStatus;
}

/**
 * 完整签名
 */
export interface CompleteSignature {
  requestId: string;
  message: string;
  messageType: MessageType;
  signatures: SignatureResponse[];
  threshold: number;
  valid: boolean;
  verifiedAt: Date;
}

/**
 * 加密消息
 */
export interface EncryptedMessage {
  id: string;
  ciphertext: string;
  iv: string;
  authTag: string;
  algorithm: EncryptionAlgorithm;
  recipients: string[];
  sender: string;
  timestamp: Date;
  metadata: Record<string, any>;
}

/**
 * 解密消息
 */
export interface DecryptedMessage {
  id: string;
  plaintext: string;
  sender: string;
  timestamp: Date;
  metadata: Record<string, any>;
}

/**
 * 重放攻击防护配置
 */
export interface ReplayProtectionConfig {
  maxAge: number; // 消息最大生存时间（秒）
  cacheSize: number; // 缓存大小
  cleanupInterval: number; // 清理间隔（秒）
  nonceLength: number; // 随机数长度
}

/**
 * 消息完整性验证结果
 */
export interface IntegrityResult {
  valid: boolean;
  messageId: string;
  checks: {
    signature: boolean;
    hash: boolean;
    timestamp: boolean;
    nonce: boolean;
  };
  errors: string[];
  verifiedAt: Date;
}

/**
 * 审计日志条目
 */
export interface AuditLogEntry {
  id: string;
  timestamp: Date;
  operation: string;
  userId: string;
  details: Record<string, any>;
  result: 'success' | 'failure';
  ipAddress?: string;
  userAgent?: string;
}

/**
 * 审计过滤器
 */
export interface AuditFilter {
  startDate?: Date;
  endDate?: Date;
  userId?: string;
  operation?: string;
  result?: 'success' | 'failure';
  limit?: number;
  offset?: number;
}

/**
 * 性能指标
 */
export interface PerformanceMetrics {
  signatureTime: number;
  verificationTime: number;
  encryptionTime: number;
  decryptionTime: number;
  throughput: number;
  errorRate: number;
}

/**
 * 系统配置
 */
export interface SystemConfig {
  algorithms: {
    signature: SignatureAlgorithm;
    encryption: EncryptionAlgorithm;
  };
  multisig: MultisigConfig;
  replayProtection: ReplayProtectionConfig;
  performance: {
    batchSize: number;
    parallelLimit: number;
    timeout: number;
  };
  security: {
    minKeyLength: number;
    maxMessageSize: number;
    requireTimestamp: boolean;
    strictValidation: boolean;
  };
}
/**
 * 消息签名和验证系统 - 配置文件
 * 包含系统默认配置和常量
 */

import { SystemConfig, SignatureAlgorithm, EncryptionAlgorithm } from './types';

/**
 * 默认系统配置
 */
export const DEFAULT_CONFIG: SystemConfig = {
  algorithms: {
    signature: SignatureAlgorithm.ECDSA_SECP256K1,
    encryption: EncryptionAlgorithm.AES_256_GCM
  },
  
  multisig: {
    threshold: 2,
    totalSigners: 3,
    timeout: 300000, // 5分钟
    retryPolicy: {
      maxRetries: 3,
      backoffMs: 1000
    }
  },
  
  replayProtection: {
    maxAge: 3600000, // 1小时
    cacheSize: 10000,
    cleanupInterval: 600000, // 10分钟
    nonceLength: 32
  },
  
  performance: {
    batchSize: 100,
    parallelLimit: 10,
    timeout: 30000
  },
  
  security: {
    minKeyLength: 256,
    maxMessageSize: 1048576, // 1MB
    requireTimestamp: true,
    strictValidation: true
  }
};

/**
 * 环境特定配置
 */
export const TESTNET_CONFIG: SystemConfig = {
  ...DEFAULT_CONFIG,
  algorithms: {
    signature: SignatureAlgorithm.ECDSA_SECP256K1,
    encryption: EncryptionAlgorithm.AES_256_GCM
  },
  multisig: {
    threshold: 2,
    totalSigners: 3,
    timeout: 180000, // 3分钟（测试环境更快）
    retryPolicy: {
      maxRetries: 2,
      backoffMs: 500
    }
  },
  replayProtection: {
    maxAge: 1800000, // 30分钟
    cacheSize: 5000,
    cleanupInterval: 300000, // 5分钟
    nonceLength: 16
  },
  performance: {
    batchSize: 50,
    parallelLimit: 5,
    timeout: 15000
  },
  security: {
    minKeyLength: 128,
    maxMessageSize: 524288, // 512KB
    requireTimestamp: true,
    strictValidation: false // 测试环境放宽验证
  }
};

/**
 * 生产环境配置
 */
export const MAINNET_CONFIG: SystemConfig = {
  ...DEFAULT_CONFIG,
  algorithms: {
    signature: SignatureAlgorithm.BLS12_381,
    encryption: EncryptionAlgorithm.AES_256_GCM
  },
  multisig: {
    threshold: 3,
    totalSigners: 5,
    timeout: 600000, // 10分钟
    retryPolicy: {
      maxRetries: 5,
      backoffMs: 2000
    }
  },
  replayProtection: {
    maxAge: 3600000, // 1小时
    cacheSize: 50000,
    cleanupInterval: 600000, // 10分钟
    nonceLength: 32
  },
  performance: {
    batchSize: 200,
    parallelLimit: 20,
    timeout: 60000
  },
  security: {
    minKeyLength: 256,
    maxMessageSize: 1048576, // 1MB
    requireTimestamp: true,
    strictValidation: true
  }
};

/**
 * 错误消息常量
 */
export const ERROR_MESSAGES = {
  INVALID_KEY: '无效的密钥',
  INVALID_SIGNATURE: '无效的签名',
  INVALID_MESSAGE: '无效的消息',
  SIGNATURE_EXPIRED: '签名已过期',
  INSUFFICIENT_SIGNATURES: '签名数量不足',
  DUPLICATE_SIGNATURE: '重复的签名',
  REPLAY_ATTACK_DETECTED: '检测到重放攻击',
  ENCRYPTION_FAILED: '加密失败',
  DECRYPTION_FAILED: '解密失败',
  INVALID_NONCE: '无效的随机数',
  TIMESTAMP_TOO_OLD: '时间戳太旧',
  TIMESTAMP_TOO_NEW: '时间戳太新',
  KEY_NOT_FOUND: '密钥未找到',
  ACCESS_DENIED: '访问被拒绝',
  VALIDATION_FAILED: '验证失败'
} as const;

/**
 * 成功消息常量
 */
export const SUCCESS_MESSAGES = {
  KEY_GENERATED: '密钥生成成功',
  MESSAGE_SIGNED: '消息签名成功',
  MESSAGE_VERIFIED: '消息验证成功',
  MESSAGE_ENCRYPTED: '消息加密成功',
  MESSAGE_DECRYPTED: '消息解密成功',
  MULTISIG_COMPLETE: '多签完成',
  AUDIT_LOGGED: '审计日志记录成功'
} as const;

/**
 * 操作类型常量
 */
export const OPERATIONS = {
  KEY_GENERATE: 'key_generate',
  KEY_IMPORT: 'key_import',
  KEY_EXPORT: 'key_export',
  KEY_DELETE: 'key_delete',
  MESSAGE_SIGN: 'message_sign',
  MESSAGE_VERIFY: 'message_verify',
  MESSAGE_ENCRYPT: 'message_encrypt',
  MESSAGE_DECRYPT: 'message_decrypt',
  MULTISIG_CREATE: 'multisig_create',
  MULTISIG_SIGN: 'multisig_sign',
  MULTISIG_COMPLETE: 'multisig_complete',
  AUDIT_QUERY: 'audit_query',
  AUDIT_EXPORT: 'audit_export'
} as const;

/**
 * 缓存键前缀
 */
export const CACHE_PREFIXES = {
  MESSAGE_CACHE: 'msg:',
  SIGNATURE_CACHE: 'sig:',
  KEY_CACHE: 'key:',
  NONCE_CACHE: 'nonce:',
  AUDIT_CACHE: 'audit:'
} as const;

/**
 * 默认密钥元数据
 */
export const DEFAULT_KEY_METADATA = {
  version: '1.0.0',
  createdBy: 'system',
  usage: 'general',
  securityLevel: 'standard'
} as const;

/**
 * 消息类型映射
 */
export const MESSAGE_TYPE_LABELS = {
  [MessageType.TRANSFER]: '转账',
  [MessageType.GOVERNANCE]: '治理',
  [MessageType.STATE_SYNC]: '状态同步',
  [MessageType.HEARTBEAT]: '心跳',
  [MessageType.CUSTOM]: '自定义'
} as const;

/**
 * 签名状态标签
 */
export const SIGNATURE_STATUS_LABELS = {
  [SignatureStatus.PENDING]: '待签名',
  [SignatureStatus.PARTIAL]: '部分签名',
  [SignatureStatus.COMPLETE]: '已完成',
  [SignatureStatus.INVALID]: '无效',
  [SignatureStatus.EXPIRED]: '已过期'
} as const;
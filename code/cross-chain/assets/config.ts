/**
 * 跨链资产转移配置文件
 */

import { ChainConfig } from './types';

export const TRANSFER_CONFIG = {
  // 转移超时时间（毫秒）
  TRANSFER_TIMEOUT: 30 * 60 * 1000, // 30分钟
  
  // 锁定超时时间（毫秒）
  LOCK_TIMEOUT: 5 * 60 * 1000, // 5分钟
  
  // 验证超时时间（毫秒）
  VERIFY_TIMEOUT: 10 * 60 * 1000, // 10分钟
  
  // 重试配置
  MAX_RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 5000, // 5秒
  
  // 状态检查间隔
  STATUS_CHECK_INTERVAL: 30000, // 30秒
  
  // 监控配置
  MONITORING_INTERVAL: 10000, // 10秒
  
  // 批处理大小
  BATCH_SIZE: 100,
  
  // 缓存配置
  CACHE_TTL: 5 * 60 * 1000, // 5分钟
  
  // Gas配置
  GAS_MULTIPLIER: 1.2,
  MAX_GAS_PRICE: 100 * 10**9, // 100 Gwei
  
  // 最小转移金额
  MIN_TRANSFER_AMOUNT: '0.001',
  
  // 最大转移金额
  MAX_TRANSFER_AMOUNT: '1000000'
};

export const CHAIN_CONFIGS: Record<number, ChainConfig> = {
  1: {
    chainId: 1,
    name: 'Ethereum Mainnet',
    rpcUrl: 'https://mainnet.infura.io/v3/YOUR_INFURA_KEY',
    bridgeContract: '0x1234567890123456789012345678901234567890',
    tokenContract: '0x0987654321098765432109876543210987654321',
    confirmations: 12,
    blockTime: 12,
    nativeCurrency: 'ETH'
  },
  137: {
    chainId: 137,
    name: 'Polygon Mainnet',
    rpcUrl: 'https://polygon-rpc.com',
    bridgeContract: '0x1234567890123456789012345678901234567890',
    tokenContract: '0x0987654321098765432109876543210987654321',
    confirmations: 12,
    blockTime: 2,
    nativeCurrency: 'MATIC'
  },
  42161: {
    chainId: 42161,
    name: 'Arbitrum One',
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    bridgeContract: '0x1234567890123456789012345678901234567890',
    tokenContract: '0x0987654321098765432109876543210987654321',
    confirmations: 20,
    blockTime: 1,
    nativeCurrency: 'ETH'
  }
};

export const SUPPORTED_ASSETS = {
  ETH: {
    symbol: 'ETH',
    decimals: 18,
    chainId: 1,
    minAmount: '0.001',
    maxAmount: '1000'
  },
  MATIC: {
    symbol: 'MATIC',
    decimals: 18,
    chainId: 137,
    minAmount: '1',
    maxAmount: '100000'
  },
  USDC: {
    symbol: 'USDC',
    decimals: 6,
    contractAddress: '0xA0b86a33E6441e6C31EdaE3Fe9BFD8d0e71b2D5f',
    chainId: 1,
    minAmount: '10',
    maxAmount: '100000'
  }
};

export const X402_CONFIG = {
  // X402支付配置
  PAYMENT_TIMEOUT: 15 * 60 * 1000, // 15分钟
  PAYMENT_CONFIRMATIONS: 6,
  PAYMENT_RETRY_ATTEMPTS: 3,
  
  // 支付验证配置
  VALIDATION_DELAY: 1000, // 1秒
  MAX_VALIDATION_ATTEMPTS: 30,
  
  // 费用配置
  BRIDGE_FEE_RATE: 0.001, // 0.1%
  MIN_BRIDGE_FEE: '0.001',
  MAX_BRIDGE_FEE: '10'
};

export const MONITORING_CONFIG = {
  // 监控配置
  ENABLE_METRICS: true,
  METRICS_RETENTION: 24 * 60 * 60 * 1000, // 24小时
  
  // 告警配置
  ALERT_THRESHOLDS: {
    FAILED_TRANSFER_RATE: 0.05, // 5%
    AVERAGE_TRANSFER_TIME: 10 * 60 * 1000, // 10分钟
    PENDING_TRANSFER_COUNT: 100
  },
  
  // 日志配置
  LOG_LEVEL: 'info',
  LOG_RETENTION: 7 * 24 * 60 * 60 * 1000 // 7天
};

export const SECURITY_CONFIG = {
  // 安全配置
  MAX_CONCURRENT_TRANSFERS: 1000,
  RATE_LIMIT_PER_MINUTE: 100,
  SIGNATURE_VALIDATION: true,
  NONCE_VALIDATION: true,
  
  // 防重放攻击
  NONCE_TTL: 10 * 60 * 1000, // 10分钟
  MAX_NONCE_AGE: 60 * 60 * 1000, // 1小时
  
  // 加密配置
  ENCRYPTION_ALGORITHM: 'aes-256-gcm',
  KEY_DERIVATION_ROUNDS: 100000
};

export const RECOVERY_CONFIG = {
  // 恢复配置
  AUTO_RECOVERY: true,
  MANUAL_RECOVERY_REQUIRED: false,
  
  // 重试策略
  EXPONENTIAL_BACKOFF: true,
  BASE_RETRY_DELAY: 5000, // 5秒
  MAX_RETRY_DELAY: 300000, // 5分钟
  
  // 恢复动作
  ENABLE_REFUND: true,
  ENABLE_ESCALATION: true,
  ESCALATION_DELAY: 60 * 60 * 1000 // 1小时
};
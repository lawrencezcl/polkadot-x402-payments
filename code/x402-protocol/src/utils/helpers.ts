/**
 * X402工具函数
 * 提供常用的工具函数和辅助功能
 */

import { X402Config, X402PaymentRequest, X402PaymentOffer } from '../types';

/**
 * 验证配置
 */
export function validateConfig(config: Partial<X402Config>): X402Config {
  const errors: string[] = [];

  if (!config.defaultNetwork) {
    errors.push('defaultNetwork is required');
  }

  if (!config.defaultAsset) {
    errors.push('defaultAsset is required');
  }

  if (!config.payeeAddress) {
    errors.push('payeeAddress is required');
  }

  if (!config.facilitatorEndpoints || config.facilitatorEndpoints.length === 0) {
    errors.push('facilitatorEndpoints is required');
  }

  if (!config.paymentTimeout || config.paymentTimeout <= 0) {
    errors.push('paymentTimeout must be greater than 0');
  }

  if (!config.maxRetries || config.maxRetries < 0) {
    errors.push('maxRetries must be greater than or equal to 0');
  }

  if (!config.security) {
    errors.push('security configuration is required');
  } else {
    if (config.security.minValidAfter <= 0) {
      errors.push('security.minValidAfter must be greater than 0');
    }
    if (config.security.maxValidBefore <= config.security.minValidAfter) {
      errors.push('security.maxValidBefore must be greater than minValidAfter');
    }
  }

  if (errors.length > 0) {
    throw new Error(`配置验证失败: ${errors.join(', ')}`);
  }

  return {
    defaultNetwork: config.defaultNetwork!,
    defaultAsset: config.defaultAsset!,
    payeeAddress: config.payeeAddress!,
    facilitatorEndpoints: config.facilitatorEndpoints!,
    paymentTimeout: config.paymentTimeout!,
    maxRetries: config.maxRetries!,
    enableDelayedPayment: config.enableDelayedPayment || false,
    security: config.security!
  };
}

/**
 * 生成随机nonce
 */
export function generateNonce(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return '0x' + Array.from(array)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * 生成唯一请求ID
 */
export function generateRequestId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 9);
  return `req_${timestamp}_${random}`;
}

/**
 * 生成承诺ID
 */
export function generateCommitmentId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 9);
  return `commit_${timestamp}_${random}`;
}

/**
 * 验证地址格式
 */
export function isValidAddress(address: string): boolean {
  if (!address || typeof address !== 'string') {
    return false;
  }

  // EVM地址格式 (0x开头，42个字符)
  if (address.startsWith('0x') && address.length === 42) {
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  }

  // Solana地址格式 (base58，32-44个字符)
  if (address.length >= 32 && address.length <= 44) {
    return /^[1-9A-HJ-NP-Za-km-z]+$/.test(address);
  }

  return false;
}

/**
 * 验证签名格式
 */
export function isValidSignatureFormat(signature: string, scheme: string): boolean {
  if (!signature || typeof signature !== 'string') {
    return false;
  }

  switch (scheme) {
    case 'transferWithAuthorization':
    case 'permit':
      // EVM签名: 0x开头，130个字符 (65字节 * 2 + 0x)
      return signature.startsWith('0x') && signature.length === 132;
    
    case 'exact':
      // Solana签名: base58编码，88个字符
      return signature.length === 88 && /^[1-9A-HJ-NP-Za-km-z]+$/.test(signature);
    
    default:
      return false;
  }
}

/**
 * 格式化金额
 */
export function formatAmount(amount: string | number, decimals: number = 18): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return num.toFixed(decimals);
}

/**
 * 解析金额
 */
export function parseAmount(amount: string): number {
  return parseFloat(amount);
}

/**
 * 检查金额是否有效
 */
export function isValidAmount(amount: string): boolean {
  const num = parseFloat(amount);
  return !isNaN(num) && num > 0 && isFinite(num);
}

/**
 * 获取当前时间戳（秒）
 */
export function getCurrentTimestamp(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * 检查时间窗口是否有效
 */
export function isValidTimeWindow(validAfter?: string, validBefore?: string): {
  valid: boolean;
  error?: string;
} {
  const now = getCurrentTimestamp();

  if (validAfter) {
    const after = parseInt(validAfter);
    if (now < after) {
      return {
        valid: false,
        error: `授权尚未生效，还需要 ${after - now} 秒`
      };
    }
  }

  if (validBefore) {
    const before = parseInt(validBefore);
    if (now > before) {
      return {
        valid: false,
        error: `授权已过期，过期 ${now - before} 秒`
      };
    }
  }

  if (validAfter && validBefore) {
    const after = parseInt(validAfter);
    const before = parseInt(validBefore);
    if (after >= before) {
      return {
        valid: false,
        error: 'validAfter必须早于validBefore'
      };
    }
  }

  return { valid: true };
}

/**
 * 掩码敏感信息
 */
export function maskSensitiveData(data: string, visibleChars: number = 4): string {
  if (!data || data.length <= visibleChars * 2) {
    return '*'.repeat(data?.length || 0);
  }
  
  const start = data.substring(0, visibleChars);
  const end = data.substring(data.length - visibleChars);
  const middle = '*'.repeat(data.length - visibleChars * 2);
  
  return start + middle + end;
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
    const cloned = {} as T;
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        cloned[key] = deepClone(obj[key]);
      }
    }
    return cloned;
  }

  return obj;
}

/**
 * 合并对象
 */
export function mergeObjects<T extends Record<string, any>>(target: T, source: Partial<T>): T {
  const result = { ...target };
  
  for (const key in source) {
    if (source.hasOwnProperty(key)) {
      if (source[key] !== undefined) {
        if (typeof source[key] === 'object' && source[key] !== null && !Array.isArray(source[key])) {
          result[key] = mergeObjects(result[key] || {}, source[key]);
        } else {
          result[key] = source[key];
        }
      }
    }
  }
  
  return result;
}

/**
 * 延迟函数
 */
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 重试函数
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxAttempts: number,
  delayMs: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      if (attempt === maxAttempts) {
        throw lastError;
      }
      
      await delay(delayMs * attempt); // 指数退避
    }
  }

  throw lastError!;
}

/**
 * 验证JSON格式
 */
export function isValidJSON(str: string): boolean {
  try {
    JSON.parse(str);
    return true;
  } catch {
    return false;
  }
}

/**
 * Base64编码
 */
export function base64Encode(str: string): string {
  return Buffer.from(str, 'utf8').toString('base64');
}

/**
 * Base64解码
 */
export function base64Decode(str: string): string {
  return Buffer.from(str, 'base64').toString('utf8');
}

/**
 * URL安全Base64编码
 */
export function base64UrlEncode(str: string): string {
  return base64Encode(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

/**
 * URL安全Base64解码
 */
export function base64UrlDecode(str: string): string {
  const padded = str + '='.repeat((4 - str.length % 4) % 4);
  return base64Decode(padded.replace(/-/g, '+').replace(/_/g, '/'));
}

/**
 * 计算哈希
 */
export async function hash(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 验证URL格式
 */
export function isValidURL(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * 验证邮箱格式
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * 验证手机号格式
 */
export function isValidPhoneNumber(phone: string): boolean {
  const phoneRegex = /^\+?[\d\s-()]+$/;
  return phoneRegex.test(phone) && phone.replace(/\D/g, '').length >= 10;
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

/**
 * 解析用户代理
 */
export function parseUserAgent(userAgent: string): {
  browser?: string;
  version?: string;
  os?: string;
  device?: string;
} {
  // 简化的用户代理解析
  // 实际使用中可以使用ua-parser-js库
  const result: any = {};

  if (userAgent.includes('Chrome')) {
    result.browser = 'Chrome';
  } else if (userAgent.includes('Firefox')) {
    result.browser = 'Firefox';
  } else if (userAgent.includes('Safari')) {
    result.browser = 'Safari';
  } else if (userAgent.includes('Edge')) {
    result.browser = 'Edge';
  }

  if (userAgent.includes('Windows')) {
    result.os = 'Windows';
  } else if (userAgent.includes('Mac')) {
    result.os = 'macOS';
  } else if (userAgent.includes('Linux')) {
    result.os = 'Linux';
  } else if (userAgent.includes('Android')) {
    result.os = 'Android';
  } else if (userAgent.includes('iOS')) {
    result.os = 'iOS';
  }

  return result;
}
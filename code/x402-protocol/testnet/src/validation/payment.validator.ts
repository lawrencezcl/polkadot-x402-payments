/**
 * 支付验证器 - 验证X402支付请求和响应
 */

import Joi from 'joi';
import { X402PaymentRequest } from '../types/x402.types';
import { Logger } from '../utils/logger';

export interface ValidationResult {
  isValid: boolean;
  errors?: string[];
  warnings?: string[];
}

export class PaymentValidator {
  private logger: Logger;

  constructor() {
    this.logger = new Logger('PaymentValidator');
  }

  /**
   * 验证支付请求
   */
  public validatePaymentRequest(request: Partial<X402PaymentRequest>): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Joi模式定义
      const schema = Joi.object({
        id: Joi.string().uuid().optional(),
        merchantId: Joi.string().min(1).max(255).required(),
        amount: Joi.string().pattern(/^\d+$/).required(),
        currency: Joi.string().min(1).max(10).required(),
        description: Joi.string().min(1).max(500).required(),
        callbackUrl: Joi.string().uri().required(),
        metadata: Joi.object().optional(),
        expiresAt: Joi.number().integer().min(Date.now()).required(),
        createdAt: Joi.number().integer().optional(),
      });

      // 执行验证
      const { error, value } = schema.validate(request, { 
        abortEarly: false,
        allowUnknown: false,
        stripUnknown: true,
      });

      if (error) {
        errors.push(...error.details.map(detail => detail.message));
      }

      // 额外的业务逻辑验证
      if (value) {
        // 验证金额
        const amount = BigInt(value.amount);
        if (amount <= 0n) {
          errors.push('Amount must be greater than 0');
        }

        // 验证过期时间
        const now = Date.now();
        const maxExpiry = now + (24 * 60 * 60 * 1000); // 最多24小时
        if (value.expiresAt > maxExpiry) {
          errors.push('Expiry time cannot exceed 24 hours');
        }

        // 验证创建时间
        if (value.createdAt && value.createdAt > now) {
          errors.push('Created time cannot be in the future');
        }

        // 验证货币符号
        const validCurrencies = ['WND', 'ROC', 'ACA', 'DOT', 'KSM'];
        if (!validCurrencies.includes(value.currency)) {
          warnings.push(`Currency ${value.currency} may not be supported`);
        }

        // 验证回调URL格式
        try {
          new URL(value.callbackUrl);
        } catch {
          errors.push('Invalid callback URL format');
        }

        // 验证描述长度
        if (value.description.length > 500) {
          warnings.push('Description is quite long, consider shortening it');
        }
      }

      const result: ValidationResult = {
        isValid: errors.length === 0,
      };

      if (errors.length > 0) {
        result.errors = errors;
      }

      if (warnings.length > 0) {
        result.warnings = warnings;
      }

      return result;

    } catch (error) {
      this.logger.error('Validation error', error);
      return {
        isValid: false,
        errors: ['Internal validation error'],
      };
    }
  }

  /**
   * 验证交易哈希
   */
  public validateTransactionHash(txHash: string): ValidationResult {
    const errors: string[] = [];

    try {
      // 检查格式
      if (!txHash) {
        errors.push('Transaction hash is required');
      } else if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
        errors.push('Invalid transaction hash format');
      }

      return {
        isValid: errors.length === 0,
        errors: errors.length > 0 ? errors : undefined,
      };

    } catch (error) {
      this.logger.error('Transaction hash validation error', error);
      return {
        isValid: false,
        errors: ['Internal validation error'],
      };
    }
  }

  /**
   * 验证地址格式
   */
  public validateAddress(address: string): ValidationResult {
    const errors: string[] = [];

    try {
      if (!address) {
        errors.push('Address is required');
      } else if (!/^[1-9A-HJ-NP-Za-km-z]+$/.test(address)) {
        errors.push('Invalid address format');
      } else if (address.length < 32 || address.length > 48) {
        errors.push('Address length is invalid');
      }

      return {
        isValid: errors.length === 0,
        errors: errors.length > 0 ? errors : undefined,
      };

    } catch (error) {
      this.logger.error('Address validation error', error);
      return {
        isValid: false,
        errors: ['Internal validation error'],
      };
    }
  }

  /**
   * 验证金额
   */
  public validateAmount(amount: string, minAmount?: string, maxAmount?: string): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      if (!amount) {
        errors.push('Amount is required');
        return { isValid: false, errors };
      }

      // 检查是否为有效数字
      if (!/^\d+$/.test(amount)) {
        errors.push('Amount must be a positive integer');
        return { isValid: false, errors };
      }

      const amountBigInt = BigInt(amount);

      // 检查最小金额
      if (minAmount) {
        const minBigInt = BigInt(minAmount);
        if (amountBigInt < minBigInt) {
          errors.push(`Amount must be at least ${minAmount}`);
        }
      }

      // 检查最大金额
      if (maxAmount) {
        const maxBigInt = BigInt(maxAmount);
        if (amountBigInt > maxBigInt) {
          errors.push(`Amount cannot exceed ${maxAmount}`);
        }
      }

      // 警告检查
      if (amountBigInt > 1000000000000000000n) { // 1e18
        warnings.push('Amount is very large, please verify');
      }

      return {
        isValid: errors.length === 0,
        errors: errors.length > 0 ? errors : undefined,
        warnings: warnings.length > 0 ? warnings : undefined,
      };

    } catch (error) {
      this.logger.error('Amount validation error', error);
      return {
        isValid: false,
        errors: ['Internal validation error'],
      };
    }
  }

  /**
   * 验证商户ID
   */
  public validateMerchantId(merchantId: string): ValidationResult {
    const errors: string[] = [];

    try {
      if (!merchantId) {
        errors.push('Merchant ID is required');
      } else if (merchantId.length < 3) {
        errors.push('Merchant ID must be at least 3 characters');
      } else if (merchantId.length > 255) {
        errors.push('Merchant ID cannot exceed 255 characters');
      } else if (!/^[a-zA-Z0-9_-]+$/.test(merchantId)) {
        errors.push('Merchant ID can only contain letters, numbers, hyphens, and underscores');
      }

      return {
        isValid: errors.length === 0,
        errors: errors.length > 0 ? errors : undefined,
      };

    } catch (error) {
      this.logger.error('Merchant ID validation error', error);
      return {
        isValid: false,
        errors: ['Internal validation error'],
      };
    }
  }

  /**
   * 验证回调URL
   */
  public validateCallbackUrl(callbackUrl: string): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      if (!callbackUrl) {
        errors.push('Callback URL is required');
        return { isValid: false, errors };
      }

      // 检查URL格式
      try {
        new URL(callbackUrl);
      } catch {
        errors.push('Invalid callback URL format');
        return { isValid: false, errors };
      }

      // 检查协议
      const url = new URL(callbackUrl);
      if (!['http:', 'https:'].includes(url.protocol)) {
        errors.push('Callback URL must use HTTP or HTTPS protocol');
      }

      // 安全警告
      if (url.protocol === 'http:') {
        warnings.push('HTTP callback URL is not secure, consider using HTTPS');
      }

      if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
        warnings.push('Localhost callback URL may not be accessible');
      }

      return {
        isValid: errors.length === 0,
        errors: errors.length > 0 ? errors : undefined,
        warnings: warnings.length > 0 ? warnings : undefined,
      };

    } catch (error) {
      this.logger.error('Callback URL validation error', error);
      return {
        isValid: false,
        errors: ['Internal validation error'],
      };
    }
  }

  /**
   * 验证元数据
   */
  public validateMetadata(metadata: any): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      if (!metadata) {
        return { isValid: true };
      }

      // 检查是否为对象
      if (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata)) {
        errors.push('Metadata must be a JSON object');
        return { isValid: false, errors };
      }

      // 检查键值对数量
      const keys = Object.keys(metadata);
      if (keys.length > 10) {
        warnings.push('Metadata contains many keys, consider reducing');
      }

      // 检查键名长度
      for (const key of keys) {
        if (key.length > 50) {
          errors.push(`Metadata key "${key}" is too long`);
        }
        if (key.length === 0) {
          errors.push('Metadata key cannot be empty');
        }
      }

      // 检查值类型和大小
      for (const [key, value] of Object.entries(metadata)) {
        if (typeof value === 'string' && value.length > 500) {
          warnings.push(`Metadata value for key "${key}" is quite large`);
        }
        if (typeof value === 'object' && value !== null) {
          const jsonSize = JSON.stringify(value).length;
          if (jsonSize > 1000) {
            warnings.push(`Metadata value for key "${key}" is quite large`);
          }
        }
      }

      return {
        isValid: errors.length === 0,
        errors: errors.length > 0 ? errors : undefined,
        warnings: warnings.length > 0 ? warnings : undefined,
      };

    } catch (error) {
      this.logger.error('Metadata validation error', error);
      return {
        isValid: false,
        errors: ['Internal validation error'],
      };
    }
  }

  /**
   * 验证支付状态
   */
  public validatePaymentStatus(status: string): ValidationResult {
    const errors: string[] = [];
    const validStatuses = ['pending', 'confirmed', 'failed', 'timeout'];

    try {
      if (!status) {
        errors.push('Payment status is required');
      } else if (!validStatuses.includes(status)) {
        errors.push(`Invalid payment status. Must be one of: ${validStatuses.join(', ')}`);
      }

      return {
        isValid: errors.length === 0,
        errors: errors.length > 0 ? errors : undefined,
      };

    } catch (error) {
      this.logger.error('Payment status validation error', error);
      return {
        isValid: false,
        errors: ['Internal validation error'],
      };
    }
  }

  /**
   * 综合验证支付请求
   */
  public validatePaymentRequestComprehensive(request: Partial<X402PaymentRequest>, config?: any): ValidationResult {
    const results: ValidationResult[] = [];

    // 基础验证
    results.push(this.validatePaymentRequest(request));

    // 商户ID验证
    if (request.merchantId) {
      results.push(this.validateMerchantId(request.merchantId));
    }

    // 金额验证
    if (request.amount) {
      const minAmount = config?.x402?.minAmount;
      const maxAmount = config?.x402?.maxAmount;
      results.push(this.validateAmount(request.amount, minAmount, maxAmount));
    }

    // 回调URL验证
    if (request.callbackUrl) {
      results.push(this.validateCallbackUrl(request.callbackUrl));
    }

    // 元数据验证
    if (request.metadata) {
      results.push(this.validateMetadata(request.metadata));
    }

    // 合并结果
    const allErrors = results.flatMap(r => r.errors || []);
    const allWarnings = results.flatMap(r => r.warnings || []);

    return {
      isValid: allErrors.length === 0,
      errors: allErrors.length > 0 ? allErrors : undefined,
      warnings: allWarnings.length > 0 ? allWarnings : undefined,
    };
  }
}
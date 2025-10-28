/**
 * X402支付协议验证器
 * Payment Request and Response Validator
 */

import Ajv from 'ajv';
import { 
  PaymentRequest, 
  PaymentResponse, 
  PaymentRequestSchema, 
  PaymentResponseSchema 
} from './schemas';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface ValidationOptions {
  strict?: boolean;           // 严格模式
  allowUnknownFields?: boolean; // 允许未知字段
  validateSignatures?: boolean; // 验证签名
  maxAge?: number;            // 最大时间戳年龄（毫秒）
}

/**
 * X402支付协议验证器类
 */
export class X402Validator {
  private ajv: Ajv;
  private requestSchema: any;
  private responseSchema: any;

  constructor() {
    this.ajv = new Ajv({ 
      allErrors: true,
      verbose: true,
      allowUnionTypes: true
    });
    
    // 编译JSON Schema
    this.requestSchema = this.ajv.compile(PaymentRequestSchema);
    this.responseSchema = this.ajv.compile(PaymentResponseSchema);
  }

  /**
   * 验证支付请求
   */
  validatePaymentRequest(
    request: PaymentRequest, 
    options: ValidationOptions = {}
  ): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: []
    };

    // 1. JSON Schema验证
    if (!this.requestSchema(request)) {
      result.isValid = false;
      result.errors.push(...this.ajv.errors?.map(err => 
        `${err.instancePath} ${err.message}`
      ) || []);
    }

    // 2. 业务逻辑验证
    this.validateBusinessRules(request, result, options);

    // 3. 时间戳验证
    if (options.maxAge) {
      this.validateTimestamp(request.timestamp, 'request', options.maxAge, result);
    }

    // 4. 签名验证（如果启用）
    if (options.validateSignatures) {
      this.validateSignature(request, result);
    }

    return result;
  }

  /**
   * 验证支付响应
   */
  validatePaymentResponse(
    response: PaymentResponse, 
    originalRequest?: PaymentRequest,
    options: ValidationOptions = {}
  ): ValidationResult {
    const result: ValidationResult = {
      isValid: true,
      errors: [],
      warnings: []
    };

    // 1. JSON Schema验证
    if (!this.responseSchema(response)) {
      result.isValid = false;
      result.errors.push(...this.ajv.errors?.map(err => 
        `${err.instancePath} ${err.message}`
      ) || []);
    }

    // 2. 业务逻辑验证
    this.validateBusinessRules(response, result, options);

    // 3. 时间戳验证
    if (options.maxAge) {
      this.validateTimestamp(response.timestamp, 'response', options.maxAge, result);
    }

    // 4. 关联验证（如果有原始请求）
    if (originalRequest) {
      this.validateRequestResponseConsistency(originalRequest, response, result);
    }

    // 5. 签名验证（如果启用）
    if (options.validateSignatures) {
      this.validateSignature(response, result);
    }

    return result;
  }

  /**
   * 验证业务规则
   */
  private validateBusinessRules(
    data: any, 
    result: ValidationResult, 
    options: ValidationOptions
  ): void {
    // 验证版本格式
    if (data.version && !/^\d+\.\d+\.\d+$/.test(data.version)) {
      result.errors.push('Invalid version format. Expected semantic versioning (e.g., "1.0.0")');
    }

    // 验证交易ID
    if (data.transactionId) {
      if (data.transactionId.length < 8) {
        result.errors.push('Transaction ID must be at least 8 characters long');
      }
      if (!/^[a-zA-Z0-9_-]+$/.test(data.transactionId)) {
        result.errors.push('Transaction ID contains invalid characters');
      }
    }

    // 验证金额
    if (data.amount) {
      this.validateAmount(data.amount, result);
    }

    // 验证货币代码
    if (data.amount?.currency && !/^[A-Z]{3}$/.test(data.amount.currency)) {
      result.errors.push('Invalid currency code format. Expected ISO 4217 format (e.g., "USD")');
    }

    // 验证账户ID
    if (data.payer?.accountId && !this.isValidAccountId(data.payer.accountId)) {
      result.errors.push('Invalid payer account ID format');
    }

    if (data.payee?.accountId && !this.isValidAccountId(data.payee.accountId)) {
      result.errors.push('Invalid payee account ID format');
    }

    // 验证区块链信息
    if (data.blockchain) {
      this.validateBlockchainInfo(data.blockchain, result);
    }

    // 验证安全信息
    if (data.security) {
      this.validateSecurityInfo(data.security, result);
    }

    // 验证加密信息
    if (data.encryption) {
      this.validateEncryptionInfo(data.encryption, result);
    }

    // 检查重复字段
    if (options.strict) {
      this.validateNoDuplicateFields(data, result);
    }
  }

  /**
   * 验证金额
   */
  private validateAmount(amount: any, result: ValidationResult): void {
    // 验证数值格式
    if (!/^\d+(\.\d+)?$/.test(amount.value)) {
      result.errors.push('Invalid amount value format. Expected numeric string');
      return;
    }

    // 验证小数位数
    const decimals = amount.decimals;
    if (decimals < 0 || decimals > 18) {
      result.errors.push('Invalid decimals. Must be between 0 and 18');
    }

    // 验证数值与小数位数一致性
    const value = amount.value;
    const decimalIndex = value.indexOf('.');
    if (decimalIndex !== -1) {
      const actualDecimals = value.length - decimalIndex - 1;
      if (actualDecimals !== decimals) {
        result.errors.push(`Decimals mismatch. Value has ${actualDecimals} decimals but specified ${decimals}`);
      }
    }

    // 验证金额范围
    const numericValue = parseFloat(value);
    if (numericValue <= 0) {
      result.errors.push('Amount must be greater than 0');
    }

    if (numericValue > 1e18) {
      result.warnings.push('Amount is very large. Consider using smaller units or scientific notation');
    }
  }

  /**
   * 验证区块链信息
   */
  private validateBlockchainInfo(blockchain: any, result: ValidationResult): void {
    // 验证网络名称
    if (!blockchain.network || typeof blockchain.network !== 'string') {
      result.errors.push('Blockchain network is required');
    }

    // 验证链ID
    if (blockchain.chainId !== undefined) {
      if (typeof blockchain.chainId !== 'number' || blockchain.chainId < 0) {
        result.errors.push('Invalid blockchain chain ID');
      }
    }

    // 验证Gas限制
    if (blockchain.gasLimit !== undefined) {
      if (typeof blockchain.gasLimit !== 'number' || blockchain.gasLimit < 21000) {
        result.errors.push('Invalid gas limit. Must be at least 21000');
      }
    }

    // 验证Gas价格
    if (blockchain.gasPrice !== undefined) {
      if (!/^\d+(\.\d+)?$/.test(blockchain.gasPrice)) {
        result.errors.push('Invalid gas price format');
      }
    }

    // 验证随机数
    if (blockchain.nonce !== undefined) {
      if (typeof blockchain.nonce !== 'number' || blockchain.nonce < 0) {
        result.errors.push('Invalid nonce');
      }
    }
  }

  /**
   * 验证安全信息
   */
  private validateSecurityInfo(security: any, result: ValidationResult): void {
    // 验证签名类型
    const validSignatureTypes = ['ecdsa', 'rsa', 'ed25519'];
    if (!validSignatureTypes.includes(security.signatureType)) {
      result.errors.push(`Invalid signature type. Must be one of: ${validSignatureTypes.join(', ')}`);
    }

    // 验证哈希算法
    const validHashAlgorithms = ['sha256', 'sha3', 'blake2b'];
    if (!validHashAlgorithms.includes(security.hashAlgorithm)) {
      result.errors.push(`Invalid hash algorithm. Must be one of: ${validHashAlgorithms.join(', ')}`);
    }

    // 验证随机数
    if (!security.nonce || security.nonce.length < 8) {
      result.errors.push('Security nonce must be at least 8 characters long');
    }

    // 验证签名格式
    if (!security.signature || security.signature.length < 16) {
      result.errors.push('Security signature is too short');
    }
  }

  /**
   * 验证加密信息
   */
  private validateEncryptionInfo(encryption: any, result: ValidationResult): void {
    // 验证算法
    const validAlgorithms = ['aes-256-gcm', 'aes-256-cbc'];
    if (!validAlgorithms.includes(encryption.algorithm)) {
      result.errors.push(`Invalid encryption algorithm. Must be one of: ${validAlgorithms.join(', ')}`);
    }

    // 验证初始化向量
    if (!encryption.iv || encryption.iv.length < 16) {
      result.errors.push('Encryption IV must be at least 16 characters long');
    }

    // 验证加密字段列表
    if (!Array.isArray(encryption.encryptedFields) || encryption.encryptedFields.length === 0) {
      result.errors.push('Encrypted fields list cannot be empty');
    }
  }

  /**
   * 验证时间戳
   */
  private validateTimestamp(
    timestamp: number, 
    type: string, 
    maxAge: number, 
    result: ValidationResult
  ): void {
    const now = Date.now();
    const age = now - timestamp;

    if (age > maxAge) {
      result.errors.push(`${type} timestamp is too old (${age}ms > ${maxAge}ms)`);
    }

    if (age < -60000) { // 允许1分钟的未来时间
      result.errors.push(`${type} timestamp is in the future`);
    }
  }

  /**
   * 验证签名（基础验证）
   */
  private validateSignature(data: any, result: ValidationResult): void {
    // 这里应该实现实际的签名验证逻辑
    // 目前只是基础格式检查
    if (!data.security?.signature) {
      result.errors.push('Signature is missing');
      return;
    }

    // 检查签名长度
    if (data.security.signature.length < 32) {
      result.warnings.push('Signature seems too short for security');
    }

    // 检查签名格式（十六进制）
    if (!/^[a-fA-F0-9]+$/.test(data.security.signature)) {
      result.errors.push('Signature must be in hexadecimal format');
    }
  }

  /**
   * 验证请求响应一致性
   */
  private validateRequestResponseConsistency(
    request: PaymentRequest,
    response: PaymentResponse,
    result: ValidationResult
  ): void {
    // 验证交易ID一致性
    if (request.transactionId !== response.transactionId) {
      result.errors.push('Response transaction ID does not match request transaction ID');
    }

    // 验证版本一致性
    if (request.version !== response.version) {
      result.warnings.push('Response version differs from request version');
    }

    // 验证金额一致性（对于成功交易）
    if (response.status === 'completed' && response.payment?.originalAmount) {
      const reqAmount = request.amount;
      const resAmount = response.payment.originalAmount;
      
      if (reqAmount.currency !== resAmount.currency) {
        result.errors.push('Response currency does not match request currency');
      }
      
      if (reqAmount.decimals !== resAmount.decimals) {
        result.warnings.push('Response decimals differs from request decimals');
      }
    }
  }

  /**
   * 验证账户ID格式
   */
  private isValidAccountId(accountId: string): boolean {
    // 基本格式验证
    if (!accountId || accountId.length < 3 || accountId.length > 128) {
      return false;
    }

    // 允许的字符：字母、数字、下划线、连字符、点
    if (!/^[a-zA-Z0-9._-]+$/.test(accountId)) {
      return false;
    }

    // 不能以特殊字符开头或结尾
    if (/^[._-]/.test(accountId) || /[._-]$/.test(accountId)) {
      return false;
    }

    return true;
  }

  /**
   * 检查重复字段
   */
  private validateNoDuplicateFields(data: any, result: ValidationResult): void {
    const keys = Object.keys(data);
    const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index);
    
    if (duplicates.length > 0) {
      result.errors.push(`Duplicate fields detected: ${duplicates.join(', ')}`);
    }
  }

  /**
   * 批量验证
   */
  batchValidate(
    requests: PaymentRequest[],
    responses: PaymentResponse[],
    options: ValidationOptions = {}
  ): { requests: ValidationResult[], responses: ValidationResult[] } {
    const requestResults = requests.map(req => this.validatePaymentRequest(req, options));
    const responseResults = responses.map(res => this.validatePaymentResponse(res, undefined, options));
    
    return {
      requests: requestResults,
      responses: responseResults
    };
  }

  /**
   * 获取验证统计信息
   */
  getValidationStats(results: ValidationResult[]): {
    total: number;
    valid: number;
    invalid: number;
    warnings: number;
    errorTypes: Record<string, number>;
  } {
    const stats = {
      total: results.length,
      valid: 0,
      invalid: 0,
      warnings: 0,
      errorTypes: {} as Record<string, number>
    };

    results.forEach(result => {
      if (result.isValid) {
        stats.valid++;
      } else {
        stats.invalid++;
      }

      if (result.warnings.length > 0) {
        stats.warnings++;
      }

      result.errors.forEach(error => {
        const errorType = this.categorizeError(error);
        stats.errorTypes[errorType] = (stats.errorTypes[errorType] || 0) + 1;
      });
    });

    return stats;
  }

  /**
   * 错误分类
   */
  private categorizeError(error: string): string {
    if (error.includes('schema') || error.includes('JSON')) {
      return 'Schema Validation';
    }
    if (error.includes('signature') || error.includes('security')) {
      return 'Security';
    }
    if (error.includes('timestamp') || error.includes('time')) {
      return 'Time Validation';
    }
    if (error.includes('amount') || error.includes('currency')) {
      return 'Financial';
    }
    if (error.includes('blockchain') || error.includes('gas')) {
      return 'Blockchain';
    }
    return 'Business Logic';
  }
}

// 导出单例实例
export const validator = new X402Validator();

// 导出便捷函数
export const validatePaymentRequest = (
  request: PaymentRequest, 
  options?: ValidationOptions
): ValidationResult => validator.validatePaymentRequest(request, options);

export const validatePaymentResponse = (
  response: PaymentResponse, 
  originalRequest?: PaymentRequest,
  options?: ValidationOptions
): ValidationResult => validator.validatePaymentResponse(response, originalRequest, options);
/**
 * X402支付协议格式模块入口
 * Main entry point for X402 Protocol Format Module
 */

// 导入类型定义
export type {
  PaymentRequest,
  PaymentResponse
} from './schemas';

// 导入Schema定义
export {
  PaymentRequestSchema,
  PaymentResponseSchema
} from './schemas';

// 导入验证器
export {
  X402Validator,
  validator,
  validatePaymentRequest,
  validatePaymentResponse,
  type ValidationResult,
  type ValidationOptions
} from './validator';

// 导入加密和签名
export {
  X402Encryption,
  X402Signature,
  X402PaymentSecurity,
  generateKeyPair,
  createEncryption,
  createSignature,
  createPaymentSecurity,
  type EncryptionOptions,
  type SignatureOptions,
  type CryptoResult
} from './crypto';

// 导入格式转换器
export {
  UnifiedConverter,
  JSONConverter,
  XMLConverter,
  ProtobufConverter,
  MessagePackConverter,
  PaymentRequestConverter,
  PaymentResponseConverter,
  convertFormat,
  batchConvert,
  toJSON,
  fromJSON,
  toXML,
  fromXML,
  type ConversionOptions,
  type ConversionResult
} from './converter';

/**
 * X402格式管理器 - 统一接口
 */
export class X402FormatManager {
  private validator: X402Validator;
  private crypto: X402PaymentSecurity;
  private converter: UnifiedConverter;

  constructor(
    encryptionOptions?: any,
    signatureOptions?: any,
    conversionOptions?: any
  ) {
    this.validator = new X402Validator();
    this.crypto = new X402PaymentSecurity(encryptionOptions, signatureOptions);
    this.converter = new UnifiedConverter();
  }

  /**
   * 完整处理支付请求
   */
  async processPaymentRequest(
    request: any,
    options: {
      validate?: boolean;
      encrypt?: boolean;
      encryptPassword?: string;
      convertFormat?: string;
      signatureOptions?: any;
    } = {}
  ): Promise<any> {
    try {
      let processedRequest = request;

      // 1. 格式转换
      if (options.convertFormat) {
        const convertResult = this.converter.convert(
          request,
          'unknown',
          options.convertFormat
        );
        if (!convertResult.success) {
          throw new Error(`Conversion failed: ${convertResult.error}`);
        }
        processedRequest = convertResult.data;
      }

      // 2. 验证
      if (options.validate !== false) {
        const validationResult = this.validator.validatePaymentRequest(processedRequest);
        if (!validationResult.isValid) {
          throw new Error(`Validation failed: ${validationResult.errors.join(', ')}`);
        }
      }

      // 3. 加密
      if (options.encrypt && options.encryptPassword) {
        const encryptResult = this.crypto.encryptPaymentRequest(processedRequest, options.encryptPassword);
        if (!encryptResult.success) {
          throw new Error(`Encryption failed: ${encryptResult.error}`);
        }
        processedRequest = encryptResult.data;
      }

      // 4. 签名
      if (options.signatureOptions) {
        const signResult = this.crypto.signPaymentRequest(processedRequest);
        if (!signResult.success) {
          throw new Error(`Signing failed: ${signResult.error}`);
        }
        processedRequest = signResult.data;
      }

      return processedRequest;
    } catch (error) {
      throw new Error(`Request processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * 验证和解析支付响应
   */
  async processPaymentResponse(
    response: any,
    originalRequest?: any,
    options: {
      validate?: boolean;
      decrypt?: boolean;
      decryptPassword?: string;
      convertFormat?: string;
    } = {}
  ): Promise<any> {
    try {
      let processedResponse = response;

      // 1. 格式转换
      if (options.convertFormat) {
        const convertResult = this.converter.convert(
          response,
          'unknown',
          options.convertFormat
        );
        if (!convertResult.success) {
          throw new Error(`Conversion failed: ${convertResult.error}`);
        }
        processedResponse = convertResult.data;
      }

      // 2. 验证
      if (options.validate !== false) {
        const validationResult = this.validator.validatePaymentResponse(
          processedResponse,
          originalRequest
        );
        if (!validationResult.isValid) {
          throw new Error(`Validation failed: ${validationResult.errors.join(', ')}`);
        }
      }

      // 3. 解密
      if (options.decrypt && options.decryptPassword) {
        const decryptResult = this.crypto.decryptPaymentRequest(processedResponse, options.decryptPassword);
        if (!decryptResult.success) {
          throw new Error(`Decryption failed: ${decryptResult.error}`);
        }
        processedResponse = decryptResult.data;
      }

      return processedResponse;
    } catch (error) {
      throw new Error(`Response processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * 批量处理
   */
  async batchProcess(
    requests: any[],
    responses: any[],
    options: any = {}
  ): Promise<{
    processedRequests: any[];
    processedResponses: any[];
    errors: string[];
  }> {
    const processedRequests: any[] = [];
    const processedResponses: any[] = [];
    const errors: string[] = [];

    // 处理请求
    for (let i = 0; i < requests.length; i++) {
      try {
        const processed = await this.processPaymentRequest(requests[i], options);
        processedRequests.push(processed);
      } catch (error) {
        errors.push(`Request ${i}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // 处理响应
    for (let i = 0; i < responses.length; i++) {
      try {
        const processed = await this.processPaymentResponse(responses[i], undefined, options);
        processedResponses.push(processed);
      } catch (error) {
        errors.push(`Response ${i}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return {
      processedRequests,
      processedResponses,
      errors
    };
  }

  /**
   * 获取模块信息
   */
  getModuleInfo() {
    return {
      name: 'X402 Protocol Format Module',
      version: '1.0.0',
      supportedFormats: this.converter.getSupportedFormats(),
      features: [
        'Payment Request/Response Validation',
        'Data Encryption/Decryption',
        'Digital Signatures',
        'Format Conversion',
        'Batch Processing'
      ]
    };
  }
}

// 导出默认实例
export const formatManager = new X402FormatManager();

// 便捷函数
export const processRequest = (request: any, options?: any) => 
  formatManager.processPaymentRequest(request, options);

export const processResponse = (response: any, request?: any, options?: any) => 
  formatManager.processPaymentResponse(response, request, options);

export const batchProcessRequests = (requests: any[], options?: any) => 
  formatManager.batchProcess(requests, [], options);

export const batchProcessResponses = (responses: any[], options?: any) => 
  formatManager.batchProcess([], responses, options);
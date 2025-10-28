/**
 * X402支付协议格式转换工具
 * Format Conversion Utilities for X402 Protocol
 */

import { PaymentRequest, PaymentResponse } from './schemas';

export interface ConversionOptions {
  preserveFormatting?: boolean;    // 保持原始格式
  includeMetadata?: boolean;       // 包含元数据
  validateInput?: boolean;         // 验证输入
  targetVersion?: string;          // 目标版本
  sourceVersion?: string;          // 源版本
}

export interface ConversionResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  warnings?: string[];
  metadata?: {
    sourceFormat: string;
    targetFormat: string;
    conversionTime: number;
    version?: string;
  };
}

/**
 * X402格式转换器基类
 */
abstract class BaseConverter<T, U> {
  protected options: ConversionOptions;

  constructor(options: ConversionOptions = {}) {
    this.options = {
      preserveFormatting: false,
      includeMetadata: true,
      validateInput: true,
      ...options
    };
  }

  abstract convert(data: T): ConversionResult<U>;
  
  protected addMetadata<T>(result: ConversionResult<T>, sourceFormat: string, targetFormat: string): ConversionResult<T> {
    if (!this.options.includeMetadata) {
      return result;
    }

    return {
      ...result,
      metadata: {
        ...result.metadata,
        sourceFormat,
        targetFormat,
        conversionTime: Date.now(),
        version: this.options.targetVersion
      }
    };
  }

  protected validateInput(data: any, schema: any): boolean {
    if (!this.options.validateInput) {
      return true;
    }

    // 简化的验证逻辑，实际应用中应该使用完整的JSON Schema验证
    if (!data || typeof data !== 'object') {
      return false;
    }

    // 检查必需字段
    if (schema.required) {
      for (const field of schema.required) {
        if (!this.getNestedValue(data, field)) {
          return false;
        }
      }
    }

    return true;
  }

  protected getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  protected setNestedValue(obj: any, path: string, value: any): void {
    const keys = path.split('.');
    const lastKey = keys.pop()!;
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    target[lastKey] = value;
  }
}

/**
 * JSON格式转换器
 */
export class JSONConverter extends BaseConverter<string, any> {
  convert(jsonString: string): ConversionResult<any> {
    try {
      if (!this.validateInput(jsonString, { required: [] })) {
        return this.addMetadata({
          success: false,
          error: 'Invalid JSON input'
        }, 'string', 'object');
      }

      const data = JSON.parse(jsonString);
      
      return this.addMetadata({
        success: true,
        data,
        warnings: []
      }, 'string', 'object');
    } catch (error) {
      return this.addMetadata({
        success: false,
        error: error instanceof Error ? error.message : 'JSON parsing failed'
      }, 'string', 'object');
    }
  }

  static toJSON(data: any, options: ConversionOptions = {}): ConversionResult<string> {
    const converter = new JSONConverter(options);
    
    try {
      const jsonString = JSON.stringify(data, null, options.preserveFormatting ? 2 : 0);
      
      return {
        success: true,
        data: jsonString,
        metadata: {
          sourceFormat: 'object',
          targetFormat: 'string',
          conversionTime: Date.now()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'JSON serialization failed'
      };
    }
  }
}

/**
 * XML格式转换器
 */
export class XMLConverter extends BaseConverter<string, any> {
  convert(xmlString: string): ConversionResult<any> {
    try {
      if (!this.validateInput(xmlString, { required: [] })) {
        return this.addMetadata({
          success: false,
          error: 'Invalid XML input'
        }, 'xml', 'object');
      }

      // 简化的XML解析（实际应用中应使用专门的XML解析库）
      const data = this.parseXML(xmlString);
      
      return this.addMetadata({
        success: true,
        data,
        warnings: ['XML conversion is simplified and may not handle all XML features']
      }, 'xml', 'object');
    } catch (error) {
      return this.addMetadata({
        success: false,
        error: error instanceof Error ? error.message : 'XML parsing failed'
      }, 'xml', 'object');
    }
  }

  private parseXML(xmlString: string): any {
    // 简化的XML解析实现
    // 实际应用中应该使用 xml2js 或类似的库
    const parser = new (require('xml2js').Parser)();
    return parser.parseStringPromise(xmlString);
  }

  static toXML(data: any, rootElement: string = 'payment'): ConversionResult<string> {
    try {
      const builder = new (require('xml2js').Builder)();
      const xmlObject = {
        [rootElement]: data
      };
      const xmlString = builder.buildObject(xmlObject);
      
      return {
        success: true,
        data: xmlString,
        metadata: {
          sourceFormat: 'object',
          targetFormat: 'xml',
          conversionTime: Date.now()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'XML serialization failed'
      };
    }
  }
}

/**
 * Protocol Buffers格式转换器
 */
export class ProtobufConverter extends BaseConverter<Buffer, any> {
  convert(buffer: Buffer): ConversionResult<any> {
    try {
      if (!this.validateInput(buffer, { required: [] })) {
        return this.addMetadata({
          success: false,
          error: 'Invalid Protocol Buffer input'
        }, 'protobuf', 'object');
      }

      // 简化的Protobuf解析（实际应用中需要.proto文件定义）
      const jsonString = buffer.toString('utf8');
      const data = JSON.parse(jsonString);
      
      return this.addMetadata({
        success: true,
        data,
        warnings: ['Protobuf conversion is simulated using JSON']
      }, 'protobuf', 'object');
    } catch (error) {
      return this.addMetadata({
        success: false,
        error: error instanceof Error ? error.message : 'Protocol Buffer parsing failed'
      }, 'protobuf', 'object');
    }
  }

  static toProtobuf(data: any): ConversionResult<Buffer> {
    try {
      const jsonString = JSON.stringify(data);
      const buffer = Buffer.from(jsonString, 'utf8');
      
      return {
        success: true,
        data: buffer,
        metadata: {
          sourceFormat: 'object',
          targetFormat: 'protobuf',
          conversionTime: Date.now()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Protocol Buffer serialization failed'
      };
    }
  }
}

/**
 * MessagePack格式转换器
 */
export class MessagePackConverter extends BaseConverter<Buffer, any> {
  convert(buffer: Buffer): ConversionResult<any> {
    try {
      if (!this.validateInput(buffer, { required: [] })) {
        return this.addMetadata({
          success: false,
          error: 'Invalid MessagePack input'
        }, 'msgpack', 'object');
      }

      // 简化的MessagePack解析（实际应用中需要msgpack-lite或类似库）
      const data = JSON.parse(buffer.toString('utf8'));
      
      return this.addMetadata({
        success: true,
        data,
        warnings: ['MessagePack conversion is simulated using JSON']
      }, 'msgpack', 'object');
    } catch (error) {
      return this.addMetadata({
        success: false,
        error: error instanceof Error ? error.message : 'MessagePack parsing failed'
      }, 'msgpack', 'object');
    }
  }

  static toMessagePack(data: any): ConversionResult<Buffer> {
    try {
      const jsonString = JSON.stringify(data);
      const buffer = Buffer.from(jsonString, 'utf8');
      
      return {
        success: true,
        data: buffer,
        metadata: {
          sourceFormat: 'object',
          targetFormat: 'msgpack',
          conversionTime: Date.now()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'MessagePack serialization failed'
      };
    }
  }
}

/**
 * 支付请求格式转换器
 */
export class PaymentRequestConverter extends BaseConverter<any, PaymentRequest> {
  convert(data: any): ConversionResult<PaymentRequest> {
    try {
      const schema = {
        required: ['version', 'transactionId', 'timestamp', 'amount', 'payer', 'payee', 'transaction', 'security']
      };

      if (!this.validateInput(data, schema)) {
        return this.addMetadata({
          success: false,
          error: 'Invalid payment request input'
        }, 'unknown', 'PaymentRequest');
      }

      // 标准化字段
      const normalizedData = this.normalizePaymentRequest(data);
      
      return this.addMetadata({
        success: true,
        data: normalizedData,
        warnings: this.generateWarnings(data, normalizedData)
      }, 'unknown', 'PaymentRequest');
    } catch (error) {
      return this.addMetadata({
        success: false,
        error: error instanceof Error ? error.message : 'Payment request conversion failed'
      }, 'unknown', 'PaymentRequest');
    }
  }

  private normalizePaymentRequest(data: any): PaymentRequest {
    // 标准化金额字段
    if (data.amount && typeof data.amount === 'string') {
      data.amount = {
        value: data.amount,
        currency: 'USD',
        decimals: 2
      };
    }

    // 标准化时间戳
    if (typeof data.timestamp === 'string') {
      data.timestamp = new Date(data.timestamp).getTime();
    }

    // 标准化安全信息
    if (data.security && !data.security.nonce) {
      data.security.nonce = this.generateNonce();
    }

    return data as PaymentRequest;
  }

  private generateWarnings(original: any, normalized: any): string[] {
    const warnings: string[] = [];

    if (original.amount !== normalized.amount) {
      warnings.push('Amount format was normalized');
    }

    if (original.timestamp !== normalized.timestamp) {
      warnings.push('Timestamp was normalized to milliseconds');
    }

    if (!original.security?.nonce) {
      warnings.push('Security nonce was generated');
    }

    return warnings;
  }

  private generateNonce(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }
}

/**
 * 支付响应格式转换器
 */
export class PaymentResponseConverter extends BaseConverter<any, PaymentResponse> {
  convert(data: any): ConversionResult<PaymentResponse> {
    try {
      const schema = {
        required: ['version', 'transactionId', 'responseId', 'timestamp', 'status', 'code', 'message', 'security']
      };

      if (!this.validateInput(data, schema)) {
        return this.addMetadata({
          success: false,
          error: 'Invalid payment response input'
        }, 'unknown', 'PaymentResponse');
      }

      // 标准化字段
      const normalizedData = this.normalizePaymentResponse(data);
      
      return this.addMetadata({
        success: true,
        data: normalizedData,
        warnings: this.generateWarnings(data, normalizedData)
      }, 'unknown', 'PaymentResponse');
    } catch (error) {
      return this.addMetadata({
        success: false,
        error: error instanceof Error ? error.message : 'Payment response conversion failed'
      }, 'unknown', 'PaymentResponse');
    }
  }

  private normalizePaymentResponse(data: any): PaymentResponse {
    // 标准化响应ID
    if (!data.responseId) {
      data.responseId = 'resp_' + Math.random().toString(36).substring(2);
    }

    // 标准化状态码
    if (typeof data.status === 'string') {
      data.status = data.status.toLowerCase() as any;
    }

    // 标准化时间戳
    if (typeof data.timestamp === 'string') {
      data.timestamp = new Date(data.timestamp).getTime();
    }

    // 标准化验证信息
    if (!data.verification) {
      data.verification = {
        isValid: data.status === 'completed',
        validationErrors: []
      };
    }

    return data as PaymentResponse;
  }

  private generateWarnings(original: any, normalized: any): string[] {
    const warnings: string[] = [];

    if (!original.responseId) {
      warnings.push('Response ID was generated');
    }

    if (original.status !== normalized.status) {
      warnings.push('Status was normalized to lowercase');
    }

    if (original.timestamp !== normalized.timestamp) {
      warnings.push('Timestamp was normalized to milliseconds');
    }

    if (!original.verification) {
      warnings.push('Verification information was added');
    }

    return warnings;
  }
}

/**
 * 统一格式转换器
 */
export class UnifiedConverter {
  private converters: Map<string, BaseConverter<any, any>>;

  constructor() {
    this.converters = new Map();
    this.initializeConverters();
  }

  private initializeConverters(): void {
    this.converters.set('json', new JSONConverter());
    this.converters.set('xml', new XMLConverter());
    this.converters.set('protobuf', new ProtobufConverter());
    this.converters.set('msgpack', new MessagePackConverter());
    this.converters.set('payment-request', new PaymentRequestConverter());
    this.converters.set('payment-response', new PaymentResponseConverter());
  }

  /**
   * 转换数据格式
   */
  convert<T, U>(
    data: T, 
    sourceFormat: string, 
    targetFormat: string, 
    options: ConversionOptions = {}
  ): ConversionResult<U> {
    try {
      // 获取源转换器
      const sourceConverter = this.converters.get(sourceFormat);
      if (!sourceConverter) {
        return {
          success: false,
          error: `Unsupported source format: ${sourceFormat}`
        };
      }

      // 转换为中间格式
      const intermediateResult = sourceConverter.convert(data);
      if (!intermediateResult.success) {
        return intermediateResult;
      }

      // 如果目标格式与源格式相同，直接返回
      if (sourceFormat === targetFormat) {
        return intermediateResult as ConversionResult<U>;
      }

      // 获取目标转换器
      const targetConverter = this.converters.get(targetFormat);
      if (!targetConverter) {
        return {
          success: false,
          error: `Unsupported target format: ${targetFormat}`
        };
      }

      // 如果是转换为字符串格式（JSON/XML等）
      if (targetFormat === 'json' && typeof data === 'object') {
        const jsonResult = JSONConverter.toJSON(data, options);
        return jsonResult as ConversionResult<U>;
      }

      if (targetFormat === 'xml' && typeof data === 'object') {
        const xmlResult = XMLConverter.toXML(data);
        return xmlResult as ConversionResult<U>;
      }

      // 其他格式转换
      return {
        success: false,
        error: `Conversion from ${sourceFormat} to ${targetFormat} is not supported`
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Conversion failed'
      };
    }
  }

  /**
   * 批量转换
   */
  batchConvert<T, U>(
    dataArray: T[],
    sourceFormat: string,
    targetFormat: string,
    options: ConversionOptions = {}
  ): ConversionResult<U[]> {
    const results: U[] = [];
    const errors: string[] = [];

    for (let i = 0; i < dataArray.length; i++) {
      const result = this.convert<T, U>(dataArray[i], sourceFormat, targetFormat, options);
      
      if (result.success && result.data) {
        results.push(result.data);
      } else {
        errors.push(`Item ${i}: ${result.error}`);
      }
    }

    if (errors.length > 0) {
      return {
        success: false,
        error: `Batch conversion completed with errors: ${errors.join(', ')}`,
        warnings: [`${errors.length} items failed to convert`]
      };
    }

    return {
      success: true,
      data: results,
      metadata: {
        sourceFormat,
        targetFormat,
        conversionTime: Date.now(),
        batchSize: dataArray.length
      }
    };
  }

  /**
   * 获取支持的格式列表
   */
  getSupportedFormats(): string[] {
    return Array.from(this.converters.keys());
  }

  /**
   * 检查格式是否支持
   */
  isFormatSupported(format: string): boolean {
    return this.converters.has(format);
  }
}

// 导出便捷函数
export const convertFormat = <T, U>(
  data: T,
  sourceFormat: string,
  targetFormat: string,
  options?: ConversionOptions
): ConversionResult<U> => {
  const converter = new UnifiedConverter();
  return converter.convert(data, sourceFormat, targetFormat, options);
};

export const batchConvert = <T, U>(
  dataArray: T[],
  sourceFormat: string,
  targetFormat: string,
  options?: ConversionOptions
): ConversionResult<U[]> => {
  const converter = new UnifiedConverter();
  return converter.batchConvert(dataArray, sourceFormat, targetFormat, options);
};

export const toJSON = (data: any, options?: ConversionOptions): ConversionResult<string> => 
  JSONConverter.toJSON(data, options);

export const fromJSON = (jsonString: string): ConversionResult<any> => 
  new JSONConverter().convert(jsonString);

export const toXML = (data: any, rootElement?: string): ConversionResult<string> => 
  XMLConverter.toXML(data, rootElement);

export const fromXML = (xmlString: string): ConversionResult<any> => 
  new XMLConverter().convert(xmlString);
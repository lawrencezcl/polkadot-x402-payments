/**
 * XCM消息格式和传输协议配置
 * 为X402支付系统提供标准化的跨链消息传输协议
 */

import { 
  XCMMessage, 
  ChainLocation, 
  MessageType, 
  MessagePriority,
  MultiLocation,
  Interior,
  X1,
  X2,
  X3
} from '../types/index.js';

export class XCMMessageFormatter {
  private static readonly VERSION = '1.0';
  private static readonly MAGIC_NUMBER = 'XCM402';

  /**
   * 格式化XCM消息为传输格式
   */
  static formatMessage(message: XCMMessage): string {
    const formatted = {
      version: this.VERSION,
      magic: this.MAGIC_NUMBER,
      header: {
        id: message.id,
        timestamp: message.timestamp,
        nonce: message.nonce,
        priority: message.priority,
        timeout: message.timeout
      },
      routing: {
        source: this.formatLocation(message.source),
        destination: this.formatLocation(message.destination)
      },
      payload: {
        type: message.type,
        data: message.payload,
        encrypted: message.encrypted || false
      },
      signature: message.signature || null
    };

    return JSON.stringify(formatted);
  }

  /**
   * 解析接收到的XCM消息
   */
  static parseMessage(data: string): XCMMessage {
    try {
      const parsed = JSON.parse(data);
      
      // 验证消息格式
      this.validateMessageFormat(parsed);

      return {
        id: parsed.header.id,
        source: this.parseLocation(parsed.routing.source),
        destination: this.parseLocation(parsed.routing.destination),
        type: parsed.payload.type,
        payload: parsed.payload.data,
        timestamp: parsed.header.timestamp,
        nonce: parsed.header.nonce,
        signature: parsed.signature,
        encrypted: parsed.payload.encrypted,
        priority: parsed.header.priority,
        timeout: parsed.header.timeout,
        retryCount: 0,
        maxRetries: 3
      };
    } catch (error) {
      throw new Error(`消息解析失败: ${error.message}`);
    }
  }

  /**
   * 格式化链位置
   */
  private static formatLocation(location: ChainLocation): any {
    const formatted: any = {
      accountId: location.accountId
    };

    if (location.parachainId) {
      formatted.parachainId = location.parachainId;
    }

    if (location.relayChain) {
      formatted.relayChain = location.relayChain;
    }

    if (location.multilocation) {
      formatted.multilocation = this.formatMultiLocation(location.multilocation);
    }

    return formatted;
  }

  /**
   * 解析链位置
   */
  private static parseLocation(data: any): ChainLocation {
    const location: ChainLocation = {
      accountId: data.accountId
    };

    if (data.parachainId) {
      location.parachainId = data.parachainId;
    }

    if (data.relayChain) {
      location.relayChain = data.relayChain;
    }

    if (data.multilocation) {
      location.multilocation = this.parseMultiLocation(data.multilocation);
    }

    return location;
  }

  /**
   * 格式化多位置
   */
  private static formatMultiLocation(ml: MultiLocation): any {
    return {
      parents: ml.parents,
      interior: this.formatInterior(ml.interior)
    };
  }

  /**
   * 解析多位置
   */
  private static parseMultiLocation(data: any): MultiLocation {
    return {
      parents: data.parents,
      interior: this.parseInterior(data.interior)
    };
  }

  /**
   * 格式化内部位置
   */
  private static formatInterior(interior: Interior): any {
    const formatted: any = {};

    if (interior.x1) {
      formatted.x1 = this.formatX1(interior.x1);
    } else if (interior.x2) {
      formatted.x2 = this.formatX2(interior.x2);
    } else if (interior.x3) {
      formatted.x3 = this.formatX3(interior.x3);
    }

    return formatted;
  }

  /**
   * 解析内部位置
   */
  private static parseInterior(data: any): Interior {
    const interior: Interior = {};

    if (data.x1) {
      interior.x1 = this.parseX1(data.x1);
    } else if (data.x2) {
      interior.x2 = this.parseX2(data.x2);
    } else if (data.x3) {
      interior.x3 = this.parseX3(data.x3);
    }

    return interior;
  }

  /**
   * 格式化X1位置
   */
  private static formatX1(x1: X1): any {
    const formatted: any = {};

    if (x1.parachain !== undefined) {
      formatted.parachain = x1.parachain;
    } else if (x1.accountId32) {
      formatted.accountId32 = x1.accountId32;
    } else if (x1.accountIndex64) {
      formatted.accountIndex64 = x1.accountIndex64;
    } else if (x1.accountKey20) {
      formatted.accountKey20 = x1.accountKey20;
    } else if (x1.palletInstance !== undefined) {
      formatted.palletInstance = x1.palletInstance;
    } else if (x1.generalIndex !== undefined) {
      formatted.generalIndex = x1.generalIndex;
    } else if (x1.generalKey) {
      formatted.generalKey = x1.generalKey;
    }

    return formatted;
  }

  /**
   * 解析X1位置
   */
  private static parseX1(data: any): X1 {
    const x1: X1 = {};

    if (data.parachain !== undefined) {
      x1.parachain = data.parachain;
    } else if (data.accountId32) {
      x1.accountId32 = data.accountId32;
    } else if (data.accountIndex64) {
      x1.accountIndex64 = data.accountIndex64;
    } else if (data.accountKey20) {
      x1.accountKey20 = data.accountKey20;
    } else if (data.palletInstance !== undefined) {
      x1.palletInstance = data.palletInstance;
    } else if (data.generalIndex !== undefined) {
      x1.generalIndex = data.generalIndex;
    } else if (data.generalKey) {
      x1.generalKey = data.generalKey;
    }

    return x1;
  }

  /**
   * 格式化X2位置
   */
  private static formatX2(x2: X2): any {
    return {
      first: this.formatX1(x2.first),
      second: this.formatX1(x2.second)
    };
  }

  /**
   * 解析X2位置
   */
  private static parseX2(data: any): X2 {
    return {
      first: this.parseX1(data.first),
      second: this.parseX1(data.second)
    };
  }

  /**
   * 格式化X3位置
   */
  private static formatX3(x3: X3): any {
    return {
      first: this.formatX1(x3.first),
      second: this.formatX1(x3.second),
      third: this.formatX1(x3.third)
    };
  }

  /**
   * 解析X3位置
   */
  private static parseX3(data: any): X3 {
    return {
      first: this.parseX1(data.first),
      second: this.parseX1(data.second),
      third: this.parseX1(data.third)
    };
  }

  /**
   * 验证消息格式
   */
  private static validateMessageFormat(data: any): void {
    if (!data.version || data.version !== this.VERSION) {
      throw new Error(`不支持的消息版本: ${data.version}`);
    }

    if (!data.magic || data.magic !== this.MAGIC_NUMBER) {
      throw new Error('无效的消息魔术数字');
    }

    if (!data.header || !data.header.id) {
      throw new Error('缺少消息头部信息');
    }

    if (!data.routing || !data.routing.source || !data.routing.destination) {
      throw new Error('缺少路由信息');
    }

    if (!data.payload || !data.payload.type) {
      throw new Error('缺少负载信息');
    }
  }

  /**
   * 生成消息ID
   */
  static generateMessageId(): string {
    return `xcm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 验证消息完整性
   */
  static validateMessageIntegrity(message: XCMMessage): boolean {
    // 检查必需字段
    if (!message.id || !message.source || !message.destination || !message.type) {
      return false;
    }

    // 检查时间戳
    const now = Date.now();
    if (Math.abs(now - message.timestamp) > 300000) { // 5分钟容差
      return false;
    }

    // 检查nonce
    if (message.nonce < 0 || !Number.isInteger(message.nonce)) {
      return false;
    }

    // 检查优先级
    if (message.priority < 1 || message.priority > 4) {
      return false;
    }

    // 检查超时时间
    if (message.timeout < 1000 || message.timeout > 3600000) { // 1秒到1小时
      return false;
    }

    return true;
  }
}

export class XCMTransportProtocol {
  private static readonly DEFAULT_TIMEOUT = 30000; // 30秒
  private static readonly MAX_RETRIES = 3;
  private static readonly RETRY_DELAY = 1000; // 1秒

  /**
   * 发送XCM消息
   */
  static async sendMessage(
    message: XCMMessage,
    transport: TransportAdapter
  ): Promise<SendResult> {
    const formattedMessage = XCMMessageFormatter.formatMessage(message);
    
    try {
      const result = await transport.send(formattedMessage, {
        timeout: message.timeout,
        priority: message.priority,
        retryCount: message.retryCount,
        maxRetries: message.maxRetries
      });

      return {
        success: true,
        messageId: message.id,
        transactionHash: result.transactionHash,
        timestamp: Date.now()
      };
    } catch (error) {
      return {
        success: false,
        messageId: message.id,
        error: error.message,
        timestamp: Date.now()
      };
    }
  }

  /**
   * 接收XCM消息
   */
  static async receiveMessage(
    transport: TransportAdapter,
    handler: MessageHandler
  ): Promise<void> {
    transport.onMessage(async (data: string) => {
      try {
        const message = XCMMessageFormatter.parseMessage(data);
        
        // 验证消息完整性
        if (!XCMMessageFormatter.validateMessageIntegrity(message)) {
          throw new Error('消息完整性验证失败');
        }

        await handler.handle(message);
      } catch (error) {
        console.error('消息处理失败:', error);
        await handler.handleError(error, data);
      }
    });
  }

  /**
   * 创建标准XCM消息
   */
  static createMessage(
    source: ChainLocation,
    destination: ChainLocation,
    type: MessageType,
    payload: any,
    options: Partial<XCMMessage> = {}
  ): XCMMessage {
    return {
      id: XCMMessageFormatter.generateMessageId(),
      source,
      destination,
      type,
      payload,
      timestamp: Date.now(),
      nonce: Math.floor(Math.random() * 1000000),
      priority: options.priority || MessagePriority.NORMAL,
      timeout: options.timeout || this.DEFAULT_TIMEOUT,
      retryCount: 0,
      maxRetries: options.maxRetries || this.MAX_RETRIES,
      encrypted: options.encrypted || false
    };
  }
}

// 传输适配器接口
export interface TransportAdapter {
  send(data: string, options: TransportOptions): Promise<TransportResult>;
  onMessage(callback: (data: string) => void): void;
  disconnect(): Promise<void>;
}

// 传输选项
export interface TransportOptions {
  timeout: number;
  priority: MessagePriority;
  retryCount: number;
  maxRetries: number;
}

// 传输结果
export interface TransportResult {
  transactionHash: string;
  blockNumber: number;
  gasUsed: number;
}

// 消息处理器接口
export interface MessageHandler {
  handle(message: XCMMessage): Promise<void>;
  handleError(error: Error, data: string): Promise<void>;
}

// 发送结果
export interface SendResult {
  success: boolean;
  messageId: string;
  transactionHash?: string;
  error?: string;
  timestamp: number;
}
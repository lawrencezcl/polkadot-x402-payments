/**
 * XCM v3消息格式和参数配置
 * 测试网间XCM消息定义和格式配置
 */

import { NetworkConfig } from './architecture';

// XCM v3 消息类型定义
export enum XCMMessageType {
  TRANSFER = 'transfer',
  TELEPORT = 'teleport',
  RESERVE_TRANSFER = 'reserve_transfer',
  CLAIM = 'claim',
  REPORT = 'report',
  CUSTOM = 'custom'
}

// XCM v3 指令类型
export enum XCMInstruction {
  WITHDRAW_ASSET = 'WithdrawAsset',
  INITIATE_TELEPORT = 'InitiateTeleport',
  RESERVE_TRANSFER_ASSETS = 'ReserveTransferAssets',
  TRANSFER_ASSET = 'TransferAsset',
  TRANSFER_RESERVE_ASSET = 'TransferReserveAsset',
  TRANSACT = 'Transact',
  HOLOGRAPH = 'Holograph',
  CLEAR_ERROR = 'ClearError',
  CLAIM_ASSET = 'ClaimAsset',
  TRAP = 'Trap',
  LISTEN = 'Listen',
  QUERY_RESPONSE = 'QueryResponse',
  REFUND_SURPLUS = 'RefundSurplus',
  SET_ERROR_HANDLER = 'SetErrorHandler',
  SET_APP_TABLE = 'SetAppendix',
  PERFORM_AFFIRMATION = 'PerformAffirmation',
  AFFIRM_PENDING = 'AffirmPending',
  WITNESS_SAID = 'WitnessSaid',
  INQUIRE_VERSION = 'InquireVersion',
  INQUIRE_SUBSCRIPTIONS = 'InquireSubscriptions',
  NOTE = 'Note',
  REQUEST = 'Request',
  EXPECT_PONG = 'ExpectPong',
  REGISTER_SUBSCRIPTION = 'RegisterSubscription',
  UNREGISTER_SUBSCRIPTION = 'UnregisterSubscription',
  NOTIFY_NEXT = 'NotifyNext',
  EXPECT_ASSET_TRANSFER = 'ExpectAssetTransfer'
}

// XCM v3 错误类型
export enum XCMError {
  OVERFLOW = 'Overflow',
  UNDERFLOW = 'Underflow',
  DIVISION_BY_ZERO = 'DivisionByZero',
  EXCEEDED_WEIGHT = 'ExceededWeight',
  BLOCK_FULL = 'BlockFull',
  UNAUTHORIZED = 'Unauthorized',
  UNKNOWN = 'Unknown',
  FAILED_TO_DECODE = 'FailedToDecode',
  BAD_VERSION = 'BadVersion',
  TOO_LONG = 'TooLong',
  NO_PERMISSION = 'NoPermission',
  INVALID_LOCATION = 'InvalidLocation',
  INVALID_ASSET = 'InvalidAsset',
  INSUFFICIENT_BALANCE = 'InsufficientBalance',
  ASSET_NOT_FOUND = 'AssetNotFound',
  FAILED_TO_TRANSACT = 'FailedToTransact',
  WITHDRAW_TARGET_NOT_FOUND = 'WithdrawTargetNotFound',
  INCONSISTENT_WEIGHT = 'InconsistentWeight',
  OVERCONSTRAINED = 'Overconstrained',
  UNBALANCE = 'Unbalance',
  RESERVATION_TOO_SMALL = 'ReservationTooSmall',
  UNIMPLEMENTED = 'Unimplemented',
  THREADED = 'Threaded',
  STALE = 'Stale',
  DUPLICATE = 'Duplicate',
  UNEXPECTED = 'Unexpected',
  BAD_FORMAT = 'BadFormat',
  BAD_UNITS = 'BadUnits',
  INVALID_RECIPIENT = 'InvalidRecipient',
  INVALID_SENDER = 'InvalidSender',
  PAYMENT_WOULD_IMPOSE = 'PaymentWouldImpose',
  EXHAUSTED = 'Exhausted',
  FAILED_TO_SCHEDULE = 'FailedToSchedule',
  MULTIPLIER_TOO_LARGE = 'MultiplierTooLarge',
  MULTIPLIER_TOO_SMALL = 'MultiplierTooSmall',
  INVALID_MULTIPLIER = 'InvalidMultiplier',
  INVALID_TARGET = 'InvalidTarget',
  INSUFFICIENT_FEE = 'InsufficientFee'
}

// XCM v3 资产定义
export interface XCMAsset {
  id: {
    Concrete: {
      location: {
        parents: number;
        interior: Array<{
          [key: string]: any;
        }>;
      };
    };
  };
  fun: {
    Fungible: string | number;
  } | {
    NonFungible: {
      id: string;
    };
  };
}

// XCM v3 目的地定义
export interface XCMDestination {
  parents: number;
  interior: Array<{
    [key: string]: any;
  }>;
}

// XCM v3 费用支付定义
export interface XCMFeePayment {
  asset: XCMAsset;
  weightLimit?: {
    Limited: string;
  } | {
    Unlimited: {};
  };
}

// XCM v3 指令定义
export interface XCMInstruction {
  type: XCMInstruction;
  params: {
    assets?: XCMAsset[];
    destination?: XCMDestination;
    fee?: XCMFeePayment;
    weight?: string;
    call?: {
      encoded: string;
    };
    origin?: XCMDestination;
    beneficiary?: XCMDestination;
    assetsToWithdraw?: XCMAsset[];
    feeToPay?: XCMFeePayment;
    contextSetting?: {
      context: string;
      setting: any;
    };
    errorHandler?: XCMInstruction[];
    appendix?: XCMInstruction[];
    queryId?: string;
    response?: {
      encoded: string;
    };
    maxWeight?: string;
    weightLimit?: {
      Limited: string;
    } | {
      Unlimited: {};
    };
    assetId?: string;
    amount?: string;
    recipient?: XCMDestination;
    [key: string]: any;
  };
}

// XCM v3 消息定义
export interface XCMMessage {
  version: 3;
  type: XCMMessageType;
  instructions: XCMInstruction[];
  metadata?: {
    id: string;
    timestamp: number;
    source: string;
    destination: string;
    priority: number;
    ttl: number;
    nonce: string;
    signature?: string;
  };
}

// XCM v3 响应消息
export interface XCMResponse {
  messageId: string;
  status: 'success' | 'error' | 'pending';
  result?: any;
  error?: {
    code: XCMError;
    message: string;
    details?: any;
  };
  timestamp: number;
  executionTime: number;
}

// 测试网特定配置
export interface TestnetXCMConfig {
  networks: Record<string, {
    maxMessageSize: number;
    maxInstructions: number;
    defaultWeightLimit: string;
    feeMultiplier: number;
    supportedInstructions: XCMInstruction[];
    customInstructions?: Record<string, any>;
  }>;
  global: {
    maxMessageSize: number;
    maxInstructions: number;
    defaultTimeout: number;
    retryAttempts: number;
    gasLimitMultiplier: number;
  };
}

// XCM v3 配置
export const XCM_V3_CONFIG: TestnetXCMConfig = {
  networks: {
    westend: {
      maxMessageSize: 1024 * 1024, // 1MB
      maxInstructions: 100,
      defaultWeightLimit: 'Unlimited',
      feeMultiplier: 1.0,
      supportedInstructions: [
        XCMInstruction.WITHDRAW_ASSET,
        XCMInstruction.INITIATE_TELEPORT,
        XCMInstruction.RESERVE_TRANSFER_ASSETS,
        XCMInstruction.TRANSFER_ASSET,
        XCMInstruction.TRANSACT,
        XCMInstruction.CLAIM_ASSET,
        XCMInstruction.QUERY_RESPONSE
      ]
    },
    rococo: {
      maxMessageSize: 1024 * 1024, // 1MB
      maxInstructions: 100,
      defaultWeightLimit: 'Unlimited',
      feeMultiplier: 1.0,
      supportedInstructions: [
        XCMInstruction.WITHDRAW_ASSET,
        XCMInstruction.INITIATE_TELEPORT,
        XCMInstruction.RESERVE_TRANSFER_ASSETS,
        XCMInstruction.TRANSFER_ASSET,
        XCMInstruction.TRANSACT,
        XCMInstruction.CLAIM_ASSET,
        XCMInstruction.QUERY_RESPONSE
      ]
    },
    'asset-hub-rococo': {
      maxMessageSize: 512 * 1024, // 512KB
      maxInstructions: 50,
      defaultWeightLimit: 'Limited',
      feeMultiplier: 1.2,
      supportedInstructions: [
        XCMInstruction.WITHDRAW_ASSET,
        XCMInstruction.TRANSFER_ASSET,
        XCMInstruction.TRANSFER_RESERVE_ASSET,
        XCMInstruction.TRANSACT,
        XCMInstruction.CLAIM_ASSET,
        XCMInstruction.QUERY_RESPONSE
      ]
    },
    'asset-hub-westend': {
      maxMessageSize: 512 * 1024, // 512KB
      maxInstructions: 50,
      defaultWeightLimit: 'Limited',
      feeMultiplier: 1.2,
      supportedInstructions: [
        XCMInstruction.WITHDRAW_ASSET,
        XCMInstruction.TRANSFER_ASSET,
        XCMInstruction.TRANSFER_RESERVE_ASSET,
        XCMInstruction.TRANSACT,
        XCMInstruction.CLAIM_ASSET,
        XCMInstruction.QUERY_RESPONSE
      ]
    }
  },
  global: {
    maxMessageSize: 2 * 1024 * 1024, // 2MB
    maxInstructions: 200,
    defaultTimeout: 30000, // 30秒
    retryAttempts: 3,
    gasLimitMultiplier: 1.5
  }
};

// 预定义的XCM消息模板
export const XCM_MESSAGE_TEMPLATES = {
  // 资产转移模板
  TRANSFER_ASSET: (asset: XCMAsset, destination: XCMDestination, beneficiary: XCMDestination): XCMMessage => ({
    version: 3,
    type: XCMMessageType.TRANSFER,
    instructions: [
      {
        type: XCMInstruction.WITHDRAW_ASSET,
        params: {
          assets: [asset]
        }
      },
      {
        type: XCMInstruction.TRANSFER_ASSET,
        params: {
          asset: asset,
          destination: destination,
          beneficiary: beneficiary
        }
      }
    ],
    metadata: {
      id: '',
      timestamp: Date.now(),
      source: '',
      destination: '',
      priority: 1,
      ttl: 300000, // 5分钟
      nonce: ''
    }
  }),

  // 远程转账模板
  TELEPORT_ASSET: (asset: XCMAsset, destination: XCMDestination, beneficiary: XCMDestination): XCMMessage => ({
    version: 3,
    type: XCMMessageType.TELEPORT,
    instructions: [
      {
        type: XCMInstruction.INITIATE_TELEPORT,
        params: {
          assets: [asset],
          destination: destination,
          beneficiary: beneficiary
        }
      }
    ],
    metadata: {
      id: '',
      timestamp: Date.now(),
      source: '',
      destination: '',
      priority: 1,
      ttl: 300000,
      nonce: ''
    }
  }),

  // 储备转移模板
  RESERVE_TRANSFER: (asset: XCMAsset, destination: XCMDestination, beneficiary: XCMDestination): XCMMessage => ({
    version: 3,
    type: XCMMessageType.RESERVE_TRANSFER,
    instructions: [
      {
        type: XCMInstruction.WITHDRAW_ASSET,
        params: {
          assets: [asset]
        }
      },
      {
        type: XCMInstruction.RESERVE_TRANSFER_ASSETS,
        params: {
          assets: [asset],
          destination: destination,
          beneficiary: beneficiary
        }
      }
    ],
    metadata: {
      id: '',
      timestamp: Date.now(),
      source: '',
      destination: '',
      priority: 1,
      ttl: 300000,
      nonce: ''
    }
  }),

  // 通用交易模板
  TRANSACT: (call: string, origin: XCMDestination, weightLimit?: any): XCMMessage => ({
    version: 3,
    type: XCMMessageType.CUSTOM,
    instructions: [
      {
        type: XCMInstruction.TRANSACT,
        params: {
          call: {
            encoded: call
          },
          origin: origin,
          weightLimit: weightLimit || { Unlimited: {} }
        }
      }
    ],
    metadata: {
      id: '',
      timestamp: Date.now(),
      source: '',
      destination: '',
      priority: 2,
      ttl: 600000, // 10分钟
      nonce: ''
    }
  })
};

// XCM v3 消息构建器
export class XCMMessageBuilder {
  private config: TestnetXCMConfig;

  constructor(config: TestnetXCMConfig = XCM_V3_CONFIG) {
    this.config = config;
  }

  /**
   * 创建资产转移消息
   */
  createTransferMessage(
    source: string,
    destination: string,
    asset: XCMAsset,
    beneficiary: XCMDestination,
    priority: number = 1
  ): XCMMessage {
    const template = XCM_MESSAGE_TEMPLATES.TRANSFER_ASSET(asset, destination, beneficiary);
    template.metadata = {
      id: this.generateMessageId(),
      timestamp: Date.now(),
      source,
      destination,
      priority,
      ttl: 300000,
      nonce: this.generateNonce()
    };
    return template;
  }

  /**
   * 创建远程转账消息
   */
  createTeleportMessage(
    source: string,
    destination: string,
    asset: XCMAsset,
    beneficiary: XCMDestination,
    priority: number = 1
  ): XCMMessage {
    const template = XCM_MESSAGE_TEMPLATES.TELEPORT_ASSET(asset, destination, beneficiary);
    template.metadata = {
      id: this.generateMessageId(),
      timestamp: Date.now(),
      source,
      destination,
      priority,
      ttl: 300000,
      nonce: this.generateNonce()
    };
    return template;
  }

  /**
   * 创建储备转移消息
   */
  createReserveTransferMessage(
    source: string,
    destination: string,
    asset: XCMAsset,
    beneficiary: XCMDestination,
    priority: number = 1
  ): XCMMessage {
    const template = XCM_MESSAGE_TEMPLATES.RESERVE_TRANSFER(asset, destination, beneficiary);
    template.metadata = {
      id: this.generateMessageId(),
      timestamp: Date.now(),
      source,
      destination,
      priority,
      ttl: 300000,
      nonce: this.generateNonce()
    };
    return template;
  }

  /**
   * 创建交易消息
   */
  createTransactMessage(
    source: string,
    destination: string,
    call: string,
    origin: XCMDestination,
    weightLimit?: any,
    priority: number = 2
  ): XCMMessage {
    const template = XCM_MESSAGE_TEMPLATES.TRANSACT(call, origin, weightLimit);
    template.metadata = {
      id: this.generateMessageId(),
      timestamp: Date.now(),
      source,
      destination,
      priority,
      ttl: 600000,
      nonce: this.generateNonce()
    };
    return template;
  }

  /**
   * 验证消息格式
   */
  validateMessage(message: XCMMessage): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 版本检查
    if (message.version !== 3) {
      errors.push('XCM version must be 3');
    }

    // 指令数量检查
    if (message.instructions.length === 0) {
      errors.push('Message must contain at least one instruction');
    }

    if (message.instructions.length > this.config.global.maxInstructions) {
      errors.push(`Message exceeds maximum instruction limit: ${this.config.global.maxInstructions}`);
    }

    // 元数据检查
    if (!message.metadata) {
      errors.push('Message metadata is required');
    } else {
      if (!message.metadata.id) {
        errors.push('Message ID is required');
      }
      if (!message.metadata.source) {
        errors.push('Message source is required');
      }
      if (!message.metadata.destination) {
        errors.push('Message destination is required');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 生成消息ID
   */
  private generateMessageId(): string {
    return `xcm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 生成随机数
   */
  private generateNonce(): string {
    return Math.random().toString(36).substr(2, 16);
  }

  /**
   * 获取网络配置
   */
  getNetworkConfig(networkId: string) {
    return this.config.networks[networkId];
  }

  /**
   * 获取全局配置
   */
  getGlobalConfig() {
    return this.config.global;
  }
}

export default XCMMessageBuilder;
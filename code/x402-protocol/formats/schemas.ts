/**
 * X402支付协议格式定义
 * Payment Request and Response Schema Definitions
 */

export interface PaymentRequest {
  // 基本支付信息
  version: string;              // 协议版本
  transactionId: string;        // 交易唯一标识符
  timestamp: number;            // 请求时间戳（毫秒）
  
  // 支付金额信息
  amount: {
    value: string;              // 金额数值（字符串避免精度问题）
    currency: string;           // 货币代码（ISO 4217）
    decimals: number;           // 小数位数
  };
  
  // 支付方信息
  payer: {
    accountId: string;          // 支付方账户ID
    walletAddress?: string;     // 钱包地址（可选）
    publicKey?: string;         // 公钥（可选）
    metadata?: Record<string, any>; // 额外元数据
  };
  
  // 收款方信息
  payee: {
    accountId: string;          // 收款方账户ID
    walletAddress?: string;     // 钱包地址（可选）
    merchantId?: string;        // 商户ID（可选）
    metadata?: Record<string, any>; // 额外元数据
  };
  
  // 交易详情
  transaction: {
    type: 'payment' | 'refund' | 'chargeback' | 'escrow';
    description?: string;       // 交易描述
    category?: string;          // 交易类别
    reference?: string;         // 外部参考号
    metadata?: Record<string, any>; // 额外元数据
  };
  
  // 区块链信息
  blockchain?: {
    network: string;            // 网络名称
    chainId?: number;           // 链ID
    gasLimit?: number;          // Gas限制
    gasPrice?: string;          // Gas价格
    nonce?: number;             // 随机数
  };
  
  // 安全信息
  security: {
    signature: string;          // 数字签名
    signatureType: 'ecdsa' | 'rsa' | 'ed25519';
    hashAlgorithm: 'sha256' | 'sha3' | 'blake2b';
    nonce: string;              // 随机数
    timestamp: number;          // 签名时间戳
  };
  
  // 加密字段
  encryption?: {
    encryptedFields: string[];  // 需要解密的字段列表
    iv: string;                 // 初始化向量
    algorithm: 'aes-256-gcm' | 'aes-256-cbc';
  };
  
  // 扩展字段
  extensions?: {
    [key: string]: any;
  };
}

export interface PaymentResponse {
  // 基本响应信息
  version: string;              // 协议版本
  transactionId: string;        // 交易ID（与请求对应）
  responseId: string;           // 响应唯一标识符
  timestamp: number;            // 响应时间戳
  
  // 交易状态
  status: 'pending' | 'completed' | 'failed' | 'cancelled' | 'expired';
  code: string;                 // 状态码
  message: string;              // 状态消息
  
  // 交易结果
  result?: {
    transactionHash?: string;   // 区块链交易哈希
    blockNumber?: number;       // 区块号
    confirmations?: number;     // 确认数
    gasUsed?: number;           // 实际Gas消耗
    fee?: {
      value: string;            // 手续费数值
      currency: string;         // 手续费货币
    };
    executionTime?: number;     // 执行时间（毫秒）
  };
  
  // 支付详情
  payment: {
    originalAmount: {
      value: string;
      currency: string;
      decimals: number;
    };
    actualAmount?: {
      value: string;
      currency: string;
      decimals: number;
    };
    fees?: Array<{
      type: 'network' | 'service' | 'processing';
      amount: {
        value: string;
        currency: string;
        decimals: number;
      };
      description?: string;
    }>;
  };
  
  // 验证信息
  verification: {
    isValid: boolean;           // 交易是否有效
    validationErrors?: string[]; // 验证错误列表
    riskScore?: number;         // 风险评分（0-1）
    fraudIndicators?: string[]; // 欺诈指标
  };
  
  // 安全信息
  security: {
    signature: string;          // 响应签名
    signatureType: 'ecdsa' | 'rsa' | 'ed25519';
    hashAlgorithm: 'sha256' | 'sha3' | 'blake2b';
    nonce: string;              // 随机数
    timestamp: number;          // 签名时间戳
  };
  
  // 加密字段
  encryption?: {
    encryptedFields: string[];  // 需要解密的字段列表
    iv: string;                 // 初始化向量
    algorithm: 'aes-256-gcm' | 'aes-256-cbc';
  };
  
  // 元数据
  metadata?: {
    processedAt: number;        // 处理完成时间
    processingTime: number;     // 处理耗时
    serverId: string;           // 服务器ID
    version: string;            // 服务器版本
    [key: string]: any;         // 其他元数据
  };
  
  // 扩展字段
  extensions?: {
    [key: string]: any;
  };
}

// JSON Schema 定义
export const PaymentRequestSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  title: "X402 Payment Request",
  type: "object",
  required: ["version", "transactionId", "timestamp", "amount", "payer", "payee", "transaction", "security"],
  properties: {
    version: {
      type: "string",
      pattern: "^\\d+\\.\\d+\\.\\d+$"
    },
    transactionId: {
      type: "string",
      minLength: 1,
      maxLength: 128
    },
    timestamp: {
      type: "integer",
      minimum: 0
    },
    amount: {
      type: "object",
      required: ["value", "currency", "decimals"],
      properties: {
        value: {
          type: "string",
          pattern: "^\\d+(\\.\\d+)?$"
        },
        currency: {
          type: "string",
          pattern: "^[A-Z]{3}$"
        },
        decimals: {
          type: "integer",
          minimum: 0,
          maximum: 18
        }
      }
    },
    payer: {
      type: "object",
      required: ["accountId"],
      properties: {
        accountId: {
          type: "string",
          minLength: 1,
          maxLength: 128
        },
        walletAddress: {
          type: "string"
        },
        publicKey: {
          type: "string"
        },
        metadata: {
          type: "object"
        }
      }
    },
    payee: {
      type: "object",
      required: ["accountId"],
      properties: {
        accountId: {
          type: "string",
          minLength: 1,
          maxLength: 128
        },
        walletAddress: {
          type: "string"
        },
        merchantId: {
          type: "string"
        },
        metadata: {
          type: "object"
        }
      }
    },
    transaction: {
      type: "object",
      required: ["type"],
      properties: {
        type: {
          type: "string",
          enum: ["payment", "refund", "chargeback", "escrow"]
        },
        description: {
          type: "string",
          maxLength: 500
        },
        category: {
          type: "string",
          maxLength: 100
        },
        reference: {
          type: "string",
          maxLength: 128
        },
        metadata: {
          type: "object"
        }
      }
    },
    blockchain: {
      type: "object",
      properties: {
        network: {
          type: "string",
          minLength: 1,
          maxLength: 50
        },
        chainId: {
          type: "integer",
          minimum: 0
        },
        gasLimit: {
          type: "integer",
          minimum: 0
        },
        gasPrice: {
          type: "string"
        },
        nonce: {
          type: "integer",
          minimum: 0
        }
      }
    },
    security: {
      type: "object",
      required: ["signature", "signatureType", "hashAlgorithm", "nonce", "timestamp"],
      properties: {
        signature: {
          type: "string",
          minLength: 1
        },
        signatureType: {
          type: "string",
          enum: ["ecdsa", "rsa", "ed25519"]
        },
        hashAlgorithm: {
          type: "string",
          enum: ["sha256", "sha3", "blake2b"]
        },
        nonce: {
          type: "string",
          minLength: 8,
          maxLength: 128
        },
        timestamp: {
          type: "integer",
          minimum: 0
        }
      }
    },
    encryption: {
      type: "object",
      required: ["encryptedFields", "iv", "algorithm"],
      properties: {
        encryptedFields: {
          type: "array",
          items: {
            type: "string"
          }
        },
        iv: {
          type: "string"
        },
        algorithm: {
          type: "string",
          enum: ["aes-256-gcm", "aes-256-cbc"]
        }
      }
    },
    extensions: {
      type: "object"
    }
  }
};

export const PaymentResponseSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  title: "X402 Payment Response",
  type: "object",
  required: ["version", "transactionId", "responseId", "timestamp", "status", "code", "message", "security"],
  properties: {
    version: {
      type: "string",
      pattern: "^\\d+\\.\\d+\\.\\d+$"
    },
    transactionId: {
      type: "string",
      minLength: 1,
      maxLength: 128
    },
    responseId: {
      type: "string",
      minLength: 1,
      maxLength: 128
    },
    timestamp: {
      type: "integer",
      minimum: 0
    },
    status: {
      type: "string",
      enum: ["pending", "completed", "failed", "cancelled", "expired"]
    },
    code: {
      type: "string",
      minLength: 1,
      maxLength: 50
    },
    message: {
      type: "string",
      minLength: 1,
      maxLength: 500
    },
    result: {
      type: "object",
      properties: {
        transactionHash: {
          type: "string"
        },
        blockNumber: {
          type: "integer",
          minimum: 0
        },
        confirmations: {
          type: "integer",
          minimum: 0
        },
        gasUsed: {
          type: "integer",
          minimum: 0
        },
        fee: {
          type: "object",
          properties: {
            value: {
              type: "string"
            },
            currency: {
              type: "string"
            }
          }
        },
        executionTime: {
          type: "integer",
          minimum: 0
        }
      }
    },
    payment: {
      type: "object",
      required: ["originalAmount"],
      properties: {
        originalAmount: {
          type: "object",
          required: ["value", "currency", "decimals"],
          properties: {
            value: {
              type: "string"
            },
            currency: {
              type: "string"
            },
            decimals: {
              type: "integer",
              minimum: 0,
              maximum: 18
            }
          }
        },
        actualAmount: {
          type: "object",
          properties: {
            value: {
              type: "string"
            },
            currency: {
              type: "string"
            },
            decimals: {
              type: "integer",
              minimum: 0,
              maximum: 18
            }
          }
        },
        fees: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: {
                type: "string",
                enum: ["network", "service", "processing"]
              },
              amount: {
                type: "object",
                properties: {
                  value: {
                    type: "string"
                  },
                  currency: {
                    type: "string"
                  },
                  decimals: {
                    type: "integer",
                    minimum: 0,
                    maximum: 18
                  }
                }
              },
              description: {
                type: "string"
              }
            }
          }
        }
      }
    },
    verification: {
      type: "object",
      properties: {
        isValid: {
          type: "boolean"
        },
        validationErrors: {
          type: "array",
          items: {
            type: "string"
          }
        },
        riskScore: {
          type: "number",
          minimum: 0,
          maximum: 1
        },
        fraudIndicators: {
          type: "array",
          items: {
            type: "string"
          }
        }
      }
    },
    security: {
      type: "object",
      required: ["signature", "signatureType", "hashAlgorithm", "nonce", "timestamp"],
      properties: {
        signature: {
          type: "string",
          minLength: 1
        },
        signatureType: {
          type: "string",
          enum: ["ecdsa", "rsa", "ed25519"]
        },
        hashAlgorithm: {
          type: "string",
          enum: ["sha256", "sha3", "blake2b"]
        },
        nonce: {
          type: "string",
          minLength: 8,
          maxLength: 128
        },
        timestamp: {
          type: "integer",
          minimum: 0
        }
      }
    },
    encryption: {
      type: "object",
      required: ["encryptedFields", "iv", "algorithm"],
      properties: {
        encryptedFields: {
          type: "array",
          items: {
            type: "string"
          }
        },
        iv: {
          type: "string"
        },
        algorithm: {
          type: "string",
          enum: ["aes-256-gcm", "aes-256-cbc"]
        }
      }
    },
    metadata: {
      type: "object",
      properties: {
        processedAt: {
          type: "integer",
          minimum: 0
        },
        processingTime: {
          type: "integer",
          minimum: 0
        },
        serverId: {
          type: "string"
        },
        version: {
          type: "string"
        }
      }
    },
    extensions: {
      type: "object"
    }
  }
};

// 导出类型
export type {
  PaymentRequest,
  PaymentResponse
};
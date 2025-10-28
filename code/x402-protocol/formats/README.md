# X402支付协议格式模块

X402支付协议的格式规范实现，提供完整的支付请求和响应格式定义、验证、加密、签名和转换功能。

## 功能特性

### 🔍 格式定义
- 完整的JSON Schema定义
- 支持支付请求和响应格式
- 灵活的扩展字段支持
- 版本兼容性管理

### ✅ 验证器
- JSON Schema验证
- 业务逻辑验证
- 时间戳验证
- 签名验证
- 批量验证支持

### 🔐 加密与签名
- AES-256-GCM/CBC加密
- ECDSA/RSA/Ed25519签名
- 密钥派生（PBKDF2/scrypt）
- 敏感字段保护

### 🔄 格式转换
- JSON/XML/Protocol Buffers/MessagePack
- 批量转换支持
- 格式标准化
- 数据规范化

## 安装依赖

```bash
npm install ajv xml2js
# 或
yarn add ajv xml2js
```

## 快速开始

### 基本使用

```typescript
import { 
  X402FormatManager,
  PaymentRequest,
  PaymentResponse 
} from './formats';

// 创建格式管理器
const formatManager = new X402FormatManager();

// 支付请求示例
const paymentRequest: PaymentRequest = {
  version: "1.0.0",
  transactionId: "txn_12345",
  timestamp: Date.now(),
  amount: {
    value: "100.50",
    currency: "USD",
    decimals: 2
  },
  payer: {
    accountId: "user_12345",
    walletAddress: "0x742d35Cc6634C0532925a3b8D4e9F4B1a4B5b6C7"
  },
  payee: {
    accountId: "merchant_67890",
    walletAddress: "0x9876543210987654321098765432109876543210"
  },
  transaction: {
    type: "payment",
    description: "Test payment"
  },
  security: {
    signature: "",
    signatureType: "ecdsa",
    hashAlgorithm: "sha256",
    nonce: "random_nonce",
    timestamp: Date.now()
  }
};

// 处理支付请求
const processedRequest = await formatManager.processPaymentRequest(paymentRequest, {
  validate: true,
  encrypt: true,
  encryptPassword: "secure_password",
  signatureOptions: {
    algorithm: "ecdsa",
    hashAlgorithm: "sha256",
    privateKey: "your_private_key",
    publicKey: "your_public_key"
  }
});

console.log('Processed Request:', processedRequest);
```

### 单独使用验证器

```typescript
import { validator, ValidationOptions } from './formats';

const validationOptions: ValidationOptions = {
  strict: true,
  validateSignatures: true,
  maxAge: 300000 // 5分钟
};

const result = validator.validatePaymentRequest(paymentRequest, validationOptions);

if (result.isValid) {
  console.log('✅ Request is valid');
} else {
  console.log('❌ Validation failed:', result.errors);
  console.log('⚠️  Warnings:', result.warnings);
}
```

### 加密和解密

```typescript
import { createEncryption } from './formats';

const encryption = createEncryption({
  algorithm: 'aes-256-gcm',
  keyDerivation: 'pbkdf2',
  iterations: 100000
});

// 加密敏感数据
const encryptResult = encryption.encrypt(paymentRequest, "password");
if (encryptResult.success) {
  console.log('Encrypted:', encryptResult.data);
}

// 解密数据
const decryptResult = encryption.decrypt(encryptedData, "password");
if (decryptResult.success) {
  console.log('Decrypted:', decryptResult.data);
}
```

### 数字签名

```typescript
import { createSignature, generateKeyPair } from './formats';

// 生成密钥对
const keyPair = generateKeyPair('ecdsa');
if (keyPair.success) {
  const { publicKey, privateKey } = keyPair.data;
  
  const signature = createSignature({
    algorithm: 'ecdsa',
    hashAlgorithm: 'sha256',
    privateKey,
    publicKey
  });
  
  // 签名数据
  const signResult = signature.sign(paymentRequest);
  if (signResult.success) {
    console.log('Signature:', signResult.data);
  }
  
  // 验证签名
  const verifyResult = signature.verify(paymentRequest, signatureData);
  if (verifyResult.success && verifyResult.data) {
    console.log('✅ Signature is valid');
  }
}
```

### 格式转换

```typescript
import { convertFormat, toJSON, fromJSON } from './formats';

// 转换为JSON
const jsonResult = convertFormat(paymentRequest, 'unknown', 'json');
if (jsonResult.success) {
  const jsonString = jsonResult.data as string;
  console.log('JSON:', jsonString);
}

// 序列化为JSON字符串
const jsonString = toJSON(paymentRequest, { preserveFormatting: true });
if (jsonString.success) {
  console.log('Formatted JSON:', jsonString.data);
}

// 从JSON解析
const parsedData = fromJSON(jsonString);
if (parsedData.success) {
  console.log('Parsed:', parsedData.data);
}
```

## API参考

### X402FormatManager

主要的统一接口类，提供完整的支付请求和响应处理功能。

#### 方法

##### processPaymentRequest(request, options)
处理支付请求，包括验证、加密和签名。

**参数:**
- `request` - 支付请求对象
- `options` - 处理选项
  - `validate` - 是否验证 (默认: true)
  - `encrypt` - 是否加密 (默认: false)
  - `encryptPassword` - 加密密码
  - `convertFormat` - 目标格式
  - `signatureOptions` - 签名选项

##### processPaymentResponse(response, request, options)
处理支付响应，包括验证和解密。

**参数:**
- `response` - 支付响应对象
- `request` - 原始请求对象（可选）
- `options` - 处理选项

##### batchProcess(requests, responses, options)
批量处理请求和响应。

**参数:**
- `requests` - 请求数组
- `responses` - 响应数组
- `options` - 处理选项

### 验证器

#### validatePaymentRequest(request, options)
验证支付请求。

#### validatePaymentResponse(response, request, options)
验证支付响应。

#### batchValidate(requests, responses, options)
批量验证。

### 加密工具

#### X402Encryption
提供数据加密和解密功能。

**方法:**
- `encrypt(data, password)` - 加密数据
- `decrypt(encryptedData, password)` - 解密数据
- `encryptPaymentRequest(request, password)` - 加密支付请求
- `decryptPaymentRequest(encryptedRequest, password)` - 解密支付请求

#### X402Signature
提供数字签名和验证功能。

**方法:**
- `sign(data)` - 签名数据
- `verify(data, signature)` - 验证签名
- `generateKeyPair(algorithm)` - 生成密钥对

### 格式转换器

#### convertFormat(data, sourceFormat, targetFormat, options)
转换数据格式。

**支持的格式:**
- `json` - JSON格式
- `xml` - XML格式
- `protobuf` - Protocol Buffers
- `msgpack` - MessagePack
- `payment-request` - 支付请求格式
- `payment-response` - 支付响应格式

#### batchConvert(dataArray, sourceFormat, targetFormat, options)
批量转换格式。

## 数据格式

### 支付请求 (PaymentRequest)

```typescript
interface PaymentRequest {
  version: string;              // 协议版本
  transactionId: string;        // 交易ID
  timestamp: number;            // 时间戳
  
  amount: {                     // 金额信息
    value: string;              // 金额数值
    currency: string;           // 货币代码
    decimals: number;           // 小数位数
  };
  
  payer: {                      // 支付方信息
    accountId: string;          // 账户ID
    walletAddress?: string;     // 钱包地址
    publicKey?: string;         // 公钥
    metadata?: Record<string, any>;
  };
  
  payee: {                      // 收款方信息
    accountId: string;          // 账户ID
    walletAddress?: string;     // 钱包地址
    merchantId?: string;        // 商户ID
    metadata?: Record<string, any>;
  };
  
  transaction: {                // 交易详情
    type: 'payment' | 'refund' | 'chargeback' | 'escrow';
    description?: string;       // 描述
    category?: string;          // 类别
    reference?: string;         // 外部参考号
    metadata?: Record<string, any>;
  };
  
  blockchain?: {                // 区块链信息
    network: string;            // 网络名称
    chainId?: number;           // 链ID
    gasLimit?: number;          // Gas限制
    gasPrice?: string;          // Gas价格
    nonce?: number;             // 随机数
  };
  
  security: {                   // 安全信息
    signature: string;          // 数字签名
    signatureType: 'ecdsa' | 'rsa' | 'ed25519';
    hashAlgorithm: 'sha256' | 'sha3' | 'blake2b';
    nonce: string;              // 随机数
    timestamp: number;          // 签名时间戳
  };
  
  encryption?: {                // 加密信息
    encryptedFields: string[];  // 加密字段列表
    iv: string;                 // 初始化向量
    algorithm: 'aes-256-gcm' | 'aes-256-cbc';
  };
  
  extensions?: {                // 扩展字段
    [key: string]: any;
  };
}
```

### 支付响应 (PaymentResponse)

```typescript
interface PaymentResponse {
  version: string;              // 协议版本
  transactionId: string;        // 交易ID
  responseId: string;           // 响应ID
  timestamp: number;            // 时间戳
  
  status: 'pending' | 'completed' | 'failed' | 'cancelled' | 'expired';
  code: string;                 // 状态码
  message: string;              // 状态消息
  
  result?: {                    // 交易结果
    transactionHash?: string;   // 交易哈希
    blockNumber?: number;       // 区块号
    confirmations?: number;     // 确认数
    gasUsed?: number;           // Gas使用量
    fee?: {                     // 手续费
      value: string;
      currency: string;
    };
    executionTime?: number;     // 执行时间
  };
  
  payment: {                    // 支付详情
    originalAmount: {           // 原始金额
      value: string;
      currency: string;
      decimals: number;
    };
    actualAmount?: {            // 实际金额
      value: string;
      currency: string;
      decimals: number;
    };
    fees?: Array<{              // 费用明细
      type: 'network' | 'service' | 'processing';
      amount: {
        value: string;
        currency: string;
        decimals: number;
      };
      description?: string;
    }>;
  };
  
  verification: {               // 验证信息
    isValid: boolean;           // 是否有效
    validationErrors?: string[]; // 验证错误
    riskScore?: number;         // 风险评分
    fraudIndicators?: string[]; // 欺诈指标
  };
  
  security: {                   // 安全信息
    signature: string;          // 数字签名
    signatureType: 'ecdsa' | 'rsa' | 'ed25519';
    hashAlgorithm: 'sha256' | 'sha3' | 'blake2b';
    nonce: string;              // 随机数
    timestamp: number;          // 签名时间戳
  };
  
  metadata?: {                  // 元数据
    processedAt: number;        // 处理时间
    processingTime: number;     // 处理耗时
    serverId: string;           // 服务器ID
    version: string;            // 版本
  };
  
  extensions?: {                // 扩展字段
    [key: string]: any;
  };
}
```

## 测试

运行测试套件：

```bash
npm run test
```

运行性能测试：

```typescript
import { performanceTest, memoryTest } from './formats/test';

await performanceTest();
await memoryTest();
```

## 安全考虑

1. **密钥管理**: 私钥应安全存储，避免硬编码
2. **密码强度**: 使用强密码进行加密
3. **时间戳验证**: 实施合理的时间戳过期检查
4. **签名验证**: 始终验证数字签名
5. **敏感数据**: 对敏感字段进行加密处理

## 性能优化

1. **批量处理**: 使用批量处理提高性能
2. **缓存**: 缓存验证结果和转换结果
3. **异步处理**: 使用异步操作避免阻塞
4. **内存管理**: 及时清理大型对象

## 错误处理

所有方法都返回标准化的结果对象：

```typescript
interface Result<T> {
  success: boolean;
  data?: T;
  error?: string;
  warnings?: string[];
  metadata?: Record<string, any>;
}
```

## 许可证

MIT License

## 贡献

欢迎提交Issue和Pull Request！

## 更新日志

### v1.0.0
- 初始版本发布
- 完整的格式定义和验证
- 加密和签名功能
- 格式转换工具
- 批量处理支持
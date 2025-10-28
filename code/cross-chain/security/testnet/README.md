# 消息签名和验证系统

一个完整的跨链消息签名和验证系统，支持多签签名、消息加密、签名验证、防重放攻击和审计功能。

## 功能特性

### 🔐 多签签名方案和密钥管理
- 支持多种签名算法 (ECDSA, ED25519, SR25519, BLS12-381)
- 密钥生成、导入、导出和存储
- 多签门限签名机制
- 密钥生命周期管理

### 🔒 消息加密和解密机制
- 支持多种加密算法 (AES-256-GCM, ChaCha20-Poly1305, RSA-OAEP)
- 端到端加密通信
- 密钥交换和共享密钥生成
- 消息完整性保护

### ✅ 签名验证和防重放攻击
- 实时签名验证
- 重放攻击检测和防护
- 消息时效性验证
- 随机数验证机制

### 🛡️ 消息完整性和真实性验证
- 消息哈希验证
- 信任链管理
- 信任锚机制
- 多层验证体系

### 📊 签名管理和审计工具
- 完整的审计日志记录
- 性能指标监控
- 审计报告生成
- 可疑活动检测

## 快速开始

### 安装依赖

```bash
npm install
npm run build
```

### 基本使用

```typescript
import { MessageSecuritySystem } from './index';

// 创建系统实例
const security = new MessageSecuritySystem();

// 初始化系统
await security.initialize();

// 生成密钥对
const { publicKey, privateKey } = await security.generateKeyPair();

// 创建多签请求
const request = await security.createMultisigRequest(
  "Hello, Cross-Chain!",
  MessageType.CUSTOM,
  [publicKey.id],
  1
);

// 加密消息
const encrypted = await security.encryptMessage(
  "Secret message",
  "sender-id",
  ["recipient-id"]
);

// 验证消息完整性
const result = await security.verifyMessageIntegrity(
  "Hello, Cross-Chain!",
  signature,
  MessageType.CUSTOM
);
```

### 便捷方法

```typescript
import { SecurityUtils } from './index';

// 快速验证签名
const isValid = await SecurityUtils.quickVerify(
  message,
  signature,
  publicKey
);

// 快速加密消息
const encrypted = await SecurityUtils.quickEncrypt(
  plaintext,
  recipientPublicKey
);

// 快速生成密钥对
const { publicKey, privateKey } = await SecurityUtils.quickGenerateKeyPair();
```

## API 文档

### MessageSecuritySystem

主要的系统类，提供所有安全功能的统一接口。

#### 初始化

```typescript
const security = new MessageSecuritySystem(config?: Partial<SystemConfig>);
await security.initialize();
```

#### 密钥管理

```typescript
// 生成密钥对
const keyPair = await security.generateKeyPair(algorithm?, metadata?);

// 导入密钥
const key = await security.importKey(publicKey, privateKey, algorithm, metadata?);
```

#### 多签签名

```typescript
// 创建多签请求
const request = await security.createMultisigRequest(
  message,
  messageType,
  signerIds,
  threshold?,
  timeout?,
  metadata?
);

// 添加签名
const signature = await security.addSignature(requestId, signerId, signature);

// 完成多签
const completeSignature = await security.completeMultisig(requestId);
```

#### 消息加密

```typescript
// 加密消息
const encrypted = await security.encryptMessage(
  plaintext,
  senderId,
  recipientIds,
  metadata?
);

// 解密消息
const decrypted = await security.decryptMessage(encryptedMessage, recipientId);
```

#### 验证功能

```typescript
// 验证消息完整性
const result = await security.verifyMessageIntegrity(
  message,
  signature?,
  messageType,
  context?
);

// 验证完整签名
const result = await security.verifyCompleteSignature(signature, expectedSigners?);

// 检查重放攻击
const isReplay = security.isReplayAttack(message, sender?);
```

#### 审计功能

```typescript
// 获取系统状态
const status = security.getSystemStatus();

// 生成审计报告
const report = await security.generateAuditReport(startDate?, endDate?);

// 导出审计日志
const logs = await security.exportAuditLogs(format?, filter?);
```

### MultisigManager

多签签名管理器，负责密钥生成和多签逻辑。

### CryptoManager

加密管理器，负责消息加密和解密。

### SignatureValidator

签名验证器，负责签名验证和防重放攻击。

### IntegrityVerifier

完整性验证器，负责消息完整性和真实性验证。

### AuditManager

审计管理器，负责日志记录和性能监控。

## 配置选项

```typescript
const config: SystemConfig = {
  algorithms: {
    signature: SignatureAlgorithm.ECDSA_SECP256K1,
    encryption: EncryptionAlgorithm.AES_256_GCM
  },
  multisig: {
    threshold: 2,
    totalSigners: 3,
    timeout: 300000,
    retryPolicy: {
      maxRetries: 3,
      backoffMs: 1000
    }
  },
  replayProtection: {
    maxAge: 3600000,
    cacheSize: 10000,
    cleanupInterval: 600000,
    nonceLength: 32
  },
  performance: {
    batchSize: 100,
    parallelLimit: 10,
    timeout: 30000
  },
  security: {
    minKeyLength: 256,
    maxMessageSize: 1048576,
    requireTimestamp: true,
    strictValidation: true
  }
};
```

## 安全考虑

### 密钥管理
- 私钥应安全存储，建议使用硬件安全模块 (HSM)
- 定期轮换密钥
- 使用强随机数生成器

### 消息安全
- 所有敏感消息应加密传输
- 实施消息时效性检查
- 使用随机数防止重放攻击

### 审计和监控
- 启用完整的审计日志
- 监控异常活动
- 定期审查安全配置

## 性能优化

### 缓存策略
- 签名验证结果缓存
- 消息哈希缓存
- 信任链缓存

### 并发处理
- 支持并行签名验证
- 批量处理优化
- 异步操作支持

## 测试

```bash
# 运行所有测试
npm test

# 监听模式测试
npm run test:watch

# 运行基准测试
npm run benchmark
```

## 示例

查看 `examples/` 目录中的完整示例：

- `basic-usage.ts` - 基本使用示例
- `multisig-example.ts` - 多签签名示例
- `encryption-example.ts` - 加密解密示例
- `audit-example.ts` - 审计功能示例

## 贡献

欢迎提交 Issue 和 Pull Request！

## 许可证

MIT License

## 联系方式

如有问题，请联系安全团队。
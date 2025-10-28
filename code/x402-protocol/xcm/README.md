# XCM跨链消息协议

XCM (Cross-Consensus Message) 跨链消息协议是为X402支付系统设计的完整跨链通信解决方案。该协议基于Polkadot XCM v3规范实现，支持多种区块链网络之间的安全、可靠的消息传递。

## 主要特性

### 🔐 安全性
- **消息加密**: 使用AES-256-GCM算法加密消息内容
- **数字签名**: 支持Ed25519和ECDSA签名算法
- **密钥管理**: 自动密钥生成、轮换和安全管理
- **消息验证**: 完整的消息完整性和来源验证

### 🚀 高性能
- **智能路由**: 基于权重和性能指标的动态路由选择
- **消息压缩**: 支持gzip压缩减少传输开销
- **批量处理**: 消息批量处理和队列管理
- **并发处理**: 支持高并发消息处理

### 📊 可观测性
- **实时跟踪**: 消息全生命周期跟踪
- **状态管理**: 详细的状态管理和历史记录
- **性能监控**: 延迟、成功率、吞吐量等指标监控
- **告警系统**: 自动告警和异常检测

### 🔧 可扩展性
- **多链支持**: 支持EVM、Substrate、外部链等多种链类型
- **插件化架构**: 模块化设计便于扩展
- **配置灵活**: 丰富的配置选项适应不同场景
- **API友好**: 简洁易用的API接口

## 核心组件

### 1. XCMMessageHandler (消息处理器)
负责XCM消息的创建、解析、验证和序列化：
- 消息格式验证
- 消息压缩/解压缩
- 消息缓存管理
- 重复消息检测

### 2. XCMMessageRouter (消息路由器)
负责跨链消息的路由和转发：
- 智能路由选择
- 消息转发处理
- 路由性能监控
- 故障转移机制

### 3. XCMSecurityManager (安全管理器)
提供消息加密和签名功能：
- AES-256-GCM消息加密
- Ed25519/ECDSA数字签名
- RSA-OAEP密钥交换
- 密钥生命周期管理

### 4. XCMTrackingManager (跟踪管理器)
负责消息跟踪和状态管理：
- 实时状态跟踪
- 性能指标收集
- 历史数据分析
- 报告生成

### 5. XCMPaymentCoordinator (支付协调器)
协调跨链支付流程：
- 支付会话管理
- 跨链消息协调
- 结算处理
- 错误处理和恢复

## 快速开始

### 安装依赖

```bash
npm install @x402-protocol/xcm
```

### 基本使用

```typescript
import {
  XCMProtocol,
  createDefaultConfig,
  X402PaymentRequest,
  ChainType
} from '@x402-protocol/xcm';

// 1. 创建配置
const config = createDefaultConfig();

// 2. 初始化协议
const xcmProtocol = new XCMProtocol(config);
await xcmProtocol.initialize();

// 3. 创建跨链支付
const paymentRequest: X402PaymentRequest = {
  amount: '1000000000000000000',
  asset: 'ETH',
  network: 'ethereum',
  scheme: 'transferWithAuthorization',
  signature: '0x...',
  payer: '0x1234567890123456789012345678901234567890',
  payee: '0x0987654321098765432109876543210987654321',
  validAfter: Math.floor(Date.now() / 1000).toString(),
  validBefore: Math.floor(Date.now() / 1000 + 3600).toString(),
  nonce: 'random_nonce_' + Date.now(),
  chainId: 1,
  metadata: {
    description: '跨链支付演示',
    reference: 'demo_payment_001'
  }
};

const destinationChain = {
  chainId: 'polkadot',
  chainType: ChainType.PARACHAIN,
  endpoint: 'wss://rpc.polkadot.io',
  accountId: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY'
};

const session = await xcmProtocol.createCrossChainPayment(
  paymentRequest,
  destinationChain
);

// 4. 监控支付状态
const tracking = xcmProtocol.getMessageTracking(session.messages[0].id);
console.log('支付状态:', tracking.status);

// 5. 获取统计信息
const stats = xcmProtocol.getStatistics();
console.log('系统统计:', stats);
```

### 配置说明

```typescript
const config: XCMCoordinatorConfig = {
  coordinatorId: 'my_coordinator_001',
  supportedChains: ['ethereum', 'polkadot', 'kusama'],
  routes: [
    {
      routeId: 'eth_to_polkadot',
      sourceChainId: 'ethereum',
      destinationChainId: 'polkadot',
      status: 'active',
      weight: 100,
      latencyThreshold: 10000,
      successRateThreshold: 95,
      fees: {
        baseFee: '0.001',
        perWeightFee: '0.0001',
        minimumFee: '0.001',
        token: 'DOT'
      },
      validatorEndpoints: ['wss://rpc.polkadot.io'],
      lastUpdated: Date.now()
    }
  ],
  encryption: {
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2',
    keyLength: 32,
    saltLength: 16,
    iterations: 100000
  },
  signature: {
    algorithm: 'Ed25519',
    hash: 'SHA-256',
    keyStrength: 256
  },
  messageQueue: {
    maxSize: 10000,
    batchSize: 100,
    flushInterval: 5000,
    retryPolicy: {
      maxRetries: 3,
      backoffMultiplier: 2,
      maxBackoff: 30000
    }
  },
  monitoring: {
    enableMetrics: true,
    metricsInterval: 30000,
    alertThresholds: {
      latency: 10000,
      errorRate: 5,
      queueSize: 1000
    }
  },
  security: {
    enableMessageSigning: true,
    enableMessageEncryption: true,
    keyRotationInterval: 86400000, // 24小时
    enableAudit: true
  }
};
```

## 消息格式

### XCM消息结构

```typescript
interface XCMMessage {
  version: XCMVersion;           // 消息版本 (2 或 3)
  id: string;                    // 消息唯一ID
  source: ChainInfo;             // 源链信息
  destination: ChainInfo;        // 目标链信息
  type: XCMMessageType;          // 消息类型
  payload: any;                  // 消息载荷
  timestamp: number;             // 创建时间戳
  expiresAt?: number;            // 过期时间
  priority: number;              // 优先级 (1-255)
  options?: MessageOptions;      // 消息选项
}
```

### 支持的消息类型

- `PAYMENT_REQUEST`: 支付请求
- `PAYMENT_RESPONSE`: 支付响应
- `PAYMENT_SETTLEMENT`: 支付结算
- `PAYMENT_CONFIRMATION`: 支付确认
- `ERROR_NOTIFICATION`: 错误通知
- `HEARTBEAT`: 心跳消息

## 安全机制

### 加密算法
- **对称加密**: AES-256-GCM
- **密钥交换**: RSA-OAEP
- **哈希算法**: SHA-256
- **密钥派生**: PBKDF2

### 签名算法
- **Ed25519**: 高性能椭圆曲线签名
- **ECDSA**: 兼容现有系统的签名
- **RSA-PSS**: 企业级签名方案

### 密钥管理
- 自动密钥生成
- 定期密钥轮换 (默认24小时)
- 加密私钥存储
- 使用统计监控

## 性能特性

### 路由优化
- 基于权重的路由选择
- 延迟和成功率评估
- 动态路由调整
- 故障转移机制

### 消息处理
- 消息压缩 (gzip)
- 批量处理支持
- 优先级队列
- 重试机制

### 监控指标
- 消息延迟
- 成功率统计
- 吞吐量监控
- 资源使用情况

## API参考

### XCMProtocol

#### 主要方法

- `initialize()`: 初始化协议
- `createCrossChainPayment()`: 创建跨链支付
- `processMessage()`: 处理消息
- `sendMessage()`: 发送消息
- `getMessageTracking()`: 获取消息跟踪
- `getStatistics()`: 获取统计信息
- `shutdown()`: 关闭协议

### XCMMessageHandler

- `createMessage()`: 创建消息
- `parseMessage()`: 解析消息
- `validateMessageStructure()`: 验证消息结构
- `serializeMessage()`: 序列化消息

### XCMMessageRouter

- `addRoute()`: 添加路由
- `removeRoute()`: 移除路由
- `routeMessage()`: 路由消息
- `getBestRoute()`: 获取最佳路由

### XCMSecurityManager

- `encryptMessage()`: 加密消息
- `decryptMessage()`: 解密消息
- `signMessage()`: 签名消息
- `verifyMessageSignature()`: 验证签名
- `generateKeyPair()`: 生成密钥对

### XCMTrackingManager

- `startTracking()`: 开始跟踪
- `updateTrackingStatus()`: 更新状态
- `getTracking()`: 获取跟踪信息
- `generateReport()`: 生成报告

### XCMPaymentCoordinator

- `initiateCrossChainPayment()`: 启动跨链支付
- `handleCrossChainResponse()`: 处理响应
- `confirmCrossChainPayment()`: 确认支付
- `getPaymentSession()`: 获取支付会话

## 错误处理

### 常见错误类型

- `MESSAGE_VALIDATION_FAILED`: 消息验证失败
- `ROUTING_ERROR`: 路由错误
- `ENCRYPTION_ERROR`: 加密错误
- `SIGNATURE_VERIFICATION_FAILED`: 签名验证失败
- `TIMEOUT_ERROR`: 超时错误
- `NETWORK_ERROR`: 网络错误

### 错误恢复

- 自动重试机制
- 故障转移路由
- 降级处理
- 错误报告和告警

## 最佳实践

### 性能优化
1. 使用消息压缩减少传输开销
2. 配置合适的批量处理大小
3. 定期清理过期数据
4. 监控关键性能指标

### 安全建议
1. 启用消息签名和加密
2. 定期轮换加密密钥
3. 使用强密码保护私钥
4. 启用审计日志

### 监控建议
1. 设置合理的告警阈值
2. 监控消息延迟和成功率
3. 跟踪资源使用情况
4. 定期生成性能报告

## 故障排除

### 常见问题

**消息路由失败**
- 检查路由配置
- 验证网络连接
- 确认链端点可用性

**加密/解密错误**
- 检查密钥配置
- 验证密钥格式
- 确认算法兼容性

**性能问题**
- 调整批量处理大小
- 优化路由配置
- 检查系统资源

### 调试模式

启用详细日志记录：

```typescript
const config = {
  // ... 其他配置
  monitoring: {
    enableMetrics: true,
    metricsInterval: 10000,
    debugMode: true  // 启用调试模式
  }
};
```

## 示例代码

查看 `examples/` 目录获取完整的使用示例：

- `xcm-integration-example.ts`: 完整的集成示例
- 跨链支付演示
- 消息处理演示
- 路由管理演示
- 密钥管理演示

## 贡献指南

欢迎提交Issue和Pull Request来改进XCM协议。

### 开发环境设置

```bash
git clone https://github.com/x402-protocol/xcm.git
cd xcm
npm install
npm run build
npm test
```

### 代码规范

- 使用TypeScript
- 遵循ESLint规则
- 编写单元测试
- 更新文档

## 许可证

MIT License

## 支持

如有问题或建议，请：

1. 查看文档和FAQ
2. 搜索现有的GitHub Issues
3. 创建新的Issue描述问题
4. 联系维护团队

---

**XCM跨链消息协议** - 让跨链通信更安全、更可靠、更高效！
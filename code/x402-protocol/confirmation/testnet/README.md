# X402 协议支付确认机制

X402 协议的多链支付确认机制，提供完整的区块链验证、多链协调、超时重试、实时通知和监控功能。

## 功能特性

### 🔗 区块链验证
- 支持以太坊、Polkadot、AssetHub 多链网络
- 实时交易确认状态验证
- 可配置的确认数要求
- 自动网络连接状态监控

### 🔄 多链协调
- 智能确认策略（全部确认、多数确认、阈值确认、顺序确认）
- 并发交易处理
- 确认进度跟踪
- 失败恢复机制

### ⏰ 超时重试
- 多种重试策略（固定延迟、指数退避、线性延迟）
- 可配置的重试次数和延迟
- 智能退避算法
- 任务队列管理

### 📢 实时通知
- WebSocket 实时推送
- Webhook 外部集成
- 邮件通知支持
- 多渠道并发通知

### 📊 监控仪表板
- 实时性能指标收集
- 自定义告警规则
- 可视化监控界面
- 数据导出功能

## 快速开始

### 安装依赖

```bash
npm install web3 @polkadot/api axios nodemailer ws
npm install -D typescript jest @types/node
```

### 基本使用

```typescript
import { ConfirmationSystem } from './src/index';

// 创建确认系统
const confirmationSystem = new ConfirmationSystem({
  config: {
    networks: {
      ethereum: {
        chainId: 11155111,
        rpcUrl: 'https://sepolia.infura.io/v3/YOUR_KEY',
        confirmations: 12,
        blockTime: 12,
        timeout: 300
      },
      polkadot: {
        endpoint: 'wss://westend-rpc.polkadot.io',
        confirmations: 10,
        blockTime: 6,
        timeout: 180
      },
      assethub: {
        endpoint: 'wss://westend-asset-hub-rpc.polkadot.io',
        confirmations: 10,
        blockTime: 6,
        timeout: 180
      }
    }
  },
  enableMonitoring: true,
  enableNotifications: true
});

// 初始化系统
await confirmationSystem.initialize();

// 注册多链支付
const paymentId = await confirmationSystem.registerPayment({
  id: 'payment-001',
  transactions: [
    {
      hash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      network: 'ethereum'
    },
    {
      hash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      network: 'polkadot'
    }
  ],
  requiredConfirmations: 2
});

// 协调确认状态
const result = await confirmationSystem.coordinateConfirmations(paymentId, {
  type: 'majority'
});

console.log('确认结果:', result);
```

### 高级配置

```typescript
const advancedConfig = {
  timeout: {
    initialDelay: 1000,
    maxDelay: 30000,
    maxRetries: 5,
    backoffMultiplier: 2,
    jitter: true
  },
  confirmation: {
    minConfirmations: 3,
    maxConfirmations: 20,
    confirmationThreshold: 0.8,
    finalityThreshold: 0.95
  },
  notification: {
    enabled: true,
    channels: {
      websocket: {
        enabled: true,
        url: 'ws://localhost:8080'
      },
      webhook: {
        enabled: true,
        url: 'https://hooks.slack.com/services/YOUR/WEBHOOK/URL'
      },
      email: {
        enabled: true,
        smtpConfig: {
          host: 'smtp.gmail.com',
          port: 587,
          username: 'your-email@gmail.com',
          password: 'your-app-password'
        }
      }
    }
  },
  monitoring: {
    enabled: true,
    metricsInterval: 30,
    healthCheckInterval: 60,
    alertThresholds: {
      confirmationDelay: 60000,
      failureRate: 5,
      queueDepth: 100
    }
  }
};
```

## API 文档

### ConfirmationSystem 类

#### 初始化方法

- `initialize()`: 初始化系统
- `shutdown()`: 关闭系统

#### 支付管理

- `registerPayment(payment)`: 注册支付
- `coordinateConfirmations(paymentId, strategy)`: 协调确认
- `getPaymentStatus(paymentId)`: 获取支付状态
- `getAllPayments()`: 获取所有支付

#### 通知系统

- `sendNotification(event)`: 发送通知
- `getNotificationHistory(limit)`: 获取通知历史

#### 超时管理

- `scheduleTimeoutTask(task)`: 安排超时任务
- `getPerformanceMetrics()`: 获取性能指标

#### 监控功能

- `getCurrentMetrics()`: 获取当前指标
- `getMetricsHistory(limit)`: 获取历史指标
- `getAlerts()`: 获取告警配置
- `addAlert(config)`: 添加告警
- `exportData()`: 导出数据

### 配置选项

#### 网络配置

```typescript
networks: {
  ethereum: {
    chainId: number;
    rpcUrl: string;
    confirmations: number;
    blockTime: number;
    timeout: number;
  };
  polkadot: {
    endpoint: string;
    confirmations: number;
    blockTime: number;
    timeout: number;
  };
  assethub: {
    endpoint: string;
    confirmations: number;
    blockTime: number;
    timeout: number;
  };
}
```

#### 确认策略

```typescript
// 全部确认
{ type: 'all' }

// 多数确认
{ type: 'majority' }

// 阈值确认
{ type: 'threshold', threshold: 0.8 }

// 顺序确认
{ 
  type: 'sequential', 
  sequentialOrder: ['ethereum', 'polkadot', 'assethub'] 
}
```

## 使用示例

### 基本示例

运行基本使用示例：

```bash
npx ts-node examples/basic-usage.ts
```

### 高级示例

运行高级功能示例：

```bash
npx ts-node examples/advanced-usage.ts
```

## 测试

### 运行测试

```bash
# 运行所有测试
npm test

# 运行特定测试文件
npm test -- tests/blockchain-verifier.test.ts
npm test -- tests/multi-chain-coordinator.test.ts
npm test -- tests/timeout-retry-manager.test.ts
npm test -- tests/notification-system.test.ts
npm test -- tests/integration.test.ts

# 运行测试并生成覆盖率报告
npm run test:coverage
```

### 测试类型

- **单元测试**: 测试各个组件的基本功能
- **集成测试**: 测试组件间的协作
- **性能测试**: 测试系统在高负载下的表现
- **错误处理测试**: 测试异常情况的处理

## 监控和告警

### 内置告警

系统提供以下内置告警：

- **高失败率**: 确认成功率低于 95%
- **网络离线**: 任何网络连接断开
- **高队列深度**: 待处理任务超过 100 个
- **高内存使用**: 内存使用率超过 80%

### 自定义告警

```typescript
// 添加自定义告警
const alertId = confirmationSystem.addAlert({
  name: 'High Priority Payment Timeout',
  condition: 'confirmations.pending > 0 && queue.pendingTasks > 20',
  threshold: 1,
  severity: 'critical',
  enabled: true,
  channels: ['email', 'webhook', 'websocket'],
  cooldown: 60000
});

// 注册告警回调
monitoring.registerAlertCallback(alertId, (alert, data) => {
  console.log('告警触发:', alert.name);
  // 处理告警逻辑
});
```

### 监控指标

系统收集以下指标：

- **确认统计**: 总数、成功、失败、待处理、成功率
- **网络状态**: 在线状态、区块高度、交易数、平均确认时间
- **队列状态**: 待处理任务、处理中任务、失败任务、平均等待时间
- **通知统计**: 发送数量、失败数量、各渠道统计
- **性能指标**: CPU使用率、内存使用率、运行时间、请求频率

## 最佳实践

### 1. 配置优化

- 根据网络特性调整确认数要求
- 设置合理的超时和重试参数
- 启用适当的监控和告警

### 2. 错误处理

- 总是处理异步操作的错误
- 使用重试机制处理临时网络问题
- 设置合理的超时时间

### 3. 性能优化

- 定期清理过期数据
- 监控队列长度和性能指标
- 根据负载调整配置参数

### 4. 安全考虑

- 验证交易签名的有效性
- 实施速率限制
- 保护敏感配置信息

## 故障排除

### 常见问题

1. **网络连接失败**
   - 检查 RPC 端点配置
   - 验证网络连通性
   - 查看连接状态日志

2. **确认超时**
   - 调整超时时间设置
   - 检查网络确认速度
   - 验证交易是否已广播

3. **通知发送失败**
   - 检查通知渠道配置
   - 验证网络连接
   - 查看错误日志

### 日志调试

启用详细日志：

```typescript
import { LogLevel } from './src/utils/logger';

const logger = new Logger('ConfirmationSystem', LogLevel.DEBUG);
```

## 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 创建 Pull Request

## 许可证

MIT License

## 支持

如有问题或建议，请创建 Issue 或联系开发团队。
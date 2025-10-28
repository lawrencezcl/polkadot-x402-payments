# XCM测试网间通道配置

本模块提供了完整的测试网间XCM通道配置和管理功能，支持Westend、Rococo和AssetHub之间的跨链消息传递。

## 功能特性

### 🏗️ 架构设计
- **网络拓扑管理**: 支持多网络间的XCM通道架构设计
- **通道配置**: 灵活的通道参数配置和状态管理
- **资产中心支持**: 专门的AssetHub配置和资产管理

### 📨 XCM v3消息格式
- **完整消息格式**: 支持XCM v3标准消息格式
- **消息模板**: 预定义的资产转移、远程转账等消息模板
- **消息验证**: 完整的消息格式验证和错误处理

### 🔧 通道初始化和注册
- **自动初始化**: 批量初始化所有配置的通道
- **注册管理**: 自动化通道注册和状态跟踪
- **健康检查**: 定期的通道健康状态检查

### 🛣️ 路由规则
- **多种策略**: 支持最短路径、最低成本、最快速度等路由策略
- **规则配置**: 灵活的路由规则定义和条件匹配
- **动态路由**: 基于实时网络状况的动态路由选择

### 📊 监控和管理
- **实时监控**: 全面的通道性能指标监控
- **告警系统**: 智能告警检测和通知机制
- **管理操作**: 支持通道启停、重启、维护模式等操作

## 网络架构

### 支持的网络
- **Westend**: Polkadot测试网中继链
- **Rococo**: Polkadot测试网中继链
- **AssetHub Westend**: Westend资产中心
- **AssetHub Rococo**: Rococo资产中心

### 通道配置
- **Westend-Rococo**: 主要中继通道
- **Westend-AssetHub**: 资产转移通道
- **Rococo-AssetHub**: 资产转移通道
- **跨AssetHub**: 跨网络资产转移通道

## 快速开始

### 1. 基本使用

```typescript
import XCMTestnetManager from './testnet';

const manager = new XCMTestnetManager();

// 初始化测试网
const result = await manager.initialize();
console.log('初始化结果:', result);

// 发送XCM消息
const message = messageBuilder.createTransferMessage(
  'westend',
  'asset-hub-westend',
  asset,
  destination
);

const response = await manager.sendMessage(message);
console.log('消息响应:', response);
```

### 2. 通道管理

```typescript
import { ManagementAction } from './testnet';

// 启用通道
const enableResult = await manager.executeManagement({
  action: ManagementAction.ENABLE,
  channelId: 'westend-asset-hub',
  requestedBy: 'admin',
  reason: '启用资产转移'
});

// 查看通道状态
const status = manager.getChannelInfo('westend-asset-hub');
console.log('通道状态:', status);
```

### 3. 监控和告警

```typescript
// 获取监控指标
const metrics = manager.getMetrics();
console.log('监控指标:', metrics);

// 获取告警信息
const alerts = manager.getAlerts();
console.log('当前告警:', alerts);

// 解决告警
if (alerts.length > 0) {
  manager.resolveAlert(alerts[0].id);
}
```

## 配置说明

### XCMTestnetConfig

```typescript
interface XCMTestnetConfig {
  environment: 'development' | 'staging' | 'production';
  version: string;
  networks: string[];
  channels: string[];
  monitoring: {
    enabled: boolean;
    interval: number;        // 监控间隔(毫秒)
    retention: number;       // 数据保留时间(秒)
  };
  security: {
    encryptionEnabled: boolean;
    signatureRequired: boolean;
    rateLimit: number;       // 每秒最大消息数
  };
}
```

### 默认配置

```typescript
const DEFAULT_CONFIG = {
  environment: 'development',
  version: '3.0.0',
  networks: ['westend', 'rococo', 'asset-hub-westend', 'asset-hub-rococo'],
  channels: ['westend-rococo', 'westend-asset-hub', 'rococo-asset-hub', 'cross-asset-hub'],
  monitoring: {
    enabled: true,
    interval: 30000,    // 30秒
    retention: 3600     // 1小时
  },
  security: {
    encryptionEnabled: true,
    signatureRequired: true,
    rateLimit: 1000
  }
};
```

## API参考

### XCMTestnetManager

#### 主要方法

- `initialize(): Promise<{success: boolean, message: string}>`
  - 初始化测试网和所有通道

- `sendMessage(message: XCMMessage): Promise<XCMResponse>`
  - 发送XCM消息并返回响应

- `executeManagement(request: ManagementRequest): Promise<ManagementResponse>`
  - 执行通道管理操作

- `getStatus(): XCMTestnetStatus`
  - 获取系统状态

- `shutdown(): Promise<void>`
  - 关闭测试网

#### 查询方法

- `getNetworkInfo(networkId: string)`
- `getChannelInfo(channelId: string)`
- `getAllNetworks(): NetworkConfig[]`
- `getAllChannels(): ChannelConfig[]`
- `getMetrics(channelId?: string)`
- `getAlerts(channelId?: string)`

### XCMMessageBuilder

#### 消息创建方法

- `createTransferMessage()`: 创建资产转移消息
- `createTeleportMessage()`: 创建远程转账消息
- `createReserveTransferMessage()`: 创建储备转移消息
- `createTransactMessage()`: 创建通用交易消息

#### 验证方法

- `validateMessage(message: XCMMessage)`: 验证消息格式

### 管理操作类型

```typescript
enum ManagementAction {
  ENABLE = 'enable',           // 启用通道
  DISABLE = 'disable',         // 禁用通道
  RESTART = 'restart',         // 重启通道
  RESET = 'reset',             // 重置通道
  MAINTENANCE_MODE = 'maintenance_mode',  // 设置维护模式
  UPDATE_CONFIG = 'update_config'         // 更新配置
}
```

## 监控指标

### 通道指标
- **延迟 (Latency)**: 消息传输延迟
- **吞吐量 (Throughput)**: 每秒处理消息数
- **错误率 (Error Rate)**: 失败消息比例
- **通道利用率 (Channel Utilization)**: 通道使用率
- **可靠性 (Reliability)**: 通道可靠性
- **成本 (Cost)**: 消息传输成本

### 告警类型
- **高延迟**: 延迟超过阈值
- **低吞吐量**: 吞吐量低于阈值
- **高错误率**: 错误率超过阈值
- **通道下线**: 通道连接中断
- **成本阈值**: 成本超过预算
- **消息积压**: 消息队列过满

## 路由策略

### 支持的策略
- **最短路径 (Shortest Path)**: 跳数最少的路径
- **最低成本 (Lowest Cost)**: 成本最低的路径
- **最快速度 (Fastest)**: 延迟最小的路径
- **负载均衡 (Load Balanced)**: 均衡网络负载
- **优先级 (Priority Based)**: 基于优先级的路径选择

### 路由规则配置
```typescript
interface RoutingRule {
  id: string;
  name: string;
  source: string;
  destination: string;
  strategy: RoutingStrategy;
  priority: number;
  conditions: {
    messageType?: XCMMessageType;
    assetId?: string;
    amount?: { min?: string; max?: string };
  };
  constraints: {
    maxLatency?: number;
    maxCost?: string;
    maxHops?: number;
  };
}
```

## 错误处理

### 常见错误类型
- **配置错误**: 无效的配置参数
- **网络错误**: 网络连接问题
- **消息错误**: XCM消息格式错误
- **路由错误**: 无法找到有效路由
- **权限错误**: 缺乏必要权限

### 错误响应格式
```typescript
interface XCMResponse {
  messageId: string;
  status: 'success' | 'error' | 'pending';
  result?: any;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: number;
  executionTime: number;
}
```

## 最佳实践

### 1. 初始化
- 在应用启动时初始化测试网
- 检查初始化结果并处理失败情况
- 设置合适的监控间隔

### 2. 消息发送
- 验证消息格式后再发送
- 处理发送失败和重试逻辑
- 监控消息执行时间

### 3. 监控
- 定期检查通道健康状态
- 及时处理告警信息
- 保持监控数据的定期清理

### 4. 管理操作
- 记录所有管理操作的原因
- 在维护模式期间通知用户
- 定期重启通道以保持最佳性能

## 示例代码

查看 `examples.ts` 文件获取完整的使用示例，包括：
- 基本初始化和使用
- 发送XCM消息
- 通道管理操作
- 监控和告警
- 路由规则管理
- 完整工作流程

## 注意事项

1. **测试环境**: 本模块专为测试网设计，不应在生产环境使用
2. **网络依赖**: 需要稳定的网络连接来确保跨链消息传递
3. **资源限制**: 注意消息大小和频率限制
4. **安全考虑**: 在生产环境中需要额外的安全措施

## 贡献

欢迎提交Issue和Pull Request来改进这个模块。

## 许可证

本项目采用MIT许可证。
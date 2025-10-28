# 波卡多测试网切换功能

本项目实现了完整的多测试网环境切换和管理功能，包括网络状态持久化、自动重连机制、网络配置验证等功能。

## 功能特性

### 核心功能
- ✅ **多网络管理**: 支持 Polkadot 主网、Kusama、Paseo 测试网、Westend 测试网、AssetHub 等
- ✅ **网络切换**: 快速在多个网络间切换，支持状态保持
- ✅ **自动重连**: 连接断开时自动重连，支持指数退避策略
- ✅ **状态持久化**: 网络选择和偏好设置本地保存
- ✅ **配置验证**: 完整的网络配置验证和错误提示
- ✅ **健康监控**: 实时网络健康状态监控和评分

### UI 组件功能
- ✅ **网络选择器**: 直观的网络选择界面
- ✅ **状态显示**: 实时显示连接状态和健康分数
- ✅ **搜索过滤**: 支持按网络类型、名称搜索
- ✅ **历史记录**: 显示网络切换历史
- ✅ **详细信息**: 显示网络配置、端点等信息

## 文件结构

```
code/polkadot-network/
├── managers/
│   └── network-switcher.ts      # NetworkManager 类实现
├── components/
│   └── NetworkSelector.tsx      # 网络选择 UI 组件
├── examples/
│   └── network-switcher-examples.tsx # 使用示例
└── README.md                    # 本文档
```

## 快速开始

### 1. 基础使用

```typescript
import { NetworkSwitcher } from '../managers/network-switcher';
import NetworkSelector from '../components/NetworkSelector';

// 创建网络切换器实例
const switcher = new NetworkSwitcher({
  defaultNetwork: 'paseo',        // 默认网络
  enablePersistence: true,        // 启用状态持久化
  autoReconnect: true,            // 启用自动重连
  enableHealthCheck: true         // 启用健康检查
});

// 初始化
await switcher.initialize();

// 监听网络变化事件
switcher.on('switchComplete', (event) => {
  console.log(`切换到网络: ${event.data.network}`);
});

// 手动切换网络
await switcher.switchNetwork('westend');
```

### 2. React 组件使用

```tsx
import React, { useState, useEffect } from 'react';
import { NetworkSwitcher } from '../managers/network-switcher';
import NetworkSelector from '../components/NetworkSelector';

function MyApp() {
  const [switcher] = useState(() => new NetworkSwitcher());

  useEffect(() => {
    switcher.initialize();
    return () => switcher.destroy();
  }, [switcher]);

  const handleNetworkChange = (networkName: string, networkInfo: NetworkInfo) => {
    console.log('网络变化:', networkName, networkInfo);
  };

  const handleConnectionChange = (isConnected: boolean, status: any) => {
    console.log('连接状态:', isConnected, status);
  };

  return (
    <NetworkSelector
      switcher={switcher}
      onNetworkChange={handleNetworkChange}
      onConnectionChange={handleConnectionChange}
      showTestnets={true}
      showMainnets={true}
      showHistory={true}
      enableSearch={true}
      compact={false}
    />
  );
}
```

## API 文档

### NetworkSwitcher 类

#### 构造函数选项

```typescript
interface NetworkSwitcherOptions {
  defaultNetwork?: string;           // 默认网络名称
  enablePersistence?: boolean;       // 是否启用状态持久化
  autoReconnect?: boolean;           // 是否启用自动重连
  reconnectDelay?: number;           // 重连延迟时间(毫秒)
  maxReconnectAttempts?: number;     // 最大重连次数
  enableHealthCheck?: boolean;       // 是否启用健康检查
  healthCheckInterval?: number;      // 健康检查间隔(毫秒)
  fallbackEndpoints?: string[];      // 备用端点列表
}
```

#### 主要方法

##### 初始化和销毁
```typescript
// 初始化网络切换器
await switcher.initialize();

// 销毁实例，清理资源
await switcher.destroy();
```

##### 网络管理
```typescript
// 切换网络
await switcher.switchNetwork(networkName, options);

// 获取当前网络名称
const currentNetwork = switcher.getCurrentNetwork();

// 获取当前网络配置
const config = switcher.getCurrentNetworkConfig();

// 获取所有可用网络
const networks = switcher.getAvailableNetworks();
```

##### 状态查询
```typescript
// 检查是否已连接
const isConnected = switcher.isConnected();

// 检查是否正在连接
const isConnecting = switcher.isConnecting();

// 获取连接状态
const status = switcher.getConnectionStatus();

// 获取网络信息
const info = switcher.getNetworkInfo(networkName);
```

##### 配置验证
```typescript
// 验证网络配置
const validation = switcher.validateNetworkConfig(networkName);
// 返回: { isValid: boolean, errors: string[], warnings: string[], suggestions: string[] }
```

##### 历史和统计
```typescript
// 获取网络历史
const history = switcher.getNetworkHistory();

// 获取统计信息
const stats = switcher.getStatistics();
// 返回: { totalConnections, successfulSwitches, failedSwitches, averageConnectionTime }
```

##### 用户偏好
```typescript
// 设置用户偏好
switcher.setUserPreference('autoReconnect', false);

// 获取用户偏好
const autoReconnect = switcher.getUserPreference('autoReconnect');

// 管理首选端点
switcher.addPreferredEndpoint('polkadot', 'wss://custom-endpoint.com');
const preferred = switcher.getPreferredEndpoints('polkadot');
```

#### 事件系统

```typescript
// 监听网络切换开始
switcher.on('switchStart', (event) => {
  console.log('开始切换:', event.data);
});

// 监听网络切换完成
switcher.on('switchComplete', (event) => {
  console.log('切换完成:', event.data);
});

// 监听网络切换失败
switcher.on('switchFailed', (event) => {
  console.log('切换失败:', event.data);
});

// 监听连接状态变化
switcher.on('connected', (event) => {
  console.log('已连接:', event.data);
});

switcher.on('disconnected', (event) => {
  console.log('连接断开:', event.data);
});

// 监听状态变化
switcher.on('statusChange', (event) => {
  console.log('状态变化:', event.data);
});

// 监听重连失败
switcher.on('reconnectFailed', (event) => {
  console.log('重连失败:', event.data);
});
```

### NetworkSelector 组件

#### Props

```typescript
interface NetworkSelectorProps {
  switcher: NetworkSwitcher;        // 网络切换器实例
  onNetworkChange?: (networkName: string, networkInfo: NetworkInfo) => void; // 网络变化回调
  onConnectionChange?: (isConnected: boolean, status: any) => void; // 连接状态变化回调
  showTestnets?: boolean;           // 是否显示测试网
  showMainnets?: boolean;           // 是否显示主网
  showHistory?: boolean;            // 是否显示历史记录
  enableSearch?: boolean;           // 是否启用搜索
  compact?: boolean;                // 是否使用紧凑模式
  className?: string;               // 自定义样式类
}
```

## 网络配置

### 支持的网络

| 网络 | 类型 | 代币 | 描述 |
|------|------|------|------|
| polkadot | 主网 | DOT | Polkadot 主网 |
| kusama | 主网 | KSM | Kusama 金丝雀网络 |
| assethub | 主网 | DOT | AssetHub 资产中心 |
| paseo | 测试网 | PAS | Paseo 测试网 |
| westend | 测试网 | WND | Westend 测试网 |

### 网络端点

每个网络配置了多个 RPC 端点用于故障转移：

```typescript
// 示例：Polkadot 主网端点
const polkadotEndpoints = [
  'wss://rpc.polkadot.io',
  'wss://polkadot-rpc.dwellir.com',
  'wss://polkadot.api.onfinality.io/public-ws',
  'wss://polkadot.publicnode.com'
];
```

## 高级功能

### 1. 状态持久化

网络切换器支持自动保存和恢复以下数据：
- 当前选择的网络
- 网络切换历史
- 用户偏好设置
- 连接统计信息

```typescript
// 启用持久化
const switcher = new NetworkSwitcher({
  enablePersistence: true  // 默认启用
});

// 清除持久化数据
switcher.clearPersistenceData();
```

### 2. 自动重连机制

当连接断开时，系统会自动尝试重连：

- **指数退避**: 重连间隔逐渐增加
- **最大重连次数**: 防止无限重连
- **状态保持**: 重连时保持网络选择状态

```typescript
const switcher = new NetworkSwitcher({
  autoReconnect: true,           // 启用自动重连
  reconnectDelay: 3000,          // 初始重连延迟 3秒
  maxReconnectAttempts: 5        // 最多重连 5 次
});
```

### 3. 健康监控

系统会定期检查网络健康状态：

- **响应时间**: 测量 RPC 调用响应时间
- **健康分数**: 0-1 之间的健康评分
- **自动切换**: 健康分数过低时自动重连

```typescript
const switcher = new NetworkSwitcher({
  enableHealthCheck: true,       // 启用健康检查
  healthCheckInterval: 30000     // 每 30 秒检查一次
});
```

### 4. 配置验证

在切换网络前会验证配置的有效性：

- **必需字段**: 检查必要的配置项
- **格式验证**: 验证 URL、地址前缀等格式
- **端点可用性**: 检查端点配置
- **建议提示**: 提供优化建议

```typescript
const validation = switcher.validateNetworkConfig('polkadot');
console.log(validation);
// {
//   isValid: true,
//   errors: [],
//   warnings: ['建议使用多个端点'],
//   suggestions: ['当前是主网，适合生产环境使用']
// }
```

## 使用示例

项目包含了完整的使用示例：

1. **基础使用** (`BasicUsageExample`): 展示基本功能
2. **高级配置** (`AdvancedConfigExample`): 展示高级配置选项
3. **配置验证** (`ValidationExample`): 展示网络配置验证功能
4. **完整应用** (`CompleteAppExample`): 展示完整的应用界面

```typescript
import {
  BasicUsageExample,
  AdvancedConfigExample,
  ValidationExample,
  CompleteAppExample
} from '../examples/network-switcher-examples';
```

## 最佳实践

### 1. 错误处理

```typescript
try {
  await switcher.switchNetwork('polkadot');
} catch (error) {
  console.error('网络切换失败:', error);
  // 显示用户友好的错误信息
  showNotification('网络切换失败，请检查网络连接');
}
```

### 2. 事件监听

```typescript
useEffect(() => {
  // 监听连接状态
  const handleConnected = () => {
    setConnectionStatus('connected');
  };

  const handleDisconnected = () => {
    setConnectionStatus('disconnected');
  };

  switcher.on('connected', handleConnected);
  switcher.on('disconnected', handleDisconnected);

  return () => {
    switcher.off('connected', handleConnected);
    switcher.off('disconnected', handleDisconnected);
  };
}, [switcher]);
```

### 3. 性能优化

```typescript
// 使用紧凑模式减少渲染开销
<NetworkSelector
  switcher={switcher}
  compact={true}  // 减少详细信息显示
  enableSearch={false}  // 禁用搜索功能（如果不需要）
/>

// 定期清理历史记录
useEffect(() => {
  const interval = setInterval(() => {
    if (switcher.getNetworkHistory().length > 20) {
      // 清理过长的历史记录
      switcher.clearPersistenceData();
    }
  }, 60000); // 每分钟检查一次

  return () => clearInterval(interval);
}, [switcher]);
```

## 故障排除

### 常见问题

1. **连接失败**
   - 检查网络端点是否可访问
   - 确认防火墙设置
   - 尝试使用备用端点

2. **切换缓慢**
   - 检查网络延迟
   - 调整重连延迟设置
   - 减少健康检查频率

3. **状态丢失**
   - 确认启用了持久化功能
   - 检查 localStorage 是否可用
   - 验证数据序列化是否正常

### 调试模式

```typescript
// 启用详细日志
const switcher = new NetworkSwitcher({
  // ... 其他配置
});

// 监听所有事件进行调试
const events = ['switchStart', 'switchComplete', 'switchFailed', 'connected', 'disconnected', 'error'];
events.forEach(eventType => {
  switcher.on(eventType, (event) => {
    console.log(`[DEBUG] ${event.type}:`, event.data);
  });
});
```

## 贡献指南

欢迎提交 Issue 和 Pull Request 来改进这个项目。

### 开发环境设置

```bash
# 安装依赖
npm install

# 运行测试
npm test

# 构建项目
npm run build
```

### 代码规范

- 使用 TypeScript 进行类型安全
- 遵循 ESLint 配置
- 编写单元测试
- 更新文档

## 许可证

MIT License

## 更新日志

### v1.0.0
- 初始版本发布
- 实现基础网络切换功能
- 添加 UI 组件
- 支持状态持久化
- 实现自动重连机制
- 添加配置验证功能
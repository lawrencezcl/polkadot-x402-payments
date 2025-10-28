# 波卡网络状态监控系统

一个完整的波卡网络状态实时监控系统，提供网络连接状态监控、区块同步跟踪、性能指标监控和告警管理功能。

## 功能特性

### 🔌 网络状态监控
- 实时监控网络连接状态
- 显示连接时间和运行时间
- 跟踪对等节点数量
- 显示节点版本信息

### 📊 区块信息跟踪
- 实时显示最新区块高度
- 区块哈希和父区块哈希信息
- 区块时间戳和作者信息
- 状态根和Extrinsics根

### 🔄 同步状态监控
- 实时同步进度显示
- 同步速度监控
- 剩余时间估算
- Warp同步支持

### 📈 性能指标监控
- **TPS (每秒交易数)**: 实时交易处理速度
- **网络延迟**: API响应时间监控
- **内存使用率**: 节点内存占用情况
- **CPU使用率**: 处理器使用情况
- **带宽监控**: 网络输入输出流量

### 🚨 智能告警系统
- **多级别告警**: 严重、高级、中级、低级
- **可配置阈值**: 自定义告警触发条件
- **告警冷却**: 防止重复告警
- **告警确认**: 支持告警确认和解决状态

### 📱 监控仪表板
- 响应式设计，支持桌面和移动设备
- 实时数据图表展示
- 告警管理面板
- 配置管理界面

## 项目结构

```
monitoring/
├── src/                    # 核心监控服务
│   └── index.ts           # PolkadotMonitoringService 主服务
├── components/            # React 组件
│   ├── MonitoringDashboard.tsx    # 主仪表板
│   ├── NetworkStatusCard.tsx      # 网络状态卡片
│   ├── BlockInfoCard.tsx          # 区块信息卡片
│   ├── SyncStatusCard.tsx         # 同步状态卡片
│   ├── MetricsChart.tsx           # 指标图表
│   ├── AlertsPanel.tsx            # 告警面板
│   └── AlertConfigPanel.tsx       # 告警配置面板
├── types/                # TypeScript 类型定义
│   └── index.ts          # 监控相关类型
├── config/               # 配置文件
│   └── index.ts          # 默认配置和告警规则
├── utils/                # 工具函数
│   └── index.ts          # 格式化、计算等工具
├── index.tsx            # 应用入口
├── index.css            # 样式文件
└── README.md            # 项目文档
```

## 快速开始

### 安装依赖

```bash
npm install react react-dom typescript @types/react @types/react-dom
npm install tailwindcss autoprefixer postcss
npm install @polkadot/api @polkadot/types
```

### 配置监控

```typescript
import { PolkadotMonitoringService } from './src';

const monitoringService = new PolkadotMonitoringService({
  endpoint: 'wss://polkadot.api.onfinality.io/public-ws',
  updateInterval: 5000,        // 更新间隔 5秒
  historyRetention: 24,        // 历史数据保留 24小时
  enableMetrics: true,         // 启用指标监控
  enableNotifications: true    // 启用通知
});
```

### 启动监控

```typescript
// 启动监控服务
await monitoringService.start();

// 监听事件
monitoringService.on('networkStatusUpdated', (status) => {
  console.log('网络状态更新:', status);
});

monitoringService.on('alertTriggered', (alert) => {
  console.log('告警触发:', alert.message);
});

// 获取监控状态
const state = monitoringService.getState();
```

### 集成到 React 应用

```tsx
import React from 'react';
import MonitoringDashboard from './components/MonitoringDashboard';
import { PolkadotMonitoringService } from './src';

function App() {
  return (
    <div className="App">
      <MonitoringDashboard />
    </div>
  );
}
```

## 告警配置

### 默认告警规则

系统预置了以下告警规则：

1. **连接断开** - 严重级别
   - 监控指标: 网络连接
   - 触发条件: 连接断开

2. **同步失败** - 高级别
   - 监控指标: 同步状态
   - 触发条件: 同步失败

3. **TPS过低** - 中级别
   - 监控指标: TPS
   - 触发条件: 小于 10

4. **网络延迟过高** - 中级别
   - 监控指标: 网络延迟
   - 触发条件: 大于 1000ms

5. **同步速度过慢** - 低级别
   - 监控指标: 同步速度
   - 触发条件: 小于 1 blocks/s

6. **内存使用率过高** - 中级别
   - 监控指标: 内存使用率
   - 触发条件: 大于 80%

7. **CPU使用率过高** - 中级别
   - 监控指标: CPU使用率
   - 触发条件: 大于 80%

### 自定义告警

```typescript
// 添加自定义告警
const customAlert: AlertConfig = {
  id: 'custom-high-tps',
  name: 'TPS异常高',
  metric: 'tps',
  threshold: 1000,
  comparison: 'gt',
  severity: 'high',
  enabled: true,
  cooldown: 300,
  lastTriggered: 0
};

monitoringService.updateAlertConfig('custom-high-tps', customAlert);
```

## API 参考

### PolkadotMonitoringService

#### 方法

- `start(): Promise<void>` - 启动监控服务
- `stop(): void` - 停止监控服务
- `getState(): MonitoringState` - 获取当前监控状态
- `getHistory(hours: number)` - 获取历史数据
- `getActiveAlerts(): Alert[]` - 获取活跃告警
- `getAllAlerts(): Alert[]` - 获取所有告警
- `acknowledgeAlert(alertId: string)` - 确认告警
- `resolveAlert(alertId: string)` - 解决告警
- `updateAlertConfig(configId: string, updates: Partial<AlertConfig>)` - 更新告警配置

#### 事件

- `started` - 监控服务启动
- `stopped` - 监控服务停止
- `networkStatusUpdated` - 网络状态更新
- `blockInfoUpdated` - 区块信息更新
- `syncStatusUpdated` - 同步状态更新
- `metricsUpdated` - 指标更新
- `alertTriggered` - 告警触发
- `alertAcknowledged` - 告警确认
- `alertResolved` - 告警解决

## 监控指标

### 网络指标
- **TPS**: 每秒处理的交易数
- **网络延迟**: API请求响应时间
- **对等节点数**: 当前连接的对等节点数量

### 系统指标
- **内存使用率**: 节点进程内存占用百分比
- **CPU使用率**: 处理器使用百分比
- **带宽输入/输出**: 网络流量统计

### 区块指标
- **区块高度**: 当前区块编号
- **区块时间**: 区块产生间隔
- **交易数/区块**: 每个区块包含的交易数量

## 样式定制

项目使用 Tailwind CSS，支持以下自定义：

### 颜色主题
```css
/* 自定义颜色 */
:root {
  --color-success: #10B981;
  --color-warning: #F59E0B;
  --color-error: #EF4444;
  --color-info: #3B82F6;
}
```

### 组件样式
```css
/* 自定义监控卡片样式 */
.monitoring-card {
  @apply bg-white rounded-lg shadow-lg border border-gray-200;
}
```

## 部署建议

### 生产环境配置
```typescript
const productionConfig = {
  endpoint: 'wss://your-polkadot-node:9944',
  updateInterval: 10000,        // 10秒更新间隔
  historyRetention: 168,        // 保留7天历史数据
  enableMetrics: true,
  enableNotifications: true
};
```

### 性能优化
1. **调整更新频率**: 根据需要调整 `updateInterval`
2. **历史数据管理**: 合理设置 `historyRetention`
3. **告警冷却**: 设置合适的告警冷却时间避免垃圾告警
4. **图表数据点**: 限制显示的数据点数量

## 故障排除

### 常见问题

1. **连接失败**
   - 检查网络连接
   - 验证WebSocket端点
   - 确认防火墙设置

2. **数据不更新**
   - 检查监控服务是否启动
   - 查看控制台错误信息
   - 验证事件监听器设置

3. **告警不触发**
   - 确认告警配置正确
   - 检查阈值设置
   - 验证告警启用状态

### 调试模式
```typescript
// 启用详细日志
const monitoringService = new PolkadotMonitoringService({
  // ... 其他配置
});

// 监听所有事件
monitoringService.on('*', (event, data) => {
  console.log(`事件: ${event}`, data);
});
```

## 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 许可证

MIT License

## 支持

如有问题或建议，请创建 Issue 或联系维护者。
# 跨链消息路由系统 - Testnet版本

一个功能完整的跨链消息路由系统，支持智能路径选择、负载均衡、故障转移和性能监控。

## 🌟 功能特性

### 1. 智能路由算法
- **最短路径算法**: 优先选择跳数最少的路径
- **最低成本算法**: 优先选择交易费用最低的路径
- **最快路径算法**: 优先选择延迟最低的路径
- **最可靠路径算法**: 优先选择成功率最高的路径
- **负载均衡算法**: 优先选择负载最低的路径

### 2. 多跳路由和负载均衡
- 支持多链之间的多跳路由
- 多种负载均衡策略：轮询、加权、最少连接、基于延迟、基于成本
- 实时负载监控和动态调整

### 3. 故障转移机制
- 自动健康检查和故障检测
- 多级故障转移策略
- 手动故障转移和恢复控制
- 故障历史记录和分析

### 4. 性能监控和优化
- 实时性能指标收集
- 延迟、成功率、成本趋势分析
- 智能优化建议生成
- 性能告警和通知

### 5. 管理界面和API
- 现代化的Web管理界面
- RESTful API接口
- 实时WebSocket通信
- 详细的系统监控面板

## 🚀 快速开始

### 环境要求
- Node.js 16.0+
- npm 或 yarn
- 至少 2GB 内存
- 网络连接

### 安装依赖
```bash
cd code/cross-chain/routing/testnet
npm install
```

### 编译代码
```bash
npm run build
```

### 启动服务
```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

服务启动后：
- **API服务**: http://localhost:3000
- **管理界面**: http://localhost:3001
- **监控面板**: http://localhost:3001/monitoring

## 📖 API文档

### 核心接口

#### 1. 健康检查
```http
GET /health
```

#### 2. 创建路由请求
```http
POST /api/v1/route
Content-Type: application/json

{
  "id": "route_123",
  "sourceChain": "polkadot-testnet",
  "destinationChain": "sepolia",
  "messageType": "transfer",
  "payload": {
    "amount": "1000000000000000000",
    "to": "0x..."
  },
  "priority": "normal",
  "maxCost": 0.01,
  "maxLatency": 30000
}
```

#### 3. 获取路由建议
```http
GET /api/v1/route/suggestions?source=polkadot-testnet&destination=sepolia&limit=5
```

#### 4. 获取路径列表
```http
GET /api/v1/paths?source=polkadot-testnet&destination=sepolia&status=active
```

#### 5. 获取性能统计
```http
GET /api/v1/stats/performance
```

#### 6. 获取告警列表
```http
GET /api/v1/alerts
```

#### 7. 解决告警
```http
POST /api/v1/alerts/{alertId}/resolve
```

#### 8. 获取优化建议
```http
GET /api/v1/recommendations
```

#### 9. 应用优化建议
```http
POST /api/v1/recommendations/{recommendationId}/apply
```

#### 10. 故障转移控制
```http
# 获取故障转移状态
GET /api/v1/failover/status

# 手动触发故障转移
POST /api/v1/failover/trigger

# 手动恢复
POST /api/v1/failover/recover
```

### WebSocket接口

#### 连接
```javascript
const socket = io('http://localhost:3000');
```

#### 事件监听
```javascript
// 性能告警
socket.on('alert', (alert) => {
  console.log('新告警:', alert);
});

// 优化建议
socket.on('recommendation', (recommendation) => {
  console.log('新建议:', recommendation);
});

// 故障转移事件
socket.on('failoverEvent', (event) => {
  console.log('故障转移事件:', event);
});

// 节点状态变更
socket.on('nodeStatusChanged', (data) => {
  console.log('节点状态变更:', data);
});
```

## 🎛️ 管理界面

### 主要页面

1. **概览页面** (`/`)
   - 系统状态总览
   - 关键指标展示
   - 实时图表
   - 活跃路径列表

2. **监控页面** (`/monitoring`)
   - 实时性能监控
   - 告警面板
   - 节点状态监控
   - WebSocket实时更新

3. **路由管理** (`/routing`)
   - 创建路由请求
   - 路由建议展示
   - 路径管理
   - 路由历史

4. **性能分析** (`/performance`)
   - 性能趋势分析
   - 优化建议
   - 统计报表
   - 性能对比

5. **故障转移** (`/failover`)
   - 故障转移状态
   - 路径健康监控
   - 故障历史
   - 手动控制

6. **系统配置** (`/config`)
   - 路由算法配置
   - 负载均衡设置
   - 故障转移参数
   - 监控配置

## ⚙️ 配置说明

### 路由算法配置
```typescript
{
  algorithms: [
    {
      name: 'shortest-path',
      enabled: true,
      weight: 0.3
    },
    {
      name: 'lowest-cost',
      enabled: true,
      weight: 0.25
    }
    // ...
  ]
}
```

### 负载均衡配置
```typescript
{
  loadBalancing: {
    type: 'weighted',
    weights: {
      'shortest-path': 0.3,
      'lowest-cost': 0.25
    },
    enabled: true
  }
}
```

### 故障转移配置
```typescript
{
  failover: {
    enabled: true,
    healthCheckInterval: 30000,
    failureThreshold: 3,
    recoveryThreshold: 2,
    timeout: 60000,
    retryAttempts: 3
  }
}
```

### 监控配置
```typescript
{
  monitoring: {
    enabled: true,
    metricsInterval: 10000,
    alertThresholds: {
      latency: 60000,
      errorRate: 0.05,
      cost: 0.5
    }
  }
}
```

## 🏗️ 架构设计

### 核心组件

1. **IntelligentRoutingEngine** - 智能路由引擎
   - 路径计算和优化
   - 多算法融合
   - 实时决策

2. **MultiHopRouter** - 多跳路由器
   - 多链路径构建
   - 负载均衡
   - 连接管理

3. **FailoverManager** - 故障转移管理器
   - 健康检查
   - 自动故障转移
   - 恢复管理

4. **PerformanceMonitor** - 性能监控器
   - 指标收集
   - 趋势分析
   - 告警管理

5. **RoutingAPI** - API服务
   - RESTful接口
   - 请求处理
   - 响应格式化

6. **RoutingDashboard** - 管理界面
   - Web UI
   - 实时监控
   - 配置管理

### 数据流

```
请求 -> 路由引擎 -> 路径选择 -> 负载均衡 -> 执行 -> 监控 -> 响应
         ↓
    故障转移检测 <- 性能监控 <- 状态更新
```

## 🧪 测试

### 运行测试
```bash
npm test
```

### 测试覆盖
- 单元测试
- 集成测试
- 性能测试
- 故障转移测试

## 📊 监控指标

### 关键指标
- **路由请求数**: 每分钟处理的路由请求数量
- **成功率**: 成功完成的路由请求百分比
- **平均延迟**: 路由请求的平均处理时间
- **平均成本**: 路由请求的平均交易成本
- **吞吐量**: 系统每秒处理的请求数

### 告警阈值
- **延迟告警**: > 60秒
- **错误率告警**: > 5%
- **成本告警**: > 0.5 ETH

## 🔧 故障排除

### 常见问题

1. **服务无法启动**
   - 检查端口是否被占用
   - 确认Node.js版本 >= 16.0
   - 查看错误日志

2. **路由请求失败**
   - 检查源链和目标链配置
   - 确认节点状态正常
   - 查看API响应错误信息

3. **性能监控异常**
   - 检查WebSocket连接
   - 确认监控服务运行状态
   - 查看浏览器控制台错误

4. **故障转移不工作**
   - 检查健康检查配置
   - 确认节点连通性
   - 查看故障转移日志

### 日志位置
- 应用日志: `logs/combined.log`
- 错误日志: `logs/error.log`
- 控制台输出: 实时日志

## 🚀 部署

### 开发环境
```bash
npm run dev
```

### 生产环境
```bash
npm run build
npm start
```

### Docker部署
```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY dist/ ./dist/
EXPOSE 3000 3001
CMD ["npm", "start"]
```

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建Pull Request

## 📄 许可证

MIT License

## 📞 支持

如有问题或建议，请：
1. 查看文档和FAQ
2. 搜索已存在的问题
3. 创建新的Issue
4. 联系开发团队

## 🔄 更新日志

### v1.0.0 (2024-10-28)
- 初始版本发布
- 实现核心路由功能
- 添加管理界面
- 支持多链测试网
- 实现故障转移机制
- 添加性能监控

---

**注意**: 这是一个测试网版本，仅用于开发和测试目的。请不要在生产环境中使用。
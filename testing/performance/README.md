# X402支付系统性能测试套件

## 📋 概述

X402支付系统性能测试套件是一个全面的性能测试工具，用于评估系统的负载能力、稳定性、响应时间和并发处理能力。

## 🚀 功能特性

### 测试类型
- **负载测试**: 评估系统在正常负载下的性能表现
- **压力测试**: 找出系统的性能极限和崩溃点
- **稳定性测试**: 长时间运行的系统稳定性验证
- **峰值测试**: 突发流量处理能力测试
- **容量测试**: 大数据量和复杂请求处理能力
- **WebSocket测试**: 实时通信性能测试
- **数据库测试**: 数据库操作性能测试
- **页面加载测试**: 前端页面性能测试

### 监控功能
- **实时监控**: 系统资源使用情况监控
- **API性能监控**: 响应时间和错误率监控
- **告警机制**: 性能阈值告警
- **趋势分析**: 性能指标趋势分析

### 报告功能
- **多格式报告**: JSON、HTML、Markdown、CSV格式
- **可视化图表**: 性能指标图表展示
- **详细分析**: 性能瓶颈分析和优化建议
- **基准对比**: 与历史基准数据对比

## 📁 目录结构

```
testing/performance/
├── configs/                 # 配置文件
│   └── performance-config.json
├── tests/                   # 测试脚本
│   └── performance-test-suite.js
├── tools/                   # 工具脚本
│   ├── performance-monitor.js
│   └── report-generator.js
├── scripts/                 # 执行脚本
│   └── run-performance-tests.sh
├── reports/                 # 测试报告输出目录
└── main.js                 # 主入口文件
```

## 🛠️ 安装和配置

### 环境要求
- Node.js 14+
- npm 6+
- 必要的npm包:
  - autocannon (HTTP基准测试)
  - axios (HTTP客户端)
  - ws (WebSocket客户端)

### 安装依赖
```bash
cd testing/performance
npm install autocannon axios ws
```

### 配置修改
编辑 `configs/performance-config.json` 文件，修改以下配置：

```json
{
  "baseURL": "https://your-domain.com",
  "apiURL": "https://your-domain.com/api",
  "testConfig": {
    "loadTests": {
      "light": {
        "connections": 10,
        "duration": 30
      }
    }
  },
  "thresholds": {
    "responseTime": {
      "p95": 500
    },
    "throughput": {
      "minimum": 100
    }
  }
}
```

## 🎯 使用方法

### 1. 运行完整性能测试
```bash
# 运行所有测试类型
node main.js full

# 运行完整测试并启用监控
node main.js full --monitor
```

### 2. 运行快速测试
```bash
# 仅运行轻负载测试
node main.js quick
```

### 3. 启动性能监控
```bash
# 监控300秒 (默认)
node main.js monitor

# 监控600秒
node main.js monitor 600
```

### 4. 生成基准测试
```bash
# 创建性能基准
node main.js benchmark
```

### 5. 基准对比
```bash
# 与基准对比
node main.js compare reports/test_results_2024-01-01.json
```

### 6. 使用Shell脚本
```bash
# 运行完整测试流程
./scripts/run-performance-tests.sh

# 仅执行预检查
./scripts/run-performance-tests.sh --check-only

# 详细输出模式
./scripts/run-performance-tests.sh --verbose
```

## 📊 测试配置说明

### 负载测试配置
- **轻负载**: 10并发连接，持续30秒
- **中负载**: 50并发连接，持续60秒
- **重负载**: 100并发连接，持续60秒

### 压力测试配置
- **逐步增压**: 从10连接开始，逐步增加到500连接
- **极限压力**: 1000并发连接，持续30秒

### 稳定性测试配置
- **长时间测试**: 20并发连接，持续5分钟

### 峰值测试配置
- **突发流量**: 正常10连接 → 峰值200连接 → 恢复10连接

## 📈 性能指标

### 响应时间指标
- **P50**: 50%请求的响应时间
- **P95**: 95%请求的响应时间
- **P99**: 99%请求的响应时间
- **平均响应时间**: 所有请求的平均响应时间

### 吞吐量指标
- **请求/秒**: 每秒处理的请求数
- **并发连接数**: 同时活跃的连接数
- **错误率**: 失败请求的百分比

### 资源使用指标
- **CPU使用率**: 处理器使用情况
- **内存使用**: 堆内存和RSS内存
- **数据库连接**: 数据库连接池使用情况

## 🎨 报告解读

### 性能评分标准
- **90-100分**: 优秀 (A级)
- **80-89分**: 良好 (B级)
- **70-79分**: 一般 (C级)
- **60-69分**: 较差 (D级)
- **60分以下**: 不合格 (F级)

### 响应时间标准
- **< 200ms**: 优秀
- **200-500ms**: 良好
- **500-1000ms**: 可接受
- **> 1000ms**: 需要优化

### 错误率标准
- **< 0.1%**: 优秀
- **0.1-1%**: 良好
- **1-5%**: 需要关注
- **> 5%**: 严重问题

## 💡 优化建议

### 常见性能问题及解决方案

#### 1. 响应时间过长
**问题**: 平均响应时间 > 1000ms
**解决方案**:
- 优化数据库查询，添加适当索引
- 启用缓存机制 (Redis/Memcached)
- 优化API端点实现
- 考虑数据库读写分离

#### 2. 吞吐量不足
**问题**: 峰值吞吐量 < 100 req/sec
**解决方案**:
- 增加服务器实例数量
- 启用负载均衡
- 优化代码执行效率
- 考虑微服务架构

#### 3. 错误率过高
**问题**: 错误率 > 5%
**解决方案**:
- 检查错误日志，修复系统缺陷
- 增加重试机制和熔断器
- 优化异常处理逻辑
- 提升系统稳定性

#### 4. 内存泄漏
**问题**: 长时间运行后内存持续增长
**解决方案**:
- 检查代码中的内存泄漏
- 优化对象生命周期管理
- 定期重启服务
- 使用内存分析工具

### 架构优化建议

#### 1. 水平扩展
- 使用负载均衡器分发请求
- 部署多个应用实例
- 实施容器化部署 (Docker/Kubernetes)

#### 2. 缓存策略
- 实施多层缓存架构
- 使用CDN加速静态资源
- 启用应用级缓存

#### 3. 数据库优化
- 优化数据库查询和索引
- 实施数据库连接池
- 考虑读写分离和分库分表

#### 4. 异步处理
- 使用消息队列处理耗时任务
- 实施异步编程模式
- 优化I/O操作

## 🔧 高级配置

### 自定义测试场景
在 `tests/performance-test-suite.js` 中添加自定义测试：

```javascript
async runCustomTests() {
  const customConfig = {
    name: '自定义测试',
    connections: 20,
    duration: 60,
    url: `${this.apiURL}/custom-endpoint`,
    method: 'POST',
    body: {
      // 自定义测试数据
    }
  };
  
  const result = await this.runAutocannonTest(customConfig);
  this.results.customTests = { [customConfig.name]: result };
}
```

### 集成CI/CD
在 `.github/workflows/performance.yml` 中添加：

```yaml
name: Performance Tests
on:
  schedule:
    - cron: '0 2 * * *'  # 每天凌晨2点运行
  workflow_dispatch:

jobs:
  performance:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
        with:
          node-version: '16'
      - run: npm install
      - run: node main.js full
```

## 🐛 故障排除

### 常见问题

#### 1. 测试执行失败
**症状**: 脚本运行时报错
**解决方案**:
- 检查网络连接
- 验证目标URL可访问
- 确认依赖包已安装
- 查看详细错误日志

#### 2. 内存不足
**症状**: 测试过程中内存溢出
**解决方案**:
- 增加系统内存
- 减少并发连接数
- 优化测试脚本
- 分批执行测试

#### 3. 网络超时
**症状**: 请求经常超时
**解决方案**:
- 增加超时时间配置
- 检查网络延迟
- 优化目标系统性能
- 使用本地测试环境

### 日志调试
启用详细日志输出：
```bash
node main.js full --verbose
```

## 📚 参考资料

- [Autocannon文档](https://github.com/mcollina/autocannon)
- [Node.js性能优化指南](https://nodejs.org/en/docs/guides/)
- [Web性能最佳实践](https://web.dev/performance/)
- [数据库性能调优](https://dev.mysql.com/doc/)

## 🤝 贡献指南

1. Fork 项目
2. 创建特性分支
3. 提交更改
4. 推送到分支
5. 创建Pull Request

## 📄 许可证

MIT License

## 📞 支持

如有问题或建议，请联系开发团队或创建Issue。

---

*最后更新: 2024年10月*
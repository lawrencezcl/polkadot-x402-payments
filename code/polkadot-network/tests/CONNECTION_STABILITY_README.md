# 网络连接稳定性测试套件

本测试套件提供了全面的网络连接稳定性监控和测试功能，包括连接健康检查、网络延迟监控、断线重连机制测试、多网络并发连接验证和连接质量报告生成。

## 文件结构

- `utils/network-health.ts` - 网络健康检查工具类
- `tests/connection-stability-tests.ts` - 完整的测试套件

## 主要功能

### 1. 连接健康检查 (NetworkHealthChecker)

```typescript
import { NetworkHealthChecker } from './utils/network-health';
import { NETWORKS } from './src/config/networks';

const healthChecker = new NetworkHealthChecker();

// 执行健康检查
const healthCheck = await healthChecker.performHealthCheck(NETWORKS.westend, {
  timeout: 10000,
  retryAttempts: 1
});

console.log(`连接状态: ${healthCheck.isHealthy ? '健康' : '不健康'}`);
console.log(`响应时间: ${healthCheck.responseTime}ms`);
```

### 2. 网络延迟监控

```typescript
// 监控网络延迟（持续10秒，每2秒检查一次）
const latencies = await healthChecker.monitorLatency(
  NETWORKS.westend,
  10000, // 持续时间
  2000   // 检查间隔
);

const validLatencies = latencies.filter(l => l > 0);
const avgLatency = validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length;
console.log(`平均延迟: ${avgLatency.toFixed(2)}ms`);
```

### 3. 断线重连机制测试

```typescript
const reconnectResult = await healthChecker.testReconnection(NETWORKS.westend, {
  maxAttempts: 5,
  baseDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
  jitterFactor: 0.1
});

console.log(`重连结果: ${reconnectResult.success ? '成功' : '失败'}`);
console.log(`尝试次数: ${reconnectResult.attempts}`);
console.log(`总耗时: ${reconnectResult.totalTime}ms`);
```

### 4. 多网络并发连接测试

```typescript
const configs = [NETWORKS.westend, NETWORKS.kusama, NETWORKS.polkadot];
const results = await healthChecker.testConcurrentConnections(configs, 3);

results.forEach((result, index) => {
  console.log(`网络 ${index + 1}:`);
  console.log(`  成功连接: ${result.successCount}`);
  console.log(`  失败连接: ${result.failureCount}`);
  console.log(`  平均延迟: ${result.averageLatency}ms`);
});
```

### 5. 连接质量报告生成

```typescript
const report = healthChecker.generateQualityReport(NETWORKS.westend.wsEndpoint);

console.log(`连接质量: ${report.quality.overall}`);
console.log(`质量评分: ${report.quality.score}/100`);
console.log('建议:');
report.recommendations.forEach(rec => console.log(`  - ${rec}`));
```

### 6. 持续监控

```typescript
// 开始持续监控
healthChecker.startMonitoring([NETWORKS.westend], 60000); // 每分钟检查一次

// 等待一段时间后停止监控
setTimeout(() => {
  healthChecker.stopMonitoring();
}, 300000); // 5分钟后停止
```

## 完整测试套件

### 运行完整测试套件

```typescript
import { NetworkStabilityTester } from './utils/network-health';

const tester = new NetworkStabilityTester();
const reports = await tester.runFullTestSuite([NETWORKS.westend, NETWORKS.kusama]);

reports.forEach(report => {
  console.log(`${report.endpoint}: ${report.quality.overall} (${report.quality.score}分)`);
});
```

### 运行快速测试

```typescript
const quickReport = await tester.runQuickTest(NETWORKS.westend);
console.log(`快速测试结果: ${quickReport.quality.overall}`);
```

## 测试类别

### 1. 连接健康检查测试
- 验证有效端点的健康检查
- 测试无效端点的错误处理
- 检查健康历史记录功能
- 验证历史记录数量限制

### 2. 网络延迟监控测试
- 测试延迟监控功能
- 验证错误处理机制
- 检查延迟数据统计

### 3. 断线重连机制测试
- 验证重连成功场景
- 测试指数退避算法
- 检查重连错误处理

### 4. 多网络并发连接测试
- 测试多个网络的并发连接
- 验证并发连接数量限制
- 检查连接结果统计

### 5. 连接质量报告测试
- 验证报告生成功能
- 测试空数据处理
- 检查质量评分算法

### 6. 持续监控测试
- 测试监控启动和停止
- 验证错误处理
- 检查监控数据收集

### 7. 性能指标测试
- 验证健康指标计算
- 测试建议生成逻辑
- 检查指标范围验证

### 8. 错误处理测试
- 测试空配置处理
- 验证无效参数处理
- 检查超时情况
- 测试内存限制

### 9. 集成测试
- 完整工作流程测试
- 端到端功能验证

## 报告格式

### HTML报告

```typescript
import { TestReportGenerator } from './tests/connection-stability-tests';

const htmlReport = TestReportGenerator.generateHTMLReport(testResults);
// 保存到文件或发送到前端
```

### JSON报告

```typescript
const jsonReport = TestReportGenerator.generateJSONReport(testResults);
// 用于程序化处理
```

## 质量评分标准

- **优秀 (90-100分)**: 连接质量优秀，所有指标良好
- **良好 (75-89分)**: 连接质量良好，大部分指标正常
- **一般 (60-74分)**: 连接质量一般，建议优化
- **较差 (40-59分)**: 连接质量较差，需要处理
- **严重 (0-39分)**: 连接质量严重，需要立即处理

## 指标说明

- **连接成功率**: 成功连接次数 / 总连接尝试次数
- **平均延迟**: 所有成功连接的平均响应时间
- **可用性**: 服务可用时间比例
- **稳定性**: 连接稳定性评分
- **错误率**: 失败连接比例

## 建议生成

根据各项指标自动生成优化建议：
- 连接成功率低 → 检查网络配置和端点可用性
- 延迟高 → 使用更近的端点或优化网络
- 错误率高 → 增加重试机制和错误处理
- 稳定性差 → 实现更健壮的重连机制

## 使用注意事项

1. **超时设置**: 根据网络环境调整超时时间
2. **重试策略**: 合理设置重试次数和延迟
3. **并发限制**: 避免过多并发连接导致资源耗尽
4. **监控频率**: 根据需求设置合适的监控间隔
5. **历史数据**: 定期清理历史数据避免内存占用

## 扩展功能

可以基于此测试套件扩展以下功能：
- 实时监控仪表板
- 告警系统集成
- 性能趋势分析
- 自动故障转移
- 网络优化建议

## 故障排除

### 常见问题

1. **连接超时**: 检查网络连接和端点可用性
2. **高延迟**: 尝试使用更近的端点
3. **频繁断线**: 检查网络稳定性和重连配置
4. **内存占用**: 定期清理历史数据

### 调试模式

启用详细日志记录：
```typescript
process.env.DEBUG = 'network-health:*';
```

## 示例输出

```
开始运行完整的网络稳定性测试套件...

测试网络: westend
执行健康检查...
健康检查结果: 健康, 响应时间: 1234ms
监控网络延迟...
延迟测试: 1156ms
延迟测试: 1089ms
延迟测试: 1203ms
平均延迟: 1149.33ms
测试重连机制...
模拟断线完成
重连尝试 1/5
重连成功: 尝试 1, 耗时 1234ms
测试完成: westend, 质量评分: 85

连接质量报告: good (85分)
建议:
  - 网络连接质量良好
  - 可以考虑优化延迟
```

## 贡献指南

欢迎提交问题报告和功能请求。在提交PR时，请确保：
1. 添加相应的测试用例
2. 更新文档
3. 遵循现有的代码风格
4. 运行完整测试套件

## 许可证

MIT License
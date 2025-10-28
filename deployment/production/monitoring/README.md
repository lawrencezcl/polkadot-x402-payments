# X402监控系统

完整的Prometheus/Grafana监控解决方案，用于监控X402支付系统。

## 快速开始

### 1. 部署监控堆栈

```bash
# 进入监控目录
cd deployment/production/monitoring

# 运行自动部署脚本
./deploy.sh

# 或者手动启动
docker-compose -f docker-compose.monitoring.yml up -d
```

### 2. 访问监控界面

- **Grafana仪表板**: http://localhost:3000
- **Prometheus**: http://localhost:9090
- **Alertmanager**: http://localhost:9093
- **Loki日志**: http://localhost:3100
- **Jaeger追踪**: http://localhost:16686

### 3. 默认凭据

- **用户名**: admin
- **密码**: admin123!@#

## 监控组件

### Prometheus
- 指标收集和存储
- 告警规则管理
- 数据查询API

### Grafana
- 可视化仪表板
- 数据源管理
- 用户权限控制

### Loki
- 日志聚合
- 日志查询
- 日志保留策略

### Alertmanager
- 告警管理
- 通知路由
- 告警抑制

### Exporters
- Node Exporter: 系统指标
- cAdvisor: 容器指标
- Redis Exporter: Redis指标
- Nginx Exporter: Nginx指标

## 监控指标

### 系统指标
- CPU使用率
- 内存使用率
- 磁盘使用率
- 网络流量

### 应用指标
- HTTP请求率
- 响应时间
- 错误率
- 数据库连接

### 业务指标
- 支付成功率
- 支付失败率
- 交易量
- 用户活跃度

## 告警规则

### 严重告警
- 服务不可用
- 支付失败率 > 10%
- 磁盘空间 > 90%

### 警告告警
- CPU使用率 > 80%
- 内存使用率 > 85%
- HTTP错误率 > 5%

## 常用命令

### 服务管理
```bash
# 启动服务
./deploy.sh start

# 停止服务
./deploy.sh stop

# 重启服务
./deploy.sh restart

# 查看状态
./deploy.sh status

# 查看日志
./deploy.sh logs
```

### 健康检查
```bash
# 运行健康检查
./deploy.sh health

# 或直接运行
./health-check.sh
```

### 数据备份
```bash
# 备份监控数据
./deploy.sh backup
```

## 配置文件

### 主要配置文件
- `docker-compose.monitoring.yml`: Docker Compose配置
- `prometheus.yml`: Prometheus配置
- `alertmanager.yml`: Alertmanager配置
- `loki-config.yml`: Loki配置
- `promtail-config.yml`: Promtail配置
- `recording_rules.yml`: 记录规则

### Grafana配置
- `grafana/datasources.yml`: 数据源配置
- `grafana/dashboards.yml`: 仪表板配置
- `grafana/dashboards/x402-dashboard.json`: X402仪表板

## 日志查询

### Loki查询示例
```logql
# 查看错误日志
{job="x402-app"} |= "ERROR"

# 查看支付相关日志
{job="x402-app"} |= "payment"

# 查看最近1小时的慢查询
{job="nginx"} |~ ".*" | logfmt | duration > 2s

# 按服务分组统计
sum(rate({job="x402-app"}[5m])) by (level)
```

### Prometheus查询示例
```promql
# CPU使用率
100 - (avg by(instance) (irate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)

# HTTP请求率
rate(nginx_http_requests_total[5m])

# 支付失败率
rate(payment_failures_total[5m]) / rate(payment_attempts_total[5m]) * 100
```

## 故障排除

### 常见问题

1. **服务无法启动**
   - 检查Docker和Docker Compose是否安装
   - 检查端口是否被占用
   - 查看容器日志

2. **Grafana无数据**
   - 检查Prometheus数据源配置
   - 验证Prometheus是否正常运行
   - 查看Grafana日志

3. **告警不发送**
   - 检查Alertmanager配置
   - 验证通知渠道设置
   - 查看告警规则

### 日志查看
```bash
# 查看所有服务日志
docker-compose -f docker-compose.monitoring.yml logs

# 查看特定服务日志
docker logs x402-prometheus
docker logs x402-grafana
docker logs x402-loki
```

### 重新加载配置
```bash
# 重新加载Prometheus配置
curl -X POST http://localhost:9090/-/reload

# 重新加载Alertmanager配置
curl -X POST http://localhost:9093/-/reload
```

## 性能优化

### Prometheus优化
- 调整抓取间隔
- 配置数据保留策略
- 使用记录规则

### Grafana优化
- 配置缓存
- 优化查询
- 使用仪表板模板

### Loki优化
- 配置压缩
- 设置保留策略
- 优化查询并行度

## 安全配置

### 网络安全
- 使用HTTPS
- 配置防火墙
- 限制访问IP

### 认证配置
- 修改默认密码
- 配置LDAP
- 设置API密钥

### 数据安全
- 加密配置
- 定期备份
- 审计日志

## 扩展配置

### 高可用
- 多Prometheus实例
- Grafana集群
- 共享存储

### 性能扩展
- 增加资源
- 读写分离
- 外部存储

### 功能扩展
- Jaeger追踪
- APM集成
- 自定义指标

## 维护

### 定期任务
- 数据备份
- 日志清理
- 性能检查
- 安全更新

### 监控SLA
- 可用性: 99.9%
- 告警响应: <5分钟
- 数据保留: 30天

## 支持

### 文档
- [监控部署文档](monitoring-deployment.md)
- [健康检查脚本](health-check.sh)
- [部署脚本](deploy.sh)

### 联系
- 邮箱: ops@x402.local
- Slack: #monitoring
- 钉钉: X402监控群

---

**版本**: v1.0  
**更新**: 2025-10-28
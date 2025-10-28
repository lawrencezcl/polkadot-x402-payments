# X402支付系统监控部署文档

## 概述

本文档描述了X402支付系统的完整监控解决方案，包括Prometheus指标收集、Grafana仪表板、Loki日志聚合和Alertmanager告警管理。

## 监控架构

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   应用服务      │────│   Prometheus    │────│    Grafana      │
│                 │    │   (指标收集)     │    │   (仪表板)      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │              ┌─────────────────┐              │
         └──────────────│  Alertmanager   │──────────────┘
                        │   (告警管理)     │
                        └─────────────────┘
                                 │
                        ┌─────────────────┐
                        │      Loki       │
                        │   (日志聚合)     │
                        └─────────────────┘
                                 │
                        ┌─────────────────┐
                        │    Promtail     │
                        │   (日志收集)     │
                        └─────────────────┘
```

## 组件说明

### 1. Prometheus
- **功能**: 指标收集和存储
- **端口**: 9090
- **配置**: `prometheus.yml`
- **数据保留**: 30天

### 2. Grafana
- **功能**: 监控仪表板和可视化
- **端口**: 3000
- **默认用户**: admin/admin123!@#
- **数据源**: Prometheus, Loki, Supabase

### 3. Loki
- **功能**: 日志聚合和查询
- **端口**: 3100
- **配置**: `loki-config.yml`
- **存储**: 文件系统

### 4. Alertmanager
- **功能**: 告警管理和通知
- **端口**: 9093
- **配置**: `alertmanager.yml`
- **通知方式**: Email, Slack, Webhook

### 5. 导出器 (Exporters)
- **Node Exporter**: 系统指标 (端口: 9100)
- **cAdvisor**: 容器指标 (端口: 8080)
- **Redis Exporter**: Redis指标 (端口: 9121)
- **Nginx Exporter**: Nginx指标 (端口: 9113)

## 部署步骤

### 1. 环境准备

```bash
# 确保Docker和Docker Compose已安装
docker --version
docker-compose --version

# 创建监控数据目录
mkdir -p /opt/x402/monitoring/{prometheus,grafana,loki,alertmanager}
```

### 2. 配置文件准备

```bash
# 复制配置文件到部署目录
cp -r deployment/production/monitoring/* /opt/x402/monitoring/

# 设置正确的权限
chmod 644 /opt/x402/monitoring/*.yml
chmod 755 /opt/x402/monitoring/
```

### 3. 环境变量配置

创建 `.env` 文件：

```bash
# 数据库配置
DB_HOST=your-db-host
DB_PORT=5432
DB_NAME=x402_production
DB_USER=x402_user
DB_PASSWORD=your-db-password

# 邮件配置
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=alerts@x402.local
SMTP_PASSWORD=your-email-password

# Slack配置
SLACK_WEBHOOK=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK

# 钉钉配置
DINGTALK_WEBHOOK=http://dingtalk-webhook:8080/alert
```

### 4. 启动监控服务

```bash
# 进入部署目录
cd /opt/x402/monitoring

# 启动所有监控服务
docker-compose -f docker-compose.monitoring.yml up -d

# 查看服务状态
docker-compose -f docker-compose.monitoring.yml ps

# 查看日志
docker-compose -f docker-compose.monitoring.yml logs -f
```

### 5. 服务验证

```bash
# 检查Prometheus
curl http://localhost:9090/api/v1/targets

# 检查Grafana
curl http://localhost:3000/api/health

# 检查Loki
curl http://localhost:3100/ready

# 检查Alertmanager
curl http://localhost:9093/api/v1/status
```

## 监控指标

### 系统指标
- CPU使用率
- 内存使用率
- 磁盘使用率
- 网络流量
- 负载平均值

### 应用指标
- HTTP请求率
- HTTP响应时间
- HTTP错误率
- 数据库连接数
- 缓存命中率

### 业务指标
- 支付成功率
- 支付失败率
- 支付处理时间
- 用户活跃度
- 交易量

### 区块链指标
- 交易确认时间
- 网络延迟
- 节点状态
- 交易成功率

## 告警规则

### 严重告警 (Critical)
- 服务不可用 (ServiceDown)
- 支付失败率过高 (>10%)
- 磁盘空间不足 (>90%)
- 区块链连接中断

### 警告告警 (Warning)
- CPU使用率过高 (>80%)
- 内存使用率过高 (>85%)
- HTTP错误率过高 (>5%)
- 响应时间过长 (>2秒)
- 数据库连接数过高 (>80%)

### 通知配置
- **Email**: 发送给相关团队
- **Slack**: 发送到 #alerts 频道
- **钉钉**: 发送到告警群

## Grafana仪表板

### 主要仪表板
1. **系统概览**: 系统资源使用情况
2. **应用性能**: HTTP请求和响应指标
3. **支付监控**: 支付相关业务指标
4. **日志查看**: Loki日志聚合查询
5. **告警状态**: Alertmanager告警管理

### 访问地址
- Grafana: http://grafana.x402.local
- Prometheus: http://prometheus.x402.local
- Alertmanager: http://alertmanager.x402.local
- Loki: http://loki.x402.local

## 日志管理

### 日志收集
- **系统日志**: /var/log/syslog
- **应用日志**: /var/log/x402/*.log
- **Nginx日志**: /var/log/nginx/*.log
- **容器日志**: /var/lib/docker/containers/*/*log
- **数据库日志**: /var/log/postgresql/*.log

### 日志查询
使用Loki查询语言：

```logql
# 查看错误日志
{job="x402-app"} |= "ERROR"

# 查看支付相关日志
{job="x402-app"} |= "payment"

# 查看最近1小时的日志
{job="nginx"} |~ ".*" | logfmt | duration > 2s

# 按服务分组统计
sum(rate({job="x402-app"}[5m])) by (level)
```

## 性能优化

### Prometheus优化
- 调整抓取间隔
- 配置数据保留策略
- 使用记录规则预计算指标
- 启用联邦抓取

### Grafana优化
- 配置缓存
- 优化查询性能
- 使用仪表板模板
- 配置自动刷新

### Loki优化
- 配置块存储
- 启用压缩
- 设置保留策略
- 优化查询并行度

## 维护操作

### 数据备份
```bash
# 备份Prometheus数据
docker run --rm -v x402_prometheus_data:/data -v $(pwd):/backup alpine tar czf /backup/prometheus-backup.tar.gz -C /data .

# 备份Grafana配置
docker run --rm -v x402_grafana_data:/data -v $(pwd):/backup alpine tar czf /backup/grafana-backup.tar.gz -C /data .

# 备份Loki数据
docker run --rm -v x402_loki_data:/data -v $(pwd):/backup alpine tar czf /backup/loki-backup.tar.gz -C /data .
```

### 数据恢复
```bash
# 恢复Prometheus数据
docker run --rm -v x402_prometheus_data:/data -v $(pwd):/backup alpine tar xzf /backup/prometheus-backup.tar.gz -C /data

# 重启服务
docker-compose -f docker-compose.monitoring.yml restart prometheus
```

### 服务更新
```bash
# 拉取最新镜像
docker-compose -f docker-compose.monitoring.yml pull

# 重新创建服务
docker-compose -f docker-compose.monitoring.yml up -d --force-recreate

# 清理旧镜像
docker image prune -f
```

### 健康检查
```bash
# 检查所有服务状态
./scripts/health-check.sh

# 检查磁盘使用
df -h

# 检查内存使用
free -h

# 检查容器资源使用
docker stats
```

## 故障排除

### 常见问题

1. **Prometheus无法抓取指标**
   - 检查目标服务是否运行
   - 验证网络连接
   - 查看Prometheus日志

2. **Grafana仪表板无数据**
   - 检查数据源配置
   - 验证Prometheus连接
   - 查看查询语句

3. **告警不发送**
   - 检查Alertmanager配置
   - 验证通知渠道
   - 查看告警规则

4. **Loki日志不显示**
   - 检查Promtail配置
   - 验证日志路径
   - 查看Loki查询

### 日志查看
```bash
# 查看Prometheus日志
docker logs x402-prometheus

# 查看Grafana日志
docker logs x402-grafana

# 查看Alertmanager日志
docker logs x402-alertmanager

# 查看Loki日志
docker logs x402-loki

# 查看Promtail日志
docker logs x402-promtail
```

## 安全配置

### 网络安全
- 使用Traefik配置HTTPS
- 设置防火墙规则
- 限制访问IP

### 认证配置
- 修改Grafana默认密码
- 配置LDAP认证
- 设置API密钥

### 数据安全
- 加密敏感配置
- 定期备份数据
- 审计访问日志

## 扩展配置

### 高可用部署
- 部署多个Prometheus实例
- 配置Grafana集群
- 使用共享存储

### 性能扩展
- 增加Prometheus资源
- 配置读写分离
- 使用外部存储

### 功能扩展
- 添加Jaeger追踪
- 集成APM工具
- 配置自定义指标

## 监控SLA

### 可用性目标
- 系统可用性: 99.9%
- 监控可用性: 99.95%
- 数据保留: 30天

### 性能目标
- 告警响应时间: <5分钟
- 仪表板加载时间: <3秒
- 日志查询延迟: <2秒

### 容量规划
- 指标数据量: 1GB/天
- 日志数据量: 10GB/天
- 存储需求: 500GB

## 联系信息

### 技术支持
- 邮箱: ops@x402.local
- Slack: #monitoring
- 钉钉群: X402监控群

### 紧急联系
- 值班电话: +86-xxx-xxxx-xxxx
- 紧急邮箱: emergency@x402.local

---

**文档版本**: v1.0  
**最后更新**: 2025-10-28  
**维护人员**: X402运维团队
# X402支付系统Docker生产环境部署配置

## 概述

本文档描述了X402支付系统的完整Docker容器化生产环境部署配置，包括多服务编排、网络隔离、安全配置、监控和日志管理。

## 目录结构

```
deployment/production/
├── docker-compose.yml              # 主服务编排文件
├── docker-compose.monitoring.yml   # 监控服务编排
├── docker-compose.network.yml      # 网络配置
├── docker-compose.backup.yml       # 备份服务编排
├── .env.production                 # 生产环境变量
├── .env.secrets                    # 敏感信息（不提交到版本控制）
├── Dockerfile                      # 主应用Dockerfile
├── Dockerfile.nginx               # Nginx反向代理Dockerfile
├── Dockerfile.monitoring          # 监控服务Dockerfile
├── nginx/
│   ├── nginx.conf                 # Nginx配置
│   └── ssl/                       # SSL证书目录
├── traefik/
│   ├── traefik.yml                # Traefik配置
│   └── dynamic.yml                # 动态配置
├── monitoring/
│   ├── prometheus.yml             # Prometheus配置
│   ├── loki-config.yml            # Loki配置
│   ├── grafana/                   # Grafana配置
│   └── alert_rules.yml            # 告警规则
├── scripts/
│   ├── deploy.sh                  # 部署脚本
│   ├── backup.sh                  # 备份脚本
│   ├── health-check.sh            # 健康检查脚本
│   └── rollback.sh                # 回滚脚本
└── logs/                          # 日志目录
```

## 服务架构

### 核心服务
- **x402-frontend**: React前端应用
- **x402-api**: X402协议API服务
- **bridge-service**: 跨链桥服务
- **postgres**: PostgreSQL数据库
- **redis**: Redis缓存

### 基础设施服务
- **traefik**: 反向代理和负载均衡
- **nginx**: Web服务器
- **cert-manager**: SSL证书管理

### 监控服务
- **prometheus**: 指标收集
- **grafana**: 可视化仪表板
- **loki**: 日志聚合
- **alertmanager**: 告警管理

### 辅助服务
- **backup**: 数据备份服务
- **logrotate**: 日志轮转
- **watchtower**: 自动更新

## 网络架构

### 网络隔离
- **frontend-network**: 前端服务网络
- **backend-network**: 后端服务网络
- **database-network**: 数据库网络
- **monitoring-network**: 监控网络
- **bridge-network**: 跨链桥网络

### 安全配置
- 服务间最小权限访问
- 内部网络隔离
- 外部访问通过Traefik
- SSL/TLS加密通信

## 部署步骤

### 1. 环境准备

```bash
# 创建目录结构
mkdir -p deployment/production/{nginx/ssl,traefik,monitoring/grafana,scripts,logs}

# 设置权限
chmod +x deployment/production/scripts/*.sh
```

### 2. 环境变量配置

```bash
# 复制环境变量模板
cp .env.production.template .env.production
cp .env.secrets.template .env.secrets

# 编辑环境变量
vim .env.production
vim .env.secrets
```

### 3. SSL证书配置

```bash
# 使用Let's Encrypt自动获取证书
docker-compose -f docker-compose.yml -f docker-compose.ssl.yml up -d traefik

# 或手动放置证书到nginx/ssl/目录
cp your-cert.pem nginx/ssl/
cp your-key.pem nginx/ssl/
```

### 4. 启动服务

```bash
# 启动基础服务
docker-compose up -d postgres redis

# 等待数据库初始化
sleep 30

# 启动应用服务
docker-compose up -d

# 启动监控服务
docker-compose -f docker-compose.monitoring.yml up -d

# 启动备份服务
docker-compose -f docker-compose.backup.yml up -d
```

### 5. 验证部署

```bash
# 检查服务状态
./scripts/health-check.sh

# 查看日志
docker-compose logs -f

# 检查网络连接
docker network ls
docker network inspect production_frontend-network
```

## 监控配置

### Prometheus指标
- 应用性能指标
- 系统资源指标
- 业务指标
- 自定义指标

### Grafana仪表板
- 系统概览
- 性能分析
- 错误统计
- 业务监控

### 告警配置
- 服务可用性告警
- 性能阈值告警
- 错误率告警
- 资源使用告警

## 备份策略

### 数据备份
- PostgreSQL每日全量备份
- Redis定期快照
- 配置文件版本控制
- SSL证书备份

### 备份存储
- 本地存储
- 远程存储（S3/OSS）
- 定期清理策略

## 安全配置

### 容器安全
- 最小权限原则
- 非root用户运行
- 只读文件系统
- 安全基线扫描

### 网络安全
- 防火墙规则
- 端口访问控制
- SSL/TLS加密
- API访问限流

### 数据安全
- 敏感信息加密
- 访问日志记录
- 定期安全审计
- 漏洞扫描

## 性能优化

### 镜像优化
- 多阶段构建
- 最小基础镜像
- 依赖优化
- 缓存层利用

### 运行时优化
- 资源限制配置
- 健康检查优化
- 日志级别调整
- 连接池配置

### 网络优化
- 内部网络优化
- CDN配置
- 缓存策略
- 负载均衡

## 运维管理

### 日志管理
- 结构化日志
- 日志聚合
- 日志轮转
- 错误追踪

### 监控告警
- 实时监控
- 告警通知
- 故障自愈
- 性能分析

### 升级维护
- 零停机部署
- 回滚策略
- 版本管理
- 变更审计

## 故障排除

### 常见问题
1. 服务启动失败
2. 网络连接问题
3. 性能瓶颈
4. 存储空间不足

### 诊断工具
- 容器日志查看
- 网络连通性测试
- 性能指标分析
- 资源使用监控

### 应急处理
- 服务重启
- 数据恢复
- 流量切换
- 故障隔离

## 维护计划

### 定期维护
- 每日：日志检查、备份验证
- 每周：性能分析、安全扫描
- 每月：依赖更新、配置优化
- 每季度：全面安全审计

### 变更管理
- 变更申请流程
- 测试环境验证
- 生产环境部署
- 回滚预案准备

## 扩展配置

### 水平扩展
- 多实例部署
- 负载均衡配置
- 数据库读写分离
- 缓存集群

### 高可用配置
- 主从复制
- 故障转移
- 数据同步
- 健康检查

### 灾难恢复
- 异地备份
- 快速恢复
- 业务连续性
- 应急预案

## 联系信息

- 技术支持：tech-support@example.com
- 运维团队：ops-team@example.com
- 安全团队：security@example.com
- 紧急联系：emergency@example.com

---

**文档版本**: v1.0  
**最后更新**: 2025-10-28  
**维护者**: DevOps Team

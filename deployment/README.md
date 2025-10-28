# X402支付系统生产环境部署指南

## 概述

本指南提供了X402支付系统的完整生产环境部署配置，包括Docker容器化、CI/CD自动化、监控告警、SSL证书管理、数据库备份等全套解决方案。

## 目录结构

```
deployment/
├── docker/                  # Docker配置
│   ├── Dockerfile          # 应用镜像构建文件
│   ├── docker-compose.yml  # 完整服务编排
│   ├── nginx.conf          # Nginx主配置
│   └── default.conf        # 虚拟主机配置
├── scripts/                # 部署脚本
│   ├── deploy.sh           # 主部署脚本
│   ├── rollback.sh         # 回滚脚本
│   ├── monitor.sh          # 监控脚本
│   ├── ssl-manage.sh       # SSL证书管理
│   └── backup-db.sh        # 数据库备份
├── config/                 # 配置文件
│   ├── .env.production     # 生产环境变量
│   ├── traefik.yml         # 反向代理配置
│   └── redis.conf          # Redis配置
├── monitoring/             # 监控配置
│   ├── prometheus.yml      # Prometheus配置
│   ├── loki-config.yml     # Loki日志配置
│   ├── grafana/            # Grafana配置
│   └── alert_rules.yml     # 告警规则
├── ci-cd/                  # CI/CD配置
│   └── github-actions.yml  # GitHub Actions工作流
└── ssl/                    # SSL证书目录
```

## 快速开始

### 1. 环境准备

确保系统已安装以下软件：
- Docker 20.10+
- Docker Compose 2.0+
- Node.js 18+
- Git

### 2. 配置环境变量

复制并编辑环境配置文件：

```bash
cp deployment/config/.env.production deployment/config/.env.production.local
```

编辑 `deployment/config/.env.production.local`，填入实际的配置值：

```bash
# Supabase配置
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# 数据库配置
DB_HOST=your-db-host
DB_PASSWORD=your_db_password

# Redis配置
REDIS_PASSWORD=your_redis_password

# 监控配置
GRAFANA_ADMIN_PASSWORD=your_grafana_password

# 域名配置
PRIMARY_DOMAIN=your-domain.com
```

### 3. 获取SSL证书

#### 选项A：使用Let's Encrypt（推荐）

```bash
chmod +x deployment/scripts/ssl-manage.sh
./deployment/scripts/ssl-manage.sh get-letsencrypt
```

#### 选项B：生成自签名证书（仅用于测试）

```bash
./deployment/scripts/ssl-manage.sh generate-self-signed
```

### 4. 执行部署

```bash
chmod +x deployment/scripts/deploy.sh
./deployment/scripts/deploy.sh
```

### 5. 验证部署

```bash
# 检查服务状态
docker-compose -f deployment/docker/docker-compose.yml ps

# 执行健康检查
./deployment/scripts/monitor.sh
```

## 详细配置

### Docker服务架构

部署包含以下服务：

- **x402-frontend**: React前端应用（Nginx）
- **redis**: 缓存服务
- **monitoring**: Prometheus监控
- **loki**: 日志聚合
- **grafana**: 监控仪表板
- **traefik**: 反向代理和负载均衡

### 监控和告警

#### 访问监控面板

- **Grafana**: http://localhost:3000 (admin/your_password)
- **Prometheus**: http://localhost:9090
- **Traefik Dashboard**: http://localhost:8080

#### 监控指标

系统会监控以下指标：
- 应用可用性
- 响应时间
- 错误率
- 系统资源（CPU、内存、磁盘）
- 数据库连接
- 支付成功率

### 数据库备份

#### 手动备份

```bash
./deployment/scripts/backup-db.sh --full
```

#### 自动备份

设置定时任务（crontab）：

```bash
# 每天凌晨2点执行完整备份
0 2 * * * /path/to/deployment/scripts/backup-db.sh --full --upload

# 每周清理旧备份
0 3 * * 0 /path/to/deployment/scripts/backup-db.sh --cleanup
```

### SSL证书管理

#### 续期证书

```bash
./deployment/scripts/ssl-manage.sh renew
```

#### 检查证书状态

```bash
./deployment/scripts/ssl-manage.sh status
```

### 回滚操作

```bash
# 列出可用备份
./deployment/scripts/rollback.sh --list

# 回滚到指定备份
./deployment/scripts/rollback.sh 20241028_120000
```

## CI/CD自动化

### GitHub Actions配置

1. 将 `deployment/ci-cd/github-actions.yml` 复制到 `.github/workflows/`
2. 配置仓库密钥和密文：
   - `DOCKER_REGISTRY_TOKEN`
   - `DEPLOYMENT_KEY`
   - `SLACK_WEBHOOK_URL`

### 部署流程

1. **代码推送** → 触发CI/CD
2. **质量检查** → 代码审查、测试
3. **构建镜像** → Docker镜像构建和推送
4. **部署** → 自动部署到目标环境
5. **验证** → 健康检查和测试
6. **通知** → 发送部署结果通知

## 安全配置

### 网络安全

- 所有服务运行在独立的Docker网络
- 使用Traefik进行统一入口控制
- SSL/TLS强制加密
- 安全头配置

### 访问控制

- 数据库RLS策略
- API密钥认证
- 角色权限管理
- 审计日志记录

### 备份安全

- 加密备份文件
- 定期备份验证
- 异地备份存储
- 访问权限控制

## 性能优化

### 前端优化

- 静态资源CDN加速
- Gzip压缩
- 浏览器缓存
- 代码分割

### 后端优化

- Redis缓存
- 数据库连接池
- API限流
- 异步处理

### 监控优化

- 指标聚合
- 日志采样
- 告警降噪
- 性能基线

## 故障排除

### 常见问题

#### 1. 服务无法启动

```bash
# 检查Docker状态
docker-compose -f deployment/docker/docker-compose.yml logs

# 检查端口占用
netstat -tlnp | grep :80
```

#### 2. 数据库连接失败

```bash
# 检查环境变量
cat deployment/config/.env.production | grep DATABASE

# 测试连接
psql -h $DB_HOST -U $DB_USER -d $DB_NAME
```

#### 3. SSL证书问题

```bash
# 检查证书状态
./deployment/scripts/ssl-manage.sh status

# 重新获取证书
./deployment/scripts/ssl-manage.sh get-letsencrypt
```

### 日志查看

```bash
# 查看应用日志
docker logs x402-frontend

# 查看Nginx日志
docker exec x402-frontend tail -f /var/log/nginx/access.log

# 查看系统日志
./deployment/scripts/monitor.sh
```

## 维护操作

### 日常维护

```bash
# 系统状态检查
./deployment/scripts/monitor.sh

# 清理Docker资源
docker system prune -f

# 更新依赖
npm update
```

### 定期维护

- 每周检查SSL证书状态
- 每月清理旧备份文件
- 每季度更新系统依赖
- 每年更换访问密钥

## 扩展配置

### 水平扩展

修改 `docker-compose.yml` 中的服务副本数：

```yaml
services:
  x402-frontend:
    deploy:
      replicas: 3
```

### 高可用配置

- 多实例部署
- 负载均衡配置
- 数据库主从复制
- 缓存集群

### 监控扩展

- 添加自定义指标
- 集成APM工具
- 配置业务告警
- 设置性能基线

## 支持和联系

- **技术支持**: tech@x402.example.com
- **运维支持**: ops@x402.example.com
- **紧急联系**: +1-xxx-xxx-xxxx

## 许可证

本项目采用 MIT 许可证。详见 LICENSE 文件。

---

**注意**: 本部署配置适用于生产环境，使用前请仔细阅读所有配置说明，并根据实际环境调整相关参数。
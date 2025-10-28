# X402支付系统部署配置 - 快速索引

## 📋 文档索引

### 🚀 快速开始
1. **[部署指南](README.md)** - 完整的部署说明和操作指南
2. **[部署检查清单](DEPLOYMENT_CHECKLIST.md)** - 部署前必须完成的检查项目
3. **[项目完成报告](PROJECT_COMPLETION_REPORT.md)** - 完整的项目交付报告

### 📖 详细文档
4. **[部署总结](DEPLOYMENT_SUMMARY.md)** - 部署配置的详细说明和架构介绍

## 🛠️ 配置文件

### Docker配置
- **[Dockerfile](docker/Dockerfile)** - 应用镜像构建配置
- **[docker-compose.yml](docker/docker-compose.yml)** - 完整服务编排配置
- **[nginx.conf](docker/nginx.conf)** - Nginx主配置文件
- **[default.conf](docker/default.conf)** - 虚拟主机配置

### 服务配置
- **[.env.production](config/.env.production)** - 生产环境变量配置
- **[traefik.yml](config/traefik.yml)** - 反向代理配置
- **[redis.conf](config/redis.conf)** - Redis缓存配置

### 监控配置
- **[prometheus.yml](monitoring/prometheus.yml)** - Prometheus监控配置
- **[loki-config.yml](monitoring/loki-config.yml)** - Loki日志配置
- **[alert_rules.yml](monitoring/alert_rules.yml)** - 告警规则配置
- **[Grafana配置](monitoring/grafana/)** - 监控仪表板配置

### CI/CD配置
- **[GitHub Actions](ci-cd/github-actions.yml)** - CI/CD自动化工作流

## 🔧 脚本工具

### 部署脚本
- **[deploy.sh](scripts/deploy.sh)** - 主部署脚本
- **[rollback.sh](scripts/rollback.sh)** - 回滚脚本
- **[monitor.sh](scripts/monitor.sh)** - 监控脚本

### 管理脚本
- **[ssl-manage.sh](scripts/ssl-manage.sh)** - SSL证书管理
- **[backup-db.sh](scripts/backup-db.sh)** - 数据库备份

### 工具文件
- **[Makefile](Makefile)** - 部署操作命令工具

## 🎯 常用命令

```bash
# 查看所有可用命令
make help

# 快速部署
make install && make config && make ssl && make deploy

# 查看服务状态
make status

# 运行监控检查
make monitor

# 备份数据库
make backup

# 紧急回滚
make emergency-rollback
```

## 📊 监控面板访问

- **Grafana**: http://localhost:3000 (admin/your_password)
- **Prometheus**: http://localhost:9090
- **Traefik Dashboard**: http://localhost:8080

## 🔗 相关链接

- **生产环境**: https://x402.example.com
- **项目文档**: /workspace/docs/
- **源代码**: /workspace/x402-payment-system/

## 📞 技术支持

- **部署问题**: 参考 [README.md](README.md)
- **监控问题**: 运行 `./scripts/monitor.sh`
- **紧急情况**: 运行 `make emergency-rollback`

---

**提示**: 首次使用请先阅读 [部署检查清单](DEPLOYMENT_CHECKLIST.md) 和 [部署指南](README.md)
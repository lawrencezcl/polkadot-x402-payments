# X402支付系统运维部署手册

## 📋 目录
1. [系统概述](#系统概述)
2. [部署架构](#部署架构)
3. [环境准备](#环境准备)
4. [部署流程](#部署流程)
5. [服务配置](#服务配置)
6. [监控设置](#监控设置)
7. [安全配置](#安全配置)
8. [性能优化](#性能优化)
9. [维护操作](#维护操作)
10. [故障排除](#故障排除)

## 系统概述

### 系统架构
X402支付系统是一个基于区块链的支付处理平台，采用现代化的微服务架构：

- **前端**: React + TypeScript + Tailwind CSS
- **后端**: Supabase Edge Functions
- **数据库**: PostgreSQL (Supabase)
- **缓存**: Redis集群
- **监控**: Prometheus + Grafana
- **负载均衡**: Nginx + Traefik
- **容器化**: Docker + Docker Compose

### 核心组件
1. **X402前端应用** - 用户界面和交互
2. **API网关** - 请求路由和认证
3. **支付处理服务** - 核心支付逻辑
4. **区块链集成** - 跨链桥接服务
5. **审计日志系统** - 安全审计和合规
6. **监控告警系统** - 实时监控和告警

## 部署架构

### 生产环境架构图
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   负载均衡器     │    │   Web服务器      │    │   应用服务器     │
│                 │    │                 │    │                 │
│  • Traefik      │────│  • Nginx        │────│  • React App    │
│  • SSL终止      │    │  • 静态资源      │    │  • API网关      │
│  • 路由规则      │    │  • 缓存         │    │  • 认证服务     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                                        │
                       ┌─────────────────┐    ┌─────────────────┐
                       │   数据层        │    │   外部服务      │
                       │                 │    │                 │
                       │  • Supabase     │    │  • 区块链网络   │
                       │  • PostgreSQL   │    │  • 支付网关     │
                       │  • Redis集群    │    │  • 第三方API    │
                       └─────────────────┘    └─────────────────┘
```

### 部署环境要求

#### 硬件要求
- **CPU**: 8核心以上
- **内存**: 16GB以上
- **存储**: 500GB SSD以上
- **网络**: 1Gbps以上

#### 软件要求
- **操作系统**: Ubuntu 20.04 LTS / CentOS 8+
- **Docker**: 20.10以上
- **Docker Compose**: 2.0以上
- **Node.js**: 16以上
- **Redis**: 6.0以上
- **Nginx**: 1.18以上

## 环境准备

### 1. 系统初始化
```bash
# 更新系统
sudo apt update && sudo apt upgrade -y

# 安装必要工具
sudo apt install -y curl wget git vim htop iotop

# 安装Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# 添加用户到docker组
sudo usermod -aG docker $USER

# 安装Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.12.2/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 验证安装
docker --version
docker-compose --version
```

### 2. 目录结构准备
```bash
# 创建项目目录
mkdir -p /opt/x402-payment-system
cd /opt/x402-payment-system

# 创建子目录
mkdir -p {deployment,logs,backups,data,config}

# 设置权限
sudo chown -R $USER:$USER /opt/x402-payment-system
```

### 3. 环境变量配置
```bash
# 创建环境变量文件
cat > .env << EOF
# 应用配置
APP_NAME=x402-payment-system
APP_ENV=production
APP_DEBUG=false
APP_URL=https://your-domain.com

# 数据库配置
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Redis配置
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password

# 安全配置
JWT_SECRET=your_jwt_secret
ENCRYPTION_KEY=your_encryption_key

# 监控配置
PROMETHEUS_PORT=9090
GRAFANA_PORT=3000

# 通知配置
SLACK_WEBHOOK_URL=your_slack_webhook
ALERT_EMAIL=ops@yourcompany.com
EOF
```

## 部署流程

### 1. 拉取代码
```bash
# 克隆项目
git clone https://github.com/your-org/x402-payment-system.git
cd x402-payment-system

# 切换到生产分支
git checkout production
```

### 2. 构建前端应用
```bash
# 安装依赖
npm ci

# 构建生产版本
npm run build

# 复制构建文件到部署目录
cp -r dist/* ../deployment/frontend/
```

### 3. 部署数据库
```bash
# 部署Supabase Edge Functions
supabase functions deploy api-auth
supabase functions deploy payment-processor
supabase functions deploy logger
supabase functions deploy system-monitor
supabase functions deploy api-key-manager
supabase functions deploy create-admin-user

# 运行数据库迁移
supabase db push
```

### 4. 启动服务
```bash
# 启动所有服务
cd deployment
docker-compose up -d

# 检查服务状态
docker-compose ps

# 查看日志
docker-compose logs -f
```

### 5. 验证部署
```bash
# 健康检查
curl -f http://localhost/health

# API测试
curl -X POST https://your-domain.com/api/v1/health \
  -H "Content-Type: application/json"

# 数据库连接测试
psql $DATABASE_URL -c "SELECT version();"
```

## 服务配置

### 1. Nginx配置
```nginx
# /etc/nginx/sites-available/x402-payment-system
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL配置
    ssl_certificate /etc/ssl/certs/your-domain.crt;
    ssl_certificate_key /etc/ssl/private/your-domain.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # 前端应用
    location / {
        root /opt/x402-payment-system/deployment/frontend;
        index index.html;
        try_files $uri $uri/ /index.html;
        
        # 缓存配置
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # API代理
    location /api/ {
        proxy_pass https://your-project.supabase.co/functions/v1/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 健康检查
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }
}
```

### 2. Redis集群配置
```yaml
# docker-compose.redis-cluster.yml
version: '3.8'

services:
  redis-master-1:
    image: redis:7-alpine
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    ports:
      - "6379:6379"
    volumes:
      - redis-data-1:/data
    networks:
      - redis-network

  redis-master-2:
    image: redis:7-alpine
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    ports:
      - "6380:6379"
    volumes:
      - redis-data-2:/data
    networks:
      - redis-network

  redis-master-3:
    image: redis:7-alpine
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    ports:
      - "6381:6379"
    volumes:
      - redis-data-3:/data
    networks:
      - redis-network

volumes:
  redis-data-1:
  redis-data-2:
  redis-data-3:

networks:
  redis-network:
    driver: bridge
```

### 3. Traefik配置
```yaml
# traefik.yml
api:
  dashboard: true
  insecure: false

entryPoints:
  web:
    address: ":80"
    http:
      redirections:
        entrypoint:
          to: websecure
          scheme: https
  websecure:
    address: ":443"

certificatesResolvers:
  letsencrypt:
    acme:
      email: ops@yourcompany.com
      storage: /acme.json
      httpChallenge:
        entryPoint: web

providers:
  docker:
    endpoint: "unix:///var/run/docker.sock"
    exposedByDefault: false
  file:
    filename: /etc/traefik/dynamic.yml

log:
  level: INFO

accessLog: {}
```

## 监控设置

### 1. Prometheus配置
```yaml
# monitoring/prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - "alert_rules.yml"

alerting:
  alertmanagers:
    - static_configs:
        - targets:
          - alertmanager:9093

scrape_configs:
  - job_name: 'prometheus'
    static_configs:
      - targets: ['localhost:9090']

  - job_name: 'x402-frontend'
    static_configs:
      - targets: ['frontend:80']
    metrics_path: /metrics

  - job_name: 'nginx'
    static_configs:
      - targets: ['nginx-exporter:9113']

  - job_name: 'redis'
    static_configs:
      - targets: ['redis-exporter:9121']

  - job_name: 'supabase'
    static_configs:
      - targets: ['supabase-exporter:9187']
```

### 2. Grafana配置
```yaml
# docker-compose.monitoring.yml
version: '3.8'

services:
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus-data:/prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.console.libraries=/etc/prometheus/console_libraries'
      - '--web.console.templates=/etc/prometheus/consoles'

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin123
    volumes:
      - grafana-data:/var/lib/grafana
      - ./monitoring/grafana/dashboards:/etc/grafana/provisioning/dashboards
      - ./monitoring/grafana/datasources:/etc/grafana/provisioning/datasources

  alertmanager:
    image: prom/alertmanager:latest
    ports:
      - "9093:9093"
    volumes:
      - ./monitoring/alertmanager.yml:/etc/alertmanager/alertmanager.yml
      - alertmanager-data:/alertmanager

volumes:
  prometheus-data:
  grafana-data:
  alertmanager-data:
```

### 3. 告警规则
```yaml
# monitoring/alert_rules.yml
groups:
  - name: x402_alerts
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) > 0.05
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value | humanizePercentage }}"

      - alert: HighLatency
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "High latency detected"
          description: "95th percentile latency is {{ $value }}s"

      - alert: ServiceDown
        expr: up == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Service is down"
          description: "{{ $labels.job }} service is down"
```

## 安全配置

### 1. SSL/TLS配置
```bash
# 使用Let's Encrypt获取SSL证书
sudo apt install certbot python3-certbot-nginx

# 获取证书
sudo certbot --nginx -d your-domain.com

# 自动续期
sudo crontab -e
# 添加以下行
0 12 * * * /usr/bin/certbot renew --quiet
```

### 2. 防火墙配置
```bash
# 启用UFW防火墙
sudo ufw enable

# 允许SSH
sudo ufw allow ssh

# 允许HTTP和HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# 允许监控端口（限制访问）
sudo ufw allow from 10.0.0.0/8 to any port 9090
sudo ufw allow from 10.0.0.0/8 to any port 3000

# 查看状态
sudo ufw status
```

### 3. 访问控制
```nginx
# 限制管理界面访问
location /admin {
    allow 10.0.0.0/8;
    allow 172.16.0.0/12;
    allow 192.168.0.0/16;
    deny all;
    
    proxy_pass http://backend;
}

# API限流
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;

location /api/ {
    limit_req zone=api burst=20 nodelay;
    proxy_pass https://your-project.supabase.co/functions/v1/;
}
```

## 性能优化

### 1. 前端优化
```javascript
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          ui: ['@headlessui/react', '@heroicons/react']
        }
      }
    },
    chunkSizeWarningLimit: 1000
  },
  plugins: [
    react(),
    // 代码分割
    splitVendorChunkPlugin()
  ]
})
```

### 2. 缓存策略
```nginx
# 静态资源缓存
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
    add_header Vary Accept-Encoding;
}

# API响应缓存
location /api/ {
    proxy_cache api_cache;
    proxy_cache_valid 200 302 5m;
    proxy_cache_valid 404 1m;
    add_header X-Cache-Status $upstream_cache_status;
}
```

### 3. 数据库优化
```sql
-- 创建索引
CREATE INDEX CONCURRENTLY idx_transactions_user_id ON transactions(user_id);
CREATE INDEX CONCURRENTLY idx_transactions_status ON transactions(status);
CREATE INDEX CONCURRENTLY idx_transactions_created_at ON transactions(created_at);

-- 分析查询性能
EXPLAIN ANALYZE SELECT * FROM transactions WHERE user_id = $1 AND status = 'completed';
```

## 维护操作

### 1. 日常维护
```bash
#!/bin/bash
# daily-maintenance.sh

echo "开始日常维护..."

# 检查服务状态
docker-compose ps

# 检查磁盘使用
df -h

# 检查内存使用
free -h

# 检查日志错误
tail -n 100 /var/log/nginx/error.log | grep ERROR

# 清理Docker资源
docker system prune -f

# 备份数据库
./scripts/backup-db.sh --full

echo "日常维护完成"
```

### 2. 定期维护
```bash
#!/bin/bash
# weekly-maintenance.sh

echo "开始定期维护..."

# 更新系统包
sudo apt update && sudo apt upgrade -y

# 重启服务
docker-compose restart

# 清理旧日志
find /var/log -name "*.log" -mtime +30 -delete

# 优化数据库
psql $DATABASE_URL -c "VACUUM ANALYZE;"

# 更新SSL证书
sudo certbot renew

echo "定期维护完成"
```

### 3. 版本更新
```bash
#!/bin/bash
# update.sh

# 备份当前版本
./scripts/backup.sh --full

# 拉取新代码
git fetch origin
git checkout production
git pull origin production

# 重新构建
npm ci
npm run build

# 部署新版本
docker-compose down
docker-compose up -d

# 运行迁移
supabase db push

# 验证部署
./scripts/health-check.sh

echo "版本更新完成"
```

## 故障排除

### 1. 常见问题诊断
```bash
# 检查服务状态
docker-compose ps
docker-compose logs -f [service_name]

# 检查端口占用
netstat -tlnp | grep :80
netstat -tlnp | grep :443

# 检查系统资源
top
htop
iostat -x 1

# 检查网络连接
ping your-domain.com
curl -I https://your-domain.com

# 检查SSL证书
openssl x509 -in /etc/ssl/certs/your-domain.crt -text -noout
```

### 2. 日志分析
```bash
# Nginx访问日志
tail -f /var/log/nginx/access.log

# Nginx错误日志
tail -f /var/log/nginx/error.log

# 应用日志
docker-compose logs -f frontend
docker-compose logs -f api

# 系统日志
journalctl -u docker
journalctl -f
```

### 3. 性能问题诊断
```bash
# 慢查询分析
psql $DATABASE_URL -c "
SELECT query, mean_time, calls 
FROM pg_stat_statements 
ORDER BY mean_time DESC 
LIMIT 10;
"

# 内存使用分析
docker stats

# 网络延迟测试
mtr your-domain.com

# 磁盘I/O分析
iotop
```

---

**文档版本**: 2.0  
**最后更新**: 2025-10-28 20:06:16  
**维护者**: X402 DevOps Team

## 🚀 快速开始

### 1. 环境准备
确保系统已安装以下软件：
- Docker >= 20.10
- Docker Compose >= 2.0
- Node.js >= 16 (用于性能测试)
- Redis CLI >= 6.0

### 2. 部署步骤

#### 步骤1: 验证环境
```bash
# 运行验证脚本
cd /workspace
bash deployment/production/verify-cache-optimization.sh
```

#### 步骤2: 启动Redis集群
```bash
# 启动Redis集群
docker-compose -f deployment/docker/docker-compose.redis-cluster.yml up -d

# 检查集群状态
docker-compose -f deployment/docker/docker-compose.redis-cluster.yml ps
```

#### 步骤3: 启动监控服务
```bash
# 启动监控服务
docker-compose -f deployment/docker/docker-compose.monitoring.yml up -d

# 或使用快速启动脚本
bash deployment/production/start-cache-optimization.sh
```

#### 步骤4: 运行性能测试
```bash
# 安装依赖
npm install ioredis

# 运行性能测试
node deployment/production/cache-performance-test.js
```

### 3. 验证部署

#### 检查Redis状态
```bash
# 连接Redis
redis-cli -h localhost -p 6379

# 检查集群信息
redis-cli cluster info

# 查看节点信息
redis-cli cluster nodes
```

#### 访问监控面板
- **Grafana**: http://localhost:3000 (admin/admin)
- **Prometheus**: http://localhost:9090

## ⚙️ 配置说明

### Redis配置要点
```conf
# 内存配置
maxmemory 1gb
maxmemory-policy allkeys-lru

# 集群配置
cluster-enabled yes
cluster-require-full-coverage no

# 持久化配置
save 900 1
save 300 10
save 60 10000
appendonly yes

# 性能优化
hash-max-ziplist-entries 1024
list-max-ziplist-size -2
hz 20
```

### 环境变量
创建 `.env` 文件：
```bash
# Redis配置
REDIS_PASSWORD=your_secure_password
REDIS_HOST=localhost
REDIS_PORT=6379

# 监控配置
GRAFANA_ADMIN_PASSWORD=admin_password
```

## 🔧 使用示例

### JavaScript客户端
```javascript
const Redis = require('ioredis');

const redis = new Redis({
  host: 'localhost',
  port: 6379,
  password: process.env.REDIS_PASSWORD,
  retryDelayOnFailover: 100
});

// 设置缓存
await redis.set('user:profile:123', JSON.stringify(userData), 'EX', 3600);

// 获取缓存
const userData = await redis.get('user:profile:123');

// 批量操作
const pipeline = redis.pipeline();
pipeline.set('key1', 'value1', 'EX', 3600);
pipeline.set('key2', 'value2', 'EX', 3600);
await pipeline.exec();
```

### 多层缓存示例
```javascript
class MultiLayerCache {
  constructor() {
    this.l1 = new Map(); // 内存缓存
    this.l2 = new Redis({ /* Redis配置 */ });
  }

  async get(key) {
    // L1检查
    if (this.l1.has(key)) {
      return this.l1.get(key);
    }

    // L2检查
    const value = await this.l2.get(key);
    if (value) {
      // 回写到L1
      this.l1.set(key, JSON.parse(value));
      return JSON.parse(value);
    }

    return null;
  }

  async set(key, value, ttl = 3600) {
    // 同时设置L1和L2
    this.l1.set(key, value);
    await this.l2.set(key, JSON.stringify(value), 'EX', ttl);
  }
}
```

## 📊 性能指标

### 目标性能
- **读性能**: > 50,000 ops/sec
- **写性能**: > 30,000 ops/sec
- **缓存命中率**: > 80%
- **平均延迟**: < 10ms

### 监控指标
- 内存使用率
- 连接数
- 命中率
- 延迟分布
- 错误率

## 🛠️ 故障排除

### 常见问题

#### 1. Redis连接失败
```bash
# 检查Redis服务状态
docker ps | grep redis

# 查看Redis日志
docker logs redis-cluster-master-1

# 测试连接
redis-cli -h localhost -p 6379 ping
```

#### 2. 集群节点无法通信
```bash
# 检查网络配置
docker network ls
docker network inspect bridge

# 重启集群
docker-compose -f deployment/docker/docker-compose.redis-cluster.yml down
docker-compose -f deployment/docker/docker-compose.redis-cluster.yml up -d
```

#### 3. 内存使用过高
```bash
# 查看内存使用
redis-cli info memory

# 清理过期键
redis-cli --scan --pattern "expired:*" | xargs redis-cli del

# 重启Redis服务
docker restart redis-cluster-master-1
```

### 日志查看
```bash
# Redis日志
docker logs -f redis-cluster-master-1

# 应用日志
tail -f /var/log/redis/redis-server.log

# 监控日志
docker logs -f grafana
docker logs -f prometheus
```

## 🔐 安全建议

### 1. 密码安全
- 使用强密码 (至少12位)
- 定期更换密码
- 使用密码管理器

### 2. 网络安全
- 配置防火墙规则
- 使用SSL/TLS加密
- 限制访问IP

### 3. 数据安全
- 定期备份数据
- 启用AOF持久化
- 监控异常访问

## 📈 扩展方案

### 水平扩展
```bash
# 添加新的Redis节点
docker run -d \
  --name redis-master-4 \
  redis:7-alpine \
  redis-server --cluster-enabled yes

# 重新分配槽位
redis-cli --cluster add-node new_node:6379 existing_node:6379
```

### 垂直扩展
```bash
# 增加内存限制
docker run --memory=2g redis:7-alpine

# 增加CPU限制
docker run --cpus=2 redis:7-alpine
```

## 📞 支持信息

### 文档资源
- **主文档**: `caching-strategy-optimization.md`
- **API文档**: 代码注释
- **配置说明**: 配置文件注释

### 联系方式
- 技术支持: 查看项目文档
- 问题反馈: 提交Issue
- 性能优化: 参考最佳实践

## 🎯 后续维护

### 日常检查
- [ ] 检查Redis集群状态
- [ ] 查看监控面板
- [ ] 分析性能指标
- [ ] 检查告警信息

### 定期维护
- [ ] 每周: 性能报告分析
- [ ] 每月: 配置优化调整
- [ ] 每季度: 架构评估升级
- [ ] 每年: 技术栈更新

### 升级计划
- [ ] Redis版本升级
- [ ] 监控工具更新
- [ ] 安全策略强化
- [ ] 性能优化迭代

---

**文档版本**: 1.0  
**最后更新**: 2025-10-28 19:34:40  
**状态**: ✅ 生产就绪
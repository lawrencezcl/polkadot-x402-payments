# X402支付系统部署指南

## 📋 指南概述

**文档版本**: v1.0  
**适用对象**: 系统管理员、DevOps工程师、开发团队  
**创建日期**: 2025年10月28日  
**最后更新**: 2025年10月28日  

---

## 🚀 部署概述

### 系统要求

#### 硬件要求
- **CPU**: 4核心以上
- **内存**: 8GB以上
- **存储**: 100GB SSD以上
- **网络**: 100Mbps以上带宽

#### 软件要求
- **操作系统**: Ubuntu 20.04+ / CentOS 8+ / Docker支持的系统
- **Docker**: 20.10+
- **Docker Compose**: 2.0+
- **Node.js**: 18+ (用于构建)
- **Git**: 最新版本

#### 网络要求
- **公网IP**: 固定IP地址
- **域名**: SSL证书支持
- **防火墙**: 开放必要端口
- **DNS**: 正确配置解析

---

## 🛠️ 环境准备

### 1. 系统初始化

#### Ubuntu/Debian系统
```bash
# 更新系统
sudo apt update && sudo apt upgrade -y

# 安装必要工具
sudo apt install -y curl wget git unzip software-properties-common

# 安装Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# 添加用户到docker组
sudo usermod -aG docker $USER

# 安装Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 重新登录使权限生效
newgrp docker
```

#### CentOS/RHEL系统
```bash
# 更新系统
sudo yum update -y

# 安装必要工具
sudo yum install -y curl wget git unzip

# 安装Docker
sudo yum install -y yum-utils
sudo yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
sudo yum install -y docker-ce docker-ce-cli containerd.io

# 启动Docker服务
sudo systemctl start docker
sudo systemctl enable docker

# 安装Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### 2. 目录结构创建

```bash
# 创建项目目录
mkdir -p /opt/x402-payment-system
cd /opt/x402-payment-system

# 创建目录结构
mkdir -p {config,data,logs,ssl,backup,monitoring}

# 创建子目录
mkdir -p config/{nginx,redis,supabase}
mkdir -p data/{postgres,redis,files}
mkdir -p logs/{app,nginx,postgres}
mkdir -p ssl/certs
mkdir -p backup/{database,config,logs}
mkdir -p monitoring/{prometheus,grafana,loki}

# 设置权限
sudo chown -R $USER:$USER /opt/x402-payment-system
chmod -R 755 /opt/x402-payment-system
```

### 3. 环境变量配置

#### 创建环境变量文件
```bash
# 复制环境变量模板
cp .env.example .env

# 编辑环境变量
nano .env
```

#### 环境变量配置
```bash
# 应用配置
APP_NAME=X402-Payment-System
APP_ENV=production
APP_DEBUG=false
APP_URL=https://your-domain.com

# 数据库配置
POSTGRES_HOST=postgres
POSTGRES_PORT=5432
POSTGRES_DB=x402_payment
POSTGRES_USER=x402_user
POSTGRES_PASSWORD=your-secure-password

# Redis配置
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password

# JWT配置
JWT_SECRET=your-jwt-secret-key
JWT_EXPIRES_IN=24h

# API配置
API_PORT=3000
API_HOST=0.0.0.0

# 区块链配置
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/YOUR_KEY
POLYGON_RPC_URL=https://polygon-rpc.com
BSC_RPC_URL=https://bsc-dataseed.binance.org

# 监控配置
PROMETHEUS_PORT=9090
GRAFANA_PORT=3001
LOKI_PORT=3100

# 安全配置
SSL_CERT_PATH=/etc/ssl/certs/x402.crt
SSL_KEY_PATH=/etc/ssl/private/x402.key

# 备份配置
BACKUP_SCHEDULE=0 2 * * *
BACKUP_RETENTION_DAYS=30
```

---

## 🐳 Docker部署

### 1. Docker Compose配置

#### 创建docker-compose.yml
```yaml
version: '3.8'

services:
  # 前端应用
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
      args:
        - NODE_ENV=production
    ports:
      - "3000:3000"
    environment:
      - REACT_APP_API_URL=${API_URL}
      - REACT_APP_WS_URL=${WS_URL}
      - REACT_APP_ENVIRONMENT=production
    volumes:
      - ./logs/frontend:/var/log/nginx
    depends_on:
      - backend
      - nginx
    networks:
      - app-network
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  # API网关
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./config/nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./config/nginx/conf.d:/etc/nginx/conf.d
      - ./ssl:/etc/ssl/certs
      - ./logs/nginx:/var/log/nginx
    depends_on:
      - frontend
      - backend
    networks:
      - app-network
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "nginx", "-t"]
      interval: 30s
      timeout: 10s
      retries: 3

  # 后端服务
  backend:
    image: supabase/supabase:latest
    ports:
      - "54321:54321"
    environment:
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - JWT_SECRET=${JWT_SECRET}
      - ANON_KEY=${ANON_KEY}
      - SERVICE_ROLE_KEY=${SERVICE_ROLE_KEY}
      - API_URL=${API_URL}
      - DB_HOST=postgres
      - DB_PORT=5432
      - DB_NAME=${POSTGRES_DB}
      - DB_USER=${POSTGRES_USER}
      - DB_PASSWORD=${POSTGRES_PASSWORD}
      - REDIS_URL=redis://redis:6379
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./config/supabase:/etc/supabase
      - ./logs/backend:/var/log/supabase
    depends_on:
      - postgres
      - redis
    networks:
      - app-network
    restart: unless-stopped
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 30s
      timeout: 10s
      retries: 3

  # PostgreSQL数据库
  postgres:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=${POSTGRES_DB}
      - POSTGRES_USER=${POSTGRES_USER}
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./backup/database:/backup
      - ./logs/postgres:/var/log/postgresql
    ports:
      - "5432:5432"
    networks:
      - app-network
    restart: unless-stopped
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 30s
      timeout: 10s
      retries: 3

  # Redis缓存
  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
      - ./config/redis/redis.conf:/usr/local/etc/redis/redis.conf
      - ./logs/redis:/var/log/redis
    networks:
      - app-network
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "redis-cli", "--raw", "incr", "ping"]
      interval: 30s
      timeout: 10s
      retries: 3

  # 监控 - Prometheus
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml
      - prometheus_data:/prometheus
      - ./logs/prometheus:/var/log/prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.console.libraries=/etc/prometheus/console_libraries'
      - '--web.console.templates=/etc/prometheus/consoles'
      - '--web.enable-lifecycle'
    networks:
      - app-network
    restart: unless-stopped

  # 监控 - Grafana
  grafana:
    image: grafana/grafana:latest
    ports:
      - "3001:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_PASSWORD}
      - GF_USERS_ALLOW_SIGN_UP=false
      - GF_INSTALL_PLUGINS=grafana-clock-panel,grafana-simple-json-datasource
    volumes:
      - grafana_data:/var/lib/grafana
      - ./monitoring/grafana:/etc/grafana/provisioning
      - ./logs/grafana:/var/log/grafana
    depends_on:
      - prometheus
    networks:
      - app-network
    restart: unless-stopped

  # 监控 - Loki
  loki:
    image: grafana/loki:latest
    ports:
      - "3100:3100"
    volumes:
      - ./monitoring/loki.yml:/etc/loki/local-config.yaml
      - loki_data:/loki
      - ./logs:/var/log/host
    command: -config.file=/etc/loki/local-config.yaml
    networks:
      - app-network
    restart: unless-stopped

  # 监控 - AlertManager
  alertmanager:
    image: prom/alertmanager:latest
    ports:
      - "9093:9093"
    volumes:
      - ./monitoring/alertmanager.yml:/etc/alertmanager/alertmanager.yml
      - alertmanager_data:/alertmanager
    command:
      - '--config.file=/etc/alertmanager/alertmanager.yml'
      - '--storage.path=/alertmanager'
    networks:
      - app-network
    restart: unless-stopped

volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local
  prometheus_data:
    driver: local
  grafana_data:
    driver: local
  loki_data:
    driver: local
  alertmanager_data:
    driver: local

networks:
  app-network:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/16
```

### 2. 配置文件创建

#### Nginx配置
```bash
# 创建nginx配置目录
mkdir -p config/nginx/conf.d

# 创建主配置文件
cat > config/nginx/nginx.conf << 'EOF'
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
    use epoll;
    multi_accept on;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    # 日志格式
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';

    access_log /var/log/nginx/access.log main;

    # 性能优化
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    client_max_body_size 20M;

    # Gzip压缩
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/json
        application/javascript
        application/xml+rss
        application/atom+xml
        image/svg+xml;

    # 上游服务器定义
    upstream backend {
        least_conn;
        server backend:54321 max_fails=3 fail_timeout=30s;
        keepalive 32;
    }

    # 包含其他配置文件
    include /etc/nginx/conf.d/*.conf;
}
EOF

# 创建站点配置
cat > config/nginx/conf.d/default.conf << 'EOF'
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;
    
    # 重定向到HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com www.your-domain.com;

    # SSL配置
    ssl_certificate /etc/ssl/certs/x402.crt;
    ssl_certificate_key /etc/ssl/private/x402.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # 安全头
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # 前端静态文件
    location / {
        proxy_pass http://frontend:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 30s;
        proxy_send_timeout 30s;
        proxy_read_timeout 30s;
    }

    # API代理
    location /api/ {
        proxy_pass http://backend/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_connect_timeout 30s;
        proxy_send_timeout 30s;
        proxy_read_timeout 30s;
    }

    # 健康检查
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }

    # 静态资源缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
EOF
```

#### Redis配置
```bash
# 创建Redis配置
cat > config/redis/redis.conf << 'EOF'
# 网络配置
bind 0.0.0.0
port 6379
timeout 0
tcp-keepalive 300

# 通用配置
daemonize no
supervised no
pidfile /var/run/redis_6379.pid
loglevel notice
logfile /var/log/redis/redis-server.log
databases 16

# 持久化配置
save 900 1
save 300 10
save 60 10000
stop-writes-on-bgsave-error yes
rdbcompression yes
rdbchecksum yes
dbfilename dump.rdb
dir /data

# AOF配置
appendonly yes
appendfilename "appendonly.aof"
appendfsync everysec
no-appendfsync-on-rewrite no
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
aof-load-truncated yes
aof-use-rdb-preamble yes

# 内存配置
maxmemory 512mb
maxmemory-policy allkeys-lru

# 慢日志配置
slowlog-log-slower-than 10000
slowlog-max-len 128

# 客户端配置
tcp-backlog 511
timeout 0
tcp-keepalive 300

# 安全配置
requirepass your-redis-password
rename-command FLUSHDB ""
rename-command FLUSHALL ""
rename-command KEYS ""
rename-command CONFIG "CONFIG_b4a8d2e7"
EOF
```

### 3. SSL证书配置

#### 使用Let's Encrypt
```bash
# 安装Certbot
sudo apt install -y certbot python3-certbot-nginx

# 获取SSL证书
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# 设置自动续期
sudo crontab -e
# 添加以下行
0 12 * * * /usr/bin/certbot renew --quiet
```

#### 手动配置SSL证书
```bash
# 生成私钥
openssl genrsa -out ssl/private/x402.key 2048

# 生成证书签名请求
openssl req -new -key ssl/private/x402.key -out ssl/certs/x402.csr

# 生成自签名证书（仅用于测试）
openssl x509 -req -days 365 -in ssl/certs/x402.csr -signkey ssl/private/x402.key -out ssl/certs/x402.crt

# 设置权限
chmod 600 ssl/private/x402.key
chmod 644 ssl/certs/x402.crt
```

---

## 🚀 部署执行

### 1. 拉取代码
```bash
# 克隆代码仓库
cd /opt/x402-payment-system
git clone https://github.com/x402/payment-system.git .

# 切换到生产分支
git checkout production

# 设置文件权限
chmod +x scripts/*.sh
```

### 2. 构建镜像
```bash
# 构建前端镜像
docker build -t x402/frontend:latest ./frontend

# 构建后端镜像
docker build -t x402/backend:latest ./backend

# 标记镜像
docker tag x402/frontend:latest x402/frontend:v1.0.0
docker tag x402/backend:latest x402/backend:v1.0.0
```

### 3. 启动服务
```bash
# 启动所有服务
docker-compose up -d

# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f

# 查看特定服务日志
docker-compose logs -f backend
```

### 4. 初始化数据库
```bash
# 等待数据库启动
sleep 30

# 运行数据库迁移
docker-compose exec backend npx prisma migrate deploy

# 初始化数据
docker-compose exec backend npm run seed

# 创建管理员用户
docker-compose exec backend npm run create-admin
```

### 5. 验证部署
```bash
# 检查服务健康状态
curl -f http://localhost/health

# 检查前端访问
curl -I http://localhost/

# 检查API访问
curl -I http://localhost/api/health

# 检查数据库连接
docker-compose exec postgres pg_isready -U x402_user

# 检查Redis连接
docker-compose exec redis redis-cli ping
```

---

## 📊 监控配置

### 1. Prometheus配置
```bash
# 创建Prometheus配置
cat > monitoring/prometheus.yml << 'EOF'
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

  - job_name: 'x402-backend'
    static_configs:
      - targets: ['backend:54321']
    metrics_path: '/metrics'
    scrape_interval: 5s

  - job_name: 'postgres'
    static_configs:
      - targets: ['postgres:5432']
    metrics_path: '/metrics'
    scrape_interval: 10s

  - job_name: 'redis'
    static_configs:
      - targets: ['redis:6379']
    metrics_path: '/metrics'
    scrape_interval: 10s

  - job_name: 'nginx'
    static_configs:
      - targets: ['nginx:9113']
    scrape_interval: 10s
EOF
```

### 2. Grafana配置
```bash
# 创建Grafana数据源配置
mkdir -p monitoring/grafana/datasources
cat > monitoring/grafana/datasources/prometheus.yml << 'EOF'
apiVersion: 1
datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: true
    editable: true
EOF

# 创建Grafana仪表板配置
mkdir -p monitoring/grafana/dashboards
cat > monitoring/grafana/dashboards/dashboard.yml << 'EOF'
apiVersion: 1
providers:
  - name: 'X402 Dashboards'
    orgId: 1
    folder: 'X402'
    type: file
    disableDeletion: false
    updateIntervalSeconds: 10
    allowUiUpdates: true
    options:
      path: /etc/grafana/provisioning/dashboards
EOF
```

### 3. 告警规则
```bash
# 创建告警规则
cat > monitoring/alert_rules.yml << 'EOF'
groups:
  - name: x402-system
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value }} for the last 5 minutes"

      - alert: HighResponseTime
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 3m
        labels:
          severity: warning
        annotations:
          summary: "High response time detected"
          description: "95th percentile response time is {{ $value }}s"

      - alert: DatabaseDown
        expr: up{job="postgres"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Database is down"
          description: "PostgreSQL database has been down for more than 1 minute"

      - alert: HighMemoryUsage
        expr: (node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes) / node_memory_MemTotal_bytes > 0.9
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High memory usage"
          description: "Memory usage is above 90% for more than 5 minutes"
EOF
```

---

## 🔧 运维管理

### 1. 日常维护

#### 启动/停止服务
```bash
# 启动所有服务
docker-compose up -d

# 停止所有服务
docker-compose down

# 重启特定服务
docker-compose restart backend

# 查看服务状态
docker-compose ps

# 查看服务日志
docker-compose logs -f [service_name]
```

#### 备份管理
```bash
# 创建备份脚本
cat > scripts/backup.sh << 'EOF'
#!/bin/bash

BACKUP_DIR="/opt/x402-payment-system/backup"
DATE=$(date +%Y%m%d_%H%M%S)

# 创建备份目录
mkdir -p $BACKUP_DIR/$DATE

# 备份数据库
docker-compose exec -T postgres pg_dump -U x402_user x402_payment > $BACKUP_DIR/$DATE/database.sql

# 备份配置文件
tar -czf $BACKUP_DIR/$DATE/config.tar.gz /opt/x402-payment-system/config

# 备份日志文件
tar -czf $BACKUP_DIR/$DATE/logs.tar.gz /opt/x402-payment-system/logs

# 清理旧备份（保留30天）
find $BACKUP_DIR -type d -mtime +30 -exec rm -rf {} \;

echo "Backup completed: $DATE"
EOF

chmod +x scripts/backup.sh

# 设置定时备份
echo "0 2 * * * /opt/x402-payment-system/scripts/backup.sh" | crontab -
```

#### 日志管理
```bash
# 查看实时日志
docker-compose logs -f

# 查看特定服务日志
docker-compose logs -f backend

# 清理日志
docker system prune -f

# 轮转日志
logrotate -f /etc/logrotate.d/x402-payment-system
```

### 2. 性能监控

#### 系统资源监控
```bash
# 查看容器资源使用
docker stats

# 查看磁盘使用
df -h

# 查看内存使用
free -h

# 查看网络连接
netstat -tulpn

# 查看进程
top
```

#### 应用性能监控
```bash
# 检查API响应时间
curl -w "@curl-format.txt" -o /dev/null -s http://localhost/api/health

# 检查数据库连接
docker-compose exec postgres psql -U x402_user -d x402_payment -c "SELECT count(*) FROM pg_stat_activity;"

# 检查Redis状态
docker-compose exec redis redis-cli info
```

### 3. 故障排除

#### 常见问题解决

**问题1: 服务无法启动**
```bash
# 检查端口占用
sudo netstat -tulpn | grep :3000

# 检查磁盘空间
df -h

# 检查内存使用
free -h

# 查看详细错误日志
docker-compose logs [service_name]
```

**问题2: 数据库连接失败**
```bash
# 检查数据库状态
docker-compose exec postgres pg_isready

# 检查数据库日志
docker-compose logs postgres

# 重新初始化数据库
docker-compose down -v
docker-compose up -d postgres
sleep 30
docker-compose exec backend npx prisma migrate deploy
```

**问题3: SSL证书问题**
```bash
# 检查证书有效期
openssl x509 -in /opt/x402-payment-system/ssl/certs/x402.crt -noout -dates

# 续期Let's Encrypt证书
sudo certbot renew

# 重新加载Nginx配置
docker-compose exec nginx nginx -s reload
```

#### 紧急恢复
```bash
# 快速恢复脚本
cat > scripts/emergency-recovery.sh << 'EOF'
#!/bin/bash

echo "Starting emergency recovery..."

# 停止所有服务
docker-compose down

# 恢复最新备份
LATEST_BACKUP=$(ls -t /opt/x402-payment-system/backup | head -1)
if [ ! -z "$LATEST_BACKUP" ]; then
    echo "Restoring from backup: $LATEST_BACKUP"
    
    # 恢复数据库
    docker-compose up -d postgres
    sleep 30
    docker-compose exec -T postgres psql -U x402_user -d x402_payment < /opt/x402-payment-system/backup/$LATEST_BACKUP/database.sql
    
    # 恢复配置文件
    tar -xzf /opt/x402-payment-system/backup/$LATEST_BACKUP/config.tar.gz -C /
fi

# 启动所有服务
docker-compose up -d

echo "Emergency recovery completed"
EOF

chmod +x scripts/emergency-recovery.sh
```

---

## 🔒 安全配置

### 1. 防火墙配置

#### UFW配置
```bash
# 启用UFW
sudo ufw enable

# 允许SSH
sudo ufw allow ssh

# 允许HTTP和HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# 允许监控端口（仅内部网络）
sudo ufw allow from 192.168.1.0/24 to any port 9090
sudo ufw allow from 192.168.1.0/24 to any port 3001

# 拒绝其他入站连接
sudo ufw deny incoming

# 查看状态
sudo ufw status verbose
```

#### iptables配置
```bash
# 保存当前规则
sudo iptables-save > /etc/iptables/rules.v4

# 创建防火墙脚本
cat > scripts/firewall.sh << 'EOF'
#!/bin/bash

# 清除现有规则
iptables -F
iptables -X
iptables -t nat -F
iptables -t nat -X

# 设置默认策略
iptables -P INPUT DROP
iptables -P FORWARD DROP
iptables -P OUTPUT ACCEPT

# 允许本地回环
iptables -A INPUT -i lo -j ACCEPT

# 允许已建立的连接
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# 允许SSH
iptables -A INPUT -p tcp --dport 22 -j ACCEPT

# 允许HTTP和HTTPS
iptables -A INPUT -p tcp --dport 80 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -j ACCEPT

# 允许监控端口（限制IP范围）
iptables -A INPUT -p tcp --dport 9090 -s 192.168.1.0/24 -j ACCEPT
iptables -A INPUT -p tcp --dport 3001 -s 192.168.1.0/24 -j ACCEPT

# 保存规则
iptables-save > /etc/iptables/rules.v4

echo "Firewall rules updated"
EOF

chmod +x scripts/firewall.sh
```

### 2. SSL/TLS配置

#### Nginx SSL优化
```bash
# 创建SSL配置
cat > config/nginx/ssl.conf << 'EOF'
# SSL会话缓存
ssl_session_cache shared:SSL:10m;
ssl_session_timeout 10m;

# SSL协议配置
ssl_protocols TLSv1.2 TLSv1.3;
ssl_prefer_server_ciphers off;

# SSL密码套件
ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;

# OCSP装订
ssl_stapling on;
ssl_stapling_verify on;
resolver 8.8.8.8 8.8.4.4 valid=300s;
resolver_timeout 5s;

# HSTS
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

# 安全头
add_header X-Frame-Options DENY;
add_header X-Content-Type-Options nosniff;
add_header X-XSS-Protection "1; mode=block";
add_header Referrer-Policy "strict-origin-when-cross-origin";
EOF
```

### 3. 访问控制

#### 基于IP的访问控制
```bash
# 创建访问控制配置
cat > config/nginx/access_control.conf << 'EOF'
# 允许的管理IP
allow 192.168.1.0/24;
allow 10.0.0.0/8;

# 拒绝其他IP访问管理接口
location /admin {
    deny all;
}

# API访问限制
location /api {
    limit_req zone=api burst=10 nodelay;
    limit_conn api 5;
}
EOF
```

#### 速率限制
```bash
# 在nginx.conf中添加
http {
    # 速率限制区域
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=login:10m rate=1r/s;
    
    # 连接限制
    limit_conn_zone $binary_remote_addr zone=api:10m;
}
```

---

## 📈 性能优化

### 1. 数据库优化

#### PostgreSQL配置
```bash
# 创建PostgreSQL优化配置
cat > config/postgresql/postgresql.conf << 'EOF'
# 内存设置
shared_buffers = 256MB
effective_cache_size = 1GB
work_mem = 4MB
maintenance_work_mem = 64MB

# 检查点设置
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100

# 连接设置
max_connections = 200
superuser_reserved_connections = 3

# 日志设置
log_destination = 'stderr'
logging_collector = on
log_directory = '/var/log/postgresql'
log_filename = 'postgresql-%Y-%m-%d_%H%M%S.log'
log_statement = 'all'
log_min_duration_statement = 1000

# 性能监控
track_activities = on
track_counts = on
track_io_timing = on
track_functions = all
EOF
```

#### 数据库索引优化
```sql
-- 创建常用索引
CREATE INDEX CONCURRENTLY idx_payments_user_status ON payments(user_id, status);
CREATE INDEX CONCURRENTLY idx_payments_created_at ON payments(created_at);
CREATE INDEX CONCURRENTLY idx_transactions_hash ON transactions(transaction_hash);
CREATE INDEX CONCURRENTLY idx_transactions_payment_id ON transactions(payment_id);

-- 分析表统计信息
ANALYZE payments;
ANALYZE transactions;
ANALYZE profiles;
```

### 2. 缓存优化

#### Redis配置优化
```bash
# 在redis.conf中添加优化配置
# 内存优化
maxmemory 1gb
maxmemory-policy allkeys-lru

# 持久化优化
save 900 1
save 300 10
save 60 10000

# 网络优化
tcp-keepalive 300
timeout 0

# 慢日志优化
slowlog-log-slower-than 10000
slowlog-max-len 128
```

#### 应用缓存策略
```javascript
// 缓存配置
const cacheConfig = {
  // 支付状态缓存
  paymentStatus: {
    ttl: 300, // 5分钟
    prefix: 'payment:status:'
  },
  
  // 用户余额缓存
  userBalance: {
    ttl: 60, // 1分钟
    prefix: 'balance:'
  },
  
  // 汇率缓存
  exchangeRate: {
    ttl: 3600, // 1小时
    prefix: 'rate:'
  }
};
```

### 3. 前端优化

#### Nginx静态资源优化
```bash
# 在nginx配置中添加
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
    add_header Vary Accept-Encoding;
    gzip_static on;
}

# 压缩配置
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_proxied any;
gzip_comp_level 6;
gzip_types
    text/plain
    text/css
    text/xml
    text/javascript
    application/json
    application/javascript
    application/xml+rss
    application/atom+xml
    image/svg+xml;
```

---

## 🔄 更新和维护

### 1. 版本更新

#### 自动化更新脚本
```bash
# 创建更新脚本
cat > scripts/update.sh << 'EOF'
#!/bin/bash

set -e

echo "Starting X402 Payment System update..."

# 备份当前版本
BACKUP_DIR="/opt/x402-payment-system/backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p $BACKUP_DIR
cp -r /opt/x402-payment-system $BACKUP_DIR/

# 获取最新代码
cd /opt/x402-payment-system
git fetch origin
git checkout production
git pull origin production

# 构建新镜像
docker-compose build --no-cache

# 停止服务
docker-compose down

# 启动服务
docker-compose up -d

# 等待服务启动
sleep 60

# 运行数据库迁移
docker-compose exec backend npx prisma migrate deploy

# 健康检查
if curl -f http://localhost/health; then
    echo "Update completed successfully"
else
    echo "Update failed, rolling back..."
    docker-compose down
    cp -r $BACKUP_DIR/* /opt/x402-payment-system/
    docker-compose up -d
    exit 1
fi

echo "Update completed"
EOF

chmod +x scripts/update.sh
```

### 2. 监控和维护

#### 健康检查脚本
```bash
# 创建健康检查脚本
cat > scripts/health-check.sh << 'EOF'
#!/bin/bash

# 检查服务状态
echo "Checking service health..."

# 检查前端
if curl -f http://localhost/ > /dev/null 2>&1; then
    echo "✅ Frontend: OK"
else
    echo "❌ Frontend: FAIL"
fi

# 检查API
if curl -f http://localhost/api/health > /dev/null 2>&1; then
    echo "✅ API: OK"
else
    echo "❌ API: FAIL"
fi

# 检查数据库
if docker-compose exec -T postgres pg_isready -U x402_user > /dev/null 2>&1; then
    echo "✅ Database: OK"
else
    echo "❌ Database: FAIL"
fi

# 检查Redis
if docker-compose exec -T redis redis-cli ping > /dev/null 2>&1; then
    echo "✅ Redis: OK"
else
    echo "❌ Redis: FAIL"
fi

# 检查磁盘空间
DISK_USAGE=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
if [ $DISK_USAGE -lt 80 ]; then
    echo "✅ Disk usage: ${DISK_USAGE}%"
else
    echo "⚠️  Disk usage: ${DISK_USAGE}%"
fi

# 检查内存使用
MEM_USAGE=$(free | awk 'NR==2{printf "%.0f", $3*100/$2}')
if [ $MEM_USAGE -lt 80 ]; then
    echo "✅ Memory usage: ${MEM_USAGE}%"
else
    echo "⚠️  Memory usage: ${MEM_USAGE}%"
fi

echo "Health check completed"
EOF

chmod +x scripts/health-check.sh

# 设置定时健康检查
echo "*/5 * * * * /opt/x402-payment-system/scripts/health-check.sh" | crontab -
```

### 3. 日志管理

#### 日志轮转配置
```bash
# 创建logrotate配置
sudo cat > /etc/logrotate.d/x402-payment-system << 'EOF'
/opt/x402-payment-system/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 root root
    postrotate
        docker-compose exec nginx nginx -s reload
    endscript
}
EOF
```

---

## 📞 技术支持

### 联系方式
- **技术支持邮箱**: ops@x402.example.com
- **紧急联系**: +86-xxx-xxxx-xxxx
- **文档中心**: https://docs.x402.example.com/deployment
- **状态页面**: https://status.x402.example.com

### 支持渠道
- **在线文档**: 完整的部署和运维文档
- **GitHub仓库**: 代码问题和功能请求
- **技术论坛**: 社区支持和经验分享
- **邮件支持**: 技术问题和故障报告
- **电话支持**: 紧急问题和生产环境故障

### SLA承诺
- **响应时间**: 
  - 紧急问题: 1小时内
  - 高优先级: 4小时内
  - 中优先级: 1个工作日
  - 低优先级: 3个工作日

- **可用性保证**: 99.9%系统可用性
- **数据备份**: 每日自动备份，保留30天
- **灾难恢复**: RTO < 4小时，RPO < 1小时

---

## 📋 部署检查清单

### 部署前检查
- [ ] 系统要求满足
- [ ] 域名和SSL证书准备
- [ ] 环境变量配置
- [ ] 防火墙规则配置
- [ ] 监控配置完成

### 部署过程检查
- [ ] Docker服务正常运行
- [ ] 所有容器启动成功
- [ ] 数据库连接正常
- [ ] API接口可访问
- [ ] 前端页面正常显示

### 部署后检查
- [ ] 健康检查通过
- [ ] 监控数据正常
- [ ] 日志记录正常
- [ ] 备份任务配置
- [ ] 告警规则生效

### 性能验证
- [ ] 响应时间符合要求
- [ ] 并发处理能力测试
- [ ] 内存使用正常
- [ ] 磁盘空间充足
- [ ] 网络连接稳定

---

**文档版本**: v1.0  
**最后更新**: 2025年10月28日  
**下次审查**: 2025年11月28日  

---

*本部署指南将持续更新以反映系统的演进和最佳实践。如有问题或建议，请联系运维团队。*
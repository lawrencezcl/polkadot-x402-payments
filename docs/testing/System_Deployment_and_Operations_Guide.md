# X402支付系统部署和运维指南

**文档版本**: v1.0  
**最后更新**: 2025-10-28  
**适用版本**: X402 v1.0+  

---

## 📋 目录

1. [系统概述](#1-系统概述)
2. [部署架构](#2-部署架构)
3. [环境准备](#3-环境准备)
4. [部署流程](#4-部署流程)
5. [配置管理](#5-配置管理)
6. [监控运维](#6-监控运维)
7. [备份恢复](#7-备份恢复)
8. [故障排除](#8-故障排除)
9. [性能优化](#9-性能优化)
10. [安全维护](#10-安全维护)
11. [日常操作](#11-日常操作)
12. [应急响应](#12-应急响应)

---

## 1. 系统概述

### 1.1 系统架构

X402支付系统采用现代化的微服务架构，基于容器化技术构建，支持高可用、高性能、高安全性的业务需求。

```
┌─────────────────────────────────────────────────────────────┐
│                        用户访问层                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │   Web UI    │  │  Mobile App │  │   API CLI   │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      负载均衡层                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │   Traefik   │  │   Nginx     │  │   CDN       │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      应用服务层                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │ React Front │  │  Node.js    │  │  Supabase   │          │
│  │    End      │  │   Backend   │  │  Database   │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │   Redis     │  │ Blockchain  │  │ Monitoring  │          │
│  │   Cache     │  │   Service   │  │   Stack     │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      基础设施层                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │   Docker    │  │   Linux     │  │   Storage   │          │
│  │ Containers  │  │   Server    │  │   Backup    │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 核心组件

| 组件 | 技术栈 | 版本 | 端口 | 描述 |
|------|--------|------|------|------|
| 前端应用 | React + TypeScript | 18+ | 3000 | 用户界面 |
| 反向代理 | Nginx + Traefik | Latest | 80/443 | 负载均衡 |
| 缓存服务 | Redis | 7+ | 6379 | 数据缓存 |
| 数据库 | PostgreSQL (Supabase) | 15+ | 5432 | 主数据库 |
| 区块链服务 | Node.js + Web3 | Latest | 8545 | 区块链接口 |
| 监控栈 | Prometheus + Grafana | Latest | 9090/3000 | 监控面板 |

### 1.3 系统特性

- ✅ **高可用性**: 99.9%+ 可用性保证
- ✅ **高扩展性**: 水平扩展支持
- ✅ **高安全性**: 多层安全防护
- ✅ **高性能**: <500ms 响应时间
- ✅ **跨链支持**: 多区块链网络
- ✅ **实时监控**: 全方位监控告警

---

## 2. 部署架构

### 2.1 部署模式

#### 单机部署 (开发/测试)
```
┌─────────────────────────────────────┐
│           Docker Host               │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐│
│  │ Frontend│ │ Backend │ │ Database││
│  │   :3000 │ │  :8000  │ │  :5432  ││
│  └─────────┘ └─────────┘ └─────────┘│
│  ┌─────────┐ ┌─────────┐ ┌─────────┐│
│  │  Redis  │ │Monitor  │ │  Nginx  ││
│  │  :6379  │ │ :9090   │ │  :80    ││
│  └─────────┘ └─────────┘ └─────────┘│
└─────────────────────────────────────┘
```

#### 集群部署 (生产)
```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  Load        │  │  Load        │  │  Load        │
│  Balancer    │  │  Balancer    │  │  Balancer    │
│   :443       │  │   :443       │  │   :443       │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                 │                 │
┌──────▼───────┐  ┌──────▼───────┐  ┌──────▼───────┐
│ App Server 1 │  │ App Server 2 │  │ App Server 3 │
│ Frontend     │  │ Frontend     │  │ Frontend     │
│ :3000        │  │ :3000        │  │ :3000        │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                 │                 │
┌──────▼───────┐  ┌──────▼───────┐  ┌──────▼───────┐
│   Redis      │  │ PostgreSQL   │  │ Monitoring   │
│   Cluster    │  │  (Supabase)  │  │    Stack     │
│   :6379      │  │   :5432      │  │  :9090/:3000 │
└──────────────┘  └──────────────┘  └──────────────┘
```

### 2.2 网络架构

```
Internet
    │
    ▼
┌─────────────┐
│   Traefik   │  ← 负载均衡 + SSL终止
│   Gateway   │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  Docker     │  ← 内部网络
│   Network   │
└──────┬──────┘
       │
┌──────┴──────┐
│  Services   │  ← 应用服务
│             │
│ ┌─────────┐ │
│ │Frontend │ │
│ │Backend  │ │
│ │Database │ │
│ │Redis    │ │
│ │Monitor  │ │
│ └─────────┘ │
└─────────────┘
```

### 2.3 数据流架构

```
用户请求 → 负载均衡 → 应用服务 → 业务逻辑
    ↓           ↓          ↓         ↓
  验证 → 缓存检查 → 数据库查询 → 区块链交互
    ↓           ↓          ↓         ↓
  响应 ← 数据处理 ← 结果聚合 ← 交易确认
```

---

## 3. 环境准备

### 3.1 系统要求

#### 最低配置
- **CPU**: 4核心
- **内存**: 8GB RAM
- **存储**: 100GB SSD
- **网络**: 1Gbps

#### 推荐配置
- **CPU**: 8核心
- **内存**: 16GB RAM
- **存储**: 500GB SSD
- **网络**: 10Gbps

#### 生产配置
- **CPU**: 16核心
- **内存**: 32GB RAM
- **存储**: 1TB NVMe SSD
- **网络**: 10Gbps + 冗余

### 3.2 软件依赖

#### 基础软件
```bash
# 操作系统 (Ubuntu 20.04+ / CentOS 8+)
Ubuntu 20.04 LTS

# Docker & Docker Compose
Docker 20.10+
Docker Compose 2.0+

# Git
Git 2.30+

# Node.js (开发环境)
Node.js 18+
npm 8+
```

#### 安装命令
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install -y curl wget git

# 安装 Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# 安装 Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 安装 Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 3.3 环境变量配置

#### 创建环境配置文件
```bash
# 创建环境文件
touch .env.production
touch .env.staging
touch .env.development
```

#### 生产环境配置 (.env.production)
```bash
# 应用配置
NODE_ENV=production
APP_NAME=X402-Payment-System
APP_VERSION=1.0.0
APP_PORT=3000

# 数据库配置
DATABASE_URL=postgresql://user:password@db:5432/x402_db
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=x402_db
DATABASE_USER=x402_user
DATABASE_PASSWORD=secure_password

# Redis配置
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=redis_password
REDIS_DB=0

# Supabase配置
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# 区块链配置
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/your_project_id
POLYGON_RPC_URL=https://polygon-rpc.com
BSC_RPC_URL=https://bsc-dataseed.binance.org

# 安全配置
JWT_SECRET=your_jwt_secret_key
ENCRYPTION_KEY=your_encryption_key
CSRF_SECRET=your_csrf_secret

# 监控配置
PROMETHEUS_PORT=9090
GRAFANA_PORT=3000
ALERT_MANAGER_PORT=9093

# 日志配置
LOG_LEVEL=info
LOG_FORMAT=json

# 邮件配置
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=noreply@x402.com
SMTP_PASS=email_password

# 备份配置
BACKUP_SCHEDULE=0 2 * * *
BACKUP_RETENTION_DAYS=30
BACKUP_S3_BUCKET=x402-backups
```

### 3.4 SSL证书配置

#### 使用Let's Encrypt (推荐)
```bash
# 安装 Certbot
sudo apt install certbot python3-certbot-nginx

# 获取证书
sudo certbot --nginx -d yourdomain.com

# 自动续期
sudo crontab -e
# 添加: 0 12 * * * /usr/bin/certbot renew --quiet
```

#### 自签名证书 (开发/测试)
```bash
# 生成私钥
openssl genrsa -out private.key 2048

# 生成证书签名请求
openssl req -new -key private.key -out cert.csr

# 生成自签名证书
openssl x509 -req -days 365 -in cert.csr -signkey private.key -out certificate.crt

# 复制到项目目录
sudo cp private.key /etc/ssl/private/x402.key
sudo cp certificate.crt /etc/ssl/certs/x402.crt
```

---

## 4. 部署流程

### 4.1 自动化部署

#### 使用Makefile (推荐)
```bash
# 查看可用命令
make help

# 安装依赖
make install

# 配置环境
make config

# 获取SSL证书
make ssl

# 执行部署
make deploy

# 验证部署
make test

# 查看状态
make status
```

#### 详细部署步骤
```bash
# 1. 克隆项目
git clone https://github.com/your-org/x402-payment-system.git
cd x402-payment-system

# 2. 安装依赖
make install

# 3. 配置环境变量
cp .env.example .env.production
vim .env.production  # 编辑配置

# 4. 构建镜像
docker-compose build

# 5. 启动服务
docker-compose up -d

# 6. 验证服务
make test

# 7. 查看日志
docker-compose logs -f
```

### 4.2 手动部署

#### 步骤1: 准备环境
```bash
# 创建项目目录
sudo mkdir -p /opt/x402-payment-system
cd /opt/x402-payment-system

# 创建必要目录
sudo mkdir -p {data,logs,backups,ssl}

# 设置权限
sudo chown -R $USER:$USER /opt/x402-payment-system
```

#### 步骤2: 配置文件
```bash
# 复制配置文件
cp deployment/docker/docker-compose.yml .
cp deployment/config/.env.production .

# 编辑配置
vim .env.production
```

#### 步骤3: 启动服务
```bash
# 启动基础服务
docker-compose up -d redis postgres

# 等待数据库就绪
sleep 30

# 启动应用服务
docker-compose up -d

# 启动监控服务
docker-compose up -d prometheus grafana
```

#### 步骤4: 验证部署
```bash
# 检查服务状态
docker-compose ps

# 检查端口监听
netstat -tlnp | grep -E ':(80|443|3000|5432|6379|9090|3000)'

# 检查日志
docker-compose logs --tail=50
```

### 4.3 部署验证

#### 健康检查脚本
```bash
#!/bin/bash
# health-check.sh

echo "=== X402 Payment System Health Check ==="

# 检查端口
check_port() {
    local port=$1
    local service=$2
    if netstat -tlnp | grep -q ":$port "; then
        echo "✅ $service (port $port) is running"
        return 0
    else
        echo "❌ $service (port $port) is not running"
        return 1
    fi
}

# 检查服务
check_port 80 "Nginx"
check_port 443 "Nginx SSL"
check_port 3000 "Frontend"
check_port 8000 "Backend"
check_port 5432 "PostgreSQL"
check_port 6379 "Redis"
check_port 9090 "Prometheus"
check_port 3001 "Grafana"

# 检查HTTP响应
check_http() {
    local url=$1
    local service=$2
    local status=$(curl -s -o /dev/null -w "%{http_code}" $url)
    if [ "$status" = "200" ]; then
        echo "✅ $service HTTP check passed"
    else
        echo "❌ $service HTTP check failed (status: $status)"
    fi
}

check_http "http://localhost" "Frontend"
check_http "http://localhost:8000/health" "Backend API"

# 检查数据库连接
check_db() {
    docker-compose exec -T postgres pg_isready -U x402_user
    if [ $? -eq 0 ]; then
        echo "✅ PostgreSQL connection OK"
    else
        echo "❌ PostgreSQL connection failed"
    fi
}

check_db

# 检查Redis连接
check_redis() {
    docker-compose exec -T redis redis-cli ping | grep -q PONG
    if [ $? -eq 0 ]; then
        echo "✅ Redis connection OK"
    else
        echo "❌ Redis connection failed"
    fi
}

check_redis

echo "=== Health Check Complete ==="
```

#### 运行验证
```bash
chmod +x health-check.sh
./health-check.sh
```

### 4.4 部署后配置

#### 数据库初始化
```bash
# 运行迁移
docker-compose exec backend npm run migrate

# 初始化数据
docker-compose exec backend npm run seed

# 创建管理员用户
docker-compose exec backend npm run create-admin
```

#### 监控配置
```bash
# 配置Grafana数据源
curl -X POST http://admin:admin@localhost:3001/api/datasources \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Prometheus",
    "type": "prometheus",
    "url": "http://prometheus:9090",
    "access": "proxy"
  }'

# 导入仪表板
curl -X POST http://admin:admin@localhost:3001/api/dashboards/db \
  -H 'Content-Type: application/json' \
  -d @deployment/monitoring/grafana/dashboard.json
```

---

## 5. 配置管理

### 5.1 应用配置

#### 核心配置结构
```json
{
  "app": {
    "name": "X402 Payment System",
    "version": "1.0.0",
    "port": 3000,
    "environment": "production",
    "debug": false
  },
  "database": {
    "host": "postgres",
    "port": 5432,
    "name": "x402_db",
    "user": "x402_user",
    "password": "${DB_PASSWORD}",
    "ssl": true,
    "pool": {
      "min": 5,
      "max": 20,
      "idle": 10000
    }
  },
  "redis": {
    "host": "redis",
    "port": 6379,
    "password": "${REDIS_PASSWORD}",
    "db": 0,
    "ttl": 3600
  },
  "blockchain": {
    "networks": {
      "ethereum": {
        "rpc": "${ETHEREUM_RPC_URL}",
        "chainId": 1,
        "contracts": {
          "payment": "0x..."
        }
      },
      "polygon": {
        "rpc": "${POLYGON_RPC_URL}",
        "chainId": 137,
        "contracts": {
          "payment": "0x..."
        }
      }
    }
  },
  "security": {
    "jwt": {
      "secret": "${JWT_SECRET}",
      "expiresIn": "24h",
      "refreshExpiresIn": "7d"
    },
    "encryption": {
      "key": "${ENCRYPTION_KEY}",
      "algorithm": "aes-256-gcm"
    },
    "cors": {
      "origin": ["https://yourdomain.com"],
      "credentials": true
    }
  },
  "monitoring": {
    "enabled": true,
    "metrics": {
      "port": 9090
    },
    "logging": {
      "level": "info",
      "format": "json"
    }
  }
}
```

### 5.2 环境变量管理

#### 开发环境 (.env.development)
```bash
NODE_ENV=development
DEBUG=true
LOG_LEVEL=debug

# 宽松的安全设置
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:3000

# 使用测试数据库
DATABASE_URL=postgresql://x402_dev:dev_password@localhost:5432/x402_dev

# 测试区块链网络
ETHEREUM_RPC_URL=https://sepolia.infura.io/v3/your_project_id
POLYGON_RPC_URL=https://rpc-mumbai.maticvigil.com
```

#### 生产环境 (.env.production)
```bash
NODE_ENV=production
DEBUG=false
LOG_LEVEL=info

# 严格的安全设置
JWT_EXPIRES_IN=24h
CORS_ORIGIN=https://yourdomain.com

# 生产数据库
DATABASE_URL=postgresql://x402_prod:secure_password@prod-db:5432/x402_prod

# 主网区块链
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/your_project_id
POLYGON_RPC_URL=https://polygon-rpc.com
BSC_RPC_URL=https://bsc-dataseed.binance.org
```

### 5.3 配置文件版本控制

#### 配置模板
```yaml
# config/template.yml
app:
  name: ${APP_NAME:-X402 Payment System}
  version: ${APP_VERSION:-1.0.0}
  port: ${APP_PORT:-3000}

database:
  host: ${DB_HOST:-localhost}
  port: ${DB_PORT:-5432}
  name: ${DB_NAME:-x402_db}
  user: ${DB_USER:-x402_user}
  password: ${DB_PASSWORD}
  ssl: ${DB_SSL:-true}

redis:
  host: ${REDIS_HOST:-localhost}
  port: ${REDIS_PORT:-6379}
  password: ${REDIS_PASSWORD}
  db: ${REDIS_DB:-0}
```

#### 配置验证脚本
```bash
#!/bin/bash
# validate-config.sh

validate_env() {
    local required_vars=(
        "DB_PASSWORD"
        "REDIS_PASSWORD"
        "JWT_SECRET"
        "ENCRYPTION_KEY"
        "SUPABASE_URL"
        "SUPABASE_ANON_KEY"
    )
    
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            echo "❌ Required environment variable $var is not set"
            exit 1
        else
            echo "✅ $var is set"
        fi
    done
}

validate_config() {
    # 检查配置文件语法
    if command -v yq >/dev/null 2>&1; then
        yq eval '.' config/app.yml >/dev/null
        if [ $? -eq 0 ]; then
            echo "✅ Configuration file is valid"
        else
            echo "❌ Configuration file has syntax errors"
            exit 1
        fi
    else
        echo "⚠️  yq not installed, skipping config validation"
    fi
}

# 运行验证
validate_env
validate_config

echo "=== Configuration Validation Complete ==="
```

### 5.4 动态配置更新

#### 配置热重载
```typescript
// config/config-manager.ts
import fs from 'fs';
import path from 'path';

class ConfigManager {
  private config: any = {};
  private watchFiles: string[] = [];

  constructor() {
    this.loadConfig();
    this.watchConfigFiles();
  }

  private loadConfig() {
    const configPath = path.join(process.cwd(), 'config', 'app.yml');
    this.config = YAML.load(fs.readFileSync(configPath, 'utf8'));
  }

  private watchConfigFiles() {
    const configDir = path.join(process.cwd(), 'config');
    
    fs.watch(configDir, (eventType, filename) => {
      if (filename && filename.endsWith('.yml')) {
        console.log(`Config file ${filename} changed, reloading...`);
        this.loadConfig();
        this.emit('configChanged', this.config);
      }
    });
  }

  public getConfig() {
    return this.config;
  }

  public updateConfig(updates: any) {
    this.config = { ...this.config, ...updates };
    this.emit('configChanged', this.config);
  }
}

export default new ConfigManager();
```

---

## 6. 监控运维

### 6.1 监控架构

```
┌─────────────────────────────────────────────────────────────┐
│                      监控数据采集层                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │ Prometheus  │  │   Node      │  │  Custom     │          │
│  │   (Metrics) │  │  Exporter   │  │  Exporter   │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      数据存储层                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │ Prometheus  │  │   Loki      │  │  PostgreSQL │          │
│  │   TSDB      │  │   (Logs)    │  │ (Metrics)   │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│                      可视化展示层                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │  Grafana    │  │ AlertManager│  │   Kibana    │          │
│  │ (Dashboards)│  │  (Alerts)   │  │  (Logs)     │          │
│  └─────────────┘  └─────────────┘  └─────────────┘          │
└─────────────────────────────────────────────────────────────┘
```

### 6.2 监控指标

#### 系统指标
```yaml
# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - "alert_rules.yml"

scrape_configs:
  - job_name: 'node-exporter'
    static_configs:
      - targets: ['node-exporter:9100']
    scrape_interval: 5s

  - job_name: 'redis-exporter'
    static_configs:
      - targets: ['redis-exporter:9121']

  - job_name: 'postgres-exporter'
    static_configs:
      - targets: ['postgres-exporter:9187']

  - job_name: 'x402-backend'
    static_configs:
      - targets: ['backend:8000']
    metrics_path: '/metrics'
```

#### 应用指标
```typescript
// 关键业务指标
const businessMetrics = {
  // 支付相关
  payment_requests_total: new Counter({
    name: 'payment_requests_total',
    help: 'Total number of payment requests',
    labelNames: ['status', 'network']
  }),
  
  payment_duration: new Histogram({
    name: 'payment_duration_seconds',
    help: 'Payment processing duration',
    labelNames: ['network'],
    buckets: [0.1, 0.5, 1, 2, 5, 10]
  }),
  
  active_users: new Gauge({
    name: 'active_users',
    help: 'Number of active users'
  }),
  
  transactions_total: new Counter({
    name: 'transactions_total',
    help: 'Total number of transactions',
    labelNames: ['status', 'network']
  }),
  
  // 系统指标
  http_requests_total: new Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code']
  }),
  
  http_request_duration: new Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request duration',
    labelNames: ['method', 'route'],
    buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
  })
};
```

### 6.3 告警规则

#### 告警配置文件
```yaml
# alert_rules.yml
groups:
  - name: x402-alerts
    rules:
      # 高优先级告警
      - alert: HighErrorRate
        expr: rate(http_requests_total{status_code=~"5.."}[5m]) > 0.1
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Error rate is {{ $value }} errors per second"

      - alert: HighResponseTime
        expr: histogram_quantile(0.95, http_request_duration_seconds_bucket) > 2
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High response time"
          description: "95th percentile response time is {{ $value }}s"

      - alert: DatabaseDown
        expr: up{job="postgres-exporter"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Database is down"
          description: "PostgreSQL database is not responding"

      - alert: RedisDown
        expr: up{job="redis-exporter"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Redis is down"
          description: "Redis cache server is not responding"

      - alert: HighMemoryUsage
        expr: (node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes) / node_memory_MemTotal_bytes > 0.9
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High memory usage"
          description: "Memory usage is above 90%"

      - alert: DiskSpaceLow
        expr: (node_filesystem_avail_bytes / node_filesystem_size_bytes) < 0.1
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Disk space is low"
          description: "Disk space is below 10%"

      # 业务告警
      - alert: PaymentFailureRate
        expr: rate(payment_requests_total{status="failed"}[5m]) > 0.05
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "High payment failure rate"
          description: "Payment failure rate is {{ $value }}"

      - alert: NoActiveUsers
        expr: active_users < 1
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "No active users"
          description: "No active users detected in the last 10 minutes"
```

### 6.4 Grafana仪表板

#### 主要仪表板配置
```json
{
  "dashboard": {
    "title": "X402 Payment System Overview",
    "tags": ["x402", "payment", "monitoring"],
    "timezone": "browser",
    "panels": [
      {
        "title": "System Overview",
        "type": "stat",
        "targets": [
          {
            "expr": "up{job=\"x402-backend\"}",
            "legendFormat": "Backend Status"
          },
          {
            "expr": "active_users",
            "legendFormat": "Active Users"
          }
        ],
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 0}
      },
      {
        "title": "Request Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(http_requests_total[5m])",
            "legendFormat": "{{method}} {{route}}"
          }
        ],
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 0}
      },
      {
        "title": "Response Time",
        "type": "graph",
        "targets": [
          {
            "expr": "histogram_quantile(0.50, http_request_duration_seconds_bucket)",
            "legendFormat": "50th percentile"
          },
          {
            "expr": "histogram_quantile(0.95, http_request_duration_seconds_bucket)",
            "legendFormat": "95th percentile"
          },
          {
            "expr": "histogram_quantile(0.99, http_request_duration_seconds_bucket)",
            "legendFormat": "99th percentile"
          }
        ],
        "gridPos": {"h": 8, "w": 12, "x": 0, "y": 8}
      },
      {
        "title": "Error Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(http_requests_total{status_code=~\"4..|5..\"}[5m]) / rate(http_requests_total[5m])",
            "legendFormat": "Error Rate"
          }
        ],
        "gridPos": {"h": 8, "w": 12, "x": 12, "y": 8}
      },
      {
        "title": "Payment Statistics",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(payment_requests_total[5m])",
            "legendFormat": "Payment Rate ({{network}})"
          }
        ],
        "gridPos": {"h": 8, "w": 24, "x": 0, "y": 16}
      }
    ]
  }
}
```

### 6.5 日志管理

#### Loki配置
```yaml
# loki-config.yml
auth_enabled: false

server:
  http_listen_port: 3100
  grpc_listen_port: 9096

common:
  path_prefix: /loki
  storage:
    filesystem:
      chunks_directory: /loki/chunks
      rules_directory: /loki/rules
  replication_factor: 1
  ring:
    instance_addr: 127.0.0.1
    kvstore:
      store: inmemory

query_range:
  results_cache:
    cache:
      embedded_cache:
        enabled: true
        max_size_mb: 100

schema_config:
  configs:
    - from: 2020-10-24
      store: boltdb-shipper
      object_store: filesystem
      schema: v11
      index:
        prefix: index_
        period: 24h

ruler:
  alertmanager_url: http://alertmanager:9093

# By default, Loki will send anonymous, but uniquely-identifiable usage and configuration
# analytics to Grafana Labs. These statistics are sent to https://stats.grafana.org/
#
# Statistics help us better understand how Loki is used, and they show us performance
# levels for most users. This helps us prioritize features and documentation.
# For more information on what's sent, look at
# https://github.com/grafana/loki/blob/main/pkg/usagestats/stats.go
# Refer to the buildReport method to see what goes into a report.
#
# If you would like to disable reporting, uncomment the following lines:
analytics:
  reporting_enabled: false
```

#### 日志收集配置
```yaml
# promtail-config.yml
server:
  http_listen_port: 9080
  grpc_listen_port: 0

positions:
  filename: /tmp/positions.yaml

clients:
  - url: http://loki:3100/loki/api/v1/push

scrape_configs:
  # Docker容器日志
  - job_name: containers
    static_configs:
      - targets:
          - localhost
        labels:
          job: containerlogs
          __path__: /var/lib/docker/containers/*/*log

    pipeline_stages:
      - json:
          expressions:
            output: log
            stream: stream
      - json:
          expressions:
            tag:
      - regex:
          expression: (?P<container_name>(?:[^|]*))
          source: tag
      - timestamp:
          source: time
          format: RFC3339Nano
      - labels:
          stream:
          container_name:
      - output:
          source: output

  # 应用日志
  - job_name: application
    static_configs:
      - targets:
          - localhost
        labels:
          job: application
          __path__: /opt/x402-payment-system/logs/*.log

    pipeline_stages:
      - json:
          expressions:
            level:
            message:
            timestamp:
            service:
      - timestamp:
          source: timestamp
          format: RFC3339
      - labels:
          level:
          service:
      - output:
          source: message
```

### 6.6 监控运维脚本

#### 系统健康检查
```bash
#!/bin/bash
# monitor.sh

LOG_FILE="/var/log/x402-monitor.log"
ALERT_EMAIL="ops@x402.com"

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a $LOG_FILE
}

check_service() {
    local service=$1
    local port=$2
    
    if netstat -tlnp | grep -q ":$port "; then
        log_message "✅ $service is running on port $port"
        return 0
    else
        log_message "❌ $service is not running on port $port"
        return 1
    fi
}

check_disk_space() {
    local usage=$(df / | awk 'NR==2 {print $5}' | sed 's/%//')
    if [ $usage -gt 90 ]; then
        log_message "❌ Disk space is at ${usage}%"
        return 1
    else
        log_message "✅ Disk space usage is ${usage}%"
        return 0
    fi
}

check_memory() {
    local usage=$(free | grep Mem | awk '{printf("%.0f", $3/$2 * 100.0)}')
    if [ $usage -gt 90 ]; then
        log_message "❌ Memory usage is at ${usage}%"
        return 1
    else
        log_message "✅ Memory usage is ${usage}%"
        return 0
    fi
}

check_database() {
    docker-compose exec -T postgres pg_isready -U x402_user >/dev/null 2>&1
    if [ $? -eq 0 ]; then
        log_message "✅ Database connection is healthy"
        return 0
    else
        log_message "❌ Database connection failed"
        return 1
    fi
}

check_redis() {
    docker-compose exec -T redis redis-cli ping | grep -q PONG
    if [ $? -eq 0 ]; then
        log_message "✅ Redis connection is healthy"
        return 0
    else
        log_message "❌ Redis connection failed"
        return 1
    fi
}

check_website() {
    local status=$(curl -s -o /dev/null -w "%{http_code}" http://localhost)
    if [ "$status" = "200" ]; then
        log_message "✅ Website is responding with status $status"
        return 0
    else
        log_message "❌ Website returned status $status"
        return 1
    fi
}

# 运行所有检查
log_message "=== Starting X402 System Health Check ==="

services_ok=true

check_service "Nginx" "80" || services_ok=false
check_service "Nginx SSL" "443" || services_ok=false
check_service "Frontend" "3000" || services_ok=false
check_service "Backend" "8000" || services_ok=false

check_disk_space || services_ok=false
check_memory || services_ok=false
check_database || services_ok=false
check_redis || services_ok=false
check_website || services_ok=false

if [ "$services_ok" = true ]; then
    log_message "=== All checks passed ✅ ==="
    exit 0
else
    log_message "=== Some checks failed ❌ ==="
    # 发送告警邮件
    echo "X402系统健康检查发现问题，请查看日志: $LOG_FILE" | mail -s "X402系统告警" $ALERT_EMAIL
    exit 1
fi
```

---

## 7. 备份恢复

### 7.1 备份策略

#### 备份类型
- **全量备份**: 每日执行，保留30天
- **增量备份**: 每6小时执行，保留7天
- **事务日志备份**: 实时备份，保留24小时
- **配置文件备份**: 每次变更后立即备份

#### 备份频率
```bash
# 备份计划 (crontab)
# 每天凌晨2点执行全量备份
0 2 * * * /opt/x402-payment-system/scripts/backup-db.sh full

# 每6小时执行增量备份
0 */6 * * * /opt/x402-payment-system/scripts/backup-db.sh incremental

# 每小时执行事务日志备份
0 * * * * /opt/x402-payment-system/scripts/backup-transaction-logs.sh

# 每周日清理旧备份
0 3 * * 0 /opt/x402-payment-system/scripts/cleanup-old-backups.sh
```

### 7.2 数据库备份

#### 自动备份脚本
```bash
#!/bin/bash
# backup-db.sh

BACKUP_DIR="/opt/x402-payment-system/backups"
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_TYPE=${1:-full}  # full, incremental

# 创建备份目录
mkdir -p $BACKUP_DIR/$DATE

# 数据库连接信息
DB_HOST="localhost"
DB_PORT="5432"
DB_NAME="x402_db"
DB_USER="x402_user"
DB_PASSWORD="your_db_password"

# S3配置
S3_BUCKET="x402-backups"
AWS_REGION="us-west-2"

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

log_message "Starting $BACKUP_TYPE backup..."

case $BACKUP_TYPE in
    "full")
        # 全量备份
        log_message "Creating full database backup..."
        pg_dump -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME \
            --verbose --clean --no-owner --no-privileges \
            --format=custom --compress=9 \
            --file=$BACKUP_DIR/$DATE/full_backup.dump
        
        if [ $? -eq 0 ]; then
            log_message "Full backup completed successfully"
        else
            log_message "Full backup failed"
            exit 1
        fi
        ;;
        
    "incremental")
        # 增量备份 (基于WAL)
        log_message "Creating incremental backup..."
        pg_basebackup -h $DB_HOST -p $DB_PORT -U $DB_USER -D $BACKUP_DIR/$DATE/incremental \
            --format=tar --gzip --progress --verbose
        
        if [ $? -eq 0 ]; then
            log_message "Incremental backup completed successfully"
        else
            log_message "Incremental backup failed"
            exit 1
        fi
        ;;
esac

# 上传到S3
log_message "Uploading backup to S3..."
aws s3 cp $BACKUP_DIR/$DATE s3://$S3_BUCKET/backups/$DATE/ --recursive --region $AWS_REGION

if [ $? -eq 0 ]; then
    log_message "Backup uploaded to S3 successfully"
else
    log_message "Failed to upload backup to S3"
    exit 1
fi

# 清理本地备份文件 (保留最近7天)
find $BACKUP_DIR -type d -mtime +7 -exec rm -rf {} +

log_message "Backup process completed"
```

#### 配置文件备份
```bash
#!/bin/bash
# backup-config.sh

BACKUP_DIR="/opt/x402-payment-system/backups/config"
DATE=$(date +%Y%m%d_%H%M%S)

# 创建备份目录
mkdir -p $BACKUP_DIR/$DATE

# 备份配置文件
cp -r /opt/x402-payment-system/.env* $BACKUP_DIR/$DATE/
cp -r /opt/x402-payment-system/config $BACKUP_DIR/$DATE/
cp -r /opt/x402-payment-system/docker-compose.yml $BACKUP_DIR/$DATE/

# 加密敏感配置
tar -czf $BACKUP_DIR/$DATE/config_backup.tar.gz $BACKUP_DIR/$DATE/.env* $BACKUP_DIR/$DATE/config
gpg --cipher-algo AES256 --compress-algo 1 --s2k-mode 3 \
    --s2k-digest-algo SHA512 --s2k-count 65536 --force-mdc \
    --quiet --no-greeting -c $BACKUP_DIR/$DATE/config_backup.tar.gz

# 清理明文文件
rm -rf $BACKUP_DIR/$DATE/.env* $BACKUP_DIR/$DATE/config

log_message "Configuration backup completed: $BACKUP_DIR/$DATE"
```

### 7.3 恢复流程

#### 数据库恢复脚本
```bash
#!/bin/bash
# restore-db.sh

BACKUP_FILE=$1
TARGET_DB="x402_restore_$(date +%Y%m%d_%H%M%S)"

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: $0 <backup_file>"
    exit 1
fi

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

log_message "Starting database restore from $BACKUP_FILE"

# 创建新数据库
createdb -h localhost -U postgres $TARGET_DB

# 恢复数据
pg_restore -h localhost -U postgres -d $TARGET_DB --verbose --clean --no-owner $BACKUP_FILE

if [ $? -eq 0 ]; then
    log_message "Database restore completed successfully to $TARGET_DB"
else
    log_message "Database restore failed"
    exit 1
fi

# 验证恢复
log_message "Verifying restored database..."
psql -h localhost -U postgres -d $TARGET_DB -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';"

log_message "Restore process completed"
```

#### 完整系统恢复
```bash
#!/bin/bash
# full-restore.sh

BACKUP_DATE=$1

if [ -z "$BACKUP_DATE" ]; then
    echo "Usage: $0 <backup_date>"
    echo "Available backups:"
    ls -la /opt/x402-payment-system/backups/
    exit 1
fi

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

log_message "Starting full system restore from $BACKUP_DATE"

# 停止服务
docker-compose down

# 恢复配置文件
log_message "Restoring configuration files..."
BACKUP_DIR="/opt/x402-payment-system/backups/config/$BACKUP_DATE"
if [ -d "$BACKUP_DIR" ]; then
    # 解密配置文件
    gpg --quiet --decrypt $BACKUP_DIR/config_backup.tar.gz.gpg | tar -xzf -
    
    # 恢复配置
    cp .env* /opt/x402-payment-system/
    cp -r config /opt/x402-payment-system/
    cp docker-compose.yml /opt/x402-payment-system/
else
    log_message "Configuration backup not found"
fi

# 恢复数据库
log_message "Restoring database..."
DB_BACKUP="/opt/x402-payment-system/backups/$BACKUP_DATE/full_backup.dump"
if [ -f "$DB_BACKUP" ]; then
    # 删除现有数据库
    docker-compose exec -T postgres dropdb -U postgres x402_db --if-exists
    
    # 创建新数据库
    docker-compose exec -T postgres createdb -U postgres x402_db
    
    # 恢复数据
    docker-compose exec -T postgres pg_restore -U postgres -d x402_db $DB_BACKUP
else
    log_message "Database backup not found"
fi

# 重启服务
log_message "Starting services..."
docker-compose up -d

# 验证恢复
log_message "Verifying restore..."
sleep 30
./health-check.sh

log_message "Full system restore completed"
```

### 7.4 灾难恢复计划

#### RTO/RPO目标
- **RTO (恢复时间目标)**: < 15分钟
- **RPO (恢复点目标)**: < 1小时
- **可用性目标**: 99.9%

#### 灾难恢复流程
```bash
#!/bin/bash
# disaster-recovery.sh

# 1. 评估灾难影响
# 2. 激活备用系统
# 3. 恢复数据
# 4. 验证系统功能
# 5. 切换流量
# 6. 通知相关人员

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [DISASTER RECOVERY] $1"
}

assess_impact() {
    log_message "Assessing disaster impact..."
    
    # 检查主系统状态
    if curl -f http://localhost >/dev/null 2>&1; then
        log_message "Main system is still operational"
        return 1
    else
        log_message "Main system is down - activating disaster recovery"
        return 0
    fi
}

activate_standby() {
    log_message "Activating standby system..."
    
    # 切换DNS到备用系统
    # 更新负载均衡器配置
    # 激活备用数据库
    
    log_message "Standby system activated"
}

recover_data() {
    log_message "Recovering data from backup..."
    
    # 获取最新备份
    LATEST_BACKUP=$(ls -t /opt/x402-payment-system/backups/ | head -1)
    
    # 恢复数据库
    ./restore-db.sh /opt/x402-payment-system/backups/$LATEST_BACKUP/full_backup.dump
    
    # 恢复配置文件
    ./restore-config.sh $LATEST_BACKUP
    
    log_message "Data recovery completed"
}

verify_system() {
    log_message "Verifying system functionality..."
    
    # 运行健康检查
    ./health-check.sh
    
    # 运行功能测试
    ./run-tests.sh
    
    log_message "System verification completed"
}

# 主恢复流程
if assess_impact; then
    activate_standby
    recover_data
    verify_system
    log_message "Disaster recovery completed successfully"
else
    log_message "No disaster recovery needed"
fi
```

---

## 8. 故障排除

### 8.1 常见问题诊断

#### 服务无法启动
```bash
#!/bin/bash
# troubleshoot-startup.sh

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

check_docker() {
    log_message "Checking Docker status..."
    docker info >/dev/null 2>&1
    if [ $? -eq 0 ]; then
        log_message "✅ Docker is running"
    else
        log_message "❌ Docker is not running"
        log_message "Starting Docker..."
        sudo systemctl start docker
    fi
}

check_ports() {
    log_message "Checking port conflicts..."
    for port in 80 443 3000 8000 5432 6379 9090 3001; do
        if netstat -tlnp | grep -q ":$port "; then
            log_message "⚠️  Port $port is already in use"
            netstat -tlnp | grep ":$port "
        else
            log_message "✅ Port $port is available"
        fi
    done
}

check_disk_space() {
    log_message "Checking disk space..."
    df -h | awk 'NR==2 {if ($5 > 90) print "❌ Disk usage: " $5; else print "✅ Disk usage: " $5}'
}

check_memory() {
    log_message "Checking memory usage..."
    free -h | awk 'NR==2 {if (($3/$2) > 0.9) print "❌ Memory usage: " int($3/$2*100) "%"; else print "✅ Memory usage: " int($3/$2*100) "%"}'
}

check_permissions() {
    log_message "Checking file permissions..."
    if [ -w "/opt/x402-payment-system" ]; then
        log_message "✅ Write permissions OK"
    else
        log_message "❌ No write permissions"
        sudo chown -R $USER:$USER /opt/x402-payment-system
    fi
}

check_environment() {
    log_message "Checking environment variables..."
    required_vars=("DB_PASSWORD" "REDIS_PASSWORD" "JWT_SECRET")
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            log_message "❌ Environment variable $var is not set"
        else
            log_message "✅ $var is set"
        fi
    done
}

# 运行所有检查
check_docker
check_ports
check_disk_space
check_memory
check_permissions
check_environment

log_message "Startup troubleshooting completed"
```

#### 数据库连接问题
```bash
#!/bin/bash
# troubleshoot-database.sh

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [DB TROUBLESHOOT] $1"
}

check_postgres_container() {
    log_message "Checking PostgreSQL container..."
    docker-compose ps postgres
    if docker-compose ps postgres | grep -q "Up"; then
        log_message "✅ PostgreSQL container is running"
    else
        log_message "❌ PostgreSQL container is not running"
        log_message "Starting PostgreSQL container..."
        docker-compose up -d postgres
    fi
}

check_database_connectivity() {
    log_message "Testing database connectivity..."
    docker-compose exec -T postgres pg_isready -U x402_user
    if [ $? -eq 0 ]; then
        log_message "✅ Database connection successful"
    else
        log_message "❌ Database connection failed"
        
        # 检查数据库状态
        docker-compose logs postgres --tail=20
        
        # 重启数据库服务
        log_message "Restarting PostgreSQL service..."
        docker-compose restart postgres
        
        # 等待服务启动
        sleep 10
        
        # 重新测试
        docker-compose exec -T postgres pg_isready -U x402_user
        if [ $? -eq 0 ]; then
            log_message "✅ Database connection restored"
        else
            log_message "❌ Database connection still failing"
        fi
    fi
}

check_database_size() {
    log_message "Checking database size..."
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "
        SELECT pg_size_pretty(pg_database_size('x402_db'));"
}

check_active_connections() {
    log_message "Checking active connections..."
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "
        SELECT count(*) as active_connections 
        FROM pg_stat_activity 
        WHERE state = 'active';"
}

check_slow_queries() {
    log_message "Checking for slow queries..."
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "
        SELECT query, mean_time, calls 
        FROM pg_stat_statements 
        ORDER BY mean_time DESC 
        LIMIT 10;"
}

# 运行数据库诊断
check_postgres_container
check_database_connectivity
check_database_size
check_active_connections
check_slow_queries

log_message "Database troubleshooting completed"
```

#### 性能问题诊断
```bash
#!/bin/bash
# troubleshoot-performance.sh

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [PERF TROUBLESHOOT] $1"
}

check_cpu_usage() {
    log_message "Checking CPU usage..."
    top -bn1 | grep "Cpu(s)" | awk '{print "CPU Usage: " $2 " user, " $4 " system"}'
    
    # 检查高CPU进程
    log_message "Top CPU consuming processes:"
    ps aux --sort=-%cpu | head -10
}

check_memory_usage() {
    log_message "Checking memory usage..."
    free -h
    
    # 检查内存泄漏
    log_message "Memory consuming processes:"
    ps aux --sort=-%mem | head -10
}

check_disk_io() {
    log_message "Checking disk I/O..."
    iostat -x 1 5 | tail -20
}

check_network_io() {
    log_message "Checking network I/O..."
    netstat -i
    ss -tuln | head -20
}

check_container_resources() {
    log_message "Checking container resource usage..."
    docker stats --no-stream
}

check_database_performance() {
    log_message "Checking database performance..."
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "
        SELECT 
            schemaname,
            tablename,
            n_tup_ins as inserts,
            n_tup_upd as updates,
            n_tup_del as deletes,
            n_live_tup as live_tuples,
            n_dead_tup as dead_tuples
        FROM pg_stat_user_tables 
        ORDER BY n_live_tup DESC 
        LIMIT 10;"
}

check_cache_hit_ratio() {
    log_message "Checking cache hit ratio..."
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "
        SELECT 
            sum(heap_blks_hit) / (sum(heap_blks_hit) + sum(heap_blks_read)) * 100 as cache_hit_ratio
        FROM pg_statio_user_tables;"
}

# 运行性能诊断
check_cpu_usage
check_memory_usage
check_disk_io
check_network_io
check_container_resources
check_database_performance
check_cache_hit_ratio

log_message "Performance troubleshooting completed"
```

### 8.2 日志分析

#### 日志聚合脚本
```bash
#!/bin/bash
# analyze-logs.sh

LOG_DIR="/opt/x402-payment-system/logs"
OUTPUT_FILE="/tmp/log-analysis-$(date +%Y%m%d_%H%M%S).txt"

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

analyze_error_logs() {
    log_message "Analyzing error logs..."
    
    # 查找错误
    grep -r "ERROR" $LOG_DIR | tail -50 > $OUTPUT_FILE
    
    # 查找异常
    grep -r "Exception" $LOG_DIR | tail -20 >> $OUTPUT_FILE
    
    # 查找警告
    grep -r "WARN" $LOG_DIR | tail -30 >> $OUTPUT_FILE
}

analyze_performance_logs() {
    log_message "Analyzing performance logs..."
    
    # 查找慢查询
    grep -r "slow query" $LOG_DIR | tail -20 >> $OUTPUT_FILE
    
    # 查找超时
    grep -r "timeout" $LOG_DIR | tail -20 >> $OUTPUT_FILE
}

analyze_access_logs() {
    log_message "Analyzing access logs..."
    
    # 统计HTTP状态码
    grep -r "HTTP" $LOG_DIR | awk '{print $9}' | sort | uniq -c | sort -nr >> $OUTPUT_FILE
    
    # 查找4xx错误
    grep -r " 4[0-9][0-9] " $LOG_DIR | tail -20 >> $OUTPUT_FILE
    
    # 查找5xx错误
    grep -r " 5[0-9][0-9] " $LOG_DIR | tail -20 >> $OUTPUT_FILE
}

generate_summary() {
    log_message "Generating log summary..."
    
    echo "=== LOG ANALYSIS SUMMARY ===" >> $OUTPUT_FILE
    echo "Analysis Date: $(date)" >> $OUTPUT_FILE
    echo "Log Directory: $LOG_DIR" >> $OUTPUT_FILE
    echo "" >> $OUTPUT_FILE
    
    # 统计错误数量
    error_count=$(grep -r "ERROR" $LOG_DIR | wc -l)
    echo "Total Errors: $error_count" >> $OUTPUT_FILE
    
    # 统计警告数量
    warn_count=$(grep -r "WARN" $LOG_DIR | wc -l)
    echo "Total Warnings: $warn_count" >> $OUTPUT_FILE
    
    # 统计异常数量
    exception_count=$(grep -r "Exception" $LOG_DIR | wc -l)
    echo "Total Exceptions: $exception_count" >> $OUTPUT_FILE
    
    echo "" >> $OUTPUT_FILE
    echo "=== END OF ANALYSIS ===" >> $OUTPUT_FILE
}

# 运行日志分析
analyze_error_logs
analyze_performance_logs
analyze_access_logs
generate_summary

log_message "Log analysis completed. Results saved to: $OUTPUT_FILE"
cat $OUTPUT_FILE
```

### 8.3 自动修复脚本

#### 服务重启脚本
```bash
#!/bin/bash
# auto-repair.sh

SERVICE=$1
MAX_RETRIES=3

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [AUTO REPAIR] $1"
}

restart_service() {
    local service=$1
    local retry_count=0
    
    log_message "Attempting to restart $service..."
    
    while [ $retry_count -lt $MAX_RETRIES ]; do
        case $service in
            "postgres")
                docker-compose restart postgres
                ;;
            "redis")
                docker-compose restart redis
                ;;
            "backend")
                docker-compose restart backend
                ;;
            "frontend")
                docker-compose restart frontend
                ;;
            "nginx")
                docker-compose restart nginx
                ;;
            "all")
                docker-compose restart
                ;;
            *)
                log_message "Unknown service: $service"
                return 1
                ;;
        esac
        
        # 等待服务启动
        sleep 10
        
        # 检查服务状态
        if docker-compose ps $service | grep -q "Up"; then
            log_message "✅ $service restarted successfully"
            return 0
        else
            retry_count=$((retry_count + 1))
            log_message "❌ Restart attempt $retry_count failed"
            sleep 5
        fi
    done
    
    log_message "❌ Failed to restart $service after $MAX_RETRIES attempts"
    return 1
}

cleanup_resources() {
    log_message "Cleaning up Docker resources..."
    
    # 清理未使用的容器
    docker container prune -f
    
    # 清理未使用的镜像
    docker image prune -f
    
    # 清理未使用的网络
    docker network prune -f
    
    log_message "✅ Resource cleanup completed"
}

optimize_database() {
    log_message "Optimizing database..."
    
    # 清理数据库统计信息
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "ANALYZE;"
    
    # 清理死元组
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "VACUUM;"
    
    log_message "✅ Database optimization completed"
}

clear_cache() {
    log_message "Clearing application cache..."
    
    # 清理Redis缓存
    docker-compose exec -T redis redis-cli FLUSHDB
    
    # 清理应用缓存目录
    rm -rf /tmp/x402-cache/*
    
    log_message "✅ Cache cleared"
}

# 主修复流程
if [ -z "$SERVICE" ]; then
    log_message "Usage: $0 <service_name|all>"
    exit 1
fi

case $SERVICE in
    "postgres"|"redis"|"backend"|"frontend"|"nginx")
        restart_service $SERVICE
        ;;
    "all")
        restart_service all
        cleanup_resources
        optimize_database
        clear_cache
        ;;
    *)
        log_message "Unknown service: $SERVICE"
        exit 1
        ;;
esac

log_message "Auto repair completed"
```

---

## 9. 性能优化

### 9.1 数据库优化

#### 索引优化
```sql
-- 创建复合索引
CREATE INDEX CONCURRENTLY idx_transactions_user_created 
ON transactions(user_id, created_at DESC);

CREATE INDEX CONCURRENTLY idx_payments_status_network 
ON payments(status, network) WHERE status = 'pending';

-- 部分索引
CREATE INDEX CONCURRENTLY idx_active_users 
ON users(last_login_at) WHERE status = 'active';

-- 表达式索引
CREATE INDEX CONCURRENTLY idx_users_email_lower 
ON users(LOWER(email));

-- 检查索引使用情况
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes 
ORDER BY idx_scan DESC;
```

#### 查询优化
```sql
-- 优化支付查询
EXPLAIN (ANALYZE, BUFFERS) 
SELECT u.email, p.amount, p.status, p.created_at
FROM users u
JOIN payments p ON u.id = p.user_id
WHERE p.created_at >= NOW() - INTERVAL '24 hours'
  AND p.status IN ('pending', 'completed')
ORDER BY p.created_at DESC
LIMIT 100;

-- 优化用户统计查询
WITH user_stats AS (
    SELECT 
        user_id,
        COUNT(*) as payment_count,
        SUM(amount) as total_amount,
        AVG(amount) as avg_amount
    FROM payments
    WHERE created_at >= DATE_TRUNC('month', NOW())
    GROUP BY user_id
)
SELECT 
    u.email,
    us.payment_count,
    us.total_amount,
    us.avg_amount
FROM users u
JOIN user_stats us ON u.id = us.user_id
WHERE us.payment_count > 5
ORDER BY us.total_amount DESC;
```

#### 连接池配置
```yaml
# postgresql.conf
# 连接池设置
max_connections = 200
shared_buffers = 4GB
effective_cache_size = 12GB
maintenance_work_mem = 1GB

# 性能调优
random_page_cost = 1.1
effective_io_concurrency = 200
work_mem = 16MB
min_wal_size = 1GB
max_wal_size = 4GB

# 检查点设置
checkpoint_completion_target = 0.9
wal_buffers = 16MB

# 统计信息
default_statistics_target = 100
```

### 9.2 Redis优化

#### 内存优化
```bash
# redis.conf
# 内存设置
maxmemory 2gb
maxmemory-policy allkeys-lru

# 持久化配置
save 900 1
save 300 10
save 60 10000

# AOF配置
appendonly yes
appendfsync everysec

# 客户端连接
maxclients 10000

# 慢查询日志
slowlog-log-slower-than 10000
slowlog-max-len 128
```

#### 缓存策略
```typescript
// cache-strategy.ts
class CacheManager {
  private redis: Redis;
  
  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
    });
  }
  
  // 多层缓存策略
  async get(key: string): Promise<any> {
    // L1: 内存缓存
    let value = this.memoryCache.get(key);
    if (value) return value;
    
    // L2: Redis缓存
    value = await this.redis.get(key);
    if (value) {
      this.memoryCache.set(key, value, 300); // 5分钟内存缓存
      return JSON.parse(value);
    }
    
    return null;
  }
  
  async set(key: string, value: any, ttl: number = 3600): Promise<void> {
    // 同时写入内存和Redis
    const serialized = JSON.stringify(value);
    this.memoryCache.set(key, serialized, Math.min(ttl, 300));
    await this.redis.setex(key, ttl, serialized);
  }
  
  // 缓存预热
  async warmupCache(): Promise<void> {
    const hotKeys = [
      'config:app_settings',
      'config:blockchain_networks',
      'stats:daily_summary',
      'stats:hourly_summary'
    ];
    
    for (const key of hotKeys) {
      const value = await this.loadFromDatabase(key);
      await this.set(key, value, 3600);
    }
  }
  
  // 缓存失效策略
  async invalidatePattern(pattern: string): Promise<void> {
    const keys = await this.redis.keys(pattern);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }
}
```

### 9.3 应用优化

#### 数据库连接池
```typescript
// db-pool.ts
import { Pool } from 'pg';

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.NODE_ENV === 'production',
  
  // 连接池配置
  min: 5,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
  
  // 健康检查
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

export default pool;

// 使用示例
export async function query(text: string, params?: any[]) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    
    // 记录慢查询
    if (duration > 1000) {
      console.warn('Slow query detected', { text, duration, params });
    }
    
    return res;
  } catch (error) {
    console.error('Database query error', error);
    throw error;
  }
}
```

#### HTTP优化
```typescript
// http-optimization.ts
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

// Gzip压缩
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  threshold: 1024,
}));

// 安全头
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// 速率限制
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: 100, // 限制每个IP 100个请求
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);

// 请求缓存
app.use((req, res, next) => {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, max-age=300'); // 5分钟缓存
  }
  next();
});
```

### 9.4 前端优化

#### 代码分割
```typescript
// router.tsx
import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

// 懒加载组件
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Payments = lazy(() => import('./pages/Payments'));
const Settings = lazy(() => import('./pages/Settings'));
const Analytics = lazy(() => import('./pages/Analytics'));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div>Loading...</div>}>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/analytics" element={<Analytics />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
```

#### 资源优化
```typescript
// resource-optimizer.ts
class ResourceOptimizer {
  // 图片优化
  optimizeImage(src: string, width: number, height: number): string {
    const params = new URLSearchParams({
      w: width.toString(),
      h: height.toString(),
      q: '80', // 质量
      f: 'webp', // 格式
    });
    
    return `${src}?${params.toString()}`;
  }
  
  // 预加载关键资源
  preloadCriticalResources(): void {
    const criticalResources = [
      '/css/critical.css',
      '/js/critical.js',
      '/fonts/main.woff2',
    ];
    
    criticalResources.forEach(resource => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.href = resource;
      link.as = resource.endsWith('.css') ? 'style' : 'script';
      document.head.appendChild(link);
    });
  }
  
  // 懒加载图片
  lazyLoadImages(): void {
    const images = document.querySelectorAll('img[data-src]');
    const imageObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target as HTMLImageElement;
          img.src = img.dataset.src!;
          img.removeAttribute('data-src');
          imageObserver.unobserve(img);
        }
      });
    });
    
    images.forEach(img => imageObserver.observe(img));
  }
}
```

---

## 10. 安全维护

### 10.1 安全更新

#### 依赖更新脚本
```bash
#!/bin/bash
# security-update.sh

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [SECURITY UPDATE] $1"
}

check_security_updates() {
    log_message "Checking for security updates..."
    
    # 更新包列表
    sudo apt update
    
    # 检查安全更新
    sudo apt list --upgradable | grep -i security
    
    # 使用npm audit检查Node.js依赖
    cd /opt/x402-payment-system
    npm audit --audit-level moderate
    
    # 检查Docker镜像漏洞
    docker scan x402-payment-system:latest
}

apply_security_updates() {
    log_message "Applying security updates..."
    
    # 更新系统包
    sudo apt update && sudo apt upgrade -y
    
    # 只安装安全更新
    sudo unattended-upgrade
    
    # 更新Node.js依赖
    npm audit fix
    
    # 重新构建Docker镜像
    docker-compose build --no-cache
    
    log_message "Security updates applied"
}

schedule_security_updates() {
    log_message "Scheduling automatic security updates..."
    
    # 添加到crontab
    (crontab -l 2>/dev/null; echo "0 3 * * 0 /opt/x402-payment-system/scripts/security-update.sh") | crontab -
    
    log_message "Security updates scheduled for Sundays at 3 AM"
}

# 主流程
case $1 in
    "check")
        check_security_updates
        ;;
    "apply")
        apply_security_updates
        ;;
    "schedule")
        schedule_security_updates
        ;;
    *)
        echo "Usage: $0 {check|apply|schedule}"
        exit 1
        ;;
esac
```

### 10.2 安全监控

#### 安全事件检测
```bash
#!/bin/bash
# security-monitor.sh

LOG_FILE="/var/log/x402-security.log"
ALERT_EMAIL="security@x402.com"

log_security_event() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] SECURITY: $1" | tee -a $LOG_FILE
}

check_failed_logins() {
    # 检查SSH失败登录
    failed_ssh=$(grep "Failed password" /var/log/auth.log | tail -10)
    if [ ! -z "$failed_ssh" ]; then
        log_security_event "Multiple SSH login failures detected"
        echo "$failed_ssh" | mail -s "SSH Login Failures" $ALERT_EMAIL
    fi
}

check_suspicious_processes() {
    # 检查可疑进程
    suspicious_processes=$(ps aux | grep -E "(nc|netcat|nmap|telnet)" | grep -v grep)
    if [ ! -z "$suspicious_processes" ]; then
        log_security_event "Suspicious network tools detected: $suspicious_processes"
    fi
}

check_file_integrity() {
    # 检查关键文件完整性
    critical_files=(
        "/opt/x402-payment-system/.env.production"
        "/opt/x402-payment-system/docker-compose.yml"
        "/etc/ssl/private/x402.key"
    )
    
    for file in "${critical_files[@]}"; do
        if [ -f "$file" ]; then
            checksum=$(md5sum "$file" | cut -d' ' -f1)
            # 这里应该与已知的好哈希值比较
            log_security_event "File integrity check: $file - $checksum"
        fi
    done
}

check_network_connections() {
    # 检查异常网络连接
    unusual_connections=$(netstat -tuln | grep -E ":(22|23|135|139|445|1433|3389)" | grep LISTEN)
    if [ ! -z "$unusual_connections" ]; then
        log_security_event "Unusual network ports detected: $unusual_connections"
    fi
}

check_docker_security() {
    # 检查Docker安全
    running_containers=$(docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}" | grep -v "NAMES")
    log_security_event "Running containers: $running_containers"
    
    # 检查特权容器
    privileged_containers=$(docker ps --format "{{.Names}}" --filter "label=privileged=true")
    if [ ! -z "$privileged_containers" ]; then
        log_security_event "Privileged containers detected: $privileged_containers"
    fi
}

# 运行安全检查
check_failed_logins
check_suspicious_processes
check_file_integrity
check_network_connections
check_docker_security

log_security_event "Security monitoring check completed"
```

### 10.3 访问控制

#### SSH安全配置
```bash
# /etc/ssh/sshd_config
# 禁用root登录
PermitRootLogin no

# 禁用密码认证，使用密钥认证
PasswordAuthentication no
PubkeyAuthentication yes

# 限制用户登录
AllowUsers x402-admin

# 更改默认端口
Port 2222

# 禁用空密码
PermitEmptyPasswords no

# 设置登录尝试限制
MaxAuthTries 3
MaxSessions 2

# 设置空闲超时
ClientAliveInterval 300
ClientAliveCountMax 2

# 启用严格模式
StrictModes yes

# 禁用X11转发
X11Forwarding no

# 禁用TCP转发
AllowTcpForwarding no

# 启用日志记录
LogLevel VERBOSE
```

#### 防火墙配置
```bash
#!/bin/bash
# configure-firewall.sh

# 重置防火墙规则
iptables -F
iptables -X
iptables -t nat -F
iptables -t nat -X

# 默认策略
iptables -P INPUT DROP
iptables -P FORWARD DROP
iptables -P OUTPUT ACCEPT

# 允许本地回环
iptables -A INPUT -i lo -j ACCEPT

# 允许已建立的连接
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# 允许SSH (端口2222)
iptables -A INPUT -p tcp --dport 2222 -j ACCEPT

# 允许HTTP (端口80)
iptables -A INPUT -p tcp --dport 80 -j ACCEPT

# 允许HTTPS (端口443)
iptables -A INPUT -p tcp --dport 443 -j ACCEPT

# 允许监控端口 (仅内部)
iptables -A INPUT -s 10.0.0.0/8 -p tcp --dport 9090 -j ACCEPT
iptables -A INPUT -s 10.0.0.0/8 -p tcp --dport 3001 -j ACCEPT

# 限制连接频率
iptables -A INPUT -p tcp --dport 80 -m limit --limit 25/minute --limit-burst 100 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -m limit --limit 25/minute --limit-burst 100 -j ACCEPT

# 防止DoS攻击
iptables -A INPUT -p tcp --dport 80 -m limit --limit 25/minute --limit-burst 100 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -m limit --limit 25/minute --limit-burst 100 -j ACCEPT

# 保存规则
iptables-save > /etc/iptables/rules.v4

echo "Firewall configuration completed"
```

### 10.4 数据加密

#### 敏感数据加密
```typescript
// encryption.ts
import crypto from 'crypto';

class EncryptionService {
  private algorithm = 'aes-256-gcm';
  private key: Buffer;
  
  constructor() {
    this.key = Buffer.from(process.env.ENCRYPTION_KEY!, 'hex');
  }
  
  encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipher(this.algorithm, this.key);
    cipher.setAAD(Buffer.from('x402-payment-system'));
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }
  
  decrypt(encryptedText: string): string {
    const [ivHex, authTagHex, encrypted] = encryptedText.split(':');
    
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    
    const decipher = crypto.createDecipher(this.algorithm, this.key);
    decipher.setAAD(Buffer.from('x402-payment-system'));
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
  
  hashPassword(password: string): string {
    const salt = crypto.randomBytes(16);
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512');
    return `${salt.toString('hex')}:${hash.toString('hex')}`;
  }
  
  verifyPassword(password: string, hashedPassword: string): boolean {
    const [saltHex, hashHex] = hashedPassword.split(':');
    const salt = Buffer.from(saltHex, 'hex');
    const hash = Buffer.from(hashHex, 'hex');
    
    const newHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512');
    return crypto.timingSafeEqual(hash, newHash);
  }
}

export default new EncryptionService();
```

---

## 11. 日常操作

### 11.1 日常检查清单

#### 每日检查脚本
```bash
#!/bin/bash
# daily-check.sh

REPORT_FILE="/tmp/daily-report-$(date +%Y%m%d).txt"

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

generate_report() {
    echo "=== X402 Payment System Daily Report ===" > $REPORT_FILE
    echo "Date: $(date)" >> $REPORT_FILE
    echo "" >> $REPORT_FILE
}

check_service_status() {
    log_message "Checking service status..."
    echo "=== Service Status ===" >> $REPORT_FILE
    
    services=("frontend" "backend" "postgres" "redis" "nginx")
    for service in "${services[@]}"; do
        if docker-compose ps $service | grep -q "Up"; then
            echo "✅ $service: Running" >> $REPORT_FILE
        else
            echo "❌ $service: Not running" >> $REPORT_FILE
        fi
    done
    echo "" >> $REPORT_FILE
}

check_system_resources() {
    log_message "Checking system resources..."
    echo "=== System Resources ===" >> $REPORT_FILE
    
    # CPU使用率
    cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    echo "CPU Usage: ${cpu_usage}%" >> $REPORT_FILE
    
    # 内存使用率
    memory_usage=$(free | grep Mem | awk '{printf("%.1f", $3/$2 * 100.0)}')
    echo "Memory Usage: ${memory_usage}%" >> $REPORT_FILE
    
    # 磁盘使用率
    disk_usage=$(df -h / | awk 'NR==2 {print $5}')
    echo "Disk Usage: $disk_usage" >> $REPORT_FILE
    echo "" >> $REPORT_FILE
}

check_performance_metrics() {
    log_message "Checking performance metrics..."
    echo "=== Performance Metrics ===" >> $REPORT_FILE
    
    # 数据库连接数
    db_connections=$(docker-compose exec -T postgres psql -U x402_user -d x402_db -t -c "SELECT count(*) FROM pg_stat_activity;")
    echo "Database Connections: $db_connections" >> $REPORT_FILE
    
    # Redis内存使用
    redis_memory=$(docker-compose exec -T redis redis-cli info memory | grep used_memory_human | cut -d: -f2 | tr -d '\r')
    echo "Redis Memory: $redis_memory" >> $REPORT_FILE
    
    # HTTP请求统计
    if command -v jq >/dev/null 2>&1; then
        response_time=$(curl -s http://localhost/api/health | jq -r '.response_time // "N/A"')
        echo "API Response Time: ${response_time}ms" >> $REPORT_FILE
    fi
    echo "" >> $REPORT_FILE
}

check_security_status() {
    log_message "Checking security status..."
    echo "=== Security Status ===" >> $REPORT_FILE
    
    # SSL证书有效期
    ssl_expiry=$(echo | openssl s_client -servername localhost -connect localhost:443 2>/dev/null | openssl x509 -noout -dates | grep notAfter | cut -d= -f2)
    echo "SSL Certificate Expiry: $ssl_expiry" >> $REPORT_FILE
    
    # 失败登录尝试
    failed_logins=$(grep "Failed password" /var/log/auth.log 2>/dev/null | wc -l)
    echo "Failed Login Attempts: $failed_logins" >> $REPORT_FILE
    
    # Docker镜像漏洞
    if command -v docker >/dev/null 2>&1; then
        docker scan --accept-license x402-payment-system:latest >/dev/null 2>&1
        echo "Docker Security Scan: Completed" >> $REPORT_FILE
    fi
    echo "" >> $REPORT_FILE
}

check_backup_status() {
    log_message "Checking backup status..."
    echo "=== Backup Status ===" >> $REPORT_FILE
    
    # 最新备份时间
    latest_backup=$(ls -t /opt/x402-payment-system/backups/*/ 2>/dev/null | head -1)
    if [ ! -z "$latest_backup" ]; then
        backup_time=$(stat -c %y "$latest_backup" | cut -d' ' -f1-2)
        echo "Latest Backup: $backup_time" >> $REPORT_FILE
    else
        echo "Latest Backup: No backups found" >> $REPORT_FILE
    fi
    
    # 备份文件大小
    backup_size=$(du -sh /opt/x402-payment-system/backups/ 2>/dev/null | cut -f1)
    echo "Total Backup Size: $backup_size" >> $REPORT_FILE
    echo "" >> $REPORT_FILE
}

send_report() {
    log_message "Sending daily report..."
    
    # 发送邮件报告
    if command -v mail >/dev/null 2>&1; then
        mail -s "X402 Daily Report - $(date +%Y-%m-%d)" ops@x402.com < $REPORT_FILE
    fi
    
    # 上传到监控系统
    if [ ! -z "$GRAFANA_API_URL" ]; then
        curl -X POST "$GRAFANA_API_URL/api/dashboards/db" \
            -H "Content-Type: application/json" \
            -H "Authorization: Bearer $GRAFANA_API_TOKEN" \
            -d @/tmp/daily-dashboard.json
    fi
}

# 主流程
generate_report
check_service_status
check_system_resources
check_performance_metrics
check_security_status
check_backup_status

log_message "Daily report generated: $REPORT_FILE"
send_report

echo "Daily check completed. Report saved to: $REPORT_FILE"
```

### 11.2 定期维护

#### 周维护脚本
```bash
#!/bin/bash
# weekly-maintenance.sh

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [WEEKLY MAINT] $1"
}

cleanup_logs() {
    log_message "Cleaning up old logs..."
    
    # 清理7天前的应用日志
    find /opt/x402-payment-system/logs -name "*.log" -mtime +7 -delete
    
    # 清理Docker日志
    docker system prune -f --volumes
    
    # 清理系统日志
    sudo journalctl --vacuum-time=7d
    
    log_message "Log cleanup completed"
}

update_system() {
    log_message "Updating system packages..."
    
    # 更新包列表
    sudo apt update
    
    # 安装安全更新
    sudo unattended-upgrade -d
    
    # 更新Node.js依赖
    cd /opt/x402-payment-system
    npm update
    
    log_message "System update completed"
}

optimize_database() {
    log_message "Optimizing database..."
    
    # 清理数据库统计信息
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "ANALYZE;"
    
    # 清理死元组
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "VACUUM;"
    
    # 重建索引
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "REINDEX DATABASE x402_db;"
    
    log_message "Database optimization completed"
}

security_scan() {
    log_message "Running security scan..."
    
    # 运行安全更新检查
    /opt/x402-payment-system/scripts/security-update.sh check
    
    # 扫描Docker镜像
    docker scan x402-payment-system:latest
    
    # 检查文件权限
    find /opt/x402-payment-system -type f -name "*.env*" -exec ls -la {} \;
    
    log_message "Security scan completed"
}

performance_analysis() {
    log_message "Analyzing performance..."
    
    # 运行性能测试
    /opt/x402-payment-system/scripts/performance-test.sh
    
    # 分析慢查询
    docker-compose exec -T postgres psql -U x402_user -d x402_db -c "
        SELECT query, mean_time, calls 
        FROM pg_stat_statements 
        WHERE mean_time > 1000 
        ORDER BY mean_time DESC 
        LIMIT 10;"
    
    log_message "Performance analysis completed"
}

generate_weekly_report() {
    log_message "Generating weekly report..."
    
    REPORT_FILE="/tmp/weekly-report-$(date +%Y%W).txt"
    
    echo "=== X402 Payment System Weekly Report ===" > $REPORT_FILE
    echo "Week: $(date +%Y-W%V)" >> $REPORT_FILE
    echo "Date: $(date)" >> $REPORT_FILE
    echo "" >> $REPORT_FILE
    
    # 添加本周统计信息
    echo "=== System Statistics ===" >> $REPORT_FILE
    echo "Total Requests: $(grep -c 'HTTP' /opt/x402-payment-system/logs/access.log 2>/dev/null || echo 'N/A')" >> $REPORT_FILE
    echo "Error Count: $(grep -c 'ERROR' /opt/x402-payment-system/logs/error.log 2>/dev/null || echo 'N/A')" >> $REPORT_FILE
    echo "Database Connections: $(docker-compose exec -T postgres psql -U x402_user -d x402_db -t -c 'SELECT count(*) FROM pg_stat_activity;' | tr -d ' ')" >> $REPORT_FILE
    
    # 发送报告
    if command -v mail >/dev/null 2>&1; then
        mail -s "X402 Weekly Report - $(date +%Y-W%V)" ops@x402.com < $REPORT_FILE
    fi
    
    log_message "Weekly report generated: $REPORT_FILE"
}

# 主流程
cleanup_logs
update_system
optimize_database
security_scan
performance_analysis
generate_weekly_report

log_message "Weekly maintenance completed"
```

### 11.3 容量规划

#### 资源监控脚本
```bash
#!/bin/bash
# capacity-planning.sh

log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [CAPACITY] $1"
}

analyze_resource_trends() {
    log_message "Analyzing resource usage trends..."
    
    # CPU趋势分析
    echo "=== CPU Usage Trend ===" > /tmp/capacity-report.txt
    sar -u 1 12 | grep "Average" >> /tmp/capacity-report.txt
    
    # 内存趋势分析
    echo "=== Memory Usage Trend ===" >> /tmp/capacity-report.txt
    sar -r 1 12 | grep "Average" >> /tmp/capacity-report.txt
    
    # 磁盘I/O趋势
    echo "=== Disk I/O Trend ===" >> /tmp/capacity-report.txt
    sar -d 1 12 | grep "Average" >> /tmp/capacity-report.txt
}

project_capacity_needs() {
    log_message "Projecting capacity needs..."
    
    # 获取当前资源使用情况
    cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    memory_usage=$(free | grep Mem | awk '{printf("%.1f", $3/$2 * 100.0)}')
    disk_usage=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
    
    # 预测30天后的资源需求
    projected_cpu=$(echo "$cpu_usage * 1.3" | bc)
    projected_memory=$(echo "$memory_usage * 1.2" | bc)
    projected_disk=$(echo "$disk_usage * 1.1" | bc)
    
    echo "=== Capacity Projection (30 days) ===" >> /tmp/capacity-report.txt
    echo "Current CPU: ${cpu_usage}%, Projected: ${projected_cpu}%" >> /tmp/capacity-report.txt
    echo "Current Memory: ${memory_usage}%, Projected: ${projected_memory}%" >> /tmp/capacity-report.txt
    echo "Current Disk: ${disk_usage}%, Projected: ${projected_disk}%" >> /tmp/capacity-report.txt
    
    # 建议
    echo "=== Recommendations ===" >> /tmp/capacity-report.txt
    
    if (( $(echo "$projected_cpu > 80" | bc -l) )); then
        echo "⚠️  Consider CPU upgrade: projected usage ${projected_cpu}%" >> /tmp/capacity-report.txt
    fi
    
    if (( $(echo "$projected_memory > 85" | bc -l) )); then
        echo "⚠️  Consider memory upgrade: projected usage ${projected_memory}%" >> /tmp/capacity-report.txt
    fi
    
    if (( projected_disk > 90 )); then
        echo "⚠️  Consider disk upgrade: projected usage ${projected_disk}%" >> /tmp/capacity-report.txt
    fi
}

generate_scaling_plan() {
    log_message "Generating scaling plan..."
    
    # 分析数据库增长
    db_size=$(docker-compose exec -T postgres psql -U x402_user -d x402_db -t -c "SELECT pg_size_pretty(pg_database_size('x402_db'));" | tr -d ' ')
    db_growth=$(echo "$db_size" | awk '{print $1}')
    db_unit=$(echo "$db_size" | awk '{print $2}')
    
    echo "=== Database Scaling Plan ===" >> /tmp/capacity-report.txt
    echo "Current DB Size: $db_size" >> /tmp/capacity-report.txt
    
    # 预测数据库增长
    if [ "$db_unit" = "MB" ]; then
        projected_db=$(echo "$db_growth * 1.5" | bc)
    elif [ "$db_unit" = "GB" ]; then
        projected_db=$(echo "$db_growth * 1.3" | bc)
    fi
    
    echo "Projected DB Size (30 days): ${projected_db}${db_unit}" >> /tmp/capacity-report.txt
    
    # 建议扩容
    if (( $(echo "$projected_db > 10" | bc -l) )); then
        echo "💡 Consider database sharding or read replicas" >> /tmp/capacity-report.txt
    fi
}

# 主流程
analyze_resource_trends
project_capacity_needs
generate_scaling_plan

log_message "Capacity planning completed. Report saved to /tmp/capacity-report.txt"

# 发送容量报告
if command -v mail >/dev/null 2>&1; then
    mail -s "X402 Capacity Planning Report - $(date +%Y-%m-%d)" ops@x402.com < /tmp/capacity-report.txt
fi
```

---

## 12. 应急响应

### 12.1 应急响应流程

#### 事件分级
```bash
# incident-classification.sh

classify_incident() {
    local severity=$1
    local description=$2
    
    case $severity in
        "P0"|"critical")
            echo "🚨 CRITICAL INCIDENT"
            echo "Response Time: 15 minutes"
            echo "Escalation: CTO + Security Team"
            echo "Actions:"
            echo "  1. Immediate investigation"
            echo "  2. Activate incident response team"
            echo "  3. Implement emergency measures"
            echo "  4. Customer communication"
            ;;
        "P1"|"high")
            echo "⚠️  HIGH PRIORITY INCIDENT"
            echo "Response Time: 1 hour"
            echo "Escalation: Development Team"
            echo "Actions:"
            echo "  1. Investigate within 1 hour"
            echo "  2. Implement temporary fixes"
            echo "  3. Monitor closely"
            echo "  4. Plan permanent solution"
            ;;
        "P2"|"medium")
            echo "📋 MEDIUM PRIORITY INCIDENT"
            echo "Response Time: 4 hours"
            echo "Escalation: Operations Team"
            echo "Actions:"
            echo "  1. Schedule investigation"
            echo "  2. Monitor for changes"
            echo "  3. Plan maintenance window"
            ;;
        "P3"|"low")
            echo "ℹ️  LOW PRIORITY INCIDENT"
            echo "Response Time: 24 hours"
            echo "Escalation: Regular team"
            echo "Actions:"
            echo "  1. Log for tracking"
            echo "  2. Include in next sprint"
            echo "  3. Monitor trends"
            ;;
    esac
}

# 使用示例
# classify_incident "P0" "Database completely down"
```

#### 应急响应脚本
```bash
#!/bin/bash
# emergency-response.sh

INCIDENT_ID=$(date +%Y%m%d_%H%M%S)
INCIDENT_LOG="/var/log/x402-incident-${INCIDENT_ID}.log"
TEAM_EMAIL="emergency@x402.com"

log_incident() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [INCIDENT ${INCIDENT_ID}] $1" | tee -a $INCIDENT_LOG
}

activate_incident_response() {
    log_incident "Activating incident response team..."
    
    # 创建事件频道
    # 这里可以集成Slack、Teams等
    # curl -X POST $SLACK_WEBHOOK_URL -d '{"text":"🚨 INCIDENT ACTIVATED: '$1'"}'
    
    # 发送紧急邮件
    echo "Incident ID: $INCIDENT_ID" | mail -s "🚨 X402 INCIDENT ACTIVATED: $1" $TEAM_EMAIL
    
    # 创建事件文档
    cat > "/tmp/incident-${INCIDENT_ID}.md" << EOF
# Incident Report - $INCIDENT_ID

**Incident Type**: $1
**Severity**: $2
**Start Time**: $(date)
**Status**: Active

## Response Team
- Incident Commander: [To be assigned]
- Technical Lead: [To be assigned]
- Communications Lead: [To be assigned]

## Actions Taken
- [ ] Initial assessment completed
- [ ] Root cause identified
- [ ] Mitigation implemented
- [ ] Service restored
- [ ] Post-incident review scheduled

## Timeline
$(date) - Incident detected
$(date) - Response team activated
$(date) - Investigation started

## Notes
EOF
}

assess_impact() {
    log_incident "Assessing incident impact..."
    
    # 检查服务可用性
    services=("frontend" "backend" "postgres" "redis")
    impacted_services=()
    
    for service in "${services[@]}"; do
        if ! docker-compose ps $service | grep -q "Up"; then
            impacted_services+=($service)
        fi
    done
    
    if [ ${#impacted_services[@]} -gt 0 ]; then
        log_incident "Impacted services: ${impacted_services[*]}"
        echo "Impacted Services: ${impacted_services[*]}" >> "/tmp/incident-${INCIDENT_ID}.md"
    else
        log_incident "No services appear to be impacted"
    fi
    
    # 检查业务影响
    if curl -f http://localhost >/dev/null 2>&1; then
        log_incident "Website is accessible"
        echo "Website Status: Accessible" >> "/tmp/incident-${INCIDENT_ID}.md"
    else
        log_incident "Website is not accessible"
        echo "Website Status: Not Accessible" >> "/tmp/incident-${INCIDENT_ID}.md"
    fi
}

implement_mitigation() {
    log_incident "Implementing mitigation measures..."
    
    case $1 in
        "database-down")
            log_incident "Mitigating database outage..."
            # 重启数据库服务
            docker-compose restart postgres
            sleep 30
            
            # 检查恢复状态
            if docker-compose exec -T postgres pg_isready -U x402_user >/dev/null 2>&1; then
                log_incident "Database service restored"
            else
                log_incident "Database service still down, activating failover"
                # 这里可以添加故障转移逻辑
            fi
            ;;
        "high-load")
            log_incident "Mitigating high load..."
            # 扩展服务实例
            docker-compose up -d --scale backend=3
            ;;
        "security-breach")
            log_incident "Mitigating security breach..."
            # 立即隔离受影响系统
            docker-compose down
            # 激活安全模式
            # 这里可以添加更多安全措施
            ;;
    esac
}

communicate_status() {
    log_incident "Communicating incident status..."
    
    # 更新状态页面
    # echo "Incident in progress" > /var/www/status.html
    
    # 发送客户通知
    # curl -X POST $CUSTOMER_NOTIFICATION_WEBHOOK
    
    # 更新内部团队
    # curl -X POST $INTERNAL_WEBHOOK -d '{"text":"Incident update: '$1'"}'
}

# 主应急响应流程
main() {
    local incident_type=$1
    local severity=$2
    
    log_incident "Emergency response initiated for: $incident_type"
    
    activate_incident_response "$incident_type" "$severity"
    assess_impact
    implement_mitigation "$incident_type"
    communicate_status "Mitigation measures implemented"
    
    log_incident "Emergency response phase 1 completed"
    echo "Incident documentation: /tmp/incident-${INCIDENT_ID}.md"
}

# 使用示例
# main "database-down" "P0"
```

### 12.2 故障恢复

#### 自动恢复脚本
```bash
#!/bin/bash
# auto-recovery.sh

RECOVERY_LOG="/var/log/x402-recovery.log"

log_recovery() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [RECOVERY] $1" | tee -a $RECOVERY_LOG
}

recover_from_backup() {
    local service=$1
    
    log_recovery "Attempting to recover $service from backup..."
    
    case $service in
        "postgres")
            # 停止数据库服务
            docker-compose stop postgres
            
            # 恢复最新备份
            latest_backup=$(ls -t /opt/x402-payment-system/backups/*/full_backup.dump 2>/dev/null | head -1)
            if [ ! -z "$latest_backup" ]; then
                log_recovery "Restoring from: $latest_backup"
                docker-compose up -d postgres
                sleep 30
                docker-compose exec -T postgres pg_restore -U x402_user -d x402_db $latest_backup
            else
                log_recovery "No backup found for PostgreSQL"
                return 1
            fi
            ;;
        "redis")
            # Redis恢复相对简单，主要是重启服务
            docker-compose restart redis
            ;;
        "application")
            # 应用恢复
            docker-compose down
            docker-compose up -d
            ;;
    esac
    
    log_recovery "Recovery attempt completed for $service"
}

health_check_recovery() {
    local max_attempts=5
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        log_recovery "Health check attempt $attempt/$max_attempts..."
        
        if ./health-check.sh >/dev/null 2>&1; then
            log_recovery "✅ Health check passed - system recovered"
            return 0
        else
            log_recovery "❌ Health check failed - retrying..."
            sleep 10
            attempt=$((attempt + 1))
        fi
    done
    
    log_recovery "❌ Recovery failed after $max_attempts attempts"
    return 1
}

rollback_deployment() {
    log_recovery "Rolling back to previous version..."
    
    # 获取上一个工作版本
    previous_image=$(docker images x402-payment-system:latest --format "{{.Tag}}" | tail -2 | head -1)
    
    if [ ! -z "$previous_image" ]; then
        log_recovery "Rolling back to image: $previous_image"
        docker tag x402-payment-system:$previous_image x402-payment-system:latest
        docker-compose up -d
    else
        log_recovery "No previous image found for rollback"
        return 1
    fi
}

# 主恢复流程
case $1 in
    "backup")
        recover_from_backup $2
        ;;
    "health")
        health_check_recovery
        ;;
    "rollback")
        rollback_deployment
        ;;
    *)
        echo "Usage: $0 {backup|health|rollback} [service]"
        exit 1
        ;;
esac
```

### 12.3 事后分析

#### 事后分析报告模板
```bash
#!/bin/bash
# post-incident-analysis.sh

INCIDENT_ID=$1
ANALYSIS_FILE="/tmp/post-incident-analysis-${INCIDENT_ID}.md"

if [ -z "$INCIDENT_ID" ]; then
    echo "Usage: $0 <incident_id>"
    exit 1
fi

generate_analysis_report() {
    cat > $ANALYSIS_FILE << EOF
# Post-Incident Analysis Report

**Incident ID**: $INCIDENT_ID
**Analysis Date**: $(date)
**Analyst**: [Name]

## Executive Summary
[Brief description of the incident and its impact]

## Timeline
| Time | Event | Action Taken |
|------|-------|--------------|
| $(date) | Incident Detected | [Initial response] |
| $(date) | Investigation Started | [Investigation steps] |
| $(date) | Mitigation Implemented | [Mitigation actions] |
| $(date) | Service Restored | [Recovery actions] |

## Root Cause Analysis
### Primary Cause
[Detailed explanation of the root cause]

### Contributing Factors
- Factor 1: [Description]
- Factor 2: [Description]
- Factor 3: [Description]

## Impact Assessment
### Business Impact
- **Downtime Duration**: [Duration]
- **Affected Users**: [Number]
- **Financial Impact**: [Estimated cost]

### Technical Impact
- **Services Affected**: [List]
- **Data Impact**: [Description]
- **Performance Impact**: [Description]

## Response Effectiveness
### What Went Well
- ✅ [Positive aspect 1]
- ✅ [Positive aspect 2]
- ✅ [Positive aspect 3]

### What Could Be Improved
- ❌ [Improvement area 1]
- ❌ [Improvement area 2]
- ❌ [Improvement area 3]

## Action Items
### Immediate Actions (1-2 weeks)
- [ ] [Action item 1] - Owner: [Name] - Due: [Date]
- [ ] [Action item 2] - Owner: [Name] - Due: [Date]

### Short-term Actions (1 month)
- [ ] [Action item 1] - Owner: [Name] - Due: [Date]
- [ ] [Action item 2] - Owner: [Name] - Due: [Date]

### Long-term Actions (3 months)
- [ ] [Action item 1] - Owner: [Name] - Due: [Date]
- [ ] [Action item 2] - Owner: [Name] - Due: [Date]

## Lessons Learned
1. [Key lesson 1]
2. [Key lesson 2]
3. [Key lesson 3]

## Process Improvements
### Detection Improvements
- [Improvement 1]
- [Improvement 2]

### Response Improvements
- [Improvement 1]
- [Improvement 2]

### Recovery Improvements
- [Improvement 1]
- [Improvement 2]

## Preventive Measures
- [ ] [Preventive measure 1]
- [ ] [Preventive measure 2]
- [ ] [Preventive measure 3]

## Follow-up Actions
- [ ] Schedule 30-day review meeting
- [ ] Update runbooks based on lessons learned
- [ ] Conduct team training on new procedures
- [ ] Review and update monitoring thresholds

## Sign-off
**Incident Commander**: [Name] - [Date]
**Technical Lead**: [Name] - [Date]
**Operations Manager**: [Name] - [Date]

---
*This report is confidential and should be distributed only to authorized personnel.*
EOF

    echo "Post-incident analysis report generated: $ANALYSIS_FILE"
}

# 生成报告
generate_analysis_report

# 显示报告
cat $ANALYSIS_FILE
```

---

## 📞 联系信息

### 技术支持
- **运维团队**: ops@x402.com
- **开发团队**: dev@x402.com
- **安全团队**: security@x402.com
- **紧急联系**: +1-xxx-xxx-xxxx

### 外部资源
- **监控系统**: http://monitoring.x402.com
- **文档中心**: https://docs.x402.com
- **状态页面**: https://status.x402.com
- **支持门户**: https://support.x402.com

---

**文档版本**: v1.0  
**最后更新**: 2025-10-28  
**下次审查**: 2026-01-28  

*本指南为X402支付系统的部署和运维提供全面指导，请妥善保管并仅向授权人员分发。*

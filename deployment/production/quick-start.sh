#!/bin/bash
# 负载均衡配置快速启动脚本
# Load Balancer Configuration Quick Start Script

set -euo pipefail

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    # 检查Docker
    if ! command -v docker &> /dev/null; then
        log_error "Docker未安装，请先安装Docker"
        exit 1
    fi
    
    # 检查Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose未安装，请先安装Docker Compose"
        exit 1
    fi
    
    # 检查bc (用于数学计算)
    if ! command -v bc &> /dev/null; then
        log_warning "bc未安装，将尝试安装..."
        sudo apt-get update && sudo apt-get install -y bc
    fi
    
    log_success "依赖检查完成"
}

# 创建目录结构
create_directories() {
    log_info "创建目录结构..."
    
    mkdir -p deployment/production/{traefik,auto-scaling,health-check,session-persistence,ssl,logs}
    mkdir -p deployment/production/monitoring/{grafana,prometheus,loki}
    
    log_success "目录结构创建完成"
}

# 生成SSL证书
generate_ssl_certificates() {
    log_info "生成SSL证书..."
    
    # 创建自签名证书（用于测试）
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout deployment/production/ssl/x402.key \
        -out deployment/production/ssl/x402.crt \
        -subj "/C=CN/ST=Beijing/L=Beijing/O=X402/OU=DevOps/CN=x402.example.com" 2>/dev/null || true
    
    # 设置权限
    chmod 600 deployment/production/ssl/x402.key
    chmod 644 deployment/production/ssl/x402.crt
    
    log_success "SSL证书生成完成"
}

# 创建环境配置文件
create_env_file() {
    log_info "创建环境配置文件..."
    
    cat > deployment/production/.env << 'EOF'
# X402支付系统环境配置
# 生产环境配置

# Redis配置
REDIS_PASSWORD=x402_redis_secure_password_2024

# Grafana配置
GRAFANA_ADMIN_PASSWORD=x402_grafana_admin_2024

# 监控配置
SLACK_WEBHOOK=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK
EMAIL_SMTP=smtp.gmail.com:587

# 域名配置
DOMAIN_NAME=x402.example.com
API_DOMAIN=api.x402.example.com
PAYMENT_DOMAIN=payment.x402.example.com
ADMIN_DOMAIN=admin.x402.example.com

# SSL配置
SSL_EMAIL=admin@x402.example.com

# 扩展配置
AUTO_SCALING_ENABLED=true
MIN_FRONTEND_REPLICAS=2
MAX_FRONTEND_REPLICAS=10
MIN_API_REPLICAS=3
MAX_API_REPLICAS=20
MIN_PAYMENT_REPLICAS=2
MAX_PAYMENT_REPLICAS=15

# 性能配置
CPU_THRESHOLD=70
MEMORY_THRESHOLD=80
RESPONSE_TIME_THRESHOLD=2000

# 安全配置
RATE_LIMIT_BURST=200
RATE_LIMIT_AVERAGE=100
SESSION_TIMEOUT=3600
COOKIE_SECURE=true
COOKIE_HTTP_ONLY=true
EOF
    
    log_success "环境配置文件创建完成"
}

# 创建监控配置
create_monitoring_config() {
    log_info "创建监控配置..."
    
    # Prometheus配置
    cat > deployment/production/monitoring/prometheus.yml << 'EOF'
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
  
  - job_name: 'traefik'
    static_configs:
      - targets: ['traefik:8080']
    metrics_path: '/metrics'
    scrape_interval: 30s
  
  - job_name: 'x402-frontend'
    static_configs:
      - targets: ['x402-frontend:80']
    metrics_path: '/metrics'
    scrape_interval: 30s
  
  - job_name: 'x402-api'
    static_configs:
      - targets: ['x402-api:3000']
    metrics_path: '/metrics'
    scrape_interval: 30s
  
  - job_name: 'redis'
    static_configs:
      - targets: ['redis:6379']
    metrics_path: '/metrics'
    scrape_interval: 30s
EOF
    
    # 告警规则
    cat > deployment/production/monitoring/alert_rules.yml << 'EOF'
groups:
  - name: x402.rules
    rules:
      - alert: InstanceDown
        expr: up == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Instance {{ $labels.instance }} is down"
          description: "{{ $labels.instance }} of job {{ $labels.job }} has been down for more than 1 minute."
      
      - alert: HighCpuUsage
        expr: 100 - (avg by(instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100) > 80
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High CPU usage on {{ $labels.instance }}"
          description: "CPU usage is above 80% for more than 5 minutes on {{ $labels.instance }}."
      
      - alert: HighMemoryUsage
        expr: (1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100 > 80
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High memory usage on {{ $labels.instance }}"
          description: "Memory usage is above 80% for more than 5 minutes on {{ $labels.instance }}."
      
      - alert: ServiceHighResponseTime
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High response time for {{ $labels.service }}"
          description: "95th percentile response time is above 2 seconds for {{ $labels.service }}."
EOF
    
    # Loki配置
    cat > deployment/production/monitoring/loki-config.yml << 'EOF'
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
  alertmanager_url: http://localhost:9093

analytics:
  reporting_enabled: false
EOF
    
    log_success "监控配置创建完成"
}

# 初始化Docker Swarm
init_docker_swarm() {
    log_info "初始化Docker Swarm..."
    
    if docker info 2>/dev/null | grep -q "Swarm: active"; then
        log_warning "Docker Swarm已处于活动状态"
        return 0
    fi
    
    docker swarm init --advertise-addr 127.0.0.1 || {
        log_error "Docker Swarm初始化失败"
        exit 1
    }
    
    # 创建overlay网络
    docker network create -d overlay x402-network || {
        log_warning "网络已存在或创建失败"
    }
    
    log_success "Docker Swarm初始化完成"
}

# 部署服务
deploy_services() {
    log_info "部署负载均衡服务..."
    
    cd deployment/production
    
    # 加载环境变量
    source .env
    
    # 部署Traefik负载均衡器
    log_info "部署Traefik负载均衡器..."
    docker service create \
        --name traefik \
        --network x402-network \
        --publish 80:80 \
        --publish 443:443 \
        --publish 8080:8080 \
        --mount type=bind,source=/var/run/docker.sock,target=/var/run/docker.sock,readonly \
        --mount type=bind,source=$(pwd)/traefik/load-balancer.yml,target=/etc/traefik/traefik.yml,readonly \
        --mount type=bind,source=$(pwd)/ssl,target=/etc/ssl/certs,readonly \
        --constraint node.role==manager \
        traefik:v3.0 \
        --api.dashboard=true \
        --api.insecure=false \
        --providers.docker=true \
        --providers.docker.exposedbydefault=false \
        --entrypoints.web.address=:80 \
        --entrypoints.websecure.address=:443 \
        --entrypoints.traefik.address=:8080 \
        --certificatesresolvers.letsencrypt.acme.email=$SSL_EMAIL \
        --certificatesresolvers.letsencrypt.acme.storage=/etc/traefik/acme.json \
        --certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web \
        --metrics.prometheus=true \
        --log.level=INFO \
        --accesslog=true
    
    # 部署Redis
    log_info "部署Redis缓存服务..."
    docker service create \
        --name redis \
        --network x402-network \
        --mount type=volume,source=redis-data,target=/data \
        --env REDIS_PASSWORD=$REDIS_PASSWORD \
        --constraint node.role!=manager \
        redis:7-alpine \
        redis-server \
        --appendonly yes \
        --requirepass $REDIS_PASSWORD \
        --maxmemory 1gb \
        --maxmemory-policy allkeys-lru
    
    # 部署监控服务
    log_info "部署监控服务..."
    docker service create \
        --name monitoring \
        --network x402-network \
        --publish 9090:9090 \
        --mount type=bind,source=$(pwd)/monitoring/prometheus.yml,target=/etc/prometheus/prometheus.yml,readonly \
        --constraint node.role==manager \
        prom/prometheus:latest \
        --config.file=/etc/prometheus/prometheus.yml \
        --storage.tsdb.path=/prometheus \
        --web.console.libraries=/etc/prometheus/console_libraries \
        --web.console.templates=/etc/prometheus/consoles \
        --storage.tsdb.retention.time=30d \
        --web.enable-lifecycle
    
    # 部署Loki
    docker service create \
        --name loki \
        --network x402-network \
        --publish 3100:3100 \
        --mount type=bind,source=$(pwd)/monitoring/loki-config.yml,target=/etc/loki/local-config.yaml,readonly \
        --constraint node.role==manager \
        grafana/loki:latest \
        -config.file=/etc/loki/local-config.yaml
    
    # 部署Grafana
    docker service create \
        --name grafana \
        --network x402-network \
        --publish 3000:3000 \
        --env GF_SECURITY_ADMIN_PASSWORD=$GRAFANA_ADMIN_PASSWORD \
        --env GF_USERS_ALLOW_SIGN_UP=false \
        --mount type=volume,source=grafana-data,target=/var/lib/grafana \
        --constraint node.role==manager \
        grafana/grafana:latest
    
    cd - > /dev/null
    
    log_success "服务部署完成"
}

# 启动自动扩展控制器
start_auto_scaler() {
    log_info "启动自动扩展控制器..."
    
    # 创建systemd服务文件
    sudo tee /etc/systemd/system/x402-auto-scaler.service > /dev/null << EOF
[Unit]
Description=X402 Auto Scaler Service
After=network.target docker.service
Requires=docker.service

[Service]
Type=simple
User=root
WorkingDirectory=$(pwd)/deployment/production/auto-scaling
ExecStart=/bin/bash auto-scaler.sh start
ExecStop=/bin/bash auto-scaler.sh stop
Restart=always
RestartSec=10
EnvironmentFile=$(pwd)/deployment/production/.env

[Install]
WantedBy=multi-user.target
EOF
    
    # 重新加载systemd并启动服务
    sudo systemctl daemon-reload
    sudo systemctl enable x402-auto-scaler
    sudo systemctl start x402-auto-scaler
    
    log_success "自动扩展控制器启动完成"
}

# 验证部署
verify_deployment() {
    log_info "验证部署状态..."
    
    # 检查服务状态
    log_info "检查Docker服务状态..."
    docker service ls
    
    # 检查网络
    log_info "检查Docker网络..."
    docker network ls | grep x402-network
    
    # 检查负载均衡器
    log_info "检查Traefik负载均衡器..."
    sleep 10  # 等待服务启动
    curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/ping || echo "Traefik未响应"
    
    # 检查监控服务
    log_info "检查监控服务..."
    curl -s -o /dev/null -w "%{http_code}" http://localhost:9090/-/healthy || echo "Prometheus未响应"
    curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/health || echo "Grafana未响应"
    
    log_success "部署验证完成"
}

# 显示访问信息
show_access_info() {
    log_success "部署完成！以下是访问信息："
    echo ""
    echo -e "${GREEN}=== 服务访问地址 ===${NC}"
    echo -e "${BLUE}Traefik Dashboard:${NC} http://localhost:8080"
    echo -e "${BLUE}Prometheus:${NC} http://localhost:9090"
    echo -e "${BLUE}Grafana:${NC} http://localhost:3000 (admin/$(grep GRAFANA_ADMIN_PASSWORD deployment/production/.env | cut -d'=' -f2))"
    echo ""
    echo -e "${GREEN}=== 管理命令 ===${NC}"
    echo -e "${YELLOW}查看服务状态:${NC} docker service ls"
    echo -e "${YELLOW}查看服务日志:${NC} docker service logs <service_name>"
    echo -e "${YELLOW}扩展服务:${NC} docker service scale <service_name>=<replicas>"
    echo -e "${YELLOW}停止自动扩展:${NC} sudo systemctl stop x402-auto-scaler"
    echo -e "${YELLOW}启动自动扩展:${NC} sudo systemctl start x402-auto-scaler"
    echo ""
    echo -e "${GREEN}=== 配置文件位置 ===${NC}"
    echo -e "${BLUE}负载均衡配置:${NC} deployment/production/traefik/load-balancer.yml"
    echo -e "${BLUE}健康检查配置:${NC} deployment/production/health-check/health-check-config.yml"
    echo -e "${BLUE}会话保持配置:${NC} deployment/production/session-persistence/session-config.yml"
    echo -e "${BLUE}环境配置:${NC} deployment/production/.env"
    echo ""
    echo -e "${YELLOW}=== 注意事项 ===${NC}"
    echo "1. 请确保防火墙开放80、443、8080、9090、3000端口"
    echo "2. 生产环境请使用真实的SSL证书"
    echo "3. 定期备份配置文件和数据"
    echo "4. 监控服务资源使用情况"
    echo ""
}

# 主函数
main() {
    echo -e "${BLUE}"
    echo "======================================"
    echo "  X402支付系统负载均衡配置安装器"
    echo "  Load Balancer Configuration Installer"
    echo "======================================"
    echo -e "${NC}"
    
    # 检查是否以root权限运行
    if [[ $EUID -ne 0 ]]; then
        log_error "请使用root权限运行此脚本"
        exit 1
    fi
    
    # 执行安装步骤
    check_dependencies
    create_directories
    generate_ssl_certificates
    create_env_file
    create_monitoring_config
    init_docker_swarm
    deploy_services
    start_auto_scaler
    verify_deployment
    show_access_info
    
    log_success "负载均衡配置安装完成！"
}

# 错误处理
trap 'log_error "安装过程中发生错误，请检查日志"; exit 1' ERR

# 运行主函数
main "$@"

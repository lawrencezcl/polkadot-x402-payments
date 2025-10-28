#!/bin/bash
# deployment/production/scripts/deploy-production.sh

set -e

# 配置变量
PROJECT_NAME="x402-payment-system"
DOMAIN="x402.example.com"
SSL_EMAIL="admin@x402.example.com"
GRAFANA_ADMIN_PASSWORD="admin_password"

# 颜色输出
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

# 检查系统要求
check_system_requirements() {
    log_info "检查系统要求..."
    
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
    
    # 检查域名解析
    if ! dig +short "$DOMAIN" &> /dev/null; then
        log_warning "域名 $DOMAIN 可能未正确解析到当前服务器"
    fi
    
    log_success "系统要求检查完成"
}

# 创建目录结构
create_directory_structure() {
    log_info "创建目录结构..."
    
    mkdir -p ssl
    mkdir -p nginx
    mkdir -p traefik
    mkdir -p monitoring/grafana/{dashboards,datasources}
    mkdir -p monitoring/alertmanager
    mkdir -p monitoring/loki
    mkdir -p monitoring/promtail
    mkdir -p logs
    mkdir -p data/{postgres,redis,grafana,prometheus}
    
    log_success "目录结构创建完成"
}

# 配置环境变量
setup_environment() {
    log_info "配置环境变量..."
    
    cat > .env << EOF
# 项目配置
PROJECT_NAME=$PROJECT_NAME
DOMAIN=$DOMAIN
SSL_EMAIL=$SSL_EMAIL

# 数据库配置
POSTGRES_DB=x402_payment
POSTGRES_USER=x402_user
POSTGRES_PASSWORD=$(openssl rand -base64 32)

# Redis配置
REDIS_PASSWORD=$(openssl rand -base64 32)

# API配置
API_SECRET_KEY=$(openssl rand -base64 64)
JWT_SECRET=$(openssl rand -base64 64)

# 监控配置
GRAFANA_ADMIN_PASSWORD=$GRAFANA_ADMIN_PASSWORD

# SSL配置
SSL_CERT_PATH=./ssl
SSL_KEY_PATH=./ssl

# CDN配置
CDN_URL=https://cdn.$DOMAIN
ASSETS_URL=https://assets.$DOMAIN

# 外部服务配置
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# 区块链配置
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/...
POLKADOT_RPC_URL=wss://rpc.polkadot.io
BRIDGE_CONTRACT_ADDRESS=0x...

# 告警配置
ALERT_EMAIL=admin@$DOMAIN
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
EOF

    log_success "环境变量配置完成"
}

# 获取SSL证书
setup_ssl_certificates() {
    log_info "获取SSL证书..."
    
    # 创建临时Nginx配置用于Let's Encrypt验证
    cat > nginx/temp.conf << EOF
server {
    listen 80;
    server_name $DOMAIN www.$DOMAIN api.$DOMAIN bridge.$DOMAIN admin.$DOMAIN docs.$DOMAIN;
    
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    
    location / {
        return 200 "SSL certificate generation in progress";
        add_header Content-Type text/plain;
    }
}
EOF

    # 启动临时Nginx
    docker run -d --name temp-nginx \
        -p 80:80 \
        -v $(pwd)/nginx:/etc/nginx/conf.d \
        -v $(pwd)/ssl-challenge:/var/www/certbot \
        nginx:alpine

    # 等待Nginx启动
    sleep 5

    # 获取证书
    docker run --rm \
        -v $(pwd)/ssl:/etc/letsencrypt \
        -v $(pwd)/ssl-challenge:/var/www/certbot \
        certbot/certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email $SSL_EMAIL \
        --agree-tos \
        --no-eff-email \
        -d $DOMAIN \
        -d www.$DOMAIN \
        -d api.$DOMAIN \
        -d bridge.$DOMAIN \
        -d admin.$DOMAIN \
        -d docs.$DOMAIN

    # 清理临时容器
    docker stop temp-nginx
    docker rm temp-nginx

    log_success "SSL证书获取完成"
}

# 启动核心服务
start_core_services() {
    log_info "启动核心服务..."
    
    # 启动数据库和缓存
    docker-compose up -d postgres redis
    
    # 等待数据库启动
    log_info "等待数据库启动..."
    sleep 30
    
    # 启动应用服务
    docker-compose up -d x402-api bridge-service
    
    # 启动前端服务
    docker-compose up -d x402-frontend
    
    # 启动反向代理
    docker-compose up -d nginx
    
    log_success "核心服务启动完成"
}

# 启动监控服务
start_monitoring_services() {
    log_info "启动监控服务..."
    
    # 启动Prometheus
    docker-compose -f monitoring/docker-compose.monitoring.yml up -d prometheus
    
    # 等待Prometheus启动
    sleep 10
    
    # 启动Grafana
    docker-compose -f monitoring/docker-compose.monitoring.yml up -d grafana
    
    # 启动其他监控服务
    docker-compose -f monitoring/docker-compose.monitoring.yml up -d alertmanager node-exporter cadvisor loki promtail
    
    log_success "监控服务启动完成"
}

# 配置防火墙
configure_firewall() {
    log_info "配置防火墙..."
    
    # Ubuntu/Debian使用ufw
    if command -v ufw &> /dev/null; then
        ufw allow 22/tcp
        ufw allow 80/tcp
        ufw allow 443/tcp
        ufw allow 8080/tcp  # Traefik dashboard
        ufw --force enable
    fi
    
    # CentOS/RHEL使用firewalld
    if command -v firewall-cmd &> /dev/null; then
        firewall-cmd --permanent --add-service=ssh
        firewall-cmd --permanent --add-service=http
        firewall-cmd --permanent --add-service=https
        firewall-cmd --permanent --add-port=8080/tcp
        firewall-cmd --reload
    fi
    
    log_success "防火墙配置完成"
}

# 运行健康检查
run_health_checks() {
    log_info "运行健康检查..."
    
    # 检查服务状态
    docker-compose ps
    
    # 检查端口监听
    netstat -tlnp | grep -E ':(80|443|3000|5432|6379|9090)'
    
    # 检查DNS解析
    dig +short $DOMAIN
    
    # 检查SSL证书
    echo | openssl s_client -servername $DOMAIN -connect $DOMAIN:443 2>/dev/null | openssl x509 -noout -dates
    
    log_success "健康检查完成"
}

# 显示部署信息
show_deployment_info() {
    log_success "=== X402生产环境部署完成 ==="
    echo ""
    echo "📱 应用访问地址:"
    echo "  前端应用: https://$DOMAIN"
    echo "  API服务: https://api.$DOMAIN"
    echo "  跨链桥服务: https://bridge.$DOMAIN"
    echo "  管理后台: https://admin.$DOMAIN"
    echo ""
    echo "📊 监控服务地址:"
    echo "  Prometheus: https://prometheus.$DOMAIN"
    echo "  Grafana: https://grafana.$DOMAIN (admin/$GRAFANA_ADMIN_PASSWORD)"
    echo "  AlertManager: https://alertmanager.$DOMAIN"
    echo ""
    echo "🔧 管理命令:"
    echo "  查看服务状态: docker-compose ps"
    echo "  查看日志: docker-compose logs -f [service_name]"
    echo "  重启服务: docker-compose restart [service_name]"
    echo "  更新SSL证书: ./scripts/ssl-manage.sh renew"
    echo ""
    echo "📝 重要文件:"
    echo "  环境配置: .env"
    echo "  SSL证书: ./ssl"
    echo "  监控配置: ./monitoring"
    echo "  日志文件: ./logs"
    echo ""
}

# 停止所有服务
stop_all_services() {
    log_info "停止所有服务..."
    
    docker-compose down
    docker-compose -f monitoring/docker-compose.monitoring.yml down
    
    log_success "所有服务已停止"
}

# 重启所有服务
restart_all_services() {
    log_info "重启所有服务..."
    
    docker-compose restart
    docker-compose -f monitoring/docker-compose.monitoring.yml restart
    
    log_success "所有服务已重启"
}

# 查看服务状态
show_service_status() {
    echo "=== 服务状态 ==="
    docker-compose ps
    echo ""
    echo "=== 监控服务状态 ==="
    docker-compose -f monitoring/docker-compose.monitoring.yml ps
}

# 主函数
case "$1" in
    "start")
        echo "=== X402生产环境一键部署 ==="
        echo "开始时间: $(date)"
        echo ""
        
        check_system_requirements
        create_directory_structure
        setup_environment
        setup_ssl_certificates
        start_core_services
        start_monitoring_services
        configure_firewall
        run_health_checks
        show_deployment_info
        
        log_success "部署完成！"
        ;;
    "stop")
        stop_all_services
        ;;
    "restart")
        restart_all_services
        ;;
    "status")
        show_service_status
        ;;
    "logs")
        if [ -n "$2" ]; then
            docker-compose logs -f "$2"
        else
            docker-compose logs -f
        fi
        ;;
    *)
        echo "用法: $0 {start|stop|restart|status|logs [service]}"
        echo ""
        echo "命令说明:"
        echo "  start   - 一键部署生产环境"
        echo "  stop    - 停止所有服务"
        echo "  restart - 重启所有服务"
        echo "  status  - 查看服务状态"
        echo "  logs    - 查看服务日志"
        exit 1
        ;;
esac
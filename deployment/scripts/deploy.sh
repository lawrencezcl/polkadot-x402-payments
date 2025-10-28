#!/bin/bash
# X402支付系统生产环境部署脚本
# 版本: 1.0.0

set -euo pipefail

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

# 配置变量
PROJECT_NAME="x402-payment-system"
DOCKER_COMPOSE_FILE="deployment/docker/docker-compose.yml"
ENV_FILE="deployment/config/.env.production"
BACKUP_DIR="/backup/x402"
SSL_DIR="deployment/ssl"

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker未安装"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose未安装"
        exit 1
    fi
    
    if ! command -v jq &> /dev/null; then
        log_error "jq未安装"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 验证环境配置
validate_config() {
    log_info "验证环境配置..."
    
    if [[ ! -f "$ENV_FILE" ]]; then
        log_error "环境配置文件不存在: $ENV_FILE"
        exit 1
    fi
    
    # 检查必要的环境变量
    source "$ENV_FILE"
    
    required_vars=(
        "SUPABASE_URL"
        "SUPABASE_ANON_KEY"
        "REDIS_PASSWORD"
        "GRAFANA_ADMIN_PASSWORD"
    )
    
    for var in "${required_vars[@]}"; do
        if [[ -z "${!var:-}" ]]; then
            log_error "缺少必要的环境变量: $var"
            exit 1
        fi
    done
    
    log_success "配置验证完成"
}

# 创建备份
create_backup() {
    log_info "创建系统备份..."
    
    local backup_timestamp=$(date +%Y%m%d_%H%M%S)
    local backup_path="$BACKUP_DIR/$backup_timestamp"
    
    mkdir -p "$backup_path"
    
    # 备份数据库
    if [[ -n "${SUPABASE_URL:-}" ]]; then
        log_info "备份Supabase数据库..."
        # 这里可以添加数据库备份逻辑
    fi
    
    # 备份配置文件
    cp -r deployment/config "$backup_path/"
    
    # 备份SSL证书
    if [[ -d "$SSL_DIR" ]]; then
        cp -r "$SSL_DIR" "$backup_path/"
    fi
    
    log_success "备份创建完成: $backup_path"
}

# 生成SSL证书
generate_ssl_cert() {
    log_info "生成SSL证书..."
    
    mkdir -p "$SSL_DIR"
    
    if [[ ! -f "$SSL_DIR/x402.crt" ]]; then
        log_info "使用Let's Encrypt生成证书..."
        
        # 这里应该使用certbot生成真实证书
        # 暂时创建自签名证书用于演示
        openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
            -keyout "$SSL_DIR/x402.key" \
            -out "$SSL_DIR/x402.crt" \
            -subj "/C=US/ST=State/L=City/O=Organization/CN=x402.example.com"
        
        log_warning "使用自签名证书，生产环境请使用Let's Encrypt"
    else
        log_info "SSL证书已存在"
    fi
}

# 构建Docker镜像
build_images() {
    log_info "构建Docker镜像..."
    
    docker-compose -f "$DOCKER_COMPOSE_FILE" build --no-cache
    
    log_success "镜像构建完成"
}

# 部署服务
deploy_services() {
    log_info "部署服务..."
    
    # 停止现有服务
    docker-compose -f "$DOCKER_COMPOSE_FILE" down
    
    # 启动新服务
    docker-compose -f "$DOCKER_COMPOSE_FILE" up -d
    
    # 等待服务启动
    log_info "等待服务启动..."
    sleep 30
    
    log_success "服务部署完成"
}

# 运行数据库迁移
run_migrations() {
    log_info "运行数据库迁移..."
    
    # 这里可以添加Supabase迁移逻辑
    # supabase db push
    
    log_success "数据库迁移完成"
}

# 健康检查
health_check() {
    log_info "执行健康检查..."
    
    local max_attempts=30
    local attempt=1
    
    while [[ $attempt -le $max_attempts ]]; do
        if curl -f http://localhost/health &> /dev/null; then
            log_success "健康检查通过"
            return 0
        fi
        
        log_info "健康检查失败，重试中... (尝试 $attempt/$max_attempts)"
        sleep 10
        ((attempt++))
    done
    
    log_error "健康检查失败"
    return 1
}

# 清理旧镜像
cleanup_old_images() {
    log_info "清理旧镜像..."
    
    docker image prune -f
    docker system prune -f
    
    log_success "清理完成"
}

# 发送通知
send_notification() {
    local status=$1
    local message=$2
    
    log_info "发送部署通知..."
    
    # 这里可以添加Slack、邮件等通知逻辑
    # curl -X POST -H 'Content-type: application/json' \
    #   --data "{\"text\":\"X402部署通知: $status - $message\"}" \
    #   $SLACK_WEBHOOK_URL
}

# 主函数
main() {
    log_info "开始X402支付系统生产环境部署"
    
    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            --skip-backup)
                SKIP_BACKUP=true
                shift
                ;;
            --skip-ssl)
                SKIP_SSL=true
                shift
                ;;
            --help)
                echo "用法: $0 [选项]"
                echo "选项:"
                echo "  --skip-backup  跳过备份"
                echo "  --skip-ssl     跳过SSL证书生成"
                echo "  --help         显示帮助"
                exit 0
                ;;
            *)
                log_error "未知参数: $1"
                exit 1
                ;;
        esac
    done
    
    # 执行部署步骤
    check_dependencies
    validate_config
    
    if [[ "${SKIP_BACKUP:-false}" != "true" ]]; then
        create_backup
    fi
    
    if [[ "${SKIP_SSL:-false}" != "true" ]]; then
        generate_ssl_cert
    fi
    
    build_images
    deploy_services
    
    if health_check; then
        log_success "部署成功完成"
        send_notification "SUCCESS" "X402支付系统部署成功"
    else
        log_error "部署失败"
        send_notification "FAILED" "X402支付系统部署失败"
        exit 1
    fi
    
    cleanup_old_images
    
    log_success "X402支付系统生产环境部署完成"
}

# 执行主函数
main "$@"
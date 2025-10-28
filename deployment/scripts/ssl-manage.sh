#!/bin/bash
# SSL证书管理脚本
# X402支付系统SSL证书自动化管理

set -euo pipefail

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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
DOMAIN="x402.example.com"
WWW_DOMAIN="www.x402.example.com"
EMAIL="admin@x402.example.com"
SSL_DIR="deployment/ssl"
LETSENCRYPT_DIR="/etc/letsencrypt"
CERTBOT_DOCKER="certbot/certbot:latest"

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker未安装"
        exit 1
    fi
    
    if ! command -v openssl &> /dev/null; then
        log_error "OpenSSL未安装"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 生成自签名证书（开发/测试用）
generate_self_signed() {
    log_info "生成自签名SSL证书..."
    
    mkdir -p "$SSL_DIR"
    
    # 生成私钥
    openssl genrsa -out "$SSL_DIR/x402.key" 2048
    
    # 生成证书签名请求
    openssl req -new -key "$SSL_DIR/x402.key" -out "$SSL_DIR/x402.csr" \
        -subj "/C=US/ST=State/L=City/O=X402/CN=$DOMAIN"
    
    # 生成自签名证书
    openssl x509 -req -days 365 -in "$SSL_DIR/x402.csr" \
        -signkey "$SSL_DIR/x402.key" -out "$SSL_DIR/x402.crt"
    
    # 清理CSR文件
    rm "$SSL_DIR/x402.csr"
    
    # 设置权限
    chmod 600 "$SSL_DIR/x402.key"
    chmod 644 "$SSL_DIR/x402.crt"
    
    log_success "自签名证书生成完成"
    log_warning "此证书仅用于开发和测试，生产环境请使用Let's Encrypt"
}

# 使用Let's Encrypt获取证书
get_letsencrypt_cert() {
    log_info "使用Let's Encrypt获取SSL证书..."
    
    # 检查域名是否可访问
    if ! curl -s --max-time 10 "http://$DOMAIN" > /dev/null; then
        log_error "域名 $DOMAIN 不可访问，请确保域名已正确配置DNS"
        exit 1
    fi
    
    # 创建临时Nginx配置用于验证
    local temp_config="/tmp/nginx-ssl.conf"
    cat > "$temp_config" << EOF
server {
    listen 80;
    server_name $DOMAIN $WWW_DOMAIN;
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
}
EOF
    
    # 运行Certbot
    docker run --rm \
        -v "$SSL_DIR:/etc/letsencrypt" \
        -v "/var/www/certbot:/var/www/certbot" \
        -v "$temp_config:/etc/nginx/conf.d/ssl.conf:ro" \
        $CERTBOT_DOCKER certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email $EMAIL \
        --agree-tos \
        --no-eff-email \
        --domains $DOMAIN,$WWW_DOMAIN
    
    # 检查证书是否生成成功
    if [[ -f "$SSL_DIR/live/$DOMAIN/fullchain.pem" ]]; then
        # 复制证书到部署目录
        cp "$SSL_DIR/live/$DOMAIN/fullchain.pem" "$SSL_DIR/x402.crt"
        cp "$SSL_DIR/live/$DOMAIN/privkey.pem" "$SSL_DIR/x402.key"
        
        # 设置权限
        chmod 600 "$SSL_DIR/x402.key"
        chmod 644 "$SSL_DIR/x402.crt"
        
        log_success "Let's Encrypt证书获取成功"
    else
        log_error "证书获取失败"
        exit 1
    fi
    
    # 清理临时文件
    rm "$temp_config"
}

# 续期证书
renew_cert() {
    log_info "续期SSL证书..."
    
    docker run --rm \
        -v "$SSL_DIR:/etc/letsencrypt" \
        $CERTBOT_DOCKER renew \
        --quiet \
        --post-hook "systemctl reload nginx"
    
    # 复制新证书
    if [[ -f "$SSL_DIR/live/$DOMAIN/fullchain.pem" ]]; then
        cp "$SSL_DIR/live/$DOMAIN/fullchain.pem" "$SSL_DIR/x402.crt"
        cp "$SSL_DIR/live/$DOMAIN/privkey.pem" "$SSL_DIR/x402.key"
        
        chmod 600 "$SSL_DIR/x402.key"
        chmod 644 "$SSL_DIR/x402.crt"
        
        log_success "证书续期成功"
    else
        log_error "证书续期失败"
        exit 1
    fi
}

# 检查证书状态
check_cert_status() {
    log_info "检查SSL证书状态..."
    
    if [[ ! -f "$SSL_DIR/x402.crt" ]]; then
        log_error "SSL证书文件不存在"
        return 1
    fi
    
    # 检查证书有效期
    local expiry_date=$(openssl x509 -in "$SSL_DIR/x402.crt" -noout -enddate | cut -d= -f2)
    local expiry_timestamp=$(date -d "$expiry_date" +%s)
    local current_timestamp=$(date +%s)
    local days_until_expiry=$(( (expiry_timestamp - current_timestamp) / 86400 ))
    
    log_info "证书过期时间: $expiry_date"
    log_info "距离过期还有: $days_until_expiry 天"
    
    if [[ $days_until_expiry -lt 30 ]]; then
        log_warning "证书将在 $days_until_expiry 天后过期，请及时续期"
        return 1
    else
        log_success "证书状态正常"
        return 0
    fi
}

# 验证证书
verify_cert() {
    log_info "验证SSL证书..."
    
    if [[ ! -f "$SSL_DIR/x402.crt" ]]; then
        log_error "SSL证书文件不存在"
        exit 1
    fi
    
    # 显示证书信息
    openssl x509 -in "$SSL_DIR/x402.crt" -text -noout | grep -E "(Subject:|Issuer:|Not Before:|Not After:|DNS:)"
    
    # 验证证书链
    if openssl verify -CAfile "$SSL_DIR/x402.crt" "$SSL_DIR/x402.crt" &> /dev/null; then
        log_success "证书链验证成功"
    else
        log_warning "证书链验证失败"
    fi
    
    # 测试SSL连接
    if openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" < /dev/null &> /dev/null; then
        log_success "SSL连接测试成功"
    else
        log_error "SSL连接测试失败"
    fi
}

# 备份证书
backup_cert() {
    log_info "备份SSL证书..."
    
    local backup_dir="deployment/ssl/backup/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$backup_dir"
    
    cp -r "$SSL_DIR"/* "$backup_dir/" 2>/dev/null || true
    
    log_success "证书备份完成: $backup_dir"
}

# 恢复证书
restore_cert() {
    local backup_path="$1"
    
    if [[ ! -d "$backup_path" ]]; then
        log_error "备份目录不存在: $backup_path"
        exit 1
    fi
    
    log_info "恢复SSL证书从: $backup_path"
    
    cp "$backup_path/x402.crt" "$SSL_DIR/"
    cp "$backup_path/x402.key" "$SSL_DIR/"
    
    chmod 600 "$SSL_DIR/x402.key"
    chmod 644 "$SSL_DIR/x402.crt"
    
    log_success "证书恢复完成"
}

# 列出可用备份
list_backups() {
    log_info "可用证书备份:"
    
    local backup_dir="deployment/ssl/backup"
    
    if [[ ! -d "$backup_dir" ]]; then
        log_info "没有找到备份目录"
        return
    fi
    
    for backup in "$backup_dir"/*/; do
        local backup_name=$(basename "$backup")
        local backup_time=$(date -r "$backup" '+%Y-%m-%d %H:%M:%S' 2>/dev/null || echo "未知时间")
        echo "  $backup_name ($backup_time)"
    done
}

# 显示帮助
show_help() {
    echo "SSL证书管理脚本"
    echo ""
    echo "用法: $0 <命令> [选项]"
    echo ""
    echo "命令:"
    echo "  generate-self-signed    生成自签名证书（开发/测试用）"
    echo "  get-letsencrypt         获取Let's Encrypt证书（生产用）"
    echo "  renew                   续期证书"
    echo  "  status                  检查证书状态"
    echo "  verify                  验证证书"
    echo "  backup                  备份证书"
    echo "  restore <备份路径>      恢复证书"
    echo "  list-backups            列出可用备份"
    echo "  help                    显示帮助"
    echo ""
    echo "示例:"
    echo "  $0 generate-self-signed"
    echo "  $0 get-letsencrypt"
    echo "  $0 status"
    echo "  $0 backup"
    echo "  $0 restore deployment/ssl/backup/20241028_120000"
}

# 主函数
main() {
    local command=${1:-}
    
    case $command in
        generate-self-signed)
            check_dependencies
            generate_self_signed
            ;;
        get-letsencrypt)
            check_dependencies
            get_letsencrypt_cert
            ;;
        renew)
            check_dependencies
            renew_cert
            ;;
        status)
            check_cert_status
            ;;
        verify)
            check_dependencies
            verify_cert
            ;;
        backup)
            check_dependencies
            backup_cert
            ;;
        restore)
            if [[ -z "${2:-}" ]]; then
                log_error "请指定备份路径"
                exit 1
            fi
            check_dependencies
            restore_cert "$2"
            ;;
        list-backups)
            list_backups
            ;;
        help|--help|-h)
            show_help
            ;;
        "")
            log_error "请指定命令"
            show_help
            exit 1
            ;;
        *)
            log_error "未知命令: $command"
            show_help
            exit 1
            ;;
    esac
}

# 执行主函数
main "$@"
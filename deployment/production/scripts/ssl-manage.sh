#!/bin/bash
# deployment/production/scripts/ssl-manage.sh

DOMAINS=(
    "x402.example.com"
    "api.x402.example.com"
    "bridge.x402.example.com"
    "admin.x402.example.com"
    "docs.x402.example.com"
)

EMAIL="admin@x402.example.com"
SSL_DIR="./ssl"
WEBROOT_DIR="./ssl-challenge"

# 创建目录
mkdir -p $SSL_DIR $WEBROOT_DIR

# 获取SSL证书
get_ssl_cert() {
    local domain=$1
    
    echo "获取 $domain 的SSL证书..."
    
    certbot certonly \
        --webroot \
        --webroot-path=$WEBROOT_DIR \
        --email $EMAIL \
        --agree-tos \
        --no-eff-email \
        --domains $domain \
        --keep-until-expiring
    
    if [ $? -eq 0 ]; then
        echo "✅ $domain 证书获取成功"
    else
        echo "❌ $domain 证书获取失败"
        return 1
    fi
}

# 续期所有证书
renew_all_certs() {
    echo "续期所有SSL证书..."
    certbot renew --quiet --no-self-upgrade
    
    if [ $? -eq 0 ]; then
        echo "✅ 所有证书续期成功"
    else
        echo "❌ 证书续期失败"
        return 1
    fi
}

# 检查证书过期时间
check_cert_expiry() {
    for domain in "${DOMAINS[@]}"; do
        local cert_file="/etc/letsencrypt/live/$domain/fullchain.pem"
        if [ -f "$cert_file" ]; then
            local expiry_date=$(openssl x509 -enddate -noout -in "$cert_file" | cut -d= -f2)
            local expiry_timestamp=$(date -d "$expiry_date" +%s)
            local current_timestamp=$(date +%s)
            local days_until_expiry=$(( (expiry_timestamp - current_timestamp) / 86400 ))
            
            echo "$domain: $days_until_expiry 天后过期"
            
            if [ $days_until_expiry -lt 30 ]; then
                echo "⚠️  $domain 证书将在30天内过期"
            fi
        else
            echo "❌ $domain 证书文件不存在"
        fi
    done
}

# 备份证书
backup_certificates() {
    local backup_dir="/backup/ssl/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$backup_dir"
    
    echo "备份SSL证书到 $backup_dir"
    cp -r /etc/letsencrypt "$backup_dir/"
    
    echo "✅ 证书备份完成"
}

# 恢复证书
restore_certificates() {
    local backup_dir=$1
    
    if [ -z "$backup_dir" ]; then
        echo "❌ 请指定备份目录"
        exit 1
    fi
    
    echo "从 $backup_dir 恢复SSL证书"
    cp -r "$backup_dir/letsencrypt" /etc/
    
    echo "✅ 证书恢复完成"
}

# 清理过期证书
cleanup_expired_certs() {
    echo "清理过期证书..."
    certbot delete
    
    echo "✅ 过期证书清理完成"
}

# 主函数
case "$1" in
    "get")
        for domain in "${DOMAINS[@]}"; do
            get_ssl_cert "$domain"
        done
        ;;
    "renew")
        renew_all_certs
        ;;
    "check")
        check_cert_expiry
        ;;
    "backup")
        backup_certificates
        ;;
    "restore")
        restore_certificates "$2"
        ;;
    "cleanup")
        cleanup_expired_certs
        ;;
    *)
        echo "用法: $0 {get|renew|check|backup|restore|cleanup}"
        echo "  get     - 获取所有域名证书"
        echo "  renew   - 续期所有证书"
        echo "  check   - 检查证书过期时间"
        echo "  backup  - 备份证书"
        echo "  restore - 恢复证书"
        echo "  cleanup - 清理过期证书"
        exit 1
        ;;
esac
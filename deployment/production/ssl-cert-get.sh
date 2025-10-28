#!/bin/bash

# SSL证书自动获取脚本
# 支持Let's Encrypt自动获取和续期
# 使用方法: ./ssl-cert-get.sh [域名] [邮箱] [webroot路径]

set -e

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

# 检查依赖
check_dependencies() {
    log_info "检查依赖工具..."
    
    if ! command -v certbot &> /dev/null; then
        log_error "Certbot未安装，请先安装Certbot"
        log_info "Ubuntu/Debian: sudo apt install certbot"
        log_info "CentOS/RHEL: sudo yum install certbot"
        log_info "或使用snap: sudo snap install --classic certbot"
        exit 1
    fi
    
    if ! command -v openssl &> /dev/null; then
        log_error "OpenSSL未安装，请先安装OpenSSL"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 检查域名DNS配置
check_domain_dns() {
    local domain=$1
    log_info "检查域名DNS配置: $domain"
    
    # 检查A记录
    local a_record=$(dig +short A "$domain" | head -1)
    if [ -z "$a_record" ]; then
        log_warning "域名 $domain 的A记录未配置或无法解析"
        read -p "是否继续？(y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    else
        log_info "域名 $domain A记录: $a_record"
    fi
    
    # 检查www子域名
    local www_record=$(dig +short CNAME "www.$domain" | head -1)
    if [ -n "$www_record" ]; then
        log_info "www.$domain CNAME记录: $www_record"
    fi
}

# 生成证书（standalone模式）
generate_cert_standalone() {
    local domain=$1
    local email=$2
    
    log_info "使用standalone模式生成证书..."
    log_warning "请确保80端口未被占用，Certbot将临时启动web服务器"
    
    certbot certonly \
        --standalone \
        --non-interactive \
        --agree-tos \
        --email "$email" \
        --domains "$domain,www.$domain" \
        --preferred-challenges http
}

# 生成证书（webroot模式）
generate_cert_webroot() {
    local domain=$1
    local email=$2
    local webroot=$3
    
    log_info "使用webroot模式生成证书..."
    
    if [ ! -d "$webroot" ]; then
        log_error "Webroot目录不存在: $webroot"
        exit 1
    fi
    
    certbot certonly \
        --webroot \
        --webroot-path="$webroot" \
        --non-interactive \
        --agree-tos \
        --email "$email" \
        --domains "$domain,www.$domain"
}

# 生成证书（nginx模式）
generate_cert_nginx() {
    local domain=$1
    local email=$2
    
    log_info "使用nginx模式生成证书..."
    
    certbot certonly \
        --nginx \
        --non-interactive \
        --agree-tos \
        --email "$email" \
        --domains "$domain,www.$domain"
}

# 生成证书（apache模式）
generate_cert_apache() {
    local domain=$1
    local email=$2
    
    log_info "使用apache模式生成证书..."
    
    certbot certonly \
        --apache \
        --non-interactive \
        --agree-tos \
        --email "$email" \
        --domains "$domain,www.$domain"
}

# 配置自动续期
setup_auto_renewal() {
    local domain=$1
    
    log_info "配置自动续期..."
    
    # 添加到crontab
    (crontab -l 2>/dev/null; echo "0 12 * * * /usr/bin/certbot renew --quiet") | crontab -
    
    # 创建续期脚本
    local renew_script="/etc/letsencrypt/renewal/${domain}.conf"
    if [ -f "$renew_script" ]; then
        # 添加post-hook重启web服务器
        sed -i '/post_hook/d' "$renew_script"
        echo "post_hook = systemctl reload nginx" >> "$renew_script"
        log_success "自动续期配置完成"
    fi
}

# 验证证书
verify_certificate() {
    local domain=$1
    
    log_info "验证证书..."
    
    local cert_path="/etc/letsencrypt/live/$domain/fullchain.pem"
    local key_path="/etc/letsencrypt/live/$domain/privkey.pem"
    
    if [ ! -f "$cert_path" ]; then
        log_error "证书文件不存在: $cert_path"
        return 1
    fi
    
    if [ ! -f "$key_path" ]; then
        log_error "私钥文件不存在: $key_path"
        return 1
    fi
    
    # 检查证书有效期
    local expiry_date=$(openssl x509 -in "$cert_path" -noout -enddate | cut -d= -f2)
    log_info "证书过期时间: $expiry_date"
    
    # 检查证书主题
    local subject=$(openssl x509 -in "$cert_path" -noout -subject | sed 's/subject=//')
    log_info "证书主题: $subject"
    
    # 检查证书SAN
    local san=$(openssl x509 -in "$cert_path" -noout -text | grep -A1 "Subject Alternative Name")
    log_info "SAN记录: $san"
    
    log_success "证书验证完成"
}

# 备份证书
backup_certificate() {
    local domain=$1
    local backup_dir="/root/ssl-backups/$(date +%Y%m%d)"
    
    log_info "备份证书到: $backup_dir"
    
    mkdir -p "$backup_dir"
    
    if [ -d "/etc/letsencrypt/live/$domain" ]; then
        cp -r "/etc/letsencrypt/live/$domain" "$backup_dir/"
        cp -r "/etc/letsencrypt/archive/$domain" "$backup_dir/" 2>/dev/null || true
        
        log_success "证书备份完成"
    else
        log_error "证书目录不存在"
    fi
}

# 手动续期证书
renew_certificate() {
    local domain=$1
    
    log_info "手动续期证书: $domain"
    
    # 测试续期
    certbot renew --dry-run --cert-name "$domain"
    
    if [ $? -eq 0 ]; then
        log_success "续期测试成功，执行实际续期"
        certbot renew --cert-name "$domain"
        log_success "证书续期完成"
    else
        log_error "续期测试失败"
        return 1
    fi
}

# 吊销证书
revoke_certificate() {
    local domain=$1
    
    log_warning "即将吊销证书: $domain"
    read -p "确认吊销证书？(y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "操作已取消"
        return
    fi
    
    certbot revoke --cert-name "$domain"
    log_success "证书已吊销"
}

# 生成证书信息报告
generate_report() {
    local domain=$1
    
    log_info "生成证书信息报告..."
    
    local cert_path="/etc/letsencrypt/live/$domain/fullchain.pem"
    local report_file="/tmp/ssl-cert-report-$(date +%Y%m%d-%H%M%S).txt"
    
    {
        echo "SSL证书信息报告"
        echo "生成时间: $(date)"
        echo "域名: $domain"
        echo "================================"
        
        if [ -f "$cert_path" ]; then
            echo "证书文件: $cert_path"
            echo "证书序列号: $(openssl x509 -in "$cert_path" -noout -serial)"
            echo "证书版本: $(openssl x509 -in "$cert_path" -noout -text | grep "Version" | head -1)"
            echo "签名算法: $(openssl x509 -in "$cert_path" -noout -text | grep "Signature Algorithm" | head -1)"
            echo "颁发者: $(openssl x509 -in "$cert_path" -noout -issuer | sed 's/issuer=//')"
            echo "主题: $(openssl x509 -in "$cert_path" -noout -subject | sed 's/subject=//')"
            echo "有效期开始: $(openssl x509 -in "$cert_path" -noout -startdate | cut -d= -f2)"
            echo "有效期结束: $(openssl x509 -in "$cert_path" -noout -enddate | cut -d= -f2)"
            echo "公钥长度: $(openssl x509 -in "$cert_path" -noout -text | grep "Public-Key" | head -1)"
            echo "SAN记录: $(openssl x509 -in "$cert_path" -noout -text | grep -A1 "Subject Alternative Name" | tail -1)"
        else
            echo "证书文件不存在"
        fi
    } > "$report_file"
    
    log_success "报告已生成: $report_file"
    cat "$report_file"
}

# 显示帮助信息
show_help() {
    echo "SSL证书自动获取脚本"
    echo ""
    echo "用法: $0 [选项] [域名] [邮箱] [webroot路径]"
    echo ""
    echo "选项:"
    echo "  -h, --help              显示帮助信息"
    echo "  -m, --mode MODE         指定模式: standalone, webroot, nginx, apache"
    echo "  -r, --renew             续期现有证书"
    echo "  -v, --verify            验证证书"
    echo "  -b, --backup            备份证书"
    echo "  -d, --revoke            吊销证书"
    echo "  -i, --info              显示证书信息"
    echo "  -t, --test              测试续期"
    echo ""
    echo "示例:"
    echo "  $0 example.com admin@example.com /var/www/html"
    echo "  $0 -m nginx example.com admin@example.com"
    echo "  $0 -r example.com"
    echo "  $0 -v example.com"
    echo ""
}

# 主函数
main() {
    local domain=""
    local email=""
    local webroot=""
    local mode="webroot"
    local action="generate"
    
    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -m|--mode)
                mode="$2"
                shift 2
                ;;
            -r|--renew)
                action="renew"
                shift
                ;;
            -v|--verify)
                action="verify"
                shift
                ;;
            -b|--backup)
                action="backup"
                shift
                ;;
            -d|--revoke)
                action="revoke"
                shift
                ;;
            -i|--info)
                action="info"
                shift
                ;;
            -t|--test)
                action="test"
                shift
                ;;
            *)
                if [ -z "$domain" ]; then
                    domain="$1"
                elif [ -z "$email" ]; then
                    email="$1"
                elif [ -z "$webroot" ]; then
                    webroot="$1"
                fi
                shift
                ;;
        esac
    done
    
    # 检查必要参数
    if [ -z "$domain" ]; then
        log_error "请指定域名"
        show_help
        exit 1
    fi
    
    # 检查依赖
    check_dependencies
    
    case $action in
        generate)
            if [ -z "$email" ]; then
                log_error "请指定邮箱地址"
                exit 1
            fi
            
            check_domain_dns "$domain"
            
            case $mode in
                standalone)
                    generate_cert_standalone "$domain" "$email"
                    ;;
                webroot)
                    if [ -z "$webroot" ]; then
                        log_error "webroot模式需要指定webroot路径"
                        exit 1
                    fi
                    generate_cert_webroot "$domain" "$email" "$webroot"
                    ;;
                nginx)
                    generate_cert_nginx "$domain" "$email"
                    ;;
                apache)
                    generate_cert_apache "$domain" "$email"
                    ;;
                *)
                    log_error "不支持的模式: $mode"
                    exit 1
                    ;;
            esac
            
            verify_certificate "$domain"
            setup_auto_renewal "$domain"
            backup_certificate "$domain"
            ;;
        renew)
            renew_certificate "$domain"
            ;;
        verify)
            verify_certificate "$domain"
            ;;
        backup)
            backup_certificate "$domain"
            ;;
        revoke)
            revoke_certificate "$domain"
            ;;
        info)
            generate_report "$domain"
            ;;
        test)
            certbot renew --dry-run --cert-name "$domain"
            ;;
        *)
            log_error "不支持的操作: $action"
            exit 1
            ;;
    esac
    
    log_success "操作完成"
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
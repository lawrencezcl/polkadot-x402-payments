#!/bin/bash

# SSL证书管理工具
# 提供证书查看、续期、监控、备份等功能
# 使用方法: ./ssl-manager.sh [命令] [参数]

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 配置变量
SSL_DIR="/etc/letsencrypt/live"
BACKUP_DIR="/root/ssl-backups"
LOG_FILE="/var/log/ssl-manager.log"
MONITOR_INTERVAL=3600  # 1小时

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$LOG_FILE"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$LOG_FILE"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$LOG_FILE"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$LOG_FILE"
}

# 初始化
init() {
    # 创建必要的目录
    mkdir -p "$BACKUP_DIR"
    mkdir -p "$(dirname "$LOG_FILE")"
    
    # 设置日志文件权限
    touch "$LOG_FILE"
    chmod 600 "$LOG_FILE"
    
    log_info "SSL证书管理工具初始化完成"
}

# 显示所有证书
list_certificates() {
    log_info "获取证书列表..."
    
    if [ ! -d "$SSL_DIR" ]; then
        log_error "SSL目录不存在: $SSL_DIR"
        return 1
    fi
    
    echo -e "${CYAN}=== SSL证书列表 ===${NC}"
    echo -e "${PURPLE}域名${NC}\t${PURPLE}状态${NC}\t${PURPLE}过期时间${NC}\t${PURPLE}剩余天数${NC}"
    echo "----------------------------------------"
    
    for cert_dir in "$SSL_DIR"/*/; do
        if [ -d "$cert_dir" ]; then
            local domain=$(basename "$cert_dir")
            local cert_file="$cert_dir/fullchain.pem"
            
            if [ -f "$cert_file" ]; then
                # 获取证书信息
                local expiry_date=$(openssl x509 -in "$cert_file" -noout -enddate 2>/dev/null | cut -d= -f2)
                local expiry_timestamp=$(date -d "$expiry_date" +%s 2>/dev/null || echo "0")
                local current_timestamp=$(date +%s)
                local days_left=$(( (expiry_timestamp - current_timestamp) / 86400 ))
                
                # 判断状态
                local status="正常"
                local status_color="$GREEN"
                if [ "$days_left" -lt 30 ]; then
                    status="即将过期"
                    status_color="$YELLOW"
                fi
                if [ "$days_left" -lt 7 ]; then
                    status="紧急"
                    status_color="$RED"
                fi
                if [ "$days_left" -lt 0 ]; then
                    status="已过期"
                    status_color="$RED"
                fi
                
                printf "%-30s %-10s %-20s %-10s\n" \
                    "$domain" \
                    "$(echo -e "${status_color}${status}${NC}")" \
                    "$expiry_date" \
                    "$days_left 天"
            else
                printf "%-30s %-10s %-20s %-10s\n" \
                    "$domain" \
                    "$(echo -e "${RED}文件缺失${NC}")" \
                    "N/A" \
                    "N/A"
            fi
        fi
    done
}

# 显示证书详细信息
show_certificate_info() {
    local domain=$1
    
    if [ -z "$domain" ]; then
        log_error "请指定域名"
        return 1
    fi
    
    local cert_file="$SSL_DIR/$domain/fullchain.pem"
    local key_file="$SSL_DIR/$domain/privkey.pem"
    
    if [ ! -f "$cert_file" ]; then
        log_error "证书文件不存在: $cert_file"
        return 1
    fi
    
    echo -e "${CYAN}=== 证书详细信息: $domain ===${NC}"
    echo
    
    # 基本信息
    echo -e "${PURPLE}基本信息:${NC}"
    echo "证书文件: $cert_file"
    echo "私钥文件: $key_file"
    echo "序列号: $(openssl x509 -in "$cert_file" -noout -serial)"
    echo "版本: $(openssl x509 -in "$cert_file" -noout -text | grep "Version" | head -1 | awk '{print $3}')"
    echo "签名算法: $(openssl x509 -in "$cert_file" -noout -text | grep "Signature Algorithm" | head -1 | awk '{print $3}')"
    echo
    
    # 颁发者信息
    echo -e "${PURPLE}颁发者:${NC}"
    echo "$(openssl x509 -in "$cert_file" -noout -issuer | sed 's/issuer=//')"
    echo
    
    # 主题信息
    echo -e "${PURPLE}主题:${NC}"
    echo "$(openssl x509 -in "$cert_file" -noout -subject | sed 's/subject=//')"
    echo
    
    # 有效期
    echo -e "${PURPLE}有效期:${NC}"
    local start_date=$(openssl x509 -in "$cert_file" -noout -startdate | cut -d= -f2)
    local end_date=$(openssl x509 -in "$cert_file" -noout -enddate | cut -d= -f2)
    echo "开始时间: $start_date"
    echo "结束时间: $end_date"
    
    local expiry_timestamp=$(date -d "$end_date" +%s 2>/dev/null || echo "0")
    local current_timestamp=$(date +%s)
    local days_left=$(( (expiry_timestamp - current_timestamp) / 86400 ))
    echo "剩余天数: $days_left"
    echo
    
    # 公钥信息
    echo -e "${PURPLE}公钥信息:${NC}"
    echo "$(openssl x509 -in "$cert_file" -noout -text | grep "Public-Key" | head -1)"
    echo
    
    # SAN记录
    echo -e "${PURPLE}SAN记录:${NC}"
    openssl x509 -in "$cert_file" -noout -text | grep -A1 "Subject Alternative Name" | tail -1
    echo
    
    # 证书用途
    echo -e "${PURPLE}证书用途:${NC}"
    local key_usage=$(openssl x509 -in "$cert_file" -noout -text | grep -A1 "Key Usage" | tail -1)
    local ext_key_usage=$(openssl x509 -in "$cert_file" -noout -text | grep -A1 "Extended Key Usage" | tail -1)
    echo "Key Usage: $key_usage"
    echo "Extended Key Usage: $ext_key_usage"
    echo
    
    # 证书链
    echo -e "${PURPLE}证书链:${NC}"
    local chain_count=$(openssl crl2pkcs7 -nocrl -certfile "$cert_file" | openssl pkcs7 -print_certs -noout 2>/dev/null | grep "subject=" | wc -l)
    echo "证书链长度: $chain_count"
}

# 验证证书
verify_certificate() {
    local domain=$1
    
    if [ -z "$domain" ]; then
        log_error "请指定域名"
        return 1
    fi
    
    local cert_file="$SSL_DIR/$domain/fullchain.pem"
    
    if [ ! -f "$cert_file" ]; then
        log_error "证书文件不存在: $cert_file"
        return 1
    fi
    
    log_info "验证证书: $domain"
    
    # 验证证书格式
    if openssl x509 -in "$cert_file" -noout -text >/dev/null 2>&1; then
        log_success "证书格式验证通过"
    else
        log_error "证书格式验证失败"
        return 1
    fi
    
    # 验证证书有效期
    local expiry_date=$(openssl x509 -in "$cert_file" -noout -enddate | cut -d= -f2)
    local expiry_timestamp=$(date -d "$expiry_date" +%s 2>/dev/null || echo "0")
    local current_timestamp=$(date +%s)
    
    if [ "$expiry_timestamp" -gt "$current_timestamp" ]; then
        local days_left=$(( (expiry_timestamp - current_timestamp) / 86400 ))
        log_success "证书有效，剩余 $days_left 天"
    else
        log_error "证书已过期"
        return 1
    fi
    
    # 验证私钥匹配
    local key_file="$SSL_DIR/$domain/privkey.pem"
    if [ -f "$key_file" ]; then
        local cert_modulus=$(openssl x509 -noout -modulus -in "$cert_file" 2>/dev/null)
        local key_modulus=$(openssl rsa -noout -modulus -in "$key_file" 2>/dev/null)
        
        if [ "$cert_modulus" = "$key_modulus" ]; then
            log_success "证书与私钥匹配"
        else
            log_error "证书与私钥不匹配"
            return 1
        fi
    fi
    
    # 测试HTTPS连接
    log_info "测试HTTPS连接..."
    if curl -s --max-time 10 "https://$domain" >/dev/null 2>&1; then
        log_success "HTTPS连接测试成功"
    else
        log_warning "HTTPS连接测试失败"
    fi
}

# 续期证书
renew_certificate() {
    local domain=$1
    
    if [ -z "$domain" ]; then
        log_error "请指定域名"
        return 1
    fi
    
    log_info "开始续期证书: $domain"
    
    # 测试续期
    log_info "执行续期测试..."
    if certbot renew --dry-run --cert-name "$domain" >/dev/null 2>&1; then
        log_success "续期测试通过"
    else
        log_error "续期测试失败"
        return 1
    fi
    
    # 执行实际续期
    log_info "执行实际续期..."
    if certbot renew --cert-name "$domain" >/dev/null 2>&1; then
        log_success "证书续期成功"
        
        # 验证新证书
        verify_certificate "$domain"
        
        # 重新加载web服务器
        reload_webserver
        
        # 发送通知
        send_notification "证书续期成功" "域名: $domain"
    else
        log_error "证书续期失败"
        send_notification "证书续期失败" "域名: $domain"
        return 1
    fi
}

# 批量续期证书
renew_all_certificates() {
    log_info "开始批量续期所有证书..."
    
    local renewed_count=0
    local failed_count=0
    
    for cert_dir in "$SSL_DIR"/*/; do
        if [ -d "$cert_dir" ]; then
            local domain=$(basename "$cert_dir")
            
            # 检查是否需要续期（剩余天数小于30）
            local cert_file="$cert_dir/fullchain.pem"
            if [ -f "$cert_file" ]; then
                local expiry_date=$(openssl x509 -in "$cert_file" -noout -enddate | cut -d= -f2)
                local expiry_timestamp=$(date -d "$expiry_date" +%s 2>/dev/null || echo "0")
                local current_timestamp=$(date +%s)
                local days_left=$(( (expiry_timestamp - current_timestamp) / 86400 ))
                
                if [ "$days_left" -lt 30 ]; then
                    log_info "证书 $domain 剩余 $days_left 天，开始续期..."
                    if renew_certificate "$domain"; then
                        ((renewed_count++))
                    else
                        ((failed_count++))
                    fi
                else
                    log_info "证书 $domain 剩余 $days_left 天，暂不需要续期"
                fi
            fi
        fi
    done
    
    log_success "批量续期完成: 成功 $renewed_count 个，失败 $failed_count 个"
}

# 备份证书
backup_certificate() {
    local domain=$1
    
    if [ -z "$domain" ]; then
        log_error "请指定域名"
        return 1
    fi
    
    local backup_dir="$BACKUP_DIR/$(date +%Y%m%d-%H%M%S)"
    local cert_dir="$SSL_DIR/$domain"
    
    if [ ! -d "$cert_dir" ]; then
        log_error "证书目录不存在: $cert_dir"
        return 1
    fi
    
    log_info "备份证书到: $backup_dir"
    
    mkdir -p "$backup_dir"
    
    # 备份证书文件
    cp -r "$cert_dir" "$backup_dir/"
    
    # 备份存档文件
    if [ -d "/etc/letsencrypt/archive/$domain" ]; then
        cp -r "/etc/letsencrypt/archive/$domain" "$backup_dir/"
    fi
    
    # 备份配置文件
    if [ -f "/etc/letsencrypt/renewal/$domain.conf" ]; then
        cp "/etc/letsencrypt/renewal/$domain.conf" "$backup_dir/"
    fi
    
    # 创建备份清单
    {
        echo "SSL证书备份清单"
        echo "备份时间: $(date)"
        echo "域名: $domain"
        echo "备份目录: $backup_dir"
        echo "================================"
        find "$backup_dir" -type f | sort
    } > "$backup_dir/backup-manifest.txt"
    
    log_success "证书备份完成"
}

# 批量备份证书
backup_all_certificates() {
    log_info "开始批量备份所有证书..."
    
    local backup_count=0
    
    for cert_dir in "$SSL_DIR"/*/; do
        if [ -d "$cert_dir" ]; then
            local domain=$(basename "$cert_dir")
            backup_certificate "$domain"
            ((backup_count++))
        fi
    done
    
    log_success "批量备份完成，共备份 $backup_count 个证书"
}

# 清理过期备份
cleanup_old_backups() {
    local days=${1:-30}
    
    log_info "清理 $days 天前的备份文件..."
    
    local deleted_count=0
    
    find "$BACKUP_DIR" -type d -mtime +$days -exec rm -rf {} + 2>/dev/null || true
    deleted_count=$(find "$BACKUP_DIR" -type d -mtime +$days | wc -l)
    
    log_success "清理完成，删除 $deleted_count 个过期备份"
}

# 监控证书状态
monitor_certificates() {
    log_info "开始监控证书状态..."
    
    local alert_count=0
    
    for cert_dir in "$SSL_DIR"/*/; do
        if [ -d "$cert_dir" ]; then
            local domain=$(basename "$cert_dir")
            local cert_file="$cert_dir/fullchain.pem"
            
            if [ -f "$cert_file" ]; then
                local expiry_date=$(openssl x509 -in "$cert_file" -noout -enddate | cut -d= -f2)
                local expiry_timestamp=$(date -d "$expiry_date" +%s 2>/dev/null || echo "0")
                local current_timestamp=$(date +%s)
                local days_left=$(( (expiry_timestamp - current_timestamp) / 86400 ))
                
                if [ "$days_left" -lt 30 ]; then
                    local message="证书 $domain 剩余 $days_left 天即将过期"
                    log_warning "$message"
                    send_notification "证书即将过期" "$message"
                    ((alert_count++))
                fi
                
                if [ "$days_left" -lt 7 ]; then
                    local urgent_message="证书 $domain 剩余 $days_left 天，紧急需要续期"
                    log_error "$urgent_message"
                    send_notification "证书紧急过期" "$urgent_message"
                fi
            fi
        fi
    done
    
    if [ "$alert_count" -eq 0 ]; then
        log_success "所有证书状态正常"
    else
        log_warning "发现 $alert_count 个证书需要关注"
    fi
}

# 重新加载web服务器
reload_webserver() {
    log_info "重新加载web服务器..."
    
    # 尝试重新加载nginx
    if systemctl is-active --quiet nginx; then
        systemctl reload nginx
        log_success "Nginx重新加载完成"
    fi
    
    # 尝试重新加载apache
    if systemctl is-active --quiet apache2; then
        systemctl reload apache2
        log_success "Apache重新加载完成"
    fi
}

# 发送通知
send_notification() {
    local subject=$1
    local message=$2
    
    # 这里可以集成邮件、钉钉、微信等通知方式
    log_info "通知: $subject - $message"
    
    # 示例：发送邮件通知（需要配置mailx）
    # echo "$message" | mail -s "[SSL监控] $subject" admin@example.com
}

# 生成证书状态报告
generate_report() {
    local output_file="/tmp/ssl-status-report-$(date +%Y%m%d-%H%M%S).txt"
    
    log_info "生成证书状态报告: $output_file"
    
    {
        echo "SSL证书状态报告"
        echo "生成时间: $(date)"
        echo "================================"
        echo
        
        # 总体统计
        local total_certs=$(find "$SSL_DIR" -maxdepth 1 -type d | wc -l)
        echo "总证书数量: $((total_certs - 1))"
        echo
        
        # 证书列表
        echo "证书详情:"
        echo "----------------------------------------"
        
        for cert_dir in "$SSL_DIR"/*/; do
            if [ -d "$cert_dir" ]; then
                local domain=$(basename "$cert_dir")
                local cert_file="$cert_dir/fullchain.pem"
                
                if [ -f "$cert_file" ]; then
                    local expiry_date=$(openssl x509 -in "$cert_file" -noout -enddate | cut -d= -f2)
                    local expiry_timestamp=$(date -d "$expiry_date" +%s 2>/dev/null || echo "0")
                    local current_timestamp=$(date +%s")
                    local days_left=$(( (expiry_timestamp - current_timestamp) / 86400 ))
                    
                    echo "域名: $domain"
                    echo "过期时间: $expiry_date"
                    echo "剩余天数: $days_left"
                    echo "状态: $([ "$days_left" -lt 7 ] && echo "紧急" || [ "$days_left" -lt 30 ] && echo "警告" || echo "正常")"
                    echo "----------------------------------------"
                fi
            fi
        done
        
        # 备份信息
        echo
        echo "备份信息:"
        echo "备份目录: $BACKUP_DIR"
        local backup_count=$(find "$BACKUP_DIR" -maxdepth 1 -type d | wc -l)
        echo "备份数量: $((backup_count - 1))"
        
        # 最近的备份
        echo "最近的备份:"
        ls -lt "$BACKUP_DIR" | head -5
    } > "$output_file"
    
    log_success "报告已生成: $output_file"
    cat "$output_file"
}

# 显示帮助信息
show_help() {
    echo "SSL证书管理工具"
    echo ""
    echo "用法: $0 <命令> [参数]"
    echo ""
    echo "命令:"
    echo "  list                    列出所有证书"
    echo "  info <域名>             显示证书详细信息"
    echo "  verify <域名>           验证证书"
    echo "  renew <域名>            续期指定证书"
    echo "  renew-all               续期所有证书"
    echo "  backup <域名>           备份指定证书"
    echo "  backup-all              备份所有证书"
    echo "  monitor                 监控证书状态"
    echo "  cleanup [天数]          清理过期备份（默认30天）"
    echo "  report                  生成状态报告"
    echo "  reload                  重新加载web服务器"
    echo "  help                    显示帮助信息"
    echo ""
    echo "示例:"
    echo "  $0 list"
    echo "  $0 info example.com"
    echo "  $0 verify example.com"
    echo "  $0 renew example.com"
    echo "  $0 backup example.com"
    echo "  $0 monitor"
    echo "  $0 cleanup 30"
    echo ""
}

# 主函数
main() {
    local command=$1
    shift || true
    
    # 初始化
    init
    
    case "$command" in
        list)
            list_certificates
            ;;
        info)
            show_certificate_info "$1"
            ;;
        verify)
            verify_certificate "$1"
            ;;
        renew)
            renew_certificate "$1"
            ;;
        renew-all)
            renew_all_certificates
            ;;
        backup)
            backup_certificate "$1"
            ;;
        backup-all)
            backup_all_certificates
            ;;
        monitor)
            monitor_certificates
            ;;
        cleanup)
            cleanup_old_backups "${1:-30}"
            ;;
        report)
            generate_report
            ;;
        reload)
            reload_webserver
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

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
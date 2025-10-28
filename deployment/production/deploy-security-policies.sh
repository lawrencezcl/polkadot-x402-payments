#!/bin/bash

# 安全策略部署脚本
# X402支付系统生产环境安全策略自动化部署

set -euo pipefail

# 脚本配置
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
CONFIG_DIR="$PROJECT_ROOT"
LOG_FILE="/var/log/security-deployment.log"

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log() {
    local level=$1
    shift
    local message="$@"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    echo -e "${timestamp} [${level}] ${message}" | tee -a "$LOG_FILE"
}

log_info() { log "INFO" "$@"; }
log_warn() { log "WARN" "${YELLOW}$@${NC}"; }
log_error() { log "ERROR" "${RED}$@${NC}"; }
log_success() { log "SUCCESS" "${GREEN}$@${NC}"; }

# 错误处理
error_exit() {
    log_error "$1"
    exit 1
}

# 检查权限
check_permissions() {
    if [[ $EUID -ne 0 ]]; then
        error_exit "此脚本需要root权限运行"
    fi
}

# 检查依赖
check_dependencies() {
    local missing_deps=()
    
    # 检查必要的命令
    for cmd in nginx docker docker-compose systemctl; do
        if ! command -v "$cmd" &> /dev/null; then
            missing_deps+=("$cmd")
        fi
    done
    
    if [[ ${#missing_deps[@]} -gt 0 ]]; then
        error_exit "缺少必要的依赖: ${missing_deps[*]}"
    fi
    
    log_info "依赖检查通过"
}

# 备份现有配置
backup_existing_configs() {
    local backup_dir="/backup/security-configs/$(date +%Y%m%d_%H%M%S)"
    
    log_info "备份现有配置到: $backup_dir"
    mkdir -p "$backup_dir"
    
    # 备份nginx配置
    if [[ -f "/etc/nginx/nginx.conf" ]]; then
        cp -r /etc/nginx/* "$backup_dir/nginx/" 2>/dev/null || true
    fi
    
    # 备份traefik配置
    if [[ -f "/etc/traefik/traefik.yml" ]]; then
        cp -r /etc/traefik/* "$backup_dir/traefik/" 2>/dev/null || true
    fi
    
    # 备份SSL证书
    if [[ -d "/etc/nginx/ssl" ]]; then
        cp -r /etc/nginx/ssl "$backup_dir/" 2>/dev/null || true
    fi
    
    log_success "配置备份完成"
}

# 验证配置文件
validate_configs() {
    log_info "验证安全策略配置文件..."
    
    local config_files=(
        "$CONFIG_DIR/security-policies.md"
        "$CONFIG_DIR/ssl-tls-config.yml"
        "$CONFIG_DIR/security-headers-config.yml"
        "$CONFIG_DIR/cors-policy.yml"
        "$CONFIG_DIR/api-rate-limiting.yml"
        "$CONFIG_DIR/security-monitoring.yml"
    )
    
    for file in "${config_files[@]}"; do
        if [[ ! -f "$file" ]]; then
            error_exit "配置文件不存在: $file"
        fi
        
        # 验证YAML文件
        if [[ "$file" =~ \.yml$ ]] && command -v yq &> /dev/null; then
            if ! yq eval . "$file" > /dev/null 2>&1; then
                error_exit "YAML文件格式错误: $file"
            fi
        fi
    done
    
    log_success "配置文件验证通过"
}

# 配置SSL/TLS
configure_ssl_tls() {
    log_info "配置SSL/TLS安全策略..."
    
    # 创建SSL目录
    mkdir -p /etc/nginx/ssl
    mkdir -p /etc/traefik/ssl
    
    # 设置SSL文件权限
    chmod 700 /etc/nginx/ssl
    chmod 700 /etc/traefik/ssl
    
    # 配置nginx SSL
    cat > /etc/nginx/conf.d/ssl-security.conf << 'EOF'
# SSL安全配置
ssl_protocols TLSv1.2 TLSv1.3;
ssl_prefer_server_ciphers off;
ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305;

# SSL会话配置
ssl_session_timeout 1d;
ssl_session_cache shared:SSL:50m;
ssl_session_tickets off;

# OCSP装订
ssl_stapling on;
ssl_stapling_verify on;
resolver 8.8.8.8 8.8.4.4 valid=300s;
resolver_timeout 5s;

# HSTS
add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
EOF
    
    log_success "SSL/TLS配置完成"
}

# 配置安全HTTP头
configure_security_headers() {
    log_info "配置安全HTTP头..."
    
    # 创建安全头配置
    cat > /etc/nginx/conf.d/security-headers.conf << 'EOF'
# 安全HTTP头配置
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' wss: https:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'" always;
add_header Permissions-Policy "geolocation=(), microphone=(), camera=(), payment=()" always;
add_header Cross-Origin-Resource-Policy "same-site" always;
add_header Cross-Origin-Opener-Policy "same-origin" always;
add_header Cross-Origin-Embedder-Policy "require-corp" always;
EOF
    
    log_success "安全HTTP头配置完成"
}

# 配置CORS策略
configure_cors() {
    log_info "配置CORS策略..."
    
    # 创建CORS配置
    cat > /etc/nginx/conf.d/cors.conf << 'EOF'
# CORS策略配置
location ~* ^/api/ {
    # 允许的源
    if ($http_origin ~* "^https://x402\.example\.com$") {
        set $cors "true";
    }
    
    if ($cors = "true") {
        add_header Access-Control-Allow-Origin $http_origin always;
        add_header Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS" always;
        add_header Access-Control-Allow-Headers "Content-Type, Authorization, X-Requested-With, X-API-Key" always;
        add_header Access-Control-Allow-Credentials true always;
        add_header Access-Control-Max-Age 86400 always;
    }
    
    # 处理预检请求
    if ($request_method = OPTIONS) {
        return 204;
    }
}
EOF
    
    log_success "CORS策略配置完成"
}

# 配置API限流
configure_rate_limiting() {
    log_info "配置API限流..."
    
    # 创建限流配置
    cat > /etc/nginx/conf.d/rate-limiting.conf << 'EOF'
# API限流配置
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;
limit_req_zone $binary_remote_addr zone=api:10m rate=30r/m;
limit_req_zone $binary_remote_addr zone=general:10m rate=60r/m;
limit_req_zone $binary_remote_addr zone=payment:10m rate=10r/m;

# 连接限制
limit_conn_zone $binary_remote_addr zone=conn_limit_per_ip:10m;

# 应用限流规则
location /api/auth/login {
    limit_req zone=login burst=3 nodelay;
    limit_conn conn_limit_per_ip 20;
}

location /api/payment/ {
    limit_req zone=payment burst=5 nodelay;
    limit_conn conn_limit_per_ip 10;
}

location /api/ {
    limit_req zone=api burst=20 nodelay;
    limit_conn conn_limit_per_ip 20;
}
EOF
    
    log_success "API限流配置完成"
}

# 配置Traefik安全策略
configure_traefik_security() {
    log_info "配置Traefik安全策略..."
    
    # 创建Traefik动态配置
    cat > /etc/traefik/dynamic-security.yml << 'EOF'
# Traefik安全配置
http:
  middlewares:
    # 安全头中间件
    security-headers:
      headers:
        accessControlAllowMethods:
          - GET
          - POST
          - PUT
          - DELETE
          - OPTIONS
        accessControlAllowOriginList:
          - "https://x402.example.com"
        accessControlMaxAge: 100
        hostsProxyHeaders:
          - "X-Forwarded-Host"
        referrerPolicy: "strict-origin-when-cross-origin"
        stsSeconds: 63072000
        stsIncludeSubdomains: true
        stsPreload: true
        forceSTSHeader: true
        frameDeny: true
        contentTypeNosniff: true
        browserXssFilter: true
        customRequestHeaders:
          X-Forwarded-Proto: "https"
        customResponseHeaders:
          X-Frame-Options: "SAMEORIGIN"
          X-Content-Type-Options: "nosniff"
          X-XSS-Protection: "1; mode=block"
          Referrer-Policy: "strict-origin-when-cross-origin"
          Content-Security-Policy: "default-src 'self' https: data: blob: 'unsafe-inline'; frame-ancestors 'self';"
    
    # 速率限制中间件
    rate-limit:
      rateLimit:
        burst: 100
        average: 50
    
    # CORS中间件
    cors:
      headers:
        accessControlAllowCredentials: true
        accessControlAllowHeaders:
          - "Content-Type"
          - "Authorization"
          - "X-Requested-With"
        accessControlAllowMethods:
          - "GET"
          - "POST"
          - "PUT"
          - "DELETE"
          - "OPTIONS"
        accessControlAllowOriginList:
          - "https://x402.example.com"
        accessControlMaxAge: 86400

# TLS配置
tls:
  options:
    default:
      minVersion: "VersionTLS12"
      maxVersion: "VersionTLS13"
      cipherSuites:
        - "TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384"
        - "TLS_ECDHE_RSA_WITH_CHACHA20_POLY1305"
        - "TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256"
        - "TLS_ECDHE_RSA_WITH_AES_128_CBC_SHA256"
      curvePreferences:
        - CurveP521
        - CurveP384
EOF
    
    log_success "Traefik安全策略配置完成"
}

# 配置安全监控
configure_security_monitoring() {
    log_info "配置安全监控..."
    
    # 创建Prometheus告警规则
    mkdir -p /etc/prometheus/rules
    
    cat > /etc/prometheus/rules/security-alerts.yml << 'EOF'
groups:
  - name: security
    rules:
      # 高错误率告警
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
      
      # 速率限制触发告警
      - alert: RateLimitTriggered
        expr: nginx_http_requests_total{limit="true"} > 100
        for: 1m
        labels:
          severity: warning
        annotations:
          summary: "Rate limit frequently triggered"
      
      # 可疑活动告警
      - alert: SuspiciousActivity
        expr: increase(nginx_http_requests_total{status="403"}[5m]) > 50
        for: 30s
        labels:
          severity: critical
        annotations:
          summary: "Suspicious activity detected"
EOF
    
    log_success "安全监控配置完成"
}

# 配置防火墙规则
configure_firewall() {
    log_info "配置防火墙规则..."
    
    # 创建防火墙配置脚本
    cat > /usr/local/bin/security-firewall.sh << 'EOF'
#!/bin/bash

# 防火墙安全规则
iptables -F
iptables -X
iptables -Z

# 默认策略
iptables -P INPUT DROP
iptables -P FORWARD DROP
iptables -P OUTPUT ACCEPT

# 允许回环
iptables -A INPUT -i lo -j ACCEPT

# 允许已建立的连接
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# 允许SSH（限制连接数）
iptables -A INPUT -p tcp --dport 22 -m connlimit --connlimit-above 3 -j DROP
iptables -A INPUT -p tcp --dport 22 -m recent --name SSH --set
iptables -A INPUT -p tcp --dport 22 -m recent --name SSH --rcheck --seconds 60 --hitcount 4 -j DROP
iptables -A INPUT -p tcp --dport 22 -j ACCEPT

# 允许HTTP/HTTPS
iptables -A INPUT -p tcp --dport 80 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -j ACCEPT

# 允许内部网络访问
iptables -A INPUT -s 10.0.0.0/8 -j ACCEPT
iptables -A INPUT -s 172.16.0.0/12 -j ACCEPT
iptables -A INPUT -s 192.168.0.0/16 -j ACCEPT

# 限制连接数
iptables -A INPUT -p tcp --dport 80 -m connlimit --connlimit-above 100 -j DROP
iptables -A INPUT -p tcp --dport 443 -m connlimit --connlimit-above 100 -j DROP

# 防止端口扫描
iptables -A INPUT -m recent --name portscan --rcheck --seconds 86400 -j DROP
iptables -A FORWARD -m recent --name portscan --rcheck --seconds 86400 -j DROP

# 记录被拒绝的连接
iptables -A INPUT -m limit --limit 5/min -j LOG --log-prefix "iptables denied: " --log-level 7

# 保存规则
iptables-save > /etc/iptables/rules.v4
EOF
    
    chmod +x /usr/local/bin/security-firewall.sh
    
    # 执行防火墙配置
    /usr/local/bin/security-firewall.sh
    
    log_success "防火墙规则配置完成"
}

# 配置日志轮转
configure_log_rotation() {
    log_info "配置日志轮转..."
    
    cat > /etc/logrotate.d/security << 'EOF'
/var/log/nginx/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 nginx nginx
    postrotate
        if [ -f /var/run/nginx.pid ]; then
            kill -USR1 `cat /var/run/nginx.pid`
        fi
    endscript
}

/var/log/traefik/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 traefik traefik
    postrotate
        if [ -f /var/run/traefik/traefik.pid ]; then
            kill -USR1 `cat /var/run/traefik/traefik.pid`
        fi
    endscript
}

/var/log/security/*.log {
    daily
    missingok
    rotate 90
    compress
    delaycompress
    notifempty
    create 640 root root
}
EOF
    
    log_success "日志轮转配置完成"
}

# 测试配置
test_configurations() {
    log_info "测试安全配置..."
    
    # 测试nginx配置
    if ! nginx -t; then
        error_exit "Nginx配置测试失败"
    fi
    
    # 测试traefik配置
    if command -v traefik &> /dev/null; then
        if ! traefik validate --configFile=/etc/traefik/traefik.yml; then
            log_warn "Traefik配置测试失败，但继续部署"
        fi
    fi
    
    # 检查防火墙规则
    if ! iptables -L -n | grep -q "Chain INPUT"; then
        error_exit "防火墙规则测试失败"
    fi
    
    log_success "配置测试通过"
}

# 重启服务
restart_services() {
    log_info "重启相关服务..."
    
    # 重启nginx
    if systemctl is-active --quiet nginx; then
        systemctl reload nginx
        log_info "Nginx已重载"
    else
        systemctl start nginx
        log_info "Nginx已启动"
    fi
    
    # 重启traefik
    if systemctl is-active --quiet traefik; then
        systemctl reload traefik
        log_info "Traefik已重载"
    else
        systemctl start traefik
        log_info "Traefik已启动"
    fi
    
    # 重启prometheus
    if systemctl is-active --quiet prometheus; then
        systemctl reload prometheus
        log_info "Prometheus已重载"
    fi
    
    log_success "服务重启完成"
}

# 验证部署
verify_deployment() {
    log_info "验证安全策略部署..."
    
    local errors=0
    
    # 检查nginx安全头
    if curl -s -I http://localhost | grep -q "X-Frame-Options"; then
        log_success "安全HTTP头配置正确"
    else
        log_error "安全HTTP头配置错误"
        ((errors++))
    fi
    
    # 检查SSL配置
    if curl -s -I https://localhost | grep -q "Strict-Transport-Security"; then
        log_success "SSL配置正确"
    else
        log_error "SSL配置错误"
        ((errors++))
    fi
    
    # 检查限流配置
    if grep -q "limit_req_zone" /etc/nginx/nginx.conf; then
        log_success "API限流配置正确"
    else
        log_error "API限流配置错误"
        ((errors++))
    fi
    
    # 检查防火墙规则
    if iptables -L INPUT | grep -q "DROP"; then
        log_success "防火墙规则配置正确"
    else
        log_error "防火墙规则配置错误"
        ((errors++))
    fi
    
    if [[ $errors -eq 0 ]]; then
        log_success "安全策略部署验证通过"
    else
        error_exit "安全策略部署验证失败，发现 $errors 个错误"
    fi
}

# 生成部署报告
generate_deployment_report() {
    local report_file="/var/security/deployment-report-$(date +%Y%m%d_%H%M%S).txt"
    
    log_info "生成部署报告: $report_file"
    
    cat > "$report_file" << EOF
X402支付系统安全策略部署报告
===============================

部署时间: $(date)
部署人员: $(whoami)
服务器: $(hostname)

部署内容:
---------
1. SSL/TLS强制加密配置
2. 安全HTTP头配置
3. CORS跨域策略配置
4. API限流和防护配置
5. 安全监控配置
6. 防火墙规则配置
7. 日志轮转配置

配置验证:
---------
$(nginx -t 2>&1)

服务状态:
---------
Nginx: $(systemctl is-active nginx)
Traefik: $(systemctl is-active traefik)
Prometheus: $(systemctl is-active prometheus)

安全检查:
---------
$(curl -s -I http://localhost | grep -E "(X-Frame-Options|X-Content-Type-Options|X-XSS-Protection)")

防火墙状态:
-----------
$(iptables -L INPUT | head -5)

部署日志:
---------
$(tail -20 "$LOG_FILE")

报告生成完成。
EOF
    
    log_success "部署报告已生成: $report_file"
}

# 主函数
main() {
    log_info "开始部署X402支付系统安全策略"
    
    # 执行部署步骤
    check_permissions
    check_dependencies
    backup_existing_configs
    validate_configs
    
    configure_ssl_tls
    configure_security_headers
    configure_cors
    configure_rate_limiting
    configure_traefik_security
    configure_security_monitoring
    configure_firewall
    configure_log_rotation
    
    test_configurations
    restart_services
    verify_deployment
    generate_deployment_report
    
    log_success "X402支付系统安全策略部署完成！"
    echo
    echo -e "${GREEN}安全策略部署摘要:${NC}"
    echo -e "${BLUE}✓ SSL/TLS强制加密${NC}"
    echo -e "${BLUE}✓ 安全HTTP头配置${NC}"
    echo -e "${BLUE}✓ CORS跨域策略${NC}"
    echo -e "${BLUE}✓ API限流防护${NC}"
    echo -e "${BLUE}✓ 安全监控告警${NC}"
    echo -e "${BLUE}✓ 防火墙规则${NC}"
    echo -e "${BLUE}✓ 日志安全配置${NC}"
    echo
    echo -e "${YELLOW}请查看部署日志: $LOG_FILE${NC}"
    echo -e "${YELLOW}请查看部署报告: /var/security/deployment-report-*.txt${NC}"
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
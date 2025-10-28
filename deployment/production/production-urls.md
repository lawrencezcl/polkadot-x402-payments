# X402支付系统生产环境URL配置文档

## 📋 目录

- [1. 生产环境域名解析配置](#1-生产环境域名解析配置)
- [2. SSL证书和HTTPS重定向配置](#2-ssl证书和https重定向配置)
- [3. CDN和负载均衡配置](#3-cdn和负载均衡配置)
- [4. 监控和告警URL配置](#4-监控和告警url配置)
- [5. 完整URL清单](#5-完整url清单)
- [6. 部署脚本](#6-部署脚本)
- [7. 故障排除](#7-故障排除)

---

## 1. 生产环境域名解析配置

### 1.1 主域名配置

```bash
# DNS A记录配置
x402.example.com.          A     203.0.113.10    # 主应用服务器
api.x402.example.com.      A     203.0.113.10    # API服务器
bridge.x402.example.com.   A     203.0.113.10    # 跨链桥服务
admin.x402.example.com.    A     203.0.113.10    # 管理后台
docs.x402.example.com.     A     203.0.113.10    # 文档站点

# CNAME记录配置（CDN）
cdn.x402.example.com.      CNAME x402-cdn.cloudflare.com.
static.x402.example.com.   CNAME x402-static.cloudflare.com.
assets.x402.example.com.   CNAME x402-assets.cloudflare.com.
```

### 1.2 子域名配置

```bash
# 监控相关域名
monitor.x402.example.com.      A     203.0.113.20    # 监控面板
grafana.x402.example.com.      A     203.0.113.20    # Grafana
prometheus.x402.example.com.   A     203.0.113.20    # Prometheus
alertmanager.x402.example.com. A     203.0.113.20    # 告警管理

# 测试环境域名
staging.x402.example.com.      A     203.0.113.30    # 预发布环境
test.x402.example.com.         A     203.0.113.31    # 测试环境

# API版本域名
v1.api.x402.example.com.       A     203.0.113.10    # API v1
v2.api.x402.example.com.       A     203.0.113.10    # API v2
```

### 1.3 DNS解析脚本

```bash
#!/bin/bash
# deployment/production/scripts/dns-config.sh

# Cloudflare API配置
CF_API_TOKEN="your_cloudflare_api_token"
CF_ZONE_ID="your_zone_id"

# 主域名解析配置
declare -A DOMAINS=(
    ["x402.example.com"]="203.0.113.10"
    ["api.x402.example.com"]="203.0.113.10"
    ["bridge.x402.example.com"]="203.0.113.10"
    ["admin.x402.example.com"]="203.0.113.10"
    ["docs.x402.example.com"]="203.0.113.10"
    ["monitor.x402.example.com"]="203.0.113.20"
    ["grafana.x402.example.com"]="203.0.113.20"
    ["prometheus.x402.example.com"]="203.0.113.20"
    ["alertmanager.x402.example.com"]="203.0.113.20"
)

# 创建DNS记录
create_dns_record() {
    local domain=$1
    local ip=$2
    
    curl -X POST "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records" \
        -H "Authorization: Bearer $CF_API_TOKEN" \
        -H "Content-Type: application/json" \
        --data "{
            \"type\": \"A\",
            \"name\": \"$domain\",
            \"content\": \"$ip\",
            \"ttl\": 300,
            \"proxied\": false
        }"
}

# 更新DNS记录
update_dns_record() {
    local domain=$1
    local ip=$2
    
    # 获取记录ID
    RECORD_ID=$(curl -s -X GET "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records?name=$domain" \
        -H "Authorization: Bearer $CF_API_TOKEN" | jq -r '.result[0].id')
    
    if [ "$RECORD_ID" != "null" ]; then
        curl -X PUT "https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID/dns_records/$RECORD_ID" \
            -H "Authorization: Bearer $CF_API_TOKEN" \
            -H "Content-Type: application/json" \
            --data "{
                \"type\": \"A\",
                \"name\": \"$domain\",
                \"content\": \"$ip\",
                \"ttl\": 300,
                \"proxied\": false
            }"
    fi
}

# 批量配置DNS记录
for domain in "${!DOMAINS[@]}"; do
    echo "配置DNS记录: $domain -> ${DOMAINS[$domain]}"
    create_dns_record "$domain" "${DOMAINS[$domain]}"
done

echo "DNS配置完成"
```

---

## 2. SSL证书和HTTPS重定向配置

### 2.1 Let's Encrypt证书配置

```yaml
# docker-compose.ssl.yml
version: '3.8'

services:
  certbot:
    image: certbot/certbot:latest
    container_name: x402-certbot
    volumes:
      - ./ssl:/etc/letsencrypt
      - ./ssl-challenge:/var/www/certbot
    command: certonly --webroot --webroot-path=/var/www/certbot --email admin@x402.example.com --agree-tos --no-eff-email -d x402.example.com -d api.x402.example.com -d bridge.x402.example.com -d admin.x402.example.com -d docs.x402.example.com

  nginx-ssl:
    image: nginx:alpine
    container_name: x402-nginx-ssl
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx-ssl.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
      - ./ssl-challenge:/var/www/certbot
    depends_on:
      - certbot
```

### 2.2 Nginx SSL配置

```nginx
# /deployment/production/nginx/nginx-ssl.conf

# HTTP重定向到HTTPS
server {
    listen 80;
    server_name x402.example.com api.x402.example.com bridge.x402.example.com admin.x402.example.com docs.x402.example.com;
    
    # Let's Encrypt验证
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
        try_files $uri =404;
    }
    
    # 其他请求重定向到HTTPS
    location / {
        return 301 https://$server_name$request_uri;
    }
}

# HTTPS主配置
server {
    listen 443 ssl http2;
    server_name x402.example.com;
    
    # SSL证书配置
    ssl_certificate /etc/nginx/ssl/x402.example.com/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/x402.example.com/privkey.pem;
    
    # SSL优化配置
    ssl_session_timeout 1d;
    ssl_session_cache shared:SSL:50m;
    ssl_session_tickets off;
    
    # 现代SSL配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    
    # HSTS配置
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    
    # OCSP配置
    ssl_stapling on;
    ssl_stapling_verify on;
    resolver 8.8.8.8 8.8.4.4 valid=300s;
    resolver_timeout 5s;
    
    # 根目录配置
    root /usr/share/nginx/html;
    index index.html;
    
    # 安全头
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self' https: data: blob: 'unsafe-inline'; frame-ancestors 'self';" always;
    
    # 静态文件缓存
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot|webp|avif)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        add_header Vary "Accept-Encoding";
        access_log off;
    }
    
    # HTML文件不缓存
    location ~* \.html$ {
        expires -1;
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }
    
    # API代理
    location /api/ {
        proxy_pass http://x402-api:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
    
    # 跨链桥服务
    location /bridge/ {
        proxy_pass http://bridge-service:3001/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# API域名配置
server {
    listen 443 ssl http2;
    server_name api.x402.example.com;
    
    ssl_certificate /etc/nginx/ssl/api.x402.example.com/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/api.x402.example.com/privkey.pem;
    
    # SSL配置同上...
    
    location / {
        proxy_pass http://x402-api:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# 跨链桥服务域名配置
server {
    listen 443 ssl http2;
    server_name bridge.x402.example.com;
    
    ssl_certificate /etc/nginx/ssl/bridge.x402.example.com/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/bridge.x402.example.com/privkey.pem;
    
    # SSL配置同上...
    
    location / {
        proxy_pass http://bridge-service:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 2.3 SSL证书管理脚本

```bash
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
    *)
        echo "用法: $0 {get|renew|check}"
        echo "  get   - 获取所有域名证书"
        echo "  renew - 续期所有证书"
        echo "  check - 检查证书过期时间"
        exit 1
        ;;
esac
```

---

## 3. CDN和负载均衡配置

### 3.1 Cloudflare CDN配置

```yaml
# cloudflare-config.yml
version: '1.0'
domains:
  - domain: x402.example.com
    settings:
      ssl: "full"  # 加密模式
      always_use_https: "on"
      automatic_https_rewrites: "on"
      min_tls_version: "1.2"
      tls_1_3: "zrt"  # 启用TLS 1.3
      security_level: "medium"
      browser_check: "on"
      challenge_ttl: 1800
      privacy_pass: "on"
      
    # 缓存配置
    cache:
      cache_everything: "off"
      browser_cache_ttl: 14400
      edge_cache_ttl: 14400
      cache_level: "aggressive"
      browser_check: "on"
      
    # 性能优化
    performance:
      auto_minify:
        - "html"
        - "css"
        - "js"
      brotli: "on"
      rocket_loader: "on"
      minify: "on"
      polish: "lossless"
      
    # 安全配置
    security:
      security_level: "medium"
      browser_check: "on"
      challenge_ttl: 1800
      privacy_pass: "on"
      security_header: "on"
      
    # 页面规则
    page_rules:
      - url: "x402.example.com/api/*"
        actions:
          - cache_level: "bypass"
          - security_level: "high"
      - url: "x402.example.com/admin/*"
        actions:
          - cache_level: "bypass"
          - security_level: "high"
          - always_online: "off"
      - url: "x402.example.com/static/*"
        actions:
          - cache_level: "cache_everything"
          - edge_cache_ttl: 2592000
          - browser_cache_ttl: 2592000
```

### 3.2 Traefik负载均衡配置

```yaml
# /deployment/production/traefik/load-balancer.yml

# 动态配置
http:
  routers:
    # 前端应用路由
    x402-frontend:
      rule: "Host(`x402.example.com`)"
      service: "x402-frontend"
      middlewares:
        - security-headers
        - compress
        - rate-limit
      tls:
        options: default
        certResolver: letsencrypt
    
    # API路由
    x402-api:
      rule: "Host(`api.x402.example.com`)"
      service: "x402-api"
      middlewares:
        - security-headers
        - compress
        - cors
      tls:
        options: default
        certResolver: letsencrypt
    
    # 跨链桥路由
    bridge-service:
      rule: "Host(`bridge.x402.example.com`)"
      service: "bridge-service"
      middlewares:
        - security-headers
        - compress
        - cors
      tls:
        options: default
        certResolver: letsencrypt
    
    # 管理后台路由
    admin-panel:
      rule: "Host(`admin.x402.example.com`)"
      service: "admin-panel"
      middlewares:
        - security-headers
        - compress
        - basic-auth
        - ip-whitelist
      tls:
        options: default
        certResolver: letsencrypt

  services:
    # 前端服务
    x402-frontend:
      loadBalancer:
        servers:
          - url: "http://x402-frontend:80"
          - url: "http://x402-frontend-2:80"
        healthCheck:
          path: "/health"
          interval: 30s
          timeout: 3s
        stickiness:
          cookie:
            name: "frontend_session"
            secure: true
            httpOnly: true
    
    # API服务
    x402-api:
      loadBalancer:
        servers:
          - url: "http://x402-api:3000"
          - url: "http://x402-api-2:3000"
          - url: "http://x402-api-3:3000"
        healthCheck:
          path: "/health"
          interval: 30s
          timeout: 3s
        stickiness:
          cookie:
            name: "api_session"
            secure: true
            httpOnly: true
    
    # 跨链桥服务
    bridge-service:
      loadBalancer:
        servers:
          - url: "http://bridge-service:3001"
          - url: "http://bridge-service:3002"
          - url: "http://bridge-service:3003"
        healthCheck:
          path: "/health"
          interval: 30s
          timeout: 3s
        stickiness:
          cookie:
            name: "bridge_session"
            secure: true
            httpOnly: true
    
    # 管理后台服务
    admin-panel:
      loadBalancer:
        servers:
          - url: "http://admin-panel:3000"
        healthCheck:
          path: "/health"
          interval: 30s
          timeout: 3s

  # 中间件配置
  middlewares:
    # 压缩中间件
    compress:
      compress: {}
    
    # 速率限制
    rate-limit:
      rateLimit:
        burst: 100
        average: 50
    
    # 安全头
    security-headers:
      headers:
        accessControlAllowMethods:
          - GET
          - POST
          - PUT
          DELETE
          - OPTIONS
        accessControlAllowOriginList:
          - "https://x402.example.com"
        stsSeconds: 63072000
        stsIncludeSubdomains: true
        frameDeny: true
        contentTypeNosniff: true
        browserXssFilter: true
        customResponseHeaders:
          X-Frame-Options: "SAMEORIGIN"
          X-Content-Type-Options: "nosniff"
          X-XSS-Protection: "1; mode=block"
    
    # CORS配置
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
    
    # IP白名单
    ip-whitelist:
      ipWhiteList:
        sourceRange:
          - "172.20.0.0/16"
          - "172.21.0.0/16"
          - "203.0.113.0/24"
    
    # 基础认证
    basic-auth:
      basicAuth:
        users:
          - "admin:$2y$10$hashed_password_here"
```

### 3.3 负载均衡健康检查脚本

```bash
#!/bin/bash
# deployment/production/scripts/health-check.sh

# 健康检查配置
FRONTEND_URLS=("http://x402-frontend:80" "http://x402-frontend-2:80")
API_URLS=("http://x402-api:3000" "http://x402-api-2:3000" "http://x402-api-3:3000")
BRIDGE_URLS=("http://bridge-service:3001" "http://bridge-service:3002" "http://bridge-service:3003")

# 检查服务健康状态
check_service_health() {
    local service_name=$1
    local urls=("${@:2}")
    local healthy_count=0
    local total_count=${#urls[@]}
    
    echo "检查 $service_name 服务健康状态..."
    
    for url in "${urls[@]}"; do
        if curl -f -s -o /dev/null "$url/health" || curl -f -s -o /dev/null "$url"; then
            echo "✅ $url - 健康"
            ((healthy_count++))
        else
            echo "❌ $url - 不健康"
        fi
    done
    
    local health_percentage=$((healthy_count * 100 / total_count))
    echo "$service_name 健康率: $health_percentage% ($healthy_count/$total_count)"
    
    if [ $health_percentage -lt 50 ]; then
        echo "⚠️  警告: $service_name 健康率低于50%"
        return 1
    fi
    
    return 0
}

# 主健康检查
main_health_check() {
    echo "=== X402系统健康检查 $(date) ==="
    
    local failed_services=()
    
    # 检查前端服务
    if ! check_service_health "前端" "${FRONTEND_URLS[@]}"; then
        failed_services+=("frontend")
    fi
    
    # 检查API服务
    if ! check_service_health "API" "${API_URLS[@]}"; then
        failed_services+=("api")
    fi
    
    # 检查跨链桥服务
    if ! check_service_health "跨链桥" "${BRIDGE_URLS[@]}"; then
        failed_services+=("bridge")
    fi
    
    # 总结
    echo ""
    echo "=== 健康检查总结 ==="
    if [ ${#failed_services[@]} -eq 0 ]; then
        echo "✅ 所有服务健康"
        exit 0
    else
        echo "❌ 不健康的服务: ${failed_services[*]}"
        exit 1
    fi
}

# 持续健康监控
continuous_health_monitor() {
    echo "启动持续健康监控..."
    
    while true; do
        if ! main_health_check; then
            # 发送告警
            send_alert "健康检查失败" "系统健康检查失败，请立即检查服务状态"
        fi
        
        sleep 30  # 每30秒检查一次
    done
}

# 发送告警
send_alert() {
    local title=$1
    local message=$2
    
    # 这里可以集成各种告警渠道
    # 邮件、Slack、钉钉等
    echo "🚨 告警: $title - $message"
    
    # 邮件告警示例
    echo "$message" | mail -s "X402系统告警: $title" admin@x402.example.com
    
    # Slack告警示例
    # curl -X POST -H 'Content-type: application/json' \
    #   --data "{\"text\":\"X402系统告警: $title\n$message\"}" \
    #   $SLACK_WEBHOOK_URL
}

# 主函数
case "$1" in
    "check")
        main_health_check
        ;;
    "monitor")
        continuous_health_monitor
        ;;
    *)
        echo "用法: $0 {check|monitor}"
        echo "  check  - 执行一次健康检查"
        echo "  monitor - 启动持续健康监控"
        exit 1
        ;;
esac
```

---

## 4. 监控和告警URL配置

### 4.1 监控服务配置

```yaml
# /deployment/production/monitoring/docker-compose.monitoring.yml
version: '3.8'

services:
  # Prometheus监控
  prometheus:
    image: prom/prometheus:latest
    container_name: x402-prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml
      - ./monitoring/alert_rules.yml:/etc/prometheus/alert_rules.yml
      - ./monitoring/recording_rules.yml:/etc/prometheus/recording_rules.yml
      - prometheus_data:/prometheus
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--web.console.libraries=/etc/prometheus/console_libraries'
      - '--web.console.templates=/etc/prometheus/consoles'
      - '--storage.tsdb.retention.time=30d'
      - '--web.enable-lifecycle'
      - '--web.enable-admin-api'
    networks:
      - monitoring

  # Grafana仪表板
  grafana:
    image: grafana/grafana:latest
    container_name: x402-grafana
    ports:
      - "3000:3000"
    volumes:
      - grafana_data:/var/lib/grafana
      - ./monitoring/grafana/dashboards:/etc/grafana/provisioning/dashboards
      - ./monitoring/grafana/datasources:/etc/grafana/provisioning/datasources
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin_password
      - GF_USERS_ALLOW_SIGN_UP=false
      - GF_INSTALL_PLUGINS=grafana-piechart-panel
    networks:
      - monitoring

  # AlertManager告警管理
  alertmanager:
    image: prom/alertmanager:latest
    container_name: x402-alertmanager
    ports:
      - "9093:9093"
    volumes:
      - ./monitoring/alertmanager.yml:/etc/alertmanager/alertmanager.yml
      - alertmanager_data:/alertmanager
    command:
      - '--config.file=/etc/alertmanager/alertmanager.yml'
      - '--storage.path=/alertmanager'
      - '--web.external-url=https://alertmanager.x402.example.com'
    networks:
      - monitoring

  # Node Exporter系统监控
  node-exporter:
    image: prom/node-exporter:latest
    container_name: x402-node-exporter
    ports:
      - "9100:9100"
    volumes:
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /:/rootfs:ro
    command:
      - '--path.procfs=/host/proc'
      - '--path.rootfs=/rootfs'
      - '--path.sysfs=/host/sys'
      - '--collector.filesystem.mount-points-exclude=^/(sys|proc|dev|host|etc)($$|/)'
    networks:
      - monitoring

  # cAdvisor容器监控
  cadvisor:
    image: gcr.io/cadvisor/cadvisor:latest
    container_name: x402-cadvisor
    ports:
      - "8080:8080"
    volumes:
      - /:/rootfs:ro
      - /var/run:/var/run:ro
      - /sys:/sys:ro
      - /var/lib/docker/:/var/lib/docker:ro
      - /dev/disk/:/dev/disk:ro
    privileged: true
    devices:
      - /dev/kmsg
    networks:
      - monitoring

  # Loki日志聚合
  loki:
    image: grafana/loki:latest
    container_name: x402-loki
    ports:
      - "3100:3100"
    volumes:
      - ./monitoring/loki-config.yml:/etc/loki/local-config.yaml
      - loki_data:/loki
    command: -config.file=/etc/loki/local-config.yaml
    networks:
      - monitoring

  # Promtail日志收集
  promtail:
    image: grafana/promtail:latest
    container_name: x402-promtail
    volumes:
      - /var/log:/var/log:ro
      - /var/lib/docker/containers:/var/lib/docker/containers:ro
      - ./monitoring/promtail-config.yml:/etc/promtail/config.yml
    command: -config.file=/etc/promtail/config.yml
    depends_on:
      - loki
    networks:
      - monitoring

volumes:
  prometheus_data:
  grafana_data:
  alertmanager_data:
  loki_data:

networks:
  monitoring:
    driver: bridge
```

### 4.2 监控URL清单

```yaml
# monitoring-urls.yml
monitoring_urls:
  # 核心监控服务
  prometheus:
    url: "https://prometheus.x402.example.com"
    internal_url: "http://prometheus:9090"
    description: "Prometheus监控和指标收集"
    authentication: "Basic Auth"
    access_control: "内部网络"
  
  grafana:
    url: "https://grafana.x402.example.com"
    internal_url: "http://grafana:3000"
    description: "Grafana仪表板和数据可视化"
    authentication: "admin/admin"
    access_control: "内部网络"
  
  alertmanager:
    url: "https://alertmanager.x402.example.com"
    internal_url: "http://alertmanager:9093"
    description: "AlertManager告警管理"
    authentication: "Basic Auth"
    access_control: "内部网络"
  
  # 系统监控
  node_exporter:
    url: "https://node-exporter.x402.example.com"
    internal_url: "http://node-exporter:9100"
    description: "Node Exporter系统指标"
    authentication: "无"
    access_control: "内部网络"
  
  cadvisor:
    url: "https://cadvisor.x402.example.com"
    internal_url: "http://cadvisor:8080"
    description: "cAdvisor容器监控"
    authentication: "无"
    access_control: "内部网络"
  
  # 日志监控
  loki:
    url: "https://loki.x402.example.com"
    internal_url: "http://loki:3100"
    description: "Loki日志聚合系统"
    authentication: "Basic Auth"
    access_control: "内部网络"
  
  # 应用监控
  application_metrics:
    url: "https://api.x402.example.com/metrics"
    description: "应用业务指标"
    authentication: "API Key"
    access_control: "内部网络"
  
  application_health:
    url: "https://api.x402.example.com/health"
    description: "应用健康检查"
    authentication: "无"
    access_control: "公开"
  
  # 外部监控
  external_monitoring:
    uptime_robot:
      url: "https://uptimerobot.com/dashboard"
      description: "外部可用性监控"
      monitors:
        - "https://x402.example.com"
        - "https://api.x402.example.com"
        - "https://bridge.x402.example.com"
    
    pingdom:
      url: "https://my.pingdom.com/app/dashboard"
      description: "性能和可用性监控"
      monitors:
        - "https://x402.example.com"
        - "https://api.x402.example.com"
    
    new_relic:
      url: "https://insights.newrelic.com"
      description: "APM应用性能监控"
      apm_url: "https://rpm.newrelic.com"

# 告警配置
alerting:
  email:
    smtp_server: "smtp.x402.example.com"
    smtp_port: 587
    from_address: "alerts@x402.example.com"
    to_addresses:
      - "admin@x402.example.com"
      - "ops@x402.example.com"
  
  slack:
    webhook_url: "https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK"
    channel: "#alerts"
    username: "X402 Alert Bot"
  
  webhook:
    url: "https://hooks.zapier.com/hooks/catch/YOUR/ZAPIER/WEBHOOK"
    method: "POST"
    headers:
      "Content-Type": "application/json"
  
  # 告警规则
  rules:
    - name: "HighErrorRate"
      condition: "rate(http_requests_total{status=~'5..'}[5m]) > 0.1"
      duration: "5m"
      severity: "critical"
      message: "错误率超过10%"
    
    - name: "HighResponseTime"
      condition: "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 1"
      duration: "5m"
      severity: "warning"
      message: "95%响应时间超过1秒"
    
    - name: "HighMemoryUsage"
      condition: "container_memory_usage_bytes / container_spec_memory_limit_bytes > 0.9"
      duration: "5m"
      severity: "warning"
      message: "内存使用率超过90%"
    
    - name: "HighCPUUsage"
      condition: "rate(container_cpu_usage_seconds_total[5m]) > 0.8"
      duration: "5m"
      severity: "warning"
      message: "CPU使用率超过80%"
    
    - name: "ServiceDown"
      condition: "up == 0"
      duration: "1m"
      severity: "critical"
      message: "服务不可用"
```

### 4.3 监控部署脚本

```bash
#!/bin/bash
# deployment/production/scripts/deploy-monitoring.sh

MONITORING_DIR="./monitoring"
GRAFANA_ADMIN_PASSWORD="admin_password"

# 创建监控目录结构
setup_monitoring_directories() {
    echo "创建监控目录结构..."
    
    mkdir -p $MONITORING_DIR/grafana/{dashboards,datasources}
    mkdir -p $MONITORING_DIR/{alertmanager,loki,promtail}
    
    echo "✅ 目录结构创建完成"
}

# 配置Grafana数据源
configure_grafana_datasources() {
    echo "配置Grafana数据源..."
    
    cat > $MONITORING_DIR/grafana/datasources/prometheus.yml << EOF
apiVersion: 1

datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: true
    editable: true
  
  - name: Loki
    type: loki
    access: proxy
    url: http://loki:3100
    editable: true
EOF

    echo "✅ Grafana数据源配置完成"
}

# 配置Grafana仪表板
configure_grafana_dashboards() {
    echo "配置Grafana仪表板..."
    
    cat > $MONITORING_DIR/grafana/dashboards/dashboard.yml << EOF
apiVersion: 1

providers:
  - name: 'default'
    orgId: 1
    folder: ''
    type: file
    disableDeletion: false
    updateIntervalSeconds: 10
    allowUiUpdates: true
    options:
      path: /etc/grafana/provisioning/dashboards
EOF

    echo "✅ Grafana仪表板配置完成"
}

# 启动监控服务
start_monitoring_services() {
    echo "启动监控服务..."
    
    cd $MONITORING_DIR
    
    # 启动Prometheus
    docker-compose up -d prometheus
    
    # 等待Prometheus启动
    echo "等待Prometheus启动..."
    sleep 10
    
    # 启动Grafana
    docker-compose up -d grafana
    
    # 等待Grafana启动
    echo "等待Grafana启动..."
    sleep 10
    
    # 启动其他监控服务
    docker-compose up -d alertmanager node-exporter cadvisor loki promtail
    
    echo "✅ 监控服务启动完成"
}

# 验证监控服务
verify_monitoring_services() {
    echo "验证监控服务..."
    
    local services=("prometheus:9090" "grafana:3000" "alertmanager:9093" "node-exporter:9100")
    
    for service in "${services[@]}"; do
        local name=$(echo $service | cut -d: -f1)
        local port=$(echo $service | cut -d: -f2)
        
        if curl -f -s http://localhost:$port > /dev/null; then
            echo "✅ $name 服务运行正常"
        else
            echo "❌ $name 服务未响应"
        fi
    done
}

# 配置告警规则
setup_alert_rules() {
    echo "配置告警规则..."
    
    cat > $MONITORING_DIR/alert_rules.yml << 'EOF'
groups:
- name: x402.rules
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~'5..'}[5m]) > 0.1
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "High error rate detected"
      description: "Error rate is {{ $value }} for {{ $labels.instance }}"
  
  - alert: HighResponseTime
    expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 1
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High response time detected"
      description: "95th percentile response time is {{ $value }}s for {{ $labels.instance }}"
  
  - alert: ServiceDown
    expr: up == 0
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "Service is down"
      description: "{{ $labels.instance }} of job {{ $labels.job }} is down"
EOF

    echo "✅ 告警规则配置完成"
}

# 主函数
main() {
    echo "=== X402监控服务部署 ==="
    
    setup_monitoring_directories
    configure_grafana_datasources
    configure_grafana_dashboards
    setup_alert_rules
    start_monitoring_services
    verify_monitoring_services
    
    echo ""
    echo "=== 监控服务访问信息 ==="
    echo "Prometheus: https://prometheus.x402.example.com"
    echo "Grafana: https://grafana.x402.example.com (admin/$GRAFANA_ADMIN_PASSWORD)"
    echo "AlertManager: https://alertmanager.x402.example.com"
    echo ""
    echo "✅ 监控服务部署完成"
}

# 执行主函数
main "$@"
```

---

## 5. 完整URL清单

### 5.1 生产环境URL

```yaml
# production-urls.yml
production_urls:
  # 主应用域名
  main_applications:
    frontend:
      url: "https://x402.example.com"
      description: "X402支付系统前端应用"
      environment: "production"
      ssl_status: "enabled"
      cdn: "enabled"
      load_balancer: "traefik"
    
    api:
      url: "https://api.x402.example.com"
      description: "X402 API服务"
      environment: "production"
      ssl_status: "enabled"
      version: "v1"
      load_balancer: "traefik"
    
    bridge:
      url: "https://bridge.x402.example.com"
      description: "跨链桥服务"
      environment: "production"
      ssl_status: "enabled"
      load_balancer: "traefik"
    
    admin:
      url: "https://admin.x402.example.com"
      description: "管理后台"
      environment: "production"
      ssl_status: "enabled"
      authentication: "basic_auth"
      ip_whitelist: "enabled"
    
    docs:
      url: "https://docs.x402.example.com"
      description: "API文档站点"
      environment: "production"
      ssl_status: "enabled"
      authentication: "none"

  # 监控域名
  monitoring:
    prometheus:
      url: "https://prometheus.x402.example.com"
      internal_url: "http://prometheus:9090"
      description: "Prometheus监控"
      access_control: "internal"
      authentication: "basic_auth"
    
    grafana:
      url: "https://grafana.x402.example.com"
      internal_url: "http://grafana:3000"
      description: "Grafana仪表板"
      access_control: "internal"
      authentication: "admin/admin"
    
    alertmanager:
      url: "https://alertmanager.x402.example.com"
      internal_url: "http://alertmanager:9093"
      description: "AlertManager告警"
      access_control: "internal"
      authentication: "basic_auth"
    
    loki:
      url: "https://loki.x402.example.com"
      internal_url: "http://loki:3100"
      description: "Loki日志系统"
      access_control: "internal"
      authentication: "basic_auth"

  # API版本域名
  api_versions:
    v1:
      url: "https://v1.api.x402.example.com"
      description: "API v1版本"
      status: "stable"
      deprecation_date: "2026-12-31"
    
    v2:
      url: "https://v2.api.x402.example.com"
      description: "API v2版本"
      status: "beta"
      deprecation_date: null

  # 测试环境域名
  test_environments:
    staging:
      url: "https://staging.x402.example.com"
      description: "预发布环境"
      environment: "staging"
      ssl_status: "enabled"
    
    test:
      url: "https://test.x402.example.com"
      description: "测试环境"
      environment: "test"
      ssl_status: "enabled"

  # 静态资源域名
  static_resources:
    cdn:
      url: "https://cdn.x402.example.com"
      description: "CDN静态资源"
      cache_ttl: "1year"
      compression: "enabled"
    
    assets:
      url: "https://assets.x402.example.com"
      description: "静态资源文件"
      cache_ttl: "1year"
      compression: "enabled"
    
    fonts:
      url: "https://fonts.x402.example.com"
      description: "字体文件"
      cache_ttl: "1year"
      cors_enabled: "true"

  # 外部集成域名
  external_integrations:
    stripe:
      webhook_url: "https://api.x402.example.com/webhooks/stripe"
      description: "Stripe支付回调"
      verification: "enabled"
    
    blockchain:
      mainnet: "https://bridge.x402.example.com/mainnet"
      testnet: "https://bridge.x402.example.com/testnet"
      description: "区块链网络接口"
    
    monitoring_apis:
      health_check: "https://api.x402.example.com/health"
      metrics: "https://api.x402.example.com/metrics"
      status: "https://api.x402.example.com/status"

# URL重定向配置
redirects:
  - from: "http://x402.example.com"
    to: "https://x402.example.com"
    type: "permanent"
    description: "HTTP到HTTPS重定向"
  
  - from: "https://www.x402.example.com"
    to: "https://x402.example.com"
    type: "permanent"
    description: "WWW重定向到非WWW"
  
  - from: "https://x402.example.com/api"
    to: "https://api.x402.example.com"
    type: "permanent"
    description: "API路径重定向到独立域名"

# URL访问统计
url_analytics:
  google_analytics:
    tracking_id: "GA_TRACKING_ID"
    enhanced_ecommerce: "enabled"
  
  cloudflare_analytics:
    enabled: "true"
    retention: "30days"
  
  custom_analytics:
    endpoint: "https://analytics.x402.example.com"
    api_key: "ANALYTICS_API_KEY"
```

### 5.2 URL配置验证脚本

```bash
#!/bin/bash
# deployment/production/scripts/verify-urls.sh

# URL列表
URLS=(
    "https://x402.example.com"
    "https://api.x402.example.com"
    "https://bridge.x402.example.com"
    "https://admin.x402.example.com"
    "https://docs.x402.example.com"
    "https://prometheus.x402.example.com"
    "https://grafana.x402.example.com"
    "https://alertmanager.x402.example.com"
)

# 验证URL可访问性
verify_url_accessibility() {
    local url=$1
    local response_code
    
    echo "检查 $url ..."
    
    # 检查HTTP状态码
    response_code=$(curl -s -o /dev/null -w "%{http_code}" "$url")
    
    if [ "$response_code" -eq 200 ]; then
        echo "✅ $url - 可访问 (HTTP $response_code)"
        return 0
    elif [ "$response_code" -eq 301 ] || [ "$response_code" -eq 302 ]; then
        echo "⚠️  $url - 重定向 (HTTP $response_code)"
        return 1
    else
        echo "❌ $url - 不可访问 (HTTP $response_code)"
        return 1
    fi
}

# 验证SSL证书
verify_ssl_certificate() {
    local domain=$1
    local cert_info
    
    echo "检查 $domain 的SSL证书..."
    
    cert_info=$(echo | openssl s_client -servername "$domain" -connect "$domain:443" 2>/dev/null | openssl x509 -noout -dates 2>/dev/null)
    
    if [ $? -eq 0 ]; then
        local expiry_date=$(echo "$cert_info" | grep "notAfter" | cut -d= -f2)
        local expiry_timestamp=$(date -d "$expiry_date" +%s)
        local current_timestamp=$(date +%s)
        local days_until_expiry=$(( (expiry_timestamp - current_timestamp) / 86400 ))
        
        echo "✅ $domain SSL证书有效，过期时间: $expiry_date (还有 $days_until_expiry 天)"
        
        if [ $days_until_expiry -lt 30 ]; then
            echo "⚠️  警告: $domain SSL证书将在30天内过期"
            return 1
        fi
    else
        echo "❌ $domain SSL证书验证失败"
        return 1
    fi
}

# 验证DNS解析
verify_dns_resolution() {
    local domain=$1
    local ip_address
    
    echo "检查 $domain 的DNS解析..."
    
    ip_address=$(dig +short "$domain" | head -n1)
    
    if [ -n "$ip_address" ]; then
        echo "✅ $domain 解析到: $ip_address"
        return 0
    else
        echo "❌ $domain DNS解析失败"
        return 1
    fi
}

# 主验证函数
main_verification() {
    echo "=== X402生产环境URL验证 ==="
    echo "开始时间: $(date)"
    echo ""
    
    local failed_urls=()
    local total_urls=${#URLS[@]}
    local passed_urls=0
    
    for url in "${URLS[@]}"; do
        local domain=$(echo "$url" | sed 's|https\?://||' | sed 's|/.*||')
        
        # DNS解析验证
        if ! verify_dns_resolution "$domain"; then
            failed_urls+=("$url")
            continue
        fi
        
        # SSL证书验证
        if ! verify_ssl_certificate "$domain"; then
            failed_urls+=("$url")
            continue
        fi
        
        # URL可访问性验证
        if verify_url_accessibility "$url"; then
            ((passed_urls++))
        else
            failed_urls+=("$url")
        fi
        
        echo ""
    done
    
    # 验证总结
    echo "=== 验证总结 ==="
    echo "总URL数量: $total_urls"
    echo "通过验证: $passed_urls"
    echo "验证失败: ${#failed_urls[@]}"
    echo "成功率: $(( passed_urls * 100 / total_urls ))%"
    echo ""
    
    if [ ${#failed_urls[@]} -gt 0 ]; then
        echo "❌ 验证失败的URL:"
        for url in "${failed_urls[@]}"; do
            echo "  - $url"
        done
        exit 1
    else
        echo "✅ 所有URL验证通过"
        exit 0
    fi
}

# 执行验证
main_verification
```

---

## 6. 部署脚本

### 6.1 一键部署脚本

```bash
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

# 主函数
main() {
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
}

# 执行主函数
main "$@"
```

### 6.2 自动化更新脚本

```bash
#!/bin/bash
# deployment/production/scripts/auto-update.sh

# 更新配置
UPDATE_CONFIG() {
    echo "更新配置..."
    
    # 备份当前配置
    backup_current_config
    
    # 更新Docker镜像
    docker-compose pull
    
    # 更新应用代码
    if [ -d "/var/www/x402-app" ]; then
        cd /var/www/x402-app
        git pull origin main
        npm run build
    fi
    
    # 重启服务
    docker-compose up -d
    
    echo "配置更新完成"
}

# 备份当前配置
backup_current_config() {
    local backup_dir="/backup/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$backup_dir"
    
    cp -r . "$backup_dir/"
    docker-compose down
    docker save $(docker-compose config --services) > "$backup_dir/images.tar"
    
    echo "配置已备份到 $backup_dir"
}

# 健康检查
health_check() {
    local services=("x402-api" "x402-frontend" "bridge-service")
    
    for service in "${services[@]}"; do
        if ! docker-compose ps | grep -q "$service.*Up"; then
            echo "❌ 服务 $service 未运行"
            return 1
        fi
    done
    
    echo "✅ 所有服务运行正常"
    return 0
}

# 回滚到上一个版本
rollback() {
    local backup_dir=$1
    
    if [ -z "$backup_dir" ]; then
        echo "❌ 请指定备份目录"
        exit 1
    fi
    
    echo "回滚到 $backup_dir..."
    
    cd "$backup_dir"
    docker-compose up -d
    
    echo "回滚完成"
}

# 主函数
case "$1" in
    "update")
        if health_check; then
            update_config
            sleep 30
            if health_check; then
                echo "✅ 更新成功"
            else
                echo "❌ 更新后健康检查失败，请检查日志"
                exit 1
            fi
        else
            echo "❌ 更新前健康检查失败"
            exit 1
        fi
        ;;
    "rollback")
        rollback "$2"
        ;;
    *)
        echo "用法: $0 {update [backup_dir]|rollback backup_dir}"
        exit 1
        ;;
esac
```

---

## 7. 故障排除

### 7.1 常见问题解决

```bash
#!/bin/bash
# deployment/production/scripts/troubleshoot.sh

# 检查服务状态
check_service_status() {
    echo "=== 服务状态检查 ==="
    docker-compose ps
    
    echo ""
    echo "=== 端口监听检查 ==="
    netstat -tlnp | grep -E ':(80|443|3000|5432|6379|9090)'
    
    echo ""
    echo "=== 磁盘使用情况 ==="
    df -h
    
    echo ""
    echo "=== 内存使用情况 ==="
    free -h
    
    echo ""
    echo "=== CPU使用情况 ==="
    top -bn1 | grep "Cpu(s)"
}

# 检查日志
check_logs() {
    local service=$1
    
    if [ -z "$service" ]; then
        echo "请指定服务名称"
        exit 1
    fi
    
    echo "=== $service 日志 ==="
    docker-compose logs --tail=100 "$service"
}

# 重启服务
restart_service() {
    local service=$1
    
    if [ -z "$service" ]; then
        echo "请指定服务名称"
        exit 1
    fi
    
    echo "重启 $service 服务..."
    docker-compose restart "$service"
    
    echo "等待服务启动..."
    sleep 10
    
    if docker-compose ps | grep -q "$service.*Up"; then
        echo "✅ $service 重启成功"
    else
        echo "❌ $service 重启失败"
        return 1
    fi
}

# 检查SSL证书
check_ssl_certificates() {
    local domains=("x402.example.com" "api.x402.example.com" "bridge.x402.example.com")
    
    echo "=== SSL证书检查 ==="
    
    for domain in "${domains[@]}"; do
        echo "检查 $domain..."
        
        # 检查证书过期时间
        local expiry_date=$(echo | openssl s_client -servername "$domain" -connect "$domain:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
        
        if [ -n "$expiry_date" ]; then
            local expiry_timestamp=$(date -d "$expiry_date" +%s)
            local current_timestamp=$(date +%s)
            local days_until_expiry=$(( (expiry_timestamp - current_timestamp) / 86400 ))
            
            echo "  过期时间: $expiry_date"
            echo "  剩余天数: $days_until_expiry"
            
            if [ $days_until_expiry -lt 30 ]; then
                echo "  ⚠️  证书将在30天内过期"
            else
                echo "  ✅ 证书有效"
            fi
        else
            echo "  ❌ 证书检查失败"
        fi
        echo ""
    done
}

# 检查DNS解析
check_dns_resolution() {
    local domains=("x402.example.com" "api.x402.example.com" "bridge.x402.example.com")
    
    echo "=== DNS解析检查 ==="
    
    for domain in "${domains[@]}"; do
        echo "检查 $domain..."
        
        local ip=$(dig +short "$domain" | head -n1)
        
        if [ -n "$ip" ]; then
            echo "  解析IP: $ip"
            echo "  ✅ DNS解析正常"
        else
            echo "  ❌ DNS解析失败"
        fi
        echo ""
    done
}

# 性能测试
performance_test() {
    echo "=== 性能测试 ==="
    
    # 测试响应时间
    echo "测试响应时间..."
    curl -w "@curl-format.txt" -o /dev/null -s "https://x402.example.com"
    
    # 测试并发连接
    echo "测试并发连接..."
    ab -n 100 -c 10 "https://x402.example.com/"
}

# 生成故障报告
generate_report() {
    local report_file="troubleshooting-report-$(date +%Y%m%d_%H%M%S).txt"
    
    {
        echo "=== X402系统故障报告 ==="
        echo "生成时间: $(date)"
        echo ""
        
        echo "=== 系统信息 ==="
        uname -a
        echo ""
        
        echo "=== 服务状态 ==="
        docker-compose ps
        echo ""
        
        echo "=== 端口监听 ==="
        netstat -tlnp
        echo ""
        
        echo "=== 磁盘使用 ==="
        df -h
        echo ""
        
        echo "=== 内存使用 ==="
        free -h
        echo ""
        
        echo "=== 最近错误日志 ==="
        docker-compose logs --tail=50 | grep -i error
        echo ""
        
    } > "$report_file"
    
    echo "故障报告已生成: $report_file"
}

# 主函数
case "$1" in
    "status")
        check_service_status
        ;;
    "logs")
        check_logs "$2"
        ;;
    "restart")
        restart_service "$2"
        ;;
    "ssl")
        check_ssl_certificates
        ;;
    "dns")
        check_dns_resolution
        ;;
    "performance")
        performance_test
        ;;
    "report")
        generate_report
        ;;
    *)
        echo "用法: $0 {status|logs <service>|restart <service>|ssl|dns|performance|report}"
        echo ""
        echo "命令说明:"
        echo "  status      - 检查服务状态"
        echo "  logs        - 查看服务日志"
        echo "  restart     - 重启服务"
        echo "  ssl         - 检查SSL证书"
        echo "  dns         - 检查DNS解析"
        echo "  performance - 性能测试"
        echo "  report      - 生成故障报告"
        exit 1
        ;;
esac
```

### 7.2 应急响应流程

```bash
#!/bin/bash
# deployment/production/scripts/emergency-response.sh

# 应急响应配置
INCIDENT_RESPONSE_TEAM="admin@x402.example.com"
SLACK_WEBHOOK="https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK"

# 发送告警
send_alert() {
    local severity=$1
    local message=$2
    
    echo "🚨 告警: $severity - $message"
    
    # 邮件告警
    echo "$message" | mail -s "X402系统告警: $severity" "$INCIDENT_RESPONSE_TEAM"
    
    # Slack告警
    curl -X POST -H 'Content-type: application/json' \
        --data "{\"text\":\"🚨 X402系统告警\\n严重程度: $severity\\n消息: $message\\n时间: $(date)\"}" \
        "$SLACK_WEBHOOK"
}

# 快速服务恢复
quick_recovery() {
    echo "执行快速服务恢复..."
    
    # 重启所有服务
    docker-compose restart
    
    # 等待服务启动
    sleep 30
    
    # 检查服务状态
    if docker-compose ps | grep -q "Up"; then
        send_alert "INFO" "服务快速恢复完成"
        echo "✅ 服务恢复成功"
    else
        send_alert "CRITICAL" "快速恢复失败，需要手动干预"
        echo "❌ 服务恢复失败"
        return 1
    fi
}

# 流量切换
traffic_switch() {
    local target=$1
    
    case "$target" in
        "backup")
            echo "切换到备用服务器..."
            # 更新DNS指向备用服务器
            # 这里需要根据实际情况实现
            ;;
        "maintenance")
            echo "切换到维护模式..."
            # 显示维护页面
            ;;
        *)
            echo "未知切换目标: $target"
            return 1
            ;;
    esac
}

# 数据备份
emergency_backup() {
    echo "执行紧急数据备份..."
    
    local backup_dir="/backup/emergency/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$backup_dir"
    
    # 备份数据库
    docker-compose exec -T postgres pg_dump -U x402_user x402_payment > "$backup_dir/database.sql"
    
    # 备份配置文件
    cp -r . "$backup_dir/config/"
    
    # 备份SSL证书
    cp -r ssl "$backup_dir/"
    
    echo "紧急备份完成: $backup_dir"
}

# 主函数
case "$1" in
    "alert")
        send_alert "$2" "$3"
        ;;
    "recover")
        quick_recovery
        ;;
    "switch")
        traffic_switch "$2"
        ;;
    "backup")
        emergency_backup
        ;;
    *)
        echo "用法: $0 {alert <severity> <message>|recover|switch <target>|backup}"
        exit 1
        ;;
esac
```

---

## 📝 总结

本生产环境URL配置文档提供了完整的配置方案，包括：

1. **域名解析配置** - 完整的DNS记录配置和管理脚本
2. **SSL证书配置** - Let's Encrypt自动证书管理和HTTPS重定向
3. **CDN和负载均衡** - Cloudflare CDN和Traefik负载均衡配置
4. **监控告警配置** - Prometheus、Grafana、AlertManager完整监控方案
5. **自动化部署** - 一键部署脚本和自动化更新机制
6. **故障排除** - 完整的故障诊断和应急响应流程

### 关键特性

- ✅ **高可用性** - 多实例负载均衡和健康检查
- ✅ **安全性** - SSL/TLS加密、HSTS、安全头配置
- ✅ **性能优化** - CDN加速、缓存策略、压缩配置
- ✅ **监控告警** - 全方位监控和实时告警
- ✅ **自动化** - 自动化部署、更新和故障恢复
- ✅ **扩展性** - 支持水平扩展和版本管理

### 部署检查清单

- [ ] 域名DNS解析配置完成
- [ ] SSL证书获取和配置完成
- [ ] CDN配置和缓存策略设置完成
- [ ] 负载均衡和服务发现配置完成
- [ ] 监控和告警系统部署完成
- [ ] 防火墙和安全策略配置完成
- [ ] 备份和恢复机制建立完成
- [ ] 故障排除和应急响应流程测试完成

**文档版本**: 1.0  
**最后更新**: 2025-10-28 20:06:16  
**状态**: ✅ 生产就绪
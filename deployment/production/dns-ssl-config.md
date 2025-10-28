# 生产环境DNS和SSL配置指南

## 概述

本文档提供生产环境域名DNS配置和SSL证书管理的完整指南，包括配置方法、自动化脚本使用、监控和维护等。

## 目录

1. [DNS配置指南](#dns配置指南)
2. [SSL证书获取](#ssl证书获取)
3. [SSL证书管理](#ssl证书管理)
4. [自动化部署](#自动化部署)
5. [监控和维护](#监控和维护)
6. [故障排除](#故障排除)
7. [最佳实践](#最佳实践)

---

## DNS配置指南

### DNS记录类型说明

#### A记录（Address Record）
- **用途**: 将域名指向IPv4地址
- **适用场景**: 主域名和子域名配置
- **TTL建议**: 600秒（生产环境）

```dns
# 主域名配置示例
@ IN A 203.0.113.10
@ IN AAAA 2001:db8::10

# 子域名配置
api IN A 203.0.113.11
admin IN A 203.0.113.12
```

#### CNAME记录（Canonical Name Record）
- **用途**: 将域名指向另一个域名
- **适用场景**: 子域名别名、CDN配置
- **注意事项**: 不能用于根域名

```dns
# www子域名指向主域名
www IN CNAME example.com.

# CDN配置
static IN CNAME cdn.example.com.
```

#### MX记录（Mail Exchange Record）
- **用途**: 指定邮件服务器
- **优先级**: 数字越小优先级越高

```dns
# 邮件服务器配置
@ IN MX 10 mail.example.com.
@ IN MX 20 mail2.example.com.
```

#### TXT记录（Text Record）
- **用途**: 文本信息存储
- **常见用途**: SPF、DKIM、DMARC验证

```dns
# SPF记录
@ IN TXT "v=spf1 include:_spf.google.com ~all"

# DKIM记录
default._domainkey IN TXT "v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC..."

# DMARC记录
_dmarc IN TXT "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com"
```

#### CAA记录（Certificate Authority Authorization）
- **用途**: 指定可颁发证书的CA机构
- **安全作用**: 防止未经授权的证书颁发

```dns
# 允许Let's Encrypt颁发证书
@ IN CAA 0 issue "letsencrypt.org"
@ IN CAA 0 issuewild "letsencrypt.org"
@ IN CAA 0 iodef "mailto:security@example.com"
```

### 常见DNS服务商配置

#### 阿里云DNS配置步骤

1. 登录阿里云控制台
2. 进入"域名与网站" > "云解析DNS"
3. 选择域名，点击"解析设置"
4. 添加记录：

| 记录类型 | 主机记录 | 解析线路 | 记录值 | TTL |
|---------|---------|---------|-------|-----|
| A | @ | 默认 | 203.0.113.10 | 600 |
| A | www | 默认 | 203.0.113.10 | 600 |
| A | api | 默认 | 203.0.113.11 | 600 |
| MX | @ | 默认 | mail.example.com(10) | 600 |
| TXT | @ | 默认 | v=spf1 include:_spf.google.com ~all | 600 |
| TXT | _dmarc | 默认 | v=DMARC1; p=quarantine | 600 |

#### Cloudflare配置步骤

1. 登录Cloudflare控制台
2. 选择域名，进入"DNS"标签
3. 添加记录：

| Type | Name | Content | Proxy status | TTL |
|------|------|---------|-------------|-----|
| A | @ | 203.0.113.10 | Proxied | Auto |
| A | www | 203.0.113.10 | Proxied | Auto |
| CNAME | api | api.example.com | Proxied | Auto |

### DNS验证方法

#### 使用dig命令验证

```bash
# 验证A记录
dig example.com A

# 验证CNAME记录
dig www.example.com CNAME

# 验证MX记录
dig example.com MX

# 验证TXT记录
dig example.com TXT

# 完整验证
dig example.com ANY +noall +answer
```

#### 使用nslookup验证

```bash
# 基本查询
nslookup example.com

# 指定记录类型
nslookup -type=MX example.com
nslookup -type=TXT example.com

# 指定DNS服务器
nslookup example.com 8.8.8.8
```

#### 在线验证工具

1. **DNS Checker** (dnschecker.org)
2. **What's My DNS**
3. **DNS Propagation Checker**

---

## SSL证书获取

### Let's Encrypt证书获取

#### 准备工作

1. **安装Certbot**

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install certbot

# CentOS/RHEL
sudo yum install certbot

# 使用snap安装（推荐）
sudo snap install --classic certbot
```

2. **验证域名DNS配置**

```bash
# 检查域名解析
dig example.com A
dig www.example.com A

# 验证web服务器访问
curl -I http://example.com
curl -I http://www.example.com
```

#### 证书获取方式

##### 1. Standalone模式（独立模式）

```bash
# 获取证书（需要停止web服务器）
sudo certbot certonly --standalone -d example.com -d www.example.com

# 使用脚本自动获取
./ssl-cert-get.sh example.com admin@example.com
```

##### 2. Webroot模式（推荐）

```bash
# 获取证书（web服务器继续运行）
sudo certbot certonly --webroot -w /var/www/html -d example.com -d www.example.com

# 使用脚本自动获取
./ssl-cert-get.sh -m webroot example.com admin@example.com /var/www/html
```

##### 3. Nginx模式

```bash
# 自动配置Nginx
sudo certbot --nginx -d example.com -d www.example.com

# 使用脚本自动获取
./ssl-cert-get.sh -m nginx example.com admin@example.com
```

##### 4. Apache模式

```bash
# 自动配置Apache
sudo certbot --apache -d example.com -d www.example.com

# 使用脚本自动获取
./ssl-cert-get.sh -m apache example.com admin@example.com
```

#### 证书文件说明

```
/etc/letsencrypt/live/example.com/
├── cert.pem          # 服务器证书
├── chain.pem         # 中间证书
├── fullchain.pem     # 完整证书链（服务器证书+中间证书）
├── privkey.pem       # 私钥文件
└── README            # 说明文件
```

#### 证书验证

```bash
# 检查证书信息
openssl x509 -in /etc/letsencrypt/live/example.com/fullchain.pem -text -noout

# 检查证书有效期
openssl x509 -in /etc/letsencrypt/live/example.com/fullchain.pem -noout -enddate

# 检查证书主题
openssl x509 -in /etc/letsencrypt/live/example.com/fullchain.pem -noout -subject

# 验证证书链
openssl verify -CAfile /etc/letsencrypt/live/example.com/chain.pem /etc/letsencrypt/live/example.com/cert.pem
```

---

## SSL证书管理

### 证书续期

#### 手动续期

```bash
# 续期所有证书
sudo certbot renew

# 续期指定证书
sudo certbot renew --cert-name example.com

# 测试续期（不实际执行）
sudo certbot renew --dry-run

# 使用管理脚本续期
./ssl-manager.sh renew example.com
```

#### 自动续期配置

1. **Cron定时任务**

```bash
# 编辑crontab
sudo crontab -e

# 添加以下内容（每天中午12点检查续期）
0 12 * * * /usr/bin/certbot renew --quiet
```

2. **续期后钩子**

```bash
# 创建续期配置文件
sudo nano /etc/letsencrypt/renewal/example.com.conf

# 添加post-hook重启web服务器
post_hook = systemctl reload nginx
```

3. **使用管理脚本设置**

```bash
# 自动续期配置
./ssl-cert-get.sh example.com admin@example.com
```

### 证书监控

#### 证书状态检查

```bash
# 列出所有证书
./ssl-manager.sh list

# 查看证书详细信息
./ssl-manager.sh info example.com

# 验证证书
./ssl-manager.sh verify example.com

# 监控所有证书
./ssl-manager.sh monitor
```

#### 证书过期监控脚本

```bash
#!/bin/bash
# 证书过期监控脚本

DOMAIN="example.com"
CERT_FILE="/etc/letsencrypt/live/$DOMAIN/fullchain.pem"
WARNING_DAYS=30

if [ ! -f "$CERT_FILE" ]; then
    echo "证书文件不存在"
    exit 1
fi

# 获取过期时间
EXPIRY_DATE=$(openssl x509 -in "$CERT_FILE" -noout -enddate | cut -d= -f2)
EXPIRY_TIMESTAMP=$(date -d "$EXPIRY_DATE" +%s)
CURRENT_TIMESTAMP=$(date +%s)
DAYS_LEFT=$(( (EXPIRY_TIMESTAMP - CURRENT_TIMESTAMP) / 86400 ))

echo "证书 $DOMAIN 剩余 $DAYS_LEFT 天过期"

if [ "$DAYS_LEFT" -lt "$WARNING_DAYS" ]; then
    echo "警告：证书即将过期"
    # 发送告警通知
    # 邮件、钉钉、微信等
fi
```

### 证书备份

#### 手动备份

```bash
# 备份指定证书
./ssl-manager.sh backup example.com

# 备份所有证书
./ssl-manager.sh backup-all

# 使用脚本备份
./ssl-cert-get.sh -b example.com
```

#### 自动备份脚本

```bash
#!/bin/bash
# 自动备份脚本

BACKUP_DIR="/root/ssl-backups"
DATE=$(date +%Y%m%d)
DOMAIN="example.com"

# 创建备份目录
mkdir -p "$BACKUP_DIR/$DATE"

# 备份证书
cp -r "/etc/letsencrypt/live/$DOMAIN" "$BACKUP_DIR/$DATE/"
cp -r "/etc/letsencrypt/archive/$DOMAIN" "$BACKUP_DIR/$DATE/"

# 备份配置文件
cp "/etc/letsencrypt/renewal/$DOMAIN.conf" "$BACKUP_DIR/$DATE/"

echo "证书备份完成: $BACKUP_DIR/$DATE"
```

---

## 自动化部署

### 部署脚本

#### 完整部署脚本

```bash
#!/bin/bash
# 生产环境部署脚本

set -e

DOMAIN=$1
EMAIL=$2
WEBROOT=$3

if [ -z "$DOMAIN" ] || [ -z "$EMAIL" ]; then
    echo "用法: $0 <域名> <邮箱> [webroot路径]"
    exit 1
fi

echo "开始部署SSL证书..."

# 1. 检查DNS配置
echo "检查DNS配置..."
dig +short A "$DOMAIN" | head -1

# 2. 获取SSL证书
echo "获取SSL证书..."
if [ -n "$WEBROOT" ]; then
    ./ssl-cert-get.sh -m webroot "$DOMAIN" "$EMAIL" "$WEBROOT"
else
    ./ssl-cert-get.sh "$DOMAIN" "$EMAIL"
fi

# 3. 配置web服务器
echo "配置web服务器..."
# Nginx配置示例
cat > /etc/nginx/sites-available/"$DOMAIN" << EOF
server {
    listen 80;
    server_name $DOMAIN www.$DOMAIN;
    return 301 https://\$server_name\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name $DOMAIN www.$DOMAIN;

    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;

    location / {
        root /var/www/html;
        index index.html index.htm;
    }
}
EOF

# 启用站点
ln -sf /etc/nginx/sites-available/"$DOMAIN" /etc/nginx/sites-enabled/
nginx -t
systemctl reload nginx

# 4. 设置监控
echo "设置监控..."
./ssl-manager.sh monitor

echo "部署完成！"
```

#### Docker环境部署

```yaml
# docker-compose.yml
version: '3.8'
services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - /etc/letsencrypt:/etc/letsencrypt:ro
      - ./html:/var/www/html
    command: nginx -g 'daemon off;'
    
  certbot:
    image: certbot/certbot
    volumes:
      - /etc/letsencrypt:/etc/letsencrypt
      - ./html:/var/www/html
    command: certbot renew --webroot -w /var/www/html
```

### CI/CD集成

#### GitHub Actions配置

```yaml
# .github/workflows/ssl-deploy.yml
name: SSL Certificate Deployment

on:
  schedule:
    - cron: '0 12 * * *'  # 每天中午12点
  workflow_dispatch:

jobs:
  deploy-ssl:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Setup Certbot
        run: |
          sudo apt update
          sudo apt install -y certbot dnsutils
          
      - name: Deploy SSL Certificate
        run: |
          chmod +x deployment/production/ssl-cert-get.sh
          ./deployment/production/ssl-cert-get.sh example.com admin@example.com /var/www/html
          
      - name: Reload Web Server
        run: |
          sudo systemctl reload nginx
          
      - name: Monitor Certificates
        run: |
          chmod +x deployment/production/ssl-manager.sh
          ./deployment/production/ssl-manager.sh monitor
```

---

## 监控和维护

### 监控指标

#### 1. 证书有效期监控

```bash
#!/bin/bash
# 证书有效期监控

SSL_DIR="/etc/letsencrypt/live"
WARNING_DAYS=30
CRITICAL_DAYS=7

for cert_dir in "$SSL_DIR"/*/; do
    domain=$(basename "$cert_dir")
    cert_file="$cert_dir/fullchain.pem"
    
    if [ -f "$cert_file" ]; then
        expiry_date=$(openssl x509 -in "$cert_file" -noout -enddate | cut -d= -f2)
        expiry_timestamp=$(date -d "$expiry_date" +%s)
        current_timestamp=$(date +%s)
        days_left=$(( (expiry_timestamp - current_timestamp) / 86400 ))
        
        if [ "$days_left" -lt "$CRITICAL_DAYS" ]; then
            echo "CRITICAL: 证书 $domain 剩余 $days_left 天"
            # 发送紧急告警
        elif [ "$days_left" -lt "$WARNING_DAYS" ]; then
            echo "WARNING: 证书 $domain 剩余 $days_left 天"
            # 发送警告
        fi
    fi
done
```

#### 2. SSL连接监控

```bash
#!/bin/bash
# SSL连接监控

DOMAIN="example.com"
TIMEOUT=10

# 测试HTTPS连接
if curl -s --max-time "$TIMEOUT" "https://$DOMAIN" >/dev/null 2>&1; then
    echo "HTTPS连接正常"
else
    echo "HTTPS连接失败"
    # 发送告警
fi

# 检查SSL证书链
echo | openssl s_client -servername "$DOMAIN" -connect "$DOMAIN":443 2>/dev/null | openssl x509 -noout -issuer -subject -dates
```

#### 3. DNS解析监控

```bash
#!/bin/bash
# DNS解析监控

DOMAIN="example.com"
EXPECTED_IP="203.0.113.10"

# 检查A记录
actual_ip=$(dig +short A "$DOMAIN" | head -1)

if [ "$actual_ip" = "$EXPECTED_IP" ]; then
    echo "DNS解析正常: $DOMAIN -> $actual_ip"
else
    echo "DNS解析异常: $DOMAIN -> $actual_ip (期望: $EXPECTED_IP)"
    # 发送告警
fi
```

### 告警配置

#### 邮件告警

```bash
#!/bin/bash
# 邮件告警脚本

send_alert() {
    local subject="$1"
    local message="$2"
    local recipient="admin@example.com"
    
    echo "$message" | mail -s "[SSL监控] $subject" "$recipient"
}

# 使用示例
send_alert "证书即将过期" "域名 example.com 剩余7天过期"
```

#### 钉钉机器人告警

```bash
#!/bin/bash
# 钉钉告警

send_dingtalk() {
    local webhook="$DINGTALK_WEBHOOK"
    local message="$1"
    
    curl -X POST "$webhook" \
        -H 'Content-Type: application/json' \
        -d "{\"msgtype\": \"text\",\"text\": {\"content\": \"$message\"}}"
}

# 使用示例
send_dingtalk "证书 example.com 即将过期，剩余7天"
```

### 日志管理

#### SSL证书日志

```bash
# 创建SSL日志目录
sudo mkdir -p /var/log/ssl
sudo chown root:root /var/log/ssl
sudo chmod 755 /var/log/ssl

# 配置日志轮转
sudo tee /etc/logrotate.d/ssl << EOF
/var/log/ssl/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 root root
}
EOF
```

#### 监控脚本日志

```bash
#!/bin/bash
# 带日志的监控脚本

LOG_FILE="/var/log/ssl-monitor.log"

log_message() {
    echo "$(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$LOG_FILE"
}

# 执行监控并记录日志
log_message "开始证书监控..."
./ssl-manager.sh monitor | tee -a "$LOG_FILE"
log_message "证书监控完成"
```

---

## 故障排除

### 常见问题及解决方案

#### 1. DNS解析问题

**问题**: 域名无法解析

**解决方案**:

```bash
# 1. 检查DNS配置
dig example.com A
dig example.com MX

# 2. 清除本地DNS缓存
sudo systemctl restart systemd-resolved  # Ubuntu/Debian
sudo service network-manager restart     # Ubuntu/Debian
sudo dscacheutil -flushcache             # macOS
ipconfig /flushdns                       # Windows

# 3. 使用公共DNS服务器测试
dig @8.8.8.8 example.com
dig @1.1.1.1 example.com

# 4. 检查DNS传播
# 使用在线工具：dnschecker.org
```

#### 2. 证书获取失败

**问题**: Certbot无法获取证书

**解决方案**:

```bash
# 1. 检查80端口占用
sudo netstat -tlnp | grep :80
sudo lsof -i :80

# 2. 停止冲突服务
sudo systemctl stop apache2  # 如果使用Apache
sudo systemctl stop nginx    # 如果使用Nginx

# 3. 使用standalone模式
sudo certbot certonly --standalone -d example.com

# 4. 检查防火墙
sudo ufw status
sudo iptables -L

# 5. 查看详细日志
sudo certbot --verbose certonly -d example.com
```

#### 3. 证书续期失败

**问题**: 自动续期失败

**解决方案**:

```bash
# 1. 测试续期
sudo certbot renew --dry-run

# 2. 检查续期配置
sudo cat /etc/letsencrypt/renewal/example.com.conf

# 3. 手动续期
sudo certbot renew --cert-name example.com

# 4. 检查web服务器配置
sudo nginx -t
sudo apache2ctl configtest

# 5. 重新加载web服务器
sudo systemctl reload nginx
sudo systemctl reload apache2
```

#### 4. HTTPS连接失败

**问题**: HTTPS无法访问

**解决方案**:

```bash
# 1. 检查证书文件
ls -la /etc/letsencrypt/live/example.com/

# 2. 验证证书
openssl x509 -in /etc/letsencrypt/live/example.com/fullchain.pem -text -noout

# 3. 测试SSL连接
openssl s_client -connect example.com:443 -servername example.com

# 4. 检查web服务器配置
sudo nginx -t
sudo apache2ctl configtest

# 5. 查看web服务器日志
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/apache2/error.log
```

#### 5. 证书链不完整

**问题**: 浏览器显示证书链问题

**解决方案**:

```bash
# 1. 检查证书链
openssl crl2pkcs7 -nocrl -certfile /etc/letsencrypt/live/example.com/fullchain.pem | openssl pkcs7 -print_certs -noout

# 2. 验证证书链
openssl verify -CAfile /etc/letsencrypt/live/example.com/chain.pem /etc/letsencrypt/live/example.com/cert.pem

# 3. 重新获取证书
sudo certbot delete --cert-name example.com
sudo certbot certonly --webroot -w /var/www/html -d example.com

# 4. 检查web服务器配置
# 确保使用fullchain.pem而不是cert.pem
ssl_certificate /etc/letsencrypt/live/example.com/fullchain.pem;
ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
```

### 调试工具

#### SSL连接测试

```bash
# 测试SSL连接
openssl s_client -connect example.com:443 -servername example.com

# 测试特定协议
openssl s_client -connect example.com:443 -tls1_2
openssl s_client -connect example.com:443 -tls1_3

# 测试证书信息
echo | openssl s_client -servername example.com -connect example.com:443 2>/dev/null | openssl x509 -noout -issuer -subject -dates
```

#### DNS调试

```bash
# 详细查询
dig +trace example.com

# 查询特定DNS服务器
dig @8.8.8.8 example.com
dig @1.1.1.1 example.com

# 查询特定记录类型
dig example.com A
dig example.com AAAA
dig example.com MX
dig example.com TXT

# 反向查询
dig -x 203.0.113.10
```

---

## 最佳实践

### 安全配置

#### 1. 强加密配置

```nginx
# Nginx SSL配置示例
server {
    listen 443 ssl http2;
    server_name example.com;

    # 证书配置
    ssl_certificate /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;

    # 安全协议配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;

    # 强加密套件
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;

    # HSTS
    add_header Strict-Transport-Security "max-age=63072000" always;

    # 安全头
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
}
```

#### 2. CAA记录配置

```dns
# 限制证书颁发机构
@ IN CAA 0 issue "letsencrypt.org"
@ IN CAA 0 issuewild "letsencrypt.org"
@ IN CAA 0 iodef "mailto:security@example.com"
```

#### 3. 证书密钥管理

```bash
# 设置适当的文件权限
sudo chmod 600 /etc/letsencrypt/live/example.com/privkey.pem
sudo chmod 644 /etc/letsencrypt/live/example.com/fullchain.pem

# 定期备份私钥（加密存储）
gpg --symmetric --cipher-algo AES256 /etc/letsencrypt/live/example.com/privkey.pem
```

### 性能优化

#### 1. OCSP Stapling

```nginx
# 启用OCSP Stapling
ssl_stapling on;
ssl_stapling_verify on;
resolver 8.8.8.8 8.8.4.4 valid=300s;
resolver_timeout 5s;
```

#### 2. 证书缓存

```nginx
# 证书缓存配置
ssl_session_cache shared:SSL:50m;
ssl_session_timeout 1d;
ssl_session_tickets off;
```

#### 3. HTTP/2配置

```nginx
# 启用HTTP/2
listen 443 ssl http2;
```

### 监控最佳实践

#### 1. 定期检查

```bash
# 创建定期检查脚本
cat > /usr/local/bin/ssl-check.sh << 'EOF'
#!/bin/bash
# 每日SSL检查脚本

LOG_FILE="/var/log/ssl-daily-check.log"
SSL_DIR="/etc/letsencrypt/live"

echo "$(date): 开始SSL检查" >> "$LOG_FILE"

for cert_dir in "$SSL_DIR"/*/; do
    domain=$(basename "$cert_dir")
    
    # 检查证书有效期
    if openssl x509 -checkend 2592000 -noout -in "$cert_dir/fullchain.pem"; then
        echo "$(date): $domain 证书正常" >> "$LOG_FILE"
    else
        echo "$(date): $domain 证书即将过期" >> "$LOG_FILE"
        # 发送告警
    fi
    
    # 检查HTTPS连接
    if curl -s --max-time 10 "https://$domain" >/dev/null; then
        echo "$(date): $domain HTTPS连接正常" >> "$LOG_FILE"
    else
        echo "$(date): $domain HTTPS连接失败" >> "$LOG_FILE"
        # 发送告警
    fi
done

echo "$(date): SSL检查完成" >> "$LOG_FILE"
EOF

chmod +x /usr/local/bin/ssl-check.sh

# 添加到crontab（每天检查）
echo "0 6 * * * /usr/local/bin/ssl-check.sh" | sudo crontab -
```

#### 2. 告警阈值设置

```bash
# 告警阈值配置
WARNING_DAYS=30    # 警告阈值
CRITICAL_DAYS=7    # 紧急阈值
```

#### 3. 监控指标

- 证书剩余天数
- HTTPS连接状态
- SSL握手时间
- 证书链完整性
- DNS解析时间

### 备份策略

#### 1. 定期备份

```bash
# 每日备份脚本
cat > /usr/local/bin/ssl-backup.sh << 'EOF'
#!/bin/bash
# 每日SSL证书备份

BACKUP_DIR="/root/ssl-backups/$(date +%Y%m%d)"
SSL_DIR="/etc/letsencrypt"

mkdir -p "$BACKUP_DIR"

# 备份所有证书
for domain_dir in "$SSL_DIR"/live/*/; do
    domain=$(basename "$domain_dir")
    cp -r "$domain_dir" "$BACKUP_DIR/"
    cp -r "$SSL_DIR/archive/$domain" "$BACKUP_DIR/" 2>/dev/null || true
    cp "$SSL_DIR/renewal/$domain.conf" "$BACKUP_DIR/" 2>/dev/null || true
done

# 压缩备份
cd "$(dirname "$BACKUP_DIR")"
tar -czf "ssl-backup-$(date +%Y%m%d).tar.gz" "$(basename "$BACKUP_DIR")"
rm -rf "$BACKUP_DIR"

echo "SSL证书备份完成: ssl-backup-$(date +%Y%m%d).tar.gz"
EOF

chmod +x /usr/local/bin/ssl-backup.sh
```

#### 2. 异地备份

```bash
# 备份到远程服务器
rsync -avz /root/ssl-backups/ user@backup-server:/backups/ssl/

# 备份到云存储
aws s3 sync /root/ssl-backups/ s3://my-ssl-backups/
```

### 文档管理

#### 1. 配置文档

- 记录所有域名和对应IP地址
- 记录SSL证书配置
- 记录监控和告警配置
- 记录备份策略

#### 2. 操作手册

- 证书获取和续期流程
- 故障排除指南
- 应急响应流程
- 联系人信息

#### 3. 版本控制

```bash
# 使用Git管理配置文件
git init /etc/letsencrypt
git add .
git commit -m "Initial SSL configuration"
```

---

## 总结

本指南提供了生产环境DNS和SSL证书配置的完整解决方案，包括：

1. **DNS配置**: 详细的DNS记录配置指南和验证方法
2. **SSL证书获取**: 多种获取方式和自动化脚本
3. **证书管理**: 续期、监控、备份等管理功能
4. **自动化部署**: 完整的部署脚本和CI/CD集成
5. **监控维护**: 监控指标、告警配置和日志管理
6. **故障排除**: 常见问题解决方案和调试工具
7. **最佳实践**: 安全配置、性能优化和备份策略

通过遵循本指南，您可以建立可靠、安全、高效的DNS和SSL证书管理体系，确保生产环境的稳定运行。

### 相关文件

- `dns-config-guide.md` - 详细的DNS配置指南
- `ssl-cert-get.sh` - SSL证书自动获取脚本
- `ssl-manager.sh` - SSL证书管理工具
- `dns-ssl-config.md` - 本配置文档

### 快速开始

```bash
# 1. 配置DNS记录
# 参考 dns-config-guide.md 配置DNS记录

# 2. 获取SSL证书
./ssl-cert-get.sh example.com admin@example.com /var/www/html

# 3. 配置监控
./ssl-manager.sh monitor

# 4. 设置自动续期
echo "0 12 * * * /usr/bin/certbot renew --quiet" | crontab -

# 5. 定期备份
./ssl-manager.sh backup-all
```

### 支持和反馈

如有问题或建议，请参考故障排除章节或联系技术支持团队。
# DNS和SSL证书配置工具使用说明

## 文件说明

本目录包含以下文件和脚本：

1. **dns-config-guide.md** - 详细的DNS配置指南
2. **ssl-cert-get.sh** - SSL证书自动获取脚本
3. **ssl-manager.sh** - SSL证书管理工具
4. **dns-ssl-config.md** - 完整的DNS和SSL配置文档
5. **dns-ssl-usage.md** - 本使用说明文件

## 快速开始

### 1. DNS配置

参考 `dns-config-guide.md` 文件中的详细说明配置DNS记录。

### 2. SSL证书获取

#### 使用ssl-cert-get.sh脚本：

```bash
# 添加执行权限
chmod +x ssl-cert-get.sh

# 获取证书（webroot模式，推荐）
./ssl-cert-get.sh -m webroot example.com admin@example.com /var/www/html

# 获取证书（standalone模式）
./ssl-cert-get.sh example.com admin@example.com

# 获取证书（nginx模式）
./ssl-cert-get.sh -m nginx example.com admin@example.com
```

#### 脚本功能：
- 支持多种获取模式（standalone、webroot、nginx、apache）
- 自动配置DNS验证
- 自动续期设置
- 证书验证和备份
- 详细日志输出

### 3. SSL证书管理

#### 使用ssl-manager.sh脚本：

```bash
# 添加执行权限
chmod +x ssl-manager.sh

# 查看所有证书
./ssl-manager.sh list

# 查看证书详细信息
./ssl-manager.sh info example.com

# 验证证书
./ssl-manager.sh verify example.com

# 续期证书
./ssl-manager.sh renew example.com

# 续期所有证书
./ssl-manager.sh renew-all

# 备份证书
./ssl-manager.sh backup example.com

# 备份所有证书
./ssl-manager.sh backup-all

# 监控证书状态
./ssl-manager.sh monitor

# 生成状态报告
./ssl-manager.sh report
```

#### 脚本功能：
- 证书列表和状态显示
- 证书详细信息查看
- 证书验证和续期
- 批量操作支持
- 自动备份功能
- 监控和告警
- 状态报告生成

## 常见使用场景

### 场景1：首次部署SSL证书

```bash
# 1. 配置DNS记录（参考dns-config-guide.md）
# 确保域名A记录指向服务器IP

# 2. 获取SSL证书
./ssl-cert-get.sh -m webroot example.com admin@example.com /var/www/html

# 3. 配置web服务器（Nginx示例）
server {
    listen 443 ssl http2;
    server_name example.com www.example.com;
    
    ssl_certificate /etc/letsencrypt/live/example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;
    
    location / {
        root /var/www/html;
        index index.html;
    }
}

# 4. 重启web服务器
sudo systemctl reload nginx
```

### 场景2：证书续期

```bash
# 手动续期
./ssl-manager.sh renew example.com

# 或使用certbot直接续期
sudo certbot renew

# 测试续期
sudo certbot renew --dry-run
```

### 场景3：证书监控

```bash
# 查看所有证书状态
./ssl-manager.sh list

# 监控所有证书
./ssl-manager.sh monitor

# 设置定时监控（添加到crontab）
echo "0 6 * * * /path/to/ssl-manager.sh monitor" | crontab -
```

### 场景4：证书备份

```bash
# 备份单个证书
./ssl-manager.sh backup example.com

# 备份所有证书
./ssl-manager.sh backup-all

# 清理30天前的备份
./ssl-manager.sh cleanup 30
```

## 故障排除

### 问题1：域名解析失败

```bash
# 检查DNS解析
dig example.com A
dig www.example.com A

# 检查DNS传播
# 使用在线工具：dnschecker.org
```

### 问题2：证书获取失败

```bash
# 检查80端口占用
sudo netstat -tlnp | grep :80

# 使用standalone模式
./ssl-cert-get.sh -m standalone example.com admin@example.com

# 查看详细日志
sudo certbot --verbose certonly -d example.com
```

### 问题3：证书续期失败

```bash
# 测试续期
./ssl-manager.sh renew example.com --dry-run

# 检查web服务器配置
sudo nginx -t
sudo systemctl status nginx

# 手动续期
sudo certbot renew --cert-name example.com
```

### 问题4：HTTPS连接失败

```bash
# 检查证书文件
ls -la /etc/letsencrypt/live/example.com/

# 验证证书
openssl x509 -in /etc/letsencrypt/live/example.com/fullchain.pem -text -noout

# 测试SSL连接
openssl s_client -connect example.com:443 -servername example.com
```

## 最佳实践

### 1. 安全配置

```bash
# 设置适当的文件权限
sudo chmod 600 /etc/letsencrypt/live/example.com/privkey.pem
sudo chmod 644 /etc/letsencrypt/live/example.com/fullchain.pem

# 配置强加密套件
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;
```

### 2. 自动续期

```bash
# 配置crontab自动续期
echo "0 12 * * * /usr/bin/certbot renew --quiet" | sudo crontab -

# 或使用脚本续期
echo "0 12 * * * /path/to/ssl-manager.sh renew-all" | crontab -
```

### 3. 监控告警

```bash
# 设置证书过期监控
./ssl-manager.sh monitor

# 配置邮件告警（需要配置mailx）
echo "证书续期成功" | mail -s "SSL证书通知" admin@example.com
```

### 4. 定期备份

```bash
# 每日备份脚本
cat > /usr/local/bin/ssl-backup.sh << 'EOF'
#!/bin/bash
/path/to/ssl-manager.sh backup-all
find /root/ssl-backups -type d -mtime +30 -exec rm -rf {} +
EOF

chmod +x /usr/local/bin/ssl-backup.sh

# 添加到crontab
echo "0 2 * * * /usr/local/bin/ssl-backup.sh" | crontab -
```

## 依赖安装

### Ubuntu/Debian

```bash
# 安装必要工具
sudo apt update
sudo apt install -y certbot dnsutils openssl curl

# 安装管理工具
sudo apt install -y mailutils  # 邮件通知
sudo apt install -y jq         # JSON处理
```

### CentOS/RHEL

```bash
# 安装必要工具
sudo yum install -y certbot bind-utils openssl curl

# 安装EPEL源
sudo yum install -y epel-release

# 安装管理工具
sudo yum install -y mailx      # 邮件通知
sudo yum install -y jq         # JSON处理
```

## 脚本参数说明

### ssl-cert-get.sh 参数

```
用法: ./ssl-cert-get.sh [选项] [域名] [邮箱] [webroot路径]

选项:
  -h, --help              显示帮助信息
  -m, --mode MODE         指定模式: standalone, webroot, nginx, apache
  -r, --renew             续期现有证书
  -v, --verify            验证证书
  -b, --backup            备份证书
  -d, --revoke            吊销证书
  -i, --info              显示证书信息
  -t, --test              测试续期
```

### ssl-manager.sh 参数

```
用法: ./ssl-manager.sh <命令> [参数]

命令:
  list                    列出所有证书
  info <域名>             显示证书详细信息
  verify <域名>           验证证书
  renew <域名>            续期指定证书
  renew-all               续期所有证书
  backup <域名>           备份指定证书
  backup-all              备份所有证书
  monitor                 监控证书状态
  cleanup [天数]          清理过期备份（默认30天）
  report                  生成状态报告
  reload                  重新加载web服务器
  help                    显示帮助信息
```

## 日志位置

- SSL证书获取日志：`/var/log/letsencrypt/letsencrypt.log`
- 证书管理工具日志：`/var/log/ssl-manager.log`
- Web服务器日志：
  - Nginx: `/var/log/nginx/error.log`
  - Apache: `/var/log/apache2/error.log`

## 支持和帮助

- 查看详细文档：`dns-ssl-config.md`
- 查看DNS配置指南：`dns-config-guide.md`
- 运行脚本帮助：`./ssl-cert-get.sh --help` 或 `./ssl-manager.sh help`

## 版本信息

- 创建时间：2025-10-28
- 支持的证书类型：Let's Encrypt（免费SSL证书）
- 支持的web服务器：Nginx、Apache
- 操作系统支持：Ubuntu、Debian、CentOS、RHEL
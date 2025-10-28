# 域名DNS配置指南

## 概述

本指南提供生产环境域名DNS配置的详细说明，包括A记录、CNAME记录等配置方法。

## DNS记录类型说明

### A记录（Address Record）
将域名指向IPv4地址，用于主域名和子域名配置。

### AAAA记录
将域名指向IPv6地址，用于支持IPv6的域名配置。

### CNAME记录（Canonical Name Record）
将域名指向另一个域名，通常用于子域名别名配置。

### MX记录（Mail Exchange Record）
邮件交换记录，指定邮件服务器。

### TXT记录（Text Record）
文本记录，常用于验证域名所有权、SPF记录等。

### NS记录（Name Server Record）
指定域名的权威DNS服务器。

### SRV记录（Service Record）
服务记录，指定特定服务的位置。

## 生产环境DNS配置示例

### 1. 主域名配置

```dns
# 主域名指向Web服务器
@ IN A 203.0.113.10
@ IN AAAA 2001:db8::10

# www子域名
www IN CNAME example.com.
```

### 2. 子域名配置

```dns
# API子域名
api IN A 203.0.113.11
api IN AAAA 2001:db8::11

# 管理后台
admin IN A 203.0.113.12
admin IN AAAA 2001:db8::12

# 静态资源CDN
static IN CNAME cdn.example.com.
```

### 3. 邮件服务配置

```dns
# MX记录配置
@ IN MX 10 mail.example.com.
@ IN MX 20 mail2.example.com.

# SPF记录
@ IN TXT "v=spf1 include:_spf.google.com ~all"

# DKIM记录
default._domainkey IN TXT "v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC..."
```

### 4. 安全相关配置

```dns
# DMARC记录
_dmarc IN TXT "v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com"

# CAA记录（证书颁发授权）
@ IN CAA 0 issue "letsencrypt.org"
@ IN CAA 0 issuewild "letsencrypt.org"
@ IN CAA 0 iodef "mailto:security@example.com"
```

## 常见DNS服务商配置

### 阿里云DNS

1. 登录阿里云控制台
2. 进入"域名与网站" > "云解析DNS"
3. 选择域名，点击"解析设置"
4. 添加记录：

```yaml
记录类型: A
主机记录: @
解析线路: 默认
记录值: 203.0.113.10
TTL: 600
```

### 腾讯云DNS

1. 登录腾讯云控制台
2. 进入"域名与网站" > "DNS解析DNSPod"
3. 选择域名，点击"解析"
4. 添加记录（同阿里云配置）

### Cloudflare

1. 登录Cloudflare控制台
2. 选择域名，进入"DNS"标签
3. 添加记录：

```yaml
Type: A
Name: @
Content: 203.0.113.10
Proxy status: Proxied (橙色云朵开启)
TTL: Auto
```

### GoDaddy

1. 登录GoDaddy账户
2. 进入"My Products" > "DNS"
3. 选择域名，编辑记录
4. 添加相应记录类型

## DNS配置验证

### 使用dig命令验证

```bash
# 验证A记录
dig example.com A

# 验证CNAME记录
dig www.example.com CNAME

# 验证MX记录
dig example.com MX

# 验证TXT记录
dig example.com TXT
```

### 使用nslookup验证

```bash
# 验证A记录
nslookup example.com

# 验证特定记录类型
nslookup -type=MX example.com
```

### 在线DNS检查工具

1. DNS Checker (dnschecker.org)
2. What's My DNS
3. DNS Propagation Checker

## DNS安全配置

### 1. DNSSEC配置

```dns
# DS记录示例
example.com. IN DS 12345 8 2 ABCDEF1234567890ABCDEF1234567890ABCDEF12
```

### 2. 防止DNS劫持

- 启用DNSSEC
- 使用可信的DNS服务器
- 定期检查DNS记录
- 监控DNS解析异常

### 3. DNS缓存配置

```bash
# 清除本地DNS缓存
# Windows
ipconfig /flushdns

# Linux
sudo systemctl restart systemd-resolved
# 或
sudo service network-manager restart

# macOS
sudo dscacheutil -flushcache
```

## 常见问题解决

### 1. DNS传播延迟

- DNS更改可能需要24-48小时全球传播
- 使用不同DNS服务器测试
- 清理本地DNS缓存

### 2. 记录冲突

- 检查是否有重复的记录类型
- 确保主机记录唯一
- 验证TTL值设置

### 3. 解析失败

- 检查记录值格式
- 验证域名拼写
- 确认DNS服务器状态

## 最佳实践

1. **TTL设置**
   - 生产环境：600秒（10分钟）
   - 变更期间：300秒（5分钟）
   - 稳定期：3600秒（1小时）

2. **记录管理**
   - 使用描述性的主机记录
   - 定期备份DNS配置
   - 文档化所有DNS记录

3. **安全考虑**
   - 启用DNSSEC
   - 配置CAA记录限制证书颁发
   - 使用强密码保护DNS账户

4. **监控和告警**
   - 监控DNS解析时间
   - 设置DNS故障告警
   - 定期验证DNS配置

## 自动化配置

### 使用API配置DNS

```bash
# 阿里云API示例
aliyun alidns AddDomainRecord \
  --DomainName example.com \
  --RR @ \
  --Type A \
  --Value 203.0.113.10

# Cloudflare API示例
curl -X POST "https://api.cloudflare.com/client/v4/zones/{zone_id}/dns_records" \
  -H "Authorization: Bearer {api_token}" \
  -H "Content-Type: application/json" \
  --data '{"type":"A","name":"example.com","content":"203.0.113.10"}'
```

### Terraform配置示例

```hcl
resource "cloudflare_record" "main" {
  zone_id = cloudflare_zone.main.id
  name    = "@"
  value   = "203.0.113.10"
  type    = "A"
  ttl     = 600
}
```

## 备份和恢复

### 导出DNS配置

```bash
# 使用dig批量导出
dig @8.8.8.8 example.com ANY +noall +answer > dns_backup.txt

# 使用nslookup导出
nslookup -query=any example.com > dns_backup.txt
```

### 恢复DNS配置

1. 登录DNS服务商控制台
2. 导入备份的记录
3. 验证记录正确性
4. 等待DNS传播完成

---

**注意事项：**
- 修改DNS记录前请备份现有配置
- 生产环境修改前请在测试环境验证
- 重要域名建议设置DNS监控告警
- 定期检查DNS配置安全性
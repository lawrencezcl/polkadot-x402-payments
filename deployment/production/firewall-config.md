# 生产环境防火墙配置文档

## 文档信息

- **文档版本**: 1.0
- **创建日期**: 2025-10-28 18:44:48
- **最后更新**: 2025-10-28 18:44:48
- **文档作者**: 系统安全团队
- **审批人**: 安全主管

## 1. 概述

本文档详细描述了生产环境防火墙的配置方案，包括端口开放策略、安全组规则、网络访问控制等内容。配置遵循最小权限原则，确保系统安全性的同时保证业务正常运行。

### 1.1 配置目标

- 开放必要端口：80(HTTP)、443(HTTPS)、8080(Traefik)、3000(Grafana)、9090(Prometheus)
- 实施严格的访问控制
- 建立多层安全防护
- 确保网络服务可用性
- 符合安全合规要求

### 1.2 适用范围

- 生产环境Web服务器
- 反向代理服务（Traefik）
- 监控服务（Grafana、Prometheus）
- 数据库服务器
- 管理服务器

## 2. 端口配置详情

### 2.1 开放端口清单

| 端口号 | 协议 | 服务 | 用途 | 访问范围 | 优先级 |
|--------|------|------|------|----------|--------|
| 80 | TCP | HTTP | Web服务访问 | 0.0.0.0/0 | 高 |
| 443 | TCP | HTTPS | 安全Web服务 | 0.0.0.0/0 | 高 |
| 8080 | TCP | Traefik | 反向代理管理 | 管理网络 | 高 |
| 3000 | TCP | Grafana | 监控面板 | 监控网络 | 中 |
| 9090 | TCP | Prometheus | 监控数据 | 监控网络 | 中 |
| 22 | TCP | SSH | 远程管理 | 管理员IP | 高 |

### 2.2 端口安全策略

#### 2.2.1 HTTP/HTTPS端口
- **端口**: 80/443
- **协议**: TCP
- **访问范围**: 0.0.0.0/0（互联网）
- **安全措施**:
  - 强制HTTPS重定向
  - SSL/TLS加密
  - 防止HTTP明文攻击
  - 限制连接速率

#### 2.2.2 Traefik代理端口
- **端口**: 8080
- **协议**: TCP
- **访问范围**: 管理网络段
- **安全措施**:
  - 仅限管理网络访问
  - 启用身份认证
  - 限制API调用频率
  - 审计日志记录

#### 2.2.3 监控服务端口
- **Grafana**: 3000
- **Prometheus**: 9090
- **协议**: TCP
- **访问范围**: 监控网络段
- **安全措施**:
  - 仅限监控网络访问
  - 启用访问控制
  - 限制数据查询频率
  - 敏感操作审计

#### 2.2.4 SSH管理端口
- **端口**: 22
- **协议**: TCP
- **访问范围**: 管理员IP段
- **安全措施**:
  - 仅限授权IP访问
  - 禁用密码登录
  - 启用密钥认证
  - 登录失败限制

## 3. UFW防火墙配置

### 3.1 UFW基础配置

```bash
# 重置UFW规则
sudo ufw --force reset

# 设置默认策略
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw default deny forward
```

### 3.2 端口开放规则

```bash
# 开放HTTP端口
sudo ufw allow 80/tcp

# 开放HTTPS端口
sudo ufw allow 443/tcp

# 开放Traefik端口
sudo ufw allow 8080/tcp

# 开放Grafana监控端口
sudo ufw allow 3000/tcp

# 开放Prometheus监控端口
sudo ufw allow 9090/tcp

# 开放SSH管理端口
sudo ufw allow 22/tcp

# 允许回环接口
sudo ufw allow in on lo

# 启用UFW
sudo ufw --force enable
```

### 3.3 UFW高级规则

```bash
# 限制SSH连接频率（每分钟最多3次）
sudo ufw limit 22/tcp

# 限制HTTP/HTTPS连接频率
sudo ufw limit 80/tcp
sudo ufw limit 443/tcp

# 允许特定IP段访问管理端口
sudo ufw allow from 192.168.1.0/24 to any port 8080
sudo ufw allow from 192.168.1.0/24 to any port 3000
sudo ufw allow from 192.168.1.0/24 to any port 9090

# 拒绝恶意IP
sudo ufw deny from 192.168.100.0/24

# 记录被拒绝的连接
sudo ufw logging on
```

## 4. iptables防火墙配置

### 4.1 iptables基础规则

```bash
# 清空现有规则
sudo iptables -F
sudo iptables -X
sudo iptables -t nat -F
sudo iptables -t nat -X
sudo iptables -t mangle -F
sudo iptables -t mangle -X

# 设置默认策略
sudo iptables -P INPUT DROP
sudo iptables -P FORWARD DROP
sudo iptables -P OUTPUT ACCEPT
```

### 4.2 基础安全规则

```bash
# 允许回环接口
sudo iptables -A INPUT -i lo -j ACCEPT
sudo iptables -A OUTPUT -o lo -j ACCEPT

# 允许已建立的连接
sudo iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# 允许SSH连接（限制频率）
sudo iptables -A INPUT -p tcp --dport 22 -m state --state NEW -m recent --set --name SSH
sudo iptables -A INPUT -p tcp --dport 22 -m state --state NEW -m recent --update --seconds 60 --hitcount 4 --name SSH -j DROP
sudo iptables -A INPUT -p tcp --dport 22 -j ACCEPT
```

### 4.3 应用服务规则

```bash
# 允许HTTP连接
sudo iptables -A INPUT -p tcp --dport 80 -m state --state NEW -m limit --limit 25/minute --limit-burst 100 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 80 -j ACCEPT

# 允许HTTPS连接
sudo iptables -A INPUT -p tcp --dport 443 -m state --state NEW -m limit --limit 25/minute --limit-burst 100 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 443 -j ACCEPT

# 允许Traefik管理端口
sudo iptables -A INPUT -p tcp --dport 8080 -s 192.168.1.0/24 -j ACCEPT

# 允许Grafana监控端口
sudo iptables -A INPUT -p tcp --dport 3000 -s 192.168.1.0/24 -j ACCEPT

# 允许Prometheus监控端口
sudo iptables -A INPUT -p tcp --dport 9090 -s 192.168.1.0/24 -j ACCEPT
```

### 4.4 防护规则

```bash
# 防止SYN洪水攻击
sudo iptables -A INPUT -p tcp --syn -m limit --limit 2/s --limit-burst 30 -j ACCEPT

# 防止ping洪水攻击
sudo iptables -A INPUT -p icmp --icmp-type echo-request -m limit --limit 1/s -j ACCEPT

# 防止端口扫描
sudo iptables -A INPUT -m recent --name portscan --rcheck --seconds 86400 -j DROP

# 防止暴力破解SSH
sudo iptables -A INPUT -p tcp --dport 22 -m recent --name sshbrute --set
sudo iptables -A INPUT -p tcp --dport 22 -m recent --name sshbrute --rcheck --seconds 60 --hitcount 4 -j DROP

# 记录被拒绝的连接
sudo iptables -A INPUT -m limit --limit 5/min -j LOG --log-prefix "iptables denied: " --log-level 7
```

### 4.5 保存iptables规则

```bash
# 保存规则到文件
sudo iptables-save > /etc/iptables/rules.v4

# 或者使用iptables-persistent
sudo netfilter-persistent save
```

## 5. 安全组配置

### 5.1 AWS安全组配置

```hcl
# Web服务器安全组
resource "aws_security_group" "web_server" {
  name_prefix = "prod-web-server-"
  description = "生产环境Web服务器安全组"
  vpc_id      = var.vpc_id

  # HTTP访问
  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "HTTP访问"
  }

  # HTTPS访问
  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
    description = "HTTPS访问"
  }

  # SSH管理
  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = var.admin_ip_blocks
    description = "SSH管理访问"
  }

  # 出站规则
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
    description = "允许所有出站流量"
  }
}
```

### 5.2 阿里云安全组配置

```hcl
# 基础Web服务安全组
resource "alicloud_security_group" "web_sg" {
  name_regex = "prod-web-sg"
  description = "生产环境Web服务安全组"
  vpc_id = var.vpc_id
}

# HTTP访问规则
resource "alicloud_security_group_rule" "http_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "80/80"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = "0.0.0.0/0"
  description       = "HTTP访问"
}

# HTTPS访问规则
resource "alicloud_security_group_rule" "https_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "443/443"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = "0.0.0.0/0"
  description       = "HTTPS访问"
}

# Traefik管理界面规则
resource "alicloud_security_group_rule" "traefik_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "8080/8080"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = var.monitoring_ip_blocks
  description       = "Traefik管理界面"
}

# Grafana监控规则
resource "alicloud_security_group_rule" "grafana_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "3000/3000"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = var.monitoring_ip_blocks
  description       = "Grafana监控面板"
}

# Prometheus监控规则
resource "alicloud_security_group_rule" "prometheus_ingress" {
  type              = "ingress"
  ip_protocol       = "tcp"
  port_range        = "9090/9090"
  security_group_id = alicloud_security_group.web_sg.id
  cidr_ip           = var.monitoring_ip_blocks
  description       = "Prometheus监控"
}
```

## 6. 网络访问控制

### 6.1 IP白名单配置

#### 6.1.1 管理员访问控制
```bash
# 仅允许特定IP段访问SSH
sudo ufw allow from 192.168.1.0/24 to any port 22

# 仅允许特定IP段访问管理端口
sudo ufw allow from 192.168.1.0/24 to any port 8080
sudo ufw allow from 192.168.1.0/24 to any port 3000
sudo ufw allow from 192.168.1.0/24 to any port 9090
```

#### 6.1.2 地理位置限制
```bash
# 拒绝特定国家IP段（示例）
sudo ufw deny from 1.0.0.0/8
sudo ufw deny from 2.0.0.0/8
```

### 6.2 网络分段

#### 6.2.1 DMZ区域
- **网段**: 192.168.10.0/24
- **服务**: Web服务器、负载均衡器
- **访问**: 互联网可访问

#### 6.2.2 应用区域
- **网段**: 192.168.20.0/24
- **服务**: 应用程序服务器
- **访问**: 仅DMZ区域可访问

#### 6.2.3 数据区域
- **网段**: 192.168.30.0/24
- **服务**: 数据库服务器
- **访问**: 仅应用区域可访问

#### 6.2.4 管理区域
- **网段**: 192.168.100.0/24
- **服务**: 管理服务器、监控服务器
- **访问**: 管理员IP段

## 7. 监控和日志

### 7.1 防火墙状态监控

```bash
# 检查UFW状态
sudo ufw status verbose

# 检查iptables规则
sudo iptables -L -n -v

# 检查监听端口
sudo netstat -tlnp | grep -E ':(80|443|8080|3000|9090|22)\s'
```

### 7.2 日志配置

#### 7.2.1 UFW日志
```bash
# 启用UFW日志
sudo ufw logging on

# 日志级别
sudo ufw logging medium
```

#### 7.2.2 iptables日志
```bash
# 添加日志规则
sudo iptables -A INPUT -m limit --limit 5/min -j LOG --log-prefix "iptables denied: " --log-level 7

# 查看日志
sudo tail -f /var/log/ufw.log
sudo tail -f /var/log/kern.log
```

### 7.3 监控脚本

```bash
#!/bin/bash
# 防火墙状态监控脚本

LOG_FILE="/var/log/firewall-monitor.log"
DATE=$(date '+%Y-%m-%d %H:%M:%S')

# 检查UFW状态
UFW_STATUS=$(sudo ufw status | grep "Status:" | awk '{print $2}')
if [ "$UFW_STATUS" != "active" ]; then
    echo "[$DATE] WARNING: UFW is not active!" >> $LOG_FILE
fi

# 检查关键端口
PORTS=(80 443 8080 3000 9090 22)
for port in "${PORTS[@]}"; do
    if ! netstat -tlnp | grep -q ":$port "; then
        echo "[$DATE] WARNING: Port $port is not listening!" >> $LOG_FILE
    fi
done

# 检查连接数
CONNECTIONS=$(netstat -an | grep :80 | wc -l)
echo "[$DATE] HTTP connections: $CONNECTIONS" >> $LOG_FILE
```

## 8. 性能优化

### 8.1 连接限制

```bash
# 限制并发连接数
sudo iptables -A INPUT -p tcp --dport 80 -m connlimit --connlimit-above 100 -j DROP
sudo iptables -A INPUT -p tcp --dport 443 -m connlimit --connlimit-above 100 -j DROP
```

### 8.2 速率限制

```bash
# 限制新连接速率
sudo iptables -A INPUT -p tcp --dport 80 -m state --state NEW -m limit --limit 10/minute --limit-burst 20 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 443 -m state --state NEW -m limit --limit 10/minute --limit-burst 20 -j ACCEPT
```

### 8.3 内存优化

```bash
# 优化iptables内存使用
echo 1 > /proc/sys/net/netfilter/nf_conntrack_max
```

## 9. 维护和更新

### 9.1 定期维护任务

#### 9.1.1 每日任务
- 检查防火墙状态
- 查看安全日志
- 监控系统资源

#### 9.1.2 每周任务
- 备份防火墙配置
- 分析访问日志
- 更新威胁情报

#### 9.1.3 每月任务
- 审查防火墙规则
- 更新安全策略
- 进行安全扫描

### 9.2 配置备份

```bash
#!/bin/bash
# 防火墙配置备份脚本

BACKUP_DIR="/root/firewall-backup-$(date +%Y%m%d)"
mkdir -p $BACKUP_DIR

# 备份UFW配置
sudo cp -r /etc/ufw $BACKUP_DIR/

# 备份iptables规则
sudo iptables-save > $BACKUP_DIR/iptables.rules

# 压缩备份
tar -czf $BACKUP_DIR.tar.gz $BACKUP_DIR
rm -rf $BACKUP_DIR

echo "Backup saved to: $BACKUP_DIR.tar.gz"
```

### 9.3 配置恢复

```bash
#!/bin/bash
# 防火墙配置恢复脚本

BACKUP_FILE="$1"

if [ -z "$BACKUP_FILE" ]; then
    echo "Usage: $0 <backup_file.tar.gz>"
    exit 1
fi

# 解压备份
tar -xzf $BACKUP_FILE
BACKUP_DIR=$(basename $BACKUP_FILE .tar.gz)

# 停止UFW
sudo ufw disable

# 恢复UFW配置
sudo cp -r $BACKUP_DIR/ufw /etc/

# 恢复iptables规则
sudo iptables-restore < $BACKUP_DIR/iptables.rules

# 重启UFW
sudo ufw enable

echo "Configuration restored from: $BACKUP_FILE"
```

## 10. 故障排除

### 10.1 常见问题

#### 10.1.1 端口无法访问
```bash
# 检查端口是否监听
sudo netstat -tlnp | grep :80

# 检查防火墙规则
sudo ufw status
sudo iptables -L -n -v

# 检查服务状态
sudo systemctl status nginx
```

#### 10.1.2 连接被拒绝
```bash
# 查看防火墙日志
sudo tail -f /var/log/ufw.log
sudo tail -f /var/log/kern.log

# 检查连接跟踪
sudo conntrack -L
```

### 10.2 调试命令

```bash
# 实时监控防火墙日志
sudo tail -f /var/log/ufw.log

# 查看连接状态
sudo ss -tuln

# 检查网络接口
sudo ip addr show

# 查看路由表
sudo ip route show
```

## 11. 安全检查清单

### 11.1 配置检查

- [ ] 防火墙服务已启动并启用
- [ ] 默认策略设置为拒绝
- [ ] 仅开放必要端口
- [ ] SSH访问限制为授权IP
- [ ] 监控服务仅限内网访问
- [ ] 日志记录已启用
- [ ] 备份配置已创建

### 11.2 安全测试

- [ ] 端口扫描测试
- [ ] 渗透测试
- [ ] DDoS防护测试
- [ ] 访问控制测试
- [ ] 日志功能测试
- [ ] 性能压力测试

### 11.3 合规检查

- [ ] 符合安全策略要求
- [ ] 满足合规标准
- [ ] 文档完整更新
- [ ] 培训已完成
- [ ] 审计日志完整

## 12. 应急响应

### 12.1 紧急情况处理

#### 12.1.1 网络攻击
```bash
# 立即封禁攻击IP
sudo ufw deny from <attacker_ip>

# 启用严格模式
sudo ufw default deny incoming
sudo ufw default deny outgoing

# 恢复基本服务
sudo ufw allow out 53  # DNS
sudo ufw allow out 80  # HTTP
sudo ufw allow out 443 # HTTPS
```

#### 12.1.2 服务故障
```bash
# 检查服务状态
sudo systemctl status nginx
sudo systemctl status traefik

# 重启服务
sudo systemctl restart nginx
sudo systemctl restart traefik

# 检查防火墙配置
sudo ufw status verbose
sudo iptables -L -n
```

### 12.2 恢复流程

1. **评估影响**: 确定故障范围和影响
2. **隔离问题**: 限制问题扩散
3. **实施修复**: 应用修复措施
4. **验证功能**: 测试服务恢复
5. **监控观察**: 持续监控系统状态
6. **总结改进**: 分析原因，改进防护

## 13. 附录

### 13.1 相关文件

- 防火墙配置脚本: `firewall-setup.sh`
- 安全组配置: `security-groups.tf`
- 网络安全策略: `network-security-policy.md`
- 监控脚本: `monitor-firewall.sh`
- 备份脚本: `backup-firewall.sh`

### 13.2 参考资料

- [UFW官方文档](https://help.ubuntu.com/community/UFW)
- [iptables指南](https://www.netfilter.org/documentation/)
- [AWS安全组文档](https://docs.aws.amazon.com/vpc/latest/userguide/VPC_SecurityGroups.html)
- [阿里云安全组文档](https://help.aliyun.com/document_detail/25468.html)

### 13.3 联系信息

- **安全团队**: security@company.com
- **技术支持**: support@company.com
- **紧急联系**: +86-xxx-xxxx-xxxx

---

**重要提醒**: 
1. 在生产环境中应用防火墙配置前，请在测试环境中充分验证
2. 定期审查和更新防火墙规则，确保安全策略的有效性
3. 保持防火墙软件的及时更新，修补已知安全漏洞
4. 建立完善的日志监控和告警机制，及时发现和处理安全事件

**文档状态**: ✅ 已完成
**下次更新**: 2025-11-28
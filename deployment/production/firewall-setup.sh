#!/bin/bash

# 生产环境防火墙配置脚本
# 配置时间: 2025-10-28 18:44:48
# 作者: 系统管理员
# 版本: 1.0

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查是否为root用户
check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "此脚本需要root权限运行"
        exit 1
    fi
}

# 安装必要的工具
install_tools() {
    log_info "安装必要的防火墙工具..."
    
    # 更新包列表
    apt update -y
    
    # 安装ufw和iptables
    apt install -y ufw iptables-persistent
    
    log_info "工具安装完成"
}

# 配置UFW防火墙
configure_ufw() {
    log_info "配置UFW防火墙..."
    
    # 重置UFW规则
    ufw --force reset
    
    # 设置默认策略
    ufw default deny incoming
    ufw default allow outgoing
    ufw default deny forward
    
    # 开放必要端口
    log_info "开放HTTP端口80..."
    ufw allow 80/tcp
    
    log_info "开放HTTPS端口443..."
    ufw allow 443/tcp
    
    log_info "开放Traefik代理端口8080..."
    ufw allow 8080/tcp
    
    log_info "开放Grafana监控端口3000..."
    ufw allow 3000/tcp
    
    log_info "开放Prometheus监控端口9090..."
    ufw allow 9090/tcp
    
    # 允许SSH连接（端口22）
    log_info "允许SSH连接..."
    ufw allow 22/tcp
    
    # 允许回环接口
    ufw allow in on lo
    
    # 启用UFW
    log_info "启用UFW防火墙..."
    ufw --force enable
    
    log_info "UFW配置完成"
}

# 配置iptables规则
configure_iptables() {
    log_info "配置iptables规则..."
    
    # 清空现有规则
    iptables -F
    iptables -X
    iptables -t nat -F
    iptables -t nat -X
    iptables -t mangle -F
    iptables -t mangle -X
    
    # 设置默认策略
    iptables -P INPUT DROP
    iptables -P FORWARD DROP
    iptables -P OUTPUT ACCEPT
    
    # 允许回环接口
    iptables -A INPUT -i lo -j ACCEPT
    iptables -A OUTPUT -o lo -j ACCEPT
    
    # 允许已建立的连接
    iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
    
    # 允许SSH连接
    iptables -A INPUT -p tcp --dport 22 -j ACCEPT
    
    # 允许HTTP连接
    iptables -A INPUT -p tcp --dport 80 -j ACCEPT
    
    # 允许HTTPS连接
    iptables -A INPUT -p tcp --dport 443 -j ACCEPT
    
    # 允许Traefik代理端口
    iptables -A INPUT -p tcp --dport 8080 -j ACCEPT
    
    # 允许Grafana监控端口
    iptables -A INPUT -p tcp --dport 3000 -j ACCEPT
    
    # 允许Prometheus监控端口
    iptables -A INPUT -p tcp --dport 9090 -j ACCEPT
    
    # 防止SYN洪水攻击
    iptables -A INPUT -p tcp --syn -m limit --limit 2/s --limit-burst 30 -j ACCEPT
    
    # 防止ping洪水攻击
    iptables -A INPUT -p icmp --icmp-type echo-request -m limit --limit 1/s -j ACCEPT
    
    # 防止端口扫描
    iptables -A INPUT -m recent --name portscan --rcheck --seconds 86400 -j DROP
    
    # 防止暴力破解SSH
    iptables -A INPUT -p tcp --dport 22 -m recent --name sshbrute --set
    iptables -A INPUT -p tcp --dport 22 -m recent --name sshbrute --rcheck --seconds 60 --hitcount 4 -j DROP
    
    # 记录被拒绝的连接
    iptables -A INPUT -m limit --limit 5/min -j LOG --log-prefix "iptables denied: " --log-level 7
    
    # 保存规则
    iptables-save > /etc/iptables/rules.v4
    
    log_info "iptables配置完成"
}

# 配置网络接口
configure_interfaces() {
    log_info "配置网络接口..."
    
    # 允许Docker网络（如果使用Docker）
    if command -v docker &> /dev/null; then
        iptables -A FORWARD -i docker0 -j ACCEPT
        iptables -A FORWARD -o docker0 -j ACCEPT
    fi
    
    # 允许容器间通信
    iptables -A FORWARD -j ACCEPT
    
    log_info "网络接口配置完成"
}

# 验证配置
verify_config() {
    log_info "验证防火墙配置..."
    
    # 检查UFW状态
    echo "=== UFW状态 ==="
    ufw status verbose
    
    echo -e "\n=== iptables规则 ==="
    iptables -L -n -v
    
    echo -e "\n=== 监听端口 ==="
    netstat -tlnp | grep -E ':(80|443|8080|3000|9090|22)\s'
    
    log_info "配置验证完成"
}

# 备份现有配置
backup_config() {
    log_info "备份现有配置..."
    
    BACKUP_DIR="/root/firewall-backup-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$BACKUP_DIR"
    
    # 备份UFW配置
    if [ -f /etc/ufw/ufw.conf ]; then
        cp /etc/ufw/ufw.conf "$BACKUP_DIR/"
    fi
    
    # 备份iptables配置
    if [ -f /etc/iptables/rules.v4 ]; then
        cp /etc/iptables/rules.v4 "$BACKUP_DIR/"
    fi
    
    # 备份当前规则
    iptables-save > "$BACKUP_DIR/iptables-backup.rules"
    
    log_info "配置已备份到: $BACKUP_DIR"
}

# 恢复配置
restore_config() {
    local backup_dir="$1"
    
    if [ -z "$backup_dir" ] || [ ! -d "$backup_dir" ]; then
        log_error "请提供有效的备份目录路径"
        exit 1
    fi
    
    log_info "从备份恢复配置: $backup_dir"
    
    # 停止UFW
    ufw disable
    
    # 恢复iptables规则
    if [ -f "$BACKUP_DIR/iptables-backup.rules" ]; then
        iptables-restore < "$BACKUP_DIR/iptables-backup.rules"
    fi
    
    log_info "配置恢复完成"
}

# 主函数
main() {
    log_info "开始配置生产环境防火墙..."
    
    check_root
    backup_config
    install_tools
    configure_ufw
    configure_iptables
    configure_interfaces
    verify_config
    
    log_info "防火墙配置完成！"
    log_warn "请确保在生产环境中测试所有服务"
    log_warn "建议定期检查和更新防火墙规则"
}

# 显示帮助信息
show_help() {
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  -h, --help     显示此帮助信息"
    echo "  -r, --restore  恢复配置"
    echo "  -b, --backup   仅备份配置"
    echo "  -v, --verify   仅验证配置"
    echo ""
    echo "示例:"
    echo "  $0                    # 完整配置"
    echo "  $0 --backup           # 仅备份"
    echo "  $0 --restore /path/to/backup  # 恢复配置"
}

# 解析命令行参数
case "${1:-}" in
    -h|--help)
        show_help
        exit 0
        ;;
    -r|--restore)
        restore_config "$2"
        exit 0
        ;;
    -b|--backup)
        backup_config
        exit 0
        ;;
    -v|--verify)
        verify_config
        exit 0
        ;;
    "")
        main
        exit 0
        ;;
    *)
        log_error "未知选项: $1"
        show_help
        exit 1
        ;;
esac
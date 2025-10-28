#!/bin/bash

# 防火墙配置备份脚本
# 用于备份和恢复生产环境防火墙配置
# 创建时间: 2025-10-28 18:44:48

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置变量
BACKUP_BASE_DIR="/root/firewall-backups"
TIMESTAMP=$(date '+%Y%m%d-%H%M%S')
BACKUP_DIR="$BACKUP_BASE_DIR/$TIMESTAMP"
LOG_FILE="/var/log/firewall-backup.log"

# 创建备份目录
mkdir -p $BACKUP_DIR

# 日志函数
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [INFO] $1" >> $LOG_FILE
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [WARN] $1" >> $LOG_FILE
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [ERROR] $1" >> $LOG_FILE
}

# 检查权限
check_permissions() {
    if [[ $EUID -ne 0 ]]; then
        log_error "此脚本需要root权限运行"
        exit 1
    fi
}

# 备份UFW配置
backup_ufw() {
    log_info "备份UFW配置..."
    
    UFW_BACKUP_DIR="$BACKUP_DIR/ufw"
    mkdir -p $UFW_BACKUP_DIR
    
    # 备份UFW配置文件
    if [ -d /etc/ufw ]; then
        cp -r /etc/ufw/* $UFW_BACKUP_DIR/
        log_info "UFW配置文件已备份"
    fi
    
    # 导出UFW规则
    if command -v ufw &> /dev/null; then
        ufw status verbose > $UFW_BACKUP_DIR/ufw-status.txt
        ufw status numbered > $UFW_BACKUP_DIR/ufw-numbered.txt
        
        # 备份规则到JSON格式
        ufw status verbose --json > $UFW_BACKUP_DIR/ufw-rules.json 2>/dev/null || true
        
        log_info "UFW规则已导出"
    fi
}

# 备份iptables配置
backup_iptables() {
    log_info "备份iptables配置..."
    
    IPTABLES_BACKUP_DIR="$BACKUP_DIR/iptables"
    mkdir -p $IPTABLES_BACKUP_DIR
    
    # 保存当前iptables规则
    iptables-save > $IPTABLES_BACKUP_DIR/iptables-rules.v4
    ip6tables-save > $IPTABLES_BACKUP_DIR/ip6tables-rules.v6 2>/dev/null || true
    
    # 备份iptables配置文件
    if [ -f /etc/iptables/rules.v4 ]; then
        cp /etc/iptables/rules.v4 $IPTABLES_BACKUP_DIR/
    fi
    
    if [ -f /etc/iptables/rules.v6 ]; then
        cp /etc/iptables/rules.v6 $IPTABLES_BACKUP_DIR/
    fi
    
    # 备份netfilter-persistent配置
    if [ -d /etc/iptables ]; then
        cp -r /etc/iptables/* $IPTABLES_BACKUP_DIR/ 2>/dev/null || true
    fi
    
    # 保存详细的iptables信息
    {
        echo "=== iptables filter table ==="
        iptables -L -n -v
        echo -e "\n=== iptables nat table ==="
        iptables -t nat -L -n -v
        echo -e "\n=== iptables mangle table ==="
        iptables -t mangle -L -n -v
        echo -e "\n=== iptables raw table ==="
        iptables -t raw -L -n -v 2>/dev/null || true
        echo -e "\n=== iptables security table ==="
        iptables -t security -L -n -v 2>/dev/null || true
    } > $IPTABLES_BACKUP_DIR/iptables-detailed.txt
    
    log_info "iptables配置已备份"
}

# 备份网络配置
backup_network_config() {
    log_info "备份网络配置..."
    
    NETWORK_BACKUP_DIR="$BACKUP_DIR/network"
    mkdir -p $NETWORK_BACKUP_DIR
    
    # 备份网络接口配置
    if [ -d /etc/network ]; then
        cp -r /etc/network/* $NETWORK_BACKUP_DIR/
    fi
    
    # 备份hosts文件
    if [ -f /etc/hosts ]; then
        cp /etc/hosts $NETWORK_BACKUP_DIR/
    fi
    
    # 备份hostname
    if [ -f /etc/hostname ]; then
        cp /etc/hostname $NETWORK_BACKUP_DIR/
    fi
    
    # 备份resolv.conf
    if [ -f /etc/resolv.conf ]; then
        cp /etc/resolv.conf $NETWORK_BACKUP_DIR/
    fi
    
    # 保存当前网络状态
    {
        echo "=== 网络接口信息 ==="
        ip addr show
        echo -e "\n=== 路由表 ==="
        ip route show
        echo -e "\n=== 邻居表 ==="
        ip neigh show
        echo -e "\n=== 网络统计 ==="
        netstat -i
    } > $NETWORK_BACKUP_DIR/network-status.txt
    
    log_info "网络配置已备份"
}

# 备份系统安全配置
backup_security_config() {
    log_info "备份系统安全配置..."
    
    SECURITY_BACKUP_DIR="$BACKUP_DIR/security"
    mkdir -p $SECURITY_BACKUP_DIR
    
    # 备份SSH配置
    if [ -d /etc/ssh ]; then
        cp -r /etc/ssh/* $SECURITY_BACKUP_DIR/
    fi
    
    # 备份fail2ban配置
    if [ -d /etc/fail2ban ]; then
        cp -r /etc/fail2ban/* $SECURITY_BACKUP_DIR/
    fi
    
    # 备份pam配置
    if [ -d /etc/pam.d ]; then
        cp -r /etc/pam.d/* $SECURITY_BACKUP_DIR/
    fi
    
    # 备份sudoers配置
    if [ -f /etc/sudoers ]; then
        cp /etc/sudoers $SECURITY_BACKUP_DIR/
    fi
    
    # 备份用户和组信息
    {
        echo "=== 用户信息 ==="
        cat /etc/passwd
        echo -e "\n=== 组信息 ==="
        cat /etc/group
        echo -e "\n=== sudoers ==="
        cat /etc/sudoers 2>/dev/null || true
    } > $SECURITY_BACKUP_DIR/users-groups.txt
    
    log_info "系统安全配置已备份"
}

# 备份应用程序配置
backup_app_configs() {
    log_info "备份应用程序配置..."
    
    APP_BACKUP_DIR="$BACKUP_DIR/applications"
    mkdir -p $APP_BACKUP_DIR
    
    # 备份Nginx配置
    if [ -d /etc/nginx ]; then
        cp -r /etc/nginx/* $APP_BACKUP_DIR/nginx/
    fi
    
    # 备份Apache配置
    if [ -d /etc/apache2 ]; then
        cp -r /etc/apache2/* $APP_BACKUP_DIR/apache2/
    fi
    
    # 备份Traefik配置
    if [ -d /etc/traefik ]; then
        cp -r /etc/traefik/* $APP_BACKUP_DIR/traefik/
    fi
    
    # 备份Docker配置
    if [ -d /etc/docker ]; then
        cp -r /etc/docker/* $APP_BACKUP_DIR/docker/
    fi
    
    # 备份systemd服务配置
    mkdir -p $APP_BACKUP_DIR/systemd
    cp -r /etc/systemd/system/* $APP_BACKUP_DIR/systemd/ 2>/dev/null || true
    
    log_info "应用程序配置已备份"
}

# 生成备份信息文件
generate_backup_info() {
    log_info "生成备份信息文件..."
    
    INFO_FILE="$BACKUP_DIR/backup-info.txt"
    
    cat > $INFO_FILE << EOF
==============================================
防火墙配置备份信息
==============================================
备份时间: $(date '+%Y-%m-%d %H:%M:%S')
服务器: $(hostname)
系统: $(uname -a)
内核: $(uname -r)
架构: $(uname -m)

==============================================
系统信息
==============================================
EOF

    # 添加系统信息
    {
        echo "=== 发行版信息 ==="
        lsb_release -a 2>/dev/null || cat /etc/os-release
        echo -e "\n=== 系统运行时间 ==="
        uptime
        echo -e "\n=== 磁盘使用情况 ==="
        df -h
        echo -e "\n=== 内存使用情况 ==="
        free -h
        echo -e "\n=== CPU信息 ==="
        lscpu | head -20
    } >> $INFO_FILE
    
    cat >> $INFO_FILE << EOF

==============================================
防火墙版本信息
==============================================
EOF

    # 添加防火墙版本信息
    {
        echo "UFW版本:"
        ufw --version 2>/dev/null || echo "UFW未安装"
        echo -e "\niptables版本:"
        iptables --version 2>/dev/null || echo "iptables未安装"
        echo -e "\nnetfilter版本:"
        modprobe -n ip_tables 2>/dev/null || echo "netfilter模块信息不可用"
    } >> $INFO_FILE
    
    cat >> $INFO_FILE << EOF

==============================================
备份内容清单
==============================================
EOF

    # 添加备份内容清单
    find $BACKUP_DIR -type f | sort >> $INFO_FILE
    
    log_info "备份信息文件已生成: $INFO_FILE"
}

# 压缩备份文件
compress_backup() {
    log_info "压缩备份文件..."
    
    cd $BACKUP_BASE_DIR
    tar -czf "firewall-backup-$TIMESTAMP.tar.gz" "$TIMESTAMP/"
    
    # 计算压缩后大小
    COMPRESSED_SIZE=$(du -h "firewall-backup-$TIMESTAMP.tar.gz" | awk '{print $1}')
    log_info "备份文件已压缩: firewall-backup-$TIMESTAMP.tar.gz (大小: $COMPRESSED_SIZE)"
    
    # 移动到最终位置
    mv "firewall-backup-$TIMESTAMP.tar.gz" "$BACKUP_DIR/"
}

# 上传到远程存储
upload_backup() {
    local remote_path="$1"
    
    if [ -z "$remote_path" ]; then
        log_warn "未指定远程存储路径，跳过上传"
        return 0
    fi
    
    log_info "上传备份到远程存储: $remote_path"
    
    # 使用rsync上传
    if command -v rsync &> /dev/null; then
        rsync -avz "$BACKUP_DIR/" "$remote_path/" && log_info "备份上传成功"
    # 使用scp上传
    elif command -v scp &> /dev/null; then
        scp -r "$BACKUP_DIR"/* "$remote_path/" && log_info "备份上传成功"
    else
        log_error "未找到rsync或scp工具，无法上传备份"
        return 1
    fi
}

# 清理旧备份
cleanup_old_backups() {
    log_info "清理旧备份文件..."
    
    # 保留最近30天的备份
    find $BACKUP_BASE_DIR -name "firewall-backup-*.tar.gz" -mtime +30 -delete
    find $BACKUP_BASE_DIR -name "firewall-backup-*" -type d -mtime +30 -exec rm -rf {} + 2>/dev/null || true
    
    log_info "旧备份清理完成"
}

# 验证备份完整性
verify_backup() {
    log_info "验证备份完整性..."
    
    # 检查必要文件是否存在
    REQUIRED_FILES=(
        "$BACKUP_DIR/backup-info.txt"
        "$BACKUP_DIR/ufw/ufw-status.txt"
        "$BACKUP_DIR/iptables/iptables-rules.v4"
    )
    
    for file in "${REQUIRED_FILES[@]}"; do
        if [ ! -f "$file" ]; then
            log_error "备份文件缺失: $file"
            return 1
        fi
    done
    
    # 检查文件大小
    BACKUP_SIZE=$(du -sh "$BACKUP_DIR" | awk '{print $1}')
    log_info "备份大小: $BACKUP_SIZE"
    
    # 验证压缩文件
    if [ -f "$BACKUP_DIR/firewall-backup-$TIMESTAMP.tar.gz" ]; then
        if tar -tzf "$BACKUP_DIR/firewall-backup-$TIMESTAMP.tar.gz" > /dev/null; then
            log_info "压缩文件验证通过"
        else
            log_error "压缩文件损坏"
            return 1
        fi
    fi
    
    log_info "备份完整性验证通过"
    return 0
}

# 恢复配置
restore_config() {
    local backup_path="$1"
    
    if [ -z "$backup_path" ]; then
        log_error "请提供备份文件路径"
        return 1
    fi
    
    if [ ! -f "$backup_path" ] && [ ! -d "$backup_path" ]; then
        log_error "备份文件/目录不存在: $backup_path"
        return 1
    fi
    
    log_info "开始恢复配置: $backup_path"
    
    # 停止相关服务
    log_info "停止相关服务..."
    systemctl stop ufw 2>/dev/null || true
    systemctl stop networking 2>/dev/null || true
    
    # 解压备份（如果是压缩文件）
    if [[ "$backup_path" == *.tar.gz ]]; then
        log_info "解压备份文件..."
        TEMP_DIR=$(mktemp -d)
        tar -xzf "$backup_path" -C "$TEMP_DIR"
        BACKUP_DIR=$(find "$TEMP_DIR" -type d -name "firewall-backup-*" | head -1)
    else
        BACKUP_DIR="$backup_path"
    fi
    
    # 恢复UFW配置
    if [ -d "$BACKUP_DIR/ufw" ]; then
        log_info "恢复UFW配置..."
        cp -r "$BACKUP_DIR/ufw/"* /etc/ufw/
        ufw --force reset
    fi
    
    # 恢复iptables配置
    if [ -f "$BACKUP_DIR/iptables/iptables-rules.v4" ]; then
        log_info "恢复iptables配置..."
        iptables-restore < "$BACKUP_DIR/iptables/iptables-rules.v4"
    fi
    
    # 恢复网络配置
    if [ -d "$BACKUP_DIR/network" ]; then
        log_info "恢复网络配置..."
        cp -r "$BACKUP_DIR/network/"* /etc/network/
    fi
    
    # 重启服务
    log_info "重启服务..."
    systemctl start networking 2>/dev/null || true
    ufw --force enable 2>/dev/null || true
    
    # 清理临时目录
    if [[ "$backup_path" == *.tar.gz ]]; then
        rm -rf "$TEMP_DIR"
    fi
    
    log_info "配置恢复完成"
}

# 显示备份列表
list_backups() {
    log_info "可用备份列表:"
    
    if [ ! -d "$BACKUP_BASE_DIR" ]; then
        log_warn "备份目录不存在"
        return 0
    fi
    
    echo "=============================================="
    find "$BACKUP_BASE_DIR" -name "firewall-backup-*" -type d | sort -r | while read backup; do
        BACKUP_NAME=$(basename "$backup")
        BACKUP_TIME=$(echo "$BACKUP_NAME" | sed 's/firewall-backup-//' | sed 's/-/ /2' | sed 's/-/:/3')
        BACKUP_SIZE=$(du -sh "$backup" | awk '{print $1}')
        echo "  $BACKUP_NAME (大小: $BACKUP_SIZE, 时间: $BACKUP_TIME)"
    done
    echo "=============================================="
}

# 主函数
main() {
    log_info "开始防火墙配置备份..."
    
    check_permissions
    
    # 执行备份
    backup_ufw
    backup_iptables
    backup_network_config
    backup_security_config
    backup_app_configs
    generate_backup_info
    compress_backup
    
    # 验证备份
    if verify_backup; then
        log_info "备份完成并验证成功"
        
        # 清理旧备份
        cleanup_old_backups
        
        # 上传到远程存储（如果配置了）
        # upload_backup "user@backup-server:/backups/"
        
        echo -e "\n${GREEN}备份完成！${NC}"
        echo "备份位置: $BACKUP_DIR"
        echo "压缩文件: $BACKUP_DIR/firewall-backup-$TIMESTAMP.tar.gz"
    else
        log_error "备份验证失败"
        exit 1
    fi
}

# 显示帮助信息
show_help() {
    echo "用法: $0 [选项] [参数]"
    echo ""
    echo "选项:"
    echo "  -h, --help           显示此帮助信息"
    echo "  -b, --backup         执行备份（默认）"
    echo "  -r, --restore <path> 恢复配置"
    echo "  -l, --list           列出可用备份"
    echo "  -v, --verify <path>  验证备份文件"
    echo ""
    echo "示例:"
    echo "  $0 --backup                    # 执行备份"
    echo "  $0 --restore /path/to/backup   # 恢复配置"
    echo "  $0 --list                      # 列出备份"
    echo "  $0 --verify /path/to/backup    # 验证备份"
}

# 解析命令行参数
case "${1:-}" in
    -h|--help)
        show_help
        exit 0
        ;;
    -b|--backup)
        main
        exit 0
        ;;
    -r|--restore)
        restore_config "$2"
        exit 0
        ;;
    -l|--list)
        list_backups
        exit 0
        ;;
    -v|--verify)
        if [ -z "$2" ]; then
            log_error "请提供备份文件路径"
            exit 1
        fi
        # 临时设置备份目录为指定路径进行验证
        BACKUP_DIR="$2"
        verify_backup
        exit $?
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
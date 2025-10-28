#!/bin/bash

# 防火墙状态监控脚本
# 监控生产环境防火墙状态和端口开放情况
# 创建时间: 2025-10-28 18:44:48

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志文件
LOG_FILE="/var/log/firewall-monitor.log"
MONITOR_DIR="/var/log/firewall-monitor"
REPORT_DIR="/var/log/firewall-reports"

# 创建必要的目录
mkdir -p $MONITOR_DIR
mkdir -p $REPORT_DIR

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

# 检查系统权限
check_permissions() {
    if [[ $EUID -ne 0 ]]; then
        log_error "此脚本需要root权限运行"
        exit 1
    fi
}

# 检查UFW状态
check_ufw_status() {
    log_info "检查UFW防火墙状态..."
    
    if command -v ufw &> /dev/null; then
        UFW_STATUS=$(ufw status | grep "Status:" | awk '{print $2}')
        
        if [ "$UFW_STATUS" = "active" ]; then
            log_info "UFW防火墙状态: 活跃"
            
            # 获取详细状态
            ufw status verbose > $MONITOR_DIR/ufw-status.log
            log_info "UFW详细状态已保存到: $MONITOR_DIR/ufw-status.log"
            
            return 0
        else
            log_warn "UFW防火墙状态: 未激活"
            return 1
        fi
    else
        log_warn "UFW未安装"
        return 1
    fi
}

# 检查iptables规则
check_iptables_rules() {
    log_info "检查iptables规则..."
    
    if command -v iptables &> /dev/null; then
        # 保存当前规则
        iptables-save > $MONITOR_DIR/iptables-rules.log
        
        # 检查规则数量
        RULE_COUNT=$(iptables -L -n | grep -c "^[A-Z]")
        log_info "当前iptables规则数量: $RULE_COUNT"
        
        # 检查默认策略
        DEFAULT_INPUT=$(iptables -L INPUT -n | grep "Chain INPUT" -A 1 | tail -1 | awk '{print $4}')
        DEFAULT_OUTPUT=$(iptables -L OUTPUT -n | grep "Chain OUTPUT" -A 1 | tail -1 | awk '{print $4}')
        DEFAULT_FORWARD=$(iptables -L FORWARD -n | grep "Chain FORWARD" -A 1 | tail -1 | awk '{print $4}')
        
        log_info "默认策略 - INPUT: $DEFAULT_INPUT, OUTPUT: $DEFAULT_OUTPUT, FORWARD: $DEFAULT_FORWARD"
        
        return 0
    else
        log_error "iptables未安装"
        return 1
    fi
}

# 检查关键端口状态
check_critical_ports() {
    log_info "检查关键端口状态..."
    
    PORTS=(80 443 8080 3000 9090 22)
    PORT_NAMES=("HTTP" "HTTPS" "Traefik" "Grafana" "Prometheus" "SSH")
    
    for i in "${!PORTS[@]}"; do
        PORT=${PORTS[$i]}
        NAME=${PORT_NAMES[$i]}
        
        if netstat -tlnp 2>/dev/null | grep -q ":$PORT "; then
            # 获取监听进程
            PROCESS=$(netstat -tlnp 2>/dev/null | grep ":$PORT " | awk '{print $7}' | head -1)
            log_info "$NAME端口 ($PORT): 监听中 - $PROCESS"
        else
            log_warn "$NAME端口 ($PORT): 未监听"
        fi
    done
}

# 检查网络连接状态
check_network_connections() {
    log_info "检查网络连接状态..."
    
    # 检查各种状态的连接数
    ESTABLISHED=$(netstat -an | grep ESTABLISHED | wc -l)
    LISTENING=$(netstat -an | grep LISTEN | wc -l)
    TIME_WAIT=$(netstat -an | grep TIME_WAIT | wc -l)
    CLOSE_WAIT=$(netstat -an | grep CLOSE_WAIT | wc -l)
    
    log_info "连接统计 - ESTABLISHED: $ESTABLISHED, LISTENING: $LISTENING, TIME_WAIT: $TIME_WAIT, CLOSE_WAIT: $CLOSE_WAIT"
    
    # 检查端口80和443的连接数
    HTTP_CONN=$(netstat -an | grep :80 | grep ESTABLISHED | wc -l)
    HTTPS_CONN=$(netstat -an | grep :443 | grep ESTABLISHED | wc -l)
    
    log_info "Web连接统计 - HTTP: $HTTP_CONN, HTTPS: $HTTPS_CONN"
    
    # 记录连接数到历史文件
    echo "$(date '+%Y-%m-%d %H:%M:%S'),$ESTABLISHED,$LISTENING,$TIME_WAIT,$CLOSE_WAIT,$HTTP_CONN,$HTTPS_CONN" >> $MONITOR_DIR/connection-stats.csv
}

# 检查防火墙日志
check_firewall_logs() {
    log_info "检查防火墙日志..."
    
    # 检查UFW日志
    if [ -f /var/log/ufw.log ]; then
        UFW_LOG_COUNT=$(tail -100 /var/log/ufw.log | grep "$(date '+%Y-%m-%d')" | wc -l)
        log_info "今日UFW日志条目: $UFW_LOG_COUNT"
        
        # 检查最近的拒绝记录
        RECENT_DENIED=$(tail -100 /var/log/ufw.log | grep "$(date '+%Y-%m-%d')" | grep "DENY" | wc -l)
        if [ $RECENT_DENIED -gt 0 ]; then
            log_warn "今日被拒绝的连接数: $RECENT_DENIED"
        fi
    fi
    
    # 检查内核日志
    if [ -f /var/log/kern.log ]; then
        KERNEL_LOG_COUNT=$(tail -100 /var/log/kern.log | grep "$(date '+%Y-%m-%d')" | grep "iptables denied" | wc -l)
        log_info "今日iptables拒绝日志: $KERNEL_LOG_COUNT"
    fi
}

# 检查系统资源使用
check_system_resources() {
    log_info "检查系统资源使用..."
    
    # CPU使用率
    CPU_USAGE=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    log_info "CPU使用率: ${CPU_USAGE}%"
    
    # 内存使用率
    MEM_USAGE=$(free | grep Mem | awk '{printf("%.1f"), $3/$2 * 100.0}')
    log_info "内存使用率: ${MEM_USAGE}%"
    
    # 磁盘使用率
    DISK_USAGE=$(df -h / | awk 'NR==2{printf "%s", $5}')
    log_info "磁盘使用率: $DISK_USAGE"
    
    # 网络接口状态
    log_info "网络接口状态:"
    ip -brief addr show | while read line; do
        echo "  $line"
    done
}

# 检查安全配置
check_security_config() {
    log_info "检查安全配置..."
    
    # 检查SSH配置
    if [ -f /etc/ssh/sshd_config ]; then
        SSH_PASSWORD_AUTH=$(grep "^PasswordAuthentication" /etc/ssh/sshd_config | awk '{print $2}')
        if [ "$SSH_PASSWORD_AUTH" = "yes" ]; then
            log_warn "SSH密码认证已启用，建议禁用"
        else
            log_info "SSH密码认证已禁用"
        fi
        
        SSH_ROOT_LOGIN=$(grep "^PermitRootLogin" /etc/ssh/sshd_config | awk '{print $2}')
        if [ "$SSH_ROOT_LOGIN" = "yes" ]; then
            log_warn "SSH root登录已启用，建议禁用"
        else
            log_info "SSH root登录已禁用"
        fi
    fi
    
    # 检查文件权限
    if [ -f /etc/passwd ]; then
        PASSWD_PERMS=$(stat -c "%a" /etc/passwd)
        if [ "$PASSWD_PERMS" != "644" ]; then
            log_warn "/etc/passwd权限异常: $PASSWD_PERMS"
        else
            log_info "/etc/passwd权限正常"
        fi
    fi
    
    # 检查SUID文件
    SUID_COUNT=$(find / -perm -4000 -type f 2>/dev/null | wc -l)
    log_info "SUID文件数量: $SUID_COUNT"
}

# 生成监控报告
generate_report() {
    log_info "生成监控报告..."
    
    REPORT_FILE="$REPORT_DIR/firewall-monitor-report-$(date '+%Y%m%d-%H%M%S').txt"
    
    cat > $REPORT_FILE << EOF
==============================================
防火墙监控报告
==============================================
生成时间: $(date '+%Y-%m-%d %H:%M:%S')
服务器: $(hostname)
系统: $(uname -a)

==============================================
1. 防火墙状态
==============================================
EOF

    # 添加防火墙状态信息
    if command -v ufw &> /dev/null; then
        echo "UFW状态:" >> $REPORT_FILE
        ufw status verbose >> $REPORT_FILE 2>&1
    fi
    
    echo -e "\niptables规则:" >> $REPORT_FILE
    iptables -L -n -v >> $REPORT_FILE 2>&1
    
    cat >> $REPORT_FILE << EOF

==============================================
2. 端口监听状态
==============================================
EOF

    # 添加端口监听信息
    netstat -tlnp >> $REPORT_FILE 2>&1
    
    cat >> $REPORT_FILE << EOF

==============================================
3. 网络连接统计
==============================================
EOF

    # 添加连接统计
    echo "ESTABLISHED连接: $(netstat -an | grep ESTABLISHED | wc -l)" >> $REPORT_FILE
    echo "LISTENING连接: $(netstat -an | grep LISTEN | wc -l)" >> $REPORT_FILE
    echo "TIME_WAIT连接: $(netstat -an | grep TIME_WAIT | wc -l)" >> $REPORT_FILE
    echo "CLOSE_WAIT连接: $(netstat -an | grep CLOSE_WAIT | wc -l)" >> $REPORT_FILE
    
    cat >> $REPORT_FILE << EOF

==============================================
4. 系统资源使用
==============================================
EOF

    # 添加系统资源信息
    echo "CPU使用率: $(top -bn1 | grep "Cpu(s)" | awk '{print $2}')" >> $REPORT_FILE
    echo "内存使用率: $(free | grep Mem | awk '{printf("%.1f%%"), $3/$2 * 100.0}')" >> $REPORT_FILE
    echo "磁盘使用率: $(df -h / | awk 'NR==2{print $5}')" >> $REPORT_FILE
    
    log_info "监控报告已生成: $REPORT_FILE"
}

# 发送告警通知
send_alert() {
    local severity="$1"
    local message="$2"
    
    # 这里可以集成邮件、短信、钉钉等通知方式
    log_error "[$severity] $message"
    
    # 示例：发送邮件通知
    # echo "$message" | mail -s "防火墙告警 - $(hostname)" admin@company.com
    
    # 示例：发送钉钉通知
    # curl -X POST "https://oapi.dingtalk.com/robot/send?access_token=xxx" \
    #      -H 'Content-Type: application/json' \
    #      -d "{\"msgtype\":\"text\",\"text\":{\"content\":\"$message\"}}"
}

# 检查异常情况
check_anomalies() {
    log_info "检查异常情况..."
    
    # 检查连接数异常
    ESTABLISHED=$(netstat -an | grep ESTABLISHED | wc -l)
    if [ $ESTABLISHED -gt 1000 ]; then
        send_alert "WARNING" "ESTABLISHED连接数异常: $ESTABLISHED"
    fi
    
    # 检查被拒绝连接数异常
    if [ -f /var/log/ufw.log ]; then
        DENIED_COUNT=$(tail -100 /var/log/ufw.log | grep "$(date '+%Y-%m-%d')" | grep "DENY" | wc -l)
        if [ $DENIED_COUNT -gt 50 ]; then
            send_alert "WARNING" "被拒绝连接数异常: $DENIED_COUNT"
        fi
    fi
    
    # 检查关键端口是否正常监听
    for port in 80 443; do
        if ! netstat -tlnp 2>/dev/null | grep -q ":$port "; then
            send_alert "CRITICAL" "关键端口 $port 未监听"
        fi
    done
    
    # 检查防火墙状态
    if command -v ufw &> /dev/null; then
        UFW_STATUS=$(ufw status | grep "Status:" | awk '{print $2}')
        if [ "$UFW_STATUS" != "active" ]; then
            send_alert "CRITICAL" "UFW防火墙未激活"
        fi
    fi
}

# 清理旧日志
cleanup_old_logs() {
    log_info "清理旧日志文件..."
    
    # 保留最近7天的监控日志
    find $MONITOR_DIR -name "*.log" -mtime +7 -delete
    find $REPORT_DIR -name "*.txt" -mtime +30 -delete
    find $MONITOR_DIR -name "*.csv" -mtime +30 -delete
    
    log_info "日志清理完成"
}

# 主函数
main() {
    log_info "开始防火墙监控检查..."
    
    check_permissions
    
    # 执行各项检查
    check_ufw_status
    check_iptables_rules
    check_critical_ports
    check_network_connections
    check_firewall_logs
    check_system_resources
    check_security_config
    
    # 检查异常情况
    check_anomalies
    
    # 生成报告
    generate_report
    
    # 清理旧日志
    cleanup_old_logs
    
    log_info "防火墙监控检查完成"
}

# 显示帮助信息
show_help() {
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  -h, --help     显示此帮助信息"
    echo "  -r, --report   仅生成报告"
    echo "  -c, --check    仅执行检查"
    echo "  -v, --verbose  详细输出"
    echo ""
    echo "示例:"
    echo "  $0                    # 完整监控"
    echo "  $0 --report           # 仅生成报告"
    echo "  $0 --check            # 仅执行检查"
}

# 解析命令行参数
case "${1:-}" in
    -h|--help)
        show_help
        exit 0
        ;;
    -r|--report)
        generate_report
        exit 0
        ;;
    -c|--check)
        check_ufw_status
        check_iptables_rules
        check_critical_ports
        check_network_connections
        check_firewall_logs
        check_system_resources
        check_security_config
        exit 0
        ;;
    -v|--verbose)
        set -x
        main
        exit 0
        ;;
    "")
        main
        exit 0
        ;;
    *)
        echo "未知选项: $1"
        show_help
        exit 1
        ;;
esac
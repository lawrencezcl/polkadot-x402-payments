#!/bin/bash
# 备份健康检查脚本
# 检查备份系统的健康状态和完整性

set -euo pipefail

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

# 配置变量
BACKUP_DIR="/backup/x402"
LOG_FILE="/var/log/x402-backup-health.log"
TIMESTAMP=$(date +%Y-%m-%d_%H-%M-%S)
HEALTH_REPORT="$BACKUP_DIR/health_report_$TIMESTAMP.json"

# 检查结果
CHECKS_PASSED=0
CHECKS_FAILED=0
CHECKS_WARNING=0

# 记录检查结果
record_check() {
    local check_name="$1"
    local status="$2"
    local message="$3"
    
    case "$status" in
        "PASS")
            ((CHECKS_PASSED++))
            log_success "$check_name: $message"
            ;;
        "FAIL")
            ((CHECKS_FAILED++))
            log_error "$check_name: $message"
            ;;
        "WARN")
            ((CHECKS_WARNING++))
            log_warning "$check_name: $message"
            ;;
    esac
}

# 检查备份目录
check_backup_directories() {
    log_info "检查备份目录..."
    
    local directories=(
        "$BACKUP_DIR/database"
        "$BACKUP_DIR/config"
        "$BACKUP_DIR/logs"
    )
    
    for dir in "${directories[@]}"; do
        if [[ -d "$dir" ]]; then
            record_check "目录检查" "PASS" "目录存在: $dir"
        else
            record_check "目录检查" "FAIL" "目录不存在: $dir"
            mkdir -p "$dir"
        fi
    done
}

# 检查磁盘空间
check_disk_space() {
    log_info "检查磁盘空间..."
    
    local usage=$(df "$BACKUP_DIR" | awk 'NR==2 {print $5}' | sed 's/%//')
    local available=$(df "$BACKUP_DIR" | awk 'NR==2 {print $4}')
    
    if [[ $usage -lt 80 ]]; then
        record_check "磁盘空间" "PASS" "使用率: ${usage}% (可用: ${available}KB)"
    elif [[ $usage -lt 90 ]]; then
        record_check "磁盘空间" "WARN" "使用率: ${usage}% (可用: ${available}KB)"
    else
        record_check "磁盘空间" "FAIL" "使用率: ${usage}% (可用: ${available}KB)"
    fi
}

# 检查最新备份
check_latest_backups() {
    log_info "检查最新备份..."
    
    # 检查数据库备份
    local latest_db_backup=$(find "$BACKUP_DIR/database" -name "x402_backup_*.tar.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)
    
    if [[ -n "$latest_db_backup" ]]; then
        local backup_age=$(( $(date +%s) - $(stat -c %Y "$latest_db_backup") ))
        local age_hours=$(( backup_age / 3600 ))
        
        if [[ $age_hours -lt 25 ]]; then
            record_check "数据库备份" "PASS" "最新备份: $(basename "$latest_db_backup") (${age_hours}小时前)"
        elif [[ $age_hours -lt 49 ]]; then
            record_check "数据库备份" "WARN" "最新备份: $(basename "$latest_db_backup") (${age_hours}小时前)"
        else
            record_check "数据库备份" "FAIL" "最新备份: $(basename "$latest_db_backup") (${age_hours}小时前)"
        fi
    else
        record_check "数据库备份" "FAIL" "未找到数据库备份文件"
    fi
    
    # 检查配置备份
    local latest_config_backup=$(find "$BACKUP_DIR/config" -name "config_backup_*.tar.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)
    
    if [[ -n "$latest_config_backup" ]]; then
        local backup_age=$(( $(date +%s) - $(stat -c %Y "$latest_config_backup") ))
        local age_hours=$(( backup_age / 3600 ))
        
        if [[ $age_hours -lt 25 ]]; then
            record_check "配置备份" "PASS" "最新备份: $(basename "$latest_config_backup") (${age_hours}小时前)"
        else
            record_check "配置备份" "WARN" "最新备份: $(basename "$latest_config_backup") (${age_hours}小时前)"
        fi
    else
        record_check "配置备份" "FAIL" "未找到配置备份文件"
    fi
}

# 检查备份文件完整性
check_backup_integrity() {
    log_info "检查备份文件完整性..."
    
    # 检查最近的数据库备份
    local latest_db_backup=$(find "$BACKUP_DIR/database" -name "x402_backup_*.tar.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)
    
    if [[ -n "$latest_db_backup" ]]; then
        if tar -tzf "$latest_db_backup" &> /dev/null; then
            record_check "备份完整性" "PASS" "数据库备份文件完整"
        else
            record_check "备份完整性" "FAIL" "数据库备份文件损坏"
        fi
    fi
    
    # 检查最近的配置备份
    local latest_config_backup=$(find "$BACKUP_DIR/config" -name "config_backup_*.tar.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)
    
    if [[ -n "$latest_config_backup" ]]; then
        if tar -tzf "$latest_config_backup" &> /dev/null; then
            record_check "备份完整性" "PASS" "配置备份文件完整"
        else
            record_check "备份完整性" "FAIL" "配置备份文件损坏"
        fi
    fi
}

# 检查备份大小
check_backup_sizes() {
    log_info "检查备份大小..."
    
    # 检查数据库备份大小
    local latest_db_backup=$(find "$BACKUP_DIR/database" -name "x402_backup_*.tar.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)
    
    if [[ -n "$latest_db_backup" ]]; then
        local backup_size=$(stat -c%s "$latest_db_backup")
        local size_mb=$(( backup_size / 1024 / 1024 ))
        
        if [[ $size_mb -gt 10 ]] && [[ $size_mb -lt 10240 ]]; then
            record_check "备份大小" "PASS" "数据库备份大小: ${size_mb}MB"
        elif [[ $size_mb -le 10 ]]; then
            record_check "备份大小" "WARN" "数据库备份过小: ${size_mb}MB"
        else
            record_check "备份大小" "WARN" "数据库备份过大: ${size_mb}MB"
        fi
    fi
}

# 检查定时任务
check_cron_jobs() {
    log_info "检查定时备份任务..."
    
    # 检查crontab中的备份任务
    if crontab -l 2>/dev/null | grep -q "backup-db.sh"; then
        record_check "定时任务" "PASS" "数据库备份任务已配置"
    else
        record_check "定时任务" "FAIL" "数据库备份任务未配置"
    fi
    
    if crontab -l 2>/dev/null | grep -q "backup-config.sh"; then
        record_check "定时任务" "PASS" "配置备份任务已配置"
    else
        record_check "定时任务" "FAIL" "配置备份任务未配置"
    fi
    
    if crontab -l 2>/dev/null | grep -q "backup-cloud-sync.sh"; then
        record_check "定时任务" "PASS" "云端同步任务已配置"
    else
        record_check "定时任务" "WARN" "云端同步任务未配置"
    fi
}

# 检查备份脚本
check_backup_scripts() {
    log_info "检查备份脚本..."
    
    local scripts=(
        "/workspace/deployment/scripts/backup-db.sh"
        "/workspace/deployment/scripts/backup-config.sh"
        "/workspace/deployment/scripts/backup-cloud-sync.sh"
        "/workspace/deployment/scripts/restore-db.sh"
    )
    
    for script in "${scripts[@]}"; do
        if [[ -f "$script" ]] && [[ -x "$script" ]]; then
            record_check "脚本检查" "PASS" "脚本存在且可执行: $(basename "$script")"
        else
            record_check "脚本检查" "FAIL" "脚本不存在或不可执行: $(basename "$script")"
        fi
    done
}

# 检查云端同步状态
check_cloud_sync() {
    log_info "检查云端同步状态..."
    
    # 检查云端连接
    if command -v curl &> /dev/null; then
        if curl -s --head --request GET "https://aws.amazon.com" | grep "200 OK" &> /dev/null; then
            record_check "云端连接" "PASS" "云端服务连接正常"
        else
            record_check "云端连接" "WARN" "云端服务连接异常"
        fi
    else
        record_check "云端连接" "WARN" "curl命令不可用"
    fi
    
    # 检查云端存储配置
    if [[ -n "${CLOUD_PROVIDER:-}" ]]; then
        record_check "云端配置" "PASS" "云端提供商: $CLOUD_PROVIDER"
    else
        record_check "云端配置" "WARN" "未配置云端提供商"
    fi
}

# 检查日志文件
check_log_files() {
    log_info "检查日志文件..."
    
    # 检查备份日志
    if [[ -f "/var/log/x402-backup.log" ]]; then
        local log_size=$(stat -c%s "/var/log/x402-backup.log")
        local log_size_mb=$(( log_size / 1024 / 1024 ))
        
        if [[ $log_size_mb -lt 100 ]]; then
            record_check "日志文件" "PASS" "备份日志大小: ${log_size_mb}MB"
        else
            record_check "日志文件" "WARN" "备份日志过大: ${log_size_mb}MB"
        fi
    else
        record_check "日志文件" "WARN" "备份日志文件不存在"
    fi
    
    # 检查健康检查日志
    if [[ -f "$LOG_FILE" ]]; then
        local log_age=$(( $(date +%s) - $(stat -c %Y "$LOG_FILE") ))
        local age_hours=$(( log_age / 3600 ))
        
        if [[ $age_hours -lt 25 ]]; then
            record_check "日志文件" "PASS" "健康检查日志最新: ${age_hours}小时前"
        else
            record_check "日志文件" "WARN" "健康检查日志过期: ${age_hours}小时前"
        fi
    fi
}

# 检查数据库连接
check_database_connection() {
    log_info "检查数据库连接..."
    
    # 检查Supabase连接
    if [[ -n "${SUPABASE_URL:-}" ]] && [[ -n "${SUPABASE_SERVICE_KEY:-}" ]]; then
        if command -v curl &> /dev/null; then
            local response=$(curl -s -o /dev/null -w "%{http_code}" \
                -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
                -H "apikey: $SUPABASE_SERVICE_KEY" \
                "$SUPABASE_URL/rest/v1/" || echo "000")
            
            if [[ "$response" == "200" ]]; then
                record_check "数据库连接" "PASS" "Supabase连接正常"
            else
                record_check "数据库连接" "FAIL" "Supabase连接异常 (HTTP: $response)"
            fi
        else
            record_check "数据库连接" "WARN" "curl命令不可用，无法测试连接"
        fi
    else
        record_check "数据库连接" "WARN" "Supabase配置不完整"
    fi
}

# 生成健康报告
generate_health_report() {
    log_info "生成健康报告..."
    
    cat > "$HEALTH_REPORT" << EOF
{
    "report_info": {
        "timestamp": "$TIMESTAMP",
        "hostname": "$(hostname)",
        "generated_by": "$(whoami)",
        "report_version": "1.0"
    },
    "summary": {
        "total_checks": $((CHECKS_PASSED + CHECKS_FAILED + CHECKS_WARNING)),
        "passed": $CHECKS_PASSED,
        "failed": $CHECKS_FAILED,
        "warnings": $CHECKS_WARNING,
        "health_score": $(( (CHECKS_PASSED * 100 + CHECKS_WARNING * 50) / (CHECKS_PASSED + CHECKS_FAILED + CHECKS_WARNING) ))
    },
    "checks": {
        "backup_directories": "检查备份目录",
        "disk_space": "检查磁盘空间",
        "latest_backups": "检查最新备份",
        "backup_integrity": "检查备份完整性",
        "backup_sizes": "检查备份大小",
        "cron_jobs": "检查定时任务",
        "backup_scripts": "检查备份脚本",
        "cloud_sync": "检查云端同步",
        "log_files": "检查日志文件",
        "database_connection": "检查数据库连接"
    },
    "recommendations": [
        "定期执行健康检查",
        "监控磁盘空间使用",
        "确保备份文件完整性",
        "验证云端同步状态",
        "及时清理旧备份文件"
    ]
}
EOF
    
    log_success "健康报告已生成: $HEALTH_REPORT"
}

# 发送告警
send_alert() {
    if [[ $CHECKS_FAILED -gt 0 ]]; then
        log_error "备份系统健康检查失败，发现 $CHECKS_FAILED 个问题"
        
        # 这里可以添加告警发送逻辑
        # 例如发送到Slack、邮件等
        # curl -X POST -H 'Content-type: application/json' \
        #   --data "{\"text\":\"X402备份系统健康检查失败: $CHECKS_FAILED 个问题\"}" \
        #   $SLACK_WEBHOOK_URL
    fi
}

# 显示帮助
show_help() {
    echo "备份健康检查脚本"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  --quick      快速检查（仅关键项目）"
    echo "  --detailed   详细检查（所有项目）"
    echo "  --report     生成健康报告"
    echo "  --fix        自动修复可修复的问题"
    echo "  --help       显示帮助"
    echo ""
    echo "示例:"
    echo "  $0 --quick"
    echo "  $0 --detailed --report"
    echo "  $0 --fix"
}

# 自动修复
auto_fix() {
    log_info "尝试自动修复问题..."
    
    # 创建缺失的目录
    mkdir -p "$BACKUP_DIR/database" "$BACKUP_DIR/config" "$BACKUP_DIR/logs"
    
    # 设置脚本权限
    chmod +x /workspace/deployment/scripts/backup-db.sh 2>/dev/null || true
    chmod +x /workspace/deployment/scripts/backup-config.sh 2>/dev/null || true
    chmod +x /workspace/deployment/scripts/backup-cloud-sync.sh 2>/dev/null || true
    chmod +x /workspace/deployment/scripts/restore-db.sh 2>/dev/null || true
    
    # 清理过大的日志文件
    if [[ -f "/var/log/x402-backup.log" ]]; then
        local log_size=$(stat -c%s "/var/log/x402-backup.log")
        local log_size_mb=$(( log_size / 1024 / 1024 ))
        
        if [[ $log_size_mb -gt 100 ]]; then
            log_info "清理过大的日志文件..."
            tail -10000 "/var/log/x402-backup.log" > "/tmp/x402-backup.log.tmp"
            mv "/tmp/x402-backup.log.tmp" "/var/log/x402-backup.log"
        fi
    fi
    
    log_success "自动修复完成"
}

# 主函数
main() {
    log_info "开始X402备份系统健康检查"
    
    # 解析命令行参数
    local quick_check=false
    local detailed_check=true
    local generate_report=false
    local auto_fix_enabled=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --quick)
                quick_check=true
                detailed_check=false
                shift
                ;;
            --detailed)
                quick_check=false
                detailed_check=true
                shift
                ;;
            --report)
                generate_report=true
                shift
                ;;
            --fix)
                auto_fix_enabled=true
                shift
                ;;
            --help|-h)
                show_help
                exit 0
                ;;
            *)
                log_error "未知参数: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    # 执行检查
    check_backup_directories
    check_disk_space
    
    if [[ "$quick_check" == "true" ]]; then
        check_latest_backups
        check_backup_integrity
    else
        check_latest_backups
        check_backup_integrity
        check_backup_sizes
        check_cron_jobs
        check_backup_scripts
        check_cloud_sync
        check_log_files
        check_database_connection
    fi
    
    # 自动修复
    if [[ "$auto_fix_enabled" == "true" ]]; then
        auto_fix
    fi
    
    # 生成报告
    if [[ "$generate_report" == "true" ]]; then
        generate_health_report
    fi
    
    # 发送告警
    send_alert
    
    # 显示总结
    log_info "健康检查完成"
    log_info "总计检查: $((CHECKS_PASSED + CHECKS_FAILED + CHECKS_WARNING)) 项"
    log_success "通过: $CHECKS_PASSED 项"
    if [[ $CHECKS_WARNING -gt 0 ]]; then
        log_warning "警告: $CHECKS_WARNING 项"
    fi
    if [[ $CHECKS_FAILED -gt 0 ]]; then
        log_error "失败: $CHECKS_FAILED 项"
    fi
    
    # 记录到日志文件
    echo "[$TIMESTAMP] 健康检查完成 - 通过: $CHECKS_PASSED, 警告: $CHECKS_WARNING, 失败: $CHECKS_FAILED" >> "$LOG_FILE"
    
    # 返回适当的退出码
    if [[ $CHECKS_FAILED -gt 0 ]]; then
        exit 1
    elif [[ $CHECKS_WARNING -gt 0 ]]; then
        exit 2
    else
        exit 0
    fi
}

# 执行主函数
main "$@"
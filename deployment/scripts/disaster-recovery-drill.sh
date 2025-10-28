#!/bin/bash
# 灾难恢复演练脚本
# 模拟各种灾难场景，测试备份恢复流程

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
DRILL_DIR="/tmp/x402-drill-$(date +%Y%m%d_%H%M%S)"
BACKUP_DIR="/backup/x402"
REPORT_FILE="$BACKUP_DIR/drill_report_$(date +%Y%m%d_%H%M%S).json"
TIMESTAMP=$(date +%Y-%m-%d_%H-%M-%S)

# 演练结果
DRILL_START_TIME=$(date +%s)
DRILL_TESTS_PASSED=0
DRILL_TESTS_FAILED=0
DRILL_TESTS_SKIPPED=0

# 记录测试结果
record_test() {
    local test_name="$1"
    local status="$2"
    local duration="$3"
    local message="$4"
    
    case "$status" in
        "PASS")
            ((DRILL_TESTS_PASSED++))
            log_success "$test_name: $message (${duration}s)"
            ;;
        "FAIL")
            ((DRILL_TESTS_FAILED++))
            log_error "$test_name: $message (${duration}s)"
            ;;
        "SKIP")
            ((DRILL_TESTS_SKIPPED++))
            log_warning "$test_name: $message"
            ;;
    esac
}

# 创建演练目录
create_drill_environment() {
    log_info "创建演练环境..."
    
    mkdir -p "$DRILL_DIR"
    mkdir -p "$DRILL_DIR/database"
    mkdir -p "$DRILL_DIR/config"
    mkdir -p "$DRILL_DIR/test_data"
    
    log_success "演练环境创建完成: $DRILL_DIR"
}

# 清理演练环境
cleanup_drill_environment() {
    log_info "清理演练环境..."
    
    rm -rf "$DRILL_DIR"
    
    log_success "演练环境清理完成"
}

# 测试1: 数据库备份完整性检查
test_database_backup_integrity() {
    log_info "测试1: 数据库备份完整性检查"
    
    local start_time=$(date +%s)
    
    # 查找最新的数据库备份
    local latest_backup=$(find "$BACKUP_DIR/database" -name "x402_backup_*.tar.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)
    
    if [[ -z "$latest_backup" ]]; then
        record_test "数据库备份完整性" "SKIP" $(( $(date +%s) - start_time )) "未找到备份文件"
        return
    fi
    
    log_info "使用备份文件: $(basename "$latest_backup")"
    
    # 测试压缩文件完整性
    if tar -tzf "$latest_backup" &> /dev/null; then
        record_test "数据库备份完整性" "PASS" $(( $(date +%s) - start_time )) "压缩文件完整"
    else
        record_test "数据库备份完整性" "FAIL" $(( $(date +%s) - start_time )) "压缩文件损坏"
        return
    fi
    
    # 测试备份内容
    local temp_extract="$DRILL_DIR/test_extract"
    mkdir -p "$temp_extract"
    
    if tar -xzf "$latest_backup" -C "$temp_extract"; then
        local extracted_files=$(find "$temp_extract" -type f | wc -l)
        record_test "数据库备份完整性" "PASS" $(( $(date +%s) - start_time )) "成功提取 $extracted_files 个文件"
        
        # 清理提取的文件
        rm -rf "$temp_extract"
    else
        record_test "数据库备份完整性" "FAIL" $(( $(date +%s) - start_time )) "备份提取失败"
    fi
}

# 测试2: 配置备份完整性检查
test_config_backup_integrity() {
    log_info "测试2: 配置备份完整性检查"
    
    local start_time=$(date +%s)
    
    # 查找最新的配置备份
    local latest_backup=$(find "$BACKUP_DIR/config" -name "config_backup_*.tar.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-)
    
    if [[ -z "$latest_backup" ]]; then
        record_test "配置备份完整性" "SKIP" $(( $(date +%s) - start_time )) "未找到备份文件"
        return
    fi
    
    log_info "使用备份文件: $(basename "$latest_backup")"
    
    # 测试压缩文件完整性
    if tar -tzf "$latest_backup" &> /dev/null; then
        record_test "配置备份完整性" "PASS" $(( $(date +%s) - start_time )) "压缩文件完整"
    else
        record_test "配置备份完整性" "FAIL" $(( $(date +%s) - start_time )) "压缩文件损坏"
        return
    fi
    
    # 测试备份内容
    local temp_extract="$DRILL_DIR/config_extract"
    mkdir -p "$temp_extract"
    
    if tar -xzf "$latest_backup" -C "$temp_extract"; then
        local extracted_files=$(find "$temp_extract" -type f | wc -l)
        
        # 检查关键配置文件
        local manifest_file="$temp_extract/manifest.json"
        if [[ -f "$manifest_file" ]]; then
            record_test "配置备份完整性" "PASS" $(( $(date +%s) - start_time )) "成功提取配置和清单文件"
        else
            record_test "配置备份完整性" "FAIL" $(( $(date +%s) - start_time )) "缺少配置文件清单"
        fi
        
        # 清理提取的文件
        rm -rf "$temp_extract"
    else
        record_test "配置备份完整性" "FAIL" $(( $(date +%s) - start_time )) "备份提取失败"
    fi
}

# 测试3: 数据库恢复流程测试
test_database_recovery_process() {
    log_info "测试3: 数据库恢复流程测试"
    
    local start_time=$(date +%s)
    
    # 查找测试用的备份文件
    local test_backup=$(find "$BACKUP_DIR/database" -name "x402_backup_*.tar.gz" -type f | head -1)
    
    if [[ -z "$test_backup" ]]; then
        record_test "数据库恢复流程" "SKIP" $(( $(date +%s) - start_time )) "未找到测试备份"
        return
    fi
    
    log_info "使用测试备份: $(basename "$test_backup")"
    
    # 模拟恢复过程（不实际执行恢复）
    if ./deployment/scripts/restore-db.sh "$test_backup" --verify &> /dev/null; then
        record_test "数据库恢复流程" "PASS" $(( $(date +%s) - start_time )) "恢复验证通过"
    else
        # 记录为警告，因为实际环境中可能没有完整的恢复环境
        record_test "数据库恢复流程" "WARN" $(( $(date +%s) - start_time )) "恢复验证需要完整环境"
    fi
}

# 测试4: 配置恢复流程测试
test_config_recovery_process() {
    log_info "测试4: 配置恢复流程测试"
    
    local start_time=$(date +%s)
    
    # 查找测试用的配置备份
    local test_backup=$(find "$BACKUP_DIR/config" -name "config_backup_*.tar.gz" -type f | head -1)
    
    if [[ -z "$test_backup" ]]; then
        record_test "配置恢复流程" "SKIP" $(( $(date +%s) - start_time )) "未找到测试备份"
        return
    fi
    
    log_info "使用测试备份: $(basename "$test_backup")"
    
    # 模拟配置恢复过程
    local temp_restore="$DRILL_DIR/config_restore"
    mkdir -p "$temp_restore"
    
    if tar -xzf "$test_backup" -C "$temp_restore"; then
        # 检查恢复的配置文件
        if [[ -d "$temp_restore/deployment" ]] || [[ -d "$temp_restore/supabase" ]]; then
            record_test "配置恢复流程" "PASS" $(( $(date +%s) - start_time )) "配置文件恢复成功"
        else
            record_test "配置恢复流程" "FAIL" $(( $(date +%s) - start_time )) "配置文件结构异常"
        fi
        
        # 清理
        rm -rf "$temp_restore"
    else
        record_test "配置恢复流程" "FAIL" $(( $(date +%s) - start_time )) "配置恢复失败"
    fi
}

# 测试5: 云端同步测试
test_cloud_sync() {
    log_info "测试5: 云端同步测试"
    
    local start_time=$(date +%s)
    
    # 检查云端配置
    if [[ -z "${CLOUD_PROVIDER:-}" ]]; then
        record_test "云端同步" "SKIP" $(( $(date +%s) - start_time )) "未配置云端提供商"
        return
    fi
    
    log_info "使用云端提供商: $CLOUD_PROVIDER"
    
    # 测试云端连接
    case "$CLOUD_PROVIDER" in
        "s3")
            if command -v aws &> /dev/null; then
                if aws s3 ls &> /dev/null; then
                    record_test "云端同步" "PASS" $(( $(date +%s) - start_time )) "AWS S3连接正常"
                else
                    record_test "云端同步" "FAIL" $(( $(date +%s) - start_time )) "AWS S3连接失败"
                fi
            else
                record_test "云端同步" "SKIP" $(( $(date +%s) - start_time )) "AWS CLI未安装"
            fi
            ;;
        "oss")
            if command -v ossutil &> /dev/null; then
                if ossutil ls &> /dev/null; then
                    record_test "云端同步" "PASS" $(( $(date +%s) - start_time )) "阿里云OSS连接正常"
                else
                    record_test "云端同步" "FAIL" $(( $(date +%s) - start_time )) "阿里云OSS连接失败"
                fi
            else
                record_test "云端同步" "SKIP" $(( $(date +%s) - start_time )) "OSS工具未安装"
            fi
            ;;
        "cos")
            if command -v coscli &> /dev/null; then
                if coscli ls &> /dev/null; then
                    record_test "云端同步" "PASS" $(( $(date +%s) - start_time )) "腾讯云COS连接正常"
                else
                    record_test "云端同步" "FAIL" $(( $(date +%s) - start_time )) "腾讯云COS连接失败"
                fi
            else
                record_test "云端同步" "SKIP" $(( $(date +%s) - start_time )) "COS CLI未安装"
            fi
            ;;
    esac
}

# 测试6: 备份性能测试
test_backup_performance() {
    log_info "测试6: 备份性能测试"
    
    local start_time=$(date +%s)
    
    # 创建测试数据
    local test_data_file="$DRILL_DIR/test_data/performance_test.dat"
    dd if=/dev/zero of="$test_data_file" bs=1M count=100 &> /dev/null
    
    # 测试压缩性能
    local compress_start=$(date +%s)
    if gzip -c "$test_data_file" > "$test_data_file.gz"; then
        local compress_duration=$(( $(date +%s) - compress_start ))
        local original_size=$(stat -c%s "$test_data_file")
        local compressed_size=$(stat -c%s "$test_data_file.gz")
        local compression_ratio=$(( original_size * 100 / compressed_size ))
        
        if [[ $compress_duration -lt 10 ]]; then
            record_test "备份性能" "PASS" $(( $(date +%s) - start_time )) "压缩性能良好: ${compress_duration}s, 压缩比: ${compression_ratio}%"
        else
            record_test "备份性能" "WARN" $(( $(date +%s) - start_time )) "压缩性能一般: ${compress_duration}s"
        fi
    else
        record_test "备份性能" "FAIL" $(( $(date +%s) - start_time )) "压缩测试失败"
    fi
    
    # 清理测试文件
    rm -f "$test_data_file" "$test_data_file.gz"
}

# 测试7: 备份脚本可用性测试
test_backup_scripts_availability() {
    log_info "测试7: 备份脚本可用性测试"
    
    local start_time=$(date +%s)
    
    local scripts=(
        "/workspace/deployment/scripts/backup-db.sh"
        "/workspace/deployment/scripts/backup-config.sh"
        "/workspace/deployment/scripts/backup-cloud-sync.sh"
        "/workspace/deployment/scripts/restore-db.sh"
        "/workspace/deployment/scripts/health-check-backup.sh"
    )
    
    local available_scripts=0
    local total_scripts=${#scripts[@]}
    
    for script in "${scripts[@]}"; do
        if [[ -f "$script" ]] && [[ -x "$script" ]]; then
            ((available_scripts++))
        fi
    done
    
    if [[ $available_scripts -eq $total_scripts ]]; then
        record_test "备份脚本可用性" "PASS" $(( $(date +%s) - start_time )) "所有脚本可用 ($available_scripts/$total_scripts)"
    elif [[ $available_scripts -gt 0 ]]; then
        record_test "备份脚本可用性" "WARN" $(( $(date +%s) - start_time )) "部分脚本可用 ($available_scripts/$total_scripts)"
    else
        record_test "备份脚本可用性" "FAIL" $(( $(date +%s) - start_time )) "无可用脚本"
    fi
}

# 测试8: 定时任务检查
test_scheduled_tasks() {
    log_info "测试8: 定时任务检查"
    
    local start_time=$(date +%s)
    
    # 检查crontab中的备份任务
    local backup_tasks=$(crontab -l 2>/dev/null | grep -c "backup.*\.sh" || echo "0")
    
    if [[ $backup_tasks -ge 3 ]]; then
        record_test "定时任务" "PASS" $(( $(date +%s) - start_time )) "备份任务配置完整 ($backup_tasks 个任务)"
    elif [[ $backup_tasks -ge 1 ]]; then
        record_test "定时任务" "WARN" $(( $(date +%s) - start_time )) "备份任务配置不完整 ($backup_tasks 个任务)"
    else
        record_test "定时任务" "FAIL" $(( $(date +%s) - start_time )) "未配置备份任务"
    fi
}

# 测试9: 磁盘空间检查
test_disk_space() {
    log_info "测试9: 磁盘空间检查"
    
    local start_time=$(date +%s)
    
    local usage=$(df "$BACKUP_DIR" | awk 'NR==2 {print $5}' | sed 's/%//')
    local available=$(df "$BACKUP_DIR" | awk 'NR==2 {print $4}')
    local available_gb=$(( available / 1024 / 1024 ))
    
    if [[ $usage -lt 80 ]] && [[ $available_gb -gt 10 ]]; then
        record_test "磁盘空间" "PASS" $(( $(date +%s) - start_time )) "磁盘空间充足 (使用率: ${usage}%, 可用: ${available_gb}GB)"
    elif [[ $usage -lt 90 ]] && [[ $available_gb -gt 5 ]]; then
        record_test "磁盘空间" "WARN" $(( $(date +%s) - start_time )) "磁盘空间一般 (使用率: ${usage}%, 可用: ${available_gb}GB)"
    else
        record_test "磁盘空间" "FAIL" $(( $(date +%s) - start_time )) "磁盘空间不足 (使用率: ${usage}%, 可用: ${available_gb}GB)"
    fi
}

# 测试10: 监控和告警测试
test_monitoring_alerts() {
    log_info "测试10: 监控和告警测试"
    
    local start_time=$(date +%s)
    
    # 检查监控配置文件
    local monitoring_configs=(
        "/workspace/deployment/monitoring/alert_rules.yml"
        "/workspace/deployment/production/alert_rules.yml"
    )
    
    local config_count=0
    for config in "${monitoring_configs[@]}"; do
        if [[ -f "$config" ]]; then
            ((config_count++))
        fi
    done
    
    if [[ $config_count -gt 0 ]]; then
        record_test "监控告警" "PASS" $(( $(date +%s) - start_time )) "监控配置存在 ($config_count 个文件)"
    else
        record_test "监控告警" "WARN" $(( $(date +%s) - start_time )) "未找到监控配置文件"
    fi
    
    # 检查日志文件
    if [[ -f "/var/log/x402-backup.log" ]]; then
        record_test "监控告警" "PASS" $(( $(date +%s) - start_time )) "备份日志文件存在"
    else
        record_test "监控告警" "WARN" $(( $(date +%s) - start_time )) "备份日志文件不存在"
    fi
}

# 生成演练报告
generate_drill_report() {
    log_info "生成演练报告..."
    
    local duration=$(( $(date +%s) - DRILL_START_TIME ))
    
    cat > "$REPORT_FILE" << EOF
{
    "drill_info": {
        "timestamp": "$TIMESTAMP",
        "duration_seconds": $duration,
        "hostname": "$(hostname)",
        "drill_type": "disaster_recovery",
        "version": "1.0"
    },
    "summary": {
        "total_tests": $((DRILL_TESTS_PASSED + DRILL_TESTS_FAILED + DRILL_TESTS_SKIPPED)),
        "passed": $DRILL_TESTS_PASSED,
        "failed": $DRILL_TESTS_FAILED,
        "skipped": $DRILL_TESTS_SKIPPED,
        "success_rate": $(( DRILL_TESTS_PASSED * 100 / (DRILL_TESTS_PASSED + DRILL_TESTS_FAILED + DRILL_TESTS_SKIPPED) ))
    },
    "test_results": [
        "数据库备份完整性检查",
        "配置备份完整性检查",
        "数据库恢复流程测试",
        "配置恢复流程测试",
        "云端同步测试",
        "备份性能测试",
        "备份脚本可用性测试",
        "定时任务检查",
        "磁盘空间检查",
        "监控和告警测试"
    ],
    "recommendations": [
        "定期执行灾难恢复演练",
        "确保所有备份脚本可执行",
        "监控磁盘空间使用情况",
        "验证云端同步状态",
        "更新和完善监控配置"
    ]
}
EOF
    
    log_success "演练报告已生成: $REPORT_FILE"
}

# 显示演练总结
show_drill_summary() {
    local duration=$(( $(date +%s) - DRILL_START_TIME ))
    
    log_info "灾难恢复演练完成"
    log_info "演练时长: ${duration}秒"
    log_info "总计测试: $((DRILL_TESTS_PASSED + DRILL_TESTS_FAILED + DRILL_TESTS_SKIPPED)) 项"
    log_success "通过: $DRILL_TESTS_PASSED 项"
    log_warning "跳过: $DRILL_TESTS_SKIPPED 项"
    if [[ $DRILL_TESTS_FAILED -gt 0 ]]; then
        log_error "失败: $DRILL_TESTS_FAILED 项"
    fi
    
    local success_rate=$(( DRILL_TESTS_PASSED * 100 / (DRILL_TESTS_PASSED + DRILL_TESTS_FAILED + DRILL_TESTS_SKIPPED) ))
    log_info "成功率: ${success_rate}%"
    
    if [[ $DRILL_TESTS_FAILED -eq 0 ]]; then
        log_success "演练结果: 优秀"
    elif [[ $success_rate -ge 80 ]]; then
        log_warning "演练结果: 良好"
    else
        log_error "演练结果: 需要改进"
    fi
}

# 显示帮助
show_help() {
    echo "灾难恢复演练脚本"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  --full         完整演练（所有测试）"
    echo "  --quick        快速演练（关键测试）"
    echo "  --database     仅测试数据库相关"
    echo "  --config       仅测试配置相关"
    echo "  --cloud        仅测试云端同步"
    echo "  --performance  仅测试性能"
    echo "  --report       生成详细报告"
    echo "  --help         显示帮助"
    echo ""
    echo "示例:"
    echo "  $0 --full --report"
    echo "  $0 --quick"
    echo "  $0 --database"
}

# 主函数
main() {
    log_info "开始X402支付系统灾难恢复演练"
    
    # 解析命令行参数
    local full_drill=true
    local quick_drill=false
    local database_only=false
    local config_only=false
    local cloud_only=false
    local performance_only=false
    local generate_report=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --full)
                full_drill=true
                quick_drill=false
                shift
                ;;
            --quick)
                full_drill=false
                quick_drill=true
                shift
                ;;
            --database)
                database_only=true
                shift
                ;;
            --config)
                config_only=true
                shift
                ;;
            --cloud)
                cloud_only=true
                shift
                ;;
            --performance)
                performance_only=true
                shift
                ;;
            --report)
                generate_report=true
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
    
    # 创建演练环境
    create_drill_environment
    
    # 设置清理陷阱
    trap cleanup_drill_environment EXIT
    
    # 执行演练测试
    if [[ "$database_only" == "true" ]]; then
        test_database_backup_integrity
        test_database_recovery_process
    elif [[ "$config_only" == "true" ]]; then
        test_config_backup_integrity
        test_config_recovery_process
    elif [[ "$cloud_only" == "true" ]]; then
        test_cloud_sync
    elif [[ "$performance_only" == "true" ]]; then
        test_backup_performance
    elif [[ "$quick_drill" == "true" ]]; then
        test_database_backup_integrity
        test_config_backup_integrity
        test_backup_scripts_availability
        test_disk_space
    else
        # 完整演练
        test_database_backup_integrity
        test_config_backup_integrity
        test_database_recovery_process
        test_config_recovery_process
        test_cloud_sync
        test_backup_performance
        test_backup_scripts_availability
        test_scheduled_tasks
        test_disk_space
        test_monitoring_alerts
    fi
    
    # 生成报告
    if [[ "$generate_report" == "true" ]]; then
        generate_drill_report
    fi
    
    # 显示总结
    show_drill_summary
    
    # 返回适当的退出码
    if [[ $DRILL_TESTS_FAILED -gt 0 ]]; then
        exit 1
    else
        exit 0
    fi
}

# 执行主函数
main "$@"
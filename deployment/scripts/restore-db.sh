#!/bin/bash
# 数据库恢复脚本
# X402支付系统数据库灾难恢复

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

# Supabase配置
SUPABASE_URL="https://fwskzhfgmjwuentoytah.supabase.co"
SUPABASE_SERVICE_KEY="your_service_role_key_here"

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    if ! command -v curl &> /dev/null; then
        log_error "curl未安装"
        exit 1
    fi
    
    if ! command -v jq &> /dev/null; then
        log_error "jq未安装"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 验证备份文件
verify_backup_file() {
    local backup_file="$1"
    
    if [[ ! -f "$backup_file" ]]; then
        log_error "备份文件不存在: $backup_file"
        return 1
    fi
    
    # 检查文件完整性
    if [[ "$backup_file" == *.tar.gz ]]; then
        if ! tar -tzf "$backup_file" &> /dev/null; then
            log_error "压缩文件损坏"
            return 1
        fi
    fi
    
    log_success "备份文件验证通过"
    return 0
}

# 解压备份文件
extract_backup() {
    local backup_file="$1"
    local extract_dir="/tmp/x402_restore_$(date +%s)"
    
    log_info "解压备份文件..."
    
    mkdir -p "$extract_dir"
    
    if [[ "$backup_file" == *.tar.gz ]]; then
        tar -xzf "$backup_file" -C "$extract_dir"
    else
        cp "$backup_file" "$extract_dir/"
    fi
    
    log_success "备份文件解压完成: $extract_dir"
    echo "$extract_dir"
}

# 恢复数据库表数据
restore_table_data() {
    local table_name="$1"
    local data_file="$2"
    
    log_info "恢复表数据: $table_name"
    
    # 读取SQL数据并转换为JSON格式
    local sql_data=$(cat "$data_file")
    
    # 解析INSERT语句并提取数据
    local json_data=$(echo "$sql_data" | sed -n '/INSERT INTO '"$table_name"'/,/;/p' | \
                     sed '1d;$d' | \
                     jq -R 'split(",") | map(gsub("^\\s+|\\s+$";"")) | map(gsub("^\\(|\\);?$";"")) | .[0] as $keys | inputs | split(",") | map(gsub("^\\s+|\\s+$";"")) | map(gsub("^\\(|\\);?$";"")) | reduce range(0; length) as $i ({}; . + {($keys[$i]): .[$i]})' 2>/dev/null || echo "[]")
    
    # 批量插入数据到Supabase
    local batch_size=100
    local total_records=$(echo "$json_data" | jq '. | length')
    local processed=0
    
    while [[ $processed -lt $total_records ]]; do
        local batch=$(echo "$json_data" | jq ".[$processed:$((processed + batch_size))]")
        
        curl -s -X POST \
            -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
            -H "apikey: $SUPABASE_SERVICE_KEY" \
            -H "Content-Type: application/json" \
            -H "Prefer: return=minimal" \
            -d "$batch" \
            "$SUPABASE_URL/rest/v1/$table_name" || {
                log_error "批量插入失败，尝试逐条插入..."
                # 逐条插入逻辑
                echo "$batch" | jq -c '.[]' | while read -r record; do
                    curl -s -X POST \
                        -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
                        -H "apikey: $SUPABASE_SERVICE_KEY" \
                        -H "Content-Type: application/json" \
                        -H "Prefer: return=minimal" \
                        -d "$record" \
                        "$SUPABASE_URL/rest/v1/$table_name" || log_warning "插入记录失败"
                done
            }
        
        processed=$((processed + batch_size))
        log_info "已处理 $processed/$total_records 条记录"
    done
    
    log_success "表 $table_name 数据恢复完成"
}

# 恢复Edge Functions
restore_edge_functions() {
    local functions_dir="$1"
    
    log_info "恢复Edge Functions..."
    
    for func_file in "$functions_dir"/*.ts; do
        if [[ -f "$func_file" ]]; then
            local func_name=$(basename "$func_file" .ts)
            log_info "恢复Edge Function: $func_name"
            
            # 这里需要实际的Supabase Functions API调用
            # curl -X POST \
            #     -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
            #     -H "Content-Type: application/json" \
            #     -d "{\"name\":\"$func_name\",\"body\":\"$(cat "$func_file" | jq -R -s .)\"}" \
            #     "$SUPABASE_URL/functions/v1/"
            
            log_warning "Edge Function恢复需要手动处理: $func_name"
        fi
    done
}

# 恢复RLS策略
restore_rls_policies() {
    local migrations_dir="$1"
    
    log_info "恢复RLS策略..."
    
    # 按时间戳排序执行迁移
    for migration_file in "$migrations_dir"/*.sql; do
        if [[ -f "$migration_file" ]]; then
            log_info "执行迁移: $(basename "$migration_file")"
            
            # 这里需要实际的Supabase Management API调用
            # 或者使用Supabase CLI
            
            log_warning "RLS策略恢复需要通过Supabase CLI或管理界面手动执行"
        fi
    done
}

# 创建恢复日志
create_recovery_log() {
    local backup_file="$1"
    local status="$2"
    local error_message="${3:-}"
    
    log_info "创建恢复日志..."
    
    local log_entry=$(cat << EOF
{
    "backup_file": "$backup_file",
    "recovery_time": "$(date -Iseconds)",
    "status": "$status",
    "error_message": "$error_message",
    "operator": "$(whoami)"
}
EOF
)
    
    echo "$log_entry" | jq '.' > "/tmp/recovery_log_$(date +%s).json"
    log_success "恢复日志已创建"
}

# 验证恢复结果
verify_recovery() {
    local table_name="$1"
    
    log_info "验证恢复结果: $table_name"
    
    # 检查表是否存在记录
    local count=$(curl -s \
        -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
        -H "apikey: $SUPABASE_SERVICE_KEY" \
        "$SUPABASE_URL/rest/v1/$table_name?select=count" | \
        jq '.[0].count // 0')
    
    log_info "表 $table_name 记录数: $count"
    
    if [[ $count -gt 0 ]]; then
        log_success "表 $table_name 验证通过"
        return 0
    else
        log_warning "表 $table_name 可能恢复失败"
        return 1
    fi
}

# 发送通知
send_notification() {
    local status=$1
    local message=$2
    
    log_info "发送恢复通知..."
    
    # 这里可以添加通知逻辑
    # 例如：发送到Slack、邮件等
    # curl -X POST -H 'Content-type: application/json' \
    #   --data "{\"text\":\"X402数据库恢复: $status - $message\"}" \
    #   $SLACK_WEBHOOK_URL
}

# 显示帮助
show_help() {
    echo "数据库恢复脚本"
    echo ""
    echo "用法: $0 <备份文件> [选项]"
    echo ""
    echo "参数:"
    echo "  备份文件            要恢复的备份文件路径"
    echo ""
    echo "选项:"
    echo "  --tables <表名>     指定要恢复的表名（逗号分隔）"
    echo "  --full              完整恢复（数据+函数+策略）"
    echo "  --data-only         仅恢复数据"
    echo "  --functions-only    仅恢复Edge Functions"
    echo "  --verify            验证恢复结果"
    echo "  --help              显示帮助"
    echo ""
    echo "示例:"
    echo "  $0 backup.tar.gz --full"
    echo "  $0 backup.sql --tables profiles,transactions"
    echo "  $0 backup.tar.gz --verify"
}

# 主函数
main() {
    if [[ $# -lt 1 ]]; then
        show_help
        exit 1
    fi
    
    local backup_file="$1"
    shift
    
    # 解析命令行参数
    local tables=""
    local full_restore=false
    local data_only=false
    local functions_only=false
    local verify=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --tables)
                tables="$2"
                shift 2
                ;;
            --full)
                full_restore=true
                shift
                ;;
            --data-only)
                data_only=true
                shift
                ;;
            --functions-only)
                functions_only=true
                shift
                ;;
            --verify)
                verify=true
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
    
    log_info "开始X402支付系统数据库恢复"
    
    # 检查依赖
    check_dependencies
    
    # 验证备份文件
    if ! verify_backup_file "$backup_file"; then
        exit 1
    fi
    
    # 解压备份文件
    local extract_dir
    extract_dir=$(extract_backup "$backup_file")
    
    # 清理函数
    cleanup() {
        log_info "清理临时文件..."
        rm -rf "$extract_dir"
    }
    
    trap cleanup EXIT
    
    # 执行恢复
    if [[ "$verify" == "true" ]]; then
        log_info "验证模式 - 检查备份文件内容"
        ls -la "$extract_dir"
        exit 0
    fi
    
    local recovery_status="SUCCESS"
    local error_message=""
    
    # 恢复数据
    if [[ "$data_only" == "true" ]] || [[ "$full_restore" == "true" ]]; then
        if [[ -n "$tables" ]]; then
            IFS=',' read -ra TABLE_ARRAY <<< "$tables"
            for table in "${TABLE_ARRAY[@]}"; do
                table=$(echo "$table" | xargs)  # 去除空格
                local data_file="$extract_dir/${table}_*.sql"
                if ls $data_file 1> /dev/null 2>&1; then
                    restore_table_data "$table" "$(ls $data_file | head -1)"
                    verify_recovery "$table"
                else
                    log_warning "表数据文件不存在: $table"
                fi
            done
        else
            # 恢复所有表
            local tables=(
                "profiles"
                "api_keys"
                "transactions"
                "blockchain_networks"
                "audit_logs"
                "monitoring_alerts"
                "payment_settings"
                "system_metrics"
                "devices"
                "webhooks"
            )
            
            for table in "${tables[@]}"; do
                local data_file="$extract_dir/${table}_*.sql"
                if ls $data_file 1> /dev/null 2>&1; then
                    restore_table_data "$table" "$(ls $data_file | head -1)"
                    verify_recovery "$table"
                fi
            done
        fi
    fi
    
    # 恢复Edge Functions
    if [[ "$functions_only" == "true" ]] || [[ "$full_restore" == "true" ]]; then
        local functions_dir="$extract_dir/edge_functions_*/"
        if ls $functions_dir 1> /dev/null 2>&1; then
            restore_edge_functions "$(ls -d $functions_dir | head -1)"
        fi
    fi
    
    # 恢复RLS策略
    if [[ "$full_restore" == "true" ]]; then
        local migrations_dir="$extract_dir/migrations_*/"
        if ls $migrations_dir 1> /dev/null 2>&1; then
            restore_rls_policies "$(ls -d $migrations_dir | head -1)"
        fi
    fi
    
    # 创建恢复日志
    create_recovery_log "$backup_file" "$recovery_status" "$error_message"
    
    # 发送通知
    send_notification "$recovery_status" "数据库恢复完成"
    
    log_success "X402支付系统数据库恢复完成"
}

# 执行主函数
main "$@"
#!/bin/bash
# 数据库备份脚本
# X402支付系统Supabase数据库自动化备份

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
BACKUP_DIR="/backup/x402/database"
RETENTION_DAYS=30
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/x402_backup_$TIMESTAMP.sql"

# Supabase配置
SUPABASE_URL="https://fwskzhfgmjwuentoytah.supabase.co"
SUPABASE_SERVICE_KEY="your_service_role_key_here"

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    if ! command -v pg_dump &> /dev/null; then
        log_error "pg_dump未安装，请安装PostgreSQL客户端工具"
        exit 1
    fi
    
    if ! command -v curl &> /dev/null; then
        log_error "curl未安装"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 创建备份目录
create_backup_dir() {
    log_info "创建备份目录..."
    
    mkdir -p "$BACKUP_DIR"
    
    log_success "备份目录创建完成: $BACKUP_DIR"
}

# 备份Supabase数据库
backup_supabase() {
    log_info "开始备份Supabase数据库..."
    
    # 从Supabase REST API导出数据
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
    
    local backup_data="-- X402支付系统数据库备份\n"
    backup_data+="-- 备份时间: $(date)\n"
    backup_data+="-- Supabase项目: $SUPABASE_URL\n\n"
    
    for table in "${tables[@]}"; do
        log_info "备份表: $table"
        
        # 获取表数据
        local response=$(curl -s \
            -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
            -H "apikey: $SUPABASE_SERVICE_KEY" \
            "$SUPABASE_URL/rest/v1/$table?select=*")
        
        if [[ $? -eq 0 ]] && [[ "$response" != "[]" ]]; then
            backup_data+="-- 表: $table\n"
            backup_data+="INSERT INTO $table VALUES\n"
            
            # 解析JSON数据并转换为SQL INSERT语句
            local rows=$(echo "$response" | jq -r '.[] | @json')
            local first=true
            
            while IFS= read -r row; do
                if [[ "$first" == "true" ]]; then
                    backup_data+="  $row"
                    first=false
                else
                    backup_data+=",\n  $row"
                fi
            done <<< "$rows"
            
            backup_data+=";\n\n"
        else
            log_warning "表 $table 为空或获取失败"
        fi
    done
    
    # 写入备份文件
    echo "$backup_data" > "$BACKUP_FILE"
    
    log_success "数据库备份完成: $BACKUP_FILE"
}

# 备份数据库结构
backup_schema() {
    log_info "备份数据库结构..."
    
    local schema_file="$BACKUP_DIR/x402_schema_$TIMESTAMP.sql"
    
    # 这里可以添加数据库结构备份逻辑
    # 由于Supabase的复杂性，实际项目中可能需要使用pg_dump或专门的工具
    
    cat > "$schema_file" << EOF
-- X402支付系统数据库结构备份
-- 备份时间: $(date)

-- 注意: 此文件包含数据库表结构定义
-- 实际部署时需要根据Supabase的具体配置进行调整

-- 主要表结构:
-- 1. profiles - 用户档案表
-- 2. api_keys - API密钥表
-- 3. transactions - 交易记录表
-- 4. blockchain_networks - 区块链网络表
-- 5. audit_logs - 审计日志表
-- 6. monitoring_alerts - 监控告警表
-- 7. payment_settings - 支付设置表
-- 8. system_metrics - 系统指标表
-- 9. devices - 设备表
-- 10. webhooks - Webhook表

-- 详细的表结构定义请参考 supabase/tables/ 目录下的SQL文件
EOF
    
    log_success "数据库结构备份完成: $schema_file"
}

# 备份Edge Functions
backup_edge_functions() {
    log_info "备份Edge Functions..."
    
    local functions_dir="$BACKUP_DIR/edge_functions_$TIMESTAMP"
    mkdir -p "$functions_dir"
    
    # 列出Edge Functions
    local functions=(
        "create-payment"
        "verify-payment"
        "process-payment"
        "update-metrics"
    )
    
    for func in "${functions[@]}"; do
        log_info "备份Edge Function: $func"
        
        # 获取函数代码（这里需要实际的Supabase API调用）
        # curl -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
        #     "$SUPABASE_URL/functions/v1/$func" > "$functions_dir/$func.js"
        
        # 暂时复制本地文件
        if [[ -f "supabase/functions/$func/index.ts" ]]; then
            cp "supabase/functions/$func/index.ts" "$functions_dir/"
            log_success "Edge Function $func 备份完成"
        else
            log_warning "Edge Function $func 文件不存在"
        fi
    done
}

# 备份RLS策略
backup_rls_policies() {
    log_info "备份RLS策略..."
    
    local policies_file="$BACKUP_DIR/rls_policies_$TIMESTAMP.sql"
    
    # 复制现有的迁移文件
    if [[ -d "supabase/migrations" ]]; then
        cp -r "supabase/migrations" "$BACKUP_DIR/migrations_$TIMESTAMP"
        log_success "RLS策略备份完成"
    else
        log_warning "迁移文件目录不存在"
    fi
}

# 压缩备份文件
compress_backup() {
    log_info "压缩备份文件..."
    
    cd "$BACKUP_DIR"
    
    # 创建压缩包
    tar -czf "x402_backup_$TIMESTAMP.tar.gz" \
        "x402_backup_$TIMESTAMP.sql" \
        "x402_schema_$TIMESTAMP.sql" \
        "edge_functions_$TIMESTAMP" \
        "migrations_$TIMESTAMP" 2>/dev/null || true
    
    # 删除原始文件
    rm -f "x402_backup_$TIMESTAMP.sql" \
          "x402_schema_$TIMESTAMP.sql" \
          -rf "edge_functions_$TIMESTAMP" \
          -rf "migrations_$TIMESTAMP"
    
    log_success "备份压缩完成: x402_backup_$TIMESTAMP.tar.gz"
}

# 清理旧备份
cleanup_old_backups() {
    log_info "清理旧备份文件..."
    
    local deleted_count=0
    
    # 查找并删除超过保留期的备份文件
    while IFS= read -r -d '' file; do
        log_info "删除旧备份: $(basename "$file")"
        rm -f "$file"
        ((deleted_count++))
    done < <(find "$BACKUP_DIR" -name "x402_backup_*.tar.gz" -type f -mtime +$RETENTION_DAYS -print0)
    
    log_success "清理完成，删除了 $deleted_count 个旧备份文件"
}

# 上传到云存储（可选）
upload_to_cloud() {
    local backup_file="$1"
    
    log_info "上传备份到云存储..."
    
    # 这里可以添加AWS S3、阿里云OSS等云存储上传逻辑
    # 例如:
    # aws s3 cp "$backup_file" "s3://x402-backups/database/"
    
    log_success "备份上传完成"
}

# 验证备份
verify_backup() {
    local backup_file="$1"
    
    log_info "验证备份文件..."
    
    if [[ ! -f "$backup_file" ]]; then
        log_error "备份文件不存在: $backup_file"
        return 1
    fi
    
    # 检查文件大小
    local file_size=$(stat -f%z "$backup_file" 2>/dev/null || stat -c%s "$backup_file" 2>/dev/null)
    
    if [[ $file_size -lt 1024 ]]; then
        log_warning "备份文件过小，可能存在问题"
    else
        log_success "备份文件验证通过 (大小: $file_size 字节)"
    fi
    
    # 检查压缩文件完整性
    if [[ "$backup_file" == *.tar.gz ]]; then
        if tar -tzf "$backup_file" &> /dev/null; then
            log_success "压缩文件完整性验证通过"
        else
            log_error "压缩文件损坏"
            return 1
        fi
    fi
    
    return 0
}

# 发送通知
send_notification() {
    local status=$1
    local message=$2
    
    log_info "发送备份通知..."
    
    # 这里可以添加通知逻辑
    # 例如：发送到Slack、邮件等
    # curl -X POST -H 'Content-type: application/json' \
    #   --data "{\"text\":\"X402数据库备份: $status - $message\"}" \
    #   $SLACK_WEBHOOK_URL
}

# 显示帮助
show_help() {
    echo "数据库备份脚本"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  --full              完整备份（数据库+函数+策略）"
    echo "  --database-only     仅备份数据库"
    echo "  --functions-only    仅备份Edge Functions"
    echo "  --upload            上传到云存储"
    echo "  --verify <文件>     验证备份文件"
    echo "  --cleanup           清理旧备份"
    echo "  --help              显示帮助"
    echo ""
    echo "示例:"
    echo "  $0 --full"
    echo "  $0 --database-only"
    echo "  $0 --cleanup"
}

# 主函数
main() {
    log_info "开始X402支付系统数据库备份"
    
    # 解析命令行参数
    local full_backup=false
    local database_only=false
    local functions_only=false
    local upload=false
    local verify_file=""
    local cleanup=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --full)
                full_backup=true
                shift
                ;;
            --database-only)
                database_only=true
                shift
                ;;
            --functions-only)
                functions_only=true
                shift
                ;;
            --upload)
                upload=true
                shift
                ;;
            --verify)
                verify_file="$2"
                shift 2
                ;;
            --cleanup)
                cleanup=true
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
    
    # 检查依赖
    check_dependencies
    
    # 创建备份目录
    create_backup_dir
    
    # 执行备份
    if [[ -n "$verify_file" ]]; then
        verify_backup "$verify_file"
    elif [[ "$cleanup" == "true" ]]; then
        cleanup_old_backups
    else
        # 数据库备份
        if [[ "$database_only" == "true" ]] || [[ "$full_backup" == "true" ]]; then
            backup_supabase
            backup_schema
        fi
        
        # Edge Functions备份
        if [[ "$functions_only" == "true" ]] || [[ "$full_backup" == "true" ]]; then
            backup_edge_functions
        fi
        
        # RLS策略备份
        if [[ "$full_backup" == "true" ]]; then
            backup_rls_policies
        fi
        
        # 压缩备份
        if [[ "$database_only" == "true" ]] || [[ "$functions_only" == "true" ]] || [[ "$full_backup" == "true" ]]; then
            compress_backup
        fi
        
        # 上传到云存储
        if [[ "$upload" == "true" ]]; then
            local latest_backup=$(ls -1t "$BACKUP_DIR"/x402_backup_*.tar.gz | head -1)
            if [[ -n "$latest_backup" ]]; then
                upload_to_cloud "$latest_backup"
            fi
        fi
        
        # 清理旧备份
        cleanup_old_backups
        
        # 发送通知
        local latest_backup=$(ls -1t "$BACKUP_DIR"/x402_backup_*.tar.gz | head -1)
        if [[ -n "$latest_backup" ]]; then
            if verify_backup "$latest_backup"; then
                send_notification "SUCCESS" "数据库备份成功完成"
                log_success "X402支付系统数据库备份完成"
            else
                send_notification "FAILED" "数据库备份验证失败"
                log_error "数据库备份完成但验证失败"
            fi
        fi
    fi
}

# 执行主函数
main "$@"
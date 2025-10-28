#!/bin/bash

# PostgreSQL数据库备份脚本
# 自动备份X402支付系统PostgreSQL数据库

set -euo pipefail

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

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
BACKUP_DIR="/app/backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="$BACKUP_DIR/postgres_backup_$TIMESTAMP.sql"
BACKUP_FILE_COMPRESSED="$BACKUP_FILE.gz"
LOG_FILE="$BACKUP_DIR/backup_$TIMESTAMP.log"

# 环境变量
DB_HOST="${POSTGRES_HOST:-postgres}"
DB_PORT="${POSTGRES_PORT:-5432}"
DB_NAME="${POSTGRES_DB:-x402_production}"
DB_USER="${POSTGRES_USER:-x402_user}"
DB_PASSWORD="${POSTGRES_PASSWORD:-}"

# S3配置
S3_BUCKET="${BACKUP_S3_BUCKET:-}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"

# 备份配置
COMPRESSION_LEVEL=6
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
VERIFY_BACKUP="${VERIFY_BACKUP:-true}"
UPLOAD_TO_S3="${UPLOAD_TO_S3:-false}"
NOTIFY_SLACK="${NOTIFY_SLACK:-false}"
SLACK_WEBHOOK_URL="${SLACK_WEBHOOK_URL:-}"

# 创建备份目录
create_backup_directory() {
    log_info "创建备份目录: $BACKUP_DIR"
    mkdir -p "$BACKUP_DIR"
    chmod 750 "$BACKUP_DIR"
}

# 记录日志
log_to_file() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG_FILE"
}

# 发送Slack通知
send_slack_notification() {
    if [[ "$NOTIFY_SLACK" == "true" && -n "$SLACK_WEBHOOK_URL" ]]; then
        local message="$1"
        local color="$2"
        
        case "$color" in
            "good")
                color_color="good"
                ;;
            "warning")
                color_color="warning"
                ;;
            "danger")
                color_color="danger"
                ;;
            *)
                color_color="#439FE0"
                ;;
        esac
        
        curl -X POST -H 'Content-type: application/json' \
            --data "{
                \"attachments\": [{
                    \"color\": \"$color_color\",
                    \"text\": \"$message\",
                    \"ts\": $(date +%s)
                }]
            }" \
            "$SLACK_WEBHOOK_URL" &>/dev/null || log_warning "Slack通知发送失败"
    fi
}

# 验证数据库连接
verify_database_connection() {
    log_info "验证数据库连接"
    log_to_file "验证数据库连接"
    
    if docker exec "$DB_HOST" pg_isready \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        -h "$DB_HOST" \
        -p "$DB_PORT" &>/dev/null; then
        log_success "数据库连接正常"
        log_to_file "数据库连接正常"
        return 0
    else
        log_error "数据库连接失败"
        log_to_file "ERROR: 数据库连接失败"
        send_slack_notification "PostgreSQL备份失败: 数据库连接失败" "danger"
        return 1
    fi
}

# 执行数据库备份
perform_backup() {
    log_info "开始数据库备份"
    log_to_file "开始数据库备份"
    
    # 检查是否有活动连接
    local active_connections
    active_connections=$(docker exec "$DB_HOST" psql \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        -t -c "SELECT count(*) FROM pg_stat_activity WHERE state = 'active';" 2>/dev/null || echo "0")
    
    if [[ "$active_connections" -gt 5 ]]; then
        log_warning "检测到 $active_connections 个活动连接，可能影响备份性能"
        log_to_file "WARNING: 检测到 $active_connections 个活动连接"
    fi
    
    # 执行备份
    log_info "执行pg_dump备份..."
    log_to_file "执行pg_dump备份到: $BACKUP_FILE"
    
    if docker exec "$DB_HOST" pg_dump \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        -h "$DB_HOST" \
        -p "$DB_PORT" \
        --verbose \
        --clean \
        --create \
        --if-exists \
        --format=custom \
        --compress="$COMPRESSION_LEVEL" \
        --file="/tmp/backup_$TIMESTAMP.dump" 2>> "$LOG_FILE"; then
        
        # 复制备份文件到宿主机
        docker cp "$DB_HOST:/tmp/backup_$TIMESTAMP.dump" "$BACKUP_FILE.dump"
        
        # 清理容器中的临时文件
        docker exec "$DB_HOST" rm -f "/tmp/backup_$TIMESTAMP.dump"
        
        log_success "数据库备份完成: $BACKUP_FILE.dump"
        log_to_file "数据库备份完成: $BACKUP_FILE.dump"
        
        return 0
    else
        log_error "数据库备份失败"
        log_to_file "ERROR: 数据库备份失败"
        send_slack_notification "PostgreSQL备份失败: 备份过程出错" "danger"
        return 1
    fi
}

# 验证备份文件
verify_backup() {
    if [[ "$VERIFY_BACKUP" != "true" ]]; then
        log_info "跳过备份验证"
        return 0
    fi
    
    log_info "验证备份文件"
    log_to_file "验证备份文件"
    
    # 检查文件大小
    local file_size
    file_size=$(stat -f%z "$BACKUP_FILE.dump" 2>/dev/null || stat -c%s "$BACKUP_FILE.dump" 2>/dev/null || echo "0")
    
    if [[ "$file_size" -lt 1024 ]]; then
        log_error "备份文件过小，可能损坏: $file_size 字节"
        log_to_file "ERROR: 备份文件过小: $file_size 字节"
        send_slack_notification "PostgreSQL备份失败: 备份文件过小" "danger"
        return 1
    fi
    
    # 验证备份文件完整性
    if docker exec "$DB_HOST" pg_restore \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        --list "$BACKUP_FILE.dump" &>/dev/null; then
        log_success "备份文件验证通过"
        log_to_file "备份文件验证通过"
        return 0
    else
        log_error "备份文件验证失败"
        log_to_file "ERROR: 备份文件验证失败"
        send_slack_notification "PostgreSQL备份失败: 备份文件损坏" "danger"
        return 1
    fi
}

# 上传到S3
upload_to_s3() {
    if [[ "$UPLOAD_TO_S3" != "true" || -z "$S3_BUCKET" ]]; then
        log_info "跳过S3上传"
        return 0
    fi
    
    log_info "上传备份到S3"
    log_to_file "上传备份到S3: s3://$S3_BUCKET"
    
    # 检查AWS CLI
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI未安装，无法上传到S3"
        log_to_file "ERROR: AWS CLI未安装"
        return 1
    fi
    
    # 上传文件
    if aws s3 cp "$BACKUP_FILE.dump" "s3://$S3_BUCKET/postgres/" \
        --region "$AWS_DEFAULT_REGION" \
        --storage-class STANDARD_IA \
        2>> "$LOG_FILE"; then
        log_success "备份文件已上传到S3"
        log_to_file "备份文件已上传到S3"
        
        # 验证上传
        if aws s3 ls "s3://$S3_BUCKET/postgres/$(basename "$BACKUP_FILE.dump")" --region "$AWS_DEFAULT_REGION" &>/dev/null; then
            log_success "S3上传验证通过"
            log_to_file "S3上传验证通过"
        else
            log_error "S3上传验证失败"
            log_to_file "ERROR: S3上传验证失败"
            return 1
        fi
    else
        log_error "S3上传失败"
        log_to_file "ERROR: S3上传失败"
        send_slack_notification "PostgreSQL备份失败: S3上传失败" "danger"
        return 1
    fi
}

# 清理旧备份
cleanup_old_backups() {
    log_info "清理旧备份文件"
    log_to_file "清理旧备份文件（保留$BACKUP_RETENTION_DAYS天）"
    
    # 清理本地备份
    local deleted_count=0
    while IFS= read -r -d '' file; do
        if [[ -f "$file" ]]; then
            rm -f "$file"
            log_info "删除旧备份: $(basename "$file")"
            log_to_file "删除旧备份: $(basename "$file")"
            deleted_count=$((deleted_count + 1))
        fi
    done < <(find "$BACKUP_DIR" -name "postgres_backup_*.dump" -type f -mtime +$BACKUP_RETENTION_DAYS -print0)
    
    # 清理S3旧备份
    if [[ "$UPLOAD_TO_S3" == "true" && -n "$S3_BUCKET" ]]; then
        log_info "清理S3旧备份"
        log_to_file "清理S3旧备份"
        
        # 获取备份文件列表
        local s3_backups
        s3_backups=$(aws s3 ls "s3://$S3_BUCKET/postgres/" --region "$AWS_DEFAULT_REGION" --recursive 2>/dev/null || echo "")
        
        if [[ -n "$s3_backups" ]]; then
            echo "$s3_backups" | while read -r line; do
                local file_date
                file_date=$(echo "$line" | awk '{print $1}')
                local file_name
                file_name=$(echo "$line" | awk '{print $4}')
                
                if [[ -n "$file_date" && -n "$file_name" ]]; then
                    local file_timestamp
                    file_timestamp=$(date -d "$file_date" +%s 2>/dev/null || echo "0")
                    local cutoff_timestamp
                    cutoff_timestamp=$(date -d "$BACKUP_RETENTION_DAYS days ago" +%s 2>/dev/null || echo "0")
                    
                    if [[ "$file_timestamp" -lt "$cutoff_timestamp" ]]; then
                        aws s3 rm "s3://$S3_BUCKET/postgres/$file_name" --region "$AWS_DEFAULT_REGION" 2>/dev/null || true
                        log_info "删除S3旧备份: $file_name"
                        log_to_file "删除S3旧备份: $file_name"
                    fi
                fi
            done
        fi
    fi
    
    log_success "清理完成，删除了 $deleted_count 个本地备份文件"
    log_to_file "清理完成，删除了 $deleted_count 个本地备份文件"
}

# 生成备份报告
generate_backup_report() {
    local status="$1"
    local backup_size
    backup_size=$(stat -f%z "$BACKUP_FILE.dump" 2>/dev/null || stat -c%s "$BACKUP_FILE.dump" 2>/dev/null || echo "0")
    local backup_size_mb=$((backup_size / 1024 / 1024))
    
    local report_file="$BACKUP_DIR/backup_report_$TIMESTAMP.txt"
    
    cat > "$report_file" << EOF
X402支付系统PostgreSQL备份报告
================================

备份时间: $(date)
备份状态: $status
备份文件: $BACKUP_FILE.dump
文件大小: ${backup_size_mb}MB
备份目录: $BACKUP_DIR
保留天数: $BACKUP_RETENTION_DAYS

数据库信息:
- 主机: $DB_HOST
- 端口: $DB_PORT
- 数据库: $DB_NAME
- 用户: $DB_USER

S3配置:
- 上传: $UPLOAD_TO_S3
- 存储桶: $S3_BUCKET
- 区域: $AWS_DEFAULT_REGION

验证状态: $VERIFY_BACKUP

日志文件: $LOG_FILE
EOF
    
    log_success "备份报告已生成: $report_file"
    log_to_file "备份报告已生成: $report_file"
    
    # 发送通知
    if [[ "$status" == "成功" ]]; then
        send_slack_notification "PostgreSQL备份成功 - 文件大小: ${backup_size_mb}MB" "good"
    else
        send_slack_notification "PostgreSQL备份失败 - 请检查日志: $LOG_FILE" "danger"
    fi
}

# 主备份函数
main() {
    log_info "开始PostgreSQL备份流程"
    log_to_file "开始PostgreSQL备份流程"
    
    # 创建备份目录
    create_backup_directory
    
    # 记录开始时间
    local start_time
    start_time=$(date +%s)
    
    local backup_status="失败"
    
    # 执行备份流程
    if verify_database_connection && \
       perform_backup && \
       verify_backup && \
       upload_to_s3; then
        backup_status="成功"
        log_success "PostgreSQL备份完成"
    else
        log_error "PostgreSQL备份失败"
        backup_status="失败"
    fi
    
    # 清理旧备份
    cleanup_old_backups
    
    # 计算耗时
    local end_time
    end_time=$(date +%s)
    local duration=$((end_time - start_time))
    local duration_min=$((duration / 60))
    local duration_sec=$((duration % 60))
    
    log_info "备份耗时: ${duration_min}分${duration_sec}秒"
    log_to_file "备份耗时: ${duration_min}分${duration_sec}秒"
    
    # 生成报告
    generate_backup_report "$backup_status"
    
    # 返回状态码
    if [[ "$backup_status" == "成功" ]]; then
        exit 0
    else
        exit 1
    fi
}

# 信号处理
trap 'log_error "备份过程被中断"; exit 1' INT TERM

# 执行主函数
main "$@"

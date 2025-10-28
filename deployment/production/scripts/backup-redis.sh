#!/bin/bash

# Redis备份脚本
# 自动备份X402支付系统Redis缓存数据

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
BACKUP_FILE="$BACKUP_DIR/redis_backup_$TIMESTAMP.rdb"
BACKUP_FILE_COMPRESSED="$BACKUP_FILE.gz"
LOG_FILE="$BACKUP_DIR/redis_backup_$TIMESTAMP.log"

# Redis连接配置
REDIS_HOST="${REDIS_HOST:-redis}"
REDIS_PORT="${REDIS_PORT:-6379}"
REDIS_PASSWORD="${REDIS_PASSWORD:-}"

# S3配置
S3_BUCKET="${BACKUP_S3_BUCKET:-}"
AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}"

# 备份配置
COMPRESSION_LEVEL=6
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"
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

# 验证Redis连接
verify_redis_connection() {
    log_info "验证Redis连接"
    log_to_file "验证Redis连接"
    
    local redis_cmd="redis-cli -h $REDIS_HOST -p $REDIS_PORT"
    
    if [[ -n "$REDIS_PASSWORD" ]]; then
        redis_cmd="$redis_cmd -a $REDIS_PASSWORD"
    fi
    
    if docker exec x402-redis $redis_cmd ping 2>/dev/null | grep -q PONG; then
        log_success "Redis连接正常"
        log_to_file "Redis连接正常"
        return 0
    else
        log_error "Redis连接失败"
        log_to_file "ERROR: Redis连接失败"
        send_slack_notification "Redis备份失败: 连接失败" "danger"
        return 1
    fi
}

# 获取Redis信息
get_redis_info() {
    local redis_cmd="redis-cli -h $REDIS_HOST -p $REDIS_PORT"
    
    if [[ -n "$REDIS_PASSWORD" ]]; then
        redis_cmd="$redis_cmd -a $REDIS_PASSWORD"
    fi
    
    # 获取Redis版本
    local redis_version
    redis_version=$(docker exec x402-redis $redis_cmd info server 2>/dev/null | grep "redis_version" | cut -d: -f2 | tr -d '\r')
    
    # 获取内存使用情况
    local used_memory
    used_memory=$(docker exec x402-redis $redis_cmd info memory 2>/dev/null | grep "used_memory_human" | cut -d: -f2 | tr -d '\r')
    
    # 获取键数量
    local key_count
    key_count=$(docker exec x402-redis $redis_cmd dbsize 2>/dev/null || echo "0")
    
    # 获取数据库信息
    local db_info
    db_info=$(docker exec x402-redis $redis_cmd info keyspace 2>/dev/null || echo "")
    
    log_info "Redis版本: $redis_version"
    log_info "内存使用: $used_memory"
    log_info "键数量: $key_count"
    
    log_to_file "Redis版本: $redis_version"
    log_to_file "内存使用: $used_memory"
    log_to_file "键数量: $key_count"
    log_to_file "数据库信息:\n$db_info"
}

# 执行Redis备份
perform_backup() {
    log_info "开始Redis备份"
    log_to_file "开始Redis备份"
    
    # 检查Redis持久化配置
    local aof_enabled
    aof_enabled=$(docker exec x402-redis redis-cli config get appendonly 2>/dev/null | tail -1)
    
    local rdb_enabled
    rdb_enabled=$(docker exec x402-redis redis-cli config get save 2>/dev/null | tail -1)
    
    log_info "AOF持久化: $aof_enabled"
    log_info "RDB持久化: $rdb_enabled"
    log_to_file "AOF持久化: $aof_enabled"
    log_to_file "RDB持久化: $rdb_enabled"
    
    # 触发RDB快照
    log_info "触发Redis RDB快照..."
    log_to_file "触发Redis RDB快照"
    
    local redis_cmd="redis-cli -h $REDIS_HOST -p $REDIS_PORT"
    
    if [[ -n "$REDIS_PASSWORD" ]]; then
        redis_cmd="$redis_cmd -a $REDIS_PASSWORD"
    fi
    
    if docker exec x402-redis $redis_cmd bgsave 2>> "$LOG_FILE"; then
        log_success "Redis RDB快照触发成功"
        log_to_file "Redis RDB快照触发成功"
    else
        log_error "Redis RDB快照触发失败"
        log_to_file "ERROR: Redis RDB快照触发失败"
        send_slack_notification "Redis备份失败: 快照触发失败" "danger"
        return 1
    fi
    
    # 等待RDB文件生成
    log_info "等待RDB文件生成..."
    log_to_file "等待RDB文件生成"
    
    local retries=30
    local count=0
    
    while [[ $count -lt $retries ]]; do
        if docker exec x402-redis test -f /data/dump.rdb; then
            log_success "RDB文件生成完成"
            log_to_file "RDB文件生成完成"
            break
        fi
        
        count=$((count + 1))
        sleep 5
    done
    
    if [[ $count -eq $retries ]]; then
        log_error "RDB文件生成超时"
        log_to_file "ERROR: RDB文件生成超时"
        send_slack_notification "Redis备份失败: RDB文件生成超时" "danger"
        return 1
    fi
    
    # 复制RDB文件
    log_info "复制RDB文件..."
    log_to_file "复制RDB文件"
    
    if docker cp "x402-redis:/data/dump.rdb" "$BACKUP_FILE" 2>> "$LOG_FILE"; then
        log_success "RDB文件复制完成: $BACKUP_FILE"
        log_to_file "RDB文件复制完成: $BACKUP_FILE"
        return 0
    else
        log_error "RDB文件复制失败"
        log_to_file "ERROR: RDB文件复制失败"
        send_slack_notification "Redis备份失败: 文件复制失败" "danger"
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
    file_size=$(stat -f%z "$BACKUP_FILE" 2>/dev/null || stat -c%s "$BACKUP_FILE" 2>/dev/null || echo "0")
    
    if [[ "$file_size" -lt 100 ]]; then
        log_error "备份文件过小，可能损坏: $file_size 字节"
        log_to_file "ERROR: 备份文件过小: $file_size 字节"
        send_slack_notification "Redis备份失败: 备份文件过小" "danger"
        return 1
    fi
    
    # 验证RDB文件格式
    if file "$BACKUP_FILE" | grep -q "Redis"; then
        log_success "RDB文件格式验证通过"
        log_to_file "RDB文件格式验证通过"
    else
        log_error "RDB文件格式验证失败"
        log_to_file "ERROR: RDB文件格式验证失败"
        send_slack_notification "Redis备份失败: 文件格式错误" "danger"
        return 1
    fi
    
    # 尝试加载RDB文件（如果Redis-tools可用）
    if command -v redis-check-rdb &> /dev/null; then
        if redis-check-rdb "$BACKUP_FILE" &>/dev/null; then
            log_success "RDB文件完整性验证通过"
            log_to_file "RDB文件完整性验证通过"
        else
            log_warning "RDB文件完整性验证失败"
            log_to_file "WARNING: RDB文件完整性验证失败"
        fi
    fi
    
    return 0
}

# 压缩备份文件
compress_backup() {
    log_info "压缩备份文件..."
    log_to_file "压缩备份文件"
    
    if gzip -"$COMPRESSION_LEVEL" "$BACKUP_FILE" 2>> "$LOG_FILE"; then
        log_success "备份文件压缩完成: $BACKUP_FILE_COMPRESSED"
        log_to_file "备份文件压缩完成: $BACKUP_FILE_COMPRESSED"
        
        # 显示压缩统计
        local original_size
        local compressed_size
        original_size=$(stat -f%z "$BACKUP_FILE" 2>/dev/null || stat -c%s "$BACKUP_FILE" 2>/dev/null || echo "0")
        compressed_size=$(stat -f%z "$BACKUP_FILE_COMPRESSED" 2>/dev/null || stat -c%s "$BACKUP_FILE_COMPRESSED" 2>/dev/null || echo "0")
        
        local compression_ratio
        compression_ratio=$(( (original_size - compressed_size) * 100 / original_size ))
        
        log_info "压缩比: ${compression_ratio}%"
        log_to_file "压缩比: ${compression_ratio}%"
        
        # 删除未压缩文件
        rm -f "$BACKUP_FILE"
    else
        log_error "备份文件压缩失败"
        log_to_file "ERROR: 备份文件压缩失败"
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
    log_to_file "上传备份到S3: s3://$S3_BUCKET/redis/"
    
    # 检查AWS CLI
    if ! command -v aws &> /dev/null; then
        log_error "AWS CLI未安装，无法上传到S3"
        log_to_file "ERROR: AWS CLI未安装"
        return 1
    fi
    
    # 上传文件
    if aws s3 cp "$BACKUP_FILE_COMPRESSED" "s3://$S3_BUCKET/redis/" \
        --region "$AWS_DEFAULT_REGION" \
        --storage-class STANDARD_IA \
        2>> "$LOG_FILE"; then
        log_success "备份文件已上传到S3"
        log_to_file "备份文件已上传到S3"
        
        # 验证上传
        if aws s3 ls "s3://$S3_BUCKET/redis/$(basename "$BACKUP_FILE_COMPRESSED")" --region "$AWS_DEFAULT_REGION" &>/dev/null; then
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
        send_slack_notification "Redis备份失败: S3上传失败" "danger"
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
    done < <(find "$BACKUP_DIR" -name "redis_backup_*.rdb*" -type f -mtime +$BACKUP_RETENTION_DAYS -print0)
    
    # 清理S3旧备份
    if [[ "$UPLOAD_TO_S3" == "true" && -n "$S3_BUCKET" ]]; then
        log_info "清理S3旧备份"
        log_to_file "清理S3旧备份"
        
        # 获取备份文件列表
        local s3_backups
        s3_backups=$(aws s3 ls "s3://$S3_BUCKET/redis/" --region "$AWS_DEFAULT_REGION" --recursive 2>/dev/null || echo "")
        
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
                        aws s3 rm "s3://$S3_BUCKET/redis/$file_name" --region "$AWS_DEFAULT_REGION" 2>/dev/null || true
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
    backup_size=$(stat -f%z "$BACKUP_FILE_COMPRESSED" 2>/dev/null || stat -c%s "$BACKUP_FILE_COMPRESSED" 2>/dev/null || echo "0")
    local backup_size_mb=$((backup_size / 1024 / 1024))
    
    local report_file="$BACKUP_DIR/redis_backup_report_$TIMESTAMP.txt"
    
    cat > "$report_file" << EOF
X402支付系统Redis备份报告
============================

备份时间: $(date)
备份状态: $status
备份文件: $BACKUP_FILE_COMPRESSED
文件大小: ${backup_size_mb}MB
备份目录: $BACKUP_DIR
保留天数: $BACKUP_RETENTION_DAYS

Redis信息:
- 主机: $REDIS_HOST
- 端口: $REDIS_PORT
- 认证: $([[ -n "$REDIS_PASSWORD" ]] && echo "是" || echo "否")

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
        send_slack_notification "Redis备份成功 - 文件大小: ${backup_size_mb}MB" "good"
    else
        send_slack_notification "Redis备份失败 - 请检查日志: $LOG_FILE" "danger"
    fi
}

# 主备份函数
main() {
    log_info "开始Redis备份流程"
    log_to_file "开始Redis备份流程"
    
    # 创建备份目录
    create_backup_directory
    
    # 记录开始时间
    local start_time
    start_time=$(date +%s)
    
    local backup_status="失败"
    
    # 执行备份流程
    if verify_redis_connection && \
       get_redis_info && \
       perform_backup && \
       verify_backup && \
       compress_backup && \
       upload_to_s3; then
        backup_status="成功"
        log_success "Redis备份完成"
    else
        log_error "Redis备份失败"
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

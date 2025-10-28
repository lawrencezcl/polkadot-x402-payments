#!/bin/bash
# 云存储备份和同步脚本
# 支持AWS S3、阿里云OSS、腾讯云COS等多种云存储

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
CLOUD_PROVIDER="${CLOUD_PROVIDER:-s3}"  # s3, oss, cos
BACKUP_DIR="/backup/x402"
SYNC_LOG="/var/log/x402-cloud-sync.log"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# 云存储配置
case "$CLOUD_PROVIDER" in
    "s3")
        # AWS S3配置
        S3_BUCKET="${S3_BUCKET:-x402-backups}"
        S3_REGION="${S3_REGION:-us-east-1}"
        AWS_ACCESS_KEY_ID="${AWS_ACCESS_KEY_ID:-}"
        AWS_SECRET_ACCESS_KEY="${AWS_SECRET_ACCESS_KEY:-}"
        ;;
    "oss")
        # 阿里云OSS配置
        OSS_BUCKET="${OSS_BUCKET:-x402-backups}"
        OSS_REGION="${OSS_REGION:-oss-cn-hangzhou}"
        OSS_ACCESS_KEY_ID="${OSS_ACCESS_KEY_ID:-}"
        OSS_ACCESS_KEY_SECRET="${OSS_ACCESS_KEY_SECRET:-}"
        ;;
    "cos")
        # 腾讯云COS配置
        COS_BUCKET="${COS_BUCKET:-x402-backups}"
        COS_REGION="${COS_REGION:-ap-beijing}"
        COS_SECRET_ID="${COS_SECRET_ID:-}"
        COS_SECRET_KEY="${COS_SECRET_KEY:-}"
        ;;
esac

# 检查依赖
check_dependencies() {
    log_info "检查云存储工具依赖..."
    
    case "$CLOUD_PROVIDER" in
        "s3")
            if ! command -v aws &> /dev/null; then
                log_error "AWS CLI未安装，请安装: pip install awscli"
                exit 1
            fi
            ;;
        "oss")
            if ! command -v ossutil &> /dev/null; then
                log_error "阿里云OSS工具未安装，请安装ossutil"
                exit 1
            fi
            ;;
        "cos")
            if ! command -v coscli &> /dev/null; then
                log_error "腾讯云COS CLI未安装，请安装coscli"
                exit 1
            fi
            ;;
    esac
    
    log_success "依赖检查完成"
}

# 配置云存储客户端
configure_cloud_client() {
    log_info "配置云存储客户端..."
    
    case "$CLOUD_PROVIDER" in
        "s3")
            # 配置AWS CLI
            export AWS_ACCESS_KEY_ID
            export AWS_SECRET_ACCESS_KEY
            export AWS_DEFAULT_REGION="$S3_REGION"
            ;;
        "oss")
            # 配置阿里云OSS
            export OSS_ACCESS_KEY_ID
            export OSS_ACCESS_KEY_SECRET
            ;;
        "cos")
            # 配置腾讯云COS
            export COS_SECRET_ID
            export COS_SECRET_KEY
            ;;
    esac
    
    log_success "云存储客户端配置完成"
}

# 上传备份到云存储
upload_backup_to_cloud() {
    local backup_file="$1"
    local backup_type="$2"
    
    log_info "上传备份到云存储: $backup_type"
    
    case "$CLOUD_PROVIDER" in
        "s3")
            upload_to_s3 "$backup_file" "$backup_type"
            ;;
        "oss")
            upload_to_oss "$backup_file" "$backup_type"
            ;;
        "cos")
            upload_to_cos "$backup_file" "$backup_type"
            ;;
    esac
}

# 上传到AWS S3
upload_to_s3() {
    local backup_file="$1"
    local backup_type="$2"
    local s3_path="s3://$S3_BUCKET/$backup_type/"
    
    log_info "上传到AWS S3: $s3_path"
    
    # 创建S3路径
    aws s3 mb "$s3_path" 2>/dev/null || true
    
    # 上传文件
    if aws s3 cp "$backup_file" "$s3_path" --storage-class STANDARD_IA; then
        log_success "上传到S3成功"
        
        # 设置生命周期策略（可选）
        aws s3api put-object-lifecycle-configuration \
            --bucket "$S3_BUCKET" \
            --lifecycle-configuration file://<(cat <<EOF
{
    "Rules": [
        {
            "ID": "BackupRetention",
            "Status": "Enabled",
            "Filter": {
                "Prefix": "$backup_type/"
            },
            "Expiration": {
                "Days": 90
            },
            "NoncurrentVersionExpiration": {
                "NoncurrentDays": 30
            }
        }
    ]
}
EOF
)
        
        return 0
    else
        log_error "上传到S3失败"
        return 1
    fi
}

# 上传到阿里云OSS
upload_to_oss() {
    local backup_file="$1"
    local backup_type="$2"
    local oss_path="oss://$OSS_BUCKET/$backup_type/"
    
    log_info "上传到阿里云OSS: $oss_path"
    
    # 创建OSS路径
    ossutil mkdir "$oss_path" 2>/dev/null || true
    
    # 上传文件
    if ossutil cp "$backup_file" "$oss_path" --meta "x-oss-storage-class:Standard" --update; then
        log_success "上传到OSS成功"
        return 0
    else
        log_error "上传到OSS失败"
        return 1
    fi
}

# 上传到腾讯云COS
upload_to_cos() {
    local backup_file="$1"
    local backup_type="$2"
    local cos_path="cos://$COS_BUCKET/$backup_type/"
    
    log_info "上传到腾讯云COS: $cos_path"
    
    # 创建COS路径
    coscli mkdir "$cos_path" 2>/dev/null || true
    
    # 上传文件
    if coscli cp "$backup_file" "$cos_path" --storage-class "STANDARD_IA"; then
        log_success "上传到COS成功"
        return 0
    else
        log_error "上传到COS失败"
        return 1
    fi
}

# 从云存储下载备份
download_backup_from_cloud() {
    local backup_file="$1"
    local backup_type="$2"
    local local_path="$3"
    
    log_info "从云存储下载备份: $backup_type"
    
    case "$CLOUD_PROVIDER" in
        "s3")
            download_from_s3 "$backup_file" "$backup_type" "$local_path"
            ;;
        "oss")
            download_from_oss "$backup_file" "$backup_type" "$local_path"
            ;;
        "cos")
            download_from_cos "$backup_file" "$backup_type" "$local_path"
            ;;
    esac
}

# 从S3下载
download_from_s3() {
    local backup_file="$1"
    local backup_type="$2"
    local local_path="$3"
    local s3_path="s3://$S3_BUCKET/$backup_type/$(basename "$backup_file")"
    
    log_info "从S3下载: $s3_path"
    
    if aws s3 cp "$s3_path" "$local_path"; then
        log_success "从S3下载成功"
        return 0
    else
        log_error "从S3下载失败"
        return 1
    fi
}

# 从OSS下载
download_from_oss() {
    local backup_file="$1"
    local backup_type="$2"
    local local_path="$3"
    local oss_path="oss://$OSS_BUCKET/$backup_type/$(basename "$backup_file")"
    
    log_info "从OSS下载: $oss_path"
    
    if ossutil cp "$oss_path" "$local_path"; then
        log_success "从OSS下载成功"
        return 0
    else
        log_error "从OSS下载失败"
        return 1
    fi
}

# 从COS下载
download_from_cos() {
    local backup_file="$1"
    local backup_type="$2"
    local local_path="$3"
    local cos_path="cos://$COS_BUCKET/$backup_type/$(basename "$backup_file")"
    
    log_info "从COS下载: $cos_path"
    
    if coscli cp "$cos_path" "$local_path"; then
        log_success "从COS下载成功"
        return 0
    else
        log_error "从COS下载失败"
        return 1
    fi
}

# 同步本地和云端备份
sync_backups() {
    log_info "同步本地和云端备份..."
    
    local backup_types=("database" "config" "full")
    
    for backup_type in "${backup_types[@]}"; do
        log_info "同步 $backup_type 备份..."
        
        # 获取云端最新备份列表
        case "$CLOUD_PROVIDER" in
            "s3")
                cloud_backups=$(aws s3 ls "s3://$S3_BUCKET/$backup_type/" --recursive | awk '{print $4}')
                ;;
            "oss")
                cloud_backups=$(ossutil ls "oss://$OSS_BUCKET/$backup_type/" | grep -v "d-" | awk '{print $NF}')
                ;;
            "cos")
                cloud_backups=$(coscli ls "cos://$COS_BUCKET/$backup_type/" | grep -v "d-" | awk '{print $NF}')
                ;;
        esac
        
        # 同步逻辑
        for backup in $cloud_backups; do
            local local_backup="$BACKUP_DIR/$backup_type/$(basename "$backup")"
            
            if [[ ! -f "$local_backup" ]]; then
                log_info "下载缺失的备份: $backup"
                download_backup_from_cloud "$backup" "$backup_type" "$local_backup"
            fi
        done
    done
    
    log_success "备份同步完成"
}

# 验证云端备份
verify_cloud_backup() {
    local backup_file="$1"
    local backup_type="$2"
    
    log_info "验证云端备份: $backup_type"
    
    # 下载到临时目录进行验证
    local temp_file="/tmp/verify_$(date +%s)_$(basename "$backup_file")"
    
    if download_backup_from_cloud "$backup_file" "$backup_type" "$temp_file"; then
        # 验证文件完整性
        case "$backup_file" in
            *.tar.gz)
                if tar -tzf "$temp_file" &> /dev/null; then
                    log_success "云端备份验证通过"
                    rm -f "$temp_file"
                    return 0
                else
                    log_error "云端备份文件损坏"
                    rm -f "$temp_file"
                    return 1
                fi
                ;;
            *.sql)
                if [[ -s "$temp_file" ]]; then
                    log_success "云端备份验证通过"
                    rm -f "$temp_file"
                    return 0
                else
                    log_error "云端备份文件为空或损坏"
                    rm -f "$temp_file"
                    return 1
                fi
                ;;
        esac
    else
        log_error "无法下载云端备份进行验证"
        return 1
    fi
}

# 清理云端旧备份
cleanup_old_cloud_backups() {
    log_info "清理云端旧备份..."
    
    local retention_days=30
    local cutoff_date=$(date -d "$retention_days days ago" +%Y-%m-%d)
    
    case "$CLOUD_PROVIDER" in
        "s3")
            # 使用生命周期策略自动清理
            log_info "S3使用生命周期策略自动清理旧备份"
            ;;
        "oss")
            # 手动清理超过30天的备份
            ossutil ls "oss://$OSS_BUCKET/" | while read -r line; do
                if [[ $line =~ [0-9]{4}-[0-9]{2}-[0-9]{2} ]]; then
                    file_date=$(echo "$line" | awk '{print $1}' | cut -d' ' -f1)
                    if [[ "$file_date" < "$cutoff_date" ]]; then
                        file_path=$(echo "$line" | awk '{print $NF}')
                        log_info "删除旧备份: $file_path"
                        ossutil rm "$file_path"
                    fi
                fi
            done
            ;;
        "cos")
            # 手动清理超过30天的备份
            coscli ls "cos://$COS_BUCKET/" | while read -r line; do
                if [[ $line =~ [0-9]{4}-[0-9]{2}-[0-9]{2} ]]; then
                    file_date=$(echo "$line" | awk '{print $1}' | cut -d' ' -f1)
                    if [[ "$file_date" < "$cutoff_date" ]]; then
                        file_path=$(echo "$line" | awk '{print $NF}')
                        log_info "删除旧备份: $file_path"
                        coscli rm "$file_path"
                    fi
                fi
            done
            ;;
    esac
    
    log_success "云端旧备份清理完成"
}

# 获取云端备份列表
list_cloud_backups() {
    log_info "获取云端备份列表..."
    
    case "$CLOUD_PROVIDER" in
        "s3")
            aws s3 ls "s3://$S3_BUCKET/" --recursive --human-readable
            ;;
        "oss")
            ossutil ls "oss://$OSS_BUCKET/" --human-readable
            ;;
        "cos")
            coscli ls "cos://$COS_BUCKET/" --human-readable
            ;;
    esac
}

# 创建云存储备份报告
create_cloud_backup_report() {
    log_info "创建云存储备份报告..."
    
    local report_file="$BACKUP_DIR/cloud_backup_report_$TIMESTAMP.json"
    
    cat > "$report_file" << EOF
{
    "report_info": {
        "timestamp": "$TIMESTAMP",
        "cloud_provider": "$CLOUD_PROVIDER",
        "backup_dir": "$BACKUP_DIR",
        "created_by": "$(whoami)"
    },
    "backup_statistics": {
        "total_backups": $(find "$BACKUP_DIR" -name "*.tar.gz" -o -name "*.sql" | wc -l),
        "database_backups": $(find "$BACKUP_DIR/database" -name "*.tar.gz" -o -name "*.sql" 2>/dev/null | wc -l),
        "config_backups": $(find "$BACKUP_DIR/config" -name "*.tar.gz" 2>/dev/null | wc -l),
        "total_size_mb": $(du -sm "$BACKUP_DIR" 2>/dev/null | cut -f1)
    },
    "cloud_storage_info": {
        "provider": "$CLOUD_PROVIDER",
        "bucket": "${S3_BUCKET:-${OSS_BUCKET:-${COS_BUCKET}}}",
        "region": "${S3_REGION:-${OSS_REGION:-${COS_REGION}}}"
    }
}
EOF
    
    log_success "云存储备份报告创建完成: $report_file"
}

# 发送通知
send_notification() {
    local status="$1"
    local message="$2"
    
    log_info "发送云存储备份通知..."
    
    # 这里可以添加通知逻辑
    # 例如：发送到Slack、邮件等
    # curl -X POST -H 'Content-type: application/json' \
    #   --data "{\"text\":\"X402云存储备份: $status - $message\"}" \
    #   $SLACK_WEBHOOK_URL
}

# 显示帮助
show_help() {
    echo "云存储备份和同步脚本"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "环境变量:"
    echo "  CLOUD_PROVIDER      云存储提供商 (s3, oss, cos)"
    echo "  S3_BUCKET          S3存储桶名称"
    echo "  OSS_BUCKET         OSS存储桶名称"
    echo "  COS_BUCKET         COS存储桶名称"
    echo ""
    echo "选项:"
    echo "  --upload <文件>     上传备份文件到云存储"
    echo "  --download <文件>   从云存储下载备份文件"
    echo "  --sync             同步本地和云端备份"
    echo "  --verify <文件>     验证云端备份"
    echo "  --list             列出云端备份"
    echo "  --cleanup          清理云端旧备份"
    echo "  --report           生成备份报告"
    echo "  --help             显示帮助"
    echo ""
    echo "示例:"
    echo "  CLOUD_PROVIDER=s3 $0 --upload backup.tar.gz"
    echo "  CLOUD_PROVIDER=oss $0 --sync"
    echo "  $0 --list"
}

# 主函数
main() {
    log_info "开始云存储备份和同步操作"
    
    # 解析命令行参数
    local upload_file=""
    local download_file=""
    local sync=false
    local verify_file=""
    local list=false
    local cleanup=false
    local report=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --upload)
                upload_file="$2"
                shift 2
                ;;
            --download)
                download_file="$2"
                shift 2
                ;;
            --sync)
                sync=true
                shift
                ;;
            --verify)
                verify_file="$2"
                shift 2
                ;;
            --list)
                list=true
                shift
                ;;
            --cleanup)
                cleanup=true
                shift
                ;;
            --report)
                report=true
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
    
    # 检查依赖和配置
    check_dependencies
    configure_cloud_client
    
    # 执行操作
    if [[ -n "$upload_file" ]]; then
        upload_backup_to_cloud "$upload_file" "manual"
    elif [[ -n "$download_file" ]]; then
        download_backup_from_cloud "$download_file" "manual" "/tmp/$(basename "$download_file")"
    elif [[ "$sync" == "true" ]]; then
        sync_backups
    elif [[ -n "$verify_file" ]]; then
        verify_cloud_backup "$verify_file" "manual"
    elif [[ "$list" == "true" ]]; then
        list_cloud_backups
    elif [[ "$cleanup" == "true" ]]; then
        cleanup_old_cloud_backups
    elif [[ "$report" == "true" ]]; then
        create_cloud_backup_report
    else
        show_help
        exit 1
    fi
    
    log_success "云存储备份和同步操作完成"
}

# 执行主函数
main "$@"
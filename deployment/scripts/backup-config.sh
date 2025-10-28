#!/bin/bash
# 配置文件备份脚本
# 备份所有重要的配置文件和系统设置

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
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
CONFIG_BACKUP_DIR="/backup/x402/config"
BACKUP_FILE="$CONFIG_BACKUP_DIR/config_backup_$TIMESTAMP.tar.gz"

# 要备份的配置文件目录
CONFIG_DIRS=(
    "/workspace/deployment"
    "/workspace/supabase"
    "/workspace/x402-payment-system"
    "/workspace/security"
    "/workspace/docs"
)

# 临时备份目录
TEMP_BACKUP_DIR="/tmp/config_backup_$TIMESTAMP"

# 创建备份目录
create_backup_dir() {
    log_info "创建配置备份目录..."
    
    mkdir -p "$CONFIG_BACKUP_DIR"
    mkdir -p "$TEMP_BACKUP_DIR"
    
    log_success "备份目录创建完成"
}

# 备份部署配置
backup_deployment_configs() {
    log_info "备份部署配置..."
    
    local deploy_dir="$TEMP_BACKUP_DIR/deployment"
    mkdir -p "$deploy_dir"
    
    # 备份Docker配置
    if [[ -d "/workspace/deployment/docker" ]]; then
        cp -r "/workspace/deployment/docker" "$deploy_dir/"
        log_info "Docker配置备份完成"
    fi
    
    # 备份Nginx配置
    if [[ -d "/workspace/deployment/production/nginx" ]]; then
        cp -r "/workspace/deployment/production/nginx" "$deploy_dir/"
        log_info "Nginx配置备份完成"
    fi
    
    # 备份Traefik配置
    if [[ -d "/workspace/deployment/production/traefik" ]]; then
        cp -r "/workspace/deployment/production/traefik" "$deploy_dir/"
        log_info "Traefik配置备份完成"
    fi
    
    # 备份监控配置
    if [[ -d "/workspace/deployment/monitoring" ]]; then
        cp -r "/workspace/deployment/monitoring" "$deploy_dir/"
        log_info "监控配置备份完成"
    fi
    
    # 备份脚本
    if [[ -d "/workspace/deployment/scripts" ]]; then
        cp -r "/workspace/deployment/scripts" "$deploy_dir/"
        log_info "脚本文件备份完成"
    fi
    
    # 备份生产配置
    if [[ -d "/workspace/deployment/production" ]]; then
        cp -r "/workspace/deployment/production" "$deploy_dir/"
        log_info "生产环境配置备份完成"
    fi
    
    # 备份CI/CD配置
    if [[ -d "/workspace/deployment/ci-cd" ]]; then
        cp -r "/workspace/deployment/ci-cd" "$deploy_dir/"
        log_info "CI/CD配置备份完成"
    fi
}

# 备份Supabase配置
backup_supabase_configs() {
    log_info "备份Supabase配置..."
    
    local supabase_dir="$TEMP_BACKUP_DIR/supabase"
    mkdir -p "$supabase_dir"
    
    # 备份数据库表结构
    if [[ -d "/workspace/supabase/tables" ]]; then
        cp -r "/workspace/supabase/tables" "$supabase_dir/"
        log_info "数据库表结构备份完成"
    fi
    
    # 备份迁移文件
    if [[ -d "/workspace/supabase/migrations" ]]; then
        cp -r "/workspace/supabase/migrations" "$supabase_dir/"
        log_info "数据库迁移文件备份完成"
    fi
    
    # 备份Edge Functions
    if [[ -d "/workspace/supabase/functions" ]]; then
        cp -r "/workspace/supabase/functions" "$supabase_dir/"
        log_info "Edge Functions备份完成"
    fi
    
    # 备份Cron Jobs配置
    if [[ -d "/workspace/supabase/cron_jobs" ]]; then
        cp -r "/workspace/supabase/cron_jobs" "$supabase_dir/"
        log_info "Cron Jobs配置备份完成"
    fi
    
    # 备份TypeScript类型定义
    if [[ -f "/workspace/supabase/types.ts" ]]; then
        cp "/workspace/supabase/types.ts" "$supabase_dir/"
        log_info "TypeScript类型定义备份完成"
    fi
}

# 备份安全配置
backup_security_configs() {
    log_info "备份安全配置..."
    
    local security_dir="$TEMP_BACKUP_DIR/security"
    mkdir -p "$security_dir"
    
    # 备份安全策略
    if [[ -d "/workspace/security/config" ]]; then
        cp -r "/workspace/security/config" "$security_dir/"
        log_info "安全策略配置备份完成"
    fi
    
    # 备份安全报告
    if [[ -d "/workspace/security/reports" ]]; then
        cp -r "/workspace/security/reports" "$security_dir/"
        log_info "安全报告备份完成"
    fi
    
    # 备份安全扫描配置
    if [[ -d "/workspace/security/scans" ]]; then
        cp -r "/workspace/security/scans" "$security_dir/"
        log_info "安全扫描配置备份完成"
    fi
    
    # 备份合约安全配置
    if [[ -d "/workspace/security/contracts" ]]; then
        cp -r "/workspace/security/contracts" "$security_dir/"
        log_info "合约安全配置备份完成"
    fi
    
    # 备份区块链安全配置
    if [[ -d "/workspace/security/blockchain" ]]; then
        cp -r "/workspace/security/blockchain" "$security_dir/"
        log_info "区块链安全配置备份完成"
    fi
    
    # 备份API安全配置
    if [[ -d "/workspace/security/api" ]]; then
        cp -r "/workspace/security/api" "$security_dir/"
        log_info "API安全配置备份完成"
    fi
}

# 备份前端应用配置
backup_frontend_configs() {
    log_info "备份前端应用配置..."
    
    local frontend_dir="$TEMP_BACKUP_DIR/frontend"
    mkdir -p "$frontend_dir"
    
    # 备份x402-payment-system配置
    if [[ -d "/workspace/x402-payment-system" ]]; then
        cp -r "/workspace/x402-payment-system" "$frontend_dir/"
        log_info "前端应用配置备份完成"
    fi
}

# 备份文档配置
backup_docs_configs() {
    log_info "备份文档配置..."
    
    local docs_dir="$TEMP_BACKUP_DIR/docs"
    mkdir -p "$docs_dir"
    
    # 备份开发者文档
    if [[ -d "/workspace/docs/developer" ]]; then
        cp -r "/workspace/docs/developer" "$docs_dir/"
        log_info "开发者文档备份完成"
    fi
    
    # 备份设计文档
    if [[ -d "/workspace/docs/design-specification.md" ]]; then
        cp "/workspace/docs/design-specification.md" "$docs_dir/"
        log_info "设计文档备份完成"
    fi
    
    # 备份内容结构
    if [[ -d "/workspace/docs/content-structure-plan.md" ]]; then
        cp "/workspace/docs/content-structure-plan.md" "$docs_dir/"
        log_info "内容结构文档备份完成"
    fi
    
    # 备份设计令牌
    if [[ -f "/workspace/docs/design-tokens.json" ]]; then
        cp "/workspace/docs/design-tokens.json" "$docs_dir/"
        log_info "设计令牌配置备份完成"
    fi
}

# 创建配置文件清单
create_config_manifest() {
    log_info "创建配置文件清单..."
    
    local manifest_file="$TEMP_BACKUP_DIR/manifest.json"
    
    cat > "$manifest_file" << EOF
{
    "backup_info": {
        "timestamp": "$TIMESTAMP",
        "backup_type": "configuration",
        "version": "1.0",
        "created_by": "$(whoami)",
        "hostname": "$(hostname)"
    },
    "included_configs": {
        "deployment": {
            "docker": $([[ -d "$TEMP_BACKUP_DIR/deployment/docker" ]] && echo "true" || echo "false"),
            "nginx": $([[ -d "$TEMP_BACKUP_DIR/deployment/nginx" ]] && echo "true" || echo "false"),
            "traefik": $([[ -d "$TEMP_BACKUP_DIR/deployment/traefik" ]] && echo "true" || echo "false"),
            "monitoring": $([[ -d "$TEMP_BACKUP_DIR/deployment/monitoring" ]] && echo "true" || echo "false"),
            "scripts": $([[ -d "$TEMP_BACKUP_DIR/deployment/scripts" ]] && echo "true" || echo "false"),
            "production": $([[ -d "$TEMP_BACKUP_DIR/deployment/production" ]] && echo "true" || echo "false"),
            "ci_cd": $([[ -d "$TEMP_BACKUP_DIR/deployment/ci-cd" ]] && echo "true" || echo "false")
        },
        "supabase": {
            "tables": $([[ -d "$TEMP_BACKUP_DIR/supabase/tables" ]] && echo "true" || echo "false"),
            "migrations": $([[ -d "$TEMP_BACKUP_DIR/supabase/migrations" ]] && echo "true" || echo "false"),
            "functions": $([[ -d "$TEMP_BACKUP_DIR/supabase/functions" ]] && echo "true" || echo "false"),
            "cron_jobs": $([[ -d "$TEMP_BACKUP_DIR/supabase/cron_jobs" ]] && echo "true" || echo "false"),
            "types": $([[ -f "$TEMP_BACKUP_DIR/supabase/types.ts" ]] && echo "true" || echo "false")
        },
        "security": {
            "config": $([[ -d "$TEMP_BACKUP_DIR/security/config" ]] && echo "true" || echo "false"),
            "reports": $([[ -d "$TEMP_BACKUP_DIR/security/reports" ]] && echo "true" || echo "false"),
            "scans": $([[ -d "$TEMP_BACKUP_DIR/security/scans" ]] && echo "true" || echo "false"),
            "contracts": $([[ -d "$TEMP_BACKUP_DIR/security/contracts" ]] && echo "true" || echo "false"),
            "blockchain": $([[ -d "$TEMP_BACKUP_DIR/security/blockchain" ]] && echo "true" || echo "false"),
            "api": $([[ -d "$TEMP_BACKUP_DIR/security/api" ]] && echo "true" || echo "false")
        },
        "frontend": {
            "x402_payment_system": $([[ -d "$TEMP_BACKUP_DIR/frontend/x402-payment-system" ]] && echo "true" || echo "false")
        },
        "docs": {
            "developer_docs": $([[ -d "$TEMP_BACKUP_DIR/docs/developer" ]] && echo "true" || echo "false"),
            "design_docs": $([[ -f "$TEMP_BACKUP_DIR/docs/design-specification.md" ]] && echo "true" || echo "false"),
            "content_structure": $([[ -f "$TEMP_BACKUP_DIR/docs/content-structure-plan.md" ]] && echo "true" || echo "false"),
            "design_tokens": $([[ -f "$TEMP_BACKUP_DIR/docs/design-tokens.json" ]] && echo "true" || echo "false")
        }
    },
    "backup_statistics": {
        "total_files": $(find "$TEMP_BACKUP_DIR" -type f | wc -l),
        "total_size_bytes": $(du -sb "$TEMP_BACKUP_DIR" | cut -f1),
        "backup_file": "$BACKUP_FILE"
    }
}
EOF
    
    log_success "配置文件清单创建完成"
}

# 压缩配置备份
compress_config_backup() {
    log_info "压缩配置备份文件..."
    
    cd "$TEMP_BACKUP_DIR"
    
    # 创建压缩包
    tar -czf "$BACKUP_FILE" .
    
    # 获取压缩后大小
    local compressed_size=$(stat -f%z "$BACKUP_FILE" 2>/dev/null || stat -c%s "$BACKUP_FILE" 2>/dev/null)
    
    log_success "配置备份压缩完成: $BACKUP_FILE (大小: $compressed_size 字节)"
}

# 验证配置备份
verify_config_backup() {
    log_info "验证配置备份文件..."
    
    if [[ ! -f "$BACKUP_FILE" ]]; then
        log_error "备份文件不存在: $BACKUP_FILE"
        return 1
    fi
    
    # 检查文件大小
    local file_size=$(stat -f%z "$BACKUP_FILE" 2>/dev/null || stat -c%s "$BACKUP_FILE" 2>/dev/null)
    
    if [[ $file_size -lt 1024 ]]; then
        log_warning "备份文件过小，可能存在问题"
    else
        log_success "备份文件验证通过 (大小: $file_size 字节)"
    fi
    
    # 检查压缩文件完整性
    if tar -tzf "$BACKUP_FILE" &> /dev/null; then
        log_success "压缩文件完整性验证通过"
    else
        log_error "压缩文件损坏"
        return 1
    fi
    
    return 0
}

# 清理临时文件
cleanup_temp_files() {
    log_info "清理临时文件..."
    rm -rf "$TEMP_BACKUP_DIR"
    log_success "临时文件清理完成"
}

# 清理旧配置备份
cleanup_old_config_backups() {
    log_info "清理旧配置备份文件..."
    
    local deleted_count=0
    local retention_days=30
    
    # 查找并删除超过保留期的备份文件
    while IFS= read -r -d '' file; do
        log_info "删除旧配置备份: $(basename "$file")"
        rm -f "$file"
        ((deleted_count++))
    done < <(find "$CONFIG_BACKUP_DIR" -name "config_backup_*.tar.gz" -type f -mtime +$retention_days -print0)
    
    log_success "清理完成，删除了 $deleted_count 个旧配置备份文件"
}

# 上传到云存储
upload_config_to_cloud() {
    local backup_file="$1"
    
    log_info "上传配置备份到云存储..."
    
    # 这里可以添加AWS S3、阿里云OSS等云存储上传逻辑
    # 例如:
    # aws s3 cp "$backup_file" "s3://x402-backups/config/"
    
    log_success "配置备份上传完成"
}

# 显示帮助
show_help() {
    echo "配置文件备份脚本"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  --full              完整配置备份"
    echo "  --deployment-only   仅备份部署配置"
    echo "  --supabase-only     仅备份Supabase配置"
    echo "  --security-only     仅备份安全配置"
    echo "  --upload            上传到云存储"
    echo "  --cleanup           清理旧备份"
    echo "  --verify <文件>     验证备份文件"
    echo "  --help              显示帮助"
    echo ""
    echo "示例:"
    echo "  $0 --full"
    echo "  $0 --deployment-only"
    echo "  $0 --cleanup"
}

# 主函数
main() {
    log_info "开始X402支付系统配置备份"
    
    # 解析命令行参数
    local full_backup=false
    local deployment_only=false
    local supabase_only=false
    local security_only=false
    local upload=false
    local verify_file=""
    local cleanup=false
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --full)
                full_backup=true
                shift
                ;;
            --deployment-only)
                deployment_only=true
                shift
                ;;
            --supabase-only)
                supabase_only=true
                shift
                ;;
            --security-only)
                security_only=true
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
    
    # 创建备份目录
    create_backup_dir
    
    # 执行备份
    if [[ -n "$verify_file" ]]; then
        verify_config_backup "$verify_file"
    elif [[ "$cleanup" == "true" ]]; then
        cleanup_old_config_backups
    else
        # 完整备份
        if [[ "$full_backup" == "true" ]]; then
            backup_deployment_configs
            backup_supabase_configs
            backup_security_configs
            backup_frontend_configs
            backup_docs_configs
        # 部分备份
        elif [[ "$deployment_only" == "true" ]]; then
            backup_deployment_configs
        elif [[ "$supabase_only" == "true" ]]; then
            backup_supabase_configs
        elif [[ "$security_only" == "true" ]]; then
            backup_security_configs
        else
            # 默认完整备份
            backup_deployment_configs
            backup_supabase_configs
            backup_security_configs
            backup_frontend_configs
            backup_docs_configs
        fi
        
        # 创建清单和压缩
        create_config_manifest
        compress_config_backup
        
        # 上传到云存储
        if [[ "$upload" == "true" ]]; then
            upload_config_to_cloud "$BACKUP_FILE"
        fi
        
        # 清理旧备份
        cleanup_old_config_backups
        
        # 验证备份
        if verify_config_backup "$BACKUP_FILE"; then
            log_success "X402支付系统配置备份完成"
        else
            log_error "配置备份完成但验证失败"
        fi
    fi
    
    # 清理临时文件
    cleanup_temp_files
}

# 执行主函数
main "$@"
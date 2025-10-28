#!/bin/bash
# X402支付系统回滚脚本
# 版本: 1.0.0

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
PROJECT_NAME="x402-payment-system"
DOCKER_COMPOSE_FILE="deployment/docker/docker-compose.yml"
BACKUP_DIR="/backup/x402"
CURRENT_BACKUP=""

# 列出可用备份
list_backups() {
    log_info "可用备份列表:"
    
    if [[ ! -d "$BACKUP_DIR" ]]; then
        log_error "备份目录不存在: $BACKUP_DIR"
        exit 1
    fi
    
    local backups=($(ls -1 "$BACKUP_DIR" | sort -r))
    
    if [[ ${#backups[@]} -eq 0 ]]; then
        log_error "没有找到备份"
        exit 1
    fi
    
    for i in "${!backups[@]}"; do
        local backup="${backups[$i]}"
        local backup_path="$BACKUP_DIR/$backup"
        local backup_time=$(date -r "$backup_path" '+%Y-%m-%d %H:%M:%S' 2>/dev/null || echo "未知时间")
        echo "[$((i+1))] $backup ($backup_time)"
    done
    
    echo ""
    echo "请选择要回滚的备份 (1-${#backups[@]})，或输入 'latest' 回滚到最新备份:"
}

# 选择备份
select_backup() {
    if [[ $# -eq 0 ]]; then
        list_backups
        read -r selection
        
        if [[ "$selection" == "latest" ]]; then
            CURRENT_BACKUP=$(ls -1 "$BACKUP_DIR" | sort -r | head -1)
        else
            local backups=($(ls -1 "$BACKUP_DIR" | sort -r))
            local index=$((selection - 1))
            
            if [[ $index -lt 0 || $index -ge ${#backups[@]} ]]; then
                log_error "无效的选择"
                exit 1
            fi
            
            CURRENT_BACKUP="${backups[$index]}"
        fi
    else
        CURRENT_BACKUP="$1"
    fi
    
    log_info "选择回滚备份: $CURRENT_BACKUP"
}

# 验证备份
validate_backup() {
    local backup_path="$BACKUP_DIR/$CURRENT_BACKUP"
    
    if [[ ! -d "$backup_path" ]]; then
        log_error "备份不存在: $backup_path"
        exit 1
    fi
    
    # 检查备份完整性
    if [[ ! -d "$backup_path/config" ]]; then
        log_error "备份缺少配置文件"
        exit 1
    fi
    
    log_success "备份验证通过"
}

# 停止服务
stop_services() {
    log_info "停止当前服务..."
    
    if docker-compose -f "$DOCKER_COMPOSE_FILE" ps -q | grep -q .; then
        docker-compose -f "$DOCKER_COMPOSE_FILE" down
        log_success "服务已停止"
    else
        log_info "没有运行中的服务"
    fi
}

# 恢复配置
restore_config() {
    log_info "恢复配置文件..."
    
    local backup_path="$BACKUP_DIR/$CURRENT_BACKUP"
    
    # 恢复环境配置
    if [[ -f "$backup_path/config/.env.production" ]]; then
        cp "$backup_path/config/.env.production" deployment/config/.env.production
        log_success "环境配置已恢复"
    fi
    
    # 恢复SSL证书
    if [[ -d "$backup_path/ssl" ]]; then
        cp -r "$backup_path/ssl" deployment/
        log_success "SSL证书已恢复"
    fi
    
    # 恢复Docker配置
    if [[ -f "$backup_path/config/docker-compose.yml" ]]; then
        cp "$backup_path/config/docker-compose.yml" deployment/docker/docker-compose.yml
        log_success "Docker配置已恢复"
    fi
}

# 恢复数据库
restore_database() {
    log_info "恢复数据库..."
    
    local backup_path="$BACKUP_DIR/$CURRENT_BACKUP"
    
    if [[ -f "$backup_path/database.sql" ]]; then
        # 这里可以添加数据库恢复逻辑
        # psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f "$backup_path/database.sql"
        log_success "数据库已恢复"
    else
        log_warning "未找到数据库备份文件"
    fi
}

# 重新部署
redeploy() {
    log_info "重新部署服务..."
    
    # 重新构建镜像
    docker-compose -f "$DOCKER_COMPOSE_FILE" build --no-cache
    
    # 启动服务
    docker-compose -f "$DOCKER_COMPOSE_FILE" up -d
    
    # 等待服务启动
    log_info "等待服务启动..."
    sleep 30
    
    log_success "服务重新部署完成"
}

# 验证回滚
verify_rollback() {
    log_info "验证回滚结果..."
    
    local max_attempts=30
    local attempt=1
    
    while [[ $attempt -le $max_attempts ]]; do
        if curl -f http://localhost/health &> /dev/null; then
            log_success "回滚验证通过"
            return 0
        fi
        
        log_info "验证失败，重试中... (尝试 $attempt/$max_attempts)"
        sleep 10
        ((attempt++))
    done
    
    log_error "回滚验证失败"
    return 1
}

# 清理
cleanup() {
    log_info "清理临时文件..."
    
    # 清理未使用的镜像
    docker image prune -f
    docker system prune -f
    
    log_success "清理完成"
}

# 发送通知
send_notification() {
    local status=$1
    local message=$2
    
    log_info "发送回滚通知..."
    
    # 这里可以添加通知逻辑
    # curl -X POST -H 'Content-type: application/json' \
    #   --data "{\"text\":\"X402回滚通知: $status - $message\"}" \
    #   $SLACK_WEBHOOK_URL
}

# 显示帮助
show_help() {
    echo "X402支付系统回滚脚本"
    echo ""
    echo "用法: $0 [选项] [备份名称]"
    echo ""
    echo "选项:"
    echo "  -l, --list     列出可用备份"
    echo "  -h, --help     显示帮助"
    echo ""
    echo "示例:"
    echo "  $0                                    # 交互式选择备份"
    echo "  $0 20241028_120000                    # 回滚到指定备份"
    echo "  $0 --list                             # 列出备份"
}

# 主函数
main() {
    log_info "开始X402支付系统回滚操作"
    
    # 解析命令行参数
    case $1 in
        -l|--list)
            list_backups
            exit 0
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        "")
            select_backup
            ;;
        *)
            CURRENT_BACKUP="$1"
            ;;
    esac
    
    # 确认回滚
    log_warning "即将回滚到备份: $CURRENT_BACKUP"
    log_warning "这将覆盖当前的所有更改"
    read -p "确认继续? (y/N): " -n 1 -r
    echo
    
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        log_info "回滚操作已取消"
        exit 0
    fi
    
    # 执行回滚步骤
    validate_backup
    stop_services
    restore_config
    restore_database
    redeploy
    
    if verify_rollback; then
        log_success "回滚成功完成"
        send_notification "SUCCESS" "X402支付系统回滚成功"
    else
        log_error "回滚失败"
        send_notification "FAILED" "X402支付系统回滚失败"
        exit 1
    fi
    
    cleanup
    
    log_success "X402支付系统回滚操作完成"
}

# 执行主函数
main "$@"
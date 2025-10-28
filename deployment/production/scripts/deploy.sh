#!/bin/bash

# X402支付系统生产环境部署脚本
# 自动化的Docker容器化部署流程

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
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
ENV_FILE="${PROJECT_ROOT}/.env.production"
SECRETS_FILE="${PROJECT_ROOT}/.env.secrets"
DOCKER_COMPOSE_FILE="${PROJECT_ROOT}/docker-compose.yml"
DOCKER_COMPOSE_MONITORING="${PROJECT_ROOT}/docker-compose.monitoring.yml"
DOCKER_COMPOSE_BACKUP="${PROJECT_ROOT}/docker-compose.backup.yml"
DOCKER_COMPOSE_NETWORK="${PROJECT_ROOT}/docker-compose.network.yml"

# 默认配置
SKIP_BACKUP=false
SKIP_TESTS=false
FORCE_REDEPLOY=false
DRY_RUN=false
VERBOSE=false

# 帮助信息
show_help() {
    cat << EOF
X402支付系统生产环境部署脚本

用法: $0 [选项]

选项:
    -h, --help              显示帮助信息
    -e, --env-file FILE     指定环境变量文件 (默认: .env.production)
    -s, --secrets-file FILE 指定敏感信息文件 (默认: .env.secrets)
    --skip-backup           跳过备份步骤
    --skip-tests            跳过测试步骤
    --force-redeploy        强制重新部署
    --dry-run               干运行模式，不执行实际操作
    --verbose               详细输出
    --rollback              回滚到上一个版本
    --status                查看部署状态
    --logs                  查看服务日志
    --clean                 清理所有容器和数据

示例:
    $0                      # 标准部署
    $0 --verbose            # 详细输出部署
    $0 --skip-backup        # 跳过备份直接部署
    $0 --rollback           # 回滚部署
    $0 --status             # 查看部署状态

EOF
}

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    # 检查Docker
    if ! command -v docker &> /dev/null; then
        log_error "Docker未安装，请先安装Docker"
        exit 1
    fi
    
    # 检查Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose未安装，请先安装Docker Compose"
        exit 1
    fi
    
    # 检查必要的工具
    local tools=("curl" "jq" "openssl")
    for tool in "${tools[@]}"; do
        if ! command -v "$tool" &> /dev/null; then
            log_warning "$tool未安装，某些功能可能不可用"
        fi
    done
    
    log_success "依赖检查完成"
}

# 检查环境变量
check_environment() {
    log_info "检查环境变量..."
    
    # 检查环境文件
    if [[ ! -f "$ENV_FILE" ]]; then
        log_error "环境变量文件不存在: $ENV_FILE"
        log_info "请复制 .env.production.template 并重命名为 .env.production"
        exit 1
    fi
    
    # 检查敏感信息文件
    if [[ ! -f "$SECRETS_FILE" ]]; then
        log_error "敏感信息文件不存在: $SECRETS_FILE"
        log_info "请复制 .env.secrets.template 并重命名为 .env.secrets"
        exit 1
    fi
    
    # 验证环境变量
    source "$ENV_FILE"
    source "$SECRETS_FILE"
    
    # 检查必要的变量
    local required_vars=(
        "DOMAIN_NAME"
        "POSTGRES_PASSWORD"
        "REDIS_PASSWORD"
        "JWT_SECRET"
        "ENCRYPTION_KEY"
    )
    
    for var in "${required_vars[@]}"; do
        if [[ -z "${!var:-}" ]]; then
            log_error "必要的环境变量未设置: $var"
            exit 1
        fi
    done
    
    log_success "环境变量检查完成"
}

# 创建必要的目录
create_directories() {
    log_info "创建必要的目录..."
    
    local directories=(
        "/data/postgres"
        "/data/redis"
        "/data/prometheus"
        "/data/grafana"
        "/data/loki"
        "/data/alertmanager"
        "/data/elasticsearch"
        "/data/backup-monitor"
        "/var/log/nginx"
        "/var/log/traefik"
        "/var/log/app"
        "/etc/nginx/ssl"
        "/app/backups"
        "/app/config"
        "/app/contracts"
    )
    
    for dir in "${directories[@]}"; do
        if [[ "$DRY_RUN" == "false" ]]; then
            sudo mkdir -p "$dir" || {
                log_error "无法创建目录: $dir"
                exit 1
            }
            sudo chown -R 1000:1000 "$dir" 2>/dev/null || true
        fi
        log_info "目录已创建: $dir"
    done
    
    log_success "目录创建完成"
}

# 生成SSL证书
generate_ssl_certificates() {
    log_info "生成SSL证书..."
    
    local ssl_dir="/etc/nginx/ssl"
    local cert_file="$ssl_dir/cert.pem"
    local key_file="$ssl_dir/key.pem"
    
    if [[ -f "$cert_file" && -f "$key_file" ]]; then
        log_info "SSL证书已存在，跳过生成"
        return 0
    fi
    
    if [[ "$DRY_RUN" == "false" ]]; then
        # 生成自签名证书（生产环境应使用Let's Encrypt）
        openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
            -keyout "$key_file" \
            -out "$cert_file" \
            -subj "/C=CN/ST=Beijing/L=Beijing/O=X402/CN=$DOMAIN_NAME" \
            2>/dev/null || {
            log_error "SSL证书生成失败"
            exit 1
        }
        
        chmod 600 "$key_file"
        chmod 644 "$cert_file"
    fi
    
    log_success "SSL证书生成完成"
}

# 数据库备份
backup_database() {
    if [[ "$SKIP_BACKUP" == "true" ]]; then
        log_info "跳过数据库备份"
        return 0
    fi
    
    log_info "执行数据库备份..."
    
    local backup_dir="/app/backups"
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local backup_file="$backup_dir/postgres_backup_$timestamp.sql"
    
    if [[ "$DRY_RUN" == "false" ]]; then
        # 创建备份目录
        mkdir -p "$backup_dir"
        
        # 执行PostgreSQL备份
        docker exec x402-postgres pg_dump \
            -U "$POSTGRES_USER" \
            -d "$POSTGRES_DB" \
            --verbose --clean --create --if-exists \
            > "$backup_file" || {
            log_error "数据库备份失败"
            exit 1
        }
        
        # 压缩备份文件
        gzip "$backup_file"
        
        log_success "数据库备份完成: ${backup_file}.gz"
    fi
}

# 运行健康检查
run_health_checks() {
    log_info "运行健康检查..."
    
    local services=(
        "x402-frontend:80/health"
        "x402-api:3000/health"
        "bridge-service:3001/health"
        "postgres:5432"
        "redis:6379"
    )
    
    for service in "${services[@]}"; do
        local name=$(echo "$service" | cut -d: -f1)
        local endpoint=$(echo "$service" | cut -d: -f2)
        
        log_info "检查服务: $name"
        
        if [[ "$DRY_RUN" == "false" ]]; then
            # 等待服务启动
            local retries=30
            local count=0
            
            while [[ $count -lt $retries ]]; do
                if docker exec "$name" wget -q -O- "http://localhost/$endpoint" &>/dev/null; then
                    log_success "服务 $name 健康检查通过"
                    break
                fi
                
                count=$((count + 1))
                sleep 10
            done
            
            if [[ $count -eq $retries ]]; then
                log_error "服务 $name 健康检查失败"
                return 1
            fi
        fi
    done
    
    log_success "健康检查完成"
}

# 部署服务
deploy_services() {
    log_info "开始部署服务..."
    
    # 停止现有服务
    if [[ "$FORCE_REDEPLOY" == "true" ]]; then
        log_info "停止现有服务..."
        if [[ "$DRY_RUN" == "false" ]]; then
            docker-compose -f "$DOCKER_COMPOSE_FILE" down || true
        fi
    fi
    
    # 创建网络
    log_info "创建Docker网络..."
    if [[ "$DRY_RUN" == "false" ]]; then
        docker-compose -f "$DOCKER_COMPOSE_NETWORK.yml" up -d
    fi
    
    # 启动基础服务
    log_info "启动基础服务（数据库、缓存）..."
    if [[ "$DRY_RUN" == "false" ]]; then
        docker-compose -f "$DOCKER_COMPOSE_FILE" up -d postgres redis
        sleep 30  # 等待数据库初始化
    fi
    
    # 启动应用服务
    log_info "启动应用服务..."
    if [[ "$DRY_RUN" == "false" ]]; then
        docker-compose -f "$DOCKER_COMPOSE_FILE" up -d
    fi
    
    # 启动监控服务
    log_info "启动监控服务..."
    if [[ "$DRY_RUN" == "false" ]]; then
        docker-compose -f "$DOCKER_COMPOSE_MONITORING.yml" up -d
    fi
    
    # 启动备份服务
    log_info "启动备份服务..."
    if [[ "$DRY_RUN" == "false" ]]; then
        docker-compose -f "$DOCKER_COMPOSE_BACKUP.yml" up -d
    fi
    
    log_success "服务部署完成"
}

# 运行测试
run_tests() {
    if [[ "$SKIP_TESTS" == "true" ]]; then
        log_info "跳过测试步骤"
        return 0
    fi
    
    log_info "运行系统测试..."
    
    # API测试
    log_info "测试API端点..."
    local api_endpoints=(
        "http://localhost/api/health"
        "http://localhost/api/status"
    )
    
    for endpoint in "${api_endpoints[@]}"; do
        if [[ "$DRY_RUN" == "false" ]]; then
            if curl -f -s "$endpoint" > /dev/null; then
                log_success "API端点测试通过: $endpoint"
            else
                log_warning "API端点测试失败: $endpoint"
            fi
        fi
    done
    
    # 数据库连接测试
    log_info "测试数据库连接..."
    if [[ "$DRY_RUN" == "false" ]]; then
        if docker exec x402-postgres pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"; then
            log_success "数据库连接测试通过"
        else
            log_error "数据库连接测试失败"
            return 1
        fi
    fi
    
    # Redis连接测试
    log_info "测试Redis连接..."
    if [[ "$DRY_RUN" == "false" ]]; then
        if docker exec x402-redis redis-cli -a "$REDIS_PASSWORD" ping | grep -q PONG; then
            log_success "Redis连接测试通过"
        else
            log_error "Redis连接测试失败"
            return 1
        fi
    fi
    
    log_success "系统测试完成"
}

# 查看部署状态
show_status() {
    log_info "查看部署状态..."
    
    if [[ "$DRY_RUN" == "false" ]]; then
        echo
        echo "=== Docker容器状态 ==="
        docker-compose -f "$DOCKER_COMPOSE_FILE" ps
        
        echo
        echo "=== Docker网络状态 ==="
        docker network ls | grep production
        
        echo
        echo "=== 磁盘使用情况 ==="
        df -h | grep -E "(Filesystem|/data|/var)"
        
        echo
        echo "=== 内存使用情况 ==="
        free -h
        
        echo
        echo "=== 服务健康状态 ==="
        local services=("x402-frontend" "x402-api" "bridge-service" "postgres" "redis")
        for service in "${services[@]}"; do
            if docker ps --filter "name=$service" --format "table {{.Names}}\t{{.Status}}" | grep -q "$service"; then
                echo -e "${GREEN}✓${NC} $service: 运行中"
            else
                echo -e "${RED}✗${NC} $service: 未运行"
            fi
        done
    fi
}

# 查看日志
show_logs() {
    local service="${1:-}"
    
    if [[ -n "$service" ]]; then
        log_info "查看服务日志: $service"
        if [[ "$DRY_RUN" == "false" ]]; then
            docker-compose -f "$DOCKER_COMPOSE_FILE" logs -f "$service"
        fi
    else
        log_info "查看所有服务日志"
        if [[ "$DRY_RUN" == "false" ]]; then
            docker-compose -f "$DOCKER_COMPOSE_FILE" logs -f
        fi
    fi
}

# 清理环境
clean_environment() {
    log_warning "清理所有容器和数据..."
    
    read -p "确认要清理所有容器和数据吗？这将删除所有数据！(y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        if [[ "$DRY_RUN" == "false" ]]; then
            docker-compose -f "$DOCKER_COMPOSE_FILE" down -v
            docker-compose -f "$DOCKER_COMPOSE_MONITORING.yml" down -v
            docker-compose -f "$DOCKER_COMPOSE_BACKUP.yml" down -v
            docker-compose -f "$DOCKER_COMPOSE_NETWORK.yml" down
            
            # 清理数据目录
            sudo rm -rf /data/* /var/log/nginx/* /var/log/traefik/* /app/backups/*
            
            log_success "环境清理完成"
        fi
    else
        log_info "取消清理操作"
    fi
}

# 回滚部署
rollback_deployment() {
    log_info "回滚到上一个版本..."
    
    # 这里应该实现具体的回滚逻辑
    # 例如：从备份恢复数据库，停止当前服务，启动上一个版本的服务等
    
    log_warning "回滚功能需要根据具体需求实现"
    log_info "建议手动执行以下步骤："
    echo "1. 停止当前服务"
    echo "2. 从备份恢复数据库"
    echo "3. 部署上一个版本的镜像"
    echo "4. 启动服务"
    echo "5. 验证服务正常运行"
}

# 主函数
main() {
    local action="deploy"
    
    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -e|--env-file)
                ENV_FILE="$2"
                shift 2
                ;;
            -s|--secrets-file)
                SECRETS_FILE="$2"
                shift 2
                ;;
            --skip-backup)
                SKIP_BACKUP=true
                shift
                ;;
            --skip-tests)
                SKIP_TESTS=true
                shift
                ;;
            --force-redeploy)
                FORCE_REDEPLOY=true
                shift
                ;;
            --dry-run)
                DRY_RUN=true
                shift
                ;;
            --verbose)
                VERBOSE=true
                shift
                ;;
            --rollback)
                action="rollback"
                shift
                ;;
            --status)
                action="status"
                shift
                ;;
            --logs)
                action="logs"
                shift
                ;;
            --clean)
                action="clean"
                shift
                ;;
            *)
                log_error "未知参数: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    # 设置详细输出
    if [[ "$VERBOSE" == "true" ]]; then
        set -x
    fi
    
    log_info "开始X402支付系统部署流程..."
    
    case $action in
        deploy)
            check_dependencies
            check_environment
            create_directories
            generate_ssl_certificates
            backup_database
            deploy_services
            run_health_checks
            run_tests
            show_status
            log_success "部署完成！"
            ;;
        rollback)
            rollback_deployment
            ;;
        status)
            show_status
            ;;
        logs)
            show_logs
            ;;
        clean)
            clean_environment
            ;;
        *)
            log_error "未知的操作: $action"
            exit 1
            ;;
    esac
}

# 执行主函数
main "$@"

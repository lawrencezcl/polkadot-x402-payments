#!/bin/bash

# X402支付系统健康检查脚本
# 监控所有关键服务的健康状态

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
TIMEOUT=30
RETRY_COUNT=3
HEALTH_CHECK_INTERVAL=60
MAX_RESPONSE_TIME=5

# 服务配置
declare -A SERVICES=(
    ["x402-frontend"]="http://localhost/health"
    ["x402-api"]="http://localhost:3000/health"
    ["bridge-service"]="http://localhost:3001/health"
    ["postgres"]="tcp://localhost:5432"
    ["redis"]="tcp://localhost:6379"
    ["traefik"]="http://localhost:8080/ping"
    ["nginx"]="http://localhost/health"
    ["prometheus"]="http://localhost:9090/-/healthy"
    ["grafana"]="http://localhost:3000/api/health"
    ["loki"]="http://localhost:3100/ready"
    ["alertmanager"]="http://localhost:9093/-/healthy"
    ["node-exporter"]="http://localhost:9100/metrics"
    ["cadvisor"]="http://localhost:8080/healthz"
)

# 数据库连接配置
DB_HOST="postgres"
DB_PORT="5432"
DB_NAME="${POSTGRES_DB:-x402_production}"
DB_USER="${POSTGRES_USER:-x402_user}"
DB_PASSWORD="${POSTGRES_PASSWORD:-}"

# Redis连接配置
REDIS_HOST="redis"
REDIS_PORT="6379"
REDIS_PASSWORD="${REDIS_PASSWORD:-}"

# 检查HTTP服务
check_http_service() {
    local service_name="$1"
    local url="$2"
    local timeout="${3:-$TIMEOUT}"
    
    log_info "检查HTTP服务: $service_name"
    
    local response
    local http_code
    local response_time
    
    response=$(curl -s -w "HTTP_CODE:%{http_code};TIME:%{time_total}" \
        --max-time "$timeout" \
        "$url" 2>/dev/null || echo "HTTP_CODE:000;TIME:0")
    
    http_code=$(echo "$response" | grep -o "HTTP_CODE:[0-9]*" | cut -d: -f2)
    response_time=$(echo "$response" | grep -o "TIME:[0-9.]*" | cut -d: -f2)
    
    if [[ "$http_code" == "200" ]]; then
        if (( $(echo "$response_time > $MAX_RESPONSE_TIME" | bc -l 2>/dev/null || echo 0) )); then
            log_warning "$service_name 响应时间过长: ${response_time}s"
            return 1
        else
            log_success "$service_name 健康检查通过 (${response_time}s)"
            return 0
        fi
    else
        log_error "$service_name 健康检查失败 (HTTP $http_code)"
        return 1
    fi
}

# 检查TCP服务
check_tcp_service() {
    local service_name="$1"
    local host="$2"
    local port="$3"
    local timeout="${4:-$TIMEOUT}"
    
    log_info "检查TCP服务: $service_name"
    
    if timeout "$timeout" bash -c "</dev/tcp/$host/$port" &>/dev/null; then
        log_success "$service_name 连接成功"
        return 0
    else
        log_error "$service_name 连接失败"
        return 1
    fi
}

# 检查PostgreSQL数据库
check_postgres() {
    log_info "检查PostgreSQL数据库"
    
    if docker exec x402-postgres pg_isready \
        -U "$DB_USER" \
        -d "$DB_NAME" \
        -h "$DB_HOST" \
        -p "$DB_PORT" &>/dev/null; then
        log_success "PostgreSQL 数据库连接正常"
        return 0
    else
        log_error "PostgreSQL 数据库连接失败"
        return 1
    fi
}

# 检查Redis
check_redis() {
    log_info "检查Redis缓存"
    
    local redis_cmd="redis-cli -h $REDIS_HOST -p $REDIS_PORT"
    
    if [[ -n "$REDIS_PASSWORD" ]]; then
        redis_cmd="$redis_cmd -a $REDIS_PASSWORD"
    fi
    
    if docker exec x402-redis $redis_cmd ping 2>/dev/null | grep -q PONG; then
        log_success "Redis 连接正常"
        return 0
    else
        log_error "Redis 连接失败"
        return 1
    fi
}

# 检查Docker容器状态
check_container_status() {
    local service_name="$1"
    
    log_info "检查容器状态: $service_name"
    
    if docker ps --filter "name=$service_name" --format "table {{.Names}}\t{{.Status}}" | \
       grep -q "$service_name.*Up"; then
        log_success "容器 $service_name 运行正常"
        return 0
    else
        log_error "容器 $service_name 未运行或状态异常"
        return 1
    fi
}

# 检查系统资源
check_system_resources() {
    log_info "检查系统资源"
    
    # 检查CPU使用率
    local cpu_usage
    cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    
    if (( $(echo "$cpu_usage > 80" | bc -l 2>/dev/null || echo 0) )); then
        log_warning "CPU使用率过高: ${cpu_usage}%"
    else
        log_success "CPU使用率正常: ${cpu_usage}%"
    fi
    
    # 检查内存使用率
    local mem_usage
    mem_usage=$(free | grep Mem | awk '{printf "%.1f", $3/$2 * 100.0}')
    
    if (( $(echo "$mem_usage > 85" | bc -l 2>/dev/null || echo 0) )); then
        log_warning "内存使用率过高: ${mem_usage}%"
    else
        log_success "内存使用率正常: ${mem_usage}%"
    fi
    
    # 检查磁盘使用率
    local disk_usage
    disk_usage=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
    
    if [[ "$disk_usage" -gt 80 ]]; then
        log_warning "磁盘使用率过高: ${disk_usage}%"
    else
        log_success "磁盘使用率正常: ${disk_usage}%"
    fi
}

# 检查网络连接
check_network_connectivity() {
    log_info "检查网络连接"
    
    local endpoints=(
        "8.8.8.8:53"
        "1.1.1.1:53"
        "google.com:80"
    )
    
    for endpoint in "${endpoints[@]}"; do
        local host=$(echo "$endpoint" | cut -d: -f1)
        local port=$(echo "$endpoint" | cut -d: -f2)
        
        if timeout 10 bash -c "</dev/tcp/$host/$port" &>/dev/null; then
            log_success "网络连接正常: $endpoint"
        else
            log_warning "网络连接异常: $endpoint"
        fi
    done
}

# 检查SSL证书
check_ssl_certificate() {
    local domain="${1:-x402.example.com}"
    
    log_info "检查SSL证书: $domain"
    
    local cert_expiry
    cert_expiry=$(echo | openssl s_client -servername "$domain" -connect "$domain:443" 2>/dev/null | \
        openssl x509 -noout -dates | grep notAfter | cut -d= -f2)
    
    if [[ -n "$cert_expiry" ]]; then
        local expiry_timestamp
        expiry_timestamp=$(date -d "$cert_expiry" +%s)
        local current_timestamp
        current_timestamp=$(date +%s)
        local days_until_expiry
        days_until_expiry=$(( (expiry_timestamp - current_timestamp) / 86400 ))
        
        if [[ "$days_until_expiry" -lt 30 ]]; then
            log_warning "SSL证书即将过期: $days_until_expiry 天"
        else
            log_success "SSL证书有效: $days_until_expiry 天"
        fi
    else
        log_error "无法获取SSL证书信息"
        return 1
    fi
}

# 检查日志错误
check_log_errors() {
    log_info "检查应用日志错误"
    
    local log_files=(
        "/var/log/nginx/error.log"
        "/var/log/traefik/traefik.log"
        "/var/log/app/api/error.log"
        "/var/log/app/bridge/error.log"
    )
    
    local error_count=0
    
    for log_file in "${log_files[@]}"; do
        if [[ -f "$log_file" ]]; then
            local recent_errors
            recent_errors=$(find "$log_file" -mtime -1 -exec grep -i "error\|exception\|fatal" {} \; 2>/dev/null | wc -l)
            if [[ "$recent_errors" -gt 10 ]]; then
                log_warning "日志文件 $log_file 存在 $recent_errors 个错误"
                error_count=$((error_count + recent_errors))
            fi
        fi
    done
    
    if [[ "$error_count" -eq 0 ]]; then
        log_success "日志检查正常"
    else
        log_warning "发现 $error_count 个日志错误"
    fi
}

# 检查备份状态
check_backup_status() {
    log_info "检查备份状态"
    
    local backup_dir="/app/backups"
    
    if [[ ! -d "$backup_dir" ]]; then
        log_error "备份目录不存在"
        return 1
    fi
    
    local latest_backup
    latest_backup=$(find "$backup_dir" -name "*.sql.gz" -type f -printf '%T@ %p\n' 2>/dev/null | \
        sort -n | tail -1 | cut -d' ' -f2-)
    
    if [[ -n "$latest_backup" ]]; then
        local backup_time
        backup_time=$(stat -c %Y "$latest_backup")
        local current_time
        current_time=$(date +%s)
        local hours_since_backup
        hours_since_backup=$(( (current_time - backup_time) / 3600 ))
        
        if [[ "$hours_since_backup" -gt 25 ]]; then
            log_warning "距离上次备份已过去 $hours_since_backup 小时"
        else
            log_success "备份状态正常，最后备份: $hours_since_backup 小时前"
        fi
    else
        log_error "未找到备份文件"
        return 1
    fi
}

# 生成健康报告
generate_health_report() {
    local report_file="/tmp/health_report_$(date +%Y%m%d_%H%M%S).txt"
    
    log_info "生成健康报告: $report_file"
    
    {
        echo "X402支付系统健康检查报告"
        echo "检查时间: $(date)"
        echo "================================"
        echo
        
        echo "系统资源:"
        free -h
        df -h
        echo
        
        echo "Docker容器状态:"
        docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
        echo
        
        echo "服务健康状态:"
        for service in "${!SERVICES[@]}"; do
            local url="${SERVICES[$service]}"
            if curl -f -s --max-time 10 "$url" &>/dev/null; then
                echo "✓ $service: 健康"
            else
                echo "✗ $service: 不健康"
            fi
        done
        echo
        
        echo "数据库连接:"
        docker exec x402-postgres pg_isready -U "$DB_USER" -d "$DB_NAME" 2>/dev/null || echo "✗ PostgreSQL: 连接失败"
        
        echo "Redis连接:"
        docker exec x402-redis redis-cli ping 2>/dev/null || echo "✗ Redis: 连接失败"
        
    } > "$report_file"
    
    log_success "健康报告已生成: $report_file"
}

# 主健康检查函数
run_health_check() {
    local service="${1:-all}"
    
    log_info "开始健康检查: $service"
    
    local failed_services=()
    
    case "$service" in
        "all")
            # 检查所有服务
            for svc in "${!SERVICES[@]}"; do
                local url="${SERVICES[$svc]}"
                
                if [[ "$url" == http* ]]; then
                    if ! check_http_service "$svc" "$url"; then
                        failed_services+=("$svc")
                    fi
                elif [[ "$url" == tcp* ]]; then
                    local host_port=$(echo "$url" | cut -d'/' -f3)
                    local host=$(echo "$host_port" | cut -d: -f1)
                    local port=$(echo "$host_port" | cut -d: -f2)
                    if ! check_tcp_service "$svc" "$host" "$port"; then
                        failed_services+=("$svc")
                    fi
                fi
            done
            
            # 特殊检查
            check_postgres || failed_services+=("postgres")
            check_redis || failed_services+=("redis")
            check_system_resources
            check_network_connectivity
            check_ssl_certificate
            check_log_errors
            check_backup_status
            ;;
            
        "system")
            check_system_resources
            check_network_connectivity
            check_log_errors
            ;;
            
        "database")
            check_postgres
            check_redis
            ;;
            
        "network")
            check_network_connectivity
            check_ssl_certificate
            ;;
            
        *)
            # 检查特定服务
            if [[ -n "${SERVICES[$service]:-}" ]]; then
                local url="${SERVICES[$service]}"
                if [[ "$url" == http* ]]; then
                    check_http_service "$service" "$url"
                elif [[ "$url" == tcp* ]]; then
                    local host_port=$(echo "$url" | cut -d'/' -f3)
                    local host=$(echo "$host_port" | cut -d: -f1)
                    local port=$(echo "$host_port" | cut -d: -f2)
                    check_tcp_service "$service" "$host" "$port"
                fi
            else
                log_error "未知服务: $service"
                return 1
            fi
            ;;
    esac
    
    # 汇总结果
    echo
    if [[ ${#failed_services[@]} -eq 0 ]]; then
        log_success "所有健康检查通过"
        return 0
    else
        log_error "以下服务健康检查失败: ${failed_services[*]}"
        return 1
    fi
}

# 显示帮助信息
show_help() {
    cat << EOF
X402支付系统健康检查脚本

用法: $0 [服务名称]

服务名称:
    all         检查所有服务 (默认)
    system      检查系统资源
    database    检查数据库服务
    network     检查网络连接
    <service>   检查特定服务

可用服务:
$(printf "    %s\n" "${!SERVICES[@]}")

示例:
    $0                    # 检查所有服务
    $0 system            # 检查系统资源
    $0 x402-api          # 检查API服务
    $0 database          # 检查数据库服务

EOF
}

# 主函数
main() {
    local service="${1:-all}"
    
    if [[ "$service" == "-h" || "$service" == "--help" ]]; then
        show_help
        exit 0
    fi
    
    # 设置环境变量
    source .env.production 2>/dev/null || true
    source .env.secrets 2>/dev/null || true
    
    # 运行健康检查
    if run_health_check "$service"; then
        exit 0
    else
        exit 1
    fi
}

# 执行主函数
main "$@"

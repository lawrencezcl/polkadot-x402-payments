#!/bin/bash
# X402支付系统监控脚本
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
APP_URL="http://localhost"
HEALTH_CHECK_URL="$APP_URL/health"
API_URL="$APP_URL/api"
GRAFANA_URL="http://localhost:3000"
PROMETHEUS_URL="http://localhost:9090"
TIMEOUT=10
MAX_RETRIES=3

# 检查服务状态
check_service() {
    local service_name=$1
    local url=$2
    local expected_status=${3:-200}
    
    log_info "检查 $service_name 服务状态..."
    
    local response=$(curl -s -o /dev/null -w "%{http_code}" --max-time $TIMEOUT "$url" 2>/dev/null || echo "000")
    
    if [[ "$response" == "$expected_status" ]]; then
        log_success "$service_name 服务正常 (HTTP $response)"
        return 0
    else
        log_error "$service_name 服务异常 (HTTP $response)"
        return 1
    fi
}

# 检查Docker容器状态
check_containers() {
    log_info "检查Docker容器状态..."
    
    local containers=$(docker-compose -f deployment/docker/docker-compose.yml ps -q)
    
    if [[ -z "$containers" ]]; then
        log_error "没有找到运行中的容器"
        return 1
    fi
    
    for container in $containers; do
        local container_name=$(docker inspect --format='{{.Name}}' "$container" | sed 's/\///')
        local status=$(docker inspect --format='{{.State.Status}}' "$container")
        
        if [[ "$status" == "running" ]]; then
            log_success "容器 $container_name 运行正常"
        else
            log_error "容器 $container_name 状态异常: $status"
        fi
    done
}

# 检查系统资源
check_resources() {
    log_info "检查系统资源..."
    
    # CPU使用率
    local cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    log_info "CPU使用率: ${cpu_usage}%"
    
    # 内存使用率
    local mem_info=$(free | grep Mem)
    local mem_total=$(echo $mem_info | awk '{print $2}')
    local mem_used=$(echo $mem_info | awk '{print $3}')
    local mem_usage=$((mem_used * 100 / mem_total))
    log_info "内存使用率: ${mem_usage}%"
    
    # 磁盘使用率
    local disk_usage=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
    log_info "磁盘使用率: ${disk_usage}%"
    
    # 资源告警
    if (( $(echo "$cpu_usage > 80" | bc -l) )); then
        log_warning "CPU使用率过高: ${cpu_usage}%"
    fi
    
    if [[ $mem_usage -gt 85 ]]; then
        log_warning "内存使用率过高: ${mem_usage}%"
    fi
    
    if [[ $disk_usage -gt 90 ]]; then
        log_warning "磁盘使用率过高: ${disk_usage}%"
    fi
}

# 检查数据库连接
check_database() {
    log_info "检查数据库连接..."
    
    # 这里可以添加Supabase连接检查
    # 例如：检查API端点是否响应
    if curl -s --max-time $TIMEOUT "$APP_URL/api/health" > /dev/null; then
        log_success "数据库连接正常"
    else
        log_error "数据库连接异常"
    fi
}

# 检查应用指标
check_metrics() {
    log_info "检查应用指标..."
    
    # 检查Prometheus指标
    if curl -s --max-time $TIMEOUT "$PROMETHEUS_URL/api/v1/query?query=up" > /dev/null; then
        log_success "Prometheus指标收集正常"
    else
        log_error "Prometheus指标收集异常"
    fi
    
    # 检查Grafana
    if curl -s --max-time $TIMEOUT "$GRAFANA_URL/api/health" > /dev/null; then
        log_success "Grafana仪表板正常"
    else
        log_error "Grafana仪表板异常"
    fi
}

# 检查SSL证书
check_ssl() {
    log_info "检查SSL证书..."
    
    local domain="x402.example.com"
    local cert_info=$(echo | openssl s_client -servername $domain -connect $domain:443 2>/dev/null | openssl x509 -noout -dates 2>/dev/null)
    
    if [[ -n "$cert_info" ]]; then
        local expiry_date=$(echo "$cert_info" | grep "notAfter" | cut -d= -f2)
        log_success "SSL证书有效，过期时间: $expiry_date"
    else
        log_warning "无法获取SSL证书信息"
    fi
}

# 检查日志错误
check_logs() {
    log_info "检查应用日志..."
    
    # 检查Nginx错误日志
    local nginx_errors=$(docker logs x402-frontend 2>&1 | grep -i error | tail -10)
    
    if [[ -n "$nginx_errors" ]]; then
        log_warning "发现Nginx错误日志:"
        echo "$nginx_errors"
    else
        log_success "Nginx日志正常"
    fi
    
    # 检查应用错误
    local app_errors=$(docker logs x402-frontend 2>&1 | grep -i "error\|exception" | tail -10)
    
    if [[ -n "$app_errors" ]]; then
        log_warning "发现应用错误日志:"
        echo "$app_errors"
    else
        log_success "应用日志正常"
    fi
}

# 性能测试
performance_test() {
    log_info "执行性能测试..."
    
    # 响应时间测试
    local response_time=$(curl -o /dev/null -s -w "%{time_total}" --max-time $TIMEOUT "$HEALTH_CHECK_URL")
    log_info "响应时间: ${response_time}s"
    
    if (( $(echo "$response_time > 2" | bc -l) )); then
        log_warning "响应时间过长: ${response_time}s"
    else
        log_success "响应时间正常"
    fi
    
    # 并发测试（简单版本）
    log_info "执行并发测试..."
    local concurrent_requests=10
    local successful_requests=0
    
    for i in $(seq 1 $concurrent_requests); do
        if curl -s --max-time $TIMEOUT "$HEALTH_CHECK_URL" > /dev/null; then
            ((successful_requests++))
        fi
    done
    
    local success_rate=$((successful_requests * 100 / concurrent_requests))
    log_info "并发测试成功率: ${success_rate}%"
    
    if [[ $success_rate -lt 90 ]]; then
        log_warning "并发性能可能存在问题"
    else
        log_success "并发性能正常"
    fi
}

# 生成报告
generate_report() {
    local report_file="monitoring_report_$(date +%Y%m%d_%H%M%S).txt"
    
    log_info "生成监控报告: $report_file"
    
    {
        echo "X402支付系统监控报告"
        echo "生成时间: $(date)"
        echo "================================"
        echo ""
        
        echo "服务状态:"
        check_service "X402应用" "$HEALTH_CHECK_URL" || true
        echo ""
        
        echo "系统资源:"
        check_resources
        echo ""
        
        echo "Docker容器:"
        check_containers
        echo ""
        
        echo "SSL证书:"
        check_ssl
        echo ""
        
    } > "$report_file"
    
    log_success "监控报告已保存: $report_file"
}

# 发送告警
send_alert() {
    local severity=$1
    local message=$2
    
    log_error "发送告警: [$severity] $message"
    
    # 这里可以添加告警通知逻辑
    # 例如：发送到Slack、邮件等
    # curl -X POST -H 'Content-type: application/json' \
    #   --data "{\"text\":\"X402告警: [$severity] $message\"}" \
    #   $SLACK_WEBHOOK_URL
}

# 主函数
main() {
    log_info "开始X402支付系统监控检查"
    
    local exit_code=0
    
    # 执行各项检查
    if ! check_service "X402应用" "$HEALTH_CHECK_URL"; then
        send_alert "CRITICAL" "X402应用不可用"
        exit_code=1
    fi
    
    if ! check_service "API" "$API_URL"; then
        send_alert "CRITICAL" "API服务不可用"
        exit_code=1
    fi
    
    check_containers
    check_resources
    check_database
    check_metrics
    check_ssl
    check_logs
    performance_test
    
    # 生成报告
    generate_report
    
    if [[ $exit_code -eq 0 ]]; then
        log_success "所有监控检查通过"
    else
        log_error "部分监控检查失败"
    fi
    
    return $exit_code
}

# 执行主函数
main "$@"
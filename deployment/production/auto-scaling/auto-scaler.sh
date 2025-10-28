#!/bin/bash
# 自动扩展控制器脚本
# Auto Scaling Controller Script
# 版本: 1.0

set -euo pipefail

# 配置变量
CONFIG_FILE="/etc/auto-scaler/config.yml"
LOG_FILE="/var/log/auto-scaler.log"
PID_FILE="/var/run/auto-scaler.pid"
METRICS_ENDPOINT="http://monitoring:9090"
SLACK_WEBHOOK="${SLACK_WEBHOOK:-}"
EMAIL_SMTP="${EMAIL_SMTP:-}"

# 日志函数
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

# 错误处理
error_exit() {
    log "ERROR: $1"
    send_notification "error" "Auto Scaler Error" "$1"
    exit 1
}

# 发送通知
send_notification() {
    local severity="$1"
    local title="$2"
    local message="$3"
    
    # Slack通知
    if [[ -n "$SLACK_WEBHOOK" ]]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"🚨 [$severity] $title: $message\"}" \
            "$SLACK_WEBHOOK" || true
    fi
    
    # 邮件通知
    if [[ -n "$EMAIL_SMTP" ]]; then
        echo "$message" | mail -s "[$severity] $title" admin@x402.example.com || true
    fi
}

# 获取服务指标
get_service_metrics() {
    local service_name="$1"
    local metric_name="$2"
    
    curl -s "${METRICS_ENDPOINT}/api/v1/query" \
        --data-urlencode "query=${metric_name}{service=\"${service_name}\"}" \
        | jq -r '.data.result[0].value[1]' 2>/dev/null || echo "0"
}

# 检查服务健康状态
check_service_health() {
    local service_name="$1"
    local health_endpoint="${2:-/health}"
    
    # 检查服务是否响应
    local response
    response=$(curl -s -o /dev/null -w "%{http_code}" "http://${service_name}:${health_endpoint}" 2>/dev/null || echo "000")
    
    if [[ "$response" == "200" ]]; then
        return 0
    else
        return 1
    fi
}

# 扩展服务
scale_service() {
    local service_name="$1"
    local target_replicas="$2"
    local current_replicas
    
    # 获取当前副本数
    current_replicas=$(docker service ls --filter "name=${service_name}" --format "{{.Replicas}}" | cut -d'/' -f1)
    
    log "Scaling ${service_name} from ${current_replicas} to ${target_replicas} replicas"
    
    # 执行扩展
    if docker service scale "${service_name}=${target_replicas}"; then
        log "Successfully scaled ${service_name} to ${target_replicas} replicas"
        send_notification "info" "Service Scaled" "${service_name} scaled to ${target_replicas} replicas"
        return 0
    else
        error_exit "Failed to scale ${service_name} to ${target_replicas} replicas"
    fi
}

# 检查扩展条件
check_scaling_conditions() {
    local service_name="$1"
    local min_replicas="$2"
    local max_replicas="$3"
    local cpu_threshold="$4"
    local memory_threshold="$5"
    
    local current_replicas
    current_replicas=$(docker service ls --filter "name=${service_name}" --format "{{.Replicas}}" | cut -d'/' -f1)
    
    # 获取资源使用率
    local cpu_usage
    local memory_usage
    cpu_usage=$(get_service_metrics "$service_name" "rate(container_cpu_usage_seconds_total[5m]) * 100")
    memory_usage=$(get_service_metrics "$service_name" "container_memory_usage_bytes / container_spec_memory_limit_bytes * 100")
    
    log "Service: $service_name, Replicas: $current_replicas, CPU: ${cpu_usage}%, Memory: ${memory_usage}%"
    
    # 扩展决策
    local should_scale=false
    local scale_direction=""
    
    # 检查是否需要扩展
    if (( $(echo "${cpu_usage} > ${cpu_threshold}" | bc -l) )) || \
       (( $(echo "${memory_usage} > ${memory_threshold}" | bc -l) )); then
        # 高负载 - 向上扩展
        if [[ "$current_replicas" -lt "$max_replicas" ]]; then
            should_scale=true
            scale_direction="up"
            log "High resource usage detected for $service_name"
        fi
    elif (( $(echo "${cpu_usage} < 30" | bc -l) )) && \
         (( $(echo "${memory_usage} < 50" | bc -l) )); then
        # 低负载 - 向下扩展
        if [[ "$current_replicas" -gt "$min_replicas" ]]; then
            should_scale=true
            scale_direction="down"
            log "Low resource usage detected for $service_name"
        fi
    fi
    
    # 执行扩展
    if [[ "$should_scale" == "true" ]]; then
        local new_replicas
        if [[ "$scale_direction" == "up" ]]; then
            # 向上扩展：增加50%或至少1个副本
            new_replicas=$(( current_replicas + (current_replicas / 2) ))
            [[ "$new_replicas" -lt $((current_replicas + 1)) ]] && new_replicas=$((current_replicas + 1))
            [[ "$new_replicas" -gt "$max_replicas" ]] && new_replicas="$max_replicas"
        else
            # 向下扩展：减少25%或至少1个副本
            new_replicas=$(( current_replicas - (current_replicas / 4) ))
            [[ "$new_replicas" -lt $((current_replicas - 1)) ]] && new_replicas=$((current_replicas - 1))
            [[ "$new_replicas" -lt "$min_replicas" ]] && new_replicas="$min_replicas"
        fi
        
        if [[ "$new_replicas" -ne "$current_replicas" ]]; then
            scale_service "$service_name" "$new_replicas"
        fi
    fi
}

# 主循环
main_loop() {
    log "Starting auto scaler main loop"
    
    # 服务配置
    declare -A services=(
        ["x402-frontend"]="2:10:70:80"
        ["x402-api"]="3:20:60:75"
        ["x402-payment"]="2:15:50:70"
    )
    
    while true; do
        for service_config in "${services[@]}"; do
            IFS=':' read -r service_name min_replicas max_replicas cpu_threshold memory_threshold <<< "$service_config"
            
            # 检查服务健康状态
            if check_service_health "$service_name"; then
                # 检查扩展条件
                check_scaling_conditions "$service_name" "$min_replicas" "$max_replicas" "$cpu_threshold" "$memory_threshold"
            else
                log "Service $service_name is unhealthy, skipping scaling check"
            fi
        done
        
        # 等待下次检查（默认5分钟）
        sleep 300
    done
}

# 启动函数
start() {
    if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
        log "Auto scaler is already running"
        return 0
    fi
    
    log "Starting auto scaler..."
    
    # 创建必要目录
    mkdir -p "$(dirname "$LOG_FILE")"
    mkdir -p "$(dirname "$CONFIG_FILE")"
    
    # 启动主循环
    nohup bash -c 'main_loop' >> "$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
    
    log "Auto scaler started with PID $(cat "$PID_FILE")"
}

# 停止函数
stop() {
    if [[ -f "$PID_FILE" ]]; then
        local pid
        pid=$(cat "$PID_FILE")
        if kill -0 "$pid" 2>/dev/null; then
            log "Stopping auto scaler (PID: $pid)..."
            kill "$pid"
            
            # 等待进程结束
            local count=0
            while kill -0 "$pid" 2>/dev/null && [[ $count -lt 30 ]]; do
                sleep 1
                ((count++))
            done
            
            # 强制杀死
            if kill -0 "$pid" 2>/dev/null; then
                log "Force killing auto scaler"
                kill -9 "$pid"
            fi
            
            rm -f "$PID_FILE"
            log "Auto scaler stopped"
        else
            log "Auto scaler process not found"
            rm -f "$PID_FILE"
        fi
    else
        log "Auto scaler is not running"
    fi
}

# 重启函数
restart() {
    log "Restarting auto scaler..."
    stop
    sleep 5
    start
}

# 状态检查
status() {
    if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
        log "Auto scaler is running (PID: $(cat "$PID_FILE"))"
        return 0
    else
        log "Auto scaler is not running"
        return 1
    fi
}

# 性能测试
performance_test() {
    log "Running performance test..."
    
    # 生成负载测试
    local test_duration=300  # 5分钟
    local concurrent_users=50
    
    # 使用ab进行简单的负载测试
    if command -v ab >/dev/null 2>&1; then
        ab -n $((concurrent_users * 10)) -c $concurrent_users -t $((test_duration / 60)) \
           "http://x402.example.com/" >> "$LOG_FILE" 2>&1 || true
    fi
    
    log "Performance test completed"
}

# 清理函数
cleanup() {
    log "Cleaning up old logs..."
    find "$(dirname "$LOG_FILE")" -name "*.log" -mtime +7 -delete || true
    
    # 清理过期的会话数据
    log "Cleaning up expired sessions..."
    # 这里可以添加清理过期会话的逻辑
}

# 信号处理
trap 'log "Received SIGTERM, shutting down..."; stop; exit 0' TERM
trap 'log "Received SIGINT, shutting down..."; stop; exit 0' INT

# 主函数
main() {
    case "${1:-start}" in
        start)
            start
            ;;
        stop)
            stop
            ;;
        restart)
            restart
            ;;
        status)
            status
            ;;
        test)
            performance_test
            ;;
        cleanup)
            cleanup
            ;;
        *)
            echo "Usage: $0 {start|stop|restart|status|test|cleanup}"
            exit 1
            ;;
    esac
}

# 启动主函数
main "$@"

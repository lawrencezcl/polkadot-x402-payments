#!/bin/bash

# X402支付系统健康检查配置文件
# 包含所有服务的检查配置和阈值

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

# ====================
# 服务配置
# ====================

# HTTP服务配置
declare -A HTTP_SERVICES=(
    ["x402-frontend"]="http://localhost/health"
    ["x402-api"]="http://localhost:3000/health"
    ["bridge-service"]="http://localhost:3001/health"
    ["traefik"]="http://localhost:8080/ping"
    ["nginx"]="http://localhost/health"
    ["prometheus"]="http://localhost:9090/-/healthy"
    ["grafana"]="http://localhost:3000/api/health"
    ["loki"]="http://localhost:3100/ready"
    ["alertmanager"]="http://localhost:9093/-/healthy"
    ["node-exporter"]="http://localhost:9100/metrics"
    ["cadvisor"]="http://localhost:8080/healthz"
)

# TCP服务配置
declare -A TCP_SERVICES=(
    ["postgres"]="localhost:5432"
    ["redis"]="localhost:6379"
)

# ====================
# 检查阈值配置
# ====================

# 响应时间阈值（秒）
HTTP_TIMEOUT=30
MAX_RESPONSE_TIME=5

# CPU使用率阈值（%）
CPU_WARNING_THRESHOLD=80
CPU_CRITICAL_THRESHOLD=90

# 内存使用率阈值（%）
MEMORY_WARNING_THRESHOLD=85
MEMORY_CRITICAL_THRESHOLD=95

# 磁盘使用率阈值（%）
DISK_WARNING_THRESHOLD=80
DISK_CRITICAL_THRESHOLD=95

# 网络延迟阈值（秒）
NETWORK_LATENCY_WARNING=1
NETWORK_LATENCY_CRITICAL=3

# 错误率阈值（%）
ERROR_RATE_WARNING=5
ERROR_RATE_CRITICAL=10

# ====================
# 检查间隔配置
# ====================

# 健康检查间隔（秒）
HEALTH_CHECK_INTERVAL=60

# 详细检查间隔（秒）
DETAILED_CHECK_INTERVAL=300

# 系统资源检查间隔（秒）
SYSTEM_CHECK_INTERVAL=120

# ====================
# 重试配置
# ====================

# 重试次数
RETRY_COUNT=3

# 重试间隔（秒）
RETRY_INTERVAL=10

# ====================
# 告警配置
# ====================

# 告警冷却时间（秒）
ALERT_COOLDOWN=300

# 最大告警次数
MAX_ALERT_COUNT=3

# ====================
# 通知配置
# ====================

# Slack通知
SLACK_ENABLED=false
SLACK_WEBHOOK_URL=""
SLACK_CHANNEL="#alerts"

# 邮件通知
EMAIL_ENABLED=false
EMAIL_SMTP_SERVER=""
EMAIL_SMTP_PORT=587
EMAIL_USERNAME=""
EMAIL_PASSWORD=""
EMAIL_FROM=""
EMAIL_TO=""

# 钉钉通知
DINGTALK_ENABLED=false
DINGTALK_WEBHOOK_URL=""

# ====================
# 日志配置
# ====================

# 日志级别
LOG_LEVEL="INFO"  # DEBUG, INFO, WARNING, ERROR

# 日志文件
LOG_FILE="/var/log/health-check.log"

# 日志轮转配置
LOG_MAX_SIZE="100M"
LOG_MAX_FILES=10

# ====================
# 报告配置
# ====================

# 生成报告
GENERATE_REPORTS=true

# 报告目录
REPORT_DIR="/var/log/health-reports"

# 报告保留天数
REPORT_RETENTION_DAYS=30

# ====================
# 功能开关
# ====================

# 启用系统资源检查
ENABLE_SYSTEM_CHECKS=true

# 启用网络连接检查
ENABLE_NETWORK_CHECKS=true

# 启用SSL证书检查
ENABLE_SSL_CHECKS=true

# 启用日志错误检查
ENABLE_LOG_CHECKS=true

# 启用备份状态检查
ENABLE_BACKUP_CHECKS=true

# 启用容器状态检查
ENABLE_CONTAINER_CHECKS=true

# ====================
# 数据库配置
# ====================

# 数据库连接配置
DB_HOST="postgres"
DB_PORT="5432"
DB_NAME="${POSTGRES_DB:-x402_production}"
DB_USER="${POSTGRES_USER:-x402_user}"
DB_PASSWORD="${POSTGRES_PASSWORD:-}"

# 连接超时（秒）
DB_CONNECTION_TIMEOUT=30

# ====================
# Redis配置
# ====================

# Redis连接配置
REDIS_HOST="redis"
REDIS_PORT="6379"
REDIS_PASSWORD="${REDIS_PASSWORD:-}"

# 连接超时（秒）
REDIS_CONNECTION_TIMEOUT=10

# ====================
# 监控配置
# ====================

# 监控端点
MONITORING_ENDPOINTS=(
    "http://prometheus:9090/api/v1/query?query=up"
    "http://grafana:3000/api/health"
    "http://loki:3100/ready"
    "http://alertmanager:9093/-/healthy"
)

# 监控阈值
MONITORING_RESPONSE_TIME_THRESHOLD=10
MONITORING_ERROR_RATE_THRESHOLD=5

# ====================
# 安全配置
# ====================

# IP白名单
IP_WHITELIST=(
    "127.0.0.1"
    "172.20.0.0/16"
    "172.21.0.0/16"
    "172.24.0.0/16"
)

# 访问控制
ENABLE_ACCESS_CONTROL=true
REQUIRE_AUTHENTICATION=false

# ====================
# 性能配置
# ====================

# 并发检查数量
MAX_CONCURRENT_CHECKS=10

# 检查超时
CHECK_TIMEOUT=30

# 缓存配置
ENABLE_CACHE=true
CACHE_TTL=300

# ====================
# 调试配置
# ====================

# 调试模式
DEBUG_MODE=false

# 详细输出
VERBOSE=false

# 跟踪模式
TRACE=false

# ====================
# 函数定义
# ====================

# 加载环境变量
load_environment() {
    # 加载环境文件
    if [[ -f ".env.production" ]]; then
        source .env.production
    fi
    
    if [[ -f ".env.secrets" ]]; then
        source .env.secrets
    fi
    
    # 导出所有变量
    export HTTP_TIMEOUT
    export MAX_RESPONSE_TIME
    export CPU_WARNING_THRESHOLD
    export CPU_CRITICAL_THRESHOLD
    export MEMORY_WARNING_THRESHOLD
    export MEMORY_CRITICAL_THRESHOLD
    export DISK_WARNING_THRESHOLD
    export DISK_CRITICAL_THRESHOLD
    export NETWORK_LATENCY_WARNING
    export NETWORK_LATENCY_CRITICAL
    export ERROR_RATE_WARNING
    export ERROR_RATE_CRITICAL
    export HEALTH_CHECK_INTERVAL
    export DETAILED_CHECK_INTERVAL
    export SYSTEM_CHECK_INTERVAL
    export RETRY_COUNT
    export RETRY_INTERVAL
    export ALERT_COOLDOWN
    export MAX_ALERT_COUNT
    export SLACK_ENABLED
    export SLACK_WEBHOOK_URL
    export SLACK_CHANNEL
    export EMAIL_ENABLED
    export EMAIL_SMTP_SERVER
    export EMAIL_SMTP_PORT
    export EMAIL_USERNAME
    export EMAIL_PASSWORD
    export EMAIL_FROM
    export EMAIL_TO
    export DINGTALK_ENABLED
    export DINGTALK_WEBHOOK_URL
    export LOG_LEVEL
    export LOG_FILE
    export LOG_MAX_SIZE
    export LOG_MAX_FILES
    export GENERATE_REPORTS
    export REPORT_DIR
    export REPORT_RETENTION_DAYS
    export ENABLE_SYSTEM_CHECKS
    export ENABLE_NETWORK_CHECKS
    export ENABLE_SSL_CHECKS
    export ENABLE_LOG_CHECKS
    export ENABLE_BACKUP_CHECKS
    export ENABLE_CONTAINER_CHECKS
    export DB_HOST
    export DB_PORT
    export DB_NAME
    export DB_USER
    export DB_PASSWORD
    export DB_CONNECTION_TIMEOUT
    export REDIS_HOST
    export REDIS_PORT
    export REDIS_PASSWORD
    export REDIS_CONNECTION_TIMEOUT
    export MONITORING_ENDPOINTS
    export MONITORING_RESPONSE_TIME_THRESHOLD
    export MONITORING_ERROR_RATE_THRESHOLD
    export IP_WHITELIST
    export ENABLE_ACCESS_CONTROL
    export REQUIRE_AUTHENTICATION
    export MAX_CONCURRENT_CHECKS
    export CHECK_TIMEOUT
    export ENABLE_CACHE
    export CACHE_TTL
    export DEBUG_MODE
    export VERBOSE
    export TRACE
}

# 验证配置
validate_config() {
    local errors=0
    
    # 检查必要的变量
    if [[ -z "$DB_PASSWORD" ]]; then
        log_error "数据库密码未设置"
        errors=$((errors + 1))
    fi
    
    if [[ -z "$REDIS_PASSWORD" ]]; then
        log_warning "Redis密码未设置"
    fi
    
    # 检查阈值配置
    if [[ $CPU_WARNING_THRESHOLD -ge $CPU_CRITICAL_THRESHOLD ]]; then
        log_error "CPU警告阈值不能大于或等于严重阈值"
        errors=$((errors + 1))
    fi
    
    if [[ $MEMORY_WARNING_THRESHOLD -ge $MEMORY_CRITICAL_THRESHOLD ]]; then
        log_error "内存警告阈值不能大于或等于严重阈值"
        errors=$((errors + 1))
    fi
    
    if [[ $DISK_WARNING_THRESHOLD -ge $DISK_CRITICAL_THRESHOLD ]]; then
        log_error "磁盘警告阈值不能大于或等于严重阈值"
        errors=$((errors + 1))
    fi
    
    # 检查通知配置
    if [[ "$SLACK_ENABLED" == "true" && -z "$SLACK_WEBHOOK_URL" ]]; then
        log_error "Slack通知已启用但未配置Webhook URL"
        errors=$((errors + 1))
    fi
    
    if [[ "$EMAIL_ENABLED" == "true" && -z "$EMAIL_SMTP_SERVER" ]]; then
        log_error "邮件通知已启用但未配置SMTP服务器"
        errors=$((errors + 1))
    fi
    
    if [[ $errors -gt 0 ]]; then
        log_error "配置验证失败，发现 $errors 个错误"
        return 1
    else
        log_success "配置验证通过"
        return 0
    fi
}

# 打印配置
print_config() {
    if [[ "$VERBOSE" == "true" ]]; then
        echo "=== 健康检查配置 ==="
        echo "HTTP超时: ${HTTP_TIMEOUT}s"
        echo "最大响应时间: ${MAX_RESPONSE_TIME}s"
        echo "CPU警告阈值: ${CPU_WARNING_THRESHOLD}%"
        echo "CPU严重阈值: ${CPU_CRITICAL_THRESHOLD}%"
        echo "内存警告阈值: ${MEMORY_WARNING_THRESHOLD}%"
        echo "内存严重阈值: ${MEMORY_CRITICAL_THRESHOLD}%"
        echo "磁盘警告阈值: ${DISK_WARNING_THRESHOLD}%"
        echo "磁盘严重阈值: ${DISK_CRITICAL_THRESHOLD}%"
        echo "检查间隔: ${HEALTH_CHECK_INTERVAL}s"
        echo "重试次数: ${RETRY_COUNT}"
        echo "Slack通知: ${SLACK_ENABLED}"
        echo "邮件通知: ${EMAIL_ENABLED}"
        echo "调试模式: ${DEBUG_MODE}"
        echo "==================="
    fi
}

# 初始化配置
init_config() {
    # 创建必要的目录
    mkdir -p "$REPORT_DIR"
    mkdir -p "$(dirname "$LOG_FILE")"
    
    # 设置日志轮转
    if command -v logrotate &> /dev/null; then
        cat > /etc/logrotate.d/health-check << EOF
$LOG_FILE {
    size $LOG_MAX_SIZE
    rotate $LOG_MAX_FILES
    compress
    delaycompress
    missingok
    notifempty
    create 644 root root
}
EOF
    fi
    
    # 加载环境变量
    load_environment
    
    # 验证配置
    validate_config
    
    # 打印配置（如果启用详细模式）
    print_config
}

# 主函数
main() {
    init_config
}

# 如果直接执行此脚本
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi

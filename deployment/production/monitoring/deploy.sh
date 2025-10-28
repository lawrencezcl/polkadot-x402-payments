#!/bin/bash

# X402监控系统部署脚本
# 自动化部署Prometheus/Grafana监控堆栈

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置变量
MONITORING_DIR="/opt/x402/monitoring"
COMPOSE_FILE="docker-compose.monitoring.yml"
ENV_FILE=".env"
BACKUP_DIR="/opt/x402/backups/monitoring"

# 打印函数
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    print_info "检查系统依赖..."
    
    # 检查Docker
    if ! command -v docker &> /dev/null; then
        print_error "Docker未安装，请先安装Docker"
        exit 1
    fi
    
    # 检查Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose未安装，请先安装Docker Compose"
        exit 1
    fi
    
    # 检查curl
    if ! command -v curl &> /dev/null; then
        print_error "curl未安装，请先安装curl"
        exit 1
    fi
    
    # 检查bc
    if ! command -v bc &> /dev/null; then
        print_warning "bc未安装，某些检查可能失败"
    fi
    
    print_success "依赖检查完成"
}

# 创建目录
create_directories() {
    print_info "创建监控目录..."
    
    sudo mkdir -p "$MONITORING_DIR"
    sudo mkdir -p "$BACKUP_DIR"
    sudo mkdir -p "$MONITORING_DIR"/{prometheus,grafana,loki,alertmanager,logs}
    
    # 设置权限
    sudo chown -R $(id -u):$(id -g) "$MONITORING_DIR"
    sudo chmod -R 755 "$MONITORING_DIR"
    
    print_success "目录创建完成"
}

# 复制配置文件
copy_configs() {
    print_info "复制配置文件..."
    
    # 复制监控配置
    if [ -d "deployment/production/monitoring" ]; then
        cp -r deployment/production/monitoring/* "$MONITORING_DIR/"
        print_success "配置文件复制完成"
    else
        print_error "监控配置目录不存在"
        exit 1
    fi
}

# 创建环境变量文件
create_env_file() {
    print_info "创建环境变量文件..."
    
    cat > "$MONITORING_DIR/$ENV_FILE" << EOF
# X402监控系统环境变量

# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_NAME=x402_production
DB_USER=x402_user
DB_PASSWORD=your-db-password

# 邮件配置
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=alerts@x402.local
SMTP_PASSWORD=your-email-password

# Slack配置
SLACK_WEBHOOK=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK

# 钉钉配置
DINGTALK_WEBHOOK=http://dingtalk-webhook:8080/alert

# Grafana配置
GRAFANA_ADMIN_PASSWORD=admin123!@#

# 时区配置
TZ=Asia/Shanghai
EOF
    
    print_success "环境变量文件创建完成"
    print_warning "请编辑 $MONITORING_DIR/$ENV_FILE 文件，设置正确的配置值"
}

# 启动服务
start_services() {
    print_info "启动监控服务..."
    
    cd "$MONITORING_DIR"
    
    # 拉取最新镜像
    print_info "拉取Docker镜像..."
    docker-compose -f "$COMPOSE_FILE" pull
    
    # 启动服务
    print_info "启动监控服务..."
    docker-compose -f "$COMPOSE_FILE" up -d
    
    print_success "监控服务启动完成"
}

# 等待服务就绪
wait_for_services() {
    print_info "等待服务就绪..."
    
    local max_attempts=60
    local attempt=1
    
    # 等待Prometheus
    print_info "等待Prometheus就绪..."
    while [ $attempt -le $max_attempts ]; do
        if curl -s "http://localhost:9090/-/healthy" > /dev/null 2>&1; then
            print_success "Prometheus就绪"
            break
        fi
        echo -n "."
        sleep 2
        ((attempt++))
    done
    
    if [ $attempt -gt $max_attempts ]; then
        print_error "Prometheus启动超时"
        return 1
    fi
    
    # 等待Grafana
    attempt=1
    print_info "等待Grafana就绪..."
    while [ $attempt -le $max_attempts ]; do
        if curl -s "http://localhost:3000/api/health" > /dev/null 2>&1; then
            print_success "Grafana就绪"
            break
        fi
        echo -n "."
        sleep 2
        ((attempt++))
    done
    
    if [ $attempt -gt $max_attempts ]; then
        print_error "Grafana启动超时"
        return 1
    fi
    
    # 等待Loki
    attempt=1
    print_info "等待Loki就绪..."
    while [ $attempt -le $max_attempts ]; do
        if curl -s "http://localhost:3100/ready" > /dev/null 2>&1; then
            print_success "Loki就绪"
            break
        fi
        echo -n "."
        sleep 2
        ((attempt++))
    done
    
    if [ $attempt -gt $max_attempts ]; then
        print_error "Loki启动超时"
        return 1
    fi
    
    # 等待Alertmanager
    attempt=1
    print_info "等待Alertmanager就绪..."
    while [ $attempt -le $max_attempts ]; do
        if curl -s "http://localhost:9093/-/healthy" > /dev/null 2>&1; then
            print_success "Alertmanager就绪"
            break
        fi
        echo -n "."
        sleep 2
        ((attempt++))
    done
    
    if [ $attempt -gt $max_attempts ]; then
        print_error "Alertmanager启动超时"
        return 1
    fi
    
    print_success "所有服务就绪"
}

# 配置Grafana
configure_grafana() {
    print_info "配置Grafana..."
    
    # 等待Grafana完全启动
    sleep 10
    
    # 添加数据源
    print_info "添加Prometheus数据源..."
    curl -X POST \
        -H "Content-Type: application/json" \
        -d '{"name":"Prometheus","type":"prometheus","url":"http://prometheus:9090","access":"proxy","isDefault":true}' \
        "http://admin:admin123!@#@localhost:3000/api/datasources" || true
    
    print_info "添加Loki数据源..."
    curl -X POST \
        -H "Content-Type: application/json" \
        -d '{"name":"Loki","type":"loki","url":"http://loki:3100","access":"proxy"}' \
        "http://admin:admin123!@#@localhost:3000/api/datasources" || true
    
    print_success "Grafana配置完成"
}

# 运行健康检查
run_health_check() {
    print_info "运行健康检查..."
    
    if [ -f "$MONITORING_DIR/health-check.sh" ]; then
        chmod +x "$MONITORING_DIR/health-check.sh"
        "$MONITORING_DIR/health-check.sh"
    else
        print_warning "健康检查脚本不存在"
    fi
}

# 显示访问信息
show_access_info() {
    echo
    echo "========================================"
    print_success "X402监控系统部署完成！"
    echo "========================================"
    echo
    echo "访问地址:"
    echo "  Grafana:     http://localhost:3000"
    echo "  Prometheus:  http://localhost:9090"
    echo "  Alertmanager: http://localhost:9093"
    echo "  Loki:        http://localhost:3100"
    echo "  Jaeger:      http://localhost:16686"
    echo
    echo "默认凭据:"
    echo "  用户名: admin"
    echo "  密码: admin123!@#"
    echo
    echo "重要文件:"
    echo "  配置目录: $MONITORING_DIR"
    echo "  日志目录: $MONITORING_DIR/logs"
    echo "  备份目录: $BACKUP_DIR"
    echo
    echo "常用命令:"
    echo "  查看服务状态: cd $MONITORING_DIR && docker-compose -f $COMPOSE_FILE ps"
    echo "  查看服务日志: cd $MONITORING_DIR && docker-compose -f $COMPOSE_FILE logs -f"
    echo "  重启服务: cd $MONITORING_DIR && docker-compose -f $COMPOSE_FILE restart"
    echo "  停止服务: cd $MONITORING_DIR && docker-compose -f $COMPOSE_FILE down"
    echo "  健康检查: $MONITORING_DIR/health-check.sh"
    echo
}

# 清理函数
cleanup() {
    print_info "清理临时文件..."
    # 可以在这里添加清理逻辑
}

# 主函数
main() {
    echo "========================================"
    echo "X402监控系统自动部署脚本"
    echo "========================================"
    echo
    
    # 设置陷阱
    trap cleanup EXIT
    
    # 执行部署步骤
    check_dependencies
    create_directories
    copy_configs
    create_env_file
    start_services
    wait_for_services
    configure_grafana
    run_health_check
    show_access_info
    
    print_success "部署完成！"
}

# 脚本参数处理
case "${1:-}" in
    "check")
        check_dependencies
        ;;
    "start")
        start_services
        ;;
    "stop")
        cd "$MONITORING_DIR" && docker-compose -f "$COMPOSE_FILE" down
        ;;
    "restart")
        cd "$MONITORING_DIR" && docker-compose -f "$COMPOSE_FILE" restart
        ;;
    "logs")
        cd "$MONITORING_DIR" && docker-compose -f "$COMPOSE_FILE" logs -f
        ;;
    "status")
        cd "$MONITORING_DIR" && docker-compose -f "$COMPOSE_FILE" ps
        ;;
    "health")
        if [ -f "$MONITORING_DIR/health-check.sh" ]; then
            "$MONITORING_DIR/health-check.sh"
        else
            print_error "健康检查脚本不存在"
        fi
        ;;
    "backup")
        print_info "备份监控数据..."
        mkdir -p "$BACKUP_DIR"
        timestamp=$(date +%Y%m%d_%H%M%S)
        cd "$MONITORING_DIR"
        docker-compose -f "$COMPOSE_FILE" exec -T prometheus tar czf - /prometheus > "$BACKUP_DIR/prometheus_$timestamp.tar.gz"
        docker-compose -f "$COMPOSE_FILE" exec -T grafana tar czf - /var/lib/grafana > "$BACKUP_DIR/grafana_$timestamp.tar.gz"
        docker-compose -f "$COMPOSE_FILE" exec -T loki tar czf - /loki > "$BACKUP_DIR/loki_$timestamp.tar.gz"
        print_success "备份完成: $BACKUP_DIR"
        ;;
    "help"|"-h"|"--help")
        echo "用法: $0 [命令]"
        echo
        echo "命令:"
        echo "  (无参数)  执行完整部署"
        echo "  check     检查依赖"
        echo "  start     启动服务"
        echo "  stop      停止服务"
        echo "  restart   重启服务"
        echo "  logs      查看日志"
        echo "  status    查看状态"
        echo "  health    健康检查"
        echo "  backup    备份数据"
        echo "  help      显示帮助"
        ;;
    *)
        main
        ;;
esac
#!/bin/bash

# X402测试工具部署脚本
# 用于快速部署和启动所有测试工具

set -e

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

# 检查Docker和Docker Compose
check_dependencies() {
    log_info "检查依赖项..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker未安装，请先安装Docker"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose未安装，请先安装Docker Compose"
        exit 1
    fi
    
    log_success "依赖项检查通过"
}

# 创建必要的目录
create_directories() {
    log_info "创建必要的目录..."
    
    mkdir -p logs
    mkdir -p results
    mkdir -p ssl
    mkdir -p grafana-dashboards
    mkdir -p grafana-datasources
    mkdir -p prometheus
    
    log_success "目录创建完成"
}

# 生成SSL证书（开发环境）
generate_ssl_certs() {
    log_info "生成SSL证书..."
    
    if [ ! -f ssl/server.crt ]; then
        openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
            -keyout ssl/server.key \
            -out ssl/server.crt \
            -subj "/C=CN/ST=Beijing/L=Beijing/O=X402/OU=Testing/CN=localhost"
        
        log_success "SSL证书生成完成"
    else
        log_info "SSL证书已存在，跳过生成"
    fi
}

# 构建Docker镜像
build_images() {
    log_info "构建Docker镜像..."
    
    # 构建各个服务的镜像
    services=(
        "local-dev-server"
        "blockchain-simulator"
        "performance-tools"
        "debugging-tools"
        "automated-testing"
        "api-testing"
    )
    
    for service in "${services[@]}"; do
        log_info "构建 $service 镜像..."
        docker build -t x402-$service:latest ../$service/
    done
    
    log_success "所有镜像构建完成"
}

# 启动服务
start_services() {
    local profile=$1
    
    log_info "启动服务 (profile: $profile)..."
    
    if [ -z "$profile" ]; then
        docker-compose -f docker-compose.yml up -d
    else
        docker-compose -f docker-compose.yml --profile $profile up -d
    fi
    
    log_success "服务启动完成"
}

# 停止服务
stop_services() {
    log_info "停止所有服务..."
    docker-compose -f docker-compose.yml down
    log_success "服务已停止"
}

# 重启服务
restart_services() {
    local profile=$1
    
    log_info "重启服务..."
    stop_services
    sleep 5
    start_services $profile
}

# 查看服务状态
show_status() {
    log_info "服务状态:"
    docker-compose -f docker-compose.yml ps
    
    echo ""
    log_info "服务URL:"
    echo "  本地开发服务器: http://localhost:3001"
    echo "  区块链模拟器: http://localhost:3002"
    echo "  Grafana监控: http://localhost:3000"
    echo "  Prometheus监控: http://localhost:9090"
    echo "  API测试: http://localhost:8080"
}

# 查看日志
show_logs() {
    local service=$1
    
    if [ -z "$service" ]; then
        log_info "显示所有服务日志..."
        docker-compose -f docker-compose.yml logs -f
    else
        log_info "显示 $service 服务日志..."
        docker-compose -f docker-compose.yml logs -f $service
    fi
}

# 运行测试
run_tests() {
    log_info "运行自动化测试..."
    
    # 启动测试环境
    docker-compose -f docker-compose.yml --profile testing up -d
    
    # 等待服务启动
    sleep 10
    
    # 运行测试
    docker-compose -f docker-compose.yml exec x402-automated-tests npm run test:ci
    
    log_success "测试完成"
}

# 性能测试
run_performance_tests() {
    log_info "运行性能测试..."
    
    # 启动性能测试环境
    docker-compose -f docker-compose.yml --profile performance up -d
    
    # 等待服务启动
    sleep 10
    
    # 运行性能测试
    docker-compose -f docker-compose.yml exec x402-performance-tools node performance-tester.js
    
    log_success "性能测试完成"
}

# 清理资源
cleanup() {
    log_warning "清理Docker资源..."
    
    # 停止所有服务
    docker-compose -f docker-compose.yml down --volumes --remove-orphans
    
    # 清理未使用的镜像
    docker image prune -f
    
    # 清理未使用的卷
    docker volume prune -f
    
    log_success "清理完成"
}

# 显示帮助信息
show_help() {
    echo "X402测试工具部署脚本"
    echo ""
    echo "用法: $0 [命令] [选项]"
    echo ""
    echo "命令:"
    echo "  install     安装和构建所有组件"
    echo "  start       启动所有服务"
    echo "  stop        停止所有服务"
    echo "  restart     重启所有服务"
    echo "  status      显示服务状态"
    echo "  logs        显示服务日志"
    echo "  test        运行自动化测试"
    echo "  performance 运行性能测试"
    echo "  cleanup     清理Docker资源"
    echo "  help        显示此帮助信息"
    echo ""
    echo "选项:"
    echo "  --profile <name>    指定Docker Compose profile"
    echo "  --service <name>    指定特定服务"
    echo ""
    echo "示例:"
    echo "  $0 install"
    echo "  $0 start --profile testing"
    echo "  $0 logs --service x402-dev-server"
    echo "  $0 performance"
}

# 主函数
main() {
    local command=$1
    shift || true
    
    # 解析选项
    local profile=""
    local service=""
    
    while [[ $# -gt 0 ]]; do
        case $1 in
            --profile)
                profile="$2"
                shift 2
                ;;
            --service)
                service="$2"
                shift 2
                ;;
            *)
                log_error "未知选项: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    case $command in
        install)
            check_dependencies
            create_directories
            generate_ssl_certs
            build_images
            log_success "安装完成！"
            ;;
        start)
            start_services $profile
            sleep 5
            show_status
            ;;
        stop)
            stop_services
            ;;
        restart)
            restart_services $profile
            sleep 5
            show_status
            ;;
        status)
            show_status
            ;;
        logs)
            show_logs $service
            ;;
        test)
            run_tests
            ;;
        performance)
            run_performance_tests
            ;;
        cleanup)
            cleanup
            ;;
        help|--help|-h)
            show_help
            ;;
        "")
            log_error "请指定命令"
            show_help
            exit 1
            ;;
        *)
            log_error "未知命令: $command"
            show_help
            exit 1
            ;;
    esac
}

# 执行主函数
main "$@"
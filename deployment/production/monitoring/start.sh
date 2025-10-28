#!/bin/bash

# X402监控系统快速启动脚本
# 一键启动完整的监控系统

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

# 显示横幅
show_banner() {
    echo "========================================"
    echo "   X402支付系统监控系统"
    echo "   Prometheus + Grafana + Loki"
    echo "========================================"
    echo
}

# 检查Docker
check_docker() {
    print_info "检查Docker环境..."
    
    if ! command -v docker &> /dev/null; then
        print_error "Docker未安装，请先安装Docker"
        exit 1
    fi
    
    if ! docker info &> /dev/null; then
        print_error "Docker未运行，请启动Docker服务"
        exit 1
    fi
    
    print_success "Docker环境正常"
}

# 快速启动
quick_start() {
    print_info "开始快速启动监控系统..."
    
    # 进入监控目录
    cd deployment/production/monitoring
    
    # 启动服务
    print_info "启动监控服务..."
    docker-compose -f docker-compose.monitoring.yml up -d
    
    # 等待服务就绪
    print_info "等待服务就绪..."
    sleep 30
    
    # 检查服务状态
    print_info "检查服务状态..."
    if docker ps --filter "name=x402-prometheus" --filter "status=running" | grep -q "x402-prometheus"; then
        print_success "Prometheus启动成功"
    else
        print_error "Prometheus启动失败"
        return 1
    fi
    
    if docker ps --filter "name=x402-grafana" --filter "status=running" | grep -q "x402-grafana"; then
        print_success "Grafana启动成功"
    else
        print_error "Grafana启动失败"
        return 1
    fi
    
    print_success "监控系统启动完成！"
}

# 显示访问信息
show_access_info() {
    echo
    echo "========================================"
    print_success "监控系统已启动！"
    echo "========================================"
    echo
    echo "🌐 访问地址:"
    echo "  • Grafana仪表板:     http://localhost:3000"
    echo "  • Prometheus监控:    http://localhost:9090"
    echo "  • Alertmanager告警:  http://localhost:9093"
    echo "  • Loki日志聚合:      http://localhost:3100"
    echo "  • Jaeger分布式追踪:  http://localhost:16686"
    echo
    echo "🔑 默认凭据:"
    echo "  用户名: admin"
    echo "  密码: admin123!@#"
    echo
    echo "📊 监控指标:"
    echo "  • 系统资源 (CPU/内存/磁盘)"
    echo "  • 应用性能 (HTTP请求/响应时间)"
    echo "  • 支付业务 (成功率/失败率)"
    echo "  • 容器状态 (Docker/K8s)"
    echo "  • 日志聚合 (应用/系统日志)"
    echo
    echo "⚠️  重要提醒:"
    echo "  • 请及时修改默认密码"
    echo "  • 配置邮件/Slack告警通知"
    echo "  • 定期备份监控数据"
    echo
    echo "📖 文档:"
    echo "  • 完整部署文档: deployment/production/monitoring-deployment.md"
    echo "  • 使用说明: deployment/production/monitoring/README.md"
    echo
    echo "🔧 常用命令:"
    echo "  • 查看状态: cd deployment/production/monitoring && make status"
    echo "  • 查看日志: cd deployment/production/monitoring && make logs"
    echo "  • 健康检查: cd deployment/production/monitoring && make health"
    echo "  • 停止服务: cd deployment/production/monitoring && make down"
    echo
}

# 验证服务
verify_services() {
    print_info "验证服务状态..."
    
    local max_attempts=10
    local attempt=1
    
    # 验证Prometheus
    while [ $attempt -le $max_attempts ]; do
        if curl -s "http://localhost:9090/api/v1/targets" | grep -q '"status":"success"'; then
            print_success "Prometheus API正常"
            break
        fi
        echo -n "."
        sleep 2
        ((attempt++))
    done
    
    # 验证Grafana
    attempt=1
    while [ $attempt -le $max_attempts ]; do
        if curl -s "http://localhost:3000/api/health" | grep -q '"database":"ok"'; then
            print_success "Grafana API正常"
            break
        fi
        echo -n "."
        sleep 2
        ((attempt++))
    done
    
    # 验证Loki
    attempt=1
    while [ $attempt -le $max_attempts ]; do
        if curl -s "http://localhost:3100/ready" | grep -q "ready"; then
            print_success "Loki服务正常"
            break
        fi
        echo -n "."
        sleep 2
        ((attempt++))
    done
    
    print_success "服务验证完成"
}

# 主函数
main() {
    show_banner
    
    case "${1:-}" in
        "check")
            check_docker
            ;;
        "start")
            check_docker
            quick_start
            verify_services
            show_access_info
            ;;
        "stop")
            print_info "停止监控系统..."
            cd deployment/production/monitoring
            docker-compose -f docker-compose.monitoring.yml down
            print_success "监控系统已停止"
            ;;
        "restart")
            print_info "重启监控系统..."
            cd deployment/production/monitoring
            docker-compose -f docker-compose.monitoring.yml restart
            sleep 10
            verify_services
            print_success "监控系统已重启"
            ;;
        "status")
            print_info "监控系统状态:"
            cd deployment/production/monitoring
            docker-compose -f docker-compose.monitoring.yml ps
            ;;
        "logs")
            print_info "监控系统日志 (按Ctrl+C退出):"
            cd deployment/production/monitoring
            docker-compose -f docker-compose.monitoring.yml logs -f
            ;;
        "health")
            print_info "运行健康检查..."
            if [ -f "deployment/production/monitoring/health-check.sh" ]; then
                cd deployment/production/monitoring
                ./health-check.sh
            else
                print_error "健康检查脚本不存在"
            fi
            ;;
        "urls")
            show_access_info
            ;;
        "help"|"-h"|"--help")
            echo "用法: $0 [命令]"
            echo
            echo "命令:"
            echo "  (无参数)  快速启动监控系统"
            echo "  check     检查Docker环境"
            echo "  start     启动监控系统"
            echo "  stop      停止监控系统"
            echo "  restart   重启监控系统"
            echo "  status    查看服务状态"
            echo "  logs      查看服务日志"
            echo "  health    运行健康检查"
            echo "  urls      显示访问地址"
            echo "  help      显示帮助信息"
            ;;
        *)
            check_docker
            quick_start
            verify_services
            show_access_info
            ;;
    esac
}

# 执行主函数
main "$@"
#!/bin/bash

# X402 Payment System - 生产环境部署脚本
# Production Deployment Script for X402 Payment System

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

# 检查依赖
check_dependencies() {
    log_info "检查部署依赖..."
    
    local deps=("docker" "docker-compose" "curl" "jq")
    local missing_deps=()
    
    for dep in "${deps[@]}"; do
        if ! command -v "$dep" &> /dev/null; then
            missing_deps+=("$dep")
        fi
    done
    
    if [ ${#missing_deps[@]} -ne 0 ]; then
        log_error "缺少依赖: ${missing_deps[*]}"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 备份当前版本
backup_current_version() {
    log_info "备份当前版本..."
    
    local backup_dir="/var/backups/x402-payment-system/$(date +%Y%m%d_%H%M%S)"
    local current_dir="/var/www/x402-payment-system"
    
    if [ -d "$current_dir" ]; then
        sudo mkdir -p "$backup_dir"
        sudo cp -r "$current_dir" "$backup_dir/"
        log_success "备份完成: $backup_dir"
    else
        log_warning "当前版本不存在，跳过备份"
    fi
}

# 构建应用
build_application() {
    log_info "构建应用..."
    
    # 设置环境变量
    export BUILD_MODE=prod
    export NODE_ENV=production
    
    # 清理之前的构建
    rm -rf dist
    rm -rf node_modules/.vite
    
    # 安装依赖
    pnpm install --frozen-lockfile --prefer-offline
    
    # 类型检查
    log_info "执行TypeScript类型检查..."
    npx tsc --noEmit
    
    # 代码检查
    log_info "执行ESLint检查..."
    npx eslint src --ext .ts,.tsx --max-warnings 0
    
    # 构建应用
    log_info "构建生产版本..."
    BUILD_MODE=prod vite build
    
    if [ -d "dist" ]; then
        log_success "应用构建成功"
        
        # 显示构建统计
        log_info "构建统计:"
        echo "  总大小: $(du -sh dist | cut -f1)"
        echo "  JS文件: $(find dist -name "*.js" | wc -l)"
        echo "  CSS文件: $(find dist -name "*.css" | wc -l)"
        echo "  其他资源: $(find dist -type f ! -name "*.js" ! -name "*.css" ! -name "*.html" | wc -l)"
    else
        log_error "应用构建失败"
        exit 1
    fi
}

# 部署Docker容器
deploy_containers() {
    log_info "部署Docker容器..."
    
    # 停止现有容器
    log_info "停止现有容器..."
    docker-compose -f docker-compose.prod.yml down || true
    
    # 构建新镜像
    log_info "构建Docker镜像..."
    docker-compose -f docker-compose.prod.yml build --no-cache
    
    # 启动服务
    log_info "启动服务..."
    docker-compose -f docker-compose.prod.yml up -d
    
    # 等待服务启动
    log_info "等待服务启动..."
    sleep 30
    
    # 健康检查
    health_check
}

# 健康检查
health_check() {
    log_info "执行健康检查..."
    
    local max_attempts=30
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        log_info "健康检查尝试 $attempt/$max_attempts"
        
        # 检查前端服务
        if curl -f -s http://localhost/health > /dev/null; then
            log_success "前端服务健康检查通过"
            break
        else
            log_warning "前端服务健康检查失败"
        fi
        
        if [ $attempt -eq $max_attempts ]; then
            log_error "健康检查失败"
            exit 1
        fi
        
        sleep 10
        ((attempt++))
    done
    
    # 检查容器状态
    log_info "检查容器状态..."
    docker-compose -f docker-compose.prod.yml ps
    
    log_success "健康检查完成"
}

# 性能测试
performance_test() {
    log_info "执行性能测试..."
    
    # 检查响应时间
    local response_time=$(curl -w "%{time_total}" -o /dev/null -s http://localhost/ | head -n 1)
    log_info "首页响应时间: ${response_time}s"
    
    # 检查资源加载
    log_info "检查静态资源..."
    curl -I http://localhost/assets/ 2>/dev/null | grep -i "cache-control" && \
        log_success "缓存头配置正确" || \
        log_warning "缓存头配置可能有问题"
}

# 清理
cleanup() {
    log_info "清理临时文件..."
    
    # 清理Docker镜像
    docker system prune -f
    
    # 清理构建缓存
    rm -rf node_modules/.vite
    rm -rf node_modules/.vite-temp
    
    log_success "清理完成"
}

# 回滚函数
rollback() {
    log_warning "开始回滚..."
    
    # 获取最新备份
    local latest_backup=$(ls -t /var/backups/x402-payment-system/ | head -n 1)
    
    if [ -n "$latest_backup" ]; then
        local backup_path="/var/backups/x402-payment-system/$latest_backup"
        
        log_info "回滚到版本: $latest_backup"
        
        # 停止容器
        docker-compose -f docker-compose.prod.yml down
        
        # 恢复文件
        sudo rm -rf /var/www/x402-payment-system
        sudo cp -r "$backup_path" /var/www/x402-payment-system
        
        # 重启容器
        docker-compose -f docker-compose.prod.yml up -d
        
        log_success "回滚完成"
    else
        log_error "没有找到备份文件"
        exit 1
    fi
}

# 主函数
main() {
    log_info "开始生产环境部署..."
    
    # 检查参数
    case "${1:-deploy}" in
        "deploy")
            check_dependencies
            backup_current_version
            build_application
            deploy_containers
            performance_test
            cleanup
            log_success "部署完成！"
            ;;
        "rollback")
            rollback
            ;;
        "health")
            health_check
            ;;
        "build")
            build_application
            ;;
        *)
            echo "用法: $0 {deploy|rollback|health|build}"
            echo "  deploy  - 完整部署流程"
            echo "  rollback - 回滚到上一个版本"
            echo "  health  - 健康检查"
            echo "  build   - 仅构建应用"
            exit 1
            ;;
    esac
}

# 信号处理
trap 'log_error "部署被中断"; exit 1' INT TERM

# 执行主函数
main "$@"
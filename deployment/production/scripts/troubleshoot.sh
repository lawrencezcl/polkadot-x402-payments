#!/bin/bash
# deployment/production/scripts/troubleshoot.sh

# 检查服务状态
check_service_status() {
    echo "=== 服务状态检查 ==="
    docker-compose ps
    
    echo ""
    echo "=== 端口监听检查 ==="
    netstat -tlnp | grep -E ':(80|443|3000|5432|6379|9090)'
    
    echo ""
    echo "=== 磁盘使用情况 ==="
    df -h
    
    echo ""
    echo "=== 内存使用情况 ==="
    free -h
    
    echo ""
    echo "=== CPU使用情况 ==="
    top -bn1 | grep "Cpu(s)"
}

# 检查日志
check_logs() {
    local service=$1
    
    if [ -z "$service" ]; then
        echo "请指定服务名称"
        exit 1
    fi
    
    echo "=== $service 日志 ==="
    docker-compose logs --tail=100 "$service"
}

# 重启服务
restart_service() {
    local service=$1
    
    if [ -z "$service" ]; then
        echo "请指定服务名称"
        exit 1
    fi
    
    echo "重启 $service 服务..."
    docker-compose restart "$service"
    
    echo "等待服务启动..."
    sleep 10
    
    if docker-compose ps | grep -q "$service.*Up"; then
        echo "✅ $service 重启成功"
    else
        echo "❌ $service 重启失败"
        return 1
    fi
}

# 检查SSL证书
check_ssl_certificates() {
    local domains=("x402.example.com" "api.x402.example.com" "bridge.x402.example.com")
    
    echo "=== SSL证书检查 ==="
    
    for domain in "${domains[@]}"; do
        echo "检查 $domain..."
        
        # 检查证书过期时间
        local expiry_date=$(echo | openssl s_client -servername "$domain" -connect "$domain:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
        
        if [ -n "$expiry_date" ]; then
            local expiry_timestamp=$(date -d "$expiry_date" +%s)
            local current_timestamp=$(date +%s)
            local days_until_expiry=$(( (expiry_timestamp - current_timestamp) / 86400 ))
            
            echo "  过期时间: $expiry_date"
            echo "  剩余天数: $days_until_expiry"
            
            if [ $days_until_expiry -lt 30 ]; then
                echo "  ⚠️  证书将在30天内过期"
            else
                echo "  ✅ 证书有效"
            fi
        else
            echo "  ❌ 证书检查失败"
        fi
        echo ""
    done
}

# 检查DNS解析
check_dns_resolution() {
    local domains=("x402.example.com" "api.x402.example.com" "bridge.x402.example.com")
    
    echo "=== DNS解析检查 ==="
    
    for domain in "${domains[@]}"; do
        echo "检查 $domain..."
        
        local ip=$(dig +short "$domain" | head -n1)
        
        if [ -n "$ip" ]; then
            echo "  解析IP: $ip"
            echo "  ✅ DNS解析正常"
        else
            echo "  ❌ DNS解析失败"
        fi
        echo ""
    done
}

# 性能测试
performance_test() {
    echo "=== 性能测试 ==="
    
    # 测试响应时间
    echo "测试响应时间..."
    curl -w "时间统计:\n  总时间: %{time_total}s\n  连接时间: %{time_connect}s\n  首字节时间: %{time_starttransfer}s\n" -o /dev/null -s "https://x402.example.com"
    
    # 测试并发连接
    echo ""
    echo "测试并发连接..."
    if command -v ab &> /dev/null; then
        ab -n 10 -c 5 "https://x402.example.com/" | grep -E "(Requests per second|Time per request)"
    else
        echo "Apache Bench未安装，跳过并发测试"
    fi
}

# 数据库连接测试
test_database_connection() {
    echo "=== 数据库连接测试 ==="
    
    # 测试PostgreSQL连接
    if docker-compose exec -T postgres psql -U x402_user -d x402_payment -c "SELECT 1;" &> /dev/null; then
        echo "✅ PostgreSQL连接正常"
    else
        echo "❌ PostgreSQL连接失败"
    fi
    
    # 测试Redis连接
    if docker-compose exec -T redis redis-cli ping | grep -q "PONG"; then
        echo "✅ Redis连接正常"
    else
        echo "❌ Redis连接失败"
    fi
}

# 生成故障报告
generate_report() {
    local report_file="troubleshooting-report-$(date +%Y%m%d_%H%M%S).txt"
    
    {
        echo "=== X402系统故障报告 ==="
        echo "生成时间: $(date)"
        echo ""
        
        echo "=== 系统信息 ==="
        uname -a
        echo ""
        
        echo "=== 服务状态 ==="
        docker-compose ps
        echo ""
        
        echo "=== 端口监听 ==="
        netstat -tlnp
        echo ""
        
        echo "=== 磁盘使用 ==="
        df -h
        echo ""
        
        echo "=== 内存使用 ==="
        free -h
        echo ""
        
        echo "=== 最近错误日志 ==="
        docker-compose logs --tail=50 | grep -i error
        echo ""
        
        echo "=== SSL证书状态 ==="
        check_ssl_certificates
        echo ""
        
        echo "=== DNS解析状态 ==="
        check_dns_resolution
        
    } > "$report_file"
    
    echo "故障报告已生成: $report_file"
}

# 清理系统
cleanup_system() {
    echo "=== 系统清理 ==="
    
    # 清理未使用的Docker镜像
    echo "清理未使用的Docker镜像..."
    docker image prune -f
    
    # 清理未使用的容器
    echo "清理未使用的容器..."
    docker container prune -f
    
    # 清理未使用的网络
    echo "清理未使用的网络..."
    docker network prune -f
    
    # 清理日志文件
    echo "清理日志文件..."
    find /var/log -name "*.log" -mtime +7 -delete
    
    echo "✅ 系统清理完成"
}

# 备份重要数据
backup_important_data() {
    local backup_dir="/backup/x402/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$backup_dir"
    
    echo "备份重要数据到 $backup_dir"
    
    # 备份数据库
    docker-compose exec -T postgres pg_dump -U x402_user x402_payment > "$backup_dir/database.sql"
    
    # 备份配置文件
    cp -r . "$backup_dir/config/"
    
    # 备份SSL证书
    cp -r ssl "$backup_dir/" 2>/dev/null || true
    
    # 备份监控配置
    cp -r monitoring "$backup_dir/" 2>/dev/null || true
    
    echo "✅ 数据备份完成: $backup_dir"
}

# 主函数
case "$1" in
    "status")
        check_service_status
        ;;
    "logs")
        check_logs "$2"
        ;;
    "restart")
        restart_service "$2"
        ;;
    "ssl")
        check_ssl_certificates
        ;;
    "dns")
        check_dns_resolution
        ;;
    "performance")
        performance_test
        ;;
    "database")
        test_database_connection
        ;;
    "report")
        generate_report
        ;;
    "cleanup")
        cleanup_system
        ;;
    "backup")
        backup_important_data
        ;;
    *)
        echo "用法: $0 {status|logs <service>|restart <service>|ssl|dns|performance|database|report|cleanup|backup}"
        echo ""
        echo "命令说明:"
        echo "  status      - 检查服务状态"
        echo "  logs        - 查看服务日志"
        echo "  restart     - 重启服务"
        echo "  ssl         - 检查SSL证书"
        echo "  dns         - 检查DNS解析"
        echo "  performance - 性能测试"
        echo "  database    - 数据库连接测试"
        echo "  report      - 生成故障报告"
        echo "  cleanup     - 清理系统"
        echo "  backup      - 备份重要数据"
        exit 1
        ;;
esac
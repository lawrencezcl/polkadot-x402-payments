#!/bin/bash

# X402监控系统健康检查脚本
# 检查所有监控组件的状态

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查函数
check_service() {
    local service_name=$1
    local url=$2
    local expected_status=${3:-200}
    
    echo -n "检查 $service_name ... "
    
    if curl -s -o /dev/null -w "%{http_code}" "$url" | grep -q "$expected_status"; then
        echo -e "${GREEN}✓ 正常${NC}"
        return 0
    else
        echo -e "${RED}✗ 异常${NC}"
        return 1
    fi
}

check_container() {
    local container_name=$1
    
    echo -n "检查容器 $container_name ... "
    
    if docker ps --filter "name=$container_name" --filter "status=running" | grep -q "$container_name"; then
        echo -e "${GREEN}✓ 运行中${NC}"
        return 0
    else
        echo -e "${RED}✗ 未运行${NC}"
        return 1
    fi
}

check_port() {
    local port=$1
    local service_name=$2
    
    echo -n "检查端口 $port ($service_name) ... "
    
    if netstat -tuln | grep -q ":$port "; then
        echo -e "${GREEN}✓ 监听中${NC}"
        return 0
    else
        echo -e "${RED}✗ 未监听${NC}"
        return 1
    fi
}

# 主检查函数
main() {
    echo "========================================"
    echo "X402监控系统健康检查"
    echo "========================================"
    echo
    
    local errors=0
    
    # 检查Docker服务
    echo "1. 检查Docker服务"
    echo "----------------------------------------"
    if ! docker info > /dev/null 2>&1; then
        echo -e "${RED}Docker服务未运行${NC}"
        ((errors++))
    else
        echo -e "${GREEN}Docker服务运行正常${NC}"
    fi
    echo
    
    # 检查监控容器
    echo "2. 检查监控容器"
    echo "----------------------------------------"
    
    containers=(
        "x402-prometheus"
        "x402-grafana"
        "x402-loki"
        "x402-alertmanager"
        "x402-promtail"
        "x402-node-exporter"
        "x402-cadvisor"
        "x402-redis-exporter"
        "x402-nginx-exporter"
        "x402-grafana-renderer"
        "x402-jaeger"
        "x402-redis"
    )
    
    for container in "${containers[@]}"; do
        if ! check_container "$container"; then
            ((errors++))
        fi
    done
    echo
    
    # 检查端口监听
    echo "3. 检查端口监听"
    echo "----------------------------------------"
    
    ports=(
        "9090:Prometheus"
        "3000:Grafana"
        "3100:Loki"
        "9093:Alertmanager"
        "9080:Promtail"
        "9100:Node Exporter"
        "8080:cAdvisor"
        "9121:Redis Exporter"
        "9113:Nginx Exporter"
        "8081:Grafana Renderer"
        "16686:Jaeger"
        "6379:Redis"
    )
    
    for port_info in "${ports[@]}"; do
        port=$(echo "$port_info" | cut -d: -f1)
        service=$(echo "$port_info" | cut -d: -f2)
        if ! check_port "$port" "$service"; then
            ((errors++))
        fi
    done
    echo
    
    # 检查HTTP服务
    echo "4. 检查HTTP服务"
    echo "----------------------------------------"
    
    if ! check_service "Prometheus" "http://localhost:9090/api/v1/targets" "200"; then
        ((errors++))
    fi
    
    if ! check_service "Grafana" "http://localhost:3000/api/health" "200"; then
        ((errors++))
    fi
    
    if ! check_service "Loki" "http://localhost:3100/ready" "200"; then
        ((errors++))
    fi
    
    if ! check_service "Alertmanager" "http://localhost:9093/api/v1/status" "200"; then
        ((errors++))
    fi
    
    if ! check_service "Jaeger" "http://localhost:16686/api/services" "200"; then
        ((errors++))
    fi
    echo
    
    # 检查Prometheus指标
    echo "5. 检查Prometheus指标"
    echo "----------------------------------------"
    
    echo -n "检查Prometheus指标 ... "
    if curl -s "http://localhost:9090/api/v1/query?query=up" | grep -q '"status":"success"'; then
        echo -e "${GREEN}✓ 指标正常${NC}"
    else
        echo -e "${RED}✗ 指标异常${NC}"
        ((errors++))
    fi
    
    echo -n "检查告警规则 ... "
    if curl -s "http://localhost:9090/api/v1/rules" | grep -q '"status":"success"'; then
        echo -e "${GREEN}✓ 规则正常${NC}"
    else
        echo -e "${RED}✗ 规则异常${NC}"
        ((errors++))
    fi
    echo
    
    # 检查Grafana数据源
    echo "6. 检查Grafana数据源"
    echo "----------------------------------------"
    
    echo -n "检查Prometheus数据源 ... "
    if curl -s -u admin:admin123!@# "http://localhost:3000/api/datasources" | grep -q "Prometheus"; then
        echo -e "${GREEN}✓ 数据源正常${NC}"
    else
        echo -e "${RED}✗ 数据源异常${NC}"
        ((errors++))
    fi
    
    echo -n "检查Loki数据源 ... "
    if curl -s -u admin:admin123!@# "http://localhost:3000/api/datasources" | grep -q "Loki"; then
        echo -e "${GREEN}✓ 数据源正常${NC}"
    else
        echo -e "${RED}✗ 数据源异常${NC}"
        ((errors++))
    fi
    echo
    
    # 检查系统资源
    echo "7. 检查系统资源"
    echo "----------------------------------------"
    
    # CPU使用率
    cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}')
    echo -n "CPU使用率: $cpu_usage% ... "
    if (( $(echo "$cpu_usage < 80" | bc -l) )); then
        echo -e "${GREEN}✓ 正常${NC}"
    else
        echo -e "${YELLOW}⚠ 较高${NC}"
    fi
    
    # 内存使用率
    memory_usage=$(free | grep Mem | awk '{printf "%.1f", $3/$2 * 100.0}')
    echo -n "内存使用率: $memory_usage% ... "
    if (( $(echo "$memory_usage < 85" | bc -l) )); then
        echo -e "${GREEN}✓ 正常${NC}"
    else
        echo -e "${YELLOW}⚠ 较高${NC}"
    fi
    
    # 磁盘使用率
    disk_usage=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
    echo -n "磁盘使用率: $disk_usage% ... "
    if [ "$disk_usage" -lt 90 ]; then
        echo -e "${GREEN}✓ 正常${NC}"
    else
        echo -e "${RED}✗ 过高${NC}"
        ((errors++))
    fi
    echo
    
    # 检查Docker资源使用
    echo "8. 检查容器资源使用"
    echo "----------------------------------------"
    
    echo "容器资源使用情况:"
    docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}" | head -n 13
    echo
    
    # 检查日志错误
    echo "9. 检查错误日志"
    echo "----------------------------------------"
    
    # 检查Prometheus错误
    prom_errors=$(docker logs x402-prometheus 2>&1 | grep -i error | wc -l)
    echo -n "Prometheus错误日志: $prom_errors 条 ... "
    if [ "$prom_errors" -eq 0 ]; then
        echo -e "${GREEN}✓ 无错误${NC}"
    else
        echo -e "${YELLOW}⚠ 有错误${NC}"
    fi
    
    # 检查Grafana错误
    grafana_errors=$(docker logs x402-grafana 2>&1 | grep -i error | wc -l)
    echo -n "Grafana错误日志: $grafana_errors 条 ... "
    if [ "$grafana_errors" -eq 0 ]; then
        echo -e "${GREEN}✓ 无错误${NC}"
    else
        echo -e "${YELLOW}⚠ 有错误${NC}"
    fi
    
    # 检查Loki错误
    loki_errors=$(docker logs x402-loki 2>&1 | grep -i error | wc -l)
    echo -n "Loki错误日志: $loki_errors 条 ... "
    if [ "$loki_errors" -eq 0 ]; then
        echo -e "${GREEN}✓ 无错误${NC}"
    else
        echo -e "${YELLOW}⚠ 有错误${NC}"
    fi
    echo
    
    # 总结
    echo "========================================"
    if [ $errors -eq 0 ]; then
        echo -e "${GREEN}✓ 所有检查通过，监控系统运行正常${NC}"
        exit 0
    else
        echo -e "${RED}✗ 发现 $errors 个问题，请检查上述错误${NC}"
        exit 1
    fi
}

# 执行主函数
main "$@"
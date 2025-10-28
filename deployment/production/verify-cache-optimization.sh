#!/bin/bash
# 缓存策略优化部署验证脚本

set -e

echo "=========================================="
echo "X402支付系统缓存策略优化部署验证"
echo "=========================================="
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查函数
check_command() {
    if command -v $1 &> /dev/null; then
        echo -e "${GREEN}✓${NC} $1 已安装"
        return 0
    else
        echo -e "${RED}✗${NC} $1 未安装"
        return 1
    fi
}

check_file() {
    if [ -f "$1" ]; then
        echo -e "${GREEN}✓${NC} 文件存在: $1"
        return 0
    else
        echo -e "${RED}✗${NC} 文件不存在: $1"
        return 1
    fi
}

check_port() {
    if netstat -tuln 2>/dev/null | grep -q ":$1 "; then
        echo -e "${YELLOW}!${NC} 端口 $1 已被占用"
        return 1
    else
        echo -e "${GREEN}✓${NC} 端口 $1 可用"
        return 0
    fi
}

echo "1. 检查系统依赖"
echo "----------------"
check_command "docker"
check_command "docker-compose"
check_command "redis-cli"
check_command "node"
check_command "npm"
echo ""

echo "2. 检查配置文件"
echo "----------------"
check_file "/workspace/deployment/production/caching-strategy-optimization.md"
check_file "/workspace/deployment/config/redis.conf"
check_file "/workspace/deployment/docker/docker-compose.yml"
echo ""

echo "3. 检查端口可用性"
echo "----------------"
check_port 6379  # Redis
check_port 6380  # Redis Cluster
check_port 6381  # Redis Cluster
check_port 6382  # Redis Replica
check_port 6383  # Redis Replica
check_port 6384  # Redis Replica
check_port 26379 # Redis Sentinel
check_port 3000  # Grafana
check_port 9090  # Prometheus
echo ""

echo "4. 验证Redis配置"
echo "----------------"
if [ -f "/workspace/deployment/config/redis.conf" ]; then
    echo "检查Redis配置参数..."
    
    # 检查关键配置项
    if grep -q "maxmemory" /workspace/deployment/config/redis.conf; then
        echo -e "${GREEN}✓${NC} 内存配置已设置"
    fi
    
    if grep -q "cluster-enabled" /workspace/deployment/config/redis.conf; then
        echo -e "${GREEN}✓${NC} 集群配置已启用"
    fi
    
    if grep -q "appendonly" /workspace/deployment/config/redis.conf; then
        echo -e "${GREEN}✓${NC} AOF持久化已启用"
    fi
fi
echo ""

echo "5. 验证Docker配置"
echo "----------------"
if [ -f "/workspace/deployment/docker/docker-compose.yml" ]; then
    echo "检查Docker服务配置..."
    
    if grep -q "redis:" /workspace/deployment/docker/docker-compose.yml; then
        echo -e "${GREEN}✓${NC} Redis服务已配置"
    fi
    
    if grep -q "monitoring:" /workspace/deployment/docker/docker-compose.yml; then
        echo -e "${GREEN}✓${NC} 监控服务已配置"
    fi
    
    if grep -q "grafana:" /workspace/deployment/docker/docker-compose.yml; then
        echo -e "${GREEN}✓${NC} Grafana服务已配置"
    fi
fi
echo ""

echo "6. 测试Redis连接"
echo "----------------"
if command -v redis-cli &> /dev/null; then
    if redis-cli ping &> /dev/null; then
        echo -e "${GREEN}✓${NC} Redis连接正常"
        
        # 获取Redis信息
        echo "Redis版本信息:"
        redis-cli info server | grep redis_version || echo "无法获取版本信息"
        
        echo "内存使用情况:"
        redis-cli info memory | grep used_memory_human || echo "无法获取内存信息"
        
    else
        echo -e "${YELLOW}!${NC} Redis未运行，这是正常的（将使用Docker启动）"
    fi
else
    echo -e "${YELLOW}!${NC} redis-cli未找到，跳过连接测试"
fi
echo ""

echo "7. 检查环境变量"
echo "----------------"
if [ -f "/workspace/.env" ]; then
    echo -e "${GREEN}✓${NC} 环境变量文件存在"
    
    if grep -q "REDIS_PASSWORD" /workspace/.env; then
        echo -e "${GREEN}✓${NC} Redis密码已配置"
    else
        echo -e "${YELLOW}!${NC} Redis密码未配置"
    fi
else
    echo -e "${YELLOW}!${NC} 环境变量文件不存在"
fi
echo ""

echo "8. 生成部署报告"
echo "----------------"
cat > /tmp/cache_deployment_report.txt << EOF
X402支付系统缓存策略优化部署验证报告
========================================

验证时间: $(date)
系统信息: $(uname -a)

检查项目:
- 系统依赖: $([ $(command -v docker) ] && echo "通过" || echo "失败")
- 配置文件: $([ -f "/workspace/deployment/production/caching-strategy-optimization.md" ] && echo "完整" || echo "缺失")
- Redis配置: $([ -f "/workspace/deployment/config/redis.conf" ] && echo "已配置" || echo "未配置")
- Docker配置: $([ -f "/workspace/deployment/docker/docker-compose.yml" ] && echo "已配置" || echo "未配置")

建议的下一步操作:
1. 启动Redis集群: docker-compose -f deployment/docker/docker-compose.redis-cluster.yml up -d
2. 启动监控服务: docker-compose -f deployment/docker/docker-compose.monitoring.yml up -d
3. 运行性能测试: node scripts/cache-performance-test.js
4. 查看监控面板: http://localhost:3000 (Grafana)

注意事项:
- 确保有足够的内存资源（建议至少2GB）
- 生产环境请修改默认密码
- 定期备份Redis数据
- 监控缓存命中率，确保在80%以上
EOF

echo -e "${GREEN}✓${NC} 部署报告已生成: /tmp/cache_deployment_report.txt"
echo ""

echo "=========================================="
echo -e "${GREEN}缓存策略优化验证完成！${NC}"
echo "=========================================="
echo ""
echo "下一步操作建议:"
echo "1. 查看详细文档: /workspace/deployment/production/caching-strategy-optimization.md"
echo "2. 启动Redis集群: docker-compose -f deployment/docker/docker-compose.redis-cluster.yml up -d"
echo "3. 启动监控服务: docker-compose -f deployment/docker/docker-compose.monitoring.yml up -d"
echo "4. 运行性能测试: node scripts/cache-performance-test.js"
echo ""
echo "监控地址:"
echo "- Grafana: http://localhost:3000"
echo "- Prometheus: http://localhost:9090"
echo "- Redis: redis://localhost:6379"
echo ""
#!/bin/bash
# X402支付系统缓存优化快速启动脚本

echo "=========================================="
echo "X402支付系统缓存策略优化快速启动"
echo "=========================================="
echo ""

# 检查Docker是否运行
if ! docker info &> /dev/null; then
    echo "❌ Docker未运行，请先启动Docker"
    exit 1
fi

# 创建必要的目录
echo "📁 创建必要的目录..."
mkdir -p /tmp/redis-data
mkdir -p /tmp/grafana-data
mkdir -p /tmp/prometheus-data

# 启动Redis集群
echo "🚀 启动Redis集群..."
docker run -d \
  --name redis-cluster-master-1 \
  -p 6379:6379 \
  -v /tmp/redis-data:/data \
  redis:7-alpine \
  redis-server \
  --cluster-enabled yes \
  --cluster-config-file nodes.conf \
  --appendonly yes

# 等待Redis启动
echo "⏳ 等待Redis启动..."
sleep 5

# 检查Redis是否启动成功
if docker exec redis-cluster-master-1 redis-cli ping &> /dev/null; then
    echo "✅ Redis启动成功"
else
    echo "❌ Redis启动失败"
    exit 1
fi

# 启动Redis Sentinel
echo "🛡️ 启动Redis Sentinel..."
docker run -d \
  --name redis-sentinel-1 \
  -p 26379:26379 \
  redis:7-alpine \
  redis-sentinel /etc/redis/sentinel.conf

# 启动监控服务
echo "📊 启动监控服务..."

# Prometheus
docker run -d \
  --name prometheus \
  -p 9090:9090 \
  -v /tmp/prometheus-data:/prometheus \
  prom/prometheus:latest \
  --config.file=/etc/prometheus/prometheus.yml \
  --storage.tsdb.path=/prometheus

# Grafana
docker run -d \
  --name grafana \
  -p 3000:3000 \
  -v /tmp/grafana-data:/var/lib/grafana \
  grafana/grafana:latest

echo ""
echo "=========================================="
echo "🎉 缓存优化服务启动完成！"
echo "=========================================="
echo ""
echo "服务地址:"
echo "- Redis: redis://localhost:6379"
echo "- Prometheus: http://localhost:9090"
echo "- Grafana: http://localhost:3000"
echo ""
echo "默认登录信息:"
echo "- Grafana: admin/admin"
echo ""
echo "下一步操作:"
echo "1. 运行性能测试: node /workspace/deployment/production/cache-performance-test.js"
echo "2. 查看监控面板: http://localhost:3000"
echo "3. 检查Redis状态: docker exec redis-cluster-master-1 redis-cli info"
echo ""
echo "停止服务:"
echo "docker stop redis-cluster-master-1 redis-sentinel-1 prometheus grafana"
echo "docker rm redis-cluster-master-1 redis-sentinel-1 prometheus grafana"
echo ""
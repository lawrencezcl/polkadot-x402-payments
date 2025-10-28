#!/bin/bash
# deployment/production/scripts/deploy-monitoring.sh

MONITORING_DIR="./monitoring"
GRAFANA_ADMIN_PASSWORD="admin_password"

# 创建监控目录结构
setup_monitoring_directories() {
    echo "创建监控目录结构..."
    
    mkdir -p $MONITORING_DIR/grafana/{dashboards,datasources}
    mkdir -p $MONITORING_DIR/{alertmanager,loki,promtail}
    
    echo "✅ 目录结构创建完成"
}

# 配置Grafana数据源
configure_grafana_datasources() {
    echo "配置Grafana数据源..."
    
    cat > $MONITORING_DIR/grafana/datasources/prometheus.yml << EOF
apiVersion: 1

datasources:
  - name: Prometheus
    type: prometheus
    access: proxy
    url: http://prometheus:9090
    isDefault: true
    editable: true
  
  - name: Loki
    type: loki
    access: proxy
    url: http://loki:3100
    editable: true
EOF

    echo "✅ Grafana数据源配置完成"
}

# 配置Grafana仪表板
configure_grafana_dashboards() {
    echo "配置Grafana仪表板..."
    
    cat > $MONITORING_DIR/grafana/dashboards/dashboard.yml << EOF
apiVersion: 1

providers:
  - name: 'default'
    orgId: 1
    folder: ''
    type: file
    disableDeletion: false
    updateIntervalSeconds: 10
    allowUiUpdates: true
    options:
      path: /etc/grafana/provisioning/dashboards
EOF

    echo "✅ Grafana仪表板配置完成"
}

# 启动监控服务
start_monitoring_services() {
    echo "启动监控服务..."
    
    cd $MONITORING_DIR
    
    # 启动Prometheus
    docker-compose up -d prometheus
    
    # 等待Prometheus启动
    echo "等待Prometheus启动..."
    sleep 10
    
    # 启动Grafana
    docker-compose up -d grafana
    
    # 等待Grafana启动
    echo "等待Grafana启动..."
    sleep 10
    
    # 启动其他监控服务
    docker-compose up -d alertmanager node-exporter cadvisor loki promtail
    
    echo "✅ 监控服务启动完成"
}

# 验证监控服务
verify_monitoring_services() {
    echo "验证监控服务..."
    
    local services=("prometheus:9090" "grafana:3000" "alertmanager:9093" "node-exporter:9100")
    
    for service in "${services[@]}"; do
        local name=$(echo $service | cut -d: -f1)
        local port=$(echo $service | cut -d: -f2)
        
        if curl -f -s http://localhost:$port > /dev/null; then
            echo "✅ $name 服务运行正常"
        else
            echo "❌ $name 服务未响应"
        fi
    done
}

# 配置告警规则
setup_alert_rules() {
    echo "配置告警规则..."
    
    cat > $MONITORING_DIR/alert_rules.yml << 'EOF'
groups:
- name: x402.rules
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~'5..'}[5m]) > 0.1
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "High error rate detected"
      description: "Error rate is {{ $value }} for {{ $labels.instance }}"
  
  - alert: HighResponseTime
    expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 1
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High response time detected"
      description: "95th percentile response time is {{ $value }}s for {{ $labels.instance }}"
  
  - alert: ServiceDown
    expr: up == 0
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "Service is down"
      description: "{{ $labels.instance }} of job {{ $labels.job }} is down"
EOF

    echo "✅ 告警规则配置完成"
}

# 停止监控服务
stop_monitoring_services() {
    echo "停止监控服务..."
    
    cd $MONITORING_DIR
    docker-compose down
    
    echo "✅ 监控服务已停止"
}

# 重启监控服务
restart_monitoring_services() {
    echo "重启监控服务..."
    
    stop_monitoring_services
    start_monitoring_services
    verify_monitoring_services
}

# 查看监控服务状态
status_monitoring_services() {
    echo "监控服务状态..."
    
    cd $MONITORING_DIR
    docker-compose ps
    
    echo ""
    echo "监控服务访问地址:"
    echo "Prometheus: http://localhost:9090"
    echo "Grafana: http://localhost:3000 (admin/$GRAFANA_ADMIN_PASSWORD)"
    echo "AlertManager: http://localhost:9093"
}

# 主函数
case "$1" in
    "setup")
        setup_monitoring_directories
        configure_grafana_datasources
        configure_grafana_dashboards
        setup_alert_rules
        ;;
    "start")
        start_monitoring_services
        verify_monitoring_services
        ;;
    "stop")
        stop_monitoring_services
        ;;
    "restart")
        restart_monitoring_services
        ;;
    "status")
        status_monitoring_services
        ;;
    "verify")
        verify_monitoring_services
        ;;
    *)
        echo "用法: $0 {setup|start|stop|restart|status|verify}"
        echo "  setup   - 创建和配置监控目录"
        echo "  start   - 启动监控服务"
        echo "  stop    - 停止监控服务"
        echo "  restart - 重启监控服务"
        echo "  status  - 查看服务状态"
        echo "  verify  - 验证服务状态"
        exit 1
        ;;
esac
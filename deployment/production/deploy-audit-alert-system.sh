#!/bin/bash

# X402支付系统审计日志和告警系统快速部署脚本
# 使用方法: ./deploy-audit-alert-system.sh [environment]

set -e

ENVIRONMENT=${1:-production}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# 颜色输出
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
    log_info "检查依赖..."
    
    # 检查kubectl
    if ! command -v kubectl &> /dev/null; then
        log_error "kubectl 未安装"
        exit 1
    fi
    
    # 检查docker
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装"
        exit 1
    fi
    
    # 检查helm
    if ! command -v helm &> /dev/null; then
        log_warning "Helm 未安装，将使用原生Kubernetes部署"
    fi
    
    log_success "依赖检查完成"
}

# 创建命名空间
create_namespaces() {
    log_info "创建命名空间..."
    
    # 监控命名空间
    kubectl create namespace monitoring --dry-run=client -o yaml | kubectl apply -f -
    
    # 审计日志命名空间
    kubectl create namespace audit-logs --dry-run=client -o yaml | kubectl apply -f -
    
    # 安全命名空间
    kubectl create namespace security --dry-run=client -o yaml | kubectl apply -f -
    
    log_success "命名空间创建完成"
}

# 创建配置映射
create_configmaps() {
    log_info "创建配置映射..."
    
    # Prometheus配置
    kubectl create configmap prometheus-config \
        --from-file=prometheus-config.yml=$SCRIPT_DIR/prometheus-config.yml \
        --namespace=monitoring \
        --dry-run=client -o yaml | kubectl apply -f -
    
    # AlertManager配置
    kubectl create configmap alertmanager-config \
        --from-file=alertmanager-config.yml=$SCRIPT_DIR/alertmanager-config.yml \
        --namespace=monitoring \
        --dry-run=client -o yaml | kubectl apply -f -
    
    # 告警规则
    kubectl create configmap alert-rules \
        --from-file=comprehensive-alert-rules.yml=$SCRIPT_DIR/comprehensive-alert-rules.yml \
        --namespace=monitoring \
        --dry-run=client -o yaml | kubectl apply -f -
    
    # 审计日志配置
    kubectl create configmap audit-logging-config \
        --from-file=audit-logging-config.yml=$SCRIPT_DIR/audit-logging-config.yml \
        --namespace=audit-logs \
        --dry-run=client -o yaml | kubectl apply -f -
    
    # 通知配置
    kubectl create configmap notification-config \
        --from-file=notification-response-config.yml=$SCRIPT_DIR/notification-response-config.yml \
        --namespace=monitoring \
        --dry-run=client -o yaml | kubectl apply -f -
    
    # 日志轮转配置
    kubectl create configmap log-rotation-config \
        --from-file=log-rotation-archive-config.yml=$SCRIPT_DIR/log-rotation-archive-config.yml \
        --namespace=audit-logs \
        --dry-run=client -o yaml | kubectl apply -f -
    
    log_success "配置映射创建完成"
}

# 创建密钥
create_secrets() {
    log_info "创建密钥..."
    
    # 邮件配置
    if [ ! -z "$SMTP_USERNAME" ] && [ ! -z "$SMTP_PASSWORD" ]; then
        kubectl create secret generic email-config \
            --from-literal=smtp-username="$SMTP_USERNAME" \
            --from-literal=smtp-password="$SMTP_PASSWORD" \
            --namespace=monitoring \
            --dry-run=client -o yaml | kubectl apply -f -
    fi
    
    # Slack配置
    if [ ! -z "$SLACK_WEBHOOK_URL" ]; then
        kubectl create secret generic slack-config \
            --from-literal=webhook-url="$SLACK_WEBHOOK_URL" \
            --namespace=monitoring \
            --dry-run=client -o yaml | kubectl apply -f -
    fi
    
    # PagerDuty配置
    if [ ! -z "$PAGERDUTY_KEY" ]; then
        kubectl create secret generic pagerduty-config \
            --from-literal=integration-key="$PAGERDUTY_KEY" \
            --namespace=monitoring \
            --dry-run=client -o yaml | kubectl apply -f -
    fi
    
    # Elasticsearch配置
    if [ ! -z "$ES_PASSWORD" ]; then
        kubectl create secret generic elasticsearch-config \
            --from-literal=password="$ES_PASSWORD" \
            --namespace=audit-logs \
            --dry-run=client -o yaml | kubectl apply -f -
    fi
    
    log_success "密钥创建完成"
}

# 部署Elasticsearch
deploy_elasticsearch() {
    log_info "部署Elasticsearch..."
    
    cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: elasticsearch
  namespace: audit-logs
spec:
  serviceName: elasticsearch
  replicas: 3
  selector:
    matchLabels:
      app: elasticsearch
  template:
    metadata:
      labels:
        app: elasticsearch
    spec:
      containers:
      - name: elasticsearch
        image: docker.elastic.co/elasticsearch/elasticsearch:8.11.0
        ports:
        - containerPort: 9200
          name: rest
        - containerPort: 9300
          name: inter-node
        env:
        - name: cluster.name
          value: x402-audit-cluster
        - name: node.name
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
        - name: ES_JAVA_OPTS
          value: "-Xms2g -Xmx2g"
        - name: xpack.security.enabled
          value: "true"
        - name: xpack.security.transport.ssl.enabled
          value: "true"
        volumeMounts:
        - name: data
          mountPath: /usr/share/elasticsearch/data
  volumeClaimTemplates:
  - metadata:
      name: data
    spec:
      accessModes: ["ReadWriteOnce"]
      resources:
        requests:
          storage: 100Gi
EOF
    
    log_success "Elasticsearch部署完成"
}

# 部署Prometheus
deploy_prometheus() {
    log_info "部署Prometheus..."
    
    cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: prometheus
  namespace: monitoring
spec:
  replicas: 1
  selector:
    matchLabels:
      app: prometheus
  template:
    metadata:
      labels:
        app: prometheus
    spec:
      containers:
      - name: prometheus
        image: prom/prometheus:v2.45.0
        ports:
        - containerPort: 9090
        args:
        - --config.file=/etc/prometheus/prometheus.yml
        - --storage.tsdb.path=/prometheus
        - --web.console.libraries=/etc/prometheus/console_libraries
        - --web.console.templates=/etc/prometheus/consoles
        - --storage.tsdb.retention.time=30d
        - --web.enable-lifecycle
        volumeMounts:
        - name: config
          mountPath: /etc/prometheus
        - name: rules
          mountPath: /etc/prometheus/rules
      volumes:
      - name: config
        configMap:
          name: prometheus-config
      - name: rules
        configMap:
          name: alert-rules
---
apiVersion: v1
kind: Service
metadata:
  name: prometheus
  namespace: monitoring
spec:
  selector:
    app: prometheus
  ports:
  - port: 9090
    targetPort: 9090
EOF
    
    log_success "Prometheus部署完成"
}

# 部署AlertManager
deploy_alertmanager() {
    log_info "部署AlertManager..."
    
    cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: alertmanager
  namespace: monitoring
spec:
  replicas: 1
  selector:
    matchLabels:
      app: alertmanager
  template:
    metadata:
      labels:
        app: alertmanager
    spec:
      containers:
      - name: alertmanager
        image: prom/alertmanager:v0.25.0
        ports:
        - containerPort: 9093
        volumeMounts:
        - name: config
          mountPath: /etc/alertmanager
      volumes:
      - name: config
        configMap:
          name: alertmanager-config
---
apiVersion: v1
kind: Service
metadata:
  name: alertmanager
  namespace: monitoring
spec:
  selector:
    app: alertmanager
  ports:
  - port: 9093
    targetPort: 9093
EOF
    
    log_success "AlertManager部署完成"
}

# 部署Grafana
deploy_grafana() {
    log_info "部署Grafana..."
    
    cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: Deployment
metadata:
  name: grafana
  namespace: monitoring
spec:
  replicas: 1
  selector:
    matchLabels:
      app: grafana
  template:
    metadata:
      labels:
        app: grafana
    spec:
      containers:
      - name: grafana
        image: grafana/grafana:10.2.0
        ports:
        - containerPort: 3000
        env:
        - name: GF_SECURITY_ADMIN_PASSWORD
          value: "admin123"
        - name: GF_USERS_ALLOW_SIGN_UP
          value: "false"
---
apiVersion: v1
kind: Service
metadata:
  name: grafana
  namespace: monitoring
spec:
  selector:
    app: grafana
  ports:
  - port: 3000
    targetPort: 3000
EOF
    
    log_success "Grafana部署完成"
}

# 部署Fluent Bit
deploy_fluentbit() {
    log_info "部署Fluent Bit..."
    
    cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: fluent-bit
  namespace: audit-logs
spec:
  selector:
    matchLabels:
      app: fluent-bit
  template:
    metadata:
      labels:
        app: fluent-bit
    spec:
      containers:
      - name: fluent-bit
        image: fluent/fluent-bit:2.1.8
        ports:
        - containerPort: 2020
        volumeMounts:
        - name: config
          mountPath: /fluent-bit/etc
        - name: varlog
          mountPath: /var/log
          readOnly: true
      volumes:
      - name: config
        configMap:
          name: audit-logging-config
      - name: varlog
        hostPath:
          path: /var/log
EOF
    
    log_success "Fluent Bit部署完成"
}

# 部署Node Exporter
deploy_node_exporter() {
    log_info "部署Node Exporter..."
    
    cat <<EOF | kubectl apply -f -
apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: node-exporter
  namespace: monitoring
spec:
  selector:
    matchLabels:
      app: node-exporter
  template:
    metadata:
      labels:
        app: node-exporter
    spec:
      containers:
      - name: node-exporter
        image: prom/node-exporter:v1.6.1
        ports:
        - containerPort: 9100
        volumeMounts:
        - name: proc
          mountPath: /host/proc
          readOnly: true
        - name: sys
          mountPath: /host/sys
          readOnly: true
      volumes:
      - name: proc
        hostPath:
          path: /proc
      - name: sys
        hostPath:
          path: /sys
---
apiVersion: v1
kind: Service
metadata:
  name: node-exporter
  namespace: monitoring
spec:
  selector:
    app: node-exporter
  ports:
  - port: 9100
    targetPort: 9100
EOF
    
    log_success "Node Exporter部署完成"
}

# 验证部署
verify_deployment() {
    log_info "验证部署..."
    
    # 检查Pod状态
    log_info "检查监控Pod状态..."
    kubectl get pods -n monitoring
    
    log_info "检查审计日志Pod状态..."
    kubectl get pods -n audit-logs
    
    # 检查服务状态
    log_info "检查服务状态..."
    kubectl get services -n monitoring
    kubectl get services -n audit-logs
    
    # 检查配置映射
    log_info "检查配置映射..."
    kubectl get configmaps -n monitoring
    kubectl get configmaps -n audit-logs
    
    log_success "部署验证完成"
}

# 显示访问信息
show_access_info() {
    log_info "部署完成！访问信息："
    echo ""
    echo "Grafana: http://$(kubectl get svc grafana -n monitoring -o jsonpath='{.status.loadBalancer.ingress[0].ip}'):3000"
    echo "用户名: admin"
    echo "密码: admin123"
    echo ""
    echo "Prometheus: http://$(kubectl get svc prometheus -n monitoring -o jsonpath='{.status.loadBalancer.ingress[0].ip}'):9090"
    echo "AlertManager: http://$(kubectl get svc alertmanager -n monitoring -o jsonpath='{.status.loadBalancer.ingress[0].ip}'):9093"
    echo ""
    echo "Elasticsearch: http://$(kubectl get svc elasticsearch -n audit-logs -o jsonpath='{.status.loadBalancer.ingress[0].ip}'):9200"
    echo ""
}

# 主函数
main() {
    log_info "开始部署X402审计日志和告警系统..."
    log_info "环境: $ENVIRONMENT"
    
    check_dependencies
    create_namespaces
    create_configmaps
    create_secrets
    
    deploy_elasticsearch
    deploy_prometheus
    deploy_alertmanager
    deploy_grafana
    deploy_fluentbit
    deploy_node_exporter
    
    verify_deployment
    show_access_info
    
    log_success "部署完成！"
}

# 执行主函数
main "$@"
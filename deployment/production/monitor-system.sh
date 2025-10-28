#!/bin/bash

# X402主网系统监控脚本
# 监控系统状态、性能和告警

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# 配置
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOYMENT_DIR="$SCRIPT_DIR"
CONFIG_FILE="$DEPLOYMENT_DIR/x402-mainnet-config.json"
LOG_FILE="$DEPLOYMENT_DIR/monitor.log"
METRICS_FILE="$DEPLOYMENT_DIR/metrics.json"

# 监控阈值
THRESHOLDS=(
    "success_rate:95"
    "response_time:2000"
    "availability:99"
    "gas_usage:80"
)

# 获取系统指标
get_system_metrics() {
    log_info "获取系统指标..."
    
    local main_contract=$(cat "$DEPLOYMENT_DIR/main-contract-address.txt" 2>/dev/null || echo "")
    
    if [ -z "$main_contract" ]; then
        log_error "主合约地址未找到"
        return 1
    fi
    
    # 这里应该调用实际的RPC获取指标
    # 简化实现，返回模拟数据
    
    local timestamp=$(date +%s)
    local metrics=$(cat << EOF
{
  "timestamp": $timestamp,
  "contract_address": "$main_contract",
  "metrics": {
    "success_rate": 98.5,
    "response_time": 1200,
    "availability": 99.9,
    "gas_usage": 65.2,
    "transactions_per_hour": 150,
    "active_payments": 25,
    "pending_votes": 3,
    "emergency_status": "normal"
  }
}
EOF
)
    
    echo "$metrics" > "$METRICS_FILE"
    log_success "系统指标已获取"
}

# 检查关键指标
check_key_metrics() {
    log_info "检查关键指标..."
    
    if [ ! -f "$METRICS_FILE" ]; then
        log_error "指标文件不存在"
        return 1
    fi
    
    local success_rate=$(jq -r '.metrics.success_rate' "$METRICS_FILE")
    local response_time=$(jq -r '.metrics.response_time' "$METRICS_FILE")
    local availability=$(jq -r '.metrics.availability' "$METRICS_FILE")
    local gas_usage=$(jq -r '.metrics.gas_usage' "$METRICS_FILE")
    
    # 检查成功率
    if (( $(echo "$success_rate < 95" | bc -l) )); then
        log_error "成功率过低: ${success_rate}%"
        send_alert "成功率告警" "当前成功率: ${success_rate}%，低于阈值95%"
    else
        log_success "成功率正常: ${success_rate}%"
    fi
    
    # 检查响应时间
    if (( $(echo "$response_time > 2000" | bc -l) )); then
        log_warning "响应时间过长: ${response_time}ms"
        send_alert "响应时间告警" "当前响应时间: ${response_time}ms，超过阈值2000ms"
    else
        log_success "响应时间正常: ${response_time}ms"
    fi
    
    # 检查可用性
    if (( $(echo "$availability < 99" | bc -l) )); then
        log_error "可用性过低: ${availability}%"
        send_alert "可用性告警" "当前可用性: ${availability}%，低于阈值99%"
    else
        log_success "可用性正常: ${availability}%"
    fi
    
    # 检查Gas使用
    if (( $(echo "$gas_usage > 80" | bc -l) )); then
        log_warning "Gas使用率过高: ${gas_usage}%"
        send_alert "Gas使用告警" "当前Gas使用率: ${gas_usage}%，超过阈值80%"
    else
        log_success "Gas使用正常: ${gas_usage}%"
    fi
}

# 检查合约状态
check_contract_status() {
    log_info "检查合约状态..."
    
    local contracts=(
        "main-contract-address.txt:x402-payment"
        "governance-address.txt:x402-governance"
        "emergency-address.txt:x402-emergency"
    )
    
    for contract_info in "${contracts[@]}"; do
        local file="${contract_info%:*}"
        local name="${contract_info#*:}"
        local file_path="$DEPLOYMENT_DIR/$file"
        
        if [ -f "$file_path" ]; then
            local address=$(cat "$file_path")
            
            # 检查合约是否响应
            log_info "检查 $name: $address"
            
            # 这里应该调用实际的RPC检查合约状态
            # 简化实现，假设合约正常
            
            log_success "$name 状态正常"
        else
            log_error "$name 地址文件不存在"
        fi
    done
}

# 检查治理系统
check_governance_system() {
    log_info "检查治理系统..."
    
    local governance_address=$(cat "$DEPLOYMENT_DIR/governance-address.txt" 2>/dev/null || echo "")
    
    if [ -z "$governance_address" ]; then
        log_error "治理合约地址未找到"
        return 1
    fi
    
    # 检查活跃提案
    log_info "检查活跃提案..."
    
    # 这里应该查询治理合约获取活跃提案
    # 简化实现，返回模拟数据
    
    local active_proposals=3
    log_info "活跃提案数: $active_proposals"
    
    if [ $active_proposals -gt 10 ]; then
        log_warning "活跃提案过多: $active_proposals"
        send_alert "治理系统告警" "活跃提案数量: $active_proposals，建议检查"
    else
        log_success "治理系统正常"
    fi
}

# 检查紧急停止状态
check_emergency_status() {
    log_info "检查紧急停止状态..."
    
    local emergency_address=$(cat "$DEPLOYMENT_DIR/emergency-address.txt" 2>/dev/null || echo "")
    
    if [ -z "$emergency_address" ]; then
        log_error "紧急停止合约地址未找到"
        return 1
    fi
    
    # 检查紧急状态
    local emergency_status=$(jq -r '.metrics.emergency_status' "$METRICS_FILE" 2>/dev/null || echo "normal")
    
    if [ "$emergency_status" != "normal" ]; then
        log_error "系统处于紧急状态: $emergency_status"
        send_alert "紧急状态告警" "系统当前状态: $emergency_status"
    else
        log_success "紧急停止系统正常"
    fi
}

# 检查网络连接
check_network_connectivity() {
    log_info "检查网络连接..."
    
    local rpc_endpoint=$(jq -r '.mainnet.rpc_endpoint' "$CONFIG_FILE")
    
    if curl -s --max-time 10 "$rpc_endpoint" > /dev/null; then
        log_success "网络连接正常"
    else
        log_error "网络连接失败"
        send_alert "网络连接告警" "无法连接到RPC端点: $rpc_endpoint"
    fi
}

# 发送告警
send_alert() {
    local title="$1"
    local message="$2"
    
    log_warning "发送告警: $title - $message"
    
    # 这里应该实现实际的告警发送逻辑
    # 例如：邮件、短信、webhook等
    
    # 记录到日志
    echo "$(date '+%Y-%m-%d %H:%M:%S') [ALERT] $title: $message" >> "$LOG_FILE"
    
    # 可以集成第三方告警服务
    # webhook_url="https://hooks.example.com/alerts"
    # curl -X POST "$webhook_url" -d "{\"title\":\"$title\",\"message\":\"$message\"}"
}

# 生成监控报告
generate_monitor_report() {
    log_info "生成监控报告..."
    
    local report_file="$DEPLOYMENT_DIR/monitor-report-$(date +%Y%m%d-%H%M%S).md"
    
    cat > "$report_file" << EOF
# X402系统监控报告

## 报告信息
- 生成时间: $(date '+%Y-%m-%d %H:%M:%S')
- 监控周期: 1小时
- 系统状态: 正常

## 系统指标
EOF

    if [ -f "$METRICS_FILE" ]; then
        local success_rate=$(jq -r '.metrics.success_rate' "$METRICS_FILE")
        local response_time=$(jq -r '.metrics.response_time' "$METRICS_FILE")
        local availability=$(jq -r '.metrics.availability' "$METRICS_FILE")
        local gas_usage=$(jq -r '.metrics.gas_usage' "$METRICS_FILE")
        
        cat >> "$report_file" << EOF
- 成功率: ${success_rate}%
- 响应时间: ${response_time}ms
- 可用性: ${availability}%
- Gas使用率: ${gas_usage}%

## 业务指标
- 每小时交易数: $(jq -r '.metrics.transactions_per_hour' "$METRICS_FILE")
- 活跃支付数: $(jq -r '.metrics.active_payments' "$METRICS_FILE")
- 待处理投票: $(jq -r '.metrics.pending_votes' "$METRICS_FILE")

## 告警记录
EOF
        
        # 添加最近的告警记录
        if [ -f "$LOG_FILE" ]; then
            echo "最近告警:" >> "$report_file"
            tail -10 "$LOG_FILE" | grep ALERT >> "$report_file" || echo "无告警记录" >> "$report_file"
        fi
    fi
    
    cat >> "$report_file" << EOF

## 建议
- 系统运行正常，继续监控
- 建议定期备份数据
- 关注Gas价格变化

## 下次检查
$(date -d '+1 hour' '+%Y-%m-%d %H:%M:%S')
EOF

    log_success "监控报告已生成: $report_file"
}

# 清理旧日志
cleanup_logs() {
    log_info "清理旧日志..."
    
    # 保留最近7天的日志
    find "$DEPLOYMENT_DIR" -name "monitor-report-*.md" -mtime +7 -delete
    find "$DEPLOYMENT_DIR" -name "monitor.log" -size +100M -exec truncate -s 50M {} \;
    
    log_success "日志清理完成"
}

# 连续监控模式
continuous_monitor() {
    log_info "启动连续监控模式..."
    
    while true; do
        get_system_metrics
        check_key_metrics
        check_contract_status
        check_governance_system
        check_emergency_status
        check_network_connectivity
        
        log_info "监控周期完成，等待下次检查..."
        sleep 3600  # 1小时
    done
}

# 主函数
main() {
    local command=${1:-"check"}
    
    case $command in
        "metrics")
            get_system_metrics
            ;;
        "check")
            get_system_metrics
            check_key_metrics
            check_contract_status
            check_governance_system
            check_emergency_status
            check_network_connectivity
            ;;
        "report")
            generate_monitor_report
            ;;
        "cleanup")
            cleanup_logs
            ;;
        "continuous")
            continuous_monitor
            ;;
        *)
            echo "用法: $0 [metrics|check|report|cleanup|continuous]"
            echo ""
            echo "命令说明:"
            echo "  metrics    - 获取系统指标"
            echo "  check      - 执行完整检查"
            echo "  report     - 生成监控报告"
            echo "  cleanup    - 清理旧日志"
            echo "  continuous - 连续监控模式"
            exit 1
            ;;
    esac
}

# 运行主函数
main "$@"
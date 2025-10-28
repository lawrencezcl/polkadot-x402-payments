#!/bin/bash

# 资产管理合约主网监控脚本
# 使用方法: ./monitor.sh <contract_address> [rpc_endpoint]

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 日志函数
log_info() {
    echo -e "${BLUE}[$(date '+%Y-%m-%d %H:%M:%S')][INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')][SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')][WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')][ERROR]${NC} $1"
}

# 配置变量
CONTRACT_ADDRESS="$1"
RPC_ENDPOINT="${2:-wss://rpc.polkadot.io}"
LOG_FILE="monitor-$(date +%Y%m%d).log"
METRICS_FILE="metrics-$(date +%Y%m%d).json"
ALERT_WEBHOOK="${ALERT_WEBHOOK:-}"

# 检查参数
check_parameters() {
    if [ -z "$CONTRACT_ADDRESS" ]; then
        log_error "请提供合约地址"
        echo "使用方法: $0 <contract_address> [rpc_endpoint]"
        exit 1
    fi
    
    log_info "开始监控合约: $CONTRACT_ADDRESS"
    log_info "RPC 端点: $RPC_ENDPOINT"
    log_info "日志文件: $LOG_FILE"
    log_info "指标文件: $METRICS_FILE"
}

# 发送告警
send_alert() {
    local severity="$1"
    local message="$2"
    
    log_error "[$severity] $message"
    
    # 记录到日志
    echo "[$(date '+%Y-%m-%d %H:%M:%S')][$severity] $message" >> "$LOG_FILE"
    
    # 发送到 Slack (如果有配置)
    if [ -n "$ALERT_WEBHOOK" ]; then
        local payload=$(cat <<EOF
{
    "text": "[$severity] 资产管理合约告警",
    "attachments": [
        {
            "color": "$([ "$severity" = "CRITICAL" ] && echo "danger" || echo "warning")",
            "fields": [
                {
                    "title": "合约地址",
                    "value": "$CONTRACT_ADDRESS",
                    "short": true
                },
                {
                    "title": "时间",
                    "value": "$(date)",
                    "short": true
                },
                {
                    "title": "消息",
                    "value": "$message",
                    "short": false
                }
            ]
        }
    ]
}
EOF
)
        
        curl -X POST -H 'Content-type: application/json' \
            --data "$payload" \
            "$ALERT_WEBHOOK" \
            --max-time 10 > /dev/null 2>&1 || true
    fi
}

# 检查网络连接
check_network_connectivity() {
    local start_time=$(date +%s%3N)
    
    RESPONSE=$(curl -X POST "$RPC_ENDPOINT" \
        -H "Content-Type: application/json" \
        -d '{
            "jsonrpc": "2.0",
            "method": "system_version",
            "params": [],
            "id": 1
        }' \
        --max-time 5 2>/dev/null)
    
    local end_time=$(date +%s%3N)
    local response_time=$((end_time - start_time))
    
    if [ $? -eq 0 ] && [ -n "$RESPONSE" ]; then
        local version=$(echo "$RESPONSE" | jq -r '.result' 2>/dev/null || echo "unknown")
        log_success "网络连接正常 (响应时间: ${response_time}ms, 版本: $version)"
        
        # 记录指标
        echo '{"timestamp": "'$(date -Iseconds)'", "network_latency": '$response_time', "network_status": "online"}' >> "$METRICS_FILE"
        return 0
    else
        send_alert "WARNING" "网络连接异常 (RPC: $RPC_ENDPOINT)"
        echo '{"timestamp": "'$(date -Iseconds)'", "network_status": "offline"}' >> "$METRICS_FILE"
        return 1
    fi
}

# 检查合约状态
check_contract_status() {
    log_info "检查合约状态..."
    
    # 检查合约字节码
    CODE_RESPONSE=$(curl -X POST "$RPC_ENDPOINT" \
        -H "Content-Type: application/json" \
        -d '{
            "jsonrpc": "2.0",
            "method": "eth_getCode",
            "params": ["'$CONTRACT_ADDRESS'", "latest"],
            "id": 1
        }' 2>/dev/null)
    
    if [ $? -eq 0 ]; then
        local code=$(echo "$CODE_RESPONSE" | jq -r '.result' 2>/dev/null)
        if [ "$code" != "0x" ] && [ -n "$code" ]; then
            local code_length=${#code}
            log_success "合约字节码存在 (长度: $code_length)"
            
            # 检查合约是否响应
            STATUS_RESPONSE=$(curl -X POST "$RPC_ENDPOINT" \
                -H "Content-Type: application/json" \
                -d '{
                    "jsonrpc": "2.0",
                    "method": "eth_call",
                    "params": [
                        {
                            "to": "'$CONTRACT_ADDRESS'",
                            "data": "0x00000000"
                        },
                        "latest"
                    ],
                    "id": 1
                }' 2>/dev/null)
            
            if [ $? -eq 0 ]; then
                log_success "合约响应正常"
                echo '{"timestamp": "'$(date -Iseconds)'", "contract_status": "responsive", "code_length": '$code_length'}' >> "$METRICS_FILE"
                return 0
            else
                send_alert "WARNING" "合约无响应"
                echo '{"timestamp": "'$(date -Iseconds)'", "contract_status": "unresponsive"}' >> "$METRICS_FILE"
                return 1
            fi
        else
            send_alert "CRITICAL" "合约字节码不存在或为空"
            echo '{"timestamp": "'$(date -Iseconds)'", "contract_status": "no_bytecode"}' >> "$METRICS_FILE"
            return 1
        fi
    else
        send_alert "CRITICAL" "无法获取合约字节码"
        echo '{"timestamp": "'$(date -Iseconds)'", "contract_status": "error"}' >> "$METRICS_FILE"
        return 1
    fi
}

# 检查区块高度
check_block_height() {
    log_info "检查区块高度..."
    
    BLOCK_RESPONSE=$(curl -X POST "$RPC_ENDPOINT" \
        -H "Content-Type: application/json" \
        -d '{
            "jsonrpc": "2.0",
            "method": "eth_blockNumber",
            "params": [],
            "id": 1
        }' 2>/dev/null)
    
    if [ $? -eq 0 ]; then
        local block_height=$(echo "$BLOCK_RESPONSE" | jq -r '.result' 2>/dev/null)
        if [ -n "$block_height" ] && [ "$block_height" != "null" ]; then
            log_success "当前区块高度: $block_height"
            echo '{"timestamp": "'$(date -Iseconds)'", "block_height": "'$block_height'"}' >> "$METRICS_FILE"
            return 0
        else
            send_alert "WARNING" "无法获取区块高度"
            return 1
        fi
    else
        send_alert "WARNING" "RPC调用失败"
        return 1
    fi
}

# 检查交易活动
check_transaction_activity() {
    log_info "检查交易活动..."
    
    # 获取最新区块
    BLOCK_RESPONSE=$(curl -X POST "$RPC_ENDPOINT" \
        -H "Content-Type: application/json" \
        -d '{
            "jsonrpc": "2.0",
            "method": "eth_getBlockByNumber",
            "params": ["latest", false],
            "id": 1
        }' 2>/dev/null)
    
    if [ $? -eq 0 ]; then
        local tx_count=$(echo "$BLOCK_RESPONSE" | jq '.result.transactions | length' 2>/dev/null || echo "0")
        local gas_used=$(echo "$BLOCK_RESPONSE" | jq -r '.result.gasUsed' 2>/dev/null || echo "0")
        
        log_info "最新区块交易数: $tx_count, Gas使用: $gas_used"
        echo '{"timestamp": "'$(date -Iseconds)'", "tx_count": '$tx_count', "gas_used": "'$gas_used'"}' >> "$METRICS_FILE"
        
        # 检查异常高交易量
        if [ "$tx_count" -gt 100 ]; then
            send_alert "WARNING" "检测到异常高交易量: $tx_count"
        fi
        
        return 0
    else
        send_alert "WARNING" "无法获取区块信息"
        return 1
    fi
}

# 检查系统资源
check_system_resources() {
    log_info "检查系统资源..."
    
    # 检查CPU使用率
    local cpu_usage=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | awk -F'%' '{print $1}' 2>/dev/null || echo "0")
    
    # 检查内存使用率
    local memory_usage=$(free | grep Mem | awk '{printf "%.1f", $3/$2 * 100.0}' 2>/dev/null || echo "0")
    
    # 检查磁盘使用率
    local disk_usage=$(df -h . | awk 'NR==2 {print $5}' | sed 's/%//' 2>/dev/null || echo "0")
    
    log_info "CPU使用率: ${cpu_usage}%, 内存使用率: ${memory_usage}%, 磁盘使用率: ${disk_usage}%"
    echo '{"timestamp": "'$(date -Iseconds)'", "cpu_usage": '$cpu_usage', "memory_usage": '$memory_usage', "disk_usage": '$disk_usage'}' >> "$METRICS_FILE"
    
    # 检查资源使用是否过高
    if (( $(echo "$cpu_usage > 80" | bc -l 2>/dev/null || echo 0) )); then
        send_alert "WARNING" "CPU使用率过高: ${cpu_usage}%"
    fi
    
    if (( $(echo "$memory_usage > 80" | bc -l 2>/dev/null || echo 0) )); then
        send_alert "WARNING" "内存使用率过高: ${memory_usage}%"
    fi
    
    if [ "$disk_usage" -gt 80 ]; then
        send_alert "WARNING" "磁盘使用率过高: ${disk_usage}%"
    fi
}

# 生成监控报告
generate_monitoring_report() {
    log_info "生成监控报告..."
    
    local report_file="monitoring-report-$(date +%Y%m%d-%H%M%S).md"
    
    # 统计指标
    local total_checks=$(grep -c '"timestamp"' "$METRICS_FILE" 2>/dev/null || echo "0")
    local network_issues=$(grep -c '"network_status": "offline"' "$METRICS_FILE" 2>/dev/null || echo "0")
    local contract_issues=$(grep -c '"contract_status"' "$METRICS_FILE" 2>/dev/null || echo "0")
    
    cat > "$report_file" << EOF
# 资产管理合约监控报告

## 监控信息
- 监控时间: $(date)
- 合约地址: $CONTRACT_ADDRESS
- RPC 端点: $RPC_ENDPOINT
- 监控期间: $(date -d '1 hour ago' '+%Y-%m-%d %H:%M:%S') - $(date '+%Y-%m-%d %H:%M:%S')

## 监控统计
- 总检查次数: $total_checks
- 网络问题: $network_issues
- 合约问题: $contract_issues
- 可用性: $(( 100 - (network_issues + contract_issues) * 100 / total_checks ))%

## 最新指标
\`\`\`json
$(tail -20 "$METRICS_FILE" 2>/dev/null || echo "暂无数据")
\`\`\`

## 告警记录
\`\`\`log
$(tail -50 "$LOG_FILE" 2>/dev/null || echo "暂无告警")
\`\`\`

## 系统状态
- 网络连接: $(check_network_connectivity > /dev/null 2>&1 && echo "正常" || echo "异常")
- 合约状态: $(check_contract_status > /dev/null 2>&1 && echo "正常" || echo "异常")
- 区块同步: $(check_block_height > /dev/null 2>&1 && echo "正常" || echo "异常")

## 建议
1. 定期检查监控日志
2. 关注异常告警
3. 保持系统资源充足
4. 及时处理发现的问题

---
报告生成时间: $(date)
EOF
    
    log_success "监控报告已生成: $report_file"
}

# 持续监控模式
continuous_monitoring() {
    log_info "启动持续监控模式..."
    log_info "按 Ctrl+C 停止监控"
    
    local interval=60  # 监控间隔（秒）
    
    while true; do
        log_info "=== 开始监控轮次 ==="
        
        check_network_connectivity
        check_contract_status
        check_block_height
        check_transaction_activity
        check_system_resources
        
        log_info "=== 监控轮次完成，${interval}秒后进行下次检查 ==="
        sleep "$interval"
    done
}

# 单次检查模式
single_check() {
    log_info "执行单次检查..."
    
    local success=true
    
    check_network_connectivity || success=false
    check_contract_status || success=false
    check_block_height || success=false
    check_transaction_activity || success=false
    check_system_resources || success=false
    
    if [ "$success" = true ]; then
        log_success "所有检查项目通过"
        return 0
    else
        log_warning "部分检查项目失败，请查看日志"
        return 1
    fi
}

# 显示帮助信息
show_help() {
    echo "资产管理合约主网监控脚本"
    echo ""
    echo "使用方法:"
    echo "  $0 <contract_address> [rpc_endpoint] [mode]"
    echo ""
    echo "参数:"
    echo "  contract_address  合约地址（必需）"
    echo "  rpc_endpoint      RPC端点（可选，默认: wss://rpc.polkadot.io）"
    echo "  mode              模式：single（单次）或 continuous（持续，默认）"
    echo ""
    echo "环境变量:"
    echo "  ALERT_WEBHOOK     Slack告警Webhook URL"
    echo ""
    echo "示例:"
    echo "  $0 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY"
    echo "  $0 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY wss://polkadot.api.onfinality.io/public-ws"
    echo "  ALERT_WEBHOOK=https://hooks.slack.com/... $0 <contract_address> continuous"
}

# 主函数
main() {
    local mode="${3:-continuous}"
    
    case "$mode" in
        "single"|"check")
            check_parameters
            single_check
            ;;
        "continuous"|"monitor")
            check_parameters
            continuous_monitoring
            ;;
        "report")
            generate_monitoring_report
            ;;
        "help"|"-h"|"--help")
            show_help
            ;;
        *)
            log_error "未知模式: $mode"
            show_help
            exit 1
            ;;
    esac
}

# 信号处理
trap 'log_info "监控已停止"; exit 0' INT TERM

# 运行主函数
main "$@"
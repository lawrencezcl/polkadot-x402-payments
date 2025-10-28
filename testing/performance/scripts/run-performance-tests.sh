#!/bin/bash

# X402支付系统性能测试执行脚本

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置变量
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
REPORTS_DIR="$PROJECT_ROOT/reports"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
LOG_FILE="$REPORTS_DIR/performance_test_$TIMESTAMP.log"

# 创建报告目录
mkdir -p "$REPORTS_DIR"

# 日志函数
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

log_success() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] ✅ $1${NC}" | tee -a "$LOG_FILE"
}

log_warning() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] ⚠️  $1${NC}" | tee -a "$LOG_FILE"
}

log_error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ❌ $1${NC}" | tee -a "$LOG_FILE"
}

# 检查依赖
check_dependencies() {
    log "检查依赖项..."
    
    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装"
        exit 1
    fi
    
    if ! command -v npm &> /dev/null; then
        log_error "npm 未安装"
        exit 1
    fi
    
    # 检查必要的npm包
    local required_packages=("autocannon" "axios" "ws")
    for package in "${required_packages[@]}"; do
        if ! npm list "$package" &> /dev/null; then
            log_warning "安装缺失的包: $package"
            npm install "$package" --no-save
        fi
    done
    
    log_success "依赖项检查完成"
}

# 验证配置
validate_config() {
    log "验证配置文件..."
    
    local config_file="$PROJECT_ROOT/configs/performance-config.json"
    if [[ ! -f "$config_file" ]]; then
        log_error "配置文件不存在: $config_file"
        exit 1
    fi
    
    # 验证JSON格式
    if ! jq empty "$config_file" 2>/dev/null; then
        log_error "配置文件JSON格式错误"
        exit 1
    fi
    
    # 提取并验证URL
    local base_url=$(jq -r '.baseURL' "$config_file")
    local api_url=$(jq -r '.apiURL' "$config_file")
    
    if [[ -z "$base_url" || -z "$api_url" ]]; then
        log_error "配置文件中的URL不能为空"
        exit 1
    fi
    
    log_success "配置验证完成"
    log "目标URL: $base_url"
    log "API URL: $api_url"
}

# 预检查系统状态
pre_check() {
    log "执行预检查..."
    
    # 检查网络连接
    local base_url=$(jq -r '.baseURL' "$PROJECT_ROOT/configs/performance-config.json")
    if curl -s --head "$base_url" | head -n 1 | grep -q "200 OK"; then
        log_success "目标系统可访问"
    else
        log_warning "目标系统可能不可访问"
    fi
    
    # 检查磁盘空间
    local available_space=$(df "$PROJECT_ROOT" | awk 'NR==2 {print $4}')
    if [[ $available_space -lt 1048576 ]]; then  # 1GB in KB
        log_warning "可用磁盘空间不足 1GB"
    fi
    
    # 检查内存
    local memory_info=$(free -m | awk 'NR==2{printf "%.0f", $7}')
    if [[ $memory_info -lt 1000 ]]; then
        log_warning "可用内存不足 1GB"
    fi
    
    log_success "预检查完成"
}

# 运行性能测试
run_performance_tests() {
    log "开始执行性能测试..."
    
    local test_script="$PROJECT_ROOT/tests/performance-test-suite.js"
    
    if [[ ! -f "$test_script" ]]; then
        log_error "测试脚本不存在: $test_script"
        exit 1
    fi
    
    # 设置环境变量
    export NODE_ENV=performance_test
    export TEST_TIMESTAMP="$TIMESTAMP"
    
    # 执行测试
    log "执行测试套件..."
    if node "$test_script" 2>&1 | tee -a "$LOG_FILE"; then
        log_success "性能测试执行完成"
    else
        log_error "性能测试执行失败"
        return 1
    fi
}

# 生成测试报告
generate_reports() {
    log "生成测试报告..."
    
    local report_file="$REPORTS_DIR/performance_report_$TIMESTAMP.json"
    local html_report="$REPORTS_DIR/performance_report_$TIMESTAMP.html"
    
    # 如果测试脚本生成了报告文件，则复制并处理
    if [[ -f "$PROJECT_ROOT/performance_report.json" ]]; then
        cp "$PROJECT_ROOT/performance_report.json" "$report_file"
        
        # 生成HTML报告
        generate_html_report "$report_file" "$html_report"
        
        log_success "报告已生成:"
        log "  JSON报告: $report_file"
        log "  HTML报告: $html_report"
    else
        log_warning "未找到生成的报告文件"
    fi
}

# 生成HTML报告
generate_html_report() {
    local json_file="$1"
    local html_file="$2"
    
    cat > "$html_file" << EOF
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>X402支付系统性能测试报告</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 0 20px rgba(0,0,0,0.1); }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #007acc; padding-bottom: 20px; }
        .header h1 { color: #007acc; margin: 0; }
        .timestamp { color: #666; font-size: 14px; }
        .summary { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
        .summary h2 { margin: 0 0 15px 0; }
        .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; }
        .metric { background: rgba(255,255,255,0.1); padding: 15px; border-radius: 5px; text-align: center; }
        .metric-value { font-size: 24px; font-weight: bold; }
        .metric-label { font-size: 12px; opacity: 0.8; }
        .section { margin-bottom: 30px; }
        .section h3 { color: #333; border-left: 4px solid #007acc; padding-left: 15px; }
        .test-result { background: #f8f9fa; border: 1px solid #dee2e6; border-radius: 5px; padding: 15px; margin-bottom: 15px; }
        .test-name { font-weight: bold; color: #007acc; margin-bottom: 10px; }
        .test-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
        .metric-item { background: white; padding: 10px; border-radius: 3px; border: 1px solid #e9ecef; }
        .metric-item strong { color: #495057; }
        .status-pass { color: #28a745; }
        .status-fail { color: #dc3545; }
        .status-warning { color: #ffc107; }
        .recommendations { background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 5px; padding: 15px; }
        .recommendations h4 { color: #856404; margin-top: 0; }
        .recommendations ul { margin: 0; padding-left: 20px; }
        .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #dee2e6; color: #6c757d; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>X402支付系统性能测试报告</h1>
            <div class="timestamp">生成时间: $(date +'%Y-%m-%d %H:%M:%S')</div>
        </div>
        
        <div class="summary">
            <h2>测试概要</h2>
            <div class="metrics">
                <div class="metric">
                    <div class="metric-value" id="total-tests">-</div>
                    <div class="metric-label">总测试数</div>
                </div>
                <div class="metric">
                    <div class="metric-value" id="success-rate">-</div>
                    <div class="metric-label">成功率</div>
                </div>
                <div class="metric">
                    <div class="metric-value" id="overall-score">-</div>
                    <div class="metric-label">整体评分</div>
                </div>
                <div class="metric">
                    <div class="metric-value" id="test-duration">-</div>
                    <div class="metric-label">测试时长(秒)</div>
                </div>
            </div>
        </div>
        
        <div class="section">
            <h3>详细测试结果</h3>
            <div id="detailed-results">
                <!-- 动态生成内容 -->
            </div>
        </div>
        
        <div class="section">
            <h3>优化建议</h3>
            <div class="recommendations">
                <h4>性能优化建议</h4>
                <ul id="recommendations-list">
                    <!-- 动态生成内容 -->
                </ul>
            </div>
        </div>
        
        <div class="footer">
            <p>报告由X402支付系统性能测试套件自动生成</p>
        </div>
    </div>
    
    <script>
        // 从JSON文件加载数据并渲染
        fetch('$(basename "$json_file")')
            .then(response => response.json())
            .then(data => {
                renderReport(data);
            })
            .catch(error => {
                console.error('加载报告数据失败:', error);
                document.getElementById('detailed-results').innerHTML = '<p>加载报告数据失败</p>';
            });
        
        function renderReport(data) {
            // 渲染概要信息
            if (data.summary) {
                document.getElementById('total-tests').textContent = data.summary.totalTests;
                document.getElementById('success-rate').textContent = data.summary.successRate;
                document.getElementById('overall-score').textContent = data.summary.overallScore + '/100';
                document.getElementById('test-duration').textContent = data.metadata?.duration || 'N/A';
            }
            
            // 渲染详细结果
            const resultsContainer = document.getElementById('detailed-results');
            let html = '';
            
            Object.keys(data.results || {}).forEach(category => {
                const categoryData = data.results[category];
                html += \`<div class="test-result">
                    <div class="test-name">\${category}</div>
                    <div class="test-metrics">\`;
                
                Object.keys(categoryData).forEach(testName => {
                    const testData = categoryData[testName];
                    html += \`<div class="metric-item">
                        <strong>\${testName}</strong><br>\`;
                    
                    if (testData.error) {
                        html += \`<span class="status-fail">❌ 失败: \${testData.error}</span>\`;
                    } else {
                        if (testData.throughput) {
                            html += \`吞吐量: \${testData.throughput.average?.toFixed(2) || 'N/A'} req/sec<br>\`;
                        }
                        if (testData.latency) {
                            html += \`平均延迟: \${testData.latency.average?.toFixed(2) || 'N/A'}ms<br>\`;
                        }
                        if (testData.performance) {
                            html += \`<span class="\${getScoreClass(testData.performance.score)}">评分: \${testData.performance.score}/100</span>\`;
                        }
                    }
                    
                    html += '</div>';
                });
                
                html += '</div></div>';
            });
            
            resultsContainer.innerHTML = html;
            
            // 渲染建议
            const recommendationsContainer = document.getElementById('recommendations-list');
            if (data.recommendations && data.recommendations.length > 0) {
                recommendationsContainer.innerHTML = data.recommendations
                    .map(rec => \`<li>\${rec}</li>\`)
                    .join('');
            } else {
                recommendationsContainer.innerHTML = '<li>暂无建议</li>';
            }
        }
        
        function getScoreClass(score) {
            const numScore = parseFloat(score);
            if (numScore >= 80) return 'status-pass';
            if (numScore >= 60) return 'status-warning';
            return 'status-fail';
        }
    </script>
</body>
</html>
EOF

    log_success "HTML报告已生成: $html_file"
}

# 清理临时文件
cleanup() {
    log "清理临时文件..."
    
    # 删除可能的临时文件
    find "$PROJECT_ROOT" -name "*.tmp" -delete 2>/dev/null || true
    find "$PROJECT_ROOT" -name "*.log" -mtime +7 -delete 2>/dev/null || true
    
    log_success "清理完成"
}

# 显示帮助信息
show_help() {
    cat << EOF
X402支付系统性能测试执行脚本

用法: $0 [选项]

选项:
    -h, --help          显示此帮助信息
    -c, --check-only    仅执行预检查，不运行测试
    -v, --verbose       详细输出
    --no-cleanup        测试完成后不清理临时文件

示例:
    $0                  # 运行完整性能测试
    $0 --check-only     # 仅执行预检查
    $0 --verbose        # 详细输出模式

EOF
}

# 主函数
main() {
    local check_only=false
    local verbose=false
    local no_cleanup=false
    
    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -c|--check-only)
                check_only=true
                shift
                ;;
            -v|--verbose)
                verbose=true
                shift
                ;;
            --no-cleanup)
                no_cleanup=true
                shift
                ;;
            *)
                log_error "未知选项: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    # 设置详细模式
    if [[ "$verbose" == true ]]; then
        set -x
    fi
    
    log "🚀 X402支付系统性能测试开始"
    log "📁 项目根目录: $PROJECT_ROOT"
    log "📊 报告目录: $REPORTS_DIR"
    log "📝 日志文件: $LOG_FILE"
    
    # 执行预检查
    check_dependencies
    validate_config
    pre_check
    
    if [[ "$check_only" == true ]]; then
        log_success "预检查完成，退出"
        exit 0
    fi
    
    # 运行性能测试
    if run_performance_tests; then
        # 生成报告
        generate_reports
        
        # 清理
        if [[ "$no_cleanup" != true ]]; then
            cleanup
        fi
        
        log_success "🎉 性能测试流程完成"
        log "📋 查看详细报告: $REPORTS_DIR"
    else
        log_error "❌ 性能测试失败"
        exit 1
    fi
}

# 执行主函数
main "$@"
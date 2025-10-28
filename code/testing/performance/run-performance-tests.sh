#!/bin/bash

# X402支付系统性能基准测试执行脚本
# 用于运行完整的性能基准测试套件

set -e

# 配置变量
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPORTS_DIR="$SCRIPT_DIR/reports"
LOGS_DIR="$SCRIPT_DIR/logs"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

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

# 创建必要目录
create_directories() {
    log_info "创建必要的目录结构..."
    mkdir -p "$REPORTS_DIR"
    mkdir -p "$LOGS_DIR"
    log_success "目录创建完成"
}

# 检查依赖
check_dependencies() {
    log_info "检查系统依赖..."
    
    # 检查Node.js
    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装，请先安装 Node.js"
        exit 1
    fi
    
    # 检查npm
    if ! command -v npm &> /dev/null; then
        log_error "npm 未安装，请先安装 npm"
        exit 1
    fi
    
    log_success "依赖检查完成"
}

# 运行超快速测试
run_ultra_quick_test() {
    log_info "开始运行超快速性能测试..."
    
    cd "$SCRIPT_DIR"
    
    if [ -f "ultra-quick-test.js" ]; then
        timeout 60s node ultra-quick-test.js > "$LOGS_DIR/ultra_quick_test_$TIMESTAMP.log" 2>&1
        if [ $? -eq 0 ]; then
            log_success "超快速测试完成"
        else
            log_warning "超快速测试超时或失败"
        fi
    else
        log_error "超快速测试脚本不存在"
    fi
}

# 运行最小化测试
run_minimal_test() {
    log_info "开始运行最小化性能测试..."
    
    cd "$SCRIPT_DIR"
    
    if [ -f "minimal-test.js" ]; then
        timeout 120s node minimal-test.js > "$LOGS_DIR/minimal_test_$TIMESTAMP.log" 2>&1
        if [ $? -eq 0 ]; then
            log_success "最小化测试完成"
        else
            log_warning "最小化测试超时或失败"
        fi
    else
        log_error "最小化测试脚本不存在"
    fi
}

# 运行快速测试
run_quick_test() {
    log_info "开始运行快速性能测试..."
    
    cd "$SCRIPT_DIR"
    
    if [ -f "quick-benchmark.js" ]; then
        timeout 180s node quick-benchmark.js > "$LOGS_DIR/quick_test_$TIMESTAMP.log" 2>&1
        if [ $? -eq 0 ]; then
            log_success "快速测试完成"
        else
            log_warning "快速测试超时或失败"
        fi
    else
        log_error "快速测试脚本不存在"
    fi
}

# 运行综合测试
run_comprehensive_test() {
    log_info "开始运行综合性能基准测试..."
    
    cd "$SCRIPT_DIR"
    
    if [ -f "comprehensive-benchmark.js" ]; then
        timeout 300s node comprehensive-benchmark.js > "$LOGS_DIR/comprehensive_test_$TIMESTAMP.log" 2>&1
        if [ $? -eq 0 ]; then
            log_success "综合测试完成"
        else
            log_warning "综合测试超时或失败"
        fi
    else
        log_error "综合测试脚本不存在"
    fi
}

# 运行压力测试
run_stress_test() {
    log_info "开始运行压力测试..."
    
    cd "$SCRIPT_DIR"
    
    if [ -f "stress-testing-tools.js" ]; then
        timeout 240s node stress-testing-tools.js > "$LOGS_DIR/stress_test_$TIMESTAMP.log" 2>&1
        if [ $? -eq 0 ]; then
            log_success "压力测试完成"
        else
            log_warning "压力测试超时或失败"
        fi
    else
        log_error "压力测试脚本不存在"
    fi
}

# 运行网络测试
run_network_test() {
    log_info "开始运行网络性能测试..."
    
    cd "$SCRIPT_DIR"
    
    if [ -f "network-performance-test.js" ]; then
        timeout 180s node network-performance-test.js > "$LOGS_DIR/network_test_$TIMESTAMP.log" 2>&1
        if [ $? -eq 0 ]; then
            log_success "网络测试完成"
        else
            log_warning "网络测试超时或失败"
        fi
    else
        log_error "网络测试脚本不存在"
    fi
}

# 生成测试摘要
generate_test_summary() {
    log_info "生成测试摘要报告..."
    
    local summary_file="$REPORTS_DIR/test_summary_$TIMESTAMP.md"
    
    cat > "$summary_file" << EOF
# X402支付系统性能测试摘要报告

## 测试执行信息
- **测试时间**: $(date)
- **测试环境**: Production
- **测试执行人**: 自动化测试系统

## 测试结果概览

### 测试类型和状态
EOF

    # 检查各个测试的日志文件
    for test_type in ultra_quick minimal quick comprehensive stress network; do
        local log_file="$LOGS_DIR/${test_type}_test_$TIMESTAMP.log"
        if [ -f "$log_file" ]; then
            echo "- **${test_type}测试**: ✅ 完成" >> "$summary_file"
        else
            echo "- **${test_type}测试**: ❌ 未执行" >> "$summary_file"
        fi
    done

    cat >> "$summary_file" << EOF

## 生成的报告文件

### JSON格式报告
EOF

    # 列出生成的JSON报告
    find "$REPORTS_DIR" -name "*$TIMESTAMP*.json" -type f | while read -r file; do
        echo "- $(basename "$file")" >> "$summary_file"
    done

    cat >> "$summary_file" << EOF

### Markdown格式报告
EOF

    # 列出生成的Markdown报告
    find "$REPORTS_DIR" -name "*$TIMESTAMP*.md" -type f | while read -r file; do
        echo "- $(basename "$file")" >> "$summary_file"
    done

    cat >> "$summary_file" << EOF

## 日志文件

### 测试执行日志
EOF

    # 列出生成的日志文件
    find "$LOGS_DIR" -name "*$TIMESTAMP*.log" -type f | while read -r file; do
        echo "- $(basename "$file")" >> "$summary_file"
    done

    cat >> "$summary_file" << EOF

## 下一步建议

1. **查看详细报告**: 检查生成的JSON和Markdown报告文件
2. **分析性能数据**: 根据测试结果制定优化策略
3. **持续监控**: 建立定期性能测试机制
4. **优化实施**: 根据建议实施性能优化

---
*报告生成时间: $(date)*
EOF

    log_success "测试摘要报告已生成: $summary_file"
}

# 显示使用帮助
show_help() {
    echo "X402支付系统性能基准测试执行脚本"
    echo ""
    echo "使用方法:"
    echo "  $0 [选项]"
    echo ""
    echo "选项:"
    echo "  -h, --help              显示此帮助信息"
    echo "  -q, --quick             运行快速测试"
    echo "  -m, --minimal           运行最小化测试"
    echo "  -u, --ultra-quick       运行超快速测试"
    echo "  -c, --comprehensive     运行综合测试"
    echo "  -s, --stress            运行压力测试"
    echo "  -n, --network           运行网络测试"
    echo "  -a, --all               运行所有测试"
    echo "  --summary-only          仅生成测试摘要"
    echo ""
    echo "示例:"
    echo "  $0 --ultra-quick        # 运行超快速测试"
    echo "  $0 --all                # 运行所有测试"
    echo "  $0 -q -n                # 运行快速测试和网络测试"
}

# 主函数
main() {
    local run_ultra_quick=false
    local run_minimal=false
    local run_quick=false
    local run_comprehensive=false
    local run_stress=false
    local run_network=false
    local run_all=false
    local summary_only=false
    
    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_help
                exit 0
                ;;
            -q|--quick)
                run_quick=true
                shift
                ;;
            -m|--minimal)
                run_minimal=true
                shift
                ;;
            -u|--ultra-quick)
                run_ultra_quick=true
                shift
                ;;
            -c|--comprehensive)
                run_comprehensive=true
                shift
                ;;
            -s|--stress)
                run_stress=true
                shift
                ;;
            -n|--network)
                run_network=true
                shift
                ;;
            -a|--all)
                run_all=true
                shift
                ;;
            --summary-only)
                summary_only=true
                shift
                ;;
            *)
                log_error "未知选项: $1"
                show_help
                exit 1
                ;;
        esac
    done
    
    # 如果没有指定任何测试，运行超快速测试
    if [[ "$run_all" == false && "$run_ultra_quick" == false && "$run_minimal" == false && 
          "$run_quick" == false && "$run_comprehensive" == false && "$run_stress" == false && 
          "$run_network" == false ]]; then
        run_ultra_quick=true
    fi
    
    # 设置所有测试为true如果指定了--all
    if [[ "$run_all" == true ]]; then
        run_ultra_quick=true
        run_minimal=true
        run_quick=true
        run_comprehensive=true
        run_stress=true
        run_network=true
    fi
    
    # 开始执行测试
    log_info "X402支付系统性能基准测试开始"
    log_info "测试时间: $(date)"
    log_info "目标URL: https://lwh7x14jvxze.space.minimaxi.com"
    echo ""
    
    # 创建目录和检查依赖
    create_directories
    check_dependencies
    
    echo ""
    
    # 运行指定的测试
    if [[ "$run_ultra_quick" == true ]]; then
        run_ultra_quick_test
        echo ""
    fi
    
    if [[ "$run_minimal" == true ]]; then
        run_minimal_test
        echo ""
    fi
    
    if [[ "$run_quick" == true ]]; then
        run_quick_test
        echo ""
    fi
    
    if [[ "$run_comprehensive" == true ]]; then
        run_comprehensive_test
        echo ""
    fi
    
    if [[ "$run_stress" == true ]]; then
        run_stress_test
        echo ""
    fi
    
    if [[ "$run_network" == true ]]; then
        run_network_test
        echo ""
    fi
    
    # 生成测试摘要
    if [[ "$summary_only" == false ]]; then
        generate_test_summary
        echo ""
    fi
    
    log_success "性能基准测试执行完成"
    log_info "详细报告请查看: $REPORTS_DIR"
    log_info "执行日志请查看: $LOGS_DIR"
}

# 执行主函数
main "$@"
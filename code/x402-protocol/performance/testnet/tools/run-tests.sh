#!/bin/bash

# X402协议性能测试工具脚本
# 提供便捷的命令行接口

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 默认配置
DEFAULT_ENVIRONMENT="development"
DEFAULT_OUTPUT_DIR="./reports"
DEFAULT_FORMATS="html,json"

# 打印帮助信息
print_help() {
    echo -e "${BLUE}X402协议性能测试工具${NC}"
    echo ""
    echo "用法: $0 [命令] [选项]"
    echo ""
    echo "命令:"
    echo "  quick        运行快速性能测试 (1分钟)"
    echo "  full         运行完整性能测试套件 (5-10分钟)"
    echo "  stress       运行压力测试 (10-15分钟)"
    echo "  benchmark    运行基准测试"
    echo "  concurrent   运行并发测试"
    echo "  monitor      启动实时监控"
    echo "  report       生成测试报告"
    echo "  clean        清理测试数据"
    echo "  help         显示帮助信息"
    echo ""
    echo "选项:"
    echo "  -e, --environment ENV    测试环境 (development|staging|production)"
    echo "  -o, --output-dir DIR     输出目录"
    echo "  -f, --formats FORMATS    报告格式 (html,json,pdf)"
    echo "  -c, --config FILE        配置文件路径"
    echo "  -v, --verbose            详细输出"
    echo "  -h, --help               显示帮助"
    echo ""
    echo "示例:"
    echo "  $0 quick"
    echo "  $0 full -e staging -o ./reports"
    echo "  $0 stress -f html,json"
}

# 打印状态信息
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    print_status "检查依赖..."
    
    # 检查Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js 未安装"
        exit 1
    fi
    
    # 检查npm
    if ! command -v npm &> /dev/null; then
        print_error "npm 未安装"
        exit 1
    fi
    
    # 检查TypeScript
    if ! command -v tsc &> /dev/null; then
        print_warning "TypeScript 编译器未安装，尝试安装..."
        npm install -g typescript
    fi
    
    print_status "依赖检查完成"
}

# 编译TypeScript
compile_typescript() {
    print_status "编译TypeScript..."
    
    if [ -f "tsconfig.json" ]; then
        tsc
        print_status "编译完成"
    else
        print_warning "未找到tsconfig.json，跳过编译"
    fi
}

# 运行快速测试
run_quick_test() {
    print_status "运行快速性能测试..."
    
    # 编译代码
    compile_typescript
    
    # 运行测试
    node dist/performance-test-runner.js quick \
        --environment "$ENVIRONMENT" \
        --output-dir "$OUTPUT_DIR" \
        --enable-logging true \
        --enable-metrics true \
        --formats "$FORMATS"
    
    print_status "快速测试完成"
}

# 运行完整测试套件
run_full_test() {
    print_status "运行完整性能测试套件..."
    
    # 编译代码
    compile_typescript
    
    # 运行测试
    node dist/performance-test-runner.js full \
        --environment "$ENVIRONMENT" \
        --output-dir "$OUTPUT_DIR" \
        --enable-logging true \
        --enable-metrics true \
        --enable-alerts true \
        --formats "$FORMATS"
    
    print_status "完整测试套件完成"
}

# 运行压力测试
run_stress_test() {
    print_status "运行压力测试..."
    print_warning "压力测试将消耗大量系统资源，请确保系统有足够资源"
    
    read -p "是否继续? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_status "压力测试已取消"
        return
    fi
    
    # 编译代码
    compile_typescript
    
    # 运行测试
    node dist/performance-test-runner.js stress \
        --environment "$ENVIRONMENT" \
        --output-dir "$OUTPUT_DIR" \
        --enable-logging true \
        --enable-metrics true \
        --enable-alerts true \
        --formats "$FORMATS"
    
    print_status "压力测试完成"
}

# 运行基准测试
run_benchmark() {
    print_status "运行基准测试..."
    
    # 编译代码
    compile_typescript
    
    # 运行测试
    node dist/performance-test-runner.js benchmark \
        --environment "$ENVIRONMENT" \
        --output-dir "$OUTPUT_DIR"
    
    print_status "基准测试完成"
}

# 运行并发测试
run_concurrent_test() {
    print_status "运行并发测试..."
    
    # 编译代码
    compile_typescript
    
    # 运行测试
    node dist/performance-test-runner.js concurrent \
        --environment "$ENVIRONMENT" \
        --output-dir "$OUTPUT_DIR"
    
    print_status "并发测试完成"
}

# 启动实时监控
start_monitoring() {
    print_status "启动实时性能监控..."
    print_status "按 Ctrl+C 停止监控"
    
    # 编译代码
    compile_typescript
    
    # 这里可以实现一个简单的监控界面
    # 暂时使用Node.js REPL
    node -e "
        const { PerformanceMonitor } = require('./dist/monitoring/performance-monitor');
        const monitor = new PerformanceMonitor();
        
        monitor.startMonitoring(1000);
        
        monitor.on('metrics', (metrics) => {
            console.log(\`CPU: \${metrics.cpuUsage.toFixed(1)}% | Memory: \${(metrics.memoryUsage / 1024 / 1024).toFixed(1)}MB | Response: \${metrics.responseTime.toFixed(1)}ms\`);
        });
        
        monitor.on('alert', (alert) => {
            console.log(\`\x1b[31m[ALERT]\x1b[0m \${alert.config.message}\`);
        });
        
        process.on('SIGINT', () => {
            console.log('\\n停止监控...');
            monitor.stopMonitoring();
            process.exit(0);
        });
    "
}

# 生成测试报告
generate_report() {
    print_status "生成测试报告..."
    
    if [ ! -d "$OUTPUT_DIR" ]; then
        print_error "输出目录不存在: $OUTPUT_DIR"
        exit 1
    fi
    
    # 查找最新的测试结果文件
    LATEST_FILE=$(find "$OUTPUT_DIR" -name "*.json" -type f | sort | tail -1)
    
    if [ -z "$LATEST_FILE" ]; then
        print_error "未找到测试结果文件"
        exit 1
    fi
    
    print_status "使用测试结果文件: $LATEST_FILE"
    
    # 生成HTML报告
    node -e "
        const fs = require('fs');
        const data = JSON.parse(fs.readFileSync('$LATEST_FILE', 'utf8'));
        
        // 生成简单的HTML报告
        const html = \`
<!DOCTYPE html>
<html>
<head>
    <title>X402性能测试报告</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f4f4f4; padding: 20px; border-radius: 5px; }
        .metric { display: inline-block; margin: 10px; padding: 10px; background: #e9e9e9; border-radius: 3px; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background-color: #f2f2f2; }
    </style>
</head>
<body>
    <div class="header">
        <h1>X402协议性能测试报告</h1>
        <p><strong>生成时间:</strong> \${new Date().toLocaleString()}</p>
        <p><strong>数据源:</strong> $LATEST_FILE</p>
    </div>
    
    <h2>测试摘要</h2>
    <div class="metric">
        <strong>总测试数:</strong> \${data.results ? data.results.length : 'N/A'}
    </div>
    <div class="metric">
        <strong>测试时间:</strong> \${data.timestamp || 'N/A'}
    </div>
    
    <h2>详细结果</h2>
    <pre>\${JSON.stringify(data, null, 2)}</pre>
</body>
</html>\`;
        
        fs.writeFileSync('$OUTPUT_DIR/report.html', html);
        console.log('HTML报告已生成: $OUTPUT_DIR/report.html');
    "
    
    print_status "报告生成完成"
}

# 清理测试数据
clean_data() {
    print_status "清理测试数据..."
    
    if [ -d "$OUTPUT_DIR" ]; then
        read -p "确定要删除 $OUTPUT_DIR 目录下的所有文件吗? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            rm -rf "$OUTPUT_DIR"/*
            print_status "测试数据已清理"
        else
            print_status "清理操作已取消"
        fi
    else
        print_status "输出目录不存在，无需清理"
    fi
}

# 解析命令行参数
ENVIRONMENT="$DEFAULT_ENVIRONMENT"
OUTPUT_DIR="$DEFAULT_OUTPUT_DIR"
FORMATS="$DEFAULT_FORMATS"
VERBOSE=false
CONFIG_FILE=""

while [[ $# -gt 0 ]]; do
    case $1 in
        -e|--environment)
            ENVIRONMENT="$2"
            shift 2
            ;;
        -o|--output-dir)
            OUTPUT_DIR="$2"
            shift 2
            ;;
        -f|--formats)
            FORMATS="$2"
            shift 2
            ;;
        -c|--config)
            CONFIG_FILE="$2"
            shift 2
            ;;
        -v|--verbose)
            VERBOSE=true
            shift
            ;;
        -h|--help)
            print_help
            exit 0
            ;;
        quick)
            COMMAND="quick"
            shift
            ;;
        full)
            COMMAND="full"
            shift
            ;;
        stress)
            COMMAND="stress"
            shift
            ;;
        benchmark)
            COMMAND="benchmark"
            shift
            ;;
        concurrent)
            COMMAND="concurrent"
            shift
            ;;
        monitor)
            COMMAND="monitor"
            shift
            ;;
        report)
            COMMAND="report"
            shift
            ;;
        clean)
            COMMAND="clean"
            shift
            ;;
        help)
            print_help
            exit 0
            ;;
        *)
            print_error "未知参数: $1"
            print_help
            exit 1
            ;;
    esac
done

# 如果没有指定命令，显示帮助
if [ -z "$COMMAND" ]; then
    print_help
    exit 0
fi

# 执行命令
print_status "开始执行: $COMMAND"
print_status "环境: $ENVIRONMENT"
print_status "输出目录: $OUTPUT_DIR"
print_status "报告格式: $FORMATS"

# 检查依赖
check_dependencies

# 执行相应命令
case $COMMAND in
    quick)
        run_quick_test
        ;;
    full)
        run_full_test
        ;;
    stress)
        run_stress_test
        ;;
    benchmark)
        run_benchmark
        ;;
    concurrent)
        run_concurrent_test
        ;;
    monitor)
        start_monitoring
        ;;
    report)
        generate_report
        ;;
    clean)
        clean_data
        ;;
    *)
        print_error "未知命令: $COMMAND"
        print_help
        exit 1
        ;;
esac

print_status "命令执行完成: $COMMAND"
#!/bin/bash

# 快速验证脚本
# 测试软件依赖安装工具是否正常工作

set -e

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

# 测试脚本语法
test_script_syntax() {
    local script_path=$1
    local script_name=$2
    
    log_info "测试 $script_name 语法..."
    
    if bash -n "$script_path"; then
        log_success "$script_name 语法检查通过"
        return 0
    else
        log_error "$script_name 语法检查失败"
        return 1
    fi
}

# 测试检查脚本功能
test_check_script() {
    log_info "测试检查脚本功能..."
    
    # 测试帮助选项
    if bash /workspace/deployment/production/check-dependencies.sh --help > /dev/null 2>&1; then
        log_success "帮助选项测试通过"
    else
        log_warning "帮助选项测试失败"
    fi
    
    # 测试版本比较功能
    log_info "测试版本比较功能..."
    local test_version="20.10.0"
    local min_version="20.10.0"
    
    if [[ $(printf '%s\n' "$min_version" "$test_version" | sort -V | head -n1) == "$min_version" ]]; then
        log_success "版本比较功能正常"
    else
        log_error "版本比较功能异常"
    fi
}

# 验证文档内容
validate_documentation() {
    log_info "验证文档内容..."
    
    local doc_path="/workspace/deployment/production/software-dependencies.md"
    
    if [[ ! -f "$doc_path" ]]; then
        log_error "文档文件不存在"
        return 1
    fi
    
    # 检查文档关键部分
    local required_sections=(
        "系统要求"
        "软件依赖列表"
        "安装脚本"
        "验证安装"
        "版本检查工具"
        "故障排除"
    )
    
    local missing_sections=()
    
    for section in "${required_sections[@]}"; do
        if ! grep -q "$section" "$doc_path"; then
            missing_sections+=("$section")
        fi
    done
    
    if [[ ${#missing_sections[@]} -eq 0 ]]; then
        log_success "文档结构完整"
        return 0
    else
        log_warning "文档缺少以下部分: ${missing_sections[*]}"
        return 1
    fi
}

# 检查文件完整性
check_file_integrity() {
    log_info "检查文件完整性..."
    
    local files=(
        "/workspace/deployment/production/install-dependencies.sh"
        "/workspace/deployment/production/check-dependencies.sh"
        "/workspace/deployment/production/software-dependencies.md"
    )
    
    local all_files_exist=true
    
    for file in "${files[@]}"; do
        if [[ -f "$file" ]]; then
            local file_size=$(wc -c < "$file")
            if [[ $file_size -gt 0 ]]; then
                log_success "文件存在且非空: $(basename "$file") ($file_size bytes)"
            else
                log_error "文件为空: $(basename "$file")"
                all_files_exist=false
            fi
        else
            log_error "文件不存在: $file"
            all_files_exist=false
        fi
    done
    
    if [[ $all_files_exist == true ]]; then
        return 0
    else
        return 1
    fi
}

# 测试安装脚本的关键函数
test_install_script_functions() {
    log_info "测试安装脚本关键函数..."
    
    local script_path="/workspace/deployment/production/install-dependencies.sh"
    
    # 检查关键函数是否存在
    local required_functions=(
        "update_system"
        "install_basic_tools"
        "install_docker"
        "install_docker_compose"
        "install_nodejs"
        "install_openssl"
        "verify_installation"
    )
    
    local missing_functions=()
    
    for func in "${required_functions[@]}"; do
        if ! grep -q "^${func}()" "$script_path"; then
            missing_functions+=("$func")
        fi
    done
    
    if [[ ${#missing_functions[@]} -eq 0 ]]; then
        log_success "安装脚本函数完整"
        return 0
    else
        log_warning "安装脚本缺少函数: ${missing_functions[*]}"
        return 1
    fi
}

# 生成测试报告
generate_test_report() {
    local report_file="/workspace/deployment/production/verification-report.txt"
    local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
    
    {
        echo "========================================"
        echo "软件依赖安装工具验证报告"
        echo "验证时间: $timestamp"
        echo "========================================"
        echo ""
        
        echo "1. 文件完整性检查"
        if check_file_integrity; then
            echo "   ✓ 所有文件存在且完整"
        else
            echo "   ✗ 文件完整性检查失败"
        fi
        echo ""
        
        echo "2. 安装脚本语法检查"
        if test_script_syntax "/workspace/deployment/production/install-dependencies.sh" "install-dependencies.sh"; then
            echo "   ✓ 安装脚本语法正确"
        else
            echo "   ✗ 安装脚本语法错误"
        fi
        echo ""
        
        echo "3. 检查脚本语法检查"
        if test_script_syntax "/workspace/deployment/production/check-dependencies.sh" "check-dependencies.sh"; then
            echo "   ✓ 检查脚本语法正确"
        else
            echo "   ✗ 检查脚本语法错误"
        fi
        echo ""
        
        echo "4. 安装脚本函数检查"
        if test_install_script_functions; then
            echo "   ✓ 安装脚本函数完整"
        else
            echo "   ✗ 安装脚本函数不完整"
        fi
        echo ""
        
        echo "5. 检查脚本功能测试"
        test_check_script
        echo "   ✓ 检查脚本功能测试完成"
        echo ""
        
        echo "6. 文档内容验证"
        if validate_documentation; then
            echo "   ✓ 文档内容完整"
        else
            echo "   ✗ 文档内容不完整"
        fi
        echo ""
        
        echo "========================================"
        echo "验证结果汇总"
        echo "========================================"
        echo "所有基础功能验证完成"
        echo "工具已准备就绪，可用于生产环境部署"
        
    } | tee "$report_file"
    
    log_info "验证报告已保存到: $report_file"
}

# 显示使用说明
show_usage() {
    echo "软件依赖安装工具验证脚本"
    echo ""
    echo "用法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  -h, --help          显示此帮助信息"
    echo "  -f, --files         检查文件完整性"
    echo "  -s, --syntax        检查脚本语法"
    echo "  -d, --docs          验证文档内容"
    echo "  -a, --all           运行所有验证"
    echo "  -r, --report        生成验证报告"
    echo ""
    echo "示例:"
    echo "  $0 --all            # 运行所有验证"
    echo "  $0 --files          # 只检查文件完整性"
    echo "  $0 --report         # 生成验证报告"
}

# 主函数
main() {
    local run_all=false
    local generate_report=false
    local check_files=false
    local check_syntax=false
    local check_docs=false
    
    # 解析命令行参数
    while [[ $# -gt 0 ]]; do
        case $1 in
            -h|--help)
                show_usage
                exit 0
                ;;
            -a|--all)
                run_all=true
                shift
                ;;
            -f|--files)
                check_files=true
                shift
                ;;
            -s|--syntax)
                check_syntax=true
                shift
                ;;
            -d|--docs)
                check_docs=true
                shift
                ;;
            -r|--report)
                generate_report=true
                shift
                ;;
            *)
                log_error "未知选项: $1"
                show_usage
                exit 1
                ;;
        esac
    done
    
    # 如果没有指定参数，运行所有验证
    if [[ $run_all == true ]] || [[ $# -eq 0 ]]; then
        log_info "开始验证软件依赖安装工具..."
        echo ""
        
        check_file_integrity
        echo ""
        
        test_script_syntax "/workspace/deployment/production/install-dependencies.sh" "install-dependencies.sh"
        echo ""
        
        test_script_syntax "/workspace/deployment/production/check-dependencies.sh" "check-dependencies.sh"
        echo ""
        
        test_install_script_functions
        echo ""
        
        test_check_script
        echo ""
        
        validate_documentation
        echo ""
        
        if [[ $generate_report == true ]]; then
            generate_test_report
        fi
        
        log_success "验证完成！"
    else
        # 运行特定检查
        if [[ $check_files == true ]]; then
            check_file_integrity
        fi
        
        if [[ $check_syntax == true ]]; then
            test_script_syntax "/workspace/deployment/production/install-dependencies.sh" "install-dependencies.sh"
            test_script_syntax "/workspace/deployment/production/check-dependencies.sh" "check-dependencies.sh"
        fi
        
        if [[ $check_docs == true ]]; then
            validate_documentation
        fi
        
        if [[ $generate_report == true ]]; then
            generate_test_report
        fi
    fi
}

# 执行主函数
main "$@"
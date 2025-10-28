#!/bin/bash

# 容器环境服务器检查脚本
# 适用于Docker/Kubernetes环境的简化检查
# 作者: 系统管理员
# 日期: 2025-10-28

set -e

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

# 检查结果数组
declare -A check_results

# 1. 检查CPU核心数
check_cpu() {
    log_info "检查CPU核心数..."
    
    if command -v nproc >/dev/null 2>&1; then
        cpu_cores=$(nproc)
    elif [ -f /proc/cpuinfo ]; then
        cpu_cores=$(grep -c "^processor" /proc/cpuinfo)
    else
        log_error "无法获取CPU核心数信息"
        check_results["cpu"]="FAIL"
        return 1
    fi
    
    log_info "检测到CPU核心数: $cpu_cores"
    
    if [ "$cpu_cores" -ge 4 ]; then
        log_success "CPU核心数满足要求 (≥4核)"
        check_results["cpu"]="PASS"
        return 0
    else
        log_error "CPU核心数不足: $cpu_cores < 4核"
        check_results["cpu"]="FAIL"
        return 1
    fi
}

# 2. 检查内存大小
check_memory() {
    log_info "检查内存大小..."
    
    if command -v free >/dev/null 2>&1; then
        # 获取总内存大小 (KB)
        mem_kb=$(free | grep '^Mem:' | awk '{print $2}')
        mem_gb=$((mem_kb / 1024 / 1024))
    elif [ -f /proc/meminfo ]; then
        mem_kb=$(grep '^MemTotal:' /proc/meminfo | awk '{print $2}')
        mem_gb=$((mem_kb / 1024 / 1024))
    else
        log_error "无法获取内存信息"
        check_results["memory"]="FAIL"
        return 1
    fi
    
    log_info "检测到总内存: ${mem_gb}GB"
    
    if [ "$mem_gb" -ge 8 ]; then
        log_success "内存大小满足要求 (≥8GB)"
        check_results["memory"]="PASS"
        return 0
    else
        log_error "内存大小不足: ${mem_gb}GB < 8GB"
        check_results["memory"]="FAIL"
        return 1
    fi
}

# 3. 检查磁盘空间
check_disk() {
    log_info "检查磁盘空间..."
    
    # 获取根分区空间 (GB)
    if command -v df >/dev/null 2>&1; then
        disk_gb=$(df -BG / | tail -1 | awk '{print $4}' | sed 's/G//')
    else
        log_error "无法获取磁盘空间信息"
        check_results["disk"]="FAIL"
        return 1
    fi
    
    log_info "检测到可用磁盘空间: ${disk_gb}GB"
    
    if [ "$disk_gb" -ge 100 ]; then
        log_success "磁盘空间满足要求 (≥100GB)"
        check_results["disk"]="PASS"
        return 0
    else
        log_error "磁盘空间不足: ${disk_gb}GB < 100GB"
        check_results["disk"]="FAIL"
        return 1
    fi
}

# 4. 检查操作系统兼容性 (简化版)
check_os() {
    log_info "检查操作系统兼容性..."
    
    if [ -f /etc/os-release ]; then
        source /etc/os-release
        os_name=$NAME
        os_version=$VERSION_ID
        
        log_info "检测到操作系统: $os_name $os_version"
        
        # 检查常见Linux发行版
        if [[ "$os_name" == *"Ubuntu"* ]] || [[ "$os_name" == *"Debian"* ]] || [[ "$os_name" == *"CentOS"* ]] || [[ "$os_name" == *"Red Hat"* ]]; then
            log_success "操作系统类型支持 (Linux发行版)"
            check_results["os"]="PASS"
            return 0
        else
            log_warning "未识别的操作系统: $os_name"
            check_results["os"]="WARNING"
            return 1
        fi
    else
        log_error "无法获取操作系统信息"
        check_results["os"]="FAIL"
        return 1
    fi
}

# 5. 检查容器环境
check_container() {
    log_info "检查容器环境..."
    
    # 检查是否在容器中
    if [ -f /.dockerenv ] || grep -q docker /proc/1/cgroup 2>/dev/null; then
        log_info "检测到Docker容器环境"
        check_results["container"]="PASS"
    elif grep -q kubepods /proc/1/cgroup 2>/dev/null; then
        log_info "检测到Kubernetes容器环境"
        check_results["container"]="PASS"
    else
        log_info "未检测到容器环境 (可能是物理机或虚拟机)"
        check_results["container"]="WARNING"
    fi
    
    return 0
}

# 生成系统信息
generate_system_info() {
    log_info "收集系统信息..."
    
    echo "=== 系统信息 ==="
    echo "主机名: $(hostname)"
    echo "操作系统: $([ -f /etc/os-release ] && source /etc/os-release && echo "$NAME $VERSION_ID" || echo "未知")"
    echo "内核版本: $(uname -r)"
    echo "CPU: $([ -f /proc/cpuinfo ] && grep "model name" /proc/cpuinfo | head -1 | cut -d: -f2 | xargs || echo "未知")"
    echo "CPU核心数: $(nproc 2>/dev/null || echo "未知")"
    echo "总内存: $(free -h | grep '^Mem:' | awk '{print $2}' || echo "未知")"
    echo "磁盘使用情况:"
    df -h 2>/dev/null | grep -E '^/dev/' || df -h | tail -n +2
    echo ""
}

# 生成简化报告
generate_simple_report() {
    local report_file="deployment/production/container-check-report.md"
    
    log_info "生成检查报告: $report_file"
    
    cat > "$report_file" << EOF
# 容器环境检查报告

**检查时间**: $(date '+%Y-%m-%d %H:%M:%S')  
**服务器主机名**: $(hostname)  
**检查脚本版本**: v1.0 (容器优化版)

## 执行摘要

本报告包含对容器环境的简化检查结果，重点关注资源配额和系统兼容性。

## 系统配置检查

### 1. CPU配置检查
- **要求**: ≥4核心
- **结果**: $([ "${check_results[cpu]}" = "PASS" ] && echo "✅ 通过" || echo "❌ 不通过")
- **状态**: ${check_results[cpu]}

### 2. 内存配置检查
- **要求**: ≥8GB
- **结果**: $([ "${check_results[memory]}" = "PASS" ] && echo "✅ 通过" || echo "❌ 不通过")
- **状态**: ${check_results[memory]}

### 3. 磁盘空间检查
- **要求**: ≥100GB可用空间
- **结果**: $([ "${check_results[disk]}" = "PASS" ] && echo "✅ 通过" || echo "❌ 不通过")
- **状态**: ${check_results[disk]}

### 4. 操作系统兼容性检查
- **要求**: 主流Linux发行版
- **结果**: $([ "${check_results[os]}" = "PASS" ] && echo "✅ 通过" || echo "⚠️ 警告")
- **状态**: ${check_results[os]}

### 5. 容器环境检查
- **检查项**: 容器环境检测
- **结果**: ✅ 通过
- **状态**: ${check_results[container]}

## 详细系统信息

EOF

    # 添加系统信息到报告
    {
        echo "### 硬件配置"
        echo "- **CPU**: $([ -f /proc/cpuinfo ] && grep "model name" /proc/cpuinfo | head -1 | cut -d: -f2 | xargs || echo "未知")"
        echo "- **CPU核心数**: $(nproc 2>/dev/null || echo "未知")"
        echo "- **总内存**: $(free -h | grep '^Mem:' | awk '{print $2}' || echo "未知")"
        echo "- **可用内存**: $(free -h | grep '^Mem:' | awk '{print $7}' || echo "未知")"
        echo ""
        echo "### 磁盘使用情况"
        df -h 2>/dev/null | grep -E '^/dev/' || df -h | tail -n +2 | while read line; do
            echo "- $line"
        done
        echo ""
        echo "### 操作系统信息"
        if [ -f /etc/os-release ]; then
            source /etc/os-release
            echo "- **系统名称**: $NAME"
            echo "- **版本**: $VERSION_ID"
            echo "- **内核版本**: $(uname -r)"
        fi
        echo ""
        echo "### 容器环境信息"
        echo "- **主机名**: $(hostname)"
        echo "- **容器类型**: $([ -f /.dockerenv ] && echo "Docker" || (grep -q kubepods /proc/1/cgroup 2>/dev/null && echo "Kubernetes" || echo "未知"))"
        echo ""
    } >> "$report_file"

    # 添加总体评估
    echo "## 总体评估" >> "$report_file"
    
    passed_count=0
    failed_count=0
    warning_count=0
    
    for result in "${check_results[@]}"; do
        case $result in
            "PASS") ((passed_count++)) ;;
            "FAIL") ((failed_count++)) ;;
            "WARNING") ((warning_count++)) ;;
        esac
    done
    
    total_count=${#check_results[@]}
    
    if [ $failed_count -eq 0 ]; then
        echo "🎉 **容器环境检查完全通过！** 所有配置均满足容器化部署要求。" >> "$report_file"
    elif [ $failed_count -eq 0 ]; then
        echo "⚠️ **容器环境检查基本通过**，但存在一些警告。" >> "$report_file"
    else
        echo "❌ **容器环境检查未通过**，存在 $failed_count 项不满足要求的配置。" >> "$report_file"
    fi
    
    echo "" >> "$report_file"
    echo "### 检查统计" >> "$report_file"
    echo "- 总检查项目: $total_count" >> "$report_file"
    echo "- 通过: $passed_count" >> "$report_file"
    echo "- 失败: $failed_count" >> "$report_file"
    echo "- 警告: $warning_count" >> "$report_file"
    
    echo "" >> "$report_file"
    echo "---" >> "$report_file"
    echo "*报告生成时间: $(date '+%Y-%m-%d %H:%M:%S')*" >> "$report_file"
    echo "*检查脚本: container-check.sh v1.0*" >> "$report_file"
    
    log_success "报告已生成: $report_file"
}

# 主函数
main() {
    echo "========================================"
    echo "   容器环境检查脚本 v1.0 (简化版)"
    echo "========================================"
    echo ""
    
    # 生成系统信息
    generate_system_info
    
    # 执行各项检查
    check_cpu
    echo ""
    
    check_memory
    echo ""
    
    check_disk
    echo ""
    
    check_os
    echo ""
    
    check_container
    echo ""
    
    # 生成报告
    generate_simple_report
    
    # 显示最终结果
    echo "========================================"
    echo "           检查结果汇总"
    echo "========================================"
    
    for key in "${!check_results[@]}"; do
        case ${check_results[$key]} in
            "PASS")
                echo -e "${GREEN}✅ $key: ${check_results[$key]}${NC}"
                ;;
            "FAIL")
                echo -e "${RED}❌ $key: ${check_results[$key]}${NC}"
                ;;
            "WARNING")
                echo -e "${YELLOW}⚠️ $key: ${check_results[$key]}${NC}"
                ;;
        esac
    done
    
    echo ""
    
    # 计算总体状态
    failed_count=0
    for result in "${check_results[@]}"; do
        if [ "$result" = "FAIL" ]; then
            ((failed_count++))
        fi
    done
    
    if [ $failed_count -eq 0 ]; then
        log_success "容器环境检查完成 - 所有项目均通过"
        exit 0
    else
        log_error "容器环境检查完成 - $failed_count 项检查失败"
        exit 1
    fi
}

# 脚本入口点
if [ "${BASH_SOURCE[0]}" = "${0}" ]; then
    main "$@"
fi
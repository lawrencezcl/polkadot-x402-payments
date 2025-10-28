#!/bin/bash

# 服务器环境检查脚本
# 检查生产环境所需的系统配置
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

# 4. 检查操作系统兼容性
check_os() {
    log_info "检查操作系统兼容性..."
    
    if [ -f /etc/os-release ]; then
        source /etc/os-release
        os_name=$NAME
        os_version=$VERSION_ID
        
        log_info "检测到操作系统: $os_name $os_version"
        
        # 检查Ubuntu 20.04+
        if [[ "$os_name" == *"Ubuntu"* ]]; then
            if [[ "$os_version" =~ ^[0-9]+\.[0-9]+$ ]]; then
                major_version=$(echo $os_version | cut -d. -f1)
                minor_version=$(echo $os_version | cut -d. -f2)
                
                if [ "$major_version" -gt 20 ] || ([ "$major_version" -eq 20 ] && [ "$minor_version" -ge 4 ]); then
                    log_success "Ubuntu版本满足要求 (20.04+)"
                    check_results["os"]="PASS"
                    return 0
                else
                    log_error "Ubuntu版本过低: $os_version < 20.04"
                    check_results["os"]="FAIL"
                    return 1
                fi
            fi
        # 检查CentOS 8+
        elif [[ "$os_name" == *"CentOS"* ]] || [[ "$os_name" == *"Red Hat"* ]]; then
            if [[ "$os_version" =~ ^[0-9]+ ]]; then
                major_version=$(echo $os_version | cut -d. -f1)
                
                if [ "$major_version" -ge 8 ]; then
                    log_success "CentOS版本满足要求 (8+)"
                    check_results["os"]="PASS"
                    return 0
                else
                    log_error "CentOS版本过低: $os_version < 8"
                    check_results["os"]="FAIL"
                    return 1
                fi
            fi
        fi
        
        log_warning "未识别的操作系统: $os_name"
        check_results["os"]="WARNING"
        return 1
    else
        log_error "无法获取操作系统信息"
        check_results["os"]="FAIL"
        return 1
    fi
}

# 5. 检查网络带宽
check_network() {
    log_info "检查网络带宽..."
    
    # 方法1: 使用iperf3测试 (如果可用)
    if command -v iperf3 >/dev/null 2>&1; then
        log_info "使用iperf3测试网络带宽..."
        
        # 尝试连接公共iperf服务器
        if timeout 30 iperf3 -c iperf.he.net -p 5201 -t 5 -f m >/dev/null 2>&1; then
            bandwidth=$(timeout 30 iperf3 -c iperf.he.net -p 5201 -t 5 -f m 2>/dev/null | grep "sender" | awk '{print $7}')
            if [ -n "$bandwidth" ]; then
                bandwidth_mbps=$(echo "$bandwidth" | awk '{print int($1)}')
                log_info "检测到网络带宽: ${bandwidth_mbps}Mbps"
                
                if [ "$bandwidth_mbps" -ge 100 ]; then
                    log_success "网络带宽满足要求 (≥100Mbps)"
                    check_results["network"]="PASS"
                    return 0
                else
                    log_error "网络带宽不足: ${bandwidth_mbps}Mbps < 100Mbps"
                    check_results["network"]="FAIL"
                    return 1
                fi
            fi
        fi
    fi
    
    # 方法2: 使用ping和下载速度估算
    log_info "使用替代方法测试网络性能..."
    
    # 测试到主要DNS服务器的延迟
    if ping -c 3 8.8.8.8 >/dev/null 2>&1; then
        avg_latency=$(ping -c 3 8.8.8.8 | tail -1 | awk -F'/' '{print $5}')
        log_info "到8.8.8.8的平均延迟: ${avg_latency}ms"
        
        if [ -n "$avg_latency" ]; then
            latency_num=$(echo "$avg_latency" | cut -d. -f1)
            if [ "$latency_num" -le 100 ]; then
                log_success "网络延迟正常 (≤100ms)"
                check_results["network"]="PASS"
                return 0
            else
                log_warning "网络延迟较高: ${avg_latency}ms"
                check_results["network"]="WARNING"
                return 1
            fi
        fi
    fi
    
    log_warning "无法准确测试网络带宽"
    check_results["network"]="WARNING"
    return 1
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
    df -h | grep -E '^/dev/'
    echo "网络接口:"
    ip addr show | grep -E "^[0-9]+:|inet " | grep -v "127.0.0.1"
    echo ""
}

# 生成检查报告
generate_report() {
    local report_file="deployment/production/server-check-report.md"
    
    log_info "生成检查报告: $report_file"
    
    cat > "$report_file" << EOF
# 服务器环境检查报告

**检查时间**: $(date '+%Y-%m-%d %H:%M:%S')  
**服务器主机名**: $(hostname)  
**检查脚本版本**: v1.0

## 执行摘要

本报告包含对生产服务器环境的全面检查结果，包括硬件配置、操作系统兼容性和网络性能验证。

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
- **要求**: Ubuntu 20.04+ 或 CentOS 8+
- **结果**: $([ "${check_results[os]}" = "PASS" ] && echo "✅ 通过" || ([ "${check_results[os]}" = "WARNING" ] && echo "⚠️ 警告" || echo "❌ 不通过"))
- **状态**: ${check_results[os]}

### 5. 网络带宽检查
- **要求**: ≥100Mbps
- **结果**: $([ "${check_results[network]}" = "PASS" ] && echo "✅ 通过" || ([ "${check_results[network]}" = "WARNING" ] && echo "⚠️ 警告" || echo "❌ 不通过"))
- **状态**: ${check_results[network]}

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
        df -h | grep -E '^/dev/' | while read line; do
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
        echo "### 网络配置"
        echo "- **主机名**: $(hostname)"
        echo "- **IP地址**: $(ip route get 1.1.1.1 2>/dev/null | grep -oP 'src \K[\d.]+' || echo "无法获取")"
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
    
    if [ $failed_count -eq 0 ] && [ $warning_count -eq 0 ]; then
        echo "🎉 **服务器环境检查完全通过！** 所有配置均满足生产环境要求。" >> "$report_file"
        overall_status="PASS"
    elif [ $failed_count -eq 0 ]; then
        echo "⚠️ **服务器环境检查基本通过**，但存在一些警告，建议进一步检查。" >> "$report_file"
        overall_status="WARNING"
    else
        echo "❌ **服务器环境检查未通过**，存在 $failed_count 项不满足要求的配置。" >> "$report_file"
        overall_status="FAIL"
    fi
    
    echo "" >> "$report_file"
    echo "### 检查统计" >> "$report_file"
    echo "- 总检查项目: $total_count" >> "$report_file"
    echo "- 通过: $passed_count" >> "$report_file"
    echo "- 失败: $failed_count" >> "$report_file"
    echo "- 警告: $warning_count" >> "$report_file"
    
    # 添加建议
    echo "" >> "$report_file"
    echo "## 建议和后续行动" >> "$report_file"
    
    if [ $failed_count -gt 0 ]; then
        echo "### 🔧 需要立即修复的问题" >> "$report_file"
        
        if [ "${check_results[cpu]}" = "FAIL" ]; then
            echo "- **CPU核心数不足**: 建议升级到至少4核心的CPU" >> "$report_file"
        fi
        
        if [ "${check_results[memory]}" = "FAIL" ]; then
            echo "- **内存不足**: 建议升级到至少8GB内存" >> "$report_file"
        fi
        
        if [ "${check_results[disk]}" = "FAIL" ]; then
            echo "- **磁盘空间不足**: 建议清理磁盘或扩展存储空间" >> "$report_file"
        fi
        
        if [ "${check_results[os]}" = "FAIL" ]; then
            echo "- **操作系统版本过低**: 建议升级到支持的操作系统版本" >> "$report_file"
        fi
        
        if [ "${check_results[network]}" = "FAIL" ]; then
            echo "- **网络带宽不足**: 建议升级网络连接或检查网络配置" >> "$report_file"
        fi
    fi
    
    if [ $warning_count -gt 0 ]; then
        echo "" >> "$report_file"
        echo "### ⚠️ 需要关注的问题" >> "$report_file"
        
        if [ "${check_results[os]}" = "WARNING" ]; then
            echo "- **操作系统兼容性**: 当前操作系统可能不完全兼容，建议验证应用支持" >> "$report_file"
        fi
        
        if [ "${check_results[network]}" = "WARNING" ]; then
            echo "- **网络带宽测试**: 无法准确测试带宽，建议使用iperf3等工具进行详细测试" >> "$report_file"
        fi
    fi
    
    echo "" >> "$report_file"
    echo "### 📋 部署前检查清单" >> "$report_file"
    echo "- [ ] 所有硬件配置检查通过" >> "$report_file"
    echo "- [ ] 操作系统版本符合要求" >> "$report_file"
    echo "- [ ] 网络性能满足应用需求" >> "$report_file"
    echo "- [ ] 安全配置已完成" >> "$report_file"
    echo "- [ ] 监控和日志系统已配置" >> "$report_file"
    echo "- [ ] 备份策略已制定" >> "$report_file"
    echo "- [ ] 灾难恢复计划已准备" >> "$report_file"
    
    echo "" >> "$report_file"
    echo "---" >> "$report_file"
    echo "*报告生成时间: $(date '+%Y-%m-%d %H:%M:%S')*" >> "$report_file"
    echo "*检查脚本: server-check.sh v1.0*" >> "$report_file"
    
    log_success "报告已生成: $report_file"
}

# 主函数
main() {
    echo "========================================"
    echo "      服务器环境检查脚本 v1.0"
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
    
    check_network
    echo ""
    
    # 生成报告
    generate_report
    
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
        log_success "服务器环境检查完成 - 所有项目均通过"
        exit 0
    else
        log_error "服务器环境检查完成 - $failed_count 项检查失败"
        exit 1
    fi
}

# 脚本入口点
if [ "${BASH_SOURCE[0]}" = "${0}" ]; then
    main "$@"
fi
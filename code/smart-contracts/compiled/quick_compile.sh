#!/bin/bash

# 简化的Ink!合约编译脚本
# 用于快速编译和优化Ink!智能合约

set -e

# 颜色定义
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

# 配置
CONTRACT_NAME="x402-payment"
CONTRACT_DIR="../contracts/$CONTRACT_NAME"
OUTPUT_DIR="./compiled"

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# 检查依赖
check_dependencies() {
    log_info "检查编译依赖..."
    
    if ! command -v cargo &> /dev/null; then
        log_error "cargo 未安装，请先安装 Rust"
        exit 1
    fi
    
    if ! cargo contract --version &> /dev/null; then
        log_info "安装 cargo-contract..."
        cargo install cargo-contract || {
            log_error "cargo-contract 安装失败"
            exit 1
        }
    fi
    
    # 检查WASM目标
    if ! rustup target list --installed | grep -q "wasm32-unknown-unknown"; then
        log_info "安装 wasm32-unknown-unknown 目标..."
        rustup target add wasm32-unknown-unknown
    fi
    
    log_success "依赖检查完成"
}

# 编译合约
compile_contract() {
    local optimization_level=${1:-3}
    local build_type=${2:-release}
    
    log_info "编译合约 (优化级别: $optimization_level, 类型: $build_type)..."
    
    cd "$CONTRACT_DIR"
    
    # 清理
    cargo clean
    
    # 编译
    if [ "$build_type" = "release" ]; then
        cargo contract build --release
    else
        cargo contract build
    fi
    
    # 复制产物
    local wasm_file="target/ink/$CONTRACT_NAME.wasm"
    local metadata_file="target/ink/$CONTRACT_NAME.json"
    local output_prefix="${CONTRACT_NAME}_opt${optimization_level}_${build_type}"
    
    if [ -f "$wasm_file" ]; then
        cp "$wasm_file" "$OUTPUT_DIR/${output_prefix}.wasm"
        log_info "WASM 文件: ${output_prefix}.wasm"
    fi
    
    if [ -f "$metadata_file" ]; then
        cp "$metadata_file" "$OUTPUT_DIR/${output_prefix}.json"
        log_info "元数据文件: ${output_prefix}.json"
    fi
    
    cd - > /dev/null
    log_success "编译完成"
}

# 分析文件大小
analyze_size() {
    local wasm_file=$1
    
    if [ ! -f "$wasm_file" ]; then
        return 1
    fi
    
    local size=$(stat -f%z "$wasm_file" 2>/dev/null || stat -c%s "$wasm_file" 2>/dev/null)
    local size_kb=$((size / 1024))
    
    echo "文件大小: $size 字节 ($size_kb KB)"
}

# 主函数
main() {
    echo "Ink!智能合约编译工具"
    echo "========================"
    
    case "${1:-help}" in
        "check")
            check_dependencies
            ;;
        "build")
            check_dependencies
            compile_contract "${2:-3}" "${3:-release}"
            ;;
        "analyze")
            local wasm_file=$2
            if [ -z "$wasm_file" ]; then
                echo "用法: $0 analyze <wasm文件路径>"
                exit 1
            fi
            analyze_size "$wasm_file"
            ;;
        "help"|*)
            echo "用法: $0 [命令] [选项]"
            echo
            echo "命令:"
            echo "  check              检查编译依赖"
            echo "  build [级别] [类型] 编译合约"
            echo "  analyze <文件>     分析文件大小"
            echo "  help              显示帮助"
            echo
            echo "示例:"
            echo "  $0 check"
            echo "  $0 build 3 release"
            echo "  $0 analyze compiled/x402-payment_opt3_release.wasm"
            ;;
    esac
}

main "$@"
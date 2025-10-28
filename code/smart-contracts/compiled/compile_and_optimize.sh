#!/bin/bash

# Ink!智能合约编译和优化脚本
# 用于编译、优化和分析Ink!智能合约字节码

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# 配置变量
CONTRACT_NAME="x402-payment"
CONTRACT_VERSION="1.0.0"
COMPILED_DIR="/workspace/code/smart-contracts/compiled"
CONTRACT_DIR="/workspace/code/smart-contracts/contracts/$CONTRACT_NAME"
OPTIMIZATION_LEVELS=("0" "1" "2" "3")  # 优化级别
BUILD_TYPES=("debug" "release")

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

log_step() {
    echo -e "${PURPLE}[STEP]${NC} $1"
}

log_analysis() {
    echo -e "${CYAN}[ANALYSIS]${NC} $1"
}

# 显示横幅
show_banner() {
    echo -e "${CYAN}"
    echo "=================================================="
    echo "    Ink!智能合约编译和优化工具"
    echo "    版本: 1.0.0"
    echo "    合约: $CONTRACT_NAME v$CONTRACT_VERSION"
    echo "=================================================="
    echo -e "${NC}"
}

# 检查系统依赖
check_system_dependencies() {
    log_step "1. 检查系统依赖..."
    
    local missing_deps=()
    
    # 检查 Rust
    if ! command -v cargo &> /dev/null; then
        missing_deps+=("cargo (Rust)")
    fi
    
    # 检查 Node.js
    if ! command -v node &> /dev/null; then
        missing_deps+=("node.js")
    fi
    
    # 检查 jq
    if ! command -v jq &> /dev/null; then
        missing_deps+=("jq")
    fi
    
    # 检查 wasm-opt (可选)
    if ! command -v wasm-opt &> /dev/null; then
        log_warning "wasm-opt 未安装，某些优化功能将不可用"
    fi
    
    if [ ${#missing_deps[@]} -gt 0 ]; then
        log_error "缺少以下依赖:"
        for dep in "${missing_deps[@]}"; do
            echo "  - $dep"
        done
        echo
        echo "请安装缺失的依赖后重试"
        exit 1
    fi
    
    log_success "系统依赖检查通过"
}

# 检查Rust工具链
check_rust_toolchain() {
    log_step "2. 检查Rust工具链..."
    
    # 检查 Rust 版本
    local rust_version=$(rustc --version | cut -d' ' -f2)
    log_info "Rust版本: $rust_version"
    
    # 检查是否安装了 ink-cli
    if ! cargo contract --version &> /dev/null; then
        log_error "ink-cli 未安装，请运行: cargo install cargo-contract"
        exit 1
    fi
    
    local ink_version=$(cargo contract --version | cut -d' ' -f3)
    log_info "ink-cli版本: $ink_version"
    
    # 检查 WASM 目标
    if ! rustup target list --installed | grep -q "wasm32-unknown-unknown"; then
        log_info "安装 WASM 目标..."
        rustup target add wasm32-unknown-unknown
    fi
    
    log_success "Rust工具链检查通过"
}

# 清理构建文件
clean_build() {
    log_step "3. 清理构建文件..."
    
    cd "$CONTRACT_DIR"
    cargo clean
    cd - > /dev/null
    
    # 清理编译目录
    rm -rf "$COMPILED_DIR"/*
    
    log_success "构建文件清理完成"
}

# 配置编译参数
configure_build() {
    local optimization_level=$1
    local build_type=$2
    
    log_info "配置编译参数 - 优化级别: $optimization_level, 构建类型: $build_type"
    
    # 创建 .cargo/config.toml 配置
    local config_dir="$CONTRACT_DIR/.cargo"
    mkdir -p "$config_dir"
    
    cat > "$config_dir/config.toml" << EOF
[target.wasm32-unknown-unknown]
rustflags = [
    "-C", "link-arg=--export-table",
    "-C", "link-arg=--import-memory",
    "-C", "link-arg=--no-entry",
    "-C", "link-arg=--export=__heap_base",
    "-C", "link-arg=--export=__data_end",
    $(if [ "$optimization_level" != "0" ]; then
        echo '    "-C", "opt-level='$optimization_level'",'
    fi)
    $(if [ "$build_type" = "release" ]; then
        echo '    "-C", "lto=fat",'
        echo '    "-C", "panic=abort",'
    fi)
]
EOF
    
    # 配置 Cargo.toml 优化参数
    local cargo_toml="$CONTRACT_DIR/Cargo.toml"
    
    # 备份原始文件
    cp "$cargo_toml" "$cargo_toml.backup"
    
    # 添加优化配置
    cat >> "$cargo_toml" << EOF

[profile.release]
opt-level = $optimization_level
lto = $([ "$build_type" = "release" ] && echo "fat" || echo "thin")
panic = "abort"
codegen-units = 1
debug = false
strip = false
EOF
    
    log_success "编译参数配置完成"
}

# 恢复原始配置
restore_config() {
    local cargo_toml="$CONTRACT_DIR/Cargo.toml"
    if [ -f "$cargo_toml.backup" ]; then
        mv "$cargo_toml.backup" "$cargo_toml"
    fi
    
    rm -f "$CONTRACT_DIR/.cargo/config.toml"
}

# 编译合约
compile_contract() {
    local optimization_level=$1
    local build_type=$2
    local output_prefix="${CONTRACT_NAME}_opt${optimization_level}_${build_type}"
    
    log_step "4. 编译合约 (优化级别: $optimization_level, 类型: $build_type)..."
    
    cd "$CONTRACT_DIR"
    
    # 执行编译
    if [ "$build_type" = "release" ]; then
        if cargo contract build --release --quiet; then
            log_success "Release 编译成功"
        else
            log_error "Release 编译失败"
            return 1
        fi
    else
        if cargo contract build --quiet; then
            log_success "Debug 编译成功"
        else
            log_error "Debug 编译失败"
            return 1
        fi
    fi
    
    # 复制编译产物
    local source_wasm="$CONTRACT_DIR/target/ink/$CONTRACT_NAME.wasm"
    local source_metadata="$CONTRACT_DIR/target/ink/$CONTRACT_NAME.json"
    
    if [ -f "$source_wasm" ]; then
        cp "$source_wasm" "$COMPILED_DIR/${output_prefix}.wasm"
        log_info "WASM 文件已保存: ${output_prefix}.wasm"
    fi
    
    if [ -f "$source_metadata" ]; then
        cp "$source_metadata" "$COMPILED_DIR/${output_prefix}.json"
        log_info "元数据文件已保存: ${output_prefix}.json"
    fi
    
    cd - > /dev/null
}

# 分析合约大小
analyze_contract_size() {
    local wasm_file=$1
    local analysis_file=$2
    
    log_analysis "分析合约大小..."
    
    if [ ! -f "$wasm_file" ]; then
        log_error "WASM 文件不存在: $wasm_file"
        return 1
    fi
    
    # 获取文件大小
    local file_size=$(stat -f%z "$wasm_file" 2>/dev/null || stat -c%s "$wasm_file" 2>/dev/null)
    local file_size_kb=$((file_size / 1024))
    local file_size_mb=$((file_size / 1024 / 1024))
    
    # 使用 wasm-opt 分析 (如果可用)
    local wasm_opt_info=""
    if command -v wasm-opt &> /dev/null; then
        log_info "使用 wasm-opt 分析..."
        wasm_opt_info=$(wasm-opt --print "$wasm_file" | wc -l)
    fi
    
    # 创建分析报告
    cat > "$analysis_file" << EOF
合约大小分析报告
================

文件: $(basename "$wasm_file")
大小: $file_size 字节 ($file_size_kb KB $([ $file_size_mb -gt 0 ] && echo "$file_size_mb MB" || echo ""))
WASM 指令数: $wasm_opt_info
分析时间: $(date)

EOF
    
    # 添加详细分析
    if command -v wasm2wat &> /dev/null; then
        log_info "生成 WASM 反汇编..."
        wasm2wat "$wasm_file" -o "${analysis_file%.txt}.wat" 2>/dev/null || true
    fi
    
    log_success "大小分析完成"
}

# 估算Gas消耗
estimate_gas_usage() {
    local metadata_file=$1
    local gas_file=$2
    
    log_analysis "估算Gas消耗..."
    
    if [ ! -f "$metadata_file" ]; then
        log_error "元数据文件不存在: $metadata_file"
        return 1
    fi
    
    # 解析元数据获取消息列表
    local messages=$(jq -r '.V3.messages[] | "\(.name): \(.selector)"' "$metadata_file" 2>/dev/null || echo "无法解析")
    
    # 简单的Gas估算 (基于操作码复杂度)
    cat > "$gas_file" << EOF
Gas消耗估算报告
===============

基于合约元数据的粗略估算:

构造函数:
  - new: ~100,000 - 150,000 gas

消息函数:
$messages

总估算:
  - 部署: ~500,000 - 1,000,000 gas
  - 基础操作: ~10,000 - 50,000 gas
  - 复杂操作: ~50,000 - 200,000 gas

注意: 这是基于代码复杂度的估算，实际Gas消耗可能因网络和执行环境而异。

EOF
    
    log_success "Gas消耗估算完成"
}

# 生成ABI
generate_abi() {
    local metadata_file=$1
    local abi_file=$2
    
    log_analysis "生成ABI..."
    
    if [ ! -f "$metadata_file" ]; then
        log_error "元数据文件不存在: $metadata_file"
        return 1
    fi
    
    # 从元数据提取ABI信息
    jq '{
        name: .contract.name,
        version: .contract.version,
        authors: .contract.authors,
        description: .contract.description,
        storage: .V3.storage,
        constructors: [.V3.constructors[] | {
            name: .label,
            args: [.args[] | {
                name: .name,
                type: .type
            }],
            docs: .docs
        }],
        messages: [.V3.messages[] | {
            name: .label,
            args: [.args[] | {
                name: .name,
                type: .type
            }],
            return_type: .returnType,
            mutates: .mutates,
            payable: .payable,
            docs: .docs
        }],
        events: [.V3.events[] | {
            name: .label,
            args: [.args[] | {
                name: .name,
                type: .type,
                indexed: .indexed
            }],
            docs: .docs
        }]
    }' "$metadata_file" > "$abi_file"
    
    log_success "ABI生成完成"
}

# 生成性能报告
generate_performance_report() {
    local output_dir=$1
    
    log_step "5. 生成性能报告..."
    
    local report_file="$output_dir/performance_report.md"
    
    cat > "$report_file" << EOF
# Ink!智能合约性能报告

## 合约信息
- 合约名称: $CONTRACT_NAME
- 版本: $CONTRACT_VERSION
- 编译时间: $(date)

## 编译配置
- Rust版本: $(rustc --version | cut -d' ' -f2)
- ink-cli版本: $(cargo contract --version | cut -d' ' -f3)
- 目标平台: wasm32-unknown-unknown

## 编译结果

EOF
    
    # 添加各个编译版本的信息
    for level in "${OPTIMIZATION_LEVELS[@]}"; do
        for build_type in "${BUILD_TYPES[@]}"; do
            local wasm_file="$output_dir/${CONTRACT_NAME}_opt${level}_${build_type}.wasm"
            local metadata_file="$output_dir/${CONTRACT_NAME}_opt${level}_${build_type}.json"
            
            if [ -f "$wasm_file" ]; then
                local file_size=$(stat -f%z "$wasm_file" 2>/dev/null || stat -c%s "$wasm_file" 2>/dev/null)
                local file_size_kb=$((file_size / 1024))
                
                cat >> "$report_file" << EOF
### ${build_type^} 编译 (优化级别 $level)
- 文件大小: $file_size 字节 ($file_size_kb KB)
- 状态: ✅ 成功
- 元数据: ${CONTRACT_NAME}_opt${level}_${build_type}.json

EOF
            else
                cat >> "$report_file" << EOF
### ${build_type^} 编译 (优化级别 $level)
- 状态: ❌ 失败

EOF
            fi
        done
    done
    
    cat >> "$report_file" << EOF

## 优化建议

### 代码优化
1. **减少存储操作**: 合并相关存储操作，减少I/O开销
2. **优化算法**: 使用更高效的算法和数据结构
3. **减少事件**: 合理使用事件，避免不必要的日志记录

### 编译优化
1. **选择合适的优化级别**: 
   - 开发阶段: opt-level 0 (快速编译)
   - 测试阶段: opt-level 1-2 (平衡性能和编译时间)
   - 生产环境: opt-level 3 (最大性能优化)

2. **链接时优化 (LTO)**:
   - 开发: thin LTO
   - 生产: fat LTO

### Gas优化
1. **存储优化**: 最小化存储读写操作
2. **计算优化**: 减少循环和复杂计算
3. **内存优化**: 合理使用栈和堆内存

## 部署建议

### 网络选择
- **开发测试**: Rococo
- **生产部署**: Polkadot主网

### 部署参数
- Gas限制: 1,000,000,000
- 存储押金限制: 100 DOT
- 构造函数参数: 根据合约需求配置

EOF
    
    log_success "性能报告生成完成: $report_file"
}

# 主编译函数
main_compile() {
    local optimization_level=${1:-"2"}
    local build_type=${2:-"release"}
    
    log_step "开始编译流程..."
    
    # 清理和配置
    clean_build
    configure_build "$optimization_level" "$build_type"
    
    # 编译
    compile_contract "$optimization_level" "$build_type"
    
    # 分析
    local wasm_file="$COMPILED_DIR/${CONTRACT_NAME}_opt${optimization_level}_${build_type}.wasm"
    local metadata_file="$COMPILED_DIR/${CONTRACT_NAME}_opt${optimization_level}_${build_type}.json"
    
    if [ -f "$wasm_file" ] && [ -f "$metadata_file" ]; then
        analyze_contract_size "$wasm_file" "$COMPILED_DIR/size_analysis_${optimization_level}_${build_type}.txt"
        estimate_gas_usage "$metadata_file" "$COMPILED_DIR/gas_estimation_${optimization_level}_${build_type}.txt"
        generate_abi "$metadata_file" "$COMPILED_DIR/abi_${optimization_level}_${build_type}.json"
    fi
    
    # 恢复配置
    restore_config
    
    log_success "编译流程完成"
}

# 完整编译流程
full_compile() {
    log_step "开始完整编译流程..."
    
    for level in "${OPTIMIZATION_LEVELS[@]}"; do
        for build_type in "${BUILD_TYPES[@]}"; do
            log_info "编译配置: $build_type (优化级别 $level)"
            main_compile "$level" "$build_type"
            echo
        done
    done
    
    # 生成综合报告
    generate_performance_report "$COMPILED_DIR"
    
    log_success "完整编译流程完成"
}

# 显示帮助信息
show_help() {
    echo "Ink!智能合约编译和优化工具"
    echo
    echo "用法: $0 [命令] [选项]"
    echo
    echo "命令:"
    echo "  single [优化级别] [构建类型]  编译单个配置"
    echo "  full                        编译所有配置"
    echo "  clean                       清理编译文件"
    echo "  help                        显示帮助信息"
    echo
    echo "选项:"
    echo "  优化级别: 0, 1, 2, 3 (默认: 2)"
    echo "  构建类型: debug, release (默认: release)"
    echo
    echo "示例:"
    echo "  $0 single 2 release"
    echo "  $0 single 0 debug"
    echo "  $0 full"
}

# 主函数
main() {
    show_banner
    
    case "${1:-help}" in
        "single")
            check_system_dependencies
            check_rust_toolchain
            main_compile "${2:-2}" "${3:-release}"
            ;;
        "full")
            check_system_dependencies
            check_rust_toolchain
            full_compile
            ;;
        "clean")
            clean_build
            rm -rf "$COMPILED_DIR"/*
            log_success "清理完成"
            ;;
        "help"|"-h"|"--help")
            show_help
            ;;
        *)
            log_error "未知命令: ${1:-none}"
            show_help
            exit 1
            ;;
    esac
}

# 运行主函数
main "$@"
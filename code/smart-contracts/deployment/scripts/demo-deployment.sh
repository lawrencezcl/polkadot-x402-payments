#!/bin/bash

# 波卡测试网部署演示脚本
# 展示如何使用部署工具进行Ink!智能合约部署

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m'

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

log_demo() {
    echo -e "${PURPLE}[DEMO]${NC} $1"
}

# 显示演示标题
show_demo_title() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║              波卡测试网Ink!智能合约部署演示                     ║"
    echo "║                                                              ║"
    echo "║  本演示将展示如何将X402支付合约部署到波卡测试网                  ║"
    echo "║                                                              ║"
    echo "║  支持网络: Rococo | Westend                                  ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# 演示步骤1：环境检查
demo_environment_check() {
    log_demo "步骤 1: 环境检查"
    echo
    
    log_info "检查部署环境..."
    
    # 检查工具安装
    local tools=("cargo" "node" "jq")
    local missing_tools=()
    
    for tool in "${tools[@]}"; do
        if command -v "$tool" &> /dev/null; then
            log_success "$tool 已安装"
        else
            log_warning "$tool 未安装"
            missing_tools+=("$tool")
        fi
    done
    
    # 检查cargo-contract
    if cargo contract --version &> /dev/null; then
        log_success "cargo-contract 已安装"
    else
        log_warning "cargo-contract 未安装"
        missing_tools+=("cargo-contract")
    fi
    
    if [ ${#missing_tools[@]} -gt 0 ]; then
        log_warning "缺少工具: ${missing_tools[*]}"
        log_info "请先安装缺少的工具"
    fi
    
    echo
}

# 演示步骤2：配置展示
demo_configuration() {
    log_demo "步骤 2: 配置展示"
    echo
    
    local config_dir="deployment/config"
    
    log_info "网络配置:"
    if [ -f "$config_dir/polkadot-testnet.json" ]; then
        echo "  ✓ polkadot-testnet.json"
        jq -r '.networks | keys[]' "$config_dir/polkadot-testnet.json" | while read network; do
            local rpc=$(jq -r ".networks.$network.rpc_endpoint" "$config_dir/polkadot-testnet.json")
            echo "    - $network: $rpc"
        done
    else
        echo "  ✗ 配置文件不存在"
    fi
    
    echo
    log_info "合约配置:"
    if [ -f "$config_dir/contracts.json" ]; then
        echo "  ✓ contracts.json"
        local contract_name=$(jq -r '.contracts | keys[]' "$config_dir/contracts.json")
        local version=$(jq -r ".contracts.\"$contract_name\".version" "$config_dir/contracts.json")
        echo "    - 合约: $contract_name"
        echo "    - 版本: $version"
    else
        echo "  ✗ 配置文件不存在"
    fi
    
    echo
    log_info "账户配置:"
    if [ -f "$config_dir/accounts.json" ]; then
        echo "  ✓ accounts.json"
        jq -r '.deployment_accounts | keys[]' "$config_dir/accounts.json" | while read network; do
            local address=$(jq -r ".deployment_accounts.$network.address" "$config_dir/accounts.json")
            if [ "$address" = "" ] || [ "$address" = "null" ]; then
                echo "    - $network: 未配置"
            else
                echo "    - $network: ${address:0:20}..."
            fi
        done
    else
        echo "  ✗ 配置文件不存在"
    fi
    
    echo
}

# 演示步骤3：合约代码展示
demo_contract_code() {
    log_demo "步骤 3: 合约代码展示"
    echo
    
    local contract_dir="contracts/x402-payment"
    
    if [ -d "$contract_dir" ]; then
        log_info "合约信息:"
        
        # 显示Cargo.toml信息
        if [ -f "$contract_dir/Cargo.toml" ]; then
            local name=$(grep '^name = ' "$contract_dir/Cargo.toml" | cut -d'"' -f2)
            local version=$(grep '^version = ' "$contract_dir/Cargo.toml" | cut -d'"' -f2)
            echo "  ✓ 合约名称: $name"
            echo "  ✓ 合约版本: $version"
        fi
        
        # 显示源代码统计
        if [ -f "$contract_dir/src/lib.rs" ]; then
            local lines=$(wc -l < "$contract_dir/src/lib.rs")
            local functions=$(grep -c "pub fn " "$contract_dir/src/lib.rs" || echo "0")
            echo "  ✓ 源代码行数: $lines"
            echo "  ✓ 公共函数数: $functions"
        fi
        
        # 显示功能特性
        echo
        log_info "合约功能:"
        echo "  ✓ 支付创建和管理"
        echo "  ✓ 余额充值和提现"
        echo "  ✓ 管理员权限控制"
        echo "  ✓ 合约暂停/恢复"
        echo "  ✓ 支付状态跟踪"
        echo "  ✓ 事件日志记录"
        
    else
        log_error "合约目录不存在: $contract_dir"
    fi
    
    echo
}

# 演示步骤4：部署工具展示
demo_deployment_tools() {
    log_demo "步骤 4: 部署工具展示"
    echo
    
    local scripts_dir="deployment/scripts"
    
    log_info "部署脚本:"
    if [ -f "$scripts_dir/deploy-polkadot-testnet.sh" ]; then
        echo "  ✓ deploy-polkadot-testnet.sh (Bash脚本)"
        echo "    - 支持Rococo和Westend测试网"
        echo "    - 完整的部署流程自动化"
        echo "    - 详细的日志记录"
    fi
    
    if [ -f "$scripts_dir/deploy-helper.js" ]; then
        echo "  ✓ deploy-helper.js (Node.js工具)"
        echo "    - 交互式部署流程"
        echo "    - 友好的用户界面"
        echo "    - 配置管理功能"
    fi
    
    echo
    log_info "使用示例:"
    echo "  # 交互式部署"
    echo "  node $scripts_dir/deploy-helper.js interactive"
    echo
    echo "  # 显示部署状态"
    echo "  node $scripts_dir/deploy-helper.js status"
    echo
    echo "  # 完整部署流程"
    echo "  bash $scripts_dir/deploy-polkadot-testnet.sh full-deploy rococo"
    echo
    echo "  # 仅构建合约"
    echo "  bash $scripts_dir/deploy-polkadot-testnet.sh build"
    
    echo
}

# 演示步骤5：部署流程说明
demo_deployment_process() {
    log_demo "步骤 5: 部署流程说明"
    echo
    
    log_info "完整部署流程:"
    echo
    echo "  1. 环境检查"
    echo "     - 验证工具安装"
    echo "     - 检查配置文件"
    echo "     - 确认网络连接"
    echo
    echo "  2. 账户准备"
    echo "     - 生成或导入账户"
    echo "     - 获取测试代币"
    echo "     - 验证账户余额"
    echo
    echo "  3. 合约构建"
    echo "     - 清理构建文件"
    echo "     - 编译Rust代码"
    echo "     - 生成WASM字节码"
    echo "     - 创建元数据文件"
    echo
    echo "  4. 合约部署"
    echo "     - 连接到测试网"
    echo "     - 上传合约代码"
    echo "     - 实例化合约"
    echo "     - 设置管理员"
    echo
    echo "  5. 部署验证"
    echo "     - 查询合约信息"
    echo "     - 测试公共方法"
    echo "     - 验证事件日志"
    echo
    echo "  6. 结果记录"
    echo "     - 保存合约地址"
    echo "     - 生成部署报告"
    echo "     - 更新配置文档"
    
    echo
}

# 演示步骤6：网络信息
demo_network_info() {
    log_demo "步骤 6: 测试网信息"
    echo
    
    local config_file="deployment/config/polkadot-testnet.json"
    
    if [ -f "$config_file" ]; then
        log_info "Rococo测试网:"
        local rococo_rpc=$(jq -r '.networks.rococo.rpc_endpoint' "$config_file")
        local rococo_explorer=$(jq -r '.networks.rococo.explorer' "$config_file")
        local rococo_faucet=$(jq -r '.networks.rococo.faucet' "$config_file")
        echo "  RPC端点: $rococo_rpc"
        echo "  区块浏览器: $rococo_explorer"
        echo "  水龙头: $rococo_faucet"
        
        echo
        log_info "Westend测试网:"
        local westend_rpc=$(jq -r '.networks.westend.rpc_endpoint' "$config_file")
        local westend_explorer=$(jq -r '.networks.westend.explorer' "$config_file")
        local westend_faucet=$(jq -r '.networks.westend.faucet' "$config_file")
        echo "  RPC端点: $westend_rpc"
        echo "  区块浏览器: $westend_explorer"
        echo "  水龙头: $westend_faucet"
    else
        log_error "网络配置文件不存在"
    fi
    
    echo
}

# 演示步骤7：实际演示选项
demo_practical_demo() {
    log_demo "步骤 7: 实际演示选项"
    echo
    
    log_info "可用的演示选项:"
    echo
    echo "  1. 试运行模式 (推荐)"
    echo "     - 验证环境配置"
    echo "     - 测试部署流程"
    echo "     - 不实际部署合约"
    echo
    echo "  2. 完整环境检查"
    echo "     - 详细检查所有依赖"
    echo "     - 验证配置文件"
    echo "     - 测试网络连接"
    echo
    echo "  3. 合约构建演示"
    echo "     - 实际构建合约"
    echo "     - 生成WASM文件"
    echo "     - 创建元数据"
    echo
    echo "  4. 交互式配置"
    echo "     - 引导式配置流程"
    echo "     - 账户生成助手"
    echo "     - 网络选择向导"
    
    echo
    log_warning "注意: 实际部署需要测试代币和有效的RPC连接"
}

# 演示步骤8：故障排除
demo_troubleshooting() {
    log_demo "步骤 8: 故障排除指南"
    echo
    
    log_info "常见问题及解决方案:"
    echo
    echo "  问题: RPC连接失败"
    echo "  解决: 检查网络连接，尝试其他RPC端点"
    echo
    echo "  问题: 账户余额不足"
    echo "  解决: 从水龙头获取更多测试代币"
    echo
    echo "  问题: 合约构建失败"
    echo "  解决: 检查Rust版本和依赖配置"
    echo
    echo "  问题: 部署超时"
    echo "  解决: 增加Gas限制，检查网络状态"
    echo
    echo "  问题: 合约验证失败"
    echo "  解决: 检查合约地址和RPC端点"
    
    echo
    log_info "调试工具:"
    echo "  - 启用详细输出: --verbose"
    echo "  - 试运行模式: --dry-run"
    echo "  - 查看日志文件: deployment/logs/"
    echo "  - 区块浏览器验证"
    
    echo
}

# 演示步骤9：下一步行动
demo_next_steps() {
    log_demo "步骤 9: 下一步行动"
    echo
    
    log_info "完成演示后，您可以:"
    echo
    echo "  1. 立即开始部署"
    echo "     node deployment/scripts/deploy-helper.js interactive"
    echo
    echo "  2. 查看详细文档"
    echo "     cat deployment/README.md"
    echo
    echo "  3. 检查部署清单"
    echo "     cat deployment/DEPLOYMENT_CHECKLIST.md"
    echo
    echo "  4. 配置您的环境"
    echo "     - 设置管理员地址"
    echo "     - 选择目标网络"
    echo "     - 准备测试代币"
    echo
    echo "  5. 执行实际部署"
    echo "     bash deployment/scripts/deploy-polkadot-testnet.sh full-deploy rococo"
    
    echo
}

# 主函数
main() {
    show_demo_title
    
    # 演示各个步骤
    demo_environment_check
    demo_configuration
    demo_contract_code
    demo_deployment_tools
    demo_deployment_process
    demo_network_info
    demo_practical_demo
    demo_troubleshooting
    demo_next_steps
    
    echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║                    演示完成!                                  ║${NC}"
    echo -e "${GREEN}║                                                              ║${NC}"
    echo -e "${GREEN}║  现在您已经了解了完整的部署流程，可以开始部署您的合约了        ║${NC}"
    echo -e "${GREEN}║                                                              ║${NC}"
    echo -e "${GREEN}║  使用 'node deployment/scripts/deploy-helper.js interactive' 开始${NC}"
    echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
    echo
}

# 运行演示
main "$@"
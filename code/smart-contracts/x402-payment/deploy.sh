#!/bin/bash

# X402支付系统智能合约部署脚本
# 
# 这个脚本帮助用户部署X402支付系统到Substrate网络

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印带颜色的消息
print_message() {
    local color=$1
    local message=$2
    echo -e "${color}${message}${NC}"
}

print_header() {
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}    X402支付系统合约部署工具${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo
}

# 检查依赖
check_dependencies() {
    print_message $YELLOW "检查依赖..."
    
    # 检查Rust
    if ! command -v rustc &> /dev/null; then
        print_message $RED "错误: 未找到Rust，请先安装Rust"
        exit 1
    fi
    
    # 检查Cargo
    if ! command -v cargo &> /dev/null; then
        print_message $RED "错误: 未找到Cargo，请先安装Rust"
        exit 1
    fi
    
    # 检查ink-cli
    if ! command -v cargo-contract &> /dev/null; then
        print_message $YELLOW "未找到cargo-contract，正在安装..."
        cargo install cargo-contract --force
    fi
    
    # 检查Node.js (可选，用于前端集成)
    if ! command -v node &> /dev/null; then
        print_message $YELLOW "警告: 未找到Node.js，某些功能可能不可用"
    fi
    
    print_message $GREEN "依赖检查完成"
    echo
}

# 编译合约
compile_contract() {
    print_message $YELLOW "编译智能合约..."
    
    # 清理之前的构建
    cargo clean
    
    # 编译合约
    cargo contract build --release
    
    if [ $? -eq 0 ]; then
        print_message $GREEN "合约编译成功"
    else
        print_message $RED "合约编译失败"
        exit 1
    fi
    
    # 运行测试
    print_message $YELLOW "运行测试..."
    cargo test
    
    if [ $? -eq 0 ]; then
        print_message $GREEN "所有测试通过"
    else
        print_message $RED "测试失败"
        exit 1
    fi
    
    echo
}

# 部署到本地网络
deploy_local() {
    print_message $YELLOW "部署到本地网络..."
    
    # 启动本地节点（如果尚未运行）
    if ! curl -s http://localhost:9933 > /dev/null 2>&1; then
        print_message $YELLOW "启动本地Substrate节点..."
        # 这里应该启动本地节点
        # substrate --dev --rpc-external --ws-external &
        print_message $YELLOW "请确保本地Substrate节点正在运行"
        read -p "按Enter继续..."
    fi
    
    # 部署合约
    print_message $YELLOW "部署合约..."
    cargo contract instantiate --constructor new --suri //Alice --url ws://localhost:9944
    
    if [ $? -eq 0 ]; then
        print_message $GREEN "合约部署成功"
    else
        print_message $RED "合约部署失败"
        exit 1
    fi
    
    echo
}

# 部署到测试网
deploy_testnet() {
    print_message $YELLOW "部署到测试网..."
    
    # 询问用户输入
    read -p "请输入测试网RPC URL (例如: wss://rococo-rpc.polkadot.io): " testnet_url
    read -p "请输入部署账户的SURI: " suri
    
    if [ -z "$testnet_url" ] || [ -z "$suri" ]; then
        print_message $RED "错误: RPC URL和SURI不能为空"
        exit 1
    fi
    
    print_message $YELLOW "部署到测试网: $testnet_url"
    
    # 部署合约
    cargo contract instantiate --constructor new --suri "$suri" --url "$testnet_url"
    
    if [ $? -eq 0 ]; then
        print_message $GREEN "合约部署成功"
    else
        print_message $RED "合约部署失败"
        exit 1
    fi
    
    echo
}

# 部署到主网
deploy_mainnet() {
    print_message $YELLOW "部署到主网..."
    print_message $RED "警告: 这将部署到生产环境，请确保您了解相关风险"
    
    read -p "确认部署到主网? (yes/no): " confirm
    if [ "$confirm" != "yes" ]; then
        print_message $YELLOW "部署已取消"
        exit 0
    fi
    
    # 询问用户输入
    read -p "请输入主网RPC URL: " mainnet_url
    read -p "请输入部署账户的SURI: " suri
    
    if [ -z "$mainnet_url" ] || [ -z "$suri" ]; then
        print_message $RED "错误: RPC URL和SURI不能为空"
        exit 1
    fi
    
    print_message $YELLOW "部署到主网: $mainnet_url"
    
    # 部署合约
    cargo contract instantiate --constructor new --suri "$suri" --url "$mainnet_url"
    
    if [ $? -eq 0 ]; then
        print_message $GREEN "合约部署成功"
    else
        print_message $RED "合约部署失败"
        exit 1
    fi
    
    echo
}

# 生成部署报告
generate_report() {
    print_message $YELLOW "生成部署报告..."
    
    cat > deployment_report.md << EOF
# X402支付系统部署报告

## 部署信息
- 部署时间: $(date)
- 合约版本: v1.0.0
- 部署环境: $1

## 合约地址
请在部署完成后填写实际的合约地址

## 部署验证
- [ ] 合约成功部署
- [ ] 构造函数调用成功
- [ ] 基础功能测试通过
- [ ] 事件监听正常

## 后续步骤
1. 更新配置文件中的合约地址
2. 部署前端应用
3. 配置监控和日志
4. 进行安全审计

## 注意事项
- 请妥善保管部署账户的私钥
- 建议在主网部署前进行充分的测试
- 定期检查合约状态和性能

EOF
    
    print_message $GREEN "部署报告已生成: deployment_report.md"
    echo
}

# 显示使用说明
show_usage() {
    print_header
    echo "使用方法: $0 [选项]"
    echo
    echo "选项:"
    echo "  --local      部署到本地开发网络"
    echo "  --testnet    部署到测试网"
    echo "  --mainnet    部署到主网"
    echo "  --compile    仅编译合约"
    echo "  --help       显示此帮助信息"
    echo
    echo "示例:"
    echo "  $0 --local              # 部署到本地网络"
    echo "  $0 --testnet            # 部署到测试网"
    echo "  $0 --compile            # 仅编译合约"
    echo
}

# 主函数
main() {
    print_header
    
    case "${1:-}" in
        --local)
            check_dependencies
            compile_contract
            deploy_local
            generate_report "local"
            ;;
        --testnet)
            check_dependencies
            compile_contract
            deploy_testnet
            generate_report "testnet"
            ;;
        --mainnet)
            check_dependencies
            compile_contract
            deploy_mainnet
            generate_report "mainnet"
            ;;
        --compile)
            check_dependencies
            compile_contract
            ;;
        --help|-h)
            show_usage
            ;;
        "")
            print_message $RED "错误: 请指定部署目标"
            show_usage
            exit 1
            ;;
        *)
            print_message $RED "错误: 未知选项 '$1'"
            show_usage
            exit 1
            ;;
    esac
    
    print_message $GREEN "部署流程完成!"
}

# 运行主函数
main "$@"
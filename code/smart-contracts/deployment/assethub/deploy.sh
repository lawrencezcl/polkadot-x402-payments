#!/bin/bash

# AssetHub主部署脚本
# 一键完成合约编译、部署、测试的完整流程

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

# 横幅显示
show_banner() {
    clear
    echo -e "${PURPLE}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║              AssetHub测试网资产合约部署工具                   ║"
    echo "║                                                              ║"
    echo "║              AssetHub Testnet Asset Contract                 ║"
    echo "║                   Deployment Suite                           ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# 显示菜单
show_menu() {
    echo -e "${BLUE}请选择操作:${NC}"
    echo "1. 完整部署流程 (编译 → 部署 → 测试)"
    echo "2. 仅编译合约"
    echo "3. 仅部署合约"
    echo "4. 仅运行测试"
    echo "5. 资产管理和操作"
    echo "6. 查看部署状态"
    echo "7. 清理环境"
    echo "8. 查看帮助"
    echo "9. 退出"
    echo
}

# 检查前置条件
check_prerequisites() {
    echo -e "${BLUE}🔍 检查前置条件...${NC}"
    
    local missing_deps=()
    
    # 检查Rust
    if ! command -v rustc &> /dev/null; then
        missing_deps+=("Rust")
    fi
    
    # 检查cargo
    if ! command -v cargo &> /dev/null; then
        missing_deps+=("Cargo")
    fi
    
    # 检查cargo-contract
    if ! command -v cargo-contract &> /dev/null; then
        missing_deps+=("cargo-contract")
    fi
    
    # 检查polkadot-js
    if ! command -v polkadot-js &> /dev/null; then
        missing_deps+=("polkadot-js CLI")
    fi
    
    # 检查jq
    if ! command -v jq &> /dev/null; then
        missing_deps+=("jq")
    fi
    
    if [ ${#missing_deps[@]} -ne 0 ]; then
        echo -e "${RED}❌ 缺少以下依赖:${NC}"
        for dep in "${missing_deps[@]}"; do
            echo "  - $dep"
        done
        echo -e "${YELLOW}请安装缺少的依赖后重试${NC}"
        return 1
    fi
    
    echo -e "${GREEN}✅ 所有前置条件检查通过${NC}"
    return 0
}

# 检查配置文件
check_config() {
    echo -e "${BLUE}📋 检查配置文件...${NC}"
    
    if [ ! -f "config/assethub-config.json" ]; then
        echo -e "${RED}❌ 配置文件不存在: config/assethub-config.json${NC}"
        return 1
    fi
    
    # 检查关键配置项
    local deployer_mnemonic=$(jq -r '.accounts.deployer.mnemonic' config/assethub-config.json)
    if [ "$deployer_mnemonic" = "your_deployer_mnemonic_here" ]; then
        echo -e "${RED}❌ 请在config/assethub-config.json中配置真实的部署者助记词${NC}"
        return 1
    fi
    
    echo -e "${GREEN}✅ 配置文件检查通过${NC}"
    return 0
}

# 编译合约
compile_contract() {
    echo -e "${BLUE}🔨 开始编译合约...${NC}"
    
    if [ -f "scripts/compile.sh" ]; then
        chmod +x scripts/compile.sh
        ./scripts/compile.sh
    else
        echo -e "${RED}❌ 编译脚本不存在${NC}"
        return 1
    fi
}

# 部署合约
deploy_contract() {
    echo -e "${BLUE}🚀 开始部署合约...${NC}"
    
    if [ -f "scripts/deploy.sh" ]; then
        chmod +x scripts/deploy.sh
        ./scripts/deploy.sh
    else
        echo -e "${RED}❌ 部署脚本不存在${NC}"
        return 1
    fi
}

# 运行测试
run_tests() {
    echo -e "${BLUE}🧪 开始运行测试...${NC}"
    
    if [ -f "scripts/test-asset-functions.sh" ]; then
        chmod +x scripts/test-asset-functions.sh
        ./scripts/test-asset-functions.sh
    else
        echo -e "${RED}❌ 测试脚本不存在${NC}"
        return 1
    fi
}

# 资产操作
asset_operations() {
    echo -e "${BLUE}🏦 启动资产管理工具...${NC}"
    
    if [ -f "scripts/asset-manager.sh" ]; then
        chmod +x scripts/asset-manager.sh
        ./scripts/asset-manager.sh
    else
        echo -e "${RED}❌ 资产管理脚本不存在${NC}"
        return 1
    fi
}

# 查看部署状态
show_status() {
    echo -e "${BLUE}📊 查看部署状态...${NC}"
    
    echo -e "${YELLOW}=== 部署信息 ===${NC}"
    if [ -f "verification/deployment_info.json" ]; then
        jq '.' verification/deployment_info.json
    else
        echo "合约未部署"
    fi
    
    echo -e "\n${YELLOW}=== 编译产物 ===${NC}"
    if [ -d "artifacts" ]; then
        ls -la artifacts/ 2>/dev/null || echo "artifacts目录不存在"
    else
        echo "artifacts目录不存在"
    fi
    
    echo -e "\n${YELLOW}=== 测试结果 ===${NC}"
    if [ -f "tests/results/test_results.json" ]; then
        jq '.summary' tests/results/test_results.json
    else
        echo "测试结果不存在"
    fi
}

# 清理环境
clean_environment() {
    echo -e "${BLUE}🧹 清理环境...${NC}"
    
    read -p "确定要清理所有生成的文件吗？(y/N): " confirm
    if [[ $confirm =~ ^[Yy]$ ]]; then
        rm -rf artifacts/
        rm -rf verification/
        rm -rf logs/
        rm -rf tests/results/
        rm -rf tmp/
        
        # 清理Rust编译缓存
        if [ -d "contracts/target" ]; then
            rm -rf contracts/target/
        fi
        
        echo -e "${GREEN}✅ 环境清理完成${NC}"
    else
        echo "取消清理操作"
    fi
}

# 显示帮助
show_help() {
    echo -e "${BLUE}📖 帮助信息${NC}"
    echo
    echo "AssetHub测试网资产合约部署工具"
    echo
    echo "功能特性:"
    echo "  • 智能合约编译和优化"
    echo "  • 一键部署到AssetHub测试网"
    echo "  • 完整的资产管理功能"
    echo "  • 全面的功能测试套件"
    echo
    echo "快速开始:"
    echo "  1. 配置助记词到 config/assethub-config.json"
    echo "  2. 运行选项1进行完整部署流程"
    echo "  3. 使用选项5进行资产操作"
    echo
    echo "详细文档请查看 README.md"
    echo
}

# 完整部署流程
full_deployment() {
    echo -e "${GREEN}🎯 开始完整部署流程...${NC}"
    echo
    
    # 检查前置条件
    if ! check_prerequisites; then
        echo -e "${RED}❌ 前置条件检查失败${NC}"
        return 1
    fi
    
    # 检查配置文件
    if ! check_config; then
        echo -e "${RED}❌ 配置文件检查失败${NC}"
        return 1
    fi
    
    echo -e "${GREEN}✅ 前置检查完成${NC}"
    echo
    
    # 编译合约
    echo -e "${YELLOW}步骤 1/3: 编译合约${NC}"
    if ! compile_contract; then
        echo -e "${RED}❌ 合约编译失败${NC}"
        return 1
    fi
    echo -e "${GREEN}✅ 合约编译完成${NC}"
    echo
    
    # 部署合约
    echo -e "${YELLOW}步骤 2/3: 部署合约${NC}"
    if ! deploy_contract; then
        echo -e "${RED}❌ 合约部署失败${NC}"
        return 1
    fi
    echo -e "${GREEN}✅ 合约部署完成${NC}"
    echo
    
    # 运行测试
    echo -e "${YELLOW}步骤 3/3: 运行测试${NC}"
    if ! run_tests; then
        echo -e "${YELLOW}⚠️  测试运行失败，但部署已完成${NC}"
    else
        echo -e "${GREEN}✅ 测试完成${NC}"
    fi
    echo
    
    echo -e "${GREEN}🎉 完整部署流程执行完成!${NC}"
    echo -e "${BLUE}📝 部署信息: verification/deployment_info.json${NC}"
    echo -e "${BLUE}🧪 测试报告: tests/results/test_report.html${NC}"
}

# 主循环
main() {
    while true; do
        show_banner
        show_menu
        
        read -p "请输入选择 (1-9): " choice
        
        case $choice in
            1)
                full_deployment
                ;;
            2)
                if check_prerequisites && check_config; then
                    compile_contract
                fi
                ;;
            3)
                if check_prerequisites && check_config; then
                    deploy_contract
                fi
                ;;
            4)
                if [ -f "verification/deployment_info.json" ]; then
                    run_tests
                else
                    echo -e "${RED}❌ 请先部署合约${NC}"
                fi
                ;;
            5)
                if [ -f "verification/deployment_info.json" ]; then
                    asset_operations
                else
                    echo -e "${RED}❌ 请先部署合约${NC}"
                fi
                ;;
            6)
                show_status
                ;;
            7)
                clean_environment
                ;;
            8)
                show_help
                ;;
            9)
                echo -e "${GREEN}👋 感谢使用 AssetHub 部署工具!${NC}"
                exit 0
                ;;
            *)
                echo -e "${RED}❌ 无效选择${NC}"
                ;;
        esac
        
        echo
        read -p "按回车键继续..."
    done
}

# 错误处理
trap 'echo -e "\n${RED}❌ 操作被中断${NC}"; exit 1' INT TERM

# 启动主程序
main "$@"
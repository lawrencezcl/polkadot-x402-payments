#!/bin/bash

# X402支付系统测试环境配置脚本

set -e

echo "🚀 X402支付系统测试环境配置".bold.blue
echo "======================================"

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 检查Node.js版本
check_node() {
    echo -e "${BLUE}检查Node.js版本...${NC}"
    if command -v node >/dev/null 2>&1; then
        NODE_VERSION=$(node --version)
        echo -e "${GREEN}✅ Node.js版本: $NODE_VERSION${NC}"
        
        # 检查版本是否符合要求
        NODE_MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'.' -f1 | sed 's/v//')
        if [ "$NODE_MAJOR_VERSION" -lt 16 ]; then
            echo -e "${RED}❌ Node.js版本过低，需要16.0.0或更高版本${NC}"
            exit 1
        fi
    else
        echo -e "${RED}❌ 未安装Node.js，请先安装Node.js 16.0.0或更高版本${NC}"
        exit 1
    fi
}

# 检查npm版本
check_npm() {
    echo -e "${BLUE}检查npm版本...${NC}"
    if command -v npm >/dev/null 2>&1; then
        NPM_VERSION=$(npm --version)
        echo -e "${GREEN}✅ npm版本: $NPM_VERSION${NC}"
    else
        echo -e "${RED}❌ 未安装npm${NC}"
        exit 1
    fi
}

# 安装依赖
install_dependencies() {
    echo -e "${BLUE}安装测试依赖...${NC}"
    cd testing
    
    if [ -f "package.json" ]; then
        npm install
        echo -e "${GREEN}✅ 依赖安装完成${NC}"
    else
        echo -e "${RED}❌ 未找到package.json文件${NC}"
        exit 1
    fi
}

# 创建环境配置文件
create_env_file() {
    echo -e "${BLUE}创建环境配置文件...${NC}"
    
    if [ ! -f ".env" ]; then
        cat > .env << EOF
# X402支付系统测试环境配置

# 测试环境URL
TEST_BASE_URL=https://uxrjvlxmj642.space.minimaxi.com
API_BASE_URL=https://uxrjvlxmj642.space.minimaxi.com/api
WS_BASE_URL=wss://uxrjvlxmj642.space.minimaxi.com/ws

# 区块链网络配置
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/YOUR_INFURA_KEY
POLYGON_RPC_URL=https://polygon-rpc.com
BSC_RPC_URL=https://bsc-dataseed.binance.org
TESTNET_RPC_URL=https://rpc.ankr.com/eth_goerli

# 数据库配置
DATABASE_URL=postgresql://user:password@localhost:5432/x402_test

# 安全配置
JWT_SECRET=your-jwt-secret-key-for-testing
ENCRYPTION_KEY=your-encryption-key-for-testing

# 测试配置
TEST_TIMEOUT=30000
TEST_RETRIES=3
EOF
        echo -e "${GREEN}✅ 环境配置文件已创建: testing/.env${NC}"
        echo -e "${YELLOW}⚠️ 请根据实际情况修改.env文件中的配置${NC}"
    else
        echo -e "${YELLOW}⚠️ .env文件已存在，跳过创建${NC}"
    fi
}

# 创建报告目录
create_reports_dir() {
    echo -e "${BLUE}创建报告目录...${NC}"
    
    if [ ! -d "reports" ]; then
        mkdir -p reports
        echo -e "${GREEN}✅ 报告目录已创建: testing/reports/${NC}"
    else
        echo -e "${YELLOW}⚠️ 报告目录已存在${NC}"
    fi
}

# 运行快速测试
run_quick_test() {
    echo -e "${BLUE}运行快速测试验证配置...${NC}"
    
    # 运行单元测试作为快速验证
    if npm run test:unit > /dev/null 2>&1; then
        echo -e "${GREEN}✅ 快速测试通过${NC}"
    else
        echo -e "${YELLOW}⚠️ 快速测试失败，但配置可能仍然有效${NC}"
    fi
}

# 显示使用说明
show_usage() {
    echo -e "\n${BLUE}📖 使用说明${NC}"
    echo "=================="
    echo -e "${GREEN}运行所有测试:${NC}"
    echo "  npm test"
    echo ""
    echo -e "${GREEN}运行特定测试:${NC}"
    echo "  npm run test:integration    # 集成测试"
    echo "  npm run test:e2e           # 端到端测试"
    echo "  npm run test:performance   # 性能测试"
    echo "  npm run test:blockchain    # 区块链测试"
    echo "  npm run test:crosschain    # 跨链测试"
    echo "  npm run test:security      # 安全测试"
    echo ""
    echo -e "${GREEN}其他命令:${NC}"
    echo "  npm run test:unit          # 单元测试"
    echo "  npm run test:coverage      # 生成覆盖率报告"
    echo "  npm run test:watch         # 监控模式"
    echo "  npm run report:serve       # 启动报告服务器"
    echo ""
    echo -e "${GREEN}查看报告:${NC}"
    echo "  报告保存在: testing/reports/"
    echo "  启动报告服务器: npm run report:serve"
    echo ""
}

# 主函数
main() {
    echo -e "${BLUE}开始配置X402支付系统测试环境...${NC}\n"
    
    check_node
    check_npm
    install_dependencies
    create_env_file
    create_reports_dir
    run_quick_test
    
    echo -e "\n${GREEN}🎉 测试环境配置完成！${NC}"
    echo -e "${GREEN}======================================${NC}"
    
    show_usage
    
    echo -e "\n${YELLOW}💡 提示:${NC}"
    echo "1. 请根据实际情况修改 testing/.env 文件中的配置"
    echo "2. 确保测试环境的网络连接正常"
    echo "3. 如需区块链测试，请配置相应的RPC URL"
    echo "4. 建议在CI/CD流水线中运行完整测试套件"
}

# 运行主函数
main "$@"
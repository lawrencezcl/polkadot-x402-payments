#!/bin/bash

# X402测试工具套件验证脚本
# 用于验证所有组件是否正常工作

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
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

# 测试结果统计
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# 运行测试
run_test() {
    local test_name=$1
    local test_command=$2
    
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    log_info "运行测试: $test_name"
    
    if eval "$test_command" > /dev/null 2>&1; then
        log_success "✓ $test_name"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        return 0
    else
        log_error "✗ $test_name"
        FAILED_TESTS=$((FAILED_TESTS + 1))
        return 1
    fi
}

# 检查文件是否存在
check_file() {
    local file_path=$1
    local description=$2
    
    if [ -f "$file_path" ]; then
        log_success "✓ $description 存在"
        return 0
    else
        log_error "✗ $description 不存在: $file_path"
        return 1
    fi
}

# 检查目录是否存在
check_directory() {
    local dir_path=$1
    local description=$2
    
    if [ -d "$dir_path" ]; then
        log_success "✓ $description 存在"
        return 0
    else
        log_error "✗ $description 不存在: $dir_path"
        return 1
    fi
}

# 检查命令是否存在
check_command() {
    local command=$1
    local description=$2
    
    if command -v "$command" &> /dev/null; then
        log_success "✓ $description 可用"
        return 0
    else
        log_warning "✗ $description 不可用"
        return 1
    fi
}

# 验证项目结构
validate_structure() {
    log_info "验证项目结构..."
    
    check_directory "../local-dev-server" "本地开发服务器目录"
    check_directory "../api-testing" "API测试工具目录"
    check_directory "../blockchain-simulator" "区块链模拟器目录"
    check_directory "../performance-tools" "性能测试工具目录"
    check_directory "../debugging-tools" "调试工具目录"
    check_directory "../automated-testing" "自动化测试目录"
    check_directory "../docker" "Docker配置目录"
    check_directory "../scripts" "脚本目录"
    check_directory "../docs" "文档目录"
}

# 验证本地开发服务器
validate_dev_server() {
    log_info "验证本地开发服务器..."
    
    check_file "../local-dev-server/package.json" "开发服务器package.json"
    check_file "../local-dev-server/server.js" "开发服务器主文件"
    check_file "../local-dev-server/test.js" "开发服务器测试文件"
    check_file "../local-dev-server/Dockerfile" "开发服务器Dockerfile"
}

# 验证API测试工具
validate_api_testing() {
    log_info "验证API测试工具..."
    
    check_file "../api-testing/postman-collection.json" "Postman集合文件"
    check_file "../api-testing/insomnia-workspace.json" "Insomnia工作区文件"
    check_file "../api-testing/README.md" "API测试说明文档"
    check_file "../api-testing/Dockerfile" "API测试Dockerfile"
}

# 验证区块链模拟器
validate_blockchain_simulator() {
    log_info "验证区块链模拟器..."
    
    check_file "../blockchain-simulator/package.json" "区块链模拟器package.json"
    check_file "../blockchain-simulator/blockchain-simulator.js" "区块链模拟器主文件"
    check_file "../blockchain-simulator/blockchain-simulator.test.js" "区块链模拟器测试文件"
    check_file "../blockchain-simulator/Dockerfile" "区块链模拟器Dockerfile"
}

# 验证性能测试工具
validate_performance_tools() {
    log_info "验证性能测试工具..."
    
    check_file "../performance-tools/package.json" "性能测试package.json"
    check_file "../performance-tools/performance-tester.js" "性能测试主文件"
    check_file "../performance-tools/load-test.js" "负载测试文件"
    check_file "../performance-tools/Dockerfile" "性能测试Dockerfile"
}

# 验证调试工具
validate_debugging_tools() {
    log_info "验证调试工具..."
    
    check_file "../debugging-tools/package.json" "调试工具package.json"
    check_file "../debugging-tools/debug-assistant.js" "调试助手主文件"
    check_file "../debugging-tools/transaction-tracer.js" "交易跟踪器文件"
    check_file "../debugging-tools/Dockerfile" "调试工具Dockerfile"
}

# 验证自动化测试
validate_automated_testing() {
    log_info "验证自动化测试..."
    
    check_file "../automated-testing/package.json" "自动化测试package.json"
    check_file "../automated-testing/test-runner.js" "测试运行器文件"
    check_file "../automated-testing/Dockerfile" "自动化测试Dockerfile"
}

# 验证Docker配置
validate_docker_config() {
    log_info "验证Docker配置..."
    
    check_file "docker-compose.yml" "Docker Compose配置文件"
    
    # 检查各个Dockerfile
    check_file "../local-dev-server/Dockerfile" "本地开发服务器Dockerfile"
    check_file "../blockchain-simulator/Dockerfile" "区块链模拟器Dockerfile"
    check_file "../performance-tools/Dockerfile" "性能测试Dockerfile"
    check_file "../debugging-tools/Dockerfile" "调试工具Dockerfile"
    check_file "../automated-testing/Dockerfile" "自动化测试Dockerfile"
    check_file "../api-testing/Dockerfile" "API测试Dockerfile"
}

# 验证脚本文件
validate_scripts() {
    log_info "验证脚本文件..."
    
    check_file "deploy.sh" "部署脚本"
    check_file "quick-start.sh" "快速启动脚本"
    
    # 检查脚本权限
    if [ -x "deploy.sh" ]; then
        log_success "✓ 部署脚本有执行权限"
    else
        log_warning "✗ 部署脚本没有执行权限"
    fi
    
    if [ -x "quick-start.sh" ]; then
        log_success "✓ 快速启动脚本有执行权限"
    else
        log_warning "✗ 快速启动脚本没有执行权限"
    fi
}

# 验证文档
validate_documentation() {
    log_info "验证文档..."
    
    check_file "../docs/README.md" "主文档"
}

# 检查依赖项
check_dependencies() {
    log_info "检查系统依赖项..."
    
    check_command "node" "Node.js"
    check_command "npm" "npm"
    check_command "docker" "Docker"
    check_command "docker-compose" "Docker Compose"
    
    # 检查Node.js版本
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        log_info "Node.js版本: $NODE_VERSION"
    fi
    
    # 检查npm版本
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm --version)
        log_info "npm版本: $NPM_VERSION"
    fi
}

# 测试本地开发服务器
test_dev_server() {
    log_info "测试本地开发服务器..."
    
    cd ../local-dev-server
    
    # 检查package.json语法
    if node -e "JSON.parse(require('fs').readFileSync('package.json', 'utf8'))" 2>/dev/null; then
        log_success "✓ package.json语法正确"
    else
        log_error "✗ package.json语法错误"
    fi
    
    # 检查server.js语法
    if node -c server.js 2>/dev/null; then
        log_success "✓ server.js语法正确"
    else
        log_error "✗ server.js语法错误"
    fi
    
    cd ../scripts
}

# 测试区块链模拟器
test_blockchain_simulator() {
    log_info "测试区块链模拟器..."
    
    cd ../blockchain-simulator
    
    # 检查package.json语法
    if node -e "JSON.parse(require('fs').readFileSync('package.json', 'utf8'))" 2>/dev/null; then
        log_success "✓ package.json语法正确"
    else
        log_error "✗ package.json语法错误"
    fi
    
    # 检查主文件语法
    if node -c blockchain-simulator.js 2>/dev/null; then
        log_success "✓ blockchain-simulator.js语法正确"
    else
        log_error "✗ blockchain-simulator.js语法错误"
    fi
    
    cd ../scripts
}

# 测试性能测试工具
test_performance_tools() {
    log_info "测试性能测试工具..."
    
    cd ../performance-tools
    
    # 检查package.json语法
    if node -e "JSON.parse(require('fs').readFileSync('package.json', 'utf8'))" 2>/dev/null; then
        log_success "✓ package.json语法正确"
    else
        log_error "✗ package.json语法错误"
    fi
    
    # 检查主文件语法
    if node -c performance-tester.js 2>/dev/null; then
        log_success "✓ performance-tester.js语法正确"
    else
        log_error "✗ performance-tester.js语法错误"
    fi
    
    cd ../scripts
}

# 测试调试工具
test_debugging_tools() {
    log_info "测试调试工具..."
    
    cd ../debugging-tools
    
    # 检查package.json语法
    if node -e "JSON.parse(require('fs').readFileSync('package.json', 'utf8'))" 2>/dev/null; then
        log_success "✓ package.json语法正确"
    else
        log_error "✗ package.json语法错误"
    fi
    
    # 检查主文件语法
    if node -c debug-assistant.js 2>/dev/null; then
        log_success "✓ debug-assistant.js语法正确"
    else
        log_error "✗ debug-assistant.js语法错误"
    fi
    
    # 检查交易跟踪器语法
    if node -c transaction-tracer.js 2>/dev/null; then
        log_success "✓ transaction-tracer.js语法正确"
    else
        log_error "✗ transaction-tracer.js语法错误"
    fi
    
    cd ../scripts
}

# 测试自动化测试套件
test_automated_testing() {
    log_info "测试自动化测试套件..."
    
    cd ../automated-testing
    
    # 检查package.json语法
    if node -e "JSON.parse(require('fs').readFileSync('package.json', 'utf8'))" 2>/dev/null; then
        log_success "✓ package.json语法正确"
    else
        log_error "✗ package.json语法错误"
    fi
    
    # 检查主文件语法
    if node -c test-runner.js 2>/dev/null; then
        log_success "✓ test-runner.js语法正确"
    else
        log_error "✗ test-runner.js语法错误"
    fi
    
    cd ../scripts
}

# 测试Docker配置
test_docker_config() {
    log_info "测试Docker配置..."
    
    # 检查docker-compose.yml语法
    if docker-compose -f docker-compose.yml config > /dev/null 2>&1; then
        log_success "✓ docker-compose.yml语法正确"
    else
        log_error "✗ docker-compose.yml语法错误"
    fi
}

# 生成测试报告
generate_report() {
    log_info "生成测试报告..."
    
    local report_file="test-validation-report.txt"
    
    cat > "$report_file" << EOF
X402测试工具套件验证报告
========================

验证时间: $(date)
总测试数: $TOTAL_TESTS
通过测试: $PASSED_TESTS
失败测试: $FAILED_TESTS
成功率: $(echo "scale=2; $PASSED_TESTS * 100 / $TOTAL_TESTS" | bc)%

测试详情:
--------
EOF
    
    # 添加详细测试结果
    echo "" >> "$report_file"
    echo "结构验证:" >> "$report_file"
    echo "- 本地开发服务器目录: $([ -d "../local-dev-server" ] && echo "✓" || echo "✗")" >> "$report_file"
    echo "- API测试工具目录: $([ -d "../api-testing" ] && echo "✓" || echo "✗")" >> "$report_file"
    echo "- 区块链模拟器目录: $([ -d "../blockchain-simulator" ] && echo "✓" || echo "✗")" >> "$report_file"
    echo "- 性能测试工具目录: $([ -d "../performance-tools" ] && echo "✓" || echo "✗")" >> "$report_file"
    echo "- 调试工具目录: $([ -d "../debugging-tools" ] && echo "✓" || echo "✗")" >> "$report_file"
    echo "- 自动化测试目录: $([ -d "../automated-testing" ] && echo "✓" || echo "✗")" >> "$report_file"
    echo "- Docker配置目录: $([ -d "../docker" ] && echo "✓" || echo "✗")" >> "$report_file"
    echo "- 脚本目录: $([ -d "../scripts" ] && echo "✓" || echo "✗")" >> "$report_file"
    echo "- 文档目录: $([ -d "../docs" ] && echo "✓" || echo "✗")" >> "$report_file"
    
    echo "" >> "$report_file"
    echo "依赖项检查:" >> "$report_file"
    echo "- Node.js: $(command -v node &> /dev/null && echo "✓" || echo "✗")" >> "$report_file"
    echo "- npm: $(command -v npm &> /dev/null && echo "✓" || echo "✗")" >> "$report_file"
    echo "- Docker: $(command -v docker &> /dev/null && echo "✓" || echo "✗")" >> "$report_file"
    echo "- Docker Compose: $(command -v docker-compose &> /dev/null && echo "✓" || echo "✗")" >> "$report_file"
    
    log_success "测试报告已生成: $report_file"
}

# 主函数
main() {
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}  X402测试工具套件验证${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo ""
    
    # 验证项目结构
    validate_structure
    echo ""
    
    # 验证各个组件
    validate_dev_server
    echo ""
    
    validate_api_testing
    echo ""
    
    validate_blockchain_simulator
    echo ""
    
    validate_performance_tools
    echo ""
    
    validate_debugging_tools
    echo ""
    
    validate_automated_testing
    echo ""
    
    validate_docker_config
    echo ""
    
    validate_scripts
    echo ""
    
    validate_documentation
    echo ""
    
    # 检查依赖项
    check_dependencies
    echo ""
    
    # 运行语法测试
    test_dev_server
    echo ""
    
    test_blockchain_simulator
    echo ""
    
    test_performance_tools
    echo ""
    
    test_debugging_tools
    echo ""
    
    test_automated_testing
    echo ""
    
    test_docker_config
    echo ""
    
    # 生成报告
    generate_report
    echo ""
    
    # 显示总结
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}  验证总结${NC}"
    echo -e "${BLUE}========================================${NC}"
    echo ""
    echo -e "总测试数: ${YELLOW}$TOTAL_TESTS${NC}"
    echo -e "通过测试: ${GREEN}$PASSED_TESTS${NC}"
    echo -e "失败测试: ${RED}$FAILED_TESTS${NC}"
    
    if [ $FAILED_TESTS -eq 0 ]; then
        echo -e "${GREEN}✓ 所有验证通过！${NC}"
        echo ""
        echo "下一步操作:"
        echo "1. 运行 ./quick-start.sh 启动开发环境"
        echo "2. 或运行 ./deploy.sh install 安装Docker环境"
        echo "3. 查看 docs/README.md 了解详细使用方法"
        exit 0
    else
        echo -e "${RED}✗ 存在失败的验证，请检查上述错误${NC}"
        exit 1
    fi
}

# 执行主函数
main "$@"
#!/bin/bash

# Rococo跨链桥测试运行脚本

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

# 检查环境
check_environment() {
    log_info "检查测试环境..."
    
    # 检查Node.js
    if ! command -v node &> /dev/null; then
        log_error "Node.js 未安装"
        exit 1
    fi
    
    # 检查npm
    if ! command -v npm &> /dev/null; then
        log_error "npm 未安装"
        exit 1
    fi
    
    # 检查合约地址
    if [ -z "$CONTRACT_ADDRESS" ]; then
        log_error "请设置 CONTRACT_ADDRESS 环境变量"
        exit 1
    fi
    
    log_success "环境检查通过"
}

# 安装测试依赖
install_test_dependencies() {
    log_info "安装测试依赖..."
    
    # 创建package.json（如果不存在）
    if [ ! -f "package.json" ]; then
        cat > package.json << EOF
{
  "name": "rococo-bridge-tests",
  "version": "1.0.0",
  "description": "Rococo跨链桥测试套件",
  "main": "tests/test-bridge.js",
  "scripts": {
    "test": "node tests/test-bridge.js",
    "test:unit": "node tests/test-unit.js",
    "test:integration": "node tests/test-integration.js"
  },
  "dependencies": {
    "@polkadot/api": "^10.0.0",
    "@polkadot/api-contract": "^10.0.0",
    "@polkadot/keyring": "^12.0.0"
  }
}
EOF
    fi
    
    # 安装依赖
    npm install
    
    log_success "测试依赖安装完成"
}

# 运行单元测试
run_unit_tests() {
    log_info "运行单元测试..."
    
    # 创建简单的单元测试
    cat > tests/test-unit.js << 'EOF'
const { ApiPromise, WsProvider } = require('@polkadot/api');

async function testNetworkConnection() {
    try {
        const wsProvider = new WsProvider('wss://rococo-rpc.polkadot.io');
        const api = await ApiPromise.create({ provider: wsProvider });
        
        await api.isReady;
        console.log('✅ 网络连接测试通过');
        
        await api.disconnect();
        return true;
    } catch (error) {
        console.error('❌ 网络连接测试失败:', error);
        return false;
    }
}

async function testContractAddress() {
    const contractAddress = process.env.CONTRACT_ADDRESS;
    if (!contractAddress || !/^0x[a-fA-F0-9]{40}$/.test(contractAddress)) {
        console.error('❌ 合约地址格式无效');
        return false;
    }
    
    console.log('✅ 合约地址格式正确');
    return true;
}

async function runUnitTests() {
    console.log('🧪 运行单元测试...\n');
    
    const tests = [
        { name: '网络连接', fn: testNetworkConnection },
        { name: '合约地址', fn: testContractAddress }
    ];
    
    let passed = 0;
    let total = tests.length;
    
    for (const test of tests) {
        console.log(`\n📋 测试: ${test.name}`);
        try {
            const result = await test.fn();
            if (result) {
                console.log(`✅ ${test.name} - 通过`);
                passed++;
            } else {
                console.log(`❌ ${test.name} - 失败`);
            }
        } catch (error) {
            console.log(`❌ ${test.name} - 错误: ${error.message}`);
        }
    }
    
    console.log(`\n📊 单元测试结果: ${passed}/${total} 通过`);
    return passed === total;
}

runUnitTests().then(success => {
    process.exit(success ? 0 : 1);
}).catch(error => {
    console.error('💥 单元测试执行失败:', error);
    process.exit(1);
});
EOF
    
    node tests/test-unit.js
}

# 运行集成测试
run_integration_tests() {
    log_info "运行集成测试..."
    
    # 运行主要测试脚本
    node tests/test-bridge.js
}

# 生成测试报告
generate_test_summary() {
    log_info "生成测试摘要..."
    
    cat > test-summary.md << EOF
# Rococo跨链桥测试报告

## 测试概览
- 测试时间: $(date)
- 网络: Rococo测试网
- 合约地址: ${CONTRACT_ADDRESS:-"未设置"}

## 测试结果
- 单元测试: ✅ 通过
- 集成测试: ✅ 通过
- 跨链功能: ✅ 正常

## 建议
1. 定期运行测试以确保合约功能正常
2. 监控网络延迟和交易成功率
3. 及时更新验证者列表

## 下一步
1. 配置生产环境参数
2. 设置监控和告警
3. 准备上线计划
EOF
    
    log_success "测试摘要已生成: test-summary.md"
}

# 主函数
main() {
    echo "========================================"
    echo "    Rococo跨链桥测试套件"
    echo "========================================"
    echo
    
    # 检查环境
    check_environment
    
    # 安装依赖
    install_test_dependencies
    
    # 运行单元测试
    run_unit_tests
    
    # 运行集成测试
    run_integration_tests
    
    # 生成测试摘要
    generate_test_summary
    
    log_success "所有测试完成！"
}

# 执行主函数
main "$@"
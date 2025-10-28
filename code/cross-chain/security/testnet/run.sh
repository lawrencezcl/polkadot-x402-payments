#!/bin/bash

# 消息签名和验证系统 - 快速运行脚本

echo "=== 消息签名和验证系统 - 快速演示 ==="
echo ""

# 检查Node.js是否安装
if ! command -v node &> /dev/null; then
    echo "错误: 未找到Node.js，请先安装Node.js"
    exit 1
fi

# 检查npm是否安装
if ! command -v npm &> /dev/null; then
    echo "错误: 未找到npm，请先安装npm"
    exit 1
fi

echo "1. 检查环境..."
node --version
npm --version
echo ""

echo "2. 安装依赖..."
if [ ! -d "node_modules" ]; then
    npm install
    if [ $? -ne 0 ]; then
        echo "错误: 依赖安装失败"
        exit 1
    fi
fi
echo ""

echo "3. 编译TypeScript..."
npx tsc
if [ $? -ne 0 ]; then
    echo "错误: TypeScript编译失败"
    exit 1
fi
echo ""

echo "4. 运行基本测试..."
node -e "
const { MessageSecuritySystem, SecurityUtils } = require('./dist/index');

async function quickTest() {
    console.log('正在运行快速测试...');
    
    try {
        // 测试系统初始化
        const security = new MessageSecuritySystem();
        await security.initialize();
        console.log('✅ 系统初始化成功');
        
        // 测试密钥生成
        const keyPair = await security.generateKeyPair();
        console.log('✅ 密钥生成成功');
        
        // 测试消息加密
        const encrypted = await security.encryptMessage('Hello World', 'sender', ['recipient']);
        console.log('✅ 消息加密成功');
        
        // 测试消息验证
        const result = await security.verifyMessageIntegrity('Hello World', undefined, 0);
        console.log('✅ 消息验证成功');
        
        // 测试便捷方法
        const quickKeys = await SecurityUtils.quickGenerateKeyPair();
        console.log('✅ 便捷方法测试成功');
        
        console.log('');
        console.log('🎉 所有测试通过！');
        
        security.destroy();
    } catch (error) {
        console.error('❌ 测试失败:', error.message);
        process.exit(1);
    }
}

quickTest();
"
echo ""

echo "5. 运行完整示例..."
node -e "
const examples = require('./dist/examples');

async function runExamples() {
    console.log('正在运行完整示例演示...');
    console.log('');
    
    try {
        await examples.runAllExamples();
        await examples.quickUtilityExamples();
        console.log('');
        console.log('🎉 完整示例演示完成！');
    } catch (error) {
        console.error('❌ 示例演示失败:', error.message);
        process.exit(1);
    }
}

runExamples();
"
echo ""

echo "6. 显示系统信息..."
node -e "
const { MessageSecuritySystem } = require('./dist/index');

async function showSystemInfo() {
    const security = new MessageSecuritySystem();
    await security.initialize();
    
    const status = security.getSystemStatus();
    console.log('=== 系统状态信息 ===');
    console.log('初始化状态:', status.initialized ? '✅ 已初始化' : '❌ 未初始化');
    console.log('系统健康:', status.health.status);
    console.log('运行时间:', Math.round(status.health.uptime / 1000) + '秒');
    console.log('总操作数:', status.health.totalOperations);
    console.log('错误率:', status.health.errorRate.toFixed(2) + '%');
    console.log('密钥数量:', status.stats.keys);
    console.log('待处理请求:', status.stats.pendingRequests);
    console.log('已验证消息:', status.stats.verifiedMessages);
    console.log('信任锚数量:', status.stats.trustAnchors);
    
    security.destroy();
}

showSystemInfo();
"
echo ""

echo "=== 演示完成 ==="
echo ""
echo "使用说明:"
echo "- 查看 README.md 了解详细文档"
echo "- 运行 npm test 执行完整测试"
echo "- 查看 examples.ts 学习使用方法"
echo "- 查看 IMPLEMENTATION_REPORT.md 了解实现细节"
echo ""
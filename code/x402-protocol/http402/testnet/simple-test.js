#!/usr/bin/env node

/**
 * HTTP 402 简单测试
 * 使用随机端口避免冲突
 */

const HTTP402TestSuite = require('./test-suite');

async function runSimpleTest() {
    console.log('🧪 HTTP 402 简单功能测试');
    console.log('=' .repeat(40));

    // 使用随机端口避免冲突
    const port = Math.floor(Math.random() * 1000) + 9000;
    console.log(`使用端口: ${port}`);

    let testSuite = null;

    try {
        testSuite = new HTTP402TestSuite();
        await testSuite.initialize({ port });

        // 测试1: 免费资源
        console.log('\n📄 测试1: 访问免费资源');
        const freeResponse = await testSuite.client.getPremiumContent('free-test');
        console.log(`状态码: ${freeResponse.statusCode} (期望: 200)`);

        // 测试2: 添加付费资源
        console.log('\n💰 测试2: 添加付费资源');
        await testSuite.addPaymentResource('paid-test', 5.99);
        console.log('✅ 付费资源添加成功');

        // 测试3: 访问未付费资源
        console.log('\n🔒 测试3: 访问未付费资源');
        try {
            const lockedResponse = await testSuite.client.getPremiumContent('paid-test');
            console.log(`状态码: ${lockedResponse.statusCode} (期望: 402)`);
            console.log(`错误消息: ${lockedResponse.json().error.message}`);
        } catch (error) {
            console.log(`预期错误（重试失败）: ${error.message}`);
        }

        // 测试4: 执行支付
        console.log('\n💳 测试4: 执行支付');
        const paymentResponse = await testSuite.client.makePayment('paid-test', 'test_payment', 5.99);
        console.log(`支付状态: ${paymentResponse.statusCode} (期望: 200)`);

        // 测试5: 访问已付费资源
        console.log('\n🔓 测试5: 访问已付费资源');
        const unlockedResponse = await testSuite.client.getPremiumContent('paid-test');
        console.log(`状态码: ${unlockedResponse.statusCode} (期望: 200)`);

        console.log('\n✅ 所有测试完成！');

        // 显示统计信息
        const stats = testSuite.client.getStatistics();
        console.log('\n📊 统计信息:');
        console.log(`总请求数: ${stats.totalRequests}`);
        console.log(`成功率: ${stats.successRate}`);
        console.log(`402响应数: ${stats.requests402}`);

    } catch (error) {
        console.error('❌ 测试失败:', error.message);
    } finally {
        if (testSuite && testSuite.server) {
            await testSuite.cleanup();
        }
    }
}

runSimpleTest();
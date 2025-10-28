/**
 * 跨链资产转移测试使用示例
 */

import { CrossChainAssetTestSuite } from '../tests/cross-chain-asset-test-suite';
import { TransferStateManager } from '../monitoring/transfer-state-manager';
import { FeeAndRateManager } from '../monitoring/fee-and-rate-manager';
import { TestDataGenerator } from '../data/test-data-generator';
import { TESTNET_ASSETS, CROSS_CHAIN_ROUTES } from '../config/networks';
import { TransferStatus } from '../../types';

/**
 * 快速开始示例
 */
export async function quickStartExample(): Promise<void> {
    console.log('🚀 跨链资产转移测试 - 快速开始示例\n');

    // 1. 初始化测试套件
    const testSuite = new CrossChainAssetTestSuite();
    const stateManager = new TransferStateManager();
    const feeManager = new FeeAndRateManager();
    const dataGenerator = new TestDataGenerator();

    console.log('✅ 组件初始化完成');

    // 2. 生成测试数据
    const testTransfers = dataGenerator.generateBatchTransfers(10);
    console.log(`📊 生成了 ${testTransfers.length} 个测试转移`);

    // 3. 创建转移状态
    for (const transfer of testTransfers) {
        stateManager.createTransferState(transfer);
    }
    console.log('📝 转移状态创建完成');

    // 4. 模拟状态变更
    for (let i = 0; i < 5; i++) {
        const transfer = testTransfers[i];
        const statusFlow = [
            TransferStatus.PENDING,
            TransferStatus.LOCKED,
            TransferStatus.VERIFIED,
            TransferStatus.BRIDGING,
            TransferStatus.UNLOCKED,
            TransferStatus.COMPLETED
        ];

        for (const status of statusFlow) {
            await new Promise(resolve => setTimeout(resolve, 100));
            stateManager.updateTransferStatus(transfer.id, status, {
                message: `状态更新为 ${status}`,
                txHash: `0x${Math.random().toString(16).substr(2, 64)}`
            });
        }
    }
    console.log('🔄 状态变更模拟完成');

    // 5. 费用计算示例
    const feeExample = feeManager.calculateTransferFee(
        '1000000000', // 1 DOT
        'DOT',
        0, // Polkadot
        1  // Rococo
    );
    console.log('💰 费用计算示例:');
    console.log(`   转移金额: ${feeExample.amount} DOT`);
    console.log(`   费用: ${feeExample.totalCost} DOT`);
    console.log(`   净收入: ${feeExample.netAmount} DOT`);

    // 6. 汇率查询示例
    const dotEthRate = feeManager.getExchangeRate('DOT', 'ETH');
    if (dotEthRate) {
        console.log('💱 汇率信息:');
        console.log(`   DOT/ETH: ${dotEthRate.rate}`);
        console.log(`   更新时间: ${new Date(dotEthRate.lastUpdated).toLocaleString()}`);
    }

    // 7. 获取监控指标
    const metrics = stateManager.getMetrics();
    console.log('📈 监控指标:');
    console.log(`   总转移数: ${metrics.totalTransfers}`);
    console.log(`   成功转移: ${metrics.successfulTransfers}`);
    console.log(`   失败转移: ${metrics.failedTransfers}`);
    console.log(`   活跃转移: ${metrics.activeTransfers}`);
    console.log(`   成功率: ${((metrics.successfulTransfers / metrics.totalTransfers) * 100).toFixed(2)}%`);

    console.log('\n🎉 快速开始示例完成！');
}

/**
 * 完整测试流程示例
 */
export async function fullTestFlowExample(): Promise<void> {
    console.log('🧪 完整测试流程示例\n');

    const testSuite = new CrossChainAssetTestSuite();

    try {
        // 运行完整的测试套件
        const results = await testSuite.runAllTests();
        
        console.log('\n📊 测试结果汇总:');
        console.log(`总测试组: ${results.totalGroups}`);
        console.log(`总测试数: ${results.totalTests}`);
        console.log(`通过: ${results.passedTests}`);
        console.log(`失败: ${results.failedTests}`);
        console.log(`成功率: ${results.successRate.toFixed(2)}%`);

        if (results.successRate >= 90) {
            console.log('✅ 测试通过！');
        } else {
            console.log('❌ 测试失败！');
        }

    } catch (error) {
        console.error('测试执行失败:', error);
    }
}

/**
 * 性能测试示例
 */
export async function performanceTestExample(): Promise<void> {
    console.log('⚡ 性能测试示例\n');

    const stateManager = new TransferStateManager();
    const feeManager = new FeeAndRateManager();
    const dataGenerator = new TestDataGenerator();

    // 1. 并发测试
    console.log('🔄 并发测试...');
    const concurrentTransfers = dataGenerator.generatePerformanceTestData(50);
    const startTime = Date.now();

    for (const transfer of concurrentTransfers) {
        stateManager.createTransferState(transfer);
    }

    const creationTime = Date.now() - startTime;
    console.log(`创建50个转移耗时: ${creationTime}ms`);
    console.log(`平均创建时间: ${(creationTime / 50).toFixed(2)}ms`);

    // 2. 费用计算性能测试
    console.log('\n💰 费用计算性能测试...');
    const feeStartTime = Date.now();

    for (let i = 0; i < 1000; i++) {
        feeManager.calculateTransferFee(
            '1000000000',
            'DOT',
            0,
            1
        );
    }

    const feeEndTime = Date.now();
    const feeDuration = feeEndTime - feeStartTime;
    console.log(`1000次费用计算耗时: ${feeDuration}ms`);
    console.log(`平均计算时间: ${(feeDuration / 1000).toFixed(2)}ms`);

    // 3. 内存使用测试
    console.log('\n💾 内存使用测试...');
    const memUsage = process.memoryUsage();
    console.log(`堆内存使用: ${(memUsage.heapUsed / 1024 / 1024).toFixed(2)} MB`);
    console.log(`堆内存总量: ${(memUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`);
    console.log(`内存使用率: ${((memUsage.heapUsed / memUsage.heapTotal) * 100).toFixed(2)}%`);

    console.log('\n🎯 性能测试完成！');
}

/**
 * 监控告警示例
 */
export async function monitoringAlertExample(): Promise<void> {
    console.log('🚨 监控告警示例\n');

    const stateManager = new TransferStateManager();
    const dataGenerator = new TestDataGenerator();

    // 订阅状态更新事件
    stateManager.onStatusUpdate((data) => {
        console.log(`状态更新: ${data.transferId} -> ${data.state.currentStatus}`);
    });

    // 订阅告警事件
    stateManager.onAlert((alert) => {
        console.log(`🚨 告警: ${alert.title} - ${alert.message}`);
    });

    // 创建测试转移并触发各种状态
    const transfer = dataGenerator.generateRandomTransfer();
    stateManager.createTransferState(transfer);

    // 模拟正常流程
    await simulateNormalFlow(stateManager, transfer.id);

    // 模拟超时情况
    await simulateTimeout(stateManager, transfer.id);

    // 模拟失败情况
    await simulateFailure(stateManager, transfer.id);

    // 显示告警
    const alerts = stateManager.getAlerts();
    console.log(`\n📋 总共触发 ${alerts.length} 个告警:`);
    alerts.forEach(alert => {
        console.log(`- [${alert.severity}] ${alert.title}: ${alert.message}`);
    });
}

/**
 * 费用管理示例
 */
export async function feeManagementExample(): Promise<void> {
    console.log('💰 费用管理示例\n');

    const feeManager = new FeeAndRateManager();

    // 1. 不同资产的费用计算
    console.log('📊 不同资产的费用计算:');
    const assets = ['DOT', 'ROC', 'USDT', 'ETH'];
    
    for (const assetSymbol of assets) {
        const asset = TESTNET_ASSETS[assetSymbol];
        if (!asset) continue;

        const feeCalculation = feeManager.calculateTransferFee(
            '1000000000', // 基础金额
            assetSymbol,
            asset.chainId,
            1 // 目标链
        );

        console.log(`${assetSymbol}:`);
        console.log(`  费用率: ${(feeCalculation.fee.feeRate * 100).toFixed(3)}%`);
        console.log(`  固定费用: ${feeCalculation.fee.fixedFee}`);
        console.log(`  Gas费用: ${feeCalculation.fee.gasFee}`);
        console.log(`  总费用: ${feeCalculation.totalCost}`);
        console.log(`  净收入: ${feeCalculation.netAmount}`);
    }

    // 2. 汇率查询和转换
    console.log('\n💱 汇率查询:');
    const ratePairs = [
        ['DOT', 'ETH'],
        ['ROC', 'ETH'],
        ['USDT', 'ETH']
    ];

    for (const [from, to] of ratePairs) {
        const rate = feeManager.getExchangeRate(from, to);
        if (rate) {
            console.log(`${from}/${to}: ${rate.rate} (${rate.source})`);
        }
    }

    // 3. 费用合理性验证
    console.log('\n✅ 费用合理性验证:');
    const validation = feeManager.validateFeeReasonableness('DOT', 0, '1000000000');
    console.log(`是否合理: ${validation.isReasonable}`);
    if (validation.warnings.length > 0) {
        console.log('警告:', validation.warnings.join(', '));
    }
    if (validation.suggestions.length > 0) {
        console.log('建议:', validation.suggestions.join(', '));
    }

    // 4. 汇率历史和波动性
    console.log('\n📈 汇率波动性分析:');
    const volatility = feeManager.calculateVolatility('DOT', 'ETH', 24);
    console.log(`DOT/ETH 24小时波动性: ${volatility.toFixed(2)}%`);

    console.log('\n💰 费用管理示例完成！');
}

// 辅助函数
async function simulateNormalFlow(stateManager: TransferStateManager, transferId: string): Promise<void> {
    const flow = [
        TransferStatus.PENDING,
        TransferStatus.LOCKED,
        TransferStatus.VERIFIED,
        TransferStatus.BRIDGING,
        TransferStatus.UNLOCKED,
        TransferStatus.COMPLETED
    ];

    for (const status of flow) {
        await new Promise(resolve => setTimeout(resolve, 200));
        stateManager.updateTransferStatus(transferId, status, {
            message: `正常流程: ${status}`
        });
    }
}

async function simulateTimeout(stateManager: TransferStateManager, transferId: string): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 100));
    stateManager.updateTransferStatus(transferId, TransferStatus.PENDING, {
        message: '开始超时测试'
    });
    
    // 模拟长时间停留
    await new Promise(resolve => setTimeout(resolve, 100));
    // 超时处理由 TransferStateManager 自动触发
}

async function simulateFailure(stateManager: TransferStateManager, transferId: string): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 100));
    stateManager.updateTransferStatus(transferId, TransferStatus.FAILED, {
        message: '模拟失败',
        error: 'Network connection failed'
    });
}

/**
 * 运行所有示例
 */
export async function runAllExamples(): Promise<void> {
    console.log('🎬 开始运行所有示例...\n');

    try {
        await quickStartExample();
        console.log('\n' + '='.repeat(50) + '\n');

        await fullTestFlowExample();
        console.log('\n' + '='.repeat(50) + '\n');

        await performanceTestExample();
        console.log('\n' + '='.repeat(50) + '\n');

        await monitoringAlertExample();
        console.log('\n' + '='.repeat(50) + '\n');

        await feeManagementExample();
        
        console.log('\n🎉 所有示例运行完成！');

    } catch (error) {
        console.error('示例运行失败:', error);
    }
}

// 如果直接运行此文件，执行所有示例
if (require.main === module) {
    runAllExamples().catch(console.error);
}
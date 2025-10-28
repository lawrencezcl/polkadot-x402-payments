#!/usr/bin/env node

/**
 * HTTP 402 Payment Required 测试主程序
 * 运行完整的测试套件和验证工具
 */

const HTTP402TestSuite = require('./test-suite');
const HTTP402Validator = require('./validator');

class HTTP402TestRunner {
    constructor() {
        this.testSuite = null;
        this.validator = null;
    }

    /**
     * 运行完整测试
     */
    async runFullTest() {
        console.log('🚀 HTTP 402 Payment Required 完整测试套件');
        console.log('=' .repeat(60));
        console.log('开始时间:', new Date().toISOString());
        console.log('');

        try {
            // 初始化测试环境
            this.testSuite = new HTTP402TestSuite();
            await this.testSuite.initialize({
                port: 8080,
                maxRetries: 3,
                userId: 'test-runner-001'
            });

            // 运行测试套件
            await this.testSuite.runAllTests();

            // 运行验证工具
            console.log('\n🔬 开始验证阶段...');
            this.validator = new HTTP402Validator({
                baseURL: 'http://localhost:8080',
                maxRetries: 3,
                userId: 'validator-001'
            });

            await this.validator.runFullValidation();

            // 生成综合报告
            this.generateComprehensiveReport();

        } catch (error) {
            console.error('❌ 测试运行失败:', error.message);
            console.error(error.stack);
        } finally {
            // 清理环境
            if (this.testSuite) {
                await this.testSuite.cleanup();
            }
        }
    }

    /**
     * 生成综合报告
     */
    generateComprehensiveReport() {
        console.log('\n📋 综合测试报告');
        console.log('=' .repeat(60));

        const testReport = this.testSuite.exportTestReport();
        const validationReport = this.validator.exportValidationReport();

        console.log('\n🧪 测试套件结果:');
        console.log(`  总测试数: ${testReport.summary.total}`);
        console.log(`  通过: ${testReport.summary.passed} ✅`);
        console.log(`  失败: ${testReport.summary.failed} ❌`);
        console.log(`  成功率: ${(testReport.summary.passed / testReport.summary.total * 100).toFixed(1)}%`);

        console.log('\n🔬 验证工具结果:');
        console.log(`  总验证数: ${validationReport.summary.total}`);
        console.log(`  通过: ${validationReport.summary.passed} ✅`);
        console.log(`  失败: ${validationReport.summary.failed} ❌`);
        console.log(`  成功率: ${(validationReport.summary.passed / validationReport.summary.total * 100).toFixed(1)}%`);

        console.log('\n📊 客户端统计:');
        console.log(JSON.stringify(testReport.clientStatistics, null, 2));

        console.log('\n🔧 错误处理器统计:');
        console.log(JSON.stringify(testReport.errorHandlerStatistics, null, 2));

        // 保存报告到文件
        this.saveReports(testReport, validationReport);

        // 最终评估
        this.generateFinalAssessment(testReport, validationReport);
    }

    /**
     * 保存报告到文件
     */
    saveReports(testReport, validationReport) {
        const fs = require('fs');
        const path = require('path');

        const reportsDir = path.join(__dirname, 'reports');
        if (!fs.existsSync(reportsDir)) {
            fs.mkdirSync(reportsDir);
        }

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        
        // 保存测试报告
        const testReportPath = path.join(reportsDir, `test-report-${timestamp}.json`);
        fs.writeFileSync(testReportPath, JSON.stringify(testReport, null, 2));
        console.log(`\n💾 测试报告已保存: ${testReportPath}`);

        // 保存验证报告
        const validationReportPath = path.join(reportsDir, `validation-report-${timestamp}.json`);
        fs.writeFileSync(validationReportPath, JSON.stringify(validationReport, null, 2));
        console.log(`💾 验证报告已保存: ${validationReportPath}`);

        // 保存综合报告
        const comprehensiveReport = {
            timestamp,
            testReport,
            validationReport,
            summary: {
                testSuccess: testReport.summary.passed / testReport.summary.total,
                validationSuccess: validationReport.summary.passed / validationReport.summary.total,
                overallSuccess: (testReport.summary.passed + validationReport.summary.passed) / 
                               (testReport.summary.total + validationReport.summary.total)
            }
        };

        const comprehensiveReportPath = path.join(reportsDir, `comprehensive-report-${timestamp}.json`);
        fs.writeFileSync(comprehensiveReportPath, JSON.stringify(comprehensiveReport, null, 2));
        console.log(`💾 综合报告已保存: ${comprehensiveReportPath}`);
    }

    /**
     * 生成最终评估
     */
    generateFinalAssessment(testReport, validationReport) {
        console.log('\n🎯 最终评估');
        console.log('=' .repeat(40));

        const testSuccessRate = testReport.summary.passed / testReport.summary.total;
        const validationSuccessRate = validationReport.summary.passed / validationReport.summary.total;
        const overallSuccessRate = (testReport.summary.passed + validationReport.summary.passed) / 
                                  (testReport.summary.total + validationReport.summary.total);

        let grade = 'F';
        let assessment = '';

        if (overallSuccessRate >= 0.95) {
            grade = 'A+';
            assessment = '优秀 - HTTP 402实现完全符合标准';
        } else if (overallSuccessRate >= 0.90) {
            grade = 'A';
            assessment = '良好 - HTTP 402实现基本符合标准';
        } else if (overallSuccessRate >= 0.80) {
            grade = 'B';
            assessment = '中等 - HTTP 402实现需要改进';
        } else if (overallSuccessRate >= 0.70) {
            grade = 'C';
            assessment = '及格 - HTTP 402实现存在较多问题';
        } else {
            grade = 'F';
            assessment = '不及格 - HTTP 402实现存在严重问题';
        }

        console.log(`综合评分: ${grade} (${(overallSuccessRate * 100).toFixed(1)}%)`);
        console.log(`评估结果: ${assessment}`);

        console.log('\n📈 详细评分:');
        console.log(`  测试套件: ${(testSuccessRate * 100).toFixed(1)}%`);
        console.log(`  验证工具: ${(validationSuccessRate * 100).toFixed(1)}%`);
        console.log(`  整体评分: ${(overallSuccessRate * 100).toFixed(1)}%`);

        console.log('\n💡 改进建议:');
        if (testReport.summary.failed > 0) {
            console.log('  - 检查测试套件中失败的测试项目');
        }
        if (validationReport.summary.failed > 0) {
            console.log('  - 检查验证工具中失败的验证项目');
        }
        if (testReport.clientStatistics.requests402 > 0) {
            console.log('  - 优化402状态码的处理逻辑');
        }
        if (parseFloat(testReport.clientStatistics.averageDuration.replace('ms', '')) > 1000) {
            console.log('  - 优化响应时间性能');
        }

        console.log('\n✅ 测试完成!');
        console.log('结束时间:', new Date().toISOString());
    }

    /**
     * 运行快速测试
     */
    async runQuickTest() {
        console.log('⚡ HTTP 402 快速测试');
        console.log('=' .repeat(40));

        try {
            this.testSuite = new HTTP402TestSuite();
            await this.testSuite.initialize({ port: 8080 });

            // 只运行核心测试
            const coreTests = [
                { name: '免费资源访问', test: () => this.testSuite.testFreeResourceAccess() },
                { name: '付费资源未支付访问', test: () => this.testSuite.testPremiumResourceWithoutPayment() },
                { name: '付费资源已支付访问', test: () => this.testSuite.testPremiumResourceWithPayment() }
            ];

            for (const test of coreTests) {
                try {
                    console.log(`\n📋 运行测试: ${test.name}`);
                    await test.test();
                    console.log(`✅ ${test.name} - 通过`);
                } catch (error) {
                    console.log(`❌ ${test.name} - 失败: ${error.message}`);
                }
            }

        } catch (error) {
            console.error('❌ 快速测试失败:', error.message);
        } finally {
            if (this.testSuite) {
                await this.testSuite.cleanup();
            }
        }
    }

    /**
     * 运行验证工具
     */
    async runValidationOnly() {
        console.log('🔬 HTTP 402 验证工具');
        console.log('=' .repeat(40));

        try {
            this.testSuite = new HTTP402TestSuite();
            await this.testSuite.initialize({ port: 8080 });

            this.validator = new HTTP402Validator({
                baseURL: 'http://localhost:8080'
            });

            await this.validator.runFullValidation();

        } catch (error) {
            console.error('❌ 验证失败:', error.message);
        } finally {
            if (this.testSuite) {
                await this.testSuite.cleanup();
            }
        }
    }
}

// 主程序入口
if (require.main === module) {
    const runner = new HTTP402TestRunner();
    const args = process.argv.slice(2);

    switch (args[0]) {
        case 'quick':
            runner.runQuickTest();
            break;
        case 'validation':
            runner.runValidationOnly();
            break;
        case 'full':
        default:
            runner.runFullTest();
            break;
    }
}

module.exports = HTTP402TestRunner;
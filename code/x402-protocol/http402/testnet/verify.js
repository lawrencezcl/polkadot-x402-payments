#!/usr/bin/env node

/**
 * HTTP 402 测试套件验证脚本
 * 验证所有组件是否正确安装和配置
 */

const fs = require('fs');
const path = require('path');

class HTTP402Verifier {
    constructor() {
        this.errors = [];
        this.warnings = [];
        this.passed = 0;
        this.total = 0;
    }

    /**
     * 运行所有验证
     */
    async runAllVerifications() {
        console.log('🔍 HTTP 402 测试套件验证');
        console.log('=' .repeat(50));

        // 1. 检查文件完整性
        this.verifyFileIntegrity();

        // 2. 检查依赖
        this.verifyDependencies();

        // 3. 检查配置
        this.verifyConfiguration();

        // 4. 检查模块导入
        this.verifyModules();

        // 5. 快速功能测试
        await this.quickFunctionalityTest();

        // 6. 生成报告
        this.generateReport();
    }

    /**
     * 验证文件完整性
     */
    verifyFileIntegrity() {
        console.log('\n📁 1. 验证文件完整性');
        console.log('-'.repeat(30));

        const requiredFiles = [
            'index.js',
            'server.js',
            'client.js',
            'error-handler.js',
            'test-suite.js',
            'validator.js',
            'demo.js',
            'config.js',
            'package.json',
            'README.md',
            '.gitignore',
            'start.sh'
        ];

        requiredFiles.forEach(file => {
            this.total++;
            const filePath = path.join(__dirname, file);
            
            if (fs.existsSync(filePath)) {
                const stats = fs.statSync(filePath);
                console.log(`   ✅ ${file} (${stats.size} bytes)`);
                this.passed++;
            } else {
                console.log(`   ❌ ${file} - 文件缺失`);
                this.errors.push(`缺少文件: ${file}`);
            }
        });
    }

    /**
     * 验证依赖
     */
    verifyDependencies() {
        console.log('\n📦 2. 验证依赖');
        console.log('-'.repeat(30));

        this.total++;
        try {
            const packagePath = path.join(__dirname, 'package.json');
            const packageContent = fs.readFileSync(packagePath, 'utf8');
            const packageJson = JSON.parse(packageContent);

            console.log(`   ✅ package.json 格式正确`);
            console.log(`   ✅ 包名: ${packageJson.name}`);
            console.log(`   ✅ 版本: ${packageJson.version}`);
            console.log(`   ✅ 许可证: ${packageJson.license}`);
            this.passed++;

            // 检查Node.js版本要求
            const nodeVersion = process.version;
            const requiredVersion = packageJson.engines?.node;
            if (requiredVersion) {
                console.log(`   ✅ Node.js要求: ${requiredVersion}`);
                console.log(`   ✅ 当前版本: ${nodeVersion}`);
            }
        } catch (error) {
            console.log(`   ❌ package.json 读取失败: ${error.message}`);
            this.errors.push(`package.json错误: ${error.message}`);
        }
    }

    /**
     * 验证配置
     */
    verifyConfiguration() {
        console.log('\n⚙️ 3. 验证配置');
        console.log('-'.repeat(30));

        this.total++;
        try {
            const config = require('./config.js');
            
            // 检查基本配置结构
            const requiredSections = [
                'server', 'client', 'errorHandler', 
                'test', 'validation', 'payment'
            ];

            let allSectionsPresent = true;
            requiredSections.forEach(section => {
                if (config[section]) {
                    console.log(`   ✅ 配置节: ${section}`);
                } else {
                    console.log(`   ❌ 配置节缺失: ${section}`);
                    allSectionsPresent = false;
                }
            });

            if (allSectionsPresent) {
                console.log(`   ✅ 配置结构完整`);
                this.passed++;
            } else {
                this.errors.push('配置结构不完整');
            }
        } catch (error) {
            console.log(`   ❌ config.js 加载失败: ${error.message}`);
            this.errors.push(`配置错误: ${error.message}`);
        }
    }

    /**
     * 验证模块导入
     */
    verifyModules() {
        console.log('\n🔧 4. 验证模块导入');
        console.log('-'.repeat(30));

        const modules = [
            { name: 'Server', path: './server.js' },
            { name: 'Client', path: './client.js' },
            { name: 'ErrorHandler', path: './error-handler.js' },
            { name: 'TestSuite', path: './test-suite.js' },
            { name: 'Validator', path: './validator.js' }
        ];

        modules.forEach(module => {
            this.total++;
            try {
                require(module.path);
                console.log(`   ✅ ${module.name} 模块导入成功`);
                this.passed++;
            } catch (error) {
                console.log(`   ❌ ${module.name} 模块导入失败: ${error.message}`);
                this.errors.push(`模块${module.name}导入失败: ${error.message}`);
            }
        });
    }

    /**
     * 快速功能测试
     */
    async quickFunctionalityTest() {
        console.log('\n⚡ 5. 快速功能测试');
        console.log('-'.repeat(30));

        this.total++;
        try {
            // 测试服务器创建
            const HTTPServer402 = require('./server.js');
            const server = new HTTPServer402(0); // 使用随机端口
            console.log(`   ✅ 服务器实例创建成功`);

            // 测试客户端创建
            const HTTPClient402 = require('./client.js');
            const client = new HTTPClient402();
            console.log(`   ✅ 客户端实例创建成功`);

            // 测试错误处理器创建
            const HTTP402ErrorHandler = require('./error-handler.js');
            const errorHandler = new HTTP402ErrorHandler();
            console.log(`   ✅ 错误处理器实例创建成功`);

            this.passed++;
        } catch (error) {
            console.log(`   ❌ 功能测试失败: ${error.message}`);
            this.errors.push(`功能测试失败: ${error.message}`);
        }
    }

    /**
     * 生成验证报告
     */
    generateReport() {
        console.log('\n📊 验证报告');
        console.log('=' .repeat(50));

        const successRate = (this.passed / this.total * 100).toFixed(1);
        
        console.log(`总检查项: ${this.total}`);
        console.log(`通过: ${this.passed} ✅`);
        console.log(`失败: ${this.total - this.passed} ❌`);
        console.log(`成功率: ${successRate}%`);

        if (this.errors.length > 0) {
            console.log('\n❌ 错误列表:');
            this.errors.forEach((error, index) => {
                console.log(`   ${index + 1}. ${error}`);
            });
        }

        if (this.warnings.length > 0) {
            console.log('\n⚠️ 警告列表:');
            this.warnings.forEach((warning, index) => {
                console.log(`   ${index + 1}. ${warning}`);
            });
        }

        // 最终评估
        console.log('\n🎯 验证结果:');
        if (this.errors.length === 0) {
            console.log('   ✅ 所有检查通过，测试套件已准备就绪！');
            console.log('\n🚀 可以开始使用:');
            console.log('   node index.js          # 运行完整测试');
            console.log('   node index.js quick    # 运行快速测试');
            console.log('   node index.js validation # 运行验证工具');
            console.log('   node demo.js           # 运行演示程序');
        } else if (this.errors.length <= 2) {
            console.log('   ⚠️ 发现少量问题，建议修复后使用');
        } else {
            console.log('   ❌ 发现较多问题，请检查配置和依赖');
        }

        // 保存报告
        this.saveReport();
    }

    /**
     * 保存验证报告
     */
    saveReport() {
        const report = {
            timestamp: new Date().toISOString(),
            total: this.total,
            passed: this.passed,
            failed: this.total - this.passed,
            successRate: (this.passed / this.total * 100).toFixed(1) + '%',
            errors: this.errors,
            warnings: this.warnings,
            environment: {
                nodeVersion: process.version,
                platform: process.platform,
                arch: process.arch
            }
        };

        try {
            const reportsDir = path.join(__dirname, 'reports');
            if (!fs.existsSync(reportsDir)) {
                fs.mkdirSync(reportsDir);
            }

            const reportPath = path.join(reportsDir, `verification-report-${Date.now()}.json`);
            fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
            
            console.log(`\n💾 验证报告已保存: ${reportPath}`);
        } catch (error) {
            console.log(`\n⚠️ 报告保存失败: ${error.message}`);
        }
    }
}

// 运行验证
if (require.main === module) {
    const verifier = new HTTP402Verifier();
    verifier.runAllVerifications().catch(console.error);
}

module.exports = HTTP402Verifier;
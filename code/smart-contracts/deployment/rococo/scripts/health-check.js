const { ApiPromise, WsProvider } = require('@polkadot/api');
const fs = require('fs');
const path = require('path');

/**
 * 系统健康检查脚本
 */
class HealthChecker {
    constructor(config) {
        this.config = config;
        this.api = null;
        this.contractAddress = process.env.CONTRACT_ADDRESS;
        this.checks = {
            network: { status: 'unknown', message: '' },
            contract: { status: 'unknown', message: '' },
            system: { status: 'unknown', message: '' }
        };
    }

    /**
     * 初始化健康检查
     */
    async initialize() {
        console.log('🏥 初始化系统健康检查...\n');

        try {
            // 连接网络
            const wsProvider = new WsProvider(this.config.network.rpc.default);
            this.api = await ApiPromise.create({ 
                provider: wsProvider,
                types: {
                    Address: 'MultiAddress',
                    LookupSource: 'MultiAddress'
                }
            });

            await this.api.isReady;
            console.log('✅ 网络连接初始化成功');

            return true;
        } catch (error) {
            console.error('❌ 健康检查初始化失败:', error);
            throw error;
        }
    }

    /**
     * 检查网络状态
     */
    async checkNetwork() {
        console.log('🌐 检查网络状态...\n');

        try {
            // 检查链信息
            const chain = await this.api.rpc.system.chain();
            console.log(`📡 链名称: ${chain.toString()}`);

            // 检查节点信息
            const nodeName = await this.api.rpc.system.name();
            console.log(`🏷️  节点名称: ${nodeName.toString()}`);

            // 检查节点版本
            const nodeVersion = await this.api.rpc.system.version();
            console.log(`🔢 节点版本: ${nodeVersion.toString()}`);

            // 检查最新区块
            const blockHash = await this.api.rpc.chain.getBlockHash();
            const blockHeader = await this.api.rpc.chain.getHeader(blockHash);
            const blockNumber = blockHeader.number.toNumber();
            console.log(`🧱 最新区块: ${blockNumber}`);

            // 检查区块时间
            const time = await this.api.query.timestamp.now();
            const timestamp = new Date(time.toNumber());
            console.log(`⏰ 当前时间: ${timestamp.toISOString()}`);

            // 检查网络健康状态
            const health = await this.api.rpc.system.health();
            console.log(`💚 系统健康: ${JSON.stringify(health.toHuman(), null, 2)}`);

            // 检查Peers
            const peers = await this.api.rpc.system.peers();
            console.log(`👥 连接节点数: ${peers.length}`);

            // 计算区块延迟
            const now = Date.now();
            const blockTime = timestamp.getTime();
            const delay = now - blockTime;
            
            if (delay < 10000) { // 10秒内
                this.checks.network = { status: 'healthy', message: '网络连接正常' };
                console.log('✅ 网络状态: 健康');
            } else {
                this.checks.network = { status: 'warning', message: '区块延迟较高' };
                console.log('⚠️  网络状态: 警告 - 区块延迟较高');
            }

        } catch (error) {
            this.checks.network = { status: 'error', message: error.message };
            console.error('❌ 网络状态检查失败:', error.message);
        }
    }

    /**
     * 检查合约状态
     */
    async checkContract() {
        console.log('\n🏗️  检查合约状态...\n');

        if (!this.contractAddress) {
            this.checks.contract = { status: 'warning', message: '未配置合约地址' };
            console.log('⚠️  合约状态: 未配置合约地址');
            return;
        }

        try {
            console.log(`📍 合约地址: ${this.contractAddress}`);

            // 检查合约代码
            const code = await this.api.query.contract.contractInfo(this.contractAddress);
            
            if (code.isEmpty) {
                this.checks.contract = { status: 'error', message: '合约代码不存在' };
                console.log('❌ 合约状态: 代码不存在');
                return;
            }

            console.log('✅ 合约代码存在');

            // 尝试调用合约方法
            try {
                const { ContractPromise } = require('@polkadot/api-contract');
                
                // 加载ABI
                const artifactsDir = path.join(__dirname, '../artifacts');
                const abiPath = path.join(artifactsDir, 'CrossChainBridge.abi');
                
                if (fs.existsSync(abiPath)) {
                    const abi = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
                    const contract = new ContractPromise(this.api, abi, this.contractAddress);

                    // 测试只读方法
                    const testAddress = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
                    const result = await contract.query.getBridgeStats(testAddress);

                    if (result.isOk) {
                        console.log('✅ 合约方法调用正常');
                        this.checks.contract = { status: 'healthy', message: '合约运行正常' };
                    } else {
                        console.log('⚠️  合约方法调用异常:', result.toHuman());
                        this.checks.contract = { status: 'warning', message: '合约方法调用异常' };
                    }
                } else {
                    console.log('⚠️  合约ABI文件不存在');
                    this.checks.contract = { status: 'warning', message: 'ABI文件不存在' };
                }

            } catch (error) {
                console.log('⚠️  合约交互测试失败:', error.message);
                this.checks.contract = { status: 'warning', message: `交互测试失败: ${error.message}` };
            }

        } catch (error) {
            this.checks.contract = { status: 'error', message: error.message };
            console.error('❌ 合约状态检查失败:', error.message);
        }
    }

    /**
     * 检查系统资源
     */
    async checkSystem() {
        console.log('\n💻 检查系统资源...\n');

        try {
            // 检查内存使用
            const memoryUsage = process.memoryUsage();
            console.log(`🧠 内存使用:`);
            console.log(`   RSS: ${(memoryUsage.rss / 1024 / 1024).toFixed(2)} MB`);
            console.log(`   Heap Used: ${(memoryUsage.heapUsed / 1024 / 1024).toFixed(2)} MB`);
            console.log(`   Heap Total: ${(memoryUsage.heapTotal / 1024 / 1024).toFixed(2)} MB`);

            // 检查磁盘空间
            const fs = require('fs');
            const stats = fs.statSync('.');
            console.log(`💾 当前目录: ${stats.isDirectory() ? '目录' : '文件'}`);

            // 检查环境变量
            console.log('\n🔧 环境检查:');
            console.log(`   NODE_ENV: ${process.env.NODE_ENV || '未设置'}`);
            console.log(`   CONTRACT_ADDRESS: ${this.contractAddress ? '已设置' : '未设置'}`);
            console.log(`   ROCOCO_PRIVATE_KEY: ${process.env.ROCOCO_PRIVATE_KEY ? '已设置' : '未设置'}`);

            // 系统健康评估
            const memoryMB = memoryUsage.heapUsed / 1024 / 1024;
            if (memoryMB < 100) {
                this.checks.system = { status: 'healthy', message: '系统资源充足' };
                console.log('✅ 系统状态: 健康');
            } else if (memoryMB < 500) {
                this.checks.system = { status: 'warning', message: '内存使用较高' };
                console.log('⚠️  系统状态: 警告 - 内存使用较高');
            } else {
                this.checks.system = { status: 'error', message: '内存使用过高' };
                console.log('❌ 系统状态: 错误 - 内存使用过高');
            }

        } catch (error) {
            this.checks.system = { status: 'error', message: error.message };
            console.error('❌ 系统资源检查失败:', error.message);
        }
    }

    /**
     * 生成健康报告
     */
    generateHealthReport() {
        const report = {
            timestamp: new Date().toISOString(),
            system: 'Rococo Cross-Chain Bridge',
            overallStatus: this.calculateOverallStatus(),
            checks: this.checks,
            recommendations: this.generateRecommendations()
        };

        const reportPath = path.join(__dirname, '../health-report.json');
        fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

        console.log(`\n📄 健康报告已生成: ${reportPath}`);
        return report;
    }

    /**
     * 计算整体状态
     */
    calculateOverallStatus() {
        const statuses = Object.values(this.checks).map(check => check.status);
        
        if (statuses.includes('error')) {
            return 'unhealthy';
        } else if (statuses.includes('warning')) {
            return 'warning';
        } else if (statuses.every(status => status === 'healthy')) {
            return 'healthy';
        } else {
            return 'unknown';
        }
    }

    /**
     * 生成建议
     */
    generateRecommendations() {
        const recommendations = [];

        if (this.checks.network.status === 'error') {
            recommendations.push('检查网络连接和RPC端点配置');
        }

        if (this.checks.contract.status === 'error') {
            recommendations.push('验证合约部署状态和地址配置');
        }

        if (this.checks.system.status === 'error') {
            recommendations.push('释放系统资源或重启服务');
        }

        if (recommendations.length === 0) {
            recommendations.push('系统运行正常，继续监控');
        }

        return recommendations;
    }

    /**
     * 输出健康摘要
     */
    printHealthSummary() {
        console.log('\n📋 健康检查摘要:');
        console.log('=====================================');
        
        Object.entries(this.checks).forEach(([key, check]) => {
            const icon = check.status === 'healthy' ? '✅' : 
                        check.status === 'warning' ? '⚠️' : 
                        check.status === 'error' ? '❌' : '❓';
            console.log(`${icon} ${key.toUpperCase()}: ${check.status} - ${check.message}`);
        });

        const overall = this.calculateOverallStatus();
        const overallIcon = overall === 'healthy' ? '🟢' : 
                           overall === 'warning' ? '🟡' : 
                           overall === 'unhealthy' ? '🔴' : '⚪';
        
        console.log('=====================================');
        console.log(`${overallIcon} 整体状态: ${overall}`);

        const recommendations = this.generateRecommendations();
        if (recommendations.length > 0) {
            console.log('\n💡 建议:');
            recommendations.forEach(rec => console.log(`   • ${rec}`));
        }
    }

    /**
     * 运行完整健康检查
     */
    async runHealthCheck() {
        console.log('🚀 开始系统健康检查...\n');

        try {
            // 1. 初始化
            await this.initialize();

            // 2. 检查网络
            await this.checkNetwork();

            // 3. 检查合约
            await this.checkContract();

            // 4. 检查系统
            await this.checkSystem();

            // 5. 生成报告
            const report = this.generateHealthReport();

            // 6. 输出摘要
            this.printHealthSummary();

            // 7. 返回状态码
            const overall = this.calculateOverallStatus();
            return overall === 'healthy' ? 0 : overall === 'warning' ? 1 : 2;

        } catch (error) {
            console.error('\n💥 健康检查失败:', error);
            return 3;
        } finally {
            // 清理资源
            if (this.api) {
                await this.api.disconnect();
            }
        }
    }
}

// 命令行接口
if (require.main === module) {
    async function main() {
        // 读取配置
        const configPath = path.join(__dirname, '../config/rococo-config.json');
        if (!fs.existsSync(configPath)) {
            console.error('❌ 配置文件不存在:', configPath);
            process.exit(1);
        }

        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

        // 创建健康检查器并运行检查
        const checker = new HealthChecker(config);
        const exitCode = await checker.runHealthCheck();

        process.exit(exitCode);
    }

    main().catch(error => {
        console.error('💥 健康检查脚本执行失败:', error);
        process.exit(1);
    });
}

module.exports = HealthChecker;
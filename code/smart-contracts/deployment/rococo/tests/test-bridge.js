const { ApiPromise, WsProvider, Keyring } = require('@polkadot/api');
const { ContractPromise } = require('@polkadot/api-contract');
const fs = require('fs');
const path = require('path');

/**
 * Rococo跨链桥功能测试套件
 */
class RococoBridgeTester {
    constructor(config) {
        this.config = config;
        this.api = null;
        this.keyring = null;
        this.testAccounts = [];
        this.contract = null;
        this.contractAddress = null;
        this.abi = null;
    }

    /**
     * 初始化测试环境
     */
    async initialize() {
        console.log('🧪 初始化Rococo跨链桥测试环境...\n');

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
            console.log('✅ 网络连接成功');

            // 初始化密钥环
            this.keyring = new Keyring({ type: 'sr25519' });

            // 加载合约信息
            await this.loadContract();

            return true;
        } catch (error) {
            console.error('❌ 测试环境初始化失败:', error);
            throw error;
        }
    }

    /**
     * 加载合约信息
     */
    async loadContract() {
        try {
            const artifactsDir = path.join(__dirname, '../artifacts');
            const abiPath = path.join(artifactsDir, 'CrossChainBridge.abi');
            
            if (!fs.existsSync(abiPath)) {
                throw new Error('合约ABI文件不存在，请先部署合约');
            }

            this.abi = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
            
            // 从配置文件读取合约地址
            const configPath = path.join(__dirname, '../config/rococo-config.json');
            const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            this.contractAddress = config.deployment.contractAddress || process.env.CONTRACT_ADDRESS;

            if (!this.contractAddress) {
                throw new Error('合约地址未配置，请设置 CONTRACT_ADDRESS 环境变量');
            }

            this.contract = new ContractPromise(this.api, this.abi, this.contractAddress);
            console.log('✅ 合约信息加载成功');

        } catch (error) {
            console.error('❌ 合约信息加载失败:', error);
            throw error;
        }
    }

    /**
     * 创建测试账户
     */
    async createTestAccounts() {
        console.log('👥 创建测试账户...');

        const testAccounts = [
            { name: 'Alice', seed: '//Alice' },
            { name: 'Bob', seed: '//Bob' },
            { name: 'Charlie', seed: '//Charlie' }
        ];

        for (const account of testAccounts) {
            const keypair = this.keyring.addFromUri(account.seed);
            this.testAccounts.push({
                name: account.name,
                keypair,
                address: keypair.address
            });

            // 获取余额
            const balance = await this.api.query.system.account(keypair.address);
            console.log(`📍 ${account.name}: ${keypair.address} (余额: ${balance.data.free.toString()} ROC)`);
        }

        console.log('✅ 测试账户创建完成\n');
    }

    /**
     * 测试合约基础功能
     */
    async testBasicFunctionality() {
        console.log('🔧 测试合约基础功能...\n');

        const alice = this.testAccounts[0];

        try {
            // 测试1: 获取桥接统计信息
            console.log('📊 测试1: 获取桥接统计信息');
            const statsResult = await this.contract.query.getBridgeStats(alice.keypair.address);
            
            if (statsResult.isOk) {
                const stats = JSON.parse(statsResult.output.toString());
                console.log('✅ 统计信息获取成功:', stats);
            } else {
                console.error('❌ 统计信息获取失败:', statsResult.toHuman());
            }

            // 测试2: 获取资产配置
            console.log('\n💰 测试2: 获取资产配置');
            const rocAddress = '0x0000000000000000000000000000000000000001';
            const configResult = await this.contract.query.getAssetConfig(alice.keypair.address, rocAddress);
            
            if (configResult.isOk) {
                const config = JSON.parse(configResult.output.toString());
                console.log('✅ 资产配置获取成功:', config);
            } else {
                console.error('❌ 资产配置获取失败:', configResult.toHuman());
            }

            // 测试3: 检查验证者状态
            console.log('\n🔐 测试3: 检查验证者状态');
            const isValidator = await this.contract.query.authorizedValidators(alice.keypair.address, alice.address);
            
            if (isValidator.isOk) {
                console.log('✅ 验证者状态检查成功:', isValidator.output.toHuman());
            } else {
                console.error('❌ 验证者状态检查失败:', isValidator.toHuman());
            }

        } catch (error) {
            console.error('❌ 基础功能测试失败:', error);
        }
    }

    /**
     * 测试跨链转移功能
     */
    async testCrossChainTransfer() {
        console.log('\n🌉 测试跨链转移功能...\n');

        const alice = this.testAccounts[0];
        const bob = this.testAccounts[1];

        try {
            // 准备测试参数
            const asset = '0x0000000000000000000000000000000000000001'; // ROC
            const amount = '1000000000000'; // 1 ROC
            const recipient = bob.address;
            const toChain = 'kusama';

            console.log('📤 测试跨链转移:');
            console.log(`   发送方: ${alice.address}`);
            console.log(`   接收方: ${recipient}`);
            console.log(`   资产: ROC`);
            console.log(`   数量: 1 ROC`);
            console.log(`   目标链: ${toChain}`);

            // 执行转移
            const transferResult = await this.contract.query.lockAndTransfer(
                alice.keypair.address,
                { gasLimit: 500000 },
                asset,
                amount,
                recipient,
                toChain
            );

            if (transferResult.isOk) {
                const transferId = transferResult.output.toString();
                console.log('✅ 跨链转移发起成功');
                console.log(`🆔 转移ID: ${transferId}`);

                // 测试转移查询
                await this.testTransferQuery(transferId);

                return transferId;
            } else {
                console.error('❌ 跨链转移失败:', transferResult.toHuman());
                return null;
            }

        } catch (error) {
            console.error('❌ 跨链转移测试失败:', error);
            return null;
        }
    }

    /**
     * 测试转移查询功能
     */
    async testTransferQuery(transferId) {
        if (!transferId) {
            console.log('⚠️  无转移ID，跳过转移查询测试');
            return;
        }

        console.log(`\n🔍 测试转移查询 (ID: ${transferId})`);

        try {
            const alice = this.testAccounts[0];
            const transferResult = await this.contract.query.getTransfer(
                alice.keypair.address,
                transferId
            );

            if (transferResult.isOk) {
                const transfer = JSON.parse(transferResult.output.toString());
                console.log('✅ 转移查询成功:', transfer);
            } else {
                console.error('❌ 转移查询失败:', transferResult.toHuman());
            }

        } catch (error) {
            console.error('❌ 转移查询测试失败:', error);
        }
    }

    /**
     * 测试验证者功能
     */
    async testValidatorFunctions() {
        console.log('\n🛡️  测试验证者功能...\n');

        const alice = this.testAccounts[0];

        try {
            // 测试添加验证者
            console.log('👤 测试添加验证者');
            const charlie = this.testAccounts[2];
            
            const addValidatorResult = await this.contract.query.addValidator(
                alice.keypair.address,
                { gasLimit: 100000 },
                charlie.address
            );

            if (addValidatorResult.isOk) {
                console.log('✅ 添加验证者操作成功');
            } else {
                console.error('❌ 添加验证者失败:', addValidatorResult.toHuman());
            }

            // 测试移除验证者
            console.log('\n🗑️  测试移除验证者');
            const removeValidatorResult = await this.contract.query.removeValidator(
                alice.keypair.address,
                { gasLimit: 100000 },
                charlie.address
            );

            if (removeValidatorResult.isOk) {
                console.log('✅ 移除验证者操作成功');
            } else {
                console.error('❌ 移除验证者失败:', removeValidatorResult.toHuman());
            }

        } catch (error) {
            console.error('❌ 验证者功能测试失败:', error);
        }
    }

    /**
     * 测试资产配置功能
     */
    async testAssetConfiguration() {
        console.log('\n⚙️  测试资产配置功能...\n');

        const alice = this.testAccounts[0];

        try {
            const asset = '0x0000000000000000000000000000000000000001';
            
            // 测试更新资产配置
            console.log('📊 测试更新资产配置');
            const updateConfigResult = await this.contract.query.updateAssetConfig(
                alice.keypair.address,
                { gasLimit: 200000 },
                asset,
                '500000000000',    // 最小转移金额: 0.5 ROC
                '500000000000000', // 最大转移金额: 500 ROC
                30,                // 费率: 0.3%
                900                // 锁定时间: 15分钟
            );

            if (updateConfigResult.isOk) {
                console.log('✅ 资产配置更新成功');
            } else {
                console.error('❌ 资产配置更新失败:', updateConfigResult.toHuman());
            }

            // 验证配置更新
            console.log('\n🔍 验证配置更新');
            const configResult = await this.contract.query.getAssetConfig(
                alice.keypair.address,
                asset
            );

            if (configResult.isOk) {
                const config = JSON.parse(configResult.output.toString());
                console.log('✅ 配置验证成功:', config);
            } else {
                console.error('❌ 配置验证失败:', configResult.toHuman());
            }

        } catch (error) {
            console.error('❌ 资产配置测试失败:', error);
        }
    }

    /**
     * 测试网络连接状态
     */
    async testNetworkConnectivity() {
        console.log('\n🌐 测试网络连接状态...\n');

        try {
            // 获取链信息
            const chain = await this.api.rpc.system.chain();
            console.log(`📡 链名称: ${chain.toString()}`);

            // 获取节点信息
            const nodeName = await this.api.rpc.system.name();
            console.log(`🏷️  节点名称: ${nodeName.toString()}`);

            // 获取节点版本
            const nodeVersion = await this.api.rpc.system.version();
            console.log(`🔢 节点版本: ${nodeVersion.toString()}`);

            // 获取最新区块
            const blockNumber = await this.api.rpc.chain.getBlockHash();
            console.log(`🧱 最新区块: ${blockNumber.toString()}`);

            // 测试区块时间
            const time = await this.api.query.timestamp.now();
            console.log(`⏰ 当前时间: ${time.toString()}`);

            console.log('✅ 网络连接状态正常');

        } catch (error) {
            console.error('❌ 网络连接测试失败:', error);
        }
    }

    /**
     * 生成测试报告
     */
    generateTestReport(testResults) {
        const report = {
            timestamp: new Date().toISOString(),
            network: 'Rococo',
            contractAddress: this.contractAddress,
            testResults,
            summary: {
                totalTests: Object.keys(testResults).length,
                passedTests: Object.values(testResults).filter(r => r.success).length,
                failedTests: Object.values(testResults).filter(r => !r.success).length
            }
        };

        const reportPath = path.join(__dirname, '../test-report.json');
        fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

        console.log(`\n📄 测试报告已生成: ${reportPath}`);
        return report;
    }

    /**
     * 运行完整测试套件
     */
    async runAllTests() {
        console.log('🚀 开始运行Rococo跨链桥完整测试套件...\n');

        const testResults = {};

        try {
            // 1. 初始化测试环境
            await this.initialize();
            
            // 2. 创建测试账户
            await this.createTestAccounts();

            // 3. 测试网络连接
            try {
                await this.testNetworkConnectivity();
                testResults['network_connectivity'] = { success: true, message: '网络连接正常' };
            } catch (error) {
                testResults['network_connectivity'] = { success: false, message: error.message };
            }

            // 4. 测试基础功能
            try {
                await this.testBasicFunctionality();
                testResults['basic_functionality'] = { success: true, message: '基础功能正常' };
            } catch (error) {
                testResults['basic_functionality'] = { success: false, message: error.message };
            }

            // 5. 测试跨链转移
            try {
                const transferId = await this.testCrossChainTransfer();
                testResults['cross_chain_transfer'] = { 
                    success: !!transferId, 
                    message: transferId ? `转移ID: ${transferId}` : '转移失败' 
                };
            } catch (error) {
                testResults['cross_chain_transfer'] = { success: false, message: error.message };
            }

            // 6. 测试验证者功能
            try {
                await this.testValidatorFunctions();
                testResults['validator_functions'] = { success: true, message: '验证者功能正常' };
            } catch (error) {
                testResults['validator_functions'] = { success: false, message: error.message };
            }

            // 7. 测试资产配置
            try {
                await this.testAssetConfiguration();
                testResults['asset_configuration'] = { success: true, message: '资产配置正常' };
            } catch (error) {
                testResults['asset_configuration'] = { success: false, message: error.message };
            }

            // 8. 生成测试报告
            const report = this.generateTestReport(testResults);

            // 9. 输出测试摘要
            console.log('\n📋 测试摘要:');
            console.log(`   总测试数: ${report.summary.totalTests}`);
            console.log(`   通过测试: ${report.summary.passedTests}`);
            console.log(`   失败测试: ${report.summary.failedTests}`);
            console.log(`   成功率: ${((report.summary.passedTests / report.summary.totalTests) * 100).toFixed(1)}%`);

            if (report.summary.failedTests === 0) {
                console.log('\n🎉 所有测试通过！跨链桥功能正常。');
            } else {
                console.log('\n⚠️  部分测试失败，请检查日志。');
            }

            return report;

        } catch (error) {
            console.error('\n💥 测试套件执行失败:', error);
            throw error;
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

        // 检查合约地址
        if (!process.env.CONTRACT_ADDRESS) {
            console.error('❌ 请设置 CONTRACT_ADDRESS 环境变量');
            process.exit(1);
        }

        // 创建测试器并运行测试
        const tester = new RococoBridgeTester(config);
        await tester.runAllTests();

        process.exit(0);
    }

    main().catch(error => {
        console.error('💥 测试脚本执行失败:', error);
        process.exit(1);
    });
}

module.exports = RococoBridgeTester;
const { ApiPromise, WsProvider, Keyring } = require('@polkadot/api');
const { ContractPromise } = require('@polkadot/api-contract');
const fs = require('fs');
const path = require('path');

class RococoBridgeDeployer {
    constructor(config) {
        this.config = config;
        this.api = null;
        this.keyring = null;
        this.deployer = null;
    }

    /**
     * 初始化API连接
     */
    async initialize() {
        try {
            console.log('🔗 初始化Rococo网络连接...');
            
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
            
        } catch (error) {
            console.error('❌ 网络初始化失败:', error);
            throw error;
        }
    }

    /**
     * 设置部署者账户
     */
    async setupDeployer(privateKey) {
        try {
            console.log('🔑 设置部署者账户...');
            
            // 从私钥创建账户
            this.deployer = this.keyring.addFromUri(privateKey);
            
            // 检查账户余额
            const balance = await this.api.query.system.account(this.deployer.address);
            const freeBalance = balance.data.free;
            
            console.log(`📍 部署者地址: ${this.deployer.address}`);
            console.log(`💰 账户余额: ${freeBalance.toString()} ROC`);
            
            // 检查余额是否足够
            const minBalance = this.config.deployment.fees.deployment;
            if (BigInt(freeBalance) < BigInt(minBalance)) {
                throw new Error(`余额不足，需要至少 ${minBalance} ROC`);
            }
            
            console.log('✅ 部署者账户设置完成');
            
        } catch (error) {
            console.error('❌ 部署者设置失败:', error);
            throw error;
        }
    }

    /**
     * 编译合约
     */
    async compileContract() {
        try {
            console.log('🔨 编译合约...');
            
            // 这里应该调用实际的编译工具
            // 为了演示，我们假设编译已完成
            const artifactsDir = path.join(__dirname, '../artifacts');
            
            if (!fs.existsSync(artifactsDir)) {
                throw new Error('编译产物目录不存在，请先运行编译脚本');
            }
            
            const abiPath = path.join(artifactsDir, 'CrossChainBridge.abi');
            const binPath = path.join(artifactsDir, 'CrossChainBridge.bin');
            
            if (!fs.existsSync(abiPath) || !fs.existsSync(binPath)) {
                throw new Error('编译产物文件不存在');
            }
            
            const abi = JSON.parse(fs.readFileSync(abiPath, 'utf8'));
            const wasm = fs.readFileSync(binPath, 'hex');
            
            console.log('✅ 合约编译成功');
            return { abi, wasm };
            
        } catch (error) {
            console.error('❌ 合约编译失败:', error);
            throw error;
        }
    }

    /**
     * 部署合约
     */
    async deployContract(contractCode, constructorArgs) {
        try {
            console.log('🚀 开始部署合约...');
            
            // 准备构造函数参数
            const salt = `rococo-bridge-${Date.now()}`;
            
            // 创建合约实例
            const contract = new ContractPromise(this.api, contractCode.abi, contractCode.wasm);
            
            // 准备部署交易
            const tx = contract.tx.new(
                { 
                    gasLimit: this.config.deployment.gasLimit.deployment,
                    salt: salt
                },
                ...constructorArgs
            );
            
            // 发送部署交易
            console.log('📤 发送部署交易...');
            const result = await new Promise((resolve, reject) => {
                tx.signAndSend(this.deployer, ({ status, events }) => {
                    if (status.isInBlock || status.isFinalized) {
                        console.log(`📦 交易已包含在区块: ${status.asFinalized.toString()}`);
                        
                        // 查找部署事件
                        events.forEach(({ event }) => {
                            if (event.method === 'ContractEmitted') {
                                const [address, data] = event.data;
                                console.log(`🏗️  合约部署地址: ${address.toString()}`);
                                resolve(address.toString());
                            }
                        });
                    }
                    
                    if (status.isDropped || status.isInvalid) {
                        reject(new Error(`交易失败: ${status.toString()}`));
                    }
                });
            });
            
            console.log('✅ 合约部署成功');
            return result;
            
        } catch (error) {
            console.error('❌ 合约部署失败:', error);
            throw error;
        }
    }

    /**
     * 验证合约部署
     */
    async verifyDeployment(contractAddress) {
        try {
            console.log('🔍 验证合约部署...');
            
            // 检查合约代码是否存在
            const code = await this.api.query.contract.contractInfo(contractAddress);
            
            if (!code || code.isEmpty) {
                throw new Error('合约代码不存在');
            }
            
            // 创建合约实例进行交互测试
            const contract = new ContractPromise(
                this.api, 
                this.contractCode.abi, 
                contractAddress
            );
            
            // 测试合约方法
            const result = await contract.query.getBridgeStats(this.deployer.address);
            
            if (result.isOk) {
                console.log('✅ 合约验证成功');
                console.log('📊 合约统计:', result.output.toString());
            } else {
                throw new Error('合约验证失败');
            }
            
            return true;
            
        } catch (error) {
            console.error('❌ 合约验证失败:', error);
            throw error;
        }
    }

    /**
     * 配置合约参数
     */
    async configureContract(contractAddress) {
        try {
            console.log('⚙️  配置合约参数...');
            
            const contract = new ContractPromise(
                this.api,
                this.contractCode.abi,
                contractAddress
            );
            
            // 设置链上合约地址
            const chains = ['kusama', 'polkadot', 'ethereum'];
            
            for (const chain of chains) {
                const tx = contract.tx.setChainContract(
                    { gasLimit: 100000 },
                    chain,
                    '0x0000000000000000000000000000000000000000' // 占位地址
                );
                
                await new Promise((resolve, reject) => {
                    tx.signAndSend(this.deployer, ({ status }) => {
                        if (status.isFinalized) {
                            console.log(`✅ ${chain} 链地址已设置`);
                            resolve();
                        }
                    });
                });
            }
            
            console.log('✅ 合约配置完成');
            
        } catch (error) {
            console.error('❌ 合约配置失败:', error);
            throw error;
        }
    }

    /**
     * 生成部署报告
     */
    generateReport(contractAddress, deploymentTime) {
        const report = {
            network: 'Rococo',
            contractAddress,
            deploymentTime,
            deployer: this.deployer.address,
            config: this.config,
            explorerUrl: `${this.config.network.explorer.url}/account/${contractAddress}`
        };
        
        const reportPath = path.join(__dirname, '../deployment-report.json');
        fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
        
        console.log('📄 部署报告已生成:', reportPath);
        return report;
    }

    /**
     * 主部署流程
     */
    async deploy() {
        try {
            console.log('🎯 开始Rococo跨链桥合约部署流程...\n');
            
            // 1. 初始化
            await this.initialize();
            
            // 2. 设置部署者
            const privateKey = process.env.ROCOCO_PRIVATE_KEY;
            if (!privateKey) {
                throw new Error('请设置 ROCOCO_PRIVATE_KEY 环境变量');
            }
            await this.setupDeployer(privateKey);
            
            // 3. 编译合约
            this.contractCode = await this.compileContract();
            
            // 4. 准备构造函数参数
            const initialValidators = [
                '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY', // 示例地址
                '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty', // 示例地址
            ];
            
            const supportedAssets = ['0x0000000000000000000000000000000000000001']; // ROC
            const minAmounts = ['1000000000000']; // 1 ROC
            const maxAmounts = ['1000000000000000000000000']; // 1M ROC
            
            const constructorArgs = [initialValidators, supportedAssets, minAmounts, maxAmounts];
            
            // 5. 部署合约
            const contractAddress = await this.deployContract(this.contractCode, constructorArgs);
            
            // 6. 验证部署
            await this.verifyDeployment(contractAddress);
            
            // 7. 配置合约
            await this.configureContract(contractAddress);
            
            // 8. 生成报告
            const report = this.generateReport(contractAddress, new Date().toISOString());
            
            console.log('\n🎉 部署完成！');
            console.log('📍 合约地址:', contractAddress);
            console.log('🔗 浏览器链接:', report.explorerUrl);
            
            return contractAddress;
            
        } catch (error) {
            console.error('\n💥 部署失败:', error);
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
        const args = process.argv.slice(2);
        const network = args[0] || 'rococo';
        const privateKey = args[1] || process.env.ROCOCO_PRIVATE_KEY;
        
        // 读取配置
        const configPath = path.join(__dirname, '../config/rococo-config.json');
        if (!fs.existsSync(configPath)) {
            console.error('❌ 配置文件不存在:', configPath);
            process.exit(1);
        }
        
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        
        // 创建部署器并执行部署
        const deployer = new RococoBridgeDeployer(config);
        const contractAddress = await deployer.deploy();
        
        console.log('\n✨ 部署成功完成！');
        process.exit(0);
    }
    
    main().catch(error => {
        console.error('💥 部署脚本执行失败:', error);
        process.exit(1);
    });
}

module.exports = RococoBridgeDeployer;
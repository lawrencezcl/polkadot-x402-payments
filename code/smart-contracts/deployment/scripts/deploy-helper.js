#!/usr/bin/env node

/**
 * 波卡测试网Ink!智能合约部署辅助工具
 * 提供交互式部署流程和配置管理
 */

const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const readline = require('readline');

// 颜色输出
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
};

const log = {
    info: (msg) => console.log(`${colors.blue}[INFO]${colors.reset} ${msg}`),
    success: (msg) => console.log(`${colors.green}[SUCCESS]${colors.reset} ${msg}`),
    warning: (msg) => console.log(`${colors.yellow}[WARNING]${colors.reset} ${msg}`),
    error: (msg) => console.log(`${colors.red}[ERROR]${colors.reset} ${msg}`),
    debug: (msg) => console.log(`${colors.magenta}[DEBUG]${colors.reset} ${msg}`)
};

// 创建交互式接口
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

class PolkadotDeployment {
    constructor() {
        this.scriptDir = __dirname;
        this.projectRoot = path.join(this.scriptDir, '../..');
        this.configDir = path.join(this.projectRoot, 'deployment/config');
        this.deploymentDir = path.join(this.projectRoot, 'deployment');
        
        this.networkConfig = path.join(this.configDir, 'polkadot-testnet.json');
        this.contractsConfig = path.join(this.configDir, 'contracts.json');
        this.accountsConfig = path.join(this.configDir, 'accounts.json');
        
        this.networks = ['rococo', 'westend'];
        this.currentNetwork = 'rococo';
    }

    // 读取JSON配置
    readConfig(filePath) {
        try {
            const content = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(content);
        } catch (error) {
            log.error(`读取配置文件失败: ${filePath}`);
            return null;
        }
    }

    // 写入JSON配置
    writeConfig(filePath, data) {
        try {
            fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
            return true;
        } catch (error) {
            log.error(`写入配置文件失败: ${filePath}`);
            return false;
        }
    }

    // 显示欢迎信息
    showWelcome() {
        console.log(`${colors.bright}${colors.cyan}
╔══════════════════════════════════════════════════════════════╗
║              波卡测试网Ink!智能合约部署工具                     ║
║                                                              ║
║  支持网络: Rococo | Westend                                  ║
║  合约类型: X402支付合约                                       ║
╚══════════════════════════════════════════════════════════════╝
${colors.reset}`);
    }

    // 选择网络
    async selectNetwork() {
        log.info('请选择部署网络:');
        this.networks.forEach((network, index) => {
            console.log(`  ${index + 1}. ${network}`);
        });

        while (true) {
            const choice = await question('\n请输入选择 (1-2): ');
            const index = parseInt(choice) - 1;
            
            if (index >= 0 && index < this.networks.length) {
                this.currentNetwork = this.networks[index];
                log.success(`已选择网络: ${this.currentNetwork}`);
                break;
            } else {
                log.error('无效选择，请重新输入');
            }
        }
    }

    // 检查环境
    checkEnvironment() {
        log.info('检查部署环境...');
        
        const checks = [
            { name: 'cargo', command: 'cargo --version' },
            { name: 'cargo-contract', command: 'cargo contract --version' },
            { name: 'node', command: 'node --version' },
            { name: 'jq', command: 'jq --version' }
        ];

        let allPassed = true;
        
        checks.forEach(check => {
            try {
                execSync(check.command, { stdio: 'ignore' });
                log.success(`${check.name} 已安装`);
            } catch (error) {
                log.error(`${check.name} 未安装或不可用`);
                allPassed = false;
            }
        });

        return allPassed;
    }

    // 配置账户
    async configureAccount() {
        log.info('配置部署账户...');
        
        const accounts = this.readConfig(this.accountsConfig);
        if (!accounts) return false;

        const networkAccount = accounts.deployment_accounts[this.currentNetwork];
        
        if (!networkAccount.address || networkAccount.address === '') {
            log.warning('未找到账户地址，是否生成新账户?');
            
            const generate = await question('生成新账户? (y/n): ');
            if (generate.toLowerCase() === 'y') {
                return await this.generateAccount();
            } else {
                const address = await question('请输入现有账户地址: ');
                networkAccount.address = address;
                this.writeConfig(this.accountsConfig, accounts);
            }
        }

        log.info(`账户地址: ${networkAccount.address}`);
        return true;
    }

    // 生成账户
    async generateAccount() {
        log.info('生成测试账户...');
        
        try {
            // 使用subkey生成账户（如果可用）
            const mnemonic = execSync('subkey generate --scheme sr25519', { encoding: 'utf8' })
                .split('\n')
                .find(line => line.includes('Secret phrase'))
                .split(':')[1]
                .trim();

            const address = execSync(`subkey inspect --scheme sr25519 "${mnemonic}"`, { encoding: 'utf8' })
                .split('\n')
                .find(line => line.includes('Public key (SS58)'))
                .split(':')[1]
                .trim();

            const accounts = this.readConfig(this.accountsConfig);
            accounts.deployment_accounts[this.currentNetwork].address = address;
            accounts.deployment_accounts[this.currentNetwork].mnemonic = mnemonic;
            accounts.deployment_accounts[this.currentNetwork].created = true;

            if (this.writeConfig(this.accountsConfig, accounts)) {
                log.success('账户生成成功');
                log.info(`地址: ${address}`);
                log.warning('请妥善保管助记词!');
                return true;
            }
        } catch (error) {
            log.error('账户生成失败');
            log.info('请手动配置账户地址');
            return false;
        }
    }

    // 获取测试代币
    async getTestTokens() {
        log.info('获取测试代币...');
        
        const faucets = {
            rococo: 'https://matrix.to/#/#rococo_faucet:matrix.org',
            westend: 'https://matrix.to/#/#westend_faucet:matrix.org'
        };

        log.info(`请访问水龙头获取测试代币:`);
        log.info(`${colors.cyan}${faucets[this.currentNetwork]}${colors.reset}`);
        
        const accounts = this.readConfig(this.accountsConfig);
        const address = accounts.deployment_accounts[this.currentNetwork].address;
        log.info(`账户地址: ${address}`);
        
        await question('\n获取代币后按Enter继续...');
    }

    // 检查余额
    checkBalance() {
        log.info('检查账户余额...');
        
        const accounts = this.readConfig(this.accountsConfig);
        const address = accounts.deployment_accounts[this.currentNetwork].address;
        
        if (!address) {
            log.error('未找到账户地址');
            return false;
        }

        try {
            const networks = this.readConfig(this.networkConfig);
            const rpc = networks.networks[this.currentNetwork].rpc_endpoint;
            
            // 简单的余额检查（实际实现中需要更复杂的逻辑）
            log.info(`RPC端点: ${rpc}`);
            log.info(`账户地址: ${address}`);
            log.warning('请确保账户有足够的测试代币');
            
            return true;
        } catch (error) {
            log.error('余额检查失败');
            return false;
        }
    }

    // 构建合约
    buildContract() {
        log.info('构建合约...');
        
        try {
            const contractPath = path.join(this.projectRoot, 'contracts/x402-payment');
            
            log.info('清理构建文件...');
            execSync('cargo clean', { cwd: contractPath, stdio: 'inherit' });
            
            log.info('构建合约...');
            execSync('cargo contract build --release', { cwd: contractPath, stdio: 'inherit' });
            
            // 复制构建产物
            const artifactsDir = path.join(this.deploymentDir, 'artifacts');
            if (!fs.existsSync(artifactsDir)) {
                fs.mkdirSync(artifactsDir, { recursive: true });
            }

            const wasmFile = path.join(contractPath, 'target/ink/x402-payment.wasm');
            const metadataFile = path.join(contractPath, 'target/ink/x402-payment.json');
            
            if (fs.existsSync(wasmFile)) {
                const targetWasm = path.join(artifactsDir, `x402-payment_${this.currentNetwork}_1.0.0.wasm`);
                fs.copyFileSync(wasmFile, targetWasm);
                log.success(`WASM文件已复制: ${targetWasm}`);
            }
            
            if (fs.existsSync(metadataFile)) {
                const targetMetadata = path.join(artifactsDir, `x402-payment_${this.currentNetwork}_1.0.0.json`);
                fs.copyFileSync(metadataFile, targetMetadata);
                log.success(`元数据文件已复制: ${targetMetadata}`);
            }
            
            return true;
        } catch (error) {
            log.error('合约构建失败');
            return false;
        }
    }

    // 部署合约
    async deployContract() {
        log.info('部署合约...');
        
        const scriptPath = path.join(this.deploymentDir, 'scripts/deploy-polkadot-testnet.sh');
        
        try {
            // 使用bash脚本执行部署
            const command = `bash "${scriptPath}" deploy ${this.currentNetwork}`;
            log.info(`执行命令: ${command}`);
            
            const child = spawn('bash', ['-c', command], {
                cwd: this.projectRoot,
                stdio: 'inherit'
            });

            return new Promise((resolve) => {
                child.on('close', (code) => {
                    if (code === 0) {
                        log.success('合约部署成功');
                        resolve(true);
                    } else {
                        log.error(`合约部署失败，退出码: ${code}`);
                        resolve(false);
                    }
                });
            });
            
        } catch (error) {
            log.error('部署过程出错');
            return false;
        }
    }

    // 验证合约
    async verifyContract() {
        log.info('验证合约...');
        
        const scriptPath = path.join(this.deploymentDir, 'scripts/deploy-polkadot-testnet.sh');
        
        try {
            const command = `bash "${scriptPath}" verify ${this.currentNetwork}`;
            log.info(`执行命令: ${command}`);
            
            const child = spawn('bash', ['-c', command], {
                cwd: this.projectRoot,
                stdio: 'inherit'
            });

            return new Promise((resolve) => {
                child.on('close', (code) => {
                    if (code === 0) {
                        log.success('合约验证成功');
                        resolve(true);
                    } else {
                        log.warning('合约验证失败');
                        resolve(false);
                    }
                });
            });
            
        } catch (error) {
            log.error('验证过程出错');
            return false;
        }
    }

    // 生成报告
    generateReport() {
        log.info('生成部署报告...');
        
        const scriptPath = path.join(this.deploymentDir, 'scripts/deploy-polkadot-testnet.sh');
        
        try {
            const command = `bash "${scriptPath}" report`;
            execSync(command, { cwd: this.projectRoot, stdio: 'inherit' });
            log.success('部署报告已生成');
            return true;
        } catch (error) {
            log.error('报告生成失败');
            return false;
        }
    }

    // 显示部署状态
    showStatus() {
        log.info('部署状态:');
        
        const contracts = this.readConfig(this.contractsConfig);
        if (contracts) {
            Object.keys(contracts.networks).forEach(network => {
                const status = contracts.networks[network].deployment_status;
                const address = contracts.networks[network].contract_address;
                console.log(`  ${network}: ${status} ${address ? `(${address})` : ''}`);
            });
        }
    }

    // 交互式部署流程
    async interactiveDeploy() {
        this.showWelcome();
        
        // 1. 选择网络
        await this.selectNetwork();
        
        // 2. 检查环境
        if (!this.checkEnvironment()) {
            log.error('环境检查失败，请先安装必要工具');
            return false;
        }
        
        // 3. 配置账户
        if (!await this.configureAccount()) {
            log.error('账户配置失败');
            return false;
        }
        
        // 4. 获取测试代币
        await this.getTestTokens();
        
        // 5. 检查余额
        this.checkBalance();
        
        // 6. 构建合约
        if (!this.buildContract()) {
            log.error('合约构建失败');
            return false;
        }
        
        // 7. 部署合约
        const deploySuccess = await this.deployContract();
        if (!deploySuccess) {
            log.error('合约部署失败');
            return false;
        }
        
        // 8. 验证合约
        await this.verifyContract();
        
        // 9. 生成报告
        this.generateReport();
        
        log.success('部署流程完成!');
        return true;
    }

    // 显示帮助
    showHelp() {
        console.log(`
${colors.bright}波卡测试网Ink!智能合约部署工具${colors.reset}

用法: node deploy-helper.js [命令]

命令:
  interactive    交互式部署流程
  status         显示部署状态
  help           显示帮助信息

示例:
  node deploy-helper.js interactive
  node deploy-helper.js status
        `);
    }

    // 主函数
    async run() {
        const command = process.argv[2] || 'interactive';
        
        switch (command) {
            case 'interactive':
                await this.interactiveDeploy();
                break;
            case 'status':
                this.showStatus();
                break;
            case 'help':
            case '-h':
            case '--help':
                this.showHelp();
                break;
            default:
                log.error(`未知命令: ${command}`);
                this.showHelp();
                process.exit(1);
        }
        
        rl.close();
    }
}

// 运行部署工具
if (require.main === module) {
    const deployment = new PolkadotDeployment();
    deployment.run().catch(error => {
        log.error(`部署工具运行失败: ${error.message}`);
        process.exit(1);
    });
}

module.exports = PolkadotDeployment;
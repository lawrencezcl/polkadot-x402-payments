/**
 * 测试环境设置脚本
 */

const { PaymentTestUtils, logger } = require('../utils/test-utils');
const config = require('../configs/test-config');
const axios = require('axios');

class TestSetup {
  constructor() {
    this.testUtils = new PaymentTestUtils(config.test);
  }

  /**
   * 初始化测试环境
   */
  async setup() {
    logger.info('开始设置测试环境...');

    try {
      // 1. 初始化基础服务
      await this.initializeServices();

      // 2. 创建测试账户
      await this.createTestAccounts();

      // 3. 部署测试合约
      await this.deployTestContracts();

      // 4. 配置测试数据
      await this.setupTestData();

      // 5. 启动监控服务
      await this.startMonitoring();

      logger.info('测试环境设置完成');
      return true;

    } catch (error) {
      logger.error('测试环境设置失败:', error);
      throw error;
    }
  }

  /**
   * 初始化基础服务
   */
  async initializeServices() {
    logger.info('初始化基础服务...');

    // 初始化Web3和Polkadot连接
    await this.testUtils.initialize();

    // 检查API连接
    try {
      const response = await axios.get(`${config.test.x402.apiUrl}/health`);
      logger.info('X402 API连接正常:', response.status);
    } catch (error) {
      logger.warn('X402 API连接失败，请确保服务正在运行');
    }

    // 检查区块链连接
    try {
      const blockNumber = await this.testUtils.web3.eth.getBlockNumber();
      logger.info('以太坊连接正常，当前区块:', blockNumber);
    } catch (error) {
      logger.warn('以太坊连接失败:', error.message);
    }

    try {
      const chain = await this.testUtils.polkadotApi.rpc.system.chain();
      logger.info('Polkadot连接正常，链名:', chain.toString());
    } catch (error) {
      logger.warn('Polkadot连接失败:', error.message);
    }
  }

  /**
   * 创建测试账户
   */
  async createTestAccounts() {
    logger.info('创建测试账户...');

    // 生成测试账户
    const accounts = {
      payer: {
        ethereum: this.testUtils.web3.eth.accounts.create(),
        polkadot: {
          address: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY',
          mnemonic: 'test payer mnemonic'
        }
      },
      payee: {
        ethereum: this.testUtils.web3.eth.accounts.create(),
        polkadot: {
          address: '5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty',
          mnemonic: 'test payee mnemonic'
        }
      }
    };

    // 保存账户信息到配置文件
    const fs = require('fs');
    const path = require('path');
    
    const accountsPath = path.join(__dirname, '../configs/test-accounts.json');
    fs.writeFileSync(accountsPath, JSON.stringify(accounts, null, 2));

    logger.info('测试账户创建完成，已保存到:', accountsPath);

    // 更新配置
    config.test.accounts = accounts;
  }

  /**
   * 部署测试合约
   */
  async deployTestContracts() {
    logger.info('部署测试合约...');

    // 模拟合约部署（在实际环境中，这里会部署真实的智能合约）
    const contracts = {
      x402Payment: {
        address: '0x1234567890123456789012345678901234567890',
        abi: [
          {
            "inputs": [
              {"name": "to", "type": "address"},
              {"name": "amount", "type": "uint256"}
            ],
            "name": "createPayment",
            "outputs": [{"name": "", "type": "uint256"}],
            "stateMutability": "nonpayable",
            "type": "function"
          }
        ]
      },
      crossChainBridge: {
        address: '0x0987654321098765432109876543210987654321',
        abi: [
          {
            "inputs": [
              {"name": "targetChain", "type": "uint256"},
              {"name": "amount", "type": "uint256"}
            ],
            "name": "bridge",
            "outputs": [{"name": "", "type": "bytes32"}],
            "stateMutability": "nonpayable",
            "type": "function"
          }
        ]
      }
    };

    // 保存合约信息
    const fs = require('fs');
    const path = require('path');
    
    const contractsPath = path.join(__dirname, '../configs/test-contracts.json');
    fs.writeFileSync(contractsPath, JSON.stringify(contracts, null, 2));

    logger.info('测试合约信息已保存到:', contractsPath);

    // 更新网络配置
    config.test.networks.ethereum.contractAddress = contracts.x402Payment.address;
    config.test.networks.crossChain.bridgeContract = contracts.crossChainBridge.address;
  }

  /**
   * 配置测试数据
   */
  async setupTestData() {
    logger.info('配置测试数据...');

    // 创建测试支付数据
    const testPayments = {
      basic: {
        amount: '1.0',
        currency: 'ETH',
        description: '基本支付测试'
      },
      crossChain: {
        amount: '2.0',
        currency: 'ETH',
        description: '跨链支付测试',
        method: 'crossChain'
      },
      batch: Array.from({ length: 10 }, (_, i) => ({
        amount: (0.1 + i * 0.1).toString(),
        currency: 'ETH',
        description: `批量支付测试 ${i + 1}`
      })),
      failureScenarios: [
        {
          type: 'insufficientFunds',
          amount: '1000000',
          currency: 'ETH',
          description: '资金不足测试'
        },
        {
          type: 'networkError',
          amount: '1.0',
          currency: 'ETH',
          description: '网络错误测试'
        }
      ]
    };

    // 保存测试数据
    const fs = require('fs');
    const path = require('path');
    
    const testDataPath = path.join(__dirname, '../configs/test-data.json');
    fs.writeFileSync(testDataPath, JSON.stringify(testPayments, null, 2));

    logger.info('测试数据已保存到:', testDataPath);
  }

  /**
   * 启动监控服务
   */
  async startMonitoring() {
    logger.info('启动监控服务...');

    // 创建监控配置
    const monitoringConfig = {
      metrics: {
        enabled: true,
        port: 9090,
        endpoint: '/metrics'
      },
      logging: {
        level: 'info',
        file: 'reports/test.log'
      },
      alerts: {
        responseTime: 5000,
        errorRate: 0.05,
        throughput: 10
      }
    };

    // 保存监控配置
    const fs = require('fs');
    const path = require('path');
    
    const monitoringPath = path.join(__dirname, '../configs/monitoring.json');
    fs.writeFileSync(monitoringPath, JSON.stringify(monitoringConfig, null, 2));

    logger.info('监控配置已保存到:', monitoringPath);
  }

  /**
   * 验证测试环境
   */
  async validate() {
    logger.info('验证测试环境...');

    const validations = [];

    // 验证API连接
    try {
      await axios.get(`${config.test.x402.apiUrl}/health`);
      validations.push({ service: 'X402 API', status: 'OK' });
    } catch (error) {
      validations.push({ service: 'X402 API', status: 'FAILED', error: error.message });
    }

    // 验证区块链连接
    try {
      await this.testUtils.web3.eth.getBlockNumber();
      validations.push({ service: 'Ethereum', status: 'OK' });
    } catch (error) {
      validations.push({ service: 'Ethereum', status: 'FAILED', error: error.message });
    }

    try {
      await this.testUtils.polkadotApi.rpc.system.chain();
      validations.push({ service: 'Polkadot', status: 'OK' });
    } catch (error) {
      validations.push({ service: 'Polkadot', status: 'FAILED', error: error.message });
    }

    // 验证配置文件
    const fs = require('fs');
    const path = require('path');
    
    const requiredFiles = [
      '../configs/test-accounts.json',
      '../configs/test-contracts.json',
      '../configs/test-data.json',
      '../configs/monitoring.json'
    ];

    for (const file of requiredFiles) {
      const filePath = path.join(__dirname, file);
      if (fs.existsSync(filePath)) {
        validations.push({ service: `File: ${file}`, status: 'OK' });
      } else {
        validations.push({ service: `File: ${file}`, status: 'MISSING' });
      }
    }

    const failedValidations = validations.filter(v => v.status !== 'OK');
    
    if (failedValidations.length > 0) {
      logger.warn('测试环境验证发现问题:', failedValidations);
      return false;
    }

    logger.info('测试环境验证通过');
    return true;
  }

  /**
   * 清理资源
   */
  async cleanup() {
    await this.testUtils.cleanup();
    logger.info('测试环境清理完成');
  }
}

// 主函数
async function main() {
  const setup = new TestSetup();

  try {
    const args = process.argv.slice(2);
    const command = args[0] || 'setup';

    switch (command) {
      case 'setup':
        await setup.setup();
        const isValid = await setup.validate();
        if (isValid) {
          console.log('\n✅ 测试环境设置完成并验证通过');
        } else {
          console.log('\n⚠️  测试环境设置完成，但验证发现问题');
          process.exit(1);
        }
        break;

      case 'validate':
        const valid = await setup.validate();
        console.log(`\n环境验证结果: ${valid ? '通过' : '失败'}`);
        process.exit(valid ? 0 : 1);
        break;

      case 'cleanup':
        await setup.cleanup();
        console.log('\n🧹 测试环境清理完成');
        break;

      default:
        console.log('用法: node setup.js [setup|validate|cleanup]');
        process.exit(1);
    }

  } catch (error) {
    console.error('\n❌ 测试环境设置失败:', error.message);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = TestSetup;
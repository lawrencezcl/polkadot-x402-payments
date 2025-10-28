/**
 * XCM跨链消息传递测试
 * 测试XCM协议的消息传递功能
 */

const { ApiPromise, WsProvider } = require('@polkadot/api');
const { config, utils } = require('../index');

class XCMMessageTest {
  constructor() {
    this.apis = {};
    this.testResults = [];
  }

  /**
   * 初始化连接
   */
  async initialize() {
    console.log('🔗 初始化XCM测试连接...');
    
    // 连接Polkadot网络
    this.apis.polkadot = await this.connectNetwork('polkadot');
    
    // 连接Kusama网络
    this.apis.kusama = await this.connectNetwork('kusama');
    
    console.log('✅ XCM测试连接初始化完成');
  }

  /**
   * 连接网络
   */
  async connectNetwork(networkName) {
    const networkConfig = config.networks[networkName];
    const provider = new WsProvider(networkConfig.endpoint);
    
    try {
      const api = await ApiPromise.create({
        provider,
        types: networkConfig.types,
        metadata: networkConfig.metadata
      });
      
      await api.isReady;
      console.log(`✅ ${networkName} 网络连接成功`);
      return api;
    } catch (error) {
      console.error(`❌ ${networkName} 网络连接失败:`, error.message);
      throw error;
    }
  }

  /**
   * 测试XCM消息发送
   */
  async testXCMMessageSending() {
    console.log('📤 测试XCM消息发送...');
    const testName = 'XCM消息发送测试';
    const startTime = Date.now();
    
    try {
      // 模拟XCM消息
      const message = {
        V3: {
          instructions: [
            {
              WithdrawAsset: [
                {
                  id: { Concrete: { parents: 0, interior: { Here: true } } },
                  fun: { Fungible: 1000000000000 } // 1 DOT
                }
              ]
            },
            {
              BuyExecution: {
                fees: {
                  id: { Concrete: { parents: 0, interior: { Here: true } } },
                  fun: { Fungible: 100000000000 }
                },
                weightLimit: { Limited: 1000000000 }
              }
            },
            {
              DepositAsset: {
                assets: {
                  id: { Concrete: { parents: 0, interior: { Here: true } } },
                  fun: { Fungible: 900000000000 }
                },
                beneficiary: {
                  parents: 0,
                  interior: { X1: { AccountId32: { id: '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY' } } }
                }
              }
            }
          ]
        }
      };

      // 验证消息结构
      if (!message.V3 || !message.V3.instructions || !Array.isArray(message.V3.instructions)) {
        throw new Error('XCM消息格式无效');
      }

      // 检查指令类型
      const instructionTypes = ['WithdrawAsset', 'BuyExecution', 'DepositAsset'];
      const hasValidInstructions = message.V3.instructions.every(instr => 
        Object.keys(instr).some(key => instructionTypes.includes(key))
      );

      if (!hasValidInstructions) {
        throw new Error('XCM指令类型无效');
      }

      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: 'XCM消息格式验证通过'
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return true;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:`, error.message);
      return false;
    }
  }

  /**
   * 测试XCM消息接收
   */
  async testXCMMessageReceiving() {
    console.log('📥 测试XCM消息接收...');
    const testName = 'XCM消息接收测试';
    const startTime = Date.now();
    
    try {
      // 模拟接收到的XCM消息
      const receivedMessage = {
        V3: {
          instructions: [
            {
              Transact: {
                originType: 'Native',
                requireWeightAtMost: 1000000000,
                call: {
                  encoded: '0x0000000000000000000000000000000000000000000000000000000000000000'
                }
              }
            }
          ]
        }
      };

      // 验证接收消息
      if (!receivedMessage.V3 || !receivedMessage.V3.instructions) {
        throw new Error('接收到的XCM消息格式无效');
      }

      // 验证指令执行权重
      for (const instruction of receivedMessage.V3.instructions) {
        if (instruction.Transact && instruction.Transact.requireWeightAtMost > 1000000000) {
          throw new Error('指令权重超过限制');
        }
      }

      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: 'XCM消息接收验证通过'
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return true;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:`, error.message);
      return false;
    }
  }

  /**
   * 测试XCM消息路由
   */
  async testXCMMessageRouting() {
    console.log('🛣️ 测试XCM消息路由...');
    const testName = 'XCM消息路由测试';
    const startTime = Date.now();
    
    try {
      // 模拟跨链路由
      const routes = [
        {
          from: 'polkadot',
          to: 'kusama',
          path: ['polkadot', 'kusama'],
          estimatedTime: 5000,
          cost: 100000000
        },
        {
          from: 'kusama',
          to: 'polkadot',
          path: ['kusama', 'polkadot'],
          estimatedTime: 6000,
          cost: 120000000
        }
      ];

      // 验证路由配置
      for (const route of routes) {
        if (!route.from || !route.to || !route.path || !route.estimatedTime || !route.cost) {
          throw new Error(`路由配置不完整: ${JSON.stringify(route)}`);
        }

        // 验证路径连续性
        for (let i = 0; i < route.path.length - 1; i++) {
          if (route.path[i] === route.path[i + 1]) {
            throw new Error('路由路径存在重复节点');
          }
        }
      }

      // 选择最优路由
      const optimalRoute = routes.reduce((best, current) => 
        current.estimatedTime < best.estimatedTime ? current : best
      );

      if (!optimalRoute) {
        throw new Error('未找到可用路由');
      }

      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: `最优路由: ${optimalRoute.from} -> ${optimalRoute.to}, 预计时间: ${optimalRoute.estimatedTime}ms`
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return true;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:`, error.message);
      return false;
    }
  }

  /**
   * 测试XCM消息验证
   */
  async testXCMMessageValidation() {
    console.log('🔍 测试XCM消息验证...');
    const testName = 'XCM消息验证测试';
    const startTime = Date.now();
    
    try {
      // 测试有效消息
      const validMessage = {
        V3: {
          instructions: [
            {
              WithdrawAsset: [
                {
                  id: { Concrete: { parents: 0, interior: { Here: true } } },
                  fun: { Fungible: 1000000000000 }
                }
              ]
            }
          ]
        }
      };

      // 测试无效消息
      const invalidMessages = [
        {}, // 空消息
        { V2: {} }, // 错误版本
        { V3: {} }, // 缺少指令
        { V3: { instructions: [] } }, // 空指令数组
        { V3: { instructions: [{ InvalidInstruction: {} }] } } // 无效指令
      ];

      // 验证有效消息
      if (!this.validateXCMMessage(validMessage)) {
        throw new Error('有效消息验证失败');
      }

      // 验证无效消息都被拒绝
      for (const invalidMessage of invalidMessages) {
        if (this.validateXCMMessage(invalidMessage)) {
          throw new Error(`无效消息被错误接受: ${JSON.stringify(invalidMessage)}`);
        }
      }

      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'passed',
        duration,
        details: 'XCM消息验证规则正确'
      });

      console.log(`✅ ${testName} 完成，耗时: ${duration}ms`);
      return true;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.testResults.push({
        testName,
        status: 'failed',
        duration,
        error: error.message
      });
      console.error(`❌ ${testName} 失败:`, error.message);
      return false;
    }
  }

  /**
   * XCM消息验证函数
   */
  validateXCMMessage(message) {
    try {
      // 检查版本
      if (!message.V3) {
        return false;
      }

      // 检查指令
      if (!message.V3.instructions || !Array.isArray(message.V3.instructions)) {
        return false;
      }

      // 检查每个指令
      const validInstructions = [
        'WithdrawAsset', 'ReserveAssetDeposited', 'DepositAsset',
        'DepositReserveAsset', 'ExchangeAsset', 'InitiateReserveWithdraw',
        'InitiateTeleport', 'QueryHolding', 'QueryResponse',
        'Transact', 'TransferAsset', 'TransferReserveAsset',
        'UnlockAsset', 'WithdrawReservation', 'ClearError',
        'ClaimAsset', 'Trap', 'SubscribeVersion', 'UnsubscribeVersion'
      ];

      for (const instruction of message.V3.instructions) {
        const instructionKeys = Object.keys(instruction);
        if (instructionKeys.length === 0) {
          return false;
        }

        const isValid = instructionKeys.some(key => validInstructions.includes(key));
        if (!isValid) {
          return false;
        }
      }

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * 运行所有XCM测试
   */
  async runAllTests() {
    console.log('🚀 开始XCM跨链消息传递测试...\n');
    
    try {
      await this.initialize();
      
      await this.testXCMMessageSending();
      await utils.sleep(1000);
      
      await this.testXCMMessageReceiving();
      await utils.sleep(1000);
      
      await this.testXCMMessageRouting();
      await utils.sleep(1000);
      
      await this.testXCMMessageValidation();
      
      console.log('\n📊 XCM测试结果汇总:');
      this.printResults();
      
    } catch (error) {
      console.error('❌ XCM测试执行失败:, error.message);
    } finally {
      await this.cleanup();
    }
  }

  /**
   * 打印测试结果
   */
  printResults() {
    const passed = this.testResults.filter(r => r.status === 'passed').length;
    const failed = this.testResults.filter(r => r.status === 'failed').length;
    const total = this.testResults.length;
    
    console.log(`总测试数: ${total}`);
    console.log(`通过: ${passed}`);
    console.log(`失败: ${failed}`);
    console.log(`成功率: ${((passed / total) * 100).toFixed(2)}%`);
    
    console.log('\n详细结果:');
    this.testResults.forEach(result => {
      const status = result.status === 'passed' ? '✅' : '❌';
      console.log(`${status} ${result.testName} - ${result.duration}ms`);
      if (result.error) {
        console.log(`   错误: ${result.error}`);
      }
    });
  }

  /**
   * 清理资源
   */
  async cleanup() {
    console.log('🧹 清理XCM测试资源...');
    
    for (const [name, api] of Object.entries(this.apis)) {
      if (api && api.disconnect) {
        await api.disconnect();
        console.log(`✅ ${name} 连接已断开`);
      }
    }
  }

  /**
   * 获取测试结果
   */
  getResults() {
    return {
      testSuite: 'XCM跨链消息传递测试',
      results: this.testResults,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = XCMMessageTest;
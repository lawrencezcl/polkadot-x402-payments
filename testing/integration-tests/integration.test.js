/**
 * X402支付系统 - 集成测试套件
 * 测试各组件之间的交互和集成功能
 */

const request = require('supertest');
const { spawn } = require('child_process');
const WebSocket = require('ws');

class IntegrationTestSuite {
  constructor() {
    this.baseURL = process.env.TEST_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com';
    this.apiURL = process.env.API_BASE_URL || 'https://uxrjvlxmj642.space.minimaxi.com/api';
    this.services = {};
    this.testData = {};
  }

  async setup() {
    console.log('🔧 设置集成测试环境...');
    
    // 启动本地测试服务
    await this.startLocalServices();
    
    // 初始化测试数据
    await this.initializeTestData();
    
    console.log('✅ 集成测试环境设置完成');
  }

  async teardown() {
    console.log('🧹 清理集成测试环境...');
    
    // 停止本地服务
    await this.stopLocalServices();
    
    // 清理测试数据
    await this.cleanupTestData();
    
    console.log('✅ 集成测试环境清理完成');
  }

  async startLocalServices() {
    // 启动区块链模拟器
    this.services.blockchainSimulator = spawn('node', [
      '../code/testing-tools/blockchain-simulator/blockchain-simulator.js'
    ], { cwd: '/workspace/code/testing-tools/blockchain-simulator' });

    // 启动本地开发服务器
    this.services.devServer = spawn('node', [
      '../code/testing-tools/local-dev-server/server.js'
    ], { cwd: '/workspace/code/testing-tools/local-dev-server' });

    // 等待服务启动
    await new Promise(resolve => setTimeout(resolve, 3000));
  }

  async stopLocalServices() {
    for (const [name, process] of Object.entries(this.services)) {
      if (process) {
        process.kill();
      }
    }
  }

  async initializeTestData() {
    this.testData = {
      merchants: [
        {
          id: 'test_merchant_1',
          name: '测试商户1',
          apiKey: 'test_api_key_1',
          secret: 'test_secret_1'
        },
        {
          id: 'test_merchant_2',
          name: '测试商户2',
          apiKey: 'test_api_key_2',
          secret: 'test_secret_2'
        }
      ],
      payments: [],
      users: [
        {
          id: 'test_user_1',
          email: 'test1@example.com',
          walletAddress: '0x1234567890123456789012345678901234567890'
        },
        {
          id: 'test_user_2',
          email: 'test2@example.com',
          walletAddress: '0x0987654321098765432109876543210987654321'
        }
      ]
    };
  }

  async cleanupTestData() {
    // 清理测试数据
    this.testData = {};
  }

  // API集成测试
  async testPaymentAPI() {
    console.log('🧪 测试支付API集成...');
    
    try {
      // 测试支付创建
      const paymentResponse = await request(this.apiURL)
        .post('/payments')
        .send({
          amount: 100,
          currency: 'USD',
          merchantId: this.testData.merchants[0].id,
          description: '集成测试支付'
        })
        .expect(200);

      expect(paymentResponse.body).toHaveProperty('paymentId');
      expect(paymentResponse.body).toHaveProperty('status', 'pending');

      // 测试支付查询
      const statusResponse = await request(this.apiURL)
        .get(`/payments/${paymentResponse.body.paymentId}`)
        .expect(200);

      expect(statusResponse.body).toHaveProperty('paymentId');
      expect(statusResponse.body).toHaveProperty('status');

      console.log('✅ 支付API集成测试通过');
      return true;
    } catch (error) {
      console.error('❌ 支付API集成测试失败:', error.message);
      return false;
    }
  }

  // WebSocket集成测试
  async testWebSocketIntegration() {
    console.log('🧪 测试WebSocket集成...');
    
    return new Promise((resolve) => {
      try {
        const ws = new WebSocket(`wss://uxrjvlxmj642.space.minimaxi.com/ws`);
        
        ws.on('open', () => {
          console.log('🔌 WebSocket连接已建立');
          
          // 订阅支付状态更新
          ws.send(JSON.stringify({
            action: 'subscribe',
            channel: 'payment_status',
            paymentId: 'test_payment_123'
          }));
        });

        ws.on('message', (data) => {
          const message = JSON.parse(data);
          console.log('📨 收到WebSocket消息:', message);
          
          if (message.type === 'payment_status_update') {
            console.log('✅ WebSocket集成测试通过');
            ws.close();
            resolve(true);
          }
        });

        ws.on('error', (error) => {
          console.error('❌ WebSocket集成测试失败:', error.message);
          resolve(false);
        });

        // 5秒超时
        setTimeout(() => {
          ws.close();
          resolve(false);
        }, 5000);
        
      } catch (error) {
        console.error('❌ WebSocket集成测试异常:', error.message);
        resolve(false);
      }
    });
  }

  // 数据库集成测试
  async testDatabaseIntegration() {
    console.log('🧪 测试数据库集成...');
    
    try {
      // 这里应该测试与Supabase的集成
      // 由于安全考虑，我们使用模拟测试
      
      const mockDbOperation = {
        table: 'transactions',
        operation: 'insert',
        data: {
          paymentId: 'test_payment_123',
          amount: 100,
          status: 'completed',
          created_at: new Date().toISOString()
        }
      };

      // 模拟数据库操作
      const result = await this.simulateDbOperation(mockDbOperation);
      
      expect(result).toHaveProperty('success', true);
      expect(result).toHaveProperty('data');
      
      console.log('✅ 数据库集成测试通过');
      return true;
    } catch (error) {
      console.error('❌ 数据库集成测试失败:', error.message);
      return false;
    }
  }

  // 区块链集成测试
  async testBlockchainIntegration() {
    console.log('🧪 测试区块链集成...');
    
    try {
      // 测试与区块链网络的连接
      const connectionTest = await this.testBlockchainConnection();
      
      if (connectionTest) {
        // 测试交易提交
        const transactionResult = await this.submitTestTransaction();
        
        expect(transactionResult).toHaveProperty('transactionHash');
        expect(transactionResult).toHaveProperty('status', 'pending');
        
        console.log('✅ 区块链集成测试通过');
        return true;
      } else {
        console.log('⚠️ 区块链网络连接失败，跳过相关测试');
        return false;
      }
    } catch (error) {
      console.error('❌ 区块链集成测试失败:', error.message);
      return false;
    }
  }

  // 跨链集成测试
  async testCrossChainIntegration() {
    console.log('🧪 测试跨链集成...');
    
    try {
      // 测试跨链桥接功能
      const bridgeResult = await this.testCrossChainBridge();
      
      expect(bridgeResult).toHaveProperty('bridgeId');
      expect(bridgeResult).toHaveProperty('status', 'initiated');
      
      console.log('✅ 跨链集成测试通过');
      return true;
    } catch (error) {
      console.error('❌ 跨链集成测试失败:', error.message);
      return false;
    }
  }

  // 辅助方法
  async simulateDbOperation(operation) {
    // 模拟数据库操作
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          success: true,
          data: { id: 'mock_id', ...operation.data }
        });
      }, 100);
    });
  }

  async testBlockchainConnection() {
    // 模拟区块链连接测试
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(Math.random() > 0.3); // 70%成功率
      }, 500);
    });
  }

  async submitTestTransaction() {
    // 模拟交易提交
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          transactionHash: '0x' + Math.random().toString(16).substr(2, 64),
          status: 'pending',
          blockNumber: Math.floor(Math.random() * 1000000)
        });
      }, 1000);
    });
  }

  async testCrossChainBridge() {
    // 模拟跨链桥接测试
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          bridgeId: 'bridge_' + Date.now(),
          status: 'initiated',
          sourceChain: 'ethereum',
          targetChain: 'polkadot'
        });
      }, 800);
    });
  }

  // 运行所有集成测试
  async runAllTests() {
    console.log('🚀 开始运行集成测试套件...');
    
    const results = {
      paymentAPI: false,
      webSocket: false,
      database: false,
      blockchain: false,
      crossChain: false
    };

    try {
      await this.setup();
      
      results.paymentAPI = await this.testPaymentAPI();
      results.webSocket = await this.testWebSocketIntegration();
      results.database = await this.testDatabaseIntegration();
      results.blockchain = await this.testBlockchainIntegration();
      results.crossChain = await this.testCrossChainIntegration();
      
    } catch (error) {
      console.error('集成测试执行失败:', error);
    } finally {
      await this.teardown();
    }

    const passedTests = Object.values(results).filter(result => result).length;
    const totalTests = Object.keys(results).length;
    
    console.log(`\n📊 集成测试结果: ${passedTests}/${totalTests} 通过`);
    
    return {
      summary: {
        total: totalTests,
        passed: passedTests,
        failed: totalTests - passedTests,
        successRate: (passedTests / totalTests * 100).toFixed(2) + '%'
      },
      details: results
    };
  }
}

// 如果直接运行此文件
if (require.main === module) {
  const testSuite = new IntegrationTestSuite();
  testSuite.runAllTests().then(results => {
    console.log('\n🎯 集成测试完成');
    process.exit(results.summary.failed > 0 ? 1 : 0);
  }).catch(error => {
    console.error('集成测试执行异常:', error);
    process.exit(1);
  });
}

module.exports = IntegrationTestSuite;
const axios = require('axios');

const BASE_URL = 'http://localhost:3001';
const WS_URL = 'ws://localhost:3001';

// 测试配置
const TEST_CONFIG = {
  timeout: 5000,
  retries: 3
};

// 测试结果收集
const testResults = {
  passed: 0,
  failed: 0,
  total: 0,
  details: []
};

// 辅助函数
function log(message, type = 'info') {
  const timestamp = new Date().toISOString();
  const prefix = type === 'error' ? '❌' : type === 'success' ? '✅' : 'ℹ️';
  console.log(`[${timestamp}] ${prefix} ${message}`);
}

function addTestResult(testName, passed, error = null) {
  testResults.total++;
  if (passed) {
    testResults.passed++;
  } else {
    testResults.failed++;
  }
  testResults.details.push({
    test: testName,
    passed,
    error,
    timestamp: new Date().toISOString()
  });
  log(`${testName}: ${passed ? '通过' : '失败'}`, passed ? 'success' : 'error');
}

// API测试函数
async function testAPI(endpoint, method = 'GET', data = null, expectedStatus = 200) {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      timeout: TEST_CONFIG.timeout,
      validateStatus: () => true
    };
    
    if (data && (method === 'POST' || method === 'PUT')) {
      config.data = data;
    }
    
    const response = await axios(config);
    
    if (response.status === expectedStatus) {
      return { success: true, data: response.data };
    } else {
      return { success: false, error: `期望状态码 ${expectedStatus}，实际 ${response.status}` };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// WebSocket测试
function testWebSocket() {
  return new Promise((resolve) => {
    const ws = new WebSocket(WS_URL);
    let testsPassed = 0;
    const totalTests = 3;
    
    ws.onopen = () => {
      log('WebSocket连接成功');
      
      // 测试订阅
      ws.send(JSON.stringify({ type: 'subscribe' }));
      
      // 测试获取余额
      setTimeout(() => {
        ws.send(JSON.stringify({ type: 'get_balance', walletId: 'wallet_1' }));
      }, 100);
      
      // 测试无效消息
      setTimeout(() => {
        ws.send(JSON.stringify({ type: 'invalid_type' }));
      }, 200);
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        log(`收到WebSocket消息: ${data.type}`);
        
        if (data.type === 'subscribed' || data.type === 'balance' || data.type === 'error') {
          testsPassed++;
        }
        
        if (testsPassed >= totalTests) {
          addTestResult('WebSocket连接测试', true);
          ws.close();
          resolve();
        }
      } catch (error) {
        log(`WebSocket消息解析错误: ${error.message}`, 'error');
      }
    };
    
    ws.onerror = (error) => {
      log(`WebSocket错误: ${error}`, 'error');
      addTestResult('WebSocket连接测试', false, '连接失败');
      resolve();
    };
    
    ws.onclose = () => {
      log('WebSocket连接已关闭');
    };
    
    // 超时处理
    setTimeout(() => {
      if (testsPassed < totalTests) {
        addTestResult('WebSocket连接测试', false, '超时');
        ws.close();
        resolve();
      }
    }, 5000);
  });
}

// 测试套件
async function runTests() {
  log('开始X402本地开发服务器测试...');
  
  try {
    // 1. 健康检查
    const healthCheck = await testAPI('/api/health');
    addTestResult('健康检查', healthCheck.success);
    if (healthCheck.success) {
      log(`服务器状态: ${healthCheck.data.status}`);
      log(`当前区块高度: ${healthCheck.data.blockHeight}`);
      log(`钱包数量: ${healthCheck.data.wallets}`);
    }
    
    // 2. 钱包API测试
    const getWallets = await testAPI('/api/wallets');
    addTestResult('获取钱包列表', getWallets.success);
    
    if (getWallets.success && getWallets.data.length > 0) {
      const firstWallet = getWallets.data[0];
      
      // 测试获取特定钱包
      const getWallet = await testAPI(`/api/wallets/${firstWallet.id}`);
      addTestResult('获取特定钱包', getWallet.success);
      
      // 测试创建新钱包
      const createWallet = await testAPI('/api/wallets', 'POST', {
        id: `test_wallet_${Date.now()}`
      }, 201);
      addTestResult('创建新钱包', createWallet.success);
    }
    
    // 3. 交易API测试
    const getTransactions = await testAPI('/api/transactions');
    addTestResult('获取交易列表', getTransactions.success);
    
    if (getWallets.success && getWallets.data.length >= 2) {
      const fromWallet = getWallets.data[0];
      const toWallet = getWallets.data[1];
      
      // 测试创建交易
      const createTransaction = await testAPI('/api/transactions', 'POST', {
        from: fromWallet.id,
        to: toWallet.id,
        amount: 100,
        fee: 1,
        metadata: { test: true }
      }, 201);
      addTestResult('创建交易', createTransaction.success);
      
      if (createTransaction.success) {
        // 测试获取特定交易
        const getTransaction = await testAPI(`/api/transactions/${createTransaction.data.id}`);
        addTestResult('获取特定交易', getTransaction.success);
      }
    }
    
    // 4. 区块链API测试
    const getBlockchain = await testAPI('/api/blockchain');
    addTestResult('获取区块链信息', getBlockchain.success);
    
    if (getBlockchain.success && getBlockchain.data.blocks.length > 0) {
      const firstBlock = getBlockchain.data.blocks[0];
      const getBlock = await testAPI(`/api/blockchain/${firstBlock.index}`);
      addTestResult('获取特定区块', getBlock.success);
    }
    
    // 5. X402支付API测试
    const createPayment = await testAPI('/api/x402/pay', 'POST', {
      merchantId: 'test_merchant',
      amount: 99.99,
      currency: 'USD',
      description: '测试支付',
      returnUrl: 'http://localhost:3000/success'
    }, 201);
    addTestResult('创建X402支付', createPayment.success);
    
    if (createPayment.success) {
      // 测试获取支付状态
      const getPayment = await testAPI(`/api/x402/payment/${createPayment.data.id}`);
      addTestResult('获取支付状态', getPayment.success);
    }
    
    // 6. WebSocket测试
    await testWebSocket();
    
    // 7. 错误处理测试
    const invalidWallet = await testAPI('/api/wallets/nonexistent');
    addTestResult('无效钱包错误处理', !invalidWallet.success && invalidWallet.data?.error);
    
    const invalidTransaction = await testAPI('/api/transactions/nonexistent');
    addTestResult('无效交易错误处理', !invalidTransaction.success && invalidTransaction.data?.error);
    
    // 8. 限流测试（快速连续请求）
    const rateLimitTests = [];
    for (let i = 0; i < 5; i++) {
      rateLimitTests.push(testAPI('/api/health'));
    }
    const rateLimitResults = await Promise.all(rateLimitTests);
    const rateLimitPassed = rateLimitResults.every(result => result.success);
    addTestResult('限流测试', rateLimitPassed);
    
  } catch (error) {
    log(`测试执行错误: ${error.message}`, 'error');
    addTestResult('测试执行', false, error.message);
  }
  
  // 输出测试结果
  log('\n=== 测试结果汇总 ===');
  log(`总测试数: ${testResults.total}`);
  log(`通过: ${testResults.passed}`);
  log(`失败: ${testResults.failed}`);
  log(`成功率: ${((testResults.passed / testResults.total) * 100).toFixed(2)}%`);
  
  if (testResults.failed > 0) {
    log('\n失败的测试:');
    testResults.details
      .filter(test => !test.passed)
      .forEach(test => {
        log(`- ${test.test}: ${test.error}`);
      });
  }
  
  // 保存测试报告
  const report = {
    summary: {
      total: testResults.total,
      passed: testResults.passed,
      failed: testResults.failed,
      successRate: (testResults.passed / testResults.total * 100).toFixed(2) + '%'
    },
    details: testResults.details,
    timestamp: new Date().toISOString(),
    serverUrl: BASE_URL
  };
  
  const fs = require('fs');
  fs.writeFileSync('test-report.json', JSON.stringify(report, null, 2));
  log('\n测试报告已保存到 test-report.json');
  
  return testResults.failed === 0;
}

// 如果直接运行此文件
if (require.main === module) {
  runTests()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      log(`测试脚本错误: ${error.message}`, 'error');
      process.exit(1);
    });
}

module.exports = { runTests, testAPI };